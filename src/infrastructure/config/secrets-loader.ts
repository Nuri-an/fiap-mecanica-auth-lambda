import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { getLogger } from '@infrastructure/observability/logger';
import { captureAwsSdkClient } from '@infrastructure/observability/tracing';

export interface AppSecrets {
  databaseUrl: string;
  jwtSecret: string;
  jwtIssuer: string;
  jwtAudience: string;
  jwtExpiresInSeconds: number;
}

let cached: AppSecrets | null = null;
let client: SecretsManagerClient | null = null;

function getClient(): SecretsManagerClient {
  if (!client) {
    client = captureAwsSdkClient(
      new SecretsManagerClient({ region: process.env.AWS_REGION ?? 'us-east-1' }),
    );
  }
  return client;
}

async function fetchSecretValue(arnOrName: string): Promise<string> {
  const out = await getClient().send(new GetSecretValueCommand({ SecretId: arnOrName }));
  if (!out.SecretString) {
    throw new Error(`Secret "${arnOrName}" has no SecretString value`);
  }
  return out.SecretString;
}

function parseDatabaseUrl(raw: string): string {
  // The secret may be a plain URL or a JSON object {"DATABASE_URL": "..."}.
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    return parsed.DATABASE_URL ?? parsed.database_url ?? parsed.url;
  }
  return trimmed;
}

export async function loadSecrets(): Promise<AppSecrets> {
  if (cached) return cached;

  const log = getLogger();

  const dbSecretId = requireEnv('DB_SECRET_ARN');
  const jwtSecretId = requireEnv('JWT_SECRET_ARN');

  log.debug({ dbSecretId, jwtSecretId }, 'Loading secrets from Secrets Manager');

  const [dbRaw, jwtRaw] = await Promise.all([
    fetchSecretValue(dbSecretId),
    fetchSecretValue(jwtSecretId),
  ]);

  cached = {
    databaseUrl: parseDatabaseUrl(dbRaw),
    jwtSecret: jwtRaw.trim(),
    jwtIssuer: process.env.JWT_ISSUER ?? 'fiap-mecanica-auth',
    jwtAudience: process.env.JWT_AUDIENCE ?? 'fiap-mecanica-api',
    jwtExpiresInSeconds: parseInt(process.env.JWT_EXPIRES_IN_SECONDS ?? '600', 10),
  };

  return cached;
}

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v || v.length === 0) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return v;
}

export function __resetSecretsCacheForTests(): void {
  cached = null;
  client = null;
}
