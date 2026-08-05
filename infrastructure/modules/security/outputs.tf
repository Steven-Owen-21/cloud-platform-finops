# -----------------------------------------------------------------------------
# GitHub Actions OIDC Outputs
# -----------------------------------------------------------------------------

output "github_actions_oidc_provider_arn" {
  description = "ARN of the GitHub Actions OIDC identity provider"
  value       = aws_iam_openid_connect_provider.github_actions.arn
}

output "github_actions_oidc_provider_url" {
  description = "URL of the GitHub Actions OIDC identity provider"
  value       = aws_iam_openid_connect_provider.github_actions.url
}

# -----------------------------------------------------------------------------
# Lambda Execution Role Outputs
# -----------------------------------------------------------------------------

output "lambda_execution_role_arn" {
  description = "ARN of the Lambda execution IAM role"
  value       = aws_iam_role.lambda_execution.arn
}

output "lambda_execution_role_name" {
  description = "Name of the Lambda execution IAM role"
  value       = aws_iam_role.lambda_execution.name
}

# -----------------------------------------------------------------------------
# Secrets Manager Outputs
# -----------------------------------------------------------------------------

output "secret_arns" {
  description = "Map of secret names to their ARNs"
  value = {
    api_key          = aws_secretsmanager_secret.api_key.arn
    slack_webhook_url = aws_secretsmanager_secret.slack_webhook_url.arn
    database_config  = aws_secretsmanager_secret.database_config.arn
  }
}

output "secret_arns_list" {
  description = "List of all Secrets Manager secret ARNs (for passing to compute module)"
  value = [
    aws_secretsmanager_secret.api_key.arn,
    aws_secretsmanager_secret.slack_webhook_url.arn,
    aws_secretsmanager_secret.database_config.arn,
  ]
}

# -----------------------------------------------------------------------------
# AWS Config Rule Outputs
# -----------------------------------------------------------------------------

output "config_rule_names" {
  description = "Map of required tag key to AWS Config rule name"
  value       = { for k, v in aws_config_config_rule.required_tags : k => v.config_rule_id }
}

output "config_rule_arns" {
  description = "Map of required tag key to AWS Config rule ARN"
  value       = { for k, v in aws_config_config_rule.required_tags : k => v.arn }
}
