# -----------------------------------------------------------------------------
# General
# -----------------------------------------------------------------------------

variable "environment" {
  description = "Deployment environment (dev, staging, production)"
  type        = string
}

variable "project" {
  description = "Project name used for resource naming"
  type        = string
  default     = "cloud-platform-finops"
}

variable "tags" {
  description = "Common tags applied to all resources"
  type        = map(string)
  default     = {}
}

# -----------------------------------------------------------------------------
# Budget Configuration
# -----------------------------------------------------------------------------

variable "monthly_budget_limit" {
  description = "Monthly budget limit in USD for AWS Budget alerts"
  type        = number
  default     = 10
}

variable "notification_email" {
  description = "Email address for budget and anomaly alert notifications"
  type        = string
}

# -----------------------------------------------------------------------------
# SNS Configuration
# -----------------------------------------------------------------------------

variable "sns_topic_arn" {
  description = "ARN of the SNS topic for budget and anomaly alerts"
  type        = string
}

# -----------------------------------------------------------------------------
# Lambda Configuration
# -----------------------------------------------------------------------------

variable "lambda_execution_role_arn" {
  description = "ARN of the IAM role for Lambda function execution"
  type        = string
}

variable "ecs_cluster_arn" {
  description = "ARN of the ECS cluster for remediation Lambda to manage"
  type        = string
}

variable "remediation_lambda_filename" {
  description = "Path to the remediation Lambda deployment package (zip)"
  type        = string
}

variable "scanner_lambda_filename" {
  description = "Path to the scanner Lambda deployment package (zip)"
  type        = string
}

variable "reporter_lambda_filename" {
  description = "Path to the reporter Lambda deployment package (zip)"
  type        = string
}

# -----------------------------------------------------------------------------
# DynamoDB Configuration
# -----------------------------------------------------------------------------

variable "dynamodb_scan_results_table_name" {
  description = "Name of the DynamoDB table for storing scan results"
  type        = string
}

# -----------------------------------------------------------------------------
# Secrets
# -----------------------------------------------------------------------------

variable "slack_webhook_url_secret_arn" {
  description = "ARN of the Secrets Manager secret containing the Slack webhook URL"
  type        = string
}
