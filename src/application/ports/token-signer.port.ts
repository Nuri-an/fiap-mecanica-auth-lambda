export interface TokenPayload {
  sub: string;
  cpf: string;
  name: string;
}

export interface SignedToken {
  accessToken: string;
  expiresIn: number;
}

export abstract class TokenSignerPort {
  abstract sign(payload: TokenPayload): Promise<SignedToken>;
}
