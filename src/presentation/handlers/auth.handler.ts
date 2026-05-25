import { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { Logger } from 'pino';
import { AuthenticateByCpfUseCase } from '@application/use-cases/authenticate-by-cpf.use-case';
import { parseLoginDto } from '@presentation/dtos/login.dto';
import { InvalidCpfException } from '@shared/exceptions/invalid-cpf.exception';
import { CustomerNotFoundException } from '@shared/exceptions/customer-not-found.exception';
import { CustomerInactiveException } from '@shared/exceptions/customer-inactive.exception';
import { InvalidRequestException } from '@shared/exceptions/invalid-request.exception';
import {
  MetricsLogger,
  recordCount,
  recordLatency,
  withMetrics,
} from '@infrastructure/observability/metrics';
import { getTraceId } from '@infrastructure/observability/tracing';

const JSON_HEADERS = { 'content-type': 'application/json' };
const AUTH_ROUTE = 'POST /auth/login';

export class AuthHandler {
  constructor(
    private readonly useCase: AuthenticateByCpfUseCase,
    private readonly logger: Logger,
  ) {}

  async handle(event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> {
    const requestId = event.requestContext?.requestId ?? 'unknown';
    const traceId = getTraceId();

    return withMetrics({ route: AUTH_ROUTE }, async (metrics) => {
      const log = this.logger.child({ requestId, traceId, route: AUTH_ROUTE });
      const startTime = Date.now();

      try {
        const dto = parseLoginDto(event.body);
        const result = await this.useCase.execute({ cpf: dto.cpf });

        recordCount(metrics, 'AuthSuccess');
        recordLatency(metrics, 'AuthLatencyMs', Date.now() - startTime);

        log.info({ customerId: result.customer.id }, 'Authentication successful');

        return jsonResponse(200, {
          access_token: result.accessToken,
          token_type: 'Bearer',
          expires_in: result.expiresIn,
          customer: result.customer,
        });
      } catch (err) {
        recordCount(metrics, 'AuthFailure');
        this.recordErrorMetrics(err, metrics);
        recordLatency(metrics, 'AuthLatencyMs', Date.now() - startTime);
        return this.toErrorResponse(err, log);
      }
    });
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

  private recordErrorMetrics(err: unknown, metrics: MetricsLogger): void {
    if (err instanceof InvalidRequestException) {
      recordCount(metrics, 'InvalidRequest');
    }
    if (err instanceof InvalidCpfException) {
      recordCount(metrics, 'InvalidCpf');
    }
    if (err instanceof CustomerNotFoundException) {
      recordCount(metrics, 'CustomerNotFound');
    }
    if (err instanceof CustomerInactiveException) {
      recordCount(metrics, 'CustomerInactive');
    }
  }
}

function jsonResponse(statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  };
}
