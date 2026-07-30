terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"

  default_tags {
    tags = {
      Project     = var.project
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

# Billing alarm is provisioned first — cost visibility before any billable surface.
module "billing" {
  source            = "../../modules/billing"
  project           = var.project
  environment       = var.environment
  alert_email       = var.billing_alert_email
  monthly_threshold = var.monthly_budget_usd

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }
}

module "network" {
  source      = "../../modules/network"
  project     = var.project
  environment = var.environment
}

module "secrets" {
  source      = "../../modules/secrets"
  project     = var.project
  environment = var.environment
}

module "data" {
  source               = "../../modules/data"
  project              = var.project
  environment          = var.environment
  vpc_id               = module.network.vpc_id
  private_subnet_ids   = module.network.private_subnet_ids
  db_security_group_id = module.network.db_security_group_id
}

module "compute" {
  source                  = "../../modules/compute"
  project                 = var.project
  environment             = var.environment
  aws_region              = var.aws_region
  vpc_id                  = module.network.vpc_id
  public_subnet_ids       = module.network.public_subnet_ids
  private_subnet_ids      = module.network.private_subnet_ids
  app_security_group_id   = module.network.app_security_group_id
  alb_security_group_id   = module.network.alb_security_group_id
  database_url_secret_arn = module.secrets.database_url_secret_arn
  jwt_access_secret_arn   = module.secrets.jwt_access_secret_arn
  jwt_refresh_secret_arn  = module.secrets.jwt_refresh_secret_arn
  redis_url_secret_arn    = module.secrets.redis_url_secret_arn
  image_tag               = var.image_tag

  depends_on = [module.billing]
}
