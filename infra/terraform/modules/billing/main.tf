terraform {
  required_providers {
    aws = {
      source                = "hashicorp/aws"
      configuration_aliases = [aws.us_east_1]
    }
  }
}

variable "project" { type = string }
variable "environment" { type = string }
variable "alert_email" { type = string }
variable "monthly_threshold" { type = number }

resource "aws_sns_topic" "billing" {
  name = "${var.project}-${var.environment}-billing"
}

resource "aws_sns_topic_subscription" "billing_email" {
  topic_arn = aws_sns_topic.billing.arn
  protocol  = "email"
  endpoint  = var.alert_email
}

# EstimatedCharges is only published in us-east-1.
resource "aws_cloudwatch_metric_alarm" "monthly_spend" {
  provider            = aws.us_east_1
  alarm_name          = "${var.project}-${var.environment}-monthly-spend"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 1
  metric_name         = "EstimatedCharges"
  namespace           = "AWS/Billing"
  period              = 21600
  statistic           = "Maximum"
  threshold           = var.monthly_threshold
  alarm_description   = "Stockwell demo monthly spend exceeded threshold"
  alarm_actions       = [aws_sns_topic.billing.arn]
  treat_missing_data  = "notBreaching"

  dimensions = {
    Currency = "USD"
  }
}

output "alarm_name" {
  value = aws_cloudwatch_metric_alarm.monthly_spend.alarm_name
}

output "sns_topic_arn" {
  value = aws_sns_topic.billing.arn
}
