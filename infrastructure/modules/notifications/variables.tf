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

variable "notification_email" {
  description = "Email address for SNS email subscriptions"
  type        = string
}

variable "slack_lambda_arn" {
  description = "ARN of the Lambda function that forwards notifications to Slack webhook. Leave empty to skip Slack subscription."
  type        = string
  default     = ""
}

variable "enable_email_subscription" {
  description = "Whether to create email subscriptions on the SNS topics"
  type        = bool
  default     = true
}
