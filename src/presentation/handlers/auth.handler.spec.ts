import { APIGatewayProxyEventV2 } from 'aws-lambda';
import pino from 'pino';
import { AuthHandler } from './auth.handler';
import { AuthenticateByCpfUseCase } from '@application/use-cases/authenticate-by-cpf.use-case';
import { InvalidCpfException } from '@shared/exceptions/invalid-cpf.exception';
import { CustomerNotFoundException } from '@shared/exceptions/customer-not-found.exception';
import { CustomerInactiveException } from '@shared/exceptions/customer-inactive.exception';

describe('AuthHandler', () => {
  let useCase: jest.Mocked<AuthenticateByCpfUseCase>;
  let handler: AuthHandler;

  const buildEvent = (body: unknown): APIGatewayProxyEventV2 =>
    ({
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      requestContext: { requestId: 'req-1' },
    }) as unknown as APIGatewayProxyEventV2;

  beforeEach(() => {
    useCase = { execute: jest.fn() } as unknown as jest.Mocked<AuthenticateByCpfUseCase>;
    handler = new AuthHandler(useCase, pino({ level: 'silent' }));
  });

  it('returns 200 with access_token on success', async () => {
    useCase.execute.mockResolvedValue({
      accessToken: 'jwt-token',
      expiresIn: 600,
      customer: { id: 'cust-1', name: 'John Doe', cpf: '12345678909' },
    });

    const response = await handler.handle(buildEvent({ cpf: '12345678909' }));

    expect(response).toMatchObject({
      statusCode: 200,
      headers: { 'content-type': 'application/json' },
    });
    expect(JSON.parse(response.body as string)).toEqual({
      access_token: 'jwt-token',
      token_type: 'Bearer',
      expires_in: 600,
      customer: { id: 'cust-1', name: 'John Doe', cpf: '12345678909' },
    });
  });

  it('returns 400 invalid_request when body is missing', async () => {
    const response = await handler.handle(buildEvent(undefined));
    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body as string).error).toBe('invalid_request');
  });

  it('returns 400 invalid_request for non-JSON body', async () => {
    const response = await handler.handle(buildEvent('not-json'));
    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body as string).error).toBe('invalid_request');
  });

  it('returns 400 invalid_request when cpf field is missing', async () => {
    const response = await handler.handle(buildEvent({}));
    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body as string).error).toBe('invalid_request');
  });

  it('returns 400 invalid_cpf when the use case throws InvalidCpfException', async () => {
    useCase.execute.mockRejectedValue(new InvalidCpfException('CPF must have 11 digits'));

    const response = await handler.handle(buildEvent({ cpf: '123' }));

    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body as string).error).toBe('invalid_cpf');
  });

  it('returns 404 customer_not_found', async () => {
    useCase.execute.mockRejectedValue(new CustomerNotFoundException('123.456.789-09'));

    const response = await handler.handle(buildEvent({ cpf: '12345678909' }));

    expect(response.statusCode).toBe(404);
    expect(JSON.parse(response.body as string).error).toBe('customer_not_found');
  });

  it('returns 403 customer_inactive', async () => {
    useCase.execute.mockRejectedValue(new CustomerInactiveException('cust-1'));

    const response = await handler.handle(buildEvent({ cpf: '12345678909' }));

    expect(response.statusCode).toBe(403);
    expect(JSON.parse(response.body as string).error).toBe('customer_inactive');
  });

  it('returns 500 internal_error for unexpected errors', async () => {
    useCase.execute.mockRejectedValue(new Error('boom'));

    const response = await handler.handle(buildEvent({ cpf: '12345678909' }));

    expect(response.statusCode).toBe(500);
    expect(JSON.parse(response.body as string).error).toBe('internal_error');
  });
});
