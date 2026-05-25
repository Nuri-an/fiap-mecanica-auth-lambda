# FiapMecanica — Auth Lambda

CPF-based authentication AWS Lambda for the FiapMecanica workshop management system.
Part of the 4-repo split (Repository 1: Lambda).

## Responsibilities

1. Receive `POST /auth/login { "cpf": "..." }` from API Gateway.
2. Validate the CPF (digit algorithm).
3. Look up the customer in RDS PostgreSQL (`customers` table, `documentType = 'CPF'`, `active = true`).
4. Sign and return a JWT consumed by the EKS application.

## Architecture (Clean Architecture)

```
src/
├── domain/               # Pure business rules (no AWS, no DB, no framework)
│   ├── entities/         # AuthCustomer
│   └── value-objects/    # Document (CPF validation, ported from main app)
├── application/          # Use cases + port abstractions
│   ├── ports/            # CustomerRepositoryPort, TokenSignerPort
│   └── use-cases/        # AuthenticateByCpfUseCase
├── infrastructure/       # Adapters for external systems
│   ├── config/           # Secrets Manager loader
│   ├── database/         # pg connection pool
│   ├── repositories/     # CustomerRepository (pg implementation)
│   ├── security/         # JwtTokenSigner (jsonwebtoken implementation)
│   └── observability/    # pino logger
├── presentation/         # Lambda-specific adapters
│   ├── dtos/             # LoginDto + parser
│   └── handlers/         # AuthHandler (HTTP error mapping)
├── shared/
│   └── exceptions/       # Domain exception hierarchy
└── main.ts               # Composition root + Lambda entrypoint
```

Layers depend **inward only**: presentation → application → domain.
Infrastructure implements application ports.
The Lambda runtime never appears in domain/application code.

## Scripts

| Command | Description |
|---|---|
| `npm test` | Run unit tests (Jest) |
| `npm run test:cov` | Run unit tests with coverage |
| `npm run lint` | Lint + auto-fix |
| `npm run build` | Bundle to `dist/index.js` via esbuild |
| `npm run package` | Build + zip → `lambda.zip` (consumed by Terraform) |

## Deployment

### Prerequisites
- Pessoa 2's `fiap-mecanica-infra-k8s` Terraform stack must be applied first, with these outputs exposed:
  - `vpc_id`
  - `private_subnet_ids`
  - `rds_security_group_id`
  - `db_secret_arn` (Secrets Manager ARN containing `DATABASE_URL`)
  - `jwt_secret_arn` (Secrets Manager ARN containing the JWT signing key)
  - `api_gateway_execution_arn`
- AWS credentials configured (CI uses GitHub Secrets `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`).
- S3 bucket `fiap-mecanica-terraform-state` (shared across the 4 repos).

### Local deploy
```bash
npm ci
npm run package
cd terraform
terraform init
terraform apply
```

### CI/CD
- **CI** (`ci.yml`) — runs on PRs and pushes to `main`/`develop`: unit tests, lint, build, `terraform validate`.
- **CD** (`cd.yml`) — runs on push to `main` or `v*` tag: build → zip → `terraform apply` → smoke test the deployed Lambda.

## Configuration

Runtime configuration is supplied as Lambda environment variables (set by Terraform):

| Variable | Description | Default |
|---|---|---|
| `DB_SECRET_ARN` | Secrets Manager ARN for the database connection string | (required) |
| `JWT_SECRET_ARN` | Secrets Manager ARN for the JWT signing key | (required) |
| `JWT_ISSUER` | JWT `iss` claim | `fiap-mecanica-auth` |
| `JWT_AUDIENCE` | JWT `aud` claim | `fiap-mecanica-api` |
| `JWT_EXPIRES_IN_SECONDS` | Access token TTL | `600` |
| `LOG_LEVEL` | pino log level | `info` |
| `METRICS_NAMESPACE` | CloudWatch EMF namespace for custom metrics | `FiapMecanica/AuthLambda` |

## Observability

- **Tracing**: AWS X-Ray is enabled for the Lambda via Terraform.
- **Metrics**: Custom CloudWatch EMF metrics are emitted for auth latency, success/failure, error categories, and DB query latency.
- **Dashboard**: A CloudWatch dashboard is provisioned via Terraform.

## Documentation

- Component diagram: `docs/architecture/component-diagram.md`
- Sequence diagram: `docs/architecture/sequence-auth-login.md`
- ADRs: `docs/adr/0001-observability-stack.md`
- ER/modeling: `docs/database/er-diagram.md`

## API contract

### Request
```http
POST /auth/login
Content-Type: application/json

{ "cpf": "123.456.789-09" }
```

### Success — 200
```json
{
  "access_token": "<jwt>",
  "token_type": "Bearer",
  "expires_in": 600,
  "customer": { "id": "...", "name": "...", "cpf": "12345678909" }
}
```

### Errors
| Status | `error` code | When |
|---|---|---|
| 400 | `invalid_request` | Missing/invalid body or `cpf` field |
| 400 | `invalid_cpf` | CPF failed digit validation |
| 403 | `customer_inactive` | Customer exists but `active = false` |
| 404 | `customer_not_found` | No customer with that CPF |
| 500 | `internal_error` | Unexpected server error |

## JWT payload shape

```json
{
  "sub": "<customer-id>",
  "cpf": "12345678909",
  "name": "John Doe",
  "iss": "fiap-mecanica-auth",
  "aud": "fiap-mecanica-api",
  "iat": 1700000000,
  "exp": 1700000600
}
```

The EKS NestJS app validates this payload via its `JwtStrategy` (`sub` → `userId`, plus `cpf` and `name`).
