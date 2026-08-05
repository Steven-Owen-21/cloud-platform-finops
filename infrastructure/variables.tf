variable "environment" {
  description = "Deployment environment (dev, staging, production)"
  type        = string

  validation {
    condition     = contains(["dev", "staging", "production"], var.environment)
    error_message = "Environment must be one of: dev, staging, production."
  }
}

variable "project" {
  description = "Project name used for resource naming and tagging"
  type        = string
  default     = "cloud-platform-finops"
}

variable "owner" {
  description = "Owner of the resources for cost allocation tagging"
  type        = string
}

variable "cost_centre" {
  description = "Cost centre code for financial attribution"
  type        = string
}

variable "aws_region" {
  description = "AWS region for resource provisioning"
  type        = string
  default     = "eu-west-2"
}

variable "workload_account_id" {
  description = "AWS account ID of the Workload Account for cross-account role assumption"
  type        = string
}

# -----------------------------------------------------------------------------
# Organizations
# -----------------------------------------------------------------------------

variable "management_account_id" {
  description = "AWS account ID of the Management Account (Organizations root)"
  type        = string
}

variable "workload_account_email" {
  description = "Email address associated with the Workload Account"
  type        = string
}

# -----------------------------------------------------------------------------
# GitHub
# -----------------------------------------------------------------------------

variable "github_repository" {
  description = "GitHub repository in owner/repo format for OIDC trust policy"
  type        = string
  default     = "your-org/cloud-platform-finops"
}

# -----------------------------------------------------------------------------
# Network
# -----------------------------------------------------------------------------

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidrs" {
  description = "CIDR blocks for public subnets"
  type        = list(string)
  default     = ["10.0.1.0/24", "10.0.2.0/24"]
}

variable "private_subnet_cidrs" {
  description = "CIDR blocks for private subnets"
  type        = list(string)
  default     = ["10.0.10.0/24", "10.0.11.0/24"]
}

variable "availability_zones" {
  description = "Availability zones for subnet placement"
  type        = list(string)
  default     = ["eu-west-2a", "eu-west-2b"]
}

variable "flow_log_retention_days" {
  description = "Number of days to retain VPC Flow Logs"
  type        = number
  default     = 30
}

# -----------------------------------------------------------------------------
# Governance / Tags
# -----------------------------------------------------------------------------

variable "required_tags" {
  description = "List of tag keys enforced by SCPs and AWS Config rules"
  type        = list(string)
  default     = ["environment", "project", "owner", "cost-centre"]
}

# -----------------------------------------------------------------------------
# Compute / ECS
# -----------------------------------------------------------------------------

variable "container_image_tag" {
  description = "Container image tag to deploy"
  type        = string
  default     = "latest"
}

variable "ecs_desired_count" {
  description = "Desired number of ECS tasks"
  type        = number
  default     = 1
}

variable "ecs_min_capacity" {
  description = "Minimum number of ECS tasks for auto-scaling"
  type        = number
  default     = 1
}

variable "ecs_max_capacity" {
  description = "Maximum number of ECS tasks for auto-scaling"
  type        = number
  default     = 3
}

variable "use_fargate_spot" {
  description = "Whether to use Fargate Spot (recommended for dev/staging, not production)"
  type        = bool
  default     = true
}

variable "container_cpu" {
  description = "CPU units for the ECS task definition (256 = 0.25 vCPU)"
  type        = number
  default     = 256
}

variable "container_memory" {
  description = "Memory in MiB for the ECS task definition"
  type        = number
  default     = 512
}

# -----------------------------------------------------------------------------
# Computed Locals
# -----------------------------------------------------------------------------

locals {
  default_tags = {
    Environment = var.environment
    Project     = var.project
    Owner       = var.owner
    CostCentre  = var.cost_centre
    ManagedBy   = "terraform"
  }
}
