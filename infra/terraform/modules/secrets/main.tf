variable "project" { type = string }
variable "environment" { type = string }

# Empty secret shells only — values set out-of-band via CLI/console.
# Never put secret strings in .tf or .tfvars.

resource "aws_secretsmanager_secret" "database_url" {
  name = "${var.project}/${var.environment}/database-url"
}

resource "aws_secretsmanager_secret" "jwt_access" {
  name = "${var.project}/${var.environment}/jwt-access-secret"
}

resource "aws_secretsmanager_secret" "jwt_refresh" {
  name = "${var.project}/${var.environment}/jwt-refresh-secret"
}

resource "aws_secretsmanager_secret" "redis_url" {
  name = "${var.project}/${var.environment}/redis-url"
}

output "database_url_secret_arn" { value = aws_secretsmanager_secret.database_url.arn }
output "jwt_access_secret_arn" { value = aws_secretsmanager_secret.jwt_access.arn }
output "jwt_refresh_secret_arn" { value = aws_secretsmanager_secret.jwt_refresh.arn }
output "redis_url_secret_arn" { value = aws_secretsmanager_secret.redis_url.arn }
