variable "management_account_id" {
  description = "AWS account ID of the Management Account (Organizations root)"
  type        = string
}

variable "workload_account_id" {
  description = "AWS account ID of the Workload Account for platform resources"
  type        = string
}

variable "workload_account_email" {
  description = "Email address associated with the Workload Account"
  type        = string
}

variable "allowed_region" {
  description = "AWS region permitted for resource provisioning (enforced by SCP)"
  type        = string
  default     = "eu-west-2"
}

variable "required_tags" {
  description = "List of tag keys that must be present on all taggable resources (enforced by SCP)"
  type        = list(string)
  default     = ["environment", "project", "owner", "cost-centre"]
}

variable "github_actions_oidc_provider_arn" {
  description = "ARN of the GitHub Actions OIDC identity provider in the Workload Account (for PipelineDeployRole trust)"
  type        = string
  default     = ""
}

variable "github_repository" {
  description = "GitHub repository in the format 'owner/repo' permitted to assume the PipelineDeployRole"
  type        = string
  default     = ""
}

variable "tags" {
  description = "Common tags to apply to all resources created by this module"
  type        = map(string)
  default     = {}
}
