import { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { Logger } from 'pino';
import { AuthenticateByCpfUseCase } from '@application/use-cases/authenticate-by-cpf.use-case';
import { parseLoginDto } from '@presentation/dtos/login.dto';
import { InvalidCpfException } from '@shared/exceptions/invalid-cpf.exception';
import { CustomerNotFoundException } from '@shared/exceptions/customer-not-found.exception';
import { CustomerInactiveException } from '@shared/exceptions/customer-inactive.exception';
import { InvalidRequestException } from '@shared/exceptions/invalid-request.exception';

const JSON_HEADERS = { 'content-type': 'application/json' };

export class AuthHandler {
  constructor(
    private readonly useCase: AuthenticateByCpfUseCase,
    private readonly logger: Logger,
  ) {}

  async handle(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
    const requestId = event.requestContext?.requestId ?? 'unknown';
    const log = this.logger.child({ requestId, route: 'POST /auth/login' });

    try {
      const dto = parseLoginDto(event.body);
      const result = await this.useCase.execute({ cpf: dto.cpf });

      log.info({ customerId: result.customer.id }, 'Authentication successful');

      return jsonResponse(200, {
        access_token: result.accessToken,
        token_type: 'Bearer',
        expires_in: result.expiresIn,
        customer: result.customer,
      });
    } catch (err) {
      return this.toErrorResponse(err, log);
    }
  }

  private toErrorResponse(err: unknown, log: Logger): APIGatewayProxyStructuredResultV2 {
    if (err instanceof InvalidRequestException) {
      log.warn({ err: err.message }, 'Invalid request');
      return jsonResponse(400, { error: 'invalid_request', message: err.message });
    }
    if (err instanceof InvalidCpfException) {
      log.warn({ err: err.message }, 'Invalid CPF');
      return jsonResponse(400, { error: 'invalid_cpf', message: err.message });
    }
    if (err instanceof CustomerNotFoundException) {
      log.info({ err: err.message }, 'Customer not found');
      return jsonResponse(404, { error: 'customer_not_found', message: err.message });
    }
    if (err instanceof CustomerInactiveException) {
      log.info({ err: err.message }, 'Customer inactive');
      return jsonResponse(403, { error: 'customer_inactive', message: err.message });
    }

    log.error({ err }, 'Unhandled authentication error');
    return jsonResponse(500, { error: 'internal_error', message: 'Internal server error' });
  }
}

function jsonResponse(statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  };
}
