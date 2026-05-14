import pino, { Logger } from 'pino';

let cachedLogger: Logger | null = null;

export function getLogger(): Logger {
  if (cachedLogger) return cachedLogger;

  cachedLogger = pino({
    level: process.env.LOG_LEVEL ?? 'info',
    base: {
      service: 'fiap-mecanica-auth-lambda',
      env: process.env.NODE_ENV ?? 'production',
    },
    formatters: {
      level: (label) => ({ level: label }),
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
      paths: ['req.headers.authorization', 'password', '*.password', 'access_token', 'accessToken'],
      remove: true,
    },
  });

  return cachedLogger;
}
