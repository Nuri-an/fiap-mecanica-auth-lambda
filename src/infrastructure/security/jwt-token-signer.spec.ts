import jwt from 'jsonwebtoken';
import { JwtTokenSigner } from './jwt-token-signer';

describe('JwtTokenSigner', () => {
  const config = {
    secret: 'test-secret',
    issuer: 'fiap-mecanica-auth',
    audience: 'fiap-mecanica-api',
    expiresInSeconds: 600,
  };

  it('signs a JWT containing sub, cpf, name, iss, aud and exp', async () => {
    const signer = new JwtTokenSigner(config);

    const { accessToken, expiresIn } = await signer.sign({
      sub: 'cust-1',
      cpf: '12345678909',
      name: 'John Doe',
    });

    expect(expiresIn).toBe(600);

    const decoded = jwt.verify(accessToken, config.secret, {
      issuer: config.issuer,
      audience: config.audience,
    }) as jwt.JwtPayload;

    expect(decoded.sub).toBe('cust-1');
    expect(decoded.cpf).toBe('12345678909');
    expect(decoded.name).toBe('John Doe');
    expect(decoded.iss).toBe(config.issuer);
    expect(decoded.aud).toBe(config.audience);
    expect(decoded.exp).toBeDefined();
    expect(decoded.iat).toBeDefined();
  });

  it('produces tokens that fail verification with the wrong secret', async () => {
    const signer = new JwtTokenSigner(config);
    const { accessToken } = await signer.sign({ sub: 'x', cpf: '12345678909', name: 'X' });

    expect(() => jwt.verify(accessToken, 'wrong-secret')).toThrow();
  });
});
