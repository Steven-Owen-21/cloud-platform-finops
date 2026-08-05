output "infrastructure_events_topic_arn" {
  description = "ARN of the infrastructure-events SNS topic"
  value       = aws_sns_topic.infrastructure_events.arn
}

output "infrastructure_events_topic_name" {
  description = "Name of the infrastructure-events SNS topic"
  value       = aws_sns_topic.infrastructure_events.name
}

output "deployment_status_topic_arn" {
  description = "ARN of the deployment-status SNS topic"
  value       = aws_sns_topic.deployment_status.arn
}

output "deployment_status_topic_name" {
  description = "Name of the deployment-status SNS topic"
  value       = aws_sns_topic.deployment_status.name
}

output "cost_alerts_topic_arn" {
  description = "ARN of the cost-alerts SNS topic"
  value       = aws_sns_topic.cost_alerts.arn
}

output "cost_alerts_topic_name" {
  description = "Name of the cost-alerts SNS topic"
  value       = aws_sns_topic.cost_alerts.name
}
