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
# GitHub Actions OIDC
# -----------------------------------------------------------------------------

variable "github_repository" {
  description = "GitHub repository in owner/repo format for OIDC trust policy"
  type        = string
}

# -----------------------------------------------------------------------------
# Cross-Account
# -----------------------------------------------------------------------------

variable "workload_account_id" {
  description = "AWS account ID of the Workload Account"
  type        = string
}

# -----------------------------------------------------------------------------
# AWS Config — Required Tags
# -----------------------------------------------------------------------------

variable "required_tags" {
  description = "List of tag keys that must be present on all taggable resources"
  type        = list(string)
  default     = ["environment", "project", "owner", "cost-centre"]
}

# -----------------------------------------------------------------------------
# Lambda Permissions — Resource ARNs
# -----------------------------------------------------------------------------

variable "dynamodb_table_arns" {
  description = "List of DynamoDB table ARNs that Lambda functions can read/write"
  type        = list(string)
  default     = []
}

variable "sns_topic_arns" {
  description = "List of SNS topic ARNs that Lambda functions can publish to"
  type        = list(string)
  default     = []
}

variable "ecs_cluster_arn" {
  description = "ARN of the ECS cluster for Lambda describe/update operations"
  type        = string
  default     = ""
}
