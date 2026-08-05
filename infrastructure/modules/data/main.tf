locals {
  name_prefix = var.table_name_prefix != "" ? var.table_name_prefix : var.project
}

# -----------------------------------------------------------------------------
# DynamoDB Tables
# -----------------------------------------------------------------------------

resource "aws_dynamodb_table" "cost_data" {
  name         = "${local.name_prefix}-${var.environment}-cost-data"
  billing_mode = "PAY_PER_REQUEST"

  hash_key  = "pk"
  range_key = "sk"

  attribute {
    name = "pk"
    type = "S"
  }

  attribute {
    name = "sk"
    type = "S"
  }

  point_in_time_recovery {
    enabled = true
  }

  tags = merge(var.tags, {
    Name        = "${local.name_prefix}-${var.environment}-cost-data"
    Environment = var.environment
    Project     = var.project
  })
}

resource "aws_dynamodb_table" "scan_results" {
  name         = "${local.name_prefix}-${var.environment}-scan-results"
  billing_mode = "PAY_PER_REQUEST"

  hash_key  = "pk"
  range_key = "sk"

  attribute {
    name = "pk"
    type = "S"
  }

  attribute {
    name = "sk"
    type = "S"
  }

  point_in_time_recovery {
    enabled = true
  }

  tags = merge(var.tags, {
    Name        = "${local.name_prefix}-${var.environment}-scan-results"
    Environment = var.environment
    Project     = var.project
  })
}

resource "aws_dynamodb_table" "recommendations" {
  name         = "${local.name_prefix}-${var.environment}-recommendations"
  billing_mode = "PAY_PER_REQUEST"

  hash_key  = "pk"
  range_key = "sk"

  attribute {
    name = "pk"
    type = "S"
  }

  attribute {
    name = "sk"
    type = "S"
  }

  point_in_time_recovery {
    enabled = true
  }

  tags = merge(var.tags, {
    Name        = "${local.name_prefix}-${var.environment}-recommendations"
    Environment = var.environment
    Project     = var.project
  })
}

# -----------------------------------------------------------------------------
# ECR Repository
# -----------------------------------------------------------------------------

resource "aws_ecr_repository" "finops_api" {
  name                 = var.ecr_repository_name
  image_tag_mutability = "MUTABLE"
  force_delete         = false

  image_scanning_configuration {
    scan_on_push = true
  }

  tags = merge(var.tags, {
    Name        = var.ecr_repository_name
    Environment = var.environment
    Project     = var.project
  })
}

resource "aws_ecr_lifecycle_policy" "finops_api" {
  repository = aws_ecr_repository.finops_api.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep only the last ${var.ecr_max_untagged_images} untagged images"
        selection = {
          tagStatus   = "untagged"
          countType   = "imageCountMoreThan"
          countNumber = var.ecr_max_untagged_images
        }
        action = {
          type = "expire"
        }
      },
      {
        rulePriority = 2
        description  = "Keep only the last ${var.ecr_max_tagged_images} tagged images"
        selection = {
          tagStatus     = "tagged"
          tagPrefixList = ["v", "sha-", "latest"]
          countType     = "imageCountMoreThan"
          countNumber   = var.ecr_max_tagged_images
        }
        action = {
          type = "expire"
        }
      }
    ]
  })
}
