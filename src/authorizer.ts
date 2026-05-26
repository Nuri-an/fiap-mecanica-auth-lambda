import { APIGatewayTokenAuthorizerEvent, APIGatewayAuthorizerResult, APIGatewayTokenAuthorizerHandler } from 'aws-lambda';
import { verify } from 'jsonwebtoken';
import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { captureAwsSdkClient } from '@infrastructure/observability/tracing';
import { getLogger } from '@infrastructure/observability/logger';

const logger = getLogger();
let jwtSecret: string | null = null;

async function loadJwtSecret(): Promise<string> {
  if (jwtSecret) return jwtSecret;

  const client = captureAwsSdkClient(new SecretsManagerClient({ region: process.env.AWS_REGION ?? 'us-east-1' }));

  const response = await client.send(new GetSecretValueCommand({ SecretId: process.env.JWT_SECRET_ARN }));
  jwtSecret = response.SecretString?.trim() ?? '';

  return jwtSecret;
}

function buildPolicy(principalId: string, effect: 'Allow' | 'Deny', resource: string, context: Record<string, unknown> = {}): APIGatewayAuthorizerResult {
  return {
    principalId,
    policyDocument: {
      Version: '2012-10-17',
      Statement: [
        {
          Action: 'execute-api:Invoke',
          Effect: effect,
          Resource: resource,
        },
      ],
    },
    context: {
      ...context,
      principalId,
    },
  };
}

export const authorizerHandler: APIGatewayTokenAuthorizerHandler = async (event: APIGatewayTokenAuthorizerEvent): Promise<APIGatewayAuthorizerResult> => {
  const token = event.authorizationToken;
  const methodArn = event.methodArn;

  // Extract bearer token
  const bearerTokenMatch = token.match(/^Bearer (.+)$/);
  if (!bearerTokenMatch) {
    logger.warn({ token: token.substring(0, 10) }, 'Invalid token format');
    throw new Error('Unauthorized');
  }

  const bearerToken = bearerTokenMatch[1];

  try {
    const secret = await loadJwtSecret();

    const decoded = verify(bearerToken, secret, {
      issuer: process.env.JWT_ISSUER ?? 'fiap-mecanica-auth',
      audience: process.env.JWT_AUDIENCE ?? 'fiap-mecanica-api',
    }) as Record<string, unknown>;

    logger.info(
      {
        principalId: decoded.sub,
        customerId: decoded.sub,
        email: decoded.email,
      },
      'Token validated successfully'
    );

    return buildPolicy('user', 'Allow', methodArn, {
      customerId: decoded.sub,
      customerName: decoded.name ?? '',
      customerEmail: decoded.email ?? '',
      tokenIssuer: decoded.iss ?? '',
    });
  } catch (error) {
    if (error instanceof Error) {
      logger.warn({ error: error.message }, 'Token validation failed');
    }
    throw new Error('Unauthorized');
  }
};

export const authorizer = authorizerHandler;
