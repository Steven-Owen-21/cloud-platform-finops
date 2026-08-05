# =============================================================================
# Security Module
# GitHub Actions OIDC, Lambda IAM roles, Secrets Manager, AWS Config rules
# =============================================================================

###############################################################################
# Data Sources
###############################################################################

data "aws_region" "current" {}

data "aws_caller_identity" "current" {}

###############################################################################
# GitHub Actions OIDC Identity Provider
###############################################################################

resource "aws_iam_openid_connect_provider" "github_actions" {
  url = "https://token.actions.githubusercontent.com"

  client_id_list = ["sts.amazonaws.com"]

  # GitHub Actions OIDC thumbprint (GitHub's intermediate CA)
  thumbprint_list = ["6938fd4d98bab03faadb97b34396831e3780aea1"]

  tags = merge(var.tags, {
    Name        = "${var.project}-github-actions-oidc"
    Environment = var.environment
    Project     = var.project
  })
}

###############################################################################
# Lambda Execution Role — Generic role for FinOps Lambda functions
###############################################################################

data "aws_iam_policy_document" "lambda_assume_role" {
  statement {
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }

    actions = ["sts:AssumeRole"]
  }
}

resource "aws_iam_role" "lambda_execution" {
  name               = "${var.project}-${var.environment}-lambda-execution-role"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume_role.json

  tags = merge(var.tags, {
    Name        = "${var.project}-${var.environment}-lambda-execution-role"
    Environment = var.environment
    Project     = var.project
  })
}

# Attach basic Lambda execution policy (CloudWatch Logs)
resource "aws_iam_role_policy_attachment" "lambda_basic_execution" {
  role       = aws_iam_role.lambda_execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

# Custom policy: DynamoDB read/write + SNS publish + ECS describe/update
data "aws_iam_policy_document" "lambda_custom" {
  # DynamoDB read/write access
  dynamic "statement" {
    for_each = length(var.dynamodb_table_arns) > 0 ? [1] : []
    content {
      sid    = "DynamoDBAccess"
      effect = "Allow"

      actions = [
        "dynamodb:GetItem",
        "dynamodb:PutItem",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem",
        "dynamodb:Query",
        "dynamodb:Scan",
        "dynamodb:BatchGetItem",
        "dynamodb:BatchWriteItem",
      ]

      resources = concat(
        var.dynamodb_table_arns,
        [for arn in var.dynamodb_table_arns : "${arn}/index/*"]
      )
    }
  }

  # SNS publish access
  dynamic "statement" {
    for_each = length(var.sns_topic_arns) > 0 ? [1] : []
    content {
      sid    = "SNSPublish"
      effect = "Allow"

      actions = [
        "sns:Publish",
      ]

      resources = var.sns_topic_arns
    }
  }

  # ECS describe and update access (for remediation Lambda)
  dynamic "statement" {
    for_each = var.ecs_cluster_arn != "" ? [1] : []
    content {
      sid    = "ECSAccess"
      effect = "Allow"

      actions = [
        "ecs:DescribeServices",
        "ecs:DescribeClusters",
        "ecs:ListServices",
        "ecs:UpdateService",
      ]

      resources = ["*"]

      condition {
        test     = "ArnEquals"
        variable = "ecs:cluster"
        values   = [var.ecs_cluster_arn]
      }
    }
  }

  # ECS list access (no condition required)
  dynamic "statement" {
    for_each = var.ecs_cluster_arn != "" ? [1] : []
    content {
      sid    = "ECSListClusters"
      effect = "Allow"

      actions = [
        "ecs:ListClusters",
      ]

      resources = ["*"]
    }
  }

  # EC2 describe access (for orphaned resource scanner)
  statement {
    sid    = "EC2DescribeAccess"
    effect = "Allow"

    actions = [
      "ec2:DescribeVolumes",
      "ec2:DescribeAddresses",
      "elasticloadbalancing:DescribeLoadBalancers",
      "elasticloadbalancing:DescribeTargetGroups",
      "elasticloadbalancing:DescribeTargetHealth",
    ]

    resources = ["*"]
  }

  # Cost Explorer access (for cost report generator)
  statement {
    sid    = "CostExplorerAccess"
    effect = "Allow"

    actions = [
      "ce:GetCostAndUsage",
      "ce:GetCostForecast",
    ]

    resources = ["*"]
  }
}

resource "aws_iam_role_policy" "lambda_custom" {
  name   = "${var.project}-${var.environment}-lambda-custom-policy"
  role   = aws_iam_role.lambda_execution.id
  policy = data.aws_iam_policy_document.lambda_custom.json
}

###############################################################################
# Secrets Manager — Application Secrets
###############################################################################

resource "aws_secretsmanager_secret" "api_key" {
  name        = "${var.project}/${var.environment}/api-key"
  description = "API key for FinOps Dashboard API authentication"

  tags = merge(var.tags, {
    Name        = "${var.project}-${var.environment}-api-key"
    Environment = var.environment
    Project     = var.project
  })
}

resource "aws_secretsmanager_secret" "slack_webhook_url" {
  name        = "${var.project}/${var.environment}/slack-webhook-url"
  description = "Slack incoming webhook URL for notifications"

  tags = merge(var.tags, {
    Name        = "${var.project}-${var.environment}-slack-webhook-url"
    Environment = var.environment
    Project     = var.project
  })
}

resource "aws_secretsmanager_secret" "database_config" {
  name        = "${var.project}/${var.environment}/database-config"
  description = "Database connection configuration for the FinOps API"

  tags = merge(var.tags, {
    Name        = "${var.project}-${var.environment}-database-config"
    Environment = var.environment
    Project     = var.project
  })
}

###############################################################################
# AWS Config — Required Tags Rules
###############################################################################

resource "aws_config_config_rule" "required_tags" {
  for_each = toset(var.required_tags)

  name        = "${var.project}-${var.environment}-required-tag-${each.value}"
  description = "Ensures the '${each.value}' tag is present on all taggable resources"

  source {
    owner             = "AWS"
    source_identifier = "REQUIRED_TAGS"
  }

  input_parameters = jsonencode({
    tag1Key = each.value
  })

  tags = merge(var.tags, {
    Name        = "${var.project}-${var.environment}-required-tag-${each.value}"
    Environment = var.environment
    Project     = var.project
  })
}
