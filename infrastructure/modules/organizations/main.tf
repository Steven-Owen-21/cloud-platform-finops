# =============================================================================
# AWS Organizations Module
# Defines OU structure, SCPs, and cross-account IAM roles
# =============================================================================

# -----------------------------------------------------------------------------
# Data Sources
# -----------------------------------------------------------------------------

data "aws_organizations_organization" "current" {}

# -----------------------------------------------------------------------------
# Organizational Units
# -----------------------------------------------------------------------------

resource "aws_organizations_organizational_unit" "workloads" {
  name      = "Workloads"
  parent_id = data.aws_organizations_organization.current.roots[0].id
  tags      = var.tags
}

resource "aws_organizations_organizational_unit" "security" {
  name      = "Security"
  parent_id = data.aws_organizations_organization.current.roots[0].id
  tags      = var.tags
}

resource "aws_organizations_organizational_unit" "shared_services" {
  name      = "Shared-Services"
  parent_id = data.aws_organizations_organization.current.roots[0].id
  tags      = var.tags
}

# -----------------------------------------------------------------------------
# Service Control Policies
# -----------------------------------------------------------------------------

# SCP: Deny disabling or deleting CloudTrail
resource "aws_organizations_policy" "deny_cloudtrail_disable" {
  name        = "DenyCloudTrailDisable"
  description = "Prevents member accounts from stopping, deleting, or modifying CloudTrail trails"
  type        = "SERVICE_CONTROL_POLICY"
  tags        = var.tags

  content = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "DenyCloudTrailDisable"
        Effect    = "Deny"
        Action    = [
          "cloudtrail:StopLogging",
          "cloudtrail:DeleteTrail",
          "cloudtrail:UpdateTrail"
        ]
        Resource  = "*"
      }
    ]
  })
}

# SCP: Deny resource creation outside eu-west-2 (with global service exceptions)
resource "aws_organizations_policy" "deny_non_approved_regions" {
  name        = "DenyNonApprovedRegions"
  description = "Restricts resource creation to ${var.allowed_region}, with exceptions for global services (IAM, Route53, CloudFront, Organizations, Support, Budgets)"
  type        = "SERVICE_CONTROL_POLICY"
  tags        = var.tags

  content = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "DenyNonApprovedRegions"
        Effect    = "Deny"
        NotAction = [
          "iam:*",
          "organizations:*",
          "route53:*",
          "cloudfront:*",
          "support:*",
          "budgets:*",
          "ce:*",
          "sts:*",
          "globalaccelerator:*"
        ]
        Resource  = "*"
        Condition = {
          StringNotEquals = {
            "aws:RequestedRegion" = [var.allowed_region]
          }
        }
      }
    ]
  })
}

# SCP: Deny resource creation without required tags
resource "aws_organizations_policy" "deny_untagged_resources" {
  name        = "DenyUntaggedResources"
  description = "Prevents creation of resources that do not include required cost allocation tags: ${join(", ", var.required_tags)}"
  type        = "SERVICE_CONTROL_POLICY"
  tags        = var.tags

  content = jsonencode({
    Version = "2012-10-17"
    Statement = [
      for tag_key in var.required_tags : {
        Sid       = "DenyMissingTag${replace(title(tag_key), "-", "")}"
        Effect    = "Deny"
        Action    = [
          "ec2:RunInstances",
          "ec2:CreateVolume",
          "ec2:CreateVpc",
          "ec2:CreateSubnet",
          "ec2:CreateSecurityGroup",
          "ecs:CreateCluster",
          "ecs:CreateService",
          "rds:CreateDBInstance",
          "s3:CreateBucket",
          "lambda:CreateFunction",
          "dynamodb:CreateTable",
          "elasticloadbalancing:CreateLoadBalancer",
          "elasticloadbalancing:CreateTargetGroup"
        ]
        Resource  = "*"
        Condition = {
          "Null" = {
            "aws:RequestTag/${tag_key}" = "true"
          }
        }
      }
    ]
  })
}

# -----------------------------------------------------------------------------
# SCP Attachments - Attach policies to Workloads OU
# -----------------------------------------------------------------------------

resource "aws_organizations_policy_attachment" "deny_cloudtrail_workloads" {
  policy_id = aws_organizations_policy.deny_cloudtrail_disable.id
  target_id = aws_organizations_organizational_unit.workloads.id
}

resource "aws_organizations_policy_attachment" "deny_regions_workloads" {
  policy_id = aws_organizations_policy.deny_non_approved_regions.id
  target_id = aws_organizations_organizational_unit.workloads.id
}

resource "aws_organizations_policy_attachment" "deny_untagged_workloads" {
  policy_id = aws_organizations_policy.deny_untagged_resources.id
  target_id = aws_organizations_organizational_unit.workloads.id
}

# Also attach SCPs to Security OU
resource "aws_organizations_policy_attachment" "deny_cloudtrail_security" {
  policy_id = aws_organizations_policy.deny_cloudtrail_disable.id
  target_id = aws_organizations_organizational_unit.security.id
}

resource "aws_organizations_policy_attachment" "deny_regions_security" {
  policy_id = aws_organizations_policy.deny_non_approved_regions.id
  target_id = aws_organizations_organizational_unit.security.id
}

# -----------------------------------------------------------------------------
# Cross-Account IAM Roles (created in Workload Account)
# -----------------------------------------------------------------------------

# TerraformDeployRole: Full infrastructure provisioning access
# Trusted by the Management Account for Terraform operations
resource "aws_iam_role" "terraform_deploy" {
  name        = "TerraformDeployRole"
  description = "Full infrastructure provisioning role assumed from Management Account for Terraform operations"
  tags        = var.tags

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "AllowManagementAccountAssume"
        Effect    = "Allow"
        Principal = {
          AWS = "arn:aws:iam::${var.management_account_id}:root"
        }
        Action    = "sts:AssumeRole"
        Condition = {
          StringEquals = {
            "sts:ExternalId" = "terraform-deploy-${var.workload_account_id}"
          }
        }
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "terraform_deploy_admin" {
  role       = aws_iam_role.terraform_deploy.name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}

# PipelineDeployRole: Limited deployment access for GitHub Actions OIDC
resource "aws_iam_role" "pipeline_deploy" {
  name        = "PipelineDeployRole"
  description = "Limited deployment role assumed via GitHub Actions OIDC for CI/CD pipeline operations"
  tags        = var.tags

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "AllowGitHubActionsOIDC"
        Effect    = "Allow"
        Principal = {
          Federated = var.github_actions_oidc_provider_arn != "" ? var.github_actions_oidc_provider_arn : "arn:aws:iam::${var.workload_account_id}:oidc-provider/token.actions.githubusercontent.com"
        }
        Action    = "sts:AssumeRoleWithWebIdentity"
        Condition = {
          StringEquals = {
            "token.actions.githubusercontent.com:aud" = "sts.amazonaws.com"
          }
          StringLike = {
            "token.actions.githubusercontent.com:sub" = "repo:${var.github_repository}:*"
          }
        }
      }
    ]
  })
}

# Custom policy for PipelineDeployRole with limited deployment permissions
resource "aws_iam_policy" "pipeline_deploy" {
  name        = "PipelineDeployPolicy"
  description = "Limited deployment permissions for CI/CD pipeline including ECS, ECR, and S3 access"
  tags        = var.tags

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "ECRAccess"
        Effect = "Allow"
        Action = [
          "ecr:GetAuthorizationToken",
          "ecr:BatchCheckLayerAvailability",
          "ecr:GetDownloadUrlForLayer",
          "ecr:BatchGetImage",
          "ecr:PutImage",
          "ecr:InitiateLayerUpload",
          "ecr:UploadLayerPart",
          "ecr:CompleteLayerUpload"
        ]
        Resource = "*"
      },
      {
        Sid    = "ECSDeployment"
        Effect = "Allow"
        Action = [
          "ecs:DescribeServices",
          "ecs:DescribeTaskDefinition",
          "ecs:DescribeTasks",
          "ecs:ListTasks",
          "ecs:RegisterTaskDefinition",
          "ecs:UpdateService",
          "ecs:DeregisterTaskDefinition"
        ]
        Resource = "*"
      },
      {
        Sid    = "ECSPassRole"
        Effect = "Allow"
        Action = [
          "iam:PassRole"
        ]
        Resource = [
          "arn:aws:iam::${var.workload_account_id}:role/ecsTaskExecutionRole",
          "arn:aws:iam::${var.workload_account_id}:role/ecsTaskRole"
        ]
      },
      {
        Sid    = "S3TerraformState"
        Effect = "Allow"
        Action = [
          "s3:GetObject",
          "s3:PutObject",
          "s3:ListBucket"
        ]
        Resource = [
          "arn:aws:s3:::cloud-platform-finops-tfstate-${var.workload_account_id}",
          "arn:aws:s3:::cloud-platform-finops-tfstate-${var.workload_account_id}/*"
        ]
      },
      {
        Sid    = "DynamoDBStateLock"
        Effect = "Allow"
        Action = [
          "dynamodb:GetItem",
          "dynamodb:PutItem",
          "dynamodb:DeleteItem"
        ]
        Resource = "arn:aws:dynamodb:${var.allowed_region}:${var.workload_account_id}:table/terraform-state-lock"
      },
      {
        Sid    = "CloudWatchLogs"
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents",
          "logs:DescribeLogGroups"
        ]
        Resource = "*"
      }
    ]
  })
}

resource "aws_iam_role_policy_attachment" "pipeline_deploy" {
  role       = aws_iam_role.pipeline_deploy.name
  policy_arn = aws_iam_policy.pipeline_deploy.arn
}
