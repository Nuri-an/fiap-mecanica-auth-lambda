# Security group used to attach the Lambda to the same VPC as RDS.
# The RDS SG (from Pessoa 2's infra-k8s stack) must allow ingress from this SG.
resource "aws_security_group" "lambda" {
  name        = "${var.lambda_function_name}-sg"
  description = "Egress security group for the auth Lambda"
  vpc_id      = data.terraform_remote_state.k8s.outputs.vpc_id

  egress {
    description = "Allow all egress (to RDS + Secrets Manager VPC endpoint or NAT)"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Project     = var.project_name
    Environment = var.environment
  }
}

resource "aws_cloudwatch_log_group" "lambda" {
  name              = "/aws/lambda/${var.lambda_function_name}"
  retention_in_days = var.log_retention_days

  tags = {
    Project     = var.project_name
    Environment = var.environment
  }
}

resource "aws_lambda_function" "auth" {
  function_name    = var.lambda_function_name
  role             = aws_iam_role.lambda_exec.arn
  runtime          = "nodejs20.x"
  handler          = "index.handler"
  filename         = var.lambda_zip_path
  source_code_hash = filebase64sha256(var.lambda_zip_path)
  memory_size      = var.lambda_memory_mb
  timeout          = var.lambda_timeout_seconds

  vpc_config {
    subnet_ids         = data.terraform_remote_state.k8s.outputs.private_subnet_ids
    security_group_ids = [aws_security_group.lambda.id]
  }

  environment {
    variables = {
      NODE_ENV               = var.environment
      LOG_LEVEL              = "info"
      DB_SECRET_ARN          = data.terraform_remote_state.k8s.outputs.db_secret_arn
      JWT_SECRET_ARN         = data.terraform_remote_state.k8s.outputs.jwt_secret_arn
      JWT_ISSUER             = var.jwt_issuer
      JWT_AUDIENCE           = var.jwt_audience
      JWT_EXPIRES_IN_SECONDS = tostring(var.jwt_expires_in_seconds)
      METRICS_NAMESPACE      = var.metrics_namespace
    }
  }

  tracing_config {
    mode = "Active"
  }

  depends_on = [
    aws_iam_role_policy_attachment.lambda_basic_exec,
    aws_iam_role_policy_attachment.lambda_vpc_access,
    aws_iam_role_policy_attachment.lambda_xray,
    aws_iam_role_policy_attachment.lambda_secrets_read,
    aws_cloudwatch_log_group.lambda,
  ]

  tags = {
    Project     = var.project_name
    Environment = var.environment
  }
}

# Allow API Gateway (from infra-k8s) to invoke this Lambda.
resource "aws_lambda_permission" "api_gateway_invoke" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.auth.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${data.terraform_remote_state.k8s.outputs.api_gateway_execution_arn}/*/*"
}
