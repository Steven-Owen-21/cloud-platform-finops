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
# ECS Metrics (inputs from compute module)
# -----------------------------------------------------------------------------

variable "ecs_cluster_name" {
  description = "Name of the ECS cluster for CloudWatch metric dimensions"
  type        = string
}

variable "ecs_service_name" {
  description = "Name of the ECS service for CloudWatch metric dimensions"
  type        = string
}

# -----------------------------------------------------------------------------
# ALB Metrics (inputs from compute module)
# -----------------------------------------------------------------------------

variable "alb_arn_suffix" {
  description = "ARN suffix of the ALB (e.g., app/my-alb/1234567890)"
  type        = string
}

variable "target_group_arn_suffix" {
  description = "ARN suffix of the ALB target group"
  type        = string
}

# -----------------------------------------------------------------------------
# Alarm Actions
# -----------------------------------------------------------------------------

variable "sns_topic_arn" {
  description = "ARN of the SNS topic for alarm notifications"
  type        = string
}

# -----------------------------------------------------------------------------
# Logging
# -----------------------------------------------------------------------------

variable "log_retention_days" {
  description = "Number of days to retain CloudWatch logs"
  type        = number
  default     = 30
}
