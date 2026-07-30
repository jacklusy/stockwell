variable "project" {
  type        = string
  description = "Project tag / name prefix"
  default     = "stockwell"
}

variable "environment" {
  type        = string
  description = "Environment name"
  default     = "demo"
}

variable "aws_region" {
  type        = string
  description = "AWS region"
  default     = "eu-west-1"
}

variable "billing_alert_email" {
  type        = string
  description = "Email for the monthly billing alarm (SNS subscription)"
}

variable "monthly_budget_usd" {
  type        = number
  description = "CloudWatch billing alarm threshold in USD"
  default     = 30
}

variable "image_tag" {
  type        = string
  description = "ECR image tag to deploy (immutable commit SHA preferred)"
  default     = "latest"
}
