# Auth Lambda — Continuation Notes

> Working doc to pick up tomorrow. Captures decisions made so far, deployment
> prerequisites, and open questions.

## Context

Tech Challenge Phase 3 mandates a serverless CPF-login function fronted by
API Gateway, with the rest of the app on EKS — split across 4 repos:

1. `fiap-mecanica-auth-lambda` — this repo (Lambda + Terraform + CI/CD)
2. `fiap-mecanica-k8s` — Terraform for VPC, EKS, API Gateway, Secrets Manager
3. `fiap-mecanica-db` — Terraform for the managed RDS PostgreSQL
4. `fiap-mecanica-api` — NestJS app running in EKS

We are working in the **new 4-project split** (`fiap-mecanica-auth-lambda` and
sibling repos). The old monolith at `/Users/julioejacque/Documents/projects/fiap/FiapMecanica/`
(its own `src/`, `prisma/`, `docker-compose.yml`, etc.) stays untouched for now.

## Decisions made so far

- **Scope** — work in the 4-repo split. Do not delete legacy sessions in the
  old monolith yet (per user instruction 2026-05-19).
- **Login flow target** — `POST /auth/login` is served by this Lambda
  (via API Gateway). The NestJS app in `fiap-mecanica-api` keeps `JwtStrategy`
  + `JwtAuthGuard` only — for validating tokens minted here. Local
  login (`LocalStrategy`, `LocalAuthGuard`, `AuthService.validateUser`)
  on the API side should eventually be removed, but not yet.

## What's already implemented in this repo

Clean Architecture is in place — see `README.md` for the full tree.

- `domain/` — `AuthCustomer` entity, `Document` CPF value object (with digit-validation tests)
- `application/` — `AuthenticateByCpfUseCase` + `CustomerRepositoryPort` + `TokenSignerPort`
- `infrastructure/` — `pg` repository, `jsonwebtoken` signer, Secrets Manager loader, pino logger
- `presentation/` — `AuthHandler` (HTTP error mapping), `LoginDto` parser
- `main.ts` — composition root + Lambda entrypoint
- `terraform/` — Lambda + IAM + SG + log group + API Gateway permission
- `.github/workflows/` — `ci.yml` (test/lint/validate) + `cd.yml` (test/build/zip/apply/smoke)

## Deployment — prerequisites checklist

These must all be true before `terraform apply` works.

- [ ] **S3 backend bucket** `fiap-mecanica-terraform-state` exists in `us-east-1`
      (shared across all 4 repos). Bootstrap once:
      ```bash
      aws s3api create-bucket --bucket fiap-mecanica-terraform-state --region us-east-1
      aws s3api put-bucket-versioning --bucket fiap-mecanica-terraform-state \
        --versioning-configuration Status=Enabled
      ```

- [ ] **K8s/networking stack** (`fiap-mecanica-k8s`) is applied to completion,
      exposing these remote-state outputs (consumed in `terraform/main.tf`):
      - `vpc_id`
      - `private_subnet_ids`
      - `rds_security_group_id`
      - `db_secret_arn`
      - `jwt_secret_arn`
      - `api_gateway_execution_arn`

- [ ] **Secrets Manager secrets** populated:
      - DB secret — plain Postgres URL **or** JSON `{"DATABASE_URL":"postgres://..."}` (see `secrets-loader.ts:30`)
      - JWT secret — plain string used as HMAC signing key (suggested: 64 random hex chars)

- [ ] **RDS security group** allows ingress on 5432 from the Lambda SG
      (this stack exposes `lambda_security_group_id` as an output).

- [ ] **AWS credentials**
      - Local: `aws configure` / `AWS_PROFILE`
      - CI: GitHub repo secrets `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
        (referenced in `.github/workflows/cd.yml:51-52`). Optional repo var
        `AWS_REGION` (defaults to `us-east-1`).

## Deploy paths

### A. CI/CD (preferred)
Push to `main` (or push a `v*` tag) → `cd.yml` runs `npm ci` → tests → build →
zip `dist/` → `terraform init/plan/apply` → smoke-test with `aws lambda invoke`.

### B. Local
```bash
cd fiap-mecanica-auth-lambda
npm ci
npm run package        # builds dist/ and produces ./lambda.zip
cd terraform
terraform init
terraform plan
terraform apply
```

## Open questions / blockers to resolve tomorrow

1. **State of the four prerequisites above** — which are already done?
   - Does the S3 state bucket exist? (`aws s3 ls s3://fiap-mecanica-terraform-state`)
   - Is the k8s stack applied with all 6 outputs? (`cd ../fiap-mecanica-k8s && terraform output`)
   - Are the two Secrets Manager secrets created and populated?
   - Are AWS credentials in place (local + GitHub)?

2. **Old NestJS local-login removal** — when do we cut over `fiap-mecanica-api`
   to delete `AuthController.login`, `LocalStrategy`, `LocalAuthGuard`,
   `AuthService.validateUser`? Decision today: **keep both for now**, revisit
   after the Lambda is live end-to-end via API Gateway.

3. **API Gateway route wiring** — confirm where the `POST /auth/login` →
   Lambda integration lives (this repo only grants `lambda:InvokeFunction`;
   the route + integration are presumably in `fiap-mecanica-k8s`). Need
   to verify.

4. **Tfvars** — do we want a `terraform/terraform.tfvars` (or per-env
   `production.tfvars` / `staging.tfvars`) committed, or stay on defaults?

5. **Branch strategy** — `main` is protected per the PDF rules. Confirm
   `develop` exists as the integration branch and PR-only is enforced on
   GitHub.

## Useful pointers

- README: `README.md` (architecture, API contract, JWT payload, env vars)
- Terraform: `terraform/main.tf`, `terraform/lambda.tf`, `terraform/iam.tf`,
  `terraform/variables.tf`, `terraform/outputs.tf`
- CI: `.github/workflows/ci.yml`
- CD: `.github/workflows/cd.yml`
- Secrets shape: `src/infrastructure/config/secrets-loader.ts`
claude --resume c6fd3f55-cf64-4852-99c3-0cf8d307f478