import { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { Pool } from 'pg';
import { sign } from 'jsonwebtoken';
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { captureAwsSdkClient } from '@infrastructure/observability/tracing';
import { getLogger } from '@infrastructure/observability/logger';

const logger = getLogger();
let dbPool: Pool | null = null;
let secrets: { databaseUrl: string; jwtSecret: string; jwtIssuer: string; jwtAudience: string; jwtExpiresInSeconds: number } | null = null;

async function loadSecrets() {
  if (secrets) return secrets;

  const client = captureAwsSdkClient(new SecretsManagerClient({ region: process.env.AWS_REGION ?? 'us-east-1' }));

  const [dbSecretResponse, jwtSecretResponse] = await Promise.all([
    client.send(new GetSecretValueCommand({ SecretId: process.env.DB_SECRET_ARN })),
    client.send(new GetSecretValueCommand({ SecretId: process.env.JWT_SECRET_ARN })),
  ]);

  const dbSecretString = dbSecretResponse.SecretString!;
  const jwtSecretString = jwtSecretResponse.SecretString!;

  secrets = {
    databaseUrl: dbSecretString,
    jwtSecret: jwtSecretString.trim(),
    jwtIssuer: process.env.JWT_ISSUER ?? 'fiap-mecanica-auth',
    jwtAudience: process.env.JWT_AUDIENCE ?? 'fiap-mecanica-api',
    jwtExpiresInSeconds: parseInt(process.env.JWT_EXPIRES_IN_SECONDS ?? '600', 10),
  };

  return secrets;
}

function getPool(databaseUrl: string): Pool {
  if (dbPool) return dbPool;

  const url = new URL(databaseUrl);
  dbPool = new Pool({
    host: url.hostname,
    port: parseInt(url.port || '5432'),
    database: url.pathname.slice(1),
    user: url.username,
    password: url.password,
    max: 1,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 5000,
  });
  return dbPool;
}

interface Customer {
  id: string;
  name: string;
  document: string;
  email: string;
}

async function findCustomerByCpf(cpf: string): Promise<Customer | null> {
  const pool = getPool(secrets!.databaseUrl);
  const result = await pool.query(
    'SELECT id, name, document, email FROM customers WHERE document = $1 AND active = true LIMIT 1',
    [cpf]
  );
  return result.rows.length > 0 ? result.rows[0] : null;
}

function generateToken(customer: Customer, jwtConfig: { secret: string; issuer: string; audience: string; expiresInSeconds: number }): string {
  return sign(
    {
      sub: customer.id,
      name: customer.name,
      email: customer.email,
    },
    jwtConfig.secret,
    {
      issuer: jwtConfig.issuer,
      audience: jwtConfig.audience,
      expiresIn: jwtConfig.expiresInSeconds,
    }
  );
}

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const appSecrets = await loadSecrets();
    const body = JSON.parse(event.body || '{}');
    const cpf = body.cpf?.trim();

    if (!cpf) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'invalid_cpf', message: 'CPF is required' }),
      };
    }

    const customer = await findCustomerByCpf(cpf);
    if (!customer) {
      return {
        statusCode: 404,
        body: JSON.stringify({ error: 'customer_not_found', message: `Customer with CPF "${cpf}" was not found` }),
      };
    }

    const token = generateToken(customer, {
      secret: appSecrets.jwtSecret,
      issuer: appSecrets.jwtIssuer,
      audience: appSecrets.jwtAudience,
      expiresInSeconds: appSecrets.jwtExpiresInSeconds,
    });

    logger.info({ route: 'POST /auth/login', cpf: `${cpf.substring(0, 3)}***`, customerId: customer.id }, 'Authentication successful');

    return {
      statusCode: 200,
      body: JSON.stringify({
        access_token: token,
        token_type: 'Bearer',
        expires_in: appSecrets.jwtExpiresInSeconds,
        customer: {
          id: customer.id,
          name: customer.name,
          cpf: cpf,
          email: customer.email,
        },
      }),
    };
  } catch (error) {
    logger.error({ error: error instanceof Error ? error.message : String(error) }, 'Authentication error');
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'internal_error', message: 'Internal server error' }),
    };
  }
};
