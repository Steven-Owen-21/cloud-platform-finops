# -----------------------------------------------------------------------------
# DynamoDB Table Outputs
# -----------------------------------------------------------------------------

output "cost_data_table_name" {
  description = "Name of the CostData DynamoDB table"
  value       = aws_dynamodb_table.cost_data.name
}

output "cost_data_table_arn" {
  description = "ARN of the CostData DynamoDB table"
  value       = aws_dynamodb_table.cost_data.arn
}

output "scan_results_table_name" {
  description = "Name of the ScanResults DynamoDB table"
  value       = aws_dynamodb_table.scan_results.name
}

output "scan_results_table_arn" {
  description = "ARN of the ScanResults DynamoDB table"
  value       = aws_dynamodb_table.scan_results.arn
}

output "recommendations_table_name" {
  description = "Name of the Recommendations DynamoDB table"
  value       = aws_dynamodb_table.recommendations.name
}

output "recommendations_table_arn" {
  description = "ARN of the Recommendations DynamoDB table"
  value       = aws_dynamodb_table.recommendations.arn
}

# -----------------------------------------------------------------------------
# ECR Repository Outputs
# -----------------------------------------------------------------------------

output "ecr_repository_url" {
  description = "URL of the ECR repository for the FinOps API"
  value       = aws_ecr_repository.finops_api.repository_url
}

output "ecr_repository_arn" {
  description = "ARN of the ECR repository for the FinOps API"
  value       = aws_ecr_repository.finops_api.arn
}
