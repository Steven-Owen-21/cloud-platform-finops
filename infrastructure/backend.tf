terraform {
  backend "s3" {
    bucket         = "cloud-platform-finops-tfstate"
    key            = "infrastructure/terraform.tfstate"
    region         = "eu-west-2"
    dynamodb_table = "cloud-platform-finops-tflock"
    encrypt        = true
  }
}
