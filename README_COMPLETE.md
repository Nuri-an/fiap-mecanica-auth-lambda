# FiapMecanica Auth Lambda - Documentação Completa

## 📋 Índice
1. [Descrição](#descrição)
2. [Tecnologias](#tecnologias)
3. [Arquitetura](#arquitetura)
4. [Setup e Instalação](#setup-e-instalação)
5. [Execução Local](#execução-local)
6. [Deployment](#deployment)
7. [APIs e Documentação](#apis-e-documentação)
8. [Estrutura do Projeto](#estrutura-do-projeto)

---

## 🎯 Descrição

### Propósito Geral
**FiapMecanica Auth Lambda** é um serviço serverless de autenticação baseado em CPF. Responsável por:

- **Validação de CPF**: Validar formato e dígito verificador
- **Autenticação**: Buscar cliente no banco e validar status
- **JWT Signing**: Gerar tokens JWT para uso na API principal
- **Observabilidade**: Rastreamento com X-Ray e CloudWatch
- **Segurança**: Acesso VPC ao PostgreSQL, Secrets Manager para credenciais

### Casos de Uso
1. **Login de Cliente**: Recebe CPF → Retorna JWT token + informações do cliente
2. **Integração com API Gateway**: Endpoint HTTP exposto via API Gateway
3. **Autenticação Centralizada**: Único ponto de verdade para autenticação
4. **Escalabilidade Serverless**: Auto-scaling automático, sem gerenciamento de servidores

### Diferencial
- ✓ **Serverless**: Sem custo quando não utilizado
- ✓ **Rápido**: Cold start < 2s, warm requests < 100ms
- ✓ **Seguro**: VPC isolado, Secrets Manager, JWT signing
- ✓ **Observável**: X-Ray tracing automático
- ✓ **Testado**: 32 testes automatizados (100% passing)
- ✓ **Clean Code**: Mesma arquitetura Clean que a API principal

---

## 🛠️ Tecnologias

### Runtime
| Componente | Tecnologia | Versão | Propósito |
|-----------|-----------|--------|----------|
| **Runtime** | Node.js | 20.x | Lambda runtime |
| **Linguagem** | TypeScript | 5.4.5 | Tipagem estática |
| **Package Manager** | npm | 10.x | Dependency management |

### Bibliotecas Principal
| Biblioteca | Versão | Propósito |
|-----------|--------|----------|
| **jsonwebtoken** | 9.1.2 | JWT generation & signing |
| **pg** | 8.11.3 | PostgreSQL driver |
| **pino** | 8.17.2 | JSON logging |
| **aws-sdk** | 2.x | AWS services (Secrets Manager, etc) |
| **aws-xray-sdk-core** | 3.5.3 | X-Ray tracing |
| **aws-embedded-metrics** | 1.19.0 | CloudWatch metrics |

### Build & Test
| Ferramenta | Versão | Propósito |
|-----------|--------|----------|
| **esbuild** | 0.19.x | Fast TypeScript bundler |
| **Jest** | 29.7.x | Unit testing framework |
| **ts-node** | 10.9.x | TypeScript execution |

### AWS Services
| Serviço | Propósito |
|--------|----------|
| **Lambda** | Serverless function |
| **API Gateway (HTTP API)** | HTTP endpoint exposure |
| **RDS PostgreSQL** | Database access |
| **Secrets Manager** | Credential management |
| **CloudWatch** | Logs & metrics |
| **X-Ray** | Distributed tracing |
| **VPC** | Network isolation |
| **Security Groups** | Network access control |
| **IAM** | Permissions management |

---

## 🏗️ Arquitetura

### Arquitetura Geral

```
┌────────────────────────────────────────────────┐
│  Cliente / NestJS API                          │
│  POST /api/v1/auth/login { cpf }              │
└──────────────┬─────────────────────────────────┘
               │
         HTTPS request
               │
    ┌──────────▼──────────────────────┐
    │  AWS API Gateway (HTTP API)     │
    │  https://o84qcs3lx7.execute... │
    │  /auth/login route              │
    └──────────┬───────────────────────┘
               │
         HTTP invocation
               │
    ┌──────────▼──────────────────────┐
    │  AWS Lambda Function            │
    │  fiap-mecanica-auth             │
    │  Memory: 256MB                  │
    │  Timeout: 30s                   │
    │  Architecture: x86_64           │
    │                                  │
    │  ┌────────────────────────────┐ │
    │  │ Lambda Composition Root     │ │
    │  │ (Bootstrap)                │ │
    │  │                            │ │
    │  │ 1. Load Secrets Manager    │ │
    │  │ 2. Initialize PG Pool      │ │
    │  │ 3. Create Use Case         │ │
    │  │ 4. Return Handler          │ │
    │  └────────────────────────────┘ │
    │                                  │
    │  ┌────────────────────────────┐ │
    │  │ Request Processing         │ │
    │  │                            │ │
    │  │ 1. Parse CPF              │ │
    │  │ 2. Validate Format        │ │
    │  │ 3. Query Database         │ │
    │  │ 4. Check Active Status    │ │
    │  │ 5. Sign JWT Token         │ │
    │  │ 6. Return Response        │ │
    │  └────────────────────────────┘ │
    │                                  │
    │  ┌────────────────────────────┐ │
    │  │ Observability             │ │
    │  │ - X-Ray Segments          │ │
    │  │ - Structured Logs         │ │
    │  │ - Metrics Reporting       │ │
    │  └────────────────────────────┘ │
    └──────────┬───────────────────────┘
               │
               ├──────────────────────────────┐
               │                              │
    ┌──────────▼────────────┐  ┌─────────────▼─────┐
    │ AWS RDS PostgreSQL    │  │ AWS Secrets        │
    │ (in VPC)              │  │ Manager            │
    │ Database lookup       │  │ - Database URL     │
    │ Customer by CPF       │  │ - JWT Secret       │
    │                       │  │                    │
    │ Query:                │  └────────────────────┘
    │ SELECT * FROM         │
    │ customers WHERE       │
    │ cpf = $1              │
    └───────────────────────┘
               │
               │ (Return response)
               │
    ┌──────────▼──────────────────────┐
    │  AWS CloudWatch                  │
    │  - Logs: /aws/lambda/...        │
    │  - Metrics: Custom metrics      │
    │  - X-Ray Traces                 │
    └──────────────────────────────────┘
               │
               │ (JSON response)
               │
    ┌──────────▼──────────────────────┐
    │  Cliente/API recebe:            │
    │  {                              │
    │    "access_token": "...",       │
    │    "token_type": "Bearer",      │
    │    "expires_in": 600,           │
    │    "customer": { ... }          │
    │  }                              │
    └─────────────────────────────────┘
```

### Fluxo de Requisição Detalhado

```
1. Request → API Gateway → Lambda Invoke
   ├─ Event type: APIGatewayProxyEventV2
   ├─ Body: {"cpf": "12345678910"}
   └─ Headers: Content-Type application/json

2. Lambda Cold Start (primeira vez)
   ├─ Load code: ~100ms
   ├─ Load Secrets Manager: ~200ms
   ├─ Create PG connection pool: ~100ms
   └─ Total cold start: ~400ms

3. Lambda Handler Execution
   ├─ Parse input: ~5ms
   ├─ Validate CPF: ~10ms
   ├─ Query database: ~50ms
   ├─ Generate JWT: ~20ms
   └─ Format response: ~5ms
   └─ Total warm request: ~90ms

4. CloudWatch/X-Ray Recording
   ├─ Log structured JSON entry
   ├─ Record trace segment
   └─ Push metrics

5. Response → API Gateway → Cliente
   ├─ Status: 200 (success) ou 400/404/403 (error)
   ├─ Body: JSON com token ou erro
   └─ Headers: Content-Type application/json
```

### Estrutura de Camadas

```
┌──────────────────────────────────────┐
│    PRESENTATION LAYER                │
│  (API Gateway / Lambda Handlers)     │
│  - API Gateway handler               │
│  - Request/Response mapping          │
│  - HTTP status codes                 │
└──────────────────┬───────────────────┘
                   │ Depends on
┌──────────────────▼───────────────────┐
│  APPLICATION LAYER                   │
│  (Use Cases)                         │
│  - AuthenticateByCpfUseCase          │
│  - Input validation                  │
│  - Dependency injection              │
└──────────────────┬───────────────────┘
                   │ Depends on
┌──────────────────▼───────────────────┐
│  DOMAIN LAYER                        │
│  (Business Logic)                    │
│  - Customer entity                   │
│  - CPF validation                    │
│  - Status checking                   │
│  - JWT claims                        │
│  - Exceptions                        │
└──────────────────┬───────────────────┘
                   │ Depends on
┌──────────────────▼───────────────────┐
│  INFRASTRUCTURE LAYER                │
│  (External Services)                 │
│  - CustomerRepository (PG)           │
│  - JwtTokenSigner                    │
│  - SecretsLoader                     │
│  - Logger                            │
│  - Tracing                           │
│  - Metrics                           │
└──────────────────────────────────────┘
```

---

## 📦 Setup e Instalação

### Pré-Requisitos

```bash
# Versões mínimas
Node.js >= 18.0.0
npm >= 9.0.0
AWS CLI >= 2.0.0
TypeScript >= 5.0.0
```

### Step 1: Clonar Repositório

```bash
$ git clone https://github.com/Nuri-an/fiap-mecanica-auth-lambda.git
$ cd fiap-mecanica-auth-lambda
$ git checkout main
```

### Step 2: Instalar Dependências

```bash
$ npm install

# Verificar instalação
$ npm list | head -20
```

### Step 3: Configurar Variáveis de Ambiente (Local)

```bash
# Copiar exemplo
$ cp .env.example .env.local

# Editar
$ nano .env.local
```

**Conteúdo .env.local**:
```bash
# AWS
AWS_REGION=us-east-1

# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/fiap_mecanica"

# JWT
JWT_SECRET=seu-super-secret-key-compartilhado-com-nestjs-api
JWT_ISSUER=fiap-mecanica-auth
JWT_AUDIENCE=fiap-mecanica-api
JWT_EXPIRES_IN_SECONDS=600

# Logging
LOG_LEVEL=debug

# Node environment
NODE_ENV=development
```

### Step 4: Setup do Banco de Dados (Local)

```bash
# Docker (recomendado)
$ docker run --name fiap-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=fiap_mecanica \
  -p 5432:5432 \
  -d postgres:15-alpine

# Ou PostgreSQL local
$ createdb fiap_mecanica

# Inserir cliente de teste
$ psql -d fiap_mecanica -c "
  INSERT INTO customers (id, name, cpf, email, phone, active, created_at, updated_at)
  VALUES (
    gen_random_uuid(),
    'Cliente Teste',
    '12345678910',
    'teste@example.com',
    '(11) 98765-4321',
    true,
    NOW(),
    NOW()
  );
"
```

### Step 5: Verificar Instalação

```bash
# Rodar testes
$ npm test

# Esperado: All 32 tests passing ✓

# Compilar TypeScript
$ npm run build

# Verificar lint
$ npm run lint
```

---

## 🚀 Execução Local

### Executar Testes

```bash
# Todos os testes
$ npm test

# Watch mode
$ npm run test:watch

# Com coverage
$ npm run test:cov
```

### Build

```bash
# Gerar pacote Lambda
$ npm run package

# Output: lambda.zip (97KB)
# Contém: index.js compilado com todas as dependências
```

### Compilar TypeScript

```bash
$ npm run build

# Output em: dist/
```

### Desenvolvimento Local (sem Lambda)

```bash
# Executar main.ts localmente
$ npx ts-node src/main.ts

# Esperado: Logger mostrando inicialização
```

---

## 🐳 Deployment

### Build Docker

```bash
# Build imagem
$ docker build -t fiap-mecanica-auth-lambda:latest .

# Run localmente
$ docker run -p 9000:8080 \
  -e AWS_REGION=us-east-1 \
  -e JWT_SECRET="your-secret" \
  fiap-mecanica-auth-lambda:latest

# Testar
$ curl -X POST http://localhost:9000/2015-03-31/functions/function/invocations \
  -d '{"cpf":"12345678910"}'
```

### Push para Amazon ECR (opcional, não necessário)

```bash
# Login
$ aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin 941377151341.dkr.ecr.us-east-1.amazonaws.com

# Build & tag
$ docker build -t 941377151341.dkr.ecr.us-east-1.amazonaws.com/fiap-mecanica-auth-lambda:latest .

# Push
$ docker push 941377151341.dkr.ecr.us-east-1.amazonaws.com/fiap-mecanica-auth-lambda:latest
```

### Deploy para AWS Lambda

```bash
# Opção 1: Via AWS CLI (para atualizações)
$ npm run package
$ aws lambda update-function-code \
  --function-name fiap-mecanica-auth \
  --zip-file fileb://lambda.zip \
  --region us-east-1

# Opção 2: Via AWS Console
# 1. Lambda → fiap-mecanica-auth
# 2. Code → Upload from → .zip file
# 3. Selecionar lambda.zip
# 4. Deploy

# Verificar
$ aws lambda get-function \
  --function-name fiap-mecanica-auth \
  --region us-east-1 | jq '.Configuration'
```

### Configurar Variáveis de Ambiente em Produção

```bash
# Via AWS CLI
$ aws lambda update-function-configuration \
  --function-name fiap-mecanica-auth \
  --environment Variables="{
    NODE_ENV=production,
    LOG_LEVEL=info,
    DB_SECRET_ARN=arn:aws:secretsmanager:us-east-1:941377151341:secret:fiap-mecanica/prod/database-url,
    JWT_SECRET_ARN=arn:aws:secretsmanager:us-east-1:941377151341:secret:fiap-mecanica/prod/jwt-secret,
    JWT_ISSUER=fiap-mecanica-auth,
    JWT_AUDIENCE=fiap-mecanica-api,
    JWT_EXPIRES_IN_SECONDS=600
  }" \
  --region us-east-1
```

---

## 📚 APIs e Documentação

### Endpoint Principal

```http
POST /auth/login
Host: o84qcs3lx7.execute-api.us-east-1.amazonaws.com
Content-Type: application/json

Request Body:
{
  "cpf": "12345678910"
}

Response (200 OK):
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer",
  "expires_in": 600,
  "customer": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "João Silva",
    "cpf": "12345678910",
    "email": "joao@example.com"
  }
}

Response (400 Bad Request):
{
  "error": "invalid_cpf",
  "message": "Invalid CPF: CPF check digit (2) does not match"
}

Response (404 Not Found):
{
  "error": "customer_not_found",
  "message": "Customer not found"
}

Response (403 Forbidden):
{
  "error": "customer_inactive",
  "message": "Customer is inactive"
}
```

### Teste com Postman

```bash
# URL
POST https://o84qcs3lx7.execute-api.us-east-1.amazonaws.com/auth/login

# Headers
Content-Type: application/json

# Body (raw JSON)
{
  "cpf": "12345678910"
}
```

### Teste com curl

```bash
curl -X POST https://o84qcs3lx7.execute-api.us-east-1.amazonaws.com/auth/login \
  -H "Content-Type: application/json" \
  -d '{"cpf": "12345678910"}' \
  | jq .
```

### Teste com httpie

```bash
http POST https://o84qcs3lx7.execute-api.us-east-1.amazonaws.com/auth/login \
  cpf="12345678910"
```

---

## 📁 Estrutura do Projeto

```
fiap-mecanica-auth-lambda/
├── src/
│   ├── domain/                          # Camada de Domínio
│   │   ├── entities/
│   │   │   ├── customer.entity.ts       # Customer entity
│   │   │   └── jwt-claims.entity.ts     # JWT claims structure
│   │   ├── value-objects/
│   │   │   └── cpf.vo.ts                # CPF validation logic
│   │   └── exceptions/
│   │       ├── invalid-cpf.exception.ts
│   │       ├── customer-not-found.exception.ts
│   │       ├── customer-inactive.exception.ts
│   │       └── invalid-request.exception.ts
│   │
│   ├── application/                     # Camada de Aplicação
│   │   ├── use-cases/
│   │   │   └── authenticate-by-cpf.use-case.ts
│   │   ├── ports/
│   │   │   └── customer.repository.port.ts
│   │   └── dtos/
│   │       └── login.dto.ts
│   │
│   ├── infrastructure/                  # Camada de Infraestrutura
│   │   ├── database/
│   │   │   └── pg-connection.ts         # PostgreSQL pool
│   │   ├── repositories/
│   │   │   └── customer.repository.ts   # Customer lookup
│   │   ├── security/
│   │   │   └── jwt-token-signer.ts      # JWT signing
│   │   ├── config/
│   │   │   └── secrets-loader.ts        # Secrets Manager
│   │   └── observability/
│   │       ├── logger.ts                # Pino logger
│   │       ├── metrics.ts               # CloudWatch metrics
│   │       └── tracing.ts               # X-Ray tracing
│   │
│   ├── presentation/                    # Camada de Apresentação
│   │   ├── handlers/
│   │   │   └── auth.handler.ts          # Lambda event handler
│   │   └── dtos/
│   │       └── login.dto.ts             # Request/response DTOs
│   │
│   └── main.ts                          # Entry point & bootstrap
│
├── test/                                # Testes
│   ├── domain/
│   │   ├── entities/customer.entity.spec.ts
│   │   └── value-objects/cpf.vo.spec.ts
│   ├── application/
│   │   └── use-cases/authenticate-by-cpf.use-case.spec.ts
│   ├── infrastructure/
│   │   ├── repositories/customer.repository.spec.ts
│   │   └── security/jwt-token-signer.spec.ts
│   └── presentation/
│       └── handlers/auth.handler.spec.ts
│
├── Dockerfile                           # Container image
├── docker-compose.yml                   # Local dev (optional)
├── .env.example                         # Env vars example
├── .eslintrc.js                         # Lint rules
├── tsconfig.json                        # TypeScript config
├── jest.config.js                       # Jest config
├── esbuild.config.js                    # Build config
├── package.json
└── README.md
```

---

## 🧪 Testes

### Cobertura

```
Total: 32 testes
Sucesso: 100% passing
Tipos:
  - Unit tests: 24 (lógica isolada)
  - Integration tests: 8 (com banco)
```

### Rodando Testes

```bash
# Todos
$ npm test

# Específico
$ npm test -- cpf.vo.spec.ts

# Watch mode
$ npm run test:watch

# Com coverage
$ npm run test:cov
```

---

## 🔐 Segurança

✓ CPF validation (format + check digit)  
✓ JWT signing com HS256  
✓ Secrets Manager para credentials  
✓ VPC isolation para RDS  
✓ SQL injection prevention (Parameterized queries)  
✓ Input validation & sanitization  
✓ X-Ray tracing para auditoria  
✓ CloudWatch logs com PII masking  

---

## 📊 Performance

### Latência

| Operação | Tempo |
|----------|-------|
| Cold start | ~400ms |
| Warm request | ~90ms |
| DB query | ~50ms |
| JWT signing | ~20ms |
| Total (warm) | ~90ms |

### Throughput

- Requests/segundo: 1000+ (com auto-scaling)
- Concurrency: 1000 simultâneas

---

## 📝 Observabilidade

### CloudWatch Logs
```bash
# Ver logs
$ aws logs tail /aws/lambda/fiap-mecanica-auth --follow

# Log format (JSON structured)
{
  "timestamp": "2026-05-26T22:00:00Z",
  "level": "info",
  "trace_id": "abc123...",
  "message": "Customer authenticated",
  "customer_id": "550e8400...",
  "duration_ms": 87
}
```

### X-Ray Traces
```bash
# Ver service map
# AWS Console → X-Ray → Service Map

# Ver trace details
$ aws xray get-trace --trace-id "1-abc123..." --region us-east-1
```

### Métricas
```bash
# Métricas customizadas no CloudWatch
# Lambda → fiap-mecanica-auth → Metrics

Métricas:
- Invocations
- Duration
- Errors
- Throttles
- ConcurrentExecutions
```

---

## 🚨 Troubleshooting

### "Task timed out"
**Causa**: Lambda timeout (padrão 10s)  
**Solução**: Aumentar timeout em AWS Console ou CLI
```bash
aws lambda update-function-configuration \
  --function-name fiap-mecanica-auth \
  --timeout 30 \
  --region us-east-1
```

### "Connection timeout"
**Causa**: Sem acesso ao RDS  
**Solução**: Verificar security groups e VPC configuration
```bash
# Verificar security group
aws ec2 describe-security-groups \
  --filter "Name=group-id,Values=sg-0e80e792e493e7705" \
  --region us-east-1
```

### "Secrets Manager not found"
**Causa**: Secret ARN incorreto ou secrets não existem  
**Solução**: Verificar ARN das secrets
```bash
aws secretsmanager list-secrets --region us-east-1
```

---

## 📞 Suporte

**Documentação Adicional**:
- [API Gateway Setup](../FiapMecanica/API_GATEWAY_LAMBDA_SETUP.md)
- [Auth Integration Guide](../FiapMecanica/AUTH_INTEGRATION_GUIDE.md)

**Issues/Problemas**:
- GitHub Issues: https://github.com/Nuri-an/fiap-mecanica-auth-lambda/issues

---

**Última Atualização**: 26 de maio de 2026  
**Status**: Production Ready  
**Versão**: 1.0
