terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  backend "s3" {
    bucket = "fiap-mecanica-terraform-state"
    key    = "lambda/terraform.tfstate"
    region = "us-east-1"
  }
}

provider "aws" {
  region = var.aws_region
}

# Consume outputs from the platform (k8s) stack.
# Expected outputs: vpc_id, private_subnet_ids, api_gateway_execution_arn, jwt_secret_arn.
data "terraform_remote_state" "k8s" {
  backend = "s3"
  config = {
    bucket = "fiap-mecanica-terraform-state"
    key    = "k8s/terraform.tfstate"
    region = "us-east-1"
  }
}

# Consume outputs from the database stack.
# Expected outputs: db_secret_arn.
data "terraform_remote_state" "db" {
  backend = "s3"
  config = {
    bucket = "fiap-mecanica-terraform-state"
    key    = "db/terraform.tfstate"
    region = "us-east-1"
  }
}
