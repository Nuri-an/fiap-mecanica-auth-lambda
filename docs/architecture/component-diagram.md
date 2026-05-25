# Component diagram (Auth Lambda)

```mermaid
graph LR
  Client[Client / Postman] -->|POST /auth/login| APIGW[API Gateway]
  APIGW --> Lambda[Auth Lambda]
  Lambda -->|Fetch secrets| Secrets[Secrets Manager]
  Lambda -->|Query customer| RDS[(PostgreSQL RDS)]
  Lambda -->|JSON logs + EMF metrics| CloudWatch[(CloudWatch Logs/Metrics)]
  Lambda -->|Trace segments| XRay[AWS X-Ray]
```

This diagram focuses on the serverless authentication flow and its external dependencies.
