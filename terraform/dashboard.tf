resource "aws_cloudwatch_dashboard" "auth" {
  dashboard_name = var.dashboard_name
  dashboard_body = jsonencode({
    widgets = [
      {
        type   = "metric"
        x      = 0
        y      = 0
        width  = 12
        height = 6
        properties = {
          title  = "Lambda invocations / errors / throttles"
          region = var.aws_region
          stat   = "Sum"
          period = 300
          metrics = [
            ["AWS/Lambda", "Invocations", "FunctionName", var.lambda_function_name],
            [".", "Errors", ".", "."],
            [".", "Throttles", ".", "."],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 0
        width  = 12
        height = 6
        properties = {
          title  = "Lambda duration (p50/p95)"
          region = var.aws_region
          period = 300
          metrics = [
            ["AWS/Lambda", "Duration", "FunctionName", var.lambda_function_name, { stat = "p50" }],
            [".", "Duration", ".", ".", { stat = "p95" }],
          ]
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 6
        width  = 12
        height = 6
        properties = {
          title  = "Auth latency (p50/p95)"
          region = var.aws_region
          period = 300
          metrics = [
            [
              var.metrics_namespace,
              "AuthLatencyMs",
              "service",
              "fiap-mecanica-auth-lambda",
              "env",
              var.environment,
              "route",
              "POST /auth/login",
              { stat = "p50" },
            ],
            [
              ".",
              "AuthLatencyMs",
              "service",
              "fiap-mecanica-auth-lambda",
              "env",
              var.environment,
              "route",
              "POST /auth/login",
              { stat = "p95" },
            ],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 6
        width  = 12
        height = 6
        properties = {
          title  = "Auth success vs failure"
          region = var.aws_region
          stat   = "Sum"
          period = 300
          metrics = [
            [
              var.metrics_namespace,
              "AuthSuccess",
              "service",
              "fiap-mecanica-auth-lambda",
              "env",
              var.environment,
              "route",
              "POST /auth/login",
            ],
            [
              ".",
              "AuthFailure",
              "service",
              "fiap-mecanica-auth-lambda",
              "env",
              var.environment,
              "route",
              "POST /auth/login",
            ],
          ]
        }
      },
      {
        type   = "metric"
        x      = 0
        y      = 12
        width  = 12
        height = 6
        properties = {
          title  = "Auth error categories"
          region = var.aws_region
          stat   = "Sum"
          period = 300
          metrics = [
            [
              var.metrics_namespace,
              "InvalidRequest",
              "service",
              "fiap-mecanica-auth-lambda",
              "env",
              var.environment,
              "route",
              "POST /auth/login",
            ],
            [
              ".",
              "InvalidCpf",
              "service",
              "fiap-mecanica-auth-lambda",
              "env",
              var.environment,
              "route",
              "POST /auth/login",
            ],
            [
              ".",
              "CustomerNotFound",
              "service",
              "fiap-mecanica-auth-lambda",
              "env",
              var.environment,
              "route",
              "POST /auth/login",
            ],
            [
              ".",
              "CustomerInactive",
              "service",
              "fiap-mecanica-auth-lambda",
              "env",
              var.environment,
              "route",
              "POST /auth/login",
            ],
          ]
        }
      },
      {
        type   = "metric"
        x      = 12
        y      = 12
        width  = 12
        height = 6
        properties = {
          title  = "Postgres query latency (p95)"
          region = var.aws_region
          period = 300
          metrics = [
            [
              var.metrics_namespace,
              "DbQueryLatencyMs",
              "service",
              "fiap-mecanica-auth-lambda",
              "env",
              var.environment,
              "dependency",
              "postgres",
              { stat = "p95" },
            ],
          ]
        }
      },
    ]
  })
}
