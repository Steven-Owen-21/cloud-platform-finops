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
# Networking (inputs from network module)
# -----------------------------------------------------------------------------

variable "vpc_id" {
  description = "ID of the VPC"
  type        = string
}

variable "public_subnet_ids" {
  description = "IDs of the public subnets for the ALB"
  type        = list(string)
}

variable "private_subnet_ids" {
  description = "IDs of the private subnets for ECS tasks"
  type        = list(string)
}

variable "alb_security_group_id" {
  description = "ID of the ALB security group"
  type        = string
}

variable "ecs_security_group_id" {
  description = "ID of the ECS tasks security group"
  type        = string
}

# -----------------------------------------------------------------------------
# Container Configuration
# -----------------------------------------------------------------------------

variable "ecr_repository_url" {
  description = "URL of the ECR repository for the FinOps API image"
  type        = string
}

variable "container_image_tag" {
  description = "Container image tag to deploy"
  type        = string
  default     = "latest"
}

variable "container_port" {
  description = "Port the container listens on"
  type        = number
  default     = 3000
}

variable "container_cpu" {
  description = "CPU units for the container task definition (256 = 0.25 vCPU)"
  type        = number
  default     = 256
}

variable "container_memory" {
  description = "Memory in MiB for the container task definition"
  type        = number
  default     = 512
}

# -----------------------------------------------------------------------------
# Service Scaling
# -----------------------------------------------------------------------------

variable "desired_count" {
  description = "Desired number of ECS tasks"
  type        = number
  default     = 1
}

variable "min_capacity" {
  description = "Minimum number of ECS tasks for auto-scaling"
  type        = number
  default     = 1
}

variable "max_capacity" {
  description = "Maximum number of ECS tasks for auto-scaling"
  type        = number
  default     = 3
}

# -----------------------------------------------------------------------------
# Fargate Spot
# -----------------------------------------------------------------------------

variable "use_fargate_spot" {
  description = "Whether to use Fargate Spot capacity provider (recommended for dev/staging)"
  type        = bool
  default     = true
}

# -----------------------------------------------------------------------------
# Health Check
# -----------------------------------------------------------------------------

variable "health_check_path" {
  description = "Path for ALB and container health checks"
  type        = string
  default     = "/health"
}

# -----------------------------------------------------------------------------
# Secrets
# -----------------------------------------------------------------------------

variable "secrets_arns" {
  description = "List of Secrets Manager secret ARNs to inject into the container"
  type        = list(string)
  default     = []
}

# -----------------------------------------------------------------------------
# ALB Access Logs (optional)
# -----------------------------------------------------------------------------

variable "enable_alb_access_logs" {
  description = "Whether to enable ALB access logs to S3"
  type        = bool
  default     = false
}

variable "alb_access_logs_bucket" {
  description = "S3 bucket name for ALB access logs (required if enable_alb_access_logs is true)"
  type        = string
  default     = ""
}

# -----------------------------------------------------------------------------
# Logging
# -----------------------------------------------------------------------------

variable "log_retention_days" {
  description = "Number of days to retain CloudWatch logs for ECS tasks"
  type        = number
  default     = 30
}
