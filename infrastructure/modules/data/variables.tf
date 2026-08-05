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

variable "table_name_prefix" {
  description = "Prefix for DynamoDB table names (defaults to project name)"
  type        = string
  default     = ""
}

variable "ecr_repository_name" {
  description = "Name of the ECR repository for the FinOps API container image"
  type        = string
  default     = "cloud-platform-finops/finops-api"
}

variable "ecr_max_untagged_images" {
  description = "Maximum number of untagged images to retain in ECR"
  type        = number
  default     = 10
}

variable "ecr_max_tagged_images" {
  description = "Maximum number of tagged images to retain in ECR"
  type        = number
  default     = 30
}
