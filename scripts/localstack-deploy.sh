#!/usr/bin/env bash
# =============================================================================
# localstack-deploy.sh
# Provisions Terraform infrastructure against LocalStack for integration testing.
# Sets endpoint overrides, fake credentials, and uses a local backend (no S3).
#
# Usage:
#   chmod +x scripts/localstack-deploy.sh   # (first time only)
#   ./scripts/localstack-deploy.sh
#
# Prerequisites:
#   - LocalStack running on localhost:4566
#   - Terraform CLI installed
#
# Requirements: 4.10, 5.2
# =============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
INFRA_DIR="${PROJECT_ROOT}/infrastructure"

echo "=== LocalStack Deploy ==="
echo "Project root: ${PROJECT_ROOT}"
echo "Infrastructure dir: ${INFRA_DIR}"

# ---------------------------------------------------------------------------
# Export AWS endpoint overrides for LocalStack
# ---------------------------------------------------------------------------
export AWS_ENDPOINT_URL="http://localhost:4566"
export AWS_ACCESS_KEY_ID="test"
export AWS_SECRET_ACCESS_KEY="test"
export AWS_DEFAULT_REGION="eu-west-2"

# Terraform provider overrides for LocalStack
export TF_VAR_environment="dev"
export TF_VAR_project="cloud-platform-finops"
export TF_VAR_owner="integration-test"
export TF_VAR_cost_centre="CC-LOCAL-001"
export TF_VAR_aws_region="eu-west-2"
export TF_VAR_workload_account_id="000000000000"
export TF_VAR_management_account_id="000000000000"
export TF_VAR_workload_account_email="local@example.com"
export TF_VAR_github_repository="test-org/cloud-platform-finops"

# ---------------------------------------------------------------------------
# Create a temporary Terraform override for LocalStack
# Uses local backend and custom provider endpoints
# ---------------------------------------------------------------------------
OVERRIDE_FILE="${INFRA_DIR}/localstack_override.tf"

cat > "${OVERRIDE_FILE}" << 'EOF'
# Auto-generated override for LocalStack integration testing.
# This file is created by scripts/localstack-deploy.sh and should NOT be committed.

terraform {
  backend "local" {}
}

provider "aws" {
  region                      = "eu-west-2"
  access_key                  = "test"
  secret_key                  = "test"
  skip_credentials_validation = true
  skip_metadata_api_check     = true
  skip_requesting_account_id  = true
  s3_use_path_style           = true

  endpoints {
    dynamodb       = "http://localhost:4566"
    ecr            = "http://localhost:4566"
    ecs            = "http://localhost:4566"
    ec2            = "http://localhost:4566"
    iam            = "http://localhost:4566"
    s3             = "http://localhost:4566"
    sns            = "http://localhost:4566"
    sqs            = "http://localhost:4566"
    lambda         = "http://localhost:4566"
    cloudwatch     = "http://localhost:4566"
    cloudwatchlogs = "http://localhost:4566"
    secretsmanager = "http://localhost:4566"
    sts            = "http://localhost:4566"
    ssm            = "http://localhost:4566"
    events         = "http://localhost:4566"
    budgets        = "http://localhost:4566"
    ce             = "http://localhost:4566"
    config         = "http://localhost:4566"
    organizations  = "http://localhost:4566"
  }
}
EOF

echo "Created LocalStack override at ${OVERRIDE_FILE}"

# ---------------------------------------------------------------------------
# Provision the data module only (DynamoDB tables + ECR)
# This is what integration tests actually hit — other modules would need a
# full VPC/ECS setup which is unnecessary for integration testing.
# ---------------------------------------------------------------------------
DATA_MODULE_DIR="${INFRA_DIR}/modules/data"

# Create a minimal root config that only provisions the data module
LOCALSTACK_DIR="${INFRA_DIR}/.localstack"
mkdir -p "${LOCALSTACK_DIR}"

cat > "${LOCALSTACK_DIR}/main.tf" << 'EOF'
terraform {
  backend "local" {}

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.0"
    }
  }
}

provider "aws" {
  region                      = "eu-west-2"
  access_key                  = "test"
  secret_key                  = "test"
  skip_credentials_validation = true
  skip_metadata_api_check     = true
  skip_requesting_account_id  = true
  s3_use_path_style           = true

  endpoints {
    dynamodb       = "http://localhost:4566"
    ecr            = "http://localhost:4566"
    s3             = "http://localhost:4566"
    sts            = "http://localhost:4566"
  }
}

variable "environment" {
  default = "local"
}

variable "project" {
  default = "cloud-platform-finops"
}

# DynamoDB: CostData table
resource "aws_dynamodb_table" "cost_data" {
  name         = "${var.project}-${var.environment}-cost-data"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "pk"
  range_key    = "sk"

  attribute {
    name = "pk"
    type = "S"
  }

  attribute {
    name = "sk"
    type = "S"
  }
}

# DynamoDB: ScanResults table
resource "aws_dynamodb_table" "scan_results" {
  name         = "${var.project}-${var.environment}-scan-results"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "pk"
  range_key    = "sk"

  attribute {
    name = "pk"
    type = "S"
  }

  attribute {
    name = "sk"
    type = "S"
  }
}

# DynamoDB: Recommendations table
resource "aws_dynamodb_table" "recommendations" {
  name         = "${var.project}-${var.environment}-recommendations"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "pk"
  range_key    = "sk"

  attribute {
    name = "pk"
    type = "S"
  }

  attribute {
    name = "sk"
    type = "S"
  }
}

# S3 bucket for general testing
resource "aws_s3_bucket" "test_bucket" {
  bucket = "${var.project}-${var.environment}-artifacts"
}

output "cost_data_table_name" {
  value = aws_dynamodb_table.cost_data.name
}

output "scan_results_table_name" {
  value = aws_dynamodb_table.scan_results.name
}

output "recommendations_table_name" {
  value = aws_dynamodb_table.recommendations.name
}

output "s3_bucket_name" {
  value = aws_s3_bucket.test_bucket.id
}
EOF

echo "Initialising Terraform for LocalStack..."
cd "${LOCALSTACK_DIR}"
terraform init -input=false

echo "Applying Terraform against LocalStack..."
terraform apply -auto-approve -input=false

echo ""
echo "=== LocalStack Deploy Complete ==="
terraform output
