# -----------------------------------------------------------------------------
# Governance Module
# AWS Budgets, Cost Anomaly Detection, EventBridge schedules, Lambda functions
# -----------------------------------------------------------------------------

locals {
  name_prefix = "${var.project}-${var.environment}"
}

# -----------------------------------------------------------------------------
# AWS Budget — Alert at 50%, 80%, 100% of monthly limit
# -----------------------------------------------------------------------------

resource "aws_budgets_budget" "monthly" {
  name         = "${local.name_prefix}-monthly-budget"
  budget_type  = "COST"
  limit_amount = var.monthly_budget_limit
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    comparison_operator       = "GREATER_THAN"
    threshold                 = 50
    threshold_type            = "PERCENTAGE"
    notification_type         = "FORECASTED"
    subscriber_sns_topic_arns = [var.sns_topic_arn]
    subscriber_email_addresses = [var.notification_email]
  }

  notification {
    comparison_operator       = "GREATER_THAN"
    threshold                 = 80
    threshold_type            = "PERCENTAGE"
    notification_type         = "ACTUAL"
    subscriber_sns_topic_arns = [var.sns_topic_arn]
    subscriber_email_addresses = [var.notification_email]
  }

  notification {
    comparison_operator       = "GREATER_THAN"
    threshold                 = 100
    threshold_type            = "PERCENTAGE"
    notification_type         = "ACTUAL"
    subscriber_sns_topic_arns = [var.sns_topic_arn]
    subscriber_email_addresses = [var.notification_email]
  }
}

# -----------------------------------------------------------------------------
# Cost Anomaly Detection
# -----------------------------------------------------------------------------

resource "aws_ce_anomaly_monitor" "service" {
  name              = "${local.name_prefix}-anomaly-monitor"
  monitor_type      = "DIMENSIONAL"
  monitor_dimension = "SERVICE"
}

resource "aws_ce_anomaly_subscription" "alerts" {
  name = "${local.name_prefix}-anomaly-subscription"

  monitor_arn_list = [aws_ce_anomaly_monitor.service.arn]

  frequency = "IMMEDIATE"

  threshold_expression {
    dimension {
      key           = "ANOMALY_TOTAL_IMPACT_ABSOLUTE"
      values        = ["5"]
      match_options = ["GREATER_THAN_OR_EQUAL"]
    }
  }

  subscriber {
    type    = "SNS"
    address = var.sns_topic_arn
  }
}

# -----------------------------------------------------------------------------
# SQS Dead Letter Queue — For failed Lambda invocations
# -----------------------------------------------------------------------------

resource "aws_sqs_queue" "lambda_dlq" {
  name                      = "${local.name_prefix}-governance-dlq"
  message_retention_seconds = 1209600 # 14 days
  tags                      = var.tags
}

resource "aws_sqs_queue_policy" "dlq_policy" {
  queue_url = aws_sqs_queue.lambda_dlq.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect    = "Allow"
        Principal = { Service = "lambda.amazonaws.com" }
        Action    = "sqs:SendMessage"
        Resource  = aws_sqs_queue.lambda_dlq.arn
      }
    ]
  })
}

# -----------------------------------------------------------------------------
# EventBridge Rules — Schedules
# -----------------------------------------------------------------------------

# Remediation: scale-down at 18:00 UTC Mon-Fri
resource "aws_cloudwatch_event_rule" "remediation_scale_down" {
  name                = "${local.name_prefix}-remediation-scale-down"
  description         = "Scale down non-prod ECS services outside business hours (18:00 UTC Mon-Fri)"
  schedule_expression = "cron(0 18 ? * MON-FRI *)"
  tags                = var.tags
}

# Remediation: scale-up at 08:00 UTC Mon-Fri
resource "aws_cloudwatch_event_rule" "remediation_scale_up" {
  name                = "${local.name_prefix}-remediation-scale-up"
  description         = "Scale up non-prod ECS services at start of business hours (08:00 UTC Mon-Fri)"
  schedule_expression = "cron(0 8 ? * MON-FRI *)"
  tags                = var.tags
}

# Scanner: daily
resource "aws_cloudwatch_event_rule" "scanner_schedule" {
  name                = "${local.name_prefix}-scanner-daily"
  description         = "Run orphaned resource scanner daily"
  schedule_expression = "rate(1 day)"
  tags                = var.tags
}

# Reporter: monthly on the 1st at 09:00 UTC
resource "aws_cloudwatch_event_rule" "reporter_schedule" {
  name                = "${local.name_prefix}-reporter-monthly"
  description         = "Generate monthly cost report on the 1st of each month"
  schedule_expression = "cron(0 9 1 * ? *)"
  tags                = var.tags
}

# -----------------------------------------------------------------------------
# Lambda Functions
# -----------------------------------------------------------------------------

# --- Remediation Lambda ---

resource "aws_lambda_function" "remediation" {
  function_name = "${local.name_prefix}-finops-remediation"
  description   = "Scales non-prod ECS services down outside business hours and up during business hours"
  role          = var.lambda_execution_role_arn
  handler       = "src/index.handler"
  runtime       = "nodejs20.x"
  timeout       = 60
  memory_size   = 256
  filename      = var.remediation_lambda_filename

  source_code_hash = filebase64sha256(var.remediation_lambda_filename)

  environment {
    variables = {
      ECS_CLUSTER_ARN = var.ecs_cluster_arn
      ENVIRONMENT     = var.environment
      SNS_TOPIC_ARN   = var.sns_topic_arn
    }
  }

  dead_letter_config {
    target_arn = aws_sqs_queue.lambda_dlq.arn
  }

  tags = var.tags
}

# --- Scanner Lambda ---

resource "aws_lambda_function" "scanner" {
  function_name = "${local.name_prefix}-finops-scanner"
  description   = "Scans for orphaned AWS resources (unattached EBS, unused EIPs, idle ALBs)"
  role          = var.lambda_execution_role_arn
  handler       = "src/index.handler"
  runtime       = "nodejs20.x"
  timeout       = 120
  memory_size   = 256
  filename      = var.scanner_lambda_filename

  source_code_hash = filebase64sha256(var.scanner_lambda_filename)

  environment {
    variables = {
      SNS_TOPIC_ARN              = var.sns_topic_arn
      DYNAMODB_SCAN_RESULTS_TABLE = var.dynamodb_scan_results_table_name
      ENVIRONMENT                 = var.environment
    }
  }

  dead_letter_config {
    target_arn = aws_sqs_queue.lambda_dlq.arn
  }

  tags = var.tags
}

# --- Reporter Lambda ---

resource "aws_lambda_function" "reporter" {
  function_name = "${local.name_prefix}-finops-reporter"
  description   = "Generates monthly cost reports and delivers via SNS and Slack"
  role          = var.lambda_execution_role_arn
  handler       = "src/index.handler"
  runtime       = "nodejs20.x"
  timeout       = 120
  memory_size   = 256
  filename      = var.reporter_lambda_filename

  source_code_hash = filebase64sha256(var.reporter_lambda_filename)

  environment {
    variables = {
      SNS_TOPIC_ARN               = var.sns_topic_arn
      SLACK_WEBHOOK_SECRET_ARN    = var.slack_webhook_url_secret_arn
      ENVIRONMENT                 = var.environment
    }
  }

  dead_letter_config {
    target_arn = aws_sqs_queue.lambda_dlq.arn
  }

  tags = var.tags
}

# -----------------------------------------------------------------------------
# EventBridge Targets — Wire rules to Lambda functions
# -----------------------------------------------------------------------------

resource "aws_cloudwatch_event_target" "remediation_scale_down" {
  rule      = aws_cloudwatch_event_rule.remediation_scale_down.name
  target_id = "remediation-scale-down"
  arn       = aws_lambda_function.remediation.arn

  input = jsonencode({ action = "scale-down" })
}

resource "aws_cloudwatch_event_target" "remediation_scale_up" {
  rule      = aws_cloudwatch_event_rule.remediation_scale_up.name
  target_id = "remediation-scale-up"
  arn       = aws_lambda_function.remediation.arn

  input = jsonencode({ action = "scale-up" })
}

resource "aws_cloudwatch_event_target" "scanner" {
  rule      = aws_cloudwatch_event_rule.scanner_schedule.name
  target_id = "scanner-daily"
  arn       = aws_lambda_function.scanner.arn
}

resource "aws_cloudwatch_event_target" "reporter" {
  rule      = aws_cloudwatch_event_rule.reporter_schedule.name
  target_id = "reporter-monthly"
  arn       = aws_lambda_function.reporter.arn
}

# -----------------------------------------------------------------------------
# Lambda Permissions — Allow EventBridge to invoke Lambdas
# -----------------------------------------------------------------------------

resource "aws_lambda_permission" "eventbridge_remediation_scale_down" {
  statement_id  = "AllowEventBridgeScaleDown"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.remediation.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.remediation_scale_down.arn
}

resource "aws_lambda_permission" "eventbridge_remediation_scale_up" {
  statement_id  = "AllowEventBridgeScaleUp"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.remediation.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.remediation_scale_up.arn
}

resource "aws_lambda_permission" "eventbridge_scanner" {
  statement_id  = "AllowEventBridgeScanner"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.scanner.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.scanner_schedule.arn
}

resource "aws_lambda_permission" "eventbridge_reporter" {
  statement_id  = "AllowEventBridgeReporter"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.reporter.function_name
  principal     = "events.amazonaws.com"
  source_arn    = aws_cloudwatch_event_rule.reporter_schedule.arn
}

# -----------------------------------------------------------------------------
# SNS Topic Policy — Allow Budgets and Cost Anomaly Detection to publish
# -----------------------------------------------------------------------------

resource "aws_sns_topic_policy" "budget_anomaly_alerts" {
  arn = var.sns_topic_arn

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "AllowBudgetsPublish"
        Effect    = "Allow"
        Principal = { Service = "budgets.amazonaws.com" }
        Action    = "sns:Publish"
        Resource  = var.sns_topic_arn
      },
      {
        Sid       = "AllowCostAnomalyPublish"
        Effect    = "Allow"
        Principal = { Service = "costalerts.amazonaws.com" }
        Action    = "sns:Publish"
        Resource  = var.sns_topic_arn
      }
    ]
  })
}
