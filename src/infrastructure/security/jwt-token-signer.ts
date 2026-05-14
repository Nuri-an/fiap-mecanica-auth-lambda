import jwt from 'jsonwebtoken';
import { SignedToken, TokenPayload, TokenSignerPort } from '@application/ports/token-signer.port';

export interface JwtTokenSignerConfig {
  secret: string;
  issuer: string;
  audience: string;
  expiresInSeconds: number;
}

export class JwtTokenSigner implements TokenSignerPort {
  constructor(private readonly config: JwtTokenSignerConfig) {}

  async sign(payload: TokenPayload): Promise<SignedToken> {
    const accessToken = jwt.sign(payload, this.config.secret, {
      issuer: this.config.issuer,
      audience: this.config.audience,
      expiresIn: this.config.expiresInSeconds,
    });

    return {
      accessToken,
      expiresIn: this.config.expiresInSeconds,
    };
  }
}
