# =============================================================================
# Local Environment — LocalStack-specific settings
# Used by scripts/localstack-deploy.sh for integration testing
#
# Requirements: 5.2
# =============================================================================

environment         = "local"
project             = "cloud-platform-finops"
owner               = "integration-test"
cost_centre         = "CC-LOCAL-001"
aws_region          = "eu-west-2"
workload_account_id = "000000000000"

# Organizations — dummy values for LocalStack
management_account_id  = "000000000000"
workload_account_email = "local@example.com"

# GitHub — placeholder for local testing
github_repository = "test-org/cloud-platform-finops"

# Compute — minimal settings for local environment
use_fargate_spot  = false
ecs_desired_count = 0
ecs_min_capacity  = 0
ecs_max_capacity  = 1
container_cpu     = 256
container_memory  = 512

# LocalStack-specific overrides
# AWS endpoint URL is set via TF_VAR or provider override in deploy script
localstack_endpoint = "http://localhost:4566"
