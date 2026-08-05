# -----------------------------------------------------------------------------
# SNS Topics
# -----------------------------------------------------------------------------

resource "aws_sns_topic" "infrastructure_events" {
  name = "${var.project}-${var.environment}-infrastructure-events"

  tags = merge(var.tags, {
    Name        = "${var.project}-${var.environment}-infrastructure-events"
    Environment = var.environment
    Module      = "notifications"
  })
}

resource "aws_sns_topic" "deployment_status" {
  name = "${var.project}-${var.environment}-deployment-status"

  tags = merge(var.tags, {
    Name        = "${var.project}-${var.environment}-deployment-status"
    Environment = var.environment
    Module      = "notifications"
  })
}

resource "aws_sns_topic" "cost_alerts" {
  name = "${var.project}-${var.environment}-cost-alerts"

  tags = merge(var.tags, {
    Name        = "${var.project}-${var.environment}-cost-alerts"
    Environment = var.environment
    Module      = "notifications"
  })
}

# -----------------------------------------------------------------------------
# SNS Topic Policies — Allow CloudWatch Alarms and AWS Budgets to publish
# -----------------------------------------------------------------------------

data "aws_caller_identity" "current" {}

data "aws_iam_policy_document" "sns_topic_policy" {
  statement {
    sid    = "AllowCloudWatchAlarms"
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["cloudwatch.amazonaws.com"]
    }

    actions   = ["sns:Publish"]
    resources = ["*"]

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }

  statement {
    sid    = "AllowBudgets"
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["budgets.amazonaws.com"]
    }

    actions   = ["sns:Publish"]
    resources = ["*"]

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }

  statement {
    sid    = "AllowCostAnomalyDetection"
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["costalerts.amazonaws.com"]
    }

    actions   = ["sns:Publish"]
    resources = ["*"]

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }
}

resource "aws_sns_topic_policy" "infrastructure_events" {
  arn    = aws_sns_topic.infrastructure_events.arn
  policy = data.aws_iam_policy_document.sns_topic_policy.json
}

resource "aws_sns_topic_policy" "deployment_status" {
  arn    = aws_sns_topic.deployment_status.arn
  policy = data.aws_iam_policy_document.sns_topic_policy.json
}

resource "aws_sns_topic_policy" "cost_alerts" {
  arn    = aws_sns_topic.cost_alerts.arn
  policy = data.aws_iam_policy_document.sns_topic_policy.json
}

# -----------------------------------------------------------------------------
# Email Subscriptions
# -----------------------------------------------------------------------------

resource "aws_sns_topic_subscription" "infrastructure_events_email" {
  count = var.enable_email_subscription ? 1 : 0

  topic_arn = aws_sns_topic.infrastructure_events.arn
  protocol  = "email"
  endpoint  = var.notification_email
}

resource "aws_sns_topic_subscription" "deployment_status_email" {
  count = var.enable_email_subscription ? 1 : 0

  topic_arn = aws_sns_topic.deployment_status.arn
  protocol  = "email"
  endpoint  = var.notification_email
}

resource "aws_sns_topic_subscription" "cost_alerts_email" {
  count = var.enable_email_subscription ? 1 : 0

  topic_arn = aws_sns_topic.cost_alerts.arn
  protocol  = "email"
  endpoint  = var.notification_email
}

# -----------------------------------------------------------------------------
# Lambda Subscriptions (Slack webhook delivery)
# -----------------------------------------------------------------------------

resource "aws_sns_topic_subscription" "infrastructure_events_lambda" {
  count = var.slack_lambda_arn != "" ? 1 : 0

  topic_arn = aws_sns_topic.infrastructure_events.arn
  protocol  = "lambda"
  endpoint  = var.slack_lambda_arn
}

resource "aws_sns_topic_subscription" "deployment_status_lambda" {
  count = var.slack_lambda_arn != "" ? 1 : 0

  topic_arn = aws_sns_topic.deployment_status.arn
  protocol  = "lambda"
  endpoint  = var.slack_lambda_arn
}

resource "aws_sns_topic_subscription" "cost_alerts_lambda" {
  count = var.slack_lambda_arn != "" ? 1 : 0

  topic_arn = aws_sns_topic.cost_alerts.arn
  protocol  = "lambda"
  endpoint  = var.slack_lambda_arn
}

# Grant SNS permission to invoke the Lambda function
resource "aws_lambda_permission" "infrastructure_events_sns" {
  count = var.slack_lambda_arn != "" ? 1 : 0

  statement_id  = "AllowSNSInvoke-infrastructure-events"
  action        = "lambda:InvokeFunction"
  function_name = var.slack_lambda_arn
  principal     = "sns.amazonaws.com"
  source_arn    = aws_sns_topic.infrastructure_events.arn
}

resource "aws_lambda_permission" "deployment_status_sns" {
  count = var.slack_lambda_arn != "" ? 1 : 0

  statement_id  = "AllowSNSInvoke-deployment-status"
  action        = "lambda:InvokeFunction"
  function_name = var.slack_lambda_arn
  principal     = "sns.amazonaws.com"
  source_arn    = aws_sns_topic.deployment_status.arn
}

resource "aws_lambda_permission" "cost_alerts_sns" {
  count = var.slack_lambda_arn != "" ? 1 : 0

  statement_id  = "AllowSNSInvoke-cost-alerts"
  action        = "lambda:InvokeFunction"
  function_name = var.slack_lambda_arn
  principal     = "sns.amazonaws.com"
  source_arn    = aws_sns_topic.cost_alerts.arn
}
