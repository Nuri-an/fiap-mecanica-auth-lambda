import { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { AuthenticateByCpfUseCase } from '@application/use-cases/authenticate-by-cpf.use-case';
import { loadSecrets } from '@infrastructure/config/secrets-loader';
import { getPool } from '@infrastructure/database/pg-connection';
import { CustomerRepository } from '@infrastructure/repositories/customer.repository';
import { JwtTokenSigner } from '@infrastructure/security/jwt-token-signer';
import { getLogger } from '@infrastructure/observability/logger';
import { AuthHandler } from '@presentation/handlers/auth.handler';

let handlerInstance: AuthHandler | null = null;

async function bootstrap(): Promise<AuthHandler> {
  if (handlerInstance) return handlerInstance;

  const logger = getLogger();
  const secrets = await loadSecrets();

  const pool = getPool(secrets.databaseUrl);
  const customerRepository = new CustomerRepository(pool);

  const tokenSigner = new JwtTokenSigner({
    secret: secrets.jwtSecret,
    issuer: secrets.jwtIssuer,
    audience: secrets.jwtAudience,
    expiresInSeconds: secrets.jwtExpiresInSeconds,
  });

  const useCase = new AuthenticateByCpfUseCase(customerRepository, tokenSigner);
  handlerInstance = new AuthHandler(useCase, logger);

  logger.info('Lambda cold start: composition root initialized');
  return handlerInstance;
}

export const handler = async (
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> => {
  const authHandler = await bootstrap();
  return authHandler.handle(event);
};
