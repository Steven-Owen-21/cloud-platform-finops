# =============================================================================
# Organizations Module Outputs
# =============================================================================

# Organizational Units
output "workloads_ou_id" {
  description = "ID of the Workloads Organizational Unit"
  value       = aws_organizations_organizational_unit.workloads.id
}

output "security_ou_id" {
  description = "ID of the Security Organizational Unit"
  value       = aws_organizations_organizational_unit.security.id
}

output "shared_services_ou_id" {
  description = "ID of the Shared-Services Organizational Unit"
  value       = aws_organizations_organizational_unit.shared_services.id
}

# Service Control Policies
output "scp_deny_cloudtrail_disable_id" {
  description = "ID of the SCP that prevents CloudTrail from being disabled"
  value       = aws_organizations_policy.deny_cloudtrail_disable.id
}

output "scp_deny_non_approved_regions_id" {
  description = "ID of the SCP that restricts resource creation to the approved region"
  value       = aws_organizations_policy.deny_non_approved_regions.id
}

output "scp_deny_untagged_resources_id" {
  description = "ID of the SCP that prevents creation of untagged resources"
  value       = aws_organizations_policy.deny_untagged_resources.id
}

# Cross-Account IAM Roles
output "terraform_deploy_role_arn" {
  description = "ARN of the TerraformDeployRole for cross-account infrastructure provisioning"
  value       = aws_iam_role.terraform_deploy.arn
}

output "terraform_deploy_role_name" {
  description = "Name of the TerraformDeployRole"
  value       = aws_iam_role.terraform_deploy.name
}

output "pipeline_deploy_role_arn" {
  description = "ARN of the PipelineDeployRole for GitHub Actions CI/CD deployments"
  value       = aws_iam_role.pipeline_deploy.arn
}

output "pipeline_deploy_role_name" {
  description = "Name of the PipelineDeployRole"
  value       = aws_iam_role.pipeline_deploy.name
}
