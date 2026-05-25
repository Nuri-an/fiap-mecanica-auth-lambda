variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "fiap-mecanica"
}

variable "environment" {
  description = "Deployment environment (production, staging)"
  type        = string
  default     = "production"
}

variable "aws_region" {
  description = "AWS region for all resources"
  type        = string
  default     = "us-east-1"
}

variable "lambda_function_name" {
  description = "Lambda function name"
  type        = string
  default     = "fiap-mecanica-auth"
}

variable "lambda_zip_path" {
  description = "Path to the bundled Lambda zip (produced by `npm run package`)"
  type        = string
  default     = "../lambda.zip"
}

variable "lambda_memory_mb" {
  description = "Lambda memory allocation in MB"
  type        = number
  default     = 256
}

variable "lambda_timeout_seconds" {
  description = "Lambda timeout in seconds"
  type        = number
  default     = 10
}

variable "jwt_issuer" {
  description = "JWT issuer claim"
  type        = string
  default     = "fiap-mecanica-auth"
}

variable "jwt_audience" {
  description = "JWT audience claim"
  type        = string
  default     = "fiap-mecanica-api"
}

variable "jwt_expires_in_seconds" {
  description = "Access token TTL in seconds"
  type        = number
  default     = 600
}

variable "log_retention_days" {
  description = "CloudWatch log retention in days"
  type        = number
  default     = 14
}

variable "metrics_namespace" {
  description = "CloudWatch metrics namespace for custom EMF metrics"
  type        = string
  default     = "FiapMecanica/AuthLambda"
}

variable "dashboard_name" {
  description = "CloudWatch dashboard name"
  type        = string
  default     = "fiap-mecanica-auth-dashboard"
}
