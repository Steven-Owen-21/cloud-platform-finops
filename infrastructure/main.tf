# =============================================================================
# Root Module — Wires all child modules together
# Orchestration order: organizations → network → data → security → compute
# =============================================================================

###############################################################################
# Organizations Module
# Defines OU structure, SCPs, cross-account IAM roles, and CloudTrail
###############################################################################

module "organizations" {
  source = "./modules/organizations"

  management_account_id = var.management_account_id
  workload_account_id   = var.workload_account_id
  workload_account_email = var.workload_account_email
  allowed_region        = var.aws_region
  required_tags         = var.required_tags
  github_repository     = var.github_repository

  # Pass OIDC provider ARN from security module (circular dep resolved via default)
  github_actions_oidc_provider_arn = module.security.github_actions_oidc_provider_arn

  tags = local.default_tags
}

###############################################################################
# Network Module
# VPC, subnets, NAT instance, security groups, VPC Flow Logs
###############################################################################

module "network" {
  source = "./modules/network"

  environment = var.environment
  project     = var.project
  tags        = local.default_tags

  vpc_cidr             = var.vpc_cidr
  public_subnet_cidrs  = var.public_subnet_cidrs
  private_subnet_cidrs = var.private_subnet_cidrs
  availability_zones   = var.availability_zones

  flow_log_retention_days = var.flow_log_retention_days
}

###############################################################################
# Data Module
# DynamoDB tables (CostData, ScanResults, Recommendations) and ECR repository
###############################################################################

module "data" {
  source = "./modules/data"

  environment         = var.environment
  project             = var.project
  tags                = local.default_tags
  ecr_repository_name = "${var.project}/finops-api"
}

###############################################################################
# Security Module
# GitHub Actions OIDC, Lambda IAM roles, Secrets Manager, AWS Config rules
###############################################################################

module "security" {
  source = "./modules/security"

  environment         = var.environment
  project             = var.project
  tags                = local.default_tags
  github_repository   = var.github_repository
  workload_account_id = var.workload_account_id
  required_tags       = var.required_tags

  # Wire DynamoDB table ARNs for Lambda permissions
  dynamodb_table_arns = [
    module.data.cost_data_table_arn,
    module.data.scan_results_table_arn,
    module.data.recommendations_table_arn,
  ]

  # ECS cluster ARN — passed separately to avoid circular dependency with compute.
  # Compute depends on security (secrets_arns), so security cannot depend on compute.
  # In production, use a targeted apply or pass the cluster ARN as a variable.
  ecs_cluster_arn = ""
}

###############################################################################
# Compute Module
# ECS Fargate cluster, ALB, task definition, auto-scaling
###############################################################################

module "compute" {
  source = "./modules/compute"

  environment = var.environment
  project     = var.project
  tags        = local.default_tags

  # Networking inputs from network module
  vpc_id                = module.network.vpc_id
  public_subnet_ids     = module.network.public_subnet_ids
  private_subnet_ids    = module.network.private_subnet_ids
  alb_security_group_id = module.network.alb_security_group_id
  ecs_security_group_id = module.network.ecs_security_group_id

  # Container configuration from data module
  ecr_repository_url  = module.data.ecr_repository_url
  container_image_tag = var.container_image_tag

  # Secrets from security module
  secrets_arns = module.security.secret_arns_list

  # Scaling configuration (environment-specific via tfvars)
  desired_count    = var.ecs_desired_count
  min_capacity     = var.ecs_min_capacity
  max_capacity     = var.ecs_max_capacity
  use_fargate_spot = var.use_fargate_spot

  # Container resources
  container_cpu    = var.container_cpu
  container_memory = var.container_memory
}

###############################################################################
# Root Module Outputs
###############################################################################

output "vpc_id" {
  description = "ID of the VPC"
  value       = module.network.vpc_id
}

output "alb_dns_name" {
  description = "DNS name of the Application Load Balancer"
  value       = module.compute.alb_dns_name
}

output "ecs_cluster_name" {
  description = "Name of the ECS cluster"
  value       = module.compute.ecs_cluster_name
}

output "ecs_service_name" {
  description = "Name of the ECS service"
  value       = module.compute.ecs_service_name
}

output "ecr_repository_url" {
  description = "URL of the ECR repository"
  value       = module.data.ecr_repository_url
}

output "cost_data_table_name" {
  description = "Name of the CostData DynamoDB table"
  value       = module.data.cost_data_table_name
}

output "scan_results_table_name" {
  description = "Name of the ScanResults DynamoDB table"
  value       = module.data.scan_results_table_name
}

output "recommendations_table_name" {
  description = "Name of the Recommendations DynamoDB table"
  value       = module.data.recommendations_table_name
}

output "lambda_execution_role_arn" {
  description = "ARN of the Lambda execution IAM role"
  value       = module.security.lambda_execution_role_arn
}

output "terraform_deploy_role_arn" {
  description = "ARN of the TerraformDeployRole"
  value       = module.organizations.terraform_deploy_role_arn
}

output "pipeline_deploy_role_arn" {
  description = "ARN of the PipelineDeployRole"
  value       = module.organizations.pipeline_deploy_role_arn
}
