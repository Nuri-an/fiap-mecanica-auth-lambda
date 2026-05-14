output "lambda_function_name" {
  description = "Name of the auth Lambda function"
  value       = aws_lambda_function.auth.function_name
}

output "lambda_function_arn" {
  description = "ARN of the auth Lambda function"
  value       = aws_lambda_function.auth.arn
}

output "lambda_invoke_arn" {
  description = "Invoke ARN consumed by API Gateway integration"
  value       = aws_lambda_function.auth.invoke_arn
}

output "lambda_security_group_id" {
  description = "Security group attached to the Lambda (RDS SG must allow ingress from this)"
  value       = aws_security_group.lambda.id
}
