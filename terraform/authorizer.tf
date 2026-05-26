# Lambda Authorizer for API Gateway

resource "aws_lambda_function" "authorizer" {
  filename         = data.archive_file.authorizer.output_path
  function_name    = "fiap-mecanica-authorizer"
  role             = aws_iam_role.authorizer_role.arn
  handler          = "dist/authorizer.authorizer"
  runtime          = "nodejs18.x"
  source_code_hash = data.archive_file.authorizer.output_base64sha256
  timeout          = 30
  memory_size      = 256

  environment {
    variables = {
      JWT_SECRET_ARN = aws_secretsmanager_secret.jwt_secret.arn
      JWT_ISSUER     = "fiap-mecanica-auth"
      JWT_AUDIENCE   = "fiap-mecanica-api"
      NODE_ENV       = "production"
      LOG_LEVEL      = "info"
      AWS_REGION     = var.aws_region
    }
  }

  vpc_config {
    subnet_ids         = var.private_subnet_ids
    security_group_ids = [aws_security_group.authorizer.id]
  }

  layers = [var.lambda_layers_arn]

  depends_on = [
    aws_iam_role_policy.authorizer_policy,
    aws_cloudwatch_log_group.authorizer_logs
  ]

  tags = {
    Name        = "fiap-mecanica-authorizer"
    Environment = var.environment
  }
}

# Archive authorizer code
data "archive_file" "authorizer" {
  type        = "zip"
  source_dir  = "${path.module}/../dist"
  output_path = "${path.module}/../dist/authorizer.zip"

  depends_on = [null_resource.build_authorizer]
}

# Build authorizer
resource "null_resource" "build_authorizer" {
  provisioner "local-exec" {
    command     = "cd ${path.module}/.. && npm run build"
    working_dir = path.module
  }

  triggers = {
    source = filebase64sha256("${path.module}/../src/authorizer.ts")
  }
}

# IAM Role for Authorizer
resource "aws_iam_role" "authorizer_role" {
  name = "fiap-mecanica-authorizer-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Name        = "fiap-mecanica-authorizer-role"
    Environment = var.environment
  }
}

# IAM Policy for Authorizer
resource "aws_iam_role_policy" "authorizer_policy" {
  name = "fiap-mecanica-authorizer-policy"
  role = aws_iam_role.authorizer_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "logs:CreateLogGroup",
          "logs:CreateLogStream",
          "logs:PutLogEvents"
        ]
        Resource = "arn:aws:logs:${var.aws_region}:${data.aws_caller_identity.current.account_id}:log-group:/aws/lambda/fiap-mecanica-authorizer*"
      },
      {
        Effect = "Allow"
        Action = [
          "ec2:CreateNetworkInterface",
          "ec2:DescribeNetworkInterfaces",
          "ec2:DeleteNetworkInterface"
        ]
        Resource = "*"
      },
      {
        Effect = "Allow"
        Action = [
          "secretsmanager:GetSecretValue"
        ]
        Resource = [
          aws_secretsmanager_secret.jwt_secret.arn,
          "${aws_secretsmanager_secret.jwt_secret.arn}:*"
        ]
      },
      {
        Effect = "Allow"
        Action = [
          "xray:PutTraceSegments",
          "xray:PutTelemetryRecords"
        ]
        Resource = "*"
      }
    ]
  })
}

# CloudWatch Log Group
resource "aws_cloudwatch_log_group" "authorizer_logs" {
  name              = "/aws/lambda/fiap-mecanica-authorizer"
  retention_in_days = 7

  tags = {
    Name        = "fiap-mecanica-authorizer-logs"
    Environment = var.environment
  }
}

# Security Group for Authorizer Lambda
resource "aws_security_group" "authorizer" {
  name        = "fiap-mecanica-authorizer-sg"
  description = "Security group for authorizer Lambda"
  vpc_id      = var.vpc_id

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name        = "fiap-mecanica-authorizer-sg"
    Environment = var.environment
  }
}

# API Gateway Authorizer
resource "aws_apigatewayv2_authorizer" "jwt_authorizer" {
  api_id           = aws_apigatewayv2_api.api.id
  authorizer_type  = "TOKEN"
  authorizer_uri   = aws_lambda_function.authorizer.invoke_arn
  identity_source  = "method.request.header.Authorization"
  name             = "jwt-authorizer"
  authorizer_payload_format_version = "2.0"

  enable_simple_responses = true

  depends_on = [
    aws_lambda_permission.api_gateway_invoke
  ]
}

# Lambda Permission for API Gateway to invoke Authorizer
resource "aws_lambda_permission" "api_gateway_invoke" {
  statement_id  = "AllowAPIGatewayInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.authorizer.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.api.execution_arn}/*/*"
}

# Associate authorizer with protected routes
resource "aws_apigatewayv2_route" "protected_routes" {
  for_each = toset([
    "GET /service-orders",
    "POST /service-orders",
    "GET /service-orders/{id}",
    "PUT /service-orders/{id}",
    "PATCH /service-orders/{id}/status",
    "GET /customers",
    "POST /customers",
    "GET /customers/{id}",
    "GET /vehicles",
    "POST /vehicles",
    "GET /vehicles/{id}",
    "GET /mechanics",
    "GET /mechanics/{id}"
  ])

  api_id             = aws_apigatewayv2_api.api.id
  route_key          = each.value
  target             = "http_proxy"
  target_uri         = var.api_alb_dns
  authorization_type = "CUSTOM"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt_authorizer.id

  depends_on = [aws_apigatewayv2_stage.prod]
}

# Outputs
output "authorizer_function_arn" {
  description = "ARN of the authorizer Lambda function"
  value       = aws_lambda_function.authorizer.arn
}

output "authorizer_function_name" {
  description = "Name of the authorizer Lambda function"
  value       = aws_lambda_function.authorizer.function_name
}

output "api_gateway_authorizer_id" {
  description = "API Gateway authorizer ID"
  value       = aws_apigatewayv2_authorizer.jwt_authorizer.id
}
