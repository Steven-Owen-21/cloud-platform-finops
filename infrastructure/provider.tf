provider "aws" {
  region = var.aws_region

  assume_role {
    role_arn     = "arn:aws:iam::${var.workload_account_id}:role/TerraformDeployRole"
    session_name = "terraform-${var.environment}"
  }

  default_tags {
    tags = local.default_tags
  }
}
