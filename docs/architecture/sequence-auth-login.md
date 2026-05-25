# Sequence diagram (CPF login)

```mermaid
sequenceDiagram
  participant Client
  participant APIGW as API Gateway
  participant Lambda as Auth Lambda
  participant Secrets as Secrets Manager
  participant RDS as PostgreSQL RDS
  participant JWT as JWT Signer

  Client->>APIGW: POST /auth/login { cpf }
  APIGW->>Lambda: Invoke Lambda
  Lambda->>Secrets: Get DB/JWT secrets
  Lambda->>RDS: SELECT customer by CPF
  alt customer active
    Lambda->>JWT: Sign access token
    Lambda-->>APIGW: 200 { access_token, expires_in, customer }
  else invalid CPF / inactive / not found
    Lambda-->>APIGW: 4xx error response
  end
```

X-Ray segments and CloudWatch metrics are emitted during the Lambda execution.
