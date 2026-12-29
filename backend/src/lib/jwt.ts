import jwt from 'jsonwebtoken';

const secret = process.env.JWT_SECRET;

if (!secret) {
  throw new Error('JWT_SECRET não definido. Verifique o arquivo .env');
}

const jwtSecret: string = secret;

export function signToken(payload: object, expiresIn?: string): string {
  return jwt.sign(payload, jwtSecret, { expiresIn: expiresIn ?? '7d' } as any);
}

export function verifyToken(token: string): any {
  return jwt.verify(token, jwtSecret);
}