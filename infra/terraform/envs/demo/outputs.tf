output "alb_dns_name" {
  description = "Public ALB DNS name"
  value       = module.compute.alb_dns_name
}

output "ecr_repository_url" {
  description = "ECR repository URL for the API image"
  value       = module.compute.ecr_repository_url
}

output "ecs_cluster_name" {
  value = module.compute.ecs_cluster_name
}

output "ecs_service_name" {
  value = module.compute.ecs_service_name
}

output "rds_endpoint" {
  value = module.data.rds_endpoint
}

output "billing_alarm_name" {
  description = "CloudWatch billing alarm — provisioned before compute"
  value       = module.billing.alarm_name
}
