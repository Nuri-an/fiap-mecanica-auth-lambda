import { Pool } from 'pg';

let pool: Pool | null = null;

export function getPool(databaseUrl: string): Pool {
  if (pool) return pool;

  pool = new Pool({
    connectionString: databaseUrl,
    max: 2,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    ssl: shouldUseSsl(databaseUrl) ? { rejectUnauthorized: false } : undefined,
  });

  return pool;
}

function shouldUseSsl(databaseUrl: string): boolean {
  if (process.env.PGSSL === 'disable') return false;
  return /sslmode=require/.test(databaseUrl) || process.env.NODE_ENV === 'production';
}

export function __resetPoolForTests(): void {
  pool = null;
}
