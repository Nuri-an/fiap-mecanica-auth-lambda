# Implementation status — Auth Lambda (Pessoa 3)

**Last updated:** 2026-05-23  
**Scope:** `fiap-mecanica-auth-lambda` only

## ✅ Implemented
### Tracing
- AWS X-Ray **active tracing** enabled in Terraform.
- X-Ray SDK instrumentation for:
  - Lambda handler segments/subsegments.
  - AWS SDK v3 (Secrets Manager client capture).
  - PostgreSQL query subsegment.
- Trace ID propagated into structured logs (`traceId`).

### Metrics
- CloudWatch **EMF** custom metrics:
  - `AuthLatencyMs`, `AuthSuccess`, `AuthFailure`
  - Error categories: `InvalidRequest`, `InvalidCpf`, `CustomerNotFound`, `CustomerInactive`
  - `DbQueryLatencyMs`
- Dimensions: `service`, `env`, `route` (and `dependency` for DB).

### Dashboards
- CloudWatch dashboard provisioned via Terraform:
  - Lambda invocations/errors/throttles
  - Duration p50/p95
  - Auth latency p50/p95
  - Success vs failure
  - Error category counts
  - DB query latency p95

### Documentation
- Component diagram: `docs/architecture/component-diagram.md`
- Sequence diagram: `docs/architecture/sequence-auth-login.md`
- ADR: `docs/adr/0001-observability-stack.md`
- ER/modeling: `docs/database/er-diagram.md`
- README links for observability + docs

## ⚙️ Terraform changes
- `aws_lambda_function`:
  - `tracing_config { mode = "Active" }`
  - `METRICS_NAMESPACE` env var
- IAM:
  - `AWSXRayDaemonWriteAccess` policy attached
- CloudWatch:
  - Log group retention already set
  - Dashboard created via `dashboard.tf`

## 📦 Dependency updates
- `aws-xray-sdk-core`
- `aws-embedded-metrics`

## ⏳ Requires an AWS environment to finalize
- Apply Terraform to create:
  - Lambda tracing config in AWS
  - CloudWatch dashboard
- Verify:
  - X-Ray traces visible after invocations
  - Custom metrics appear in CloudWatch

