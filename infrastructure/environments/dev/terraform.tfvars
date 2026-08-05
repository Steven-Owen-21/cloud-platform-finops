environment         = "dev"
project             = "cloud-platform-finops"
owner               = "platform-team"
cost_centre         = "CC-DEV-001"
aws_region          = "eu-west-2"
workload_account_id = "REPLACE_WITH_WORKLOAD_ACCOUNT_ID"

# Organizations
management_account_id  = "REPLACE_WITH_MANAGEMENT_ACCOUNT_ID"
workload_account_email = "workload-dev@example.com"

# GitHub
github_repository = "your-org/cloud-platform-finops"

# Compute — dev uses Fargate Spot and smaller tasks
use_fargate_spot  = true
ecs_desired_count = 1
ecs_min_capacity  = 1
ecs_max_capacity  = 2
container_cpu     = 256
container_memory  = 512
