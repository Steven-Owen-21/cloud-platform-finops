# -----------------------------------------------------------------------------
# Dashboard Outputs
# -----------------------------------------------------------------------------

output "dashboard_arn" {
  description = "ARN of the CloudWatch dashboard"
  value       = aws_cloudwatch_dashboard.main.dashboard_arn
}

output "dashboard_name" {
  description = "Name of the CloudWatch dashboard"
  value       = aws_cloudwatch_dashboard.main.dashboard_name
}

# -----------------------------------------------------------------------------
# Alarm Outputs
# -----------------------------------------------------------------------------

output "error_rate_alarm_arn" {
  description = "ARN of the error rate CloudWatch alarm"
  value       = aws_cloudwatch_metric_alarm.error_rate.arn
}

output "error_rate_alarm_name" {
  description = "Name of the error rate CloudWatch alarm"
  value       = aws_cloudwatch_metric_alarm.error_rate.alarm_name
}

output "high_latency_alarm_arn" {
  description = "ARN of the high latency CloudWatch alarm"
  value       = aws_cloudwatch_metric_alarm.high_latency.arn
}

output "high_latency_alarm_name" {
  description = "Name of the high latency CloudWatch alarm"
  value       = aws_cloudwatch_metric_alarm.high_latency.alarm_name
}

# -----------------------------------------------------------------------------
# Log Group Outputs
# -----------------------------------------------------------------------------

output "lambda_remediation_log_group_name" {
  description = "Name of the remediation Lambda log group"
  value       = aws_cloudwatch_log_group.lambda_remediation.name
}

output "lambda_scanner_log_group_name" {
  description = "Name of the scanner Lambda log group"
  value       = aws_cloudwatch_log_group.lambda_scanner.name
}

output "lambda_reporter_log_group_name" {
  description = "Name of the reporter Lambda log group"
  value       = aws_cloudwatch_log_group.lambda_reporter.name
}

output "lambda_remediation_log_group_arn" {
  description = "ARN of the remediation Lambda log group"
  value       = aws_cloudwatch_log_group.lambda_remediation.arn
}

output "lambda_scanner_log_group_arn" {
  description = "ARN of the scanner Lambda log group"
  value       = aws_cloudwatch_log_group.lambda_scanner.arn
}

output "lambda_reporter_log_group_arn" {
  description = "ARN of the reporter Lambda log group"
  value       = aws_cloudwatch_log_group.lambda_reporter.arn
}

# -----------------------------------------------------------------------------
# X-Ray Outputs
# -----------------------------------------------------------------------------

output "xray_sampling_rule_arn" {
  description = "ARN of the X-Ray sampling rule"
  value       = aws_xray_sampling_rule.main.arn
}

output "xray_sampling_rule_name" {
  description = "Name of the X-Ray sampling rule"
  value       = aws_xray_sampling_rule.main.rule_name
}
