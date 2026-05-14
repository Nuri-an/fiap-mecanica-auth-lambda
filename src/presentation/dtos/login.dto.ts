import { InvalidRequestException } from '@shared/exceptions/invalid-request.exception';

export interface LoginDto {
  cpf: string;
}

export function parseLoginDto(rawBody: string | null | undefined): LoginDto {
  if (!rawBody || rawBody.trim().length === 0) {
    throw new InvalidRequestException('Request body is required');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    throw new InvalidRequestException('Request body must be valid JSON');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new InvalidRequestException('Request body must be a JSON object');
  }

  const cpf = (parsed as { cpf?: unknown }).cpf;
  if (typeof cpf !== 'string' || cpf.trim().length === 0) {
    throw new InvalidRequestException('Field "cpf" is required and must be a string');
  }

  return { cpf };
}
