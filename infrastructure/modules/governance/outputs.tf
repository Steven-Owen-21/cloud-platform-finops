# -----------------------------------------------------------------------------
# Budget Outputs
# -----------------------------------------------------------------------------

output "budget_id" {
  description = "ID of the monthly AWS Budget"
  value       = aws_budgets_budget.monthly.id
}

output "budget_name" {
  description = "Name of the monthly AWS Budget"
  value       = aws_budgets_budget.monthly.name
}

# -----------------------------------------------------------------------------
# Cost Anomaly Detection Outputs
# -----------------------------------------------------------------------------

output "anomaly_monitor_arn" {
  description = "ARN of the Cost Anomaly Detection monitor"
  value       = aws_ce_anomaly_monitor.service.arn
}

output "anomaly_subscription_arn" {
  description = "ARN of the Cost Anomaly Detection subscription"
  value       = aws_ce_anomaly_subscription.alerts.arn
}

# -----------------------------------------------------------------------------
# EventBridge Rule Outputs
# -----------------------------------------------------------------------------

output "remediation_scale_down_rule_arn" {
  description = "ARN of the EventBridge rule for scale-down remediation"
  value       = aws_cloudwatch_event_rule.remediation_scale_down.arn
}

output "remediation_scale_up_rule_arn" {
  description = "ARN of the EventBridge rule for scale-up remediation"
  value       = aws_cloudwatch_event_rule.remediation_scale_up.arn
}

output "scanner_rule_arn" {
  description = "ARN of the EventBridge rule for the daily scanner"
  value       = aws_cloudwatch_event_rule.scanner_schedule.arn
}

output "reporter_rule_arn" {
  description = "ARN of the EventBridge rule for the monthly reporter"
  value       = aws_cloudwatch_event_rule.reporter_schedule.arn
}

# -----------------------------------------------------------------------------
# Lambda Function Outputs
# -----------------------------------------------------------------------------

output "remediation_lambda_arn" {
  description = "ARN of the remediation Lambda function"
  value       = aws_lambda_function.remediation.arn
}

output "remediation_lambda_function_name" {
  description = "Name of the remediation Lambda function"
  value       = aws_lambda_function.remediation.function_name
}

output "scanner_lambda_arn" {
  description = "ARN of the scanner Lambda function"
  value       = aws_lambda_function.scanner.arn
}

output "scanner_lambda_function_name" {
  description = "Name of the scanner Lambda function"
  value       = aws_lambda_function.scanner.function_name
}

output "reporter_lambda_arn" {
  description = "ARN of the reporter Lambda function"
  value       = aws_lambda_function.reporter.arn
}

output "reporter_lambda_function_name" {
  description = "Name of the reporter Lambda function"
  value       = aws_lambda_function.reporter.function_name
}

# -----------------------------------------------------------------------------
# Dead Letter Queue Outputs
# -----------------------------------------------------------------------------

output "dlq_arn" {
  description = "ARN of the SQS dead letter queue for failed Lambda invocations"
  value       = aws_sqs_queue.lambda_dlq.arn
}

output "dlq_url" {
  description = "URL of the SQS dead letter queue"
  value       = aws_sqs_queue.lambda_dlq.url
}
