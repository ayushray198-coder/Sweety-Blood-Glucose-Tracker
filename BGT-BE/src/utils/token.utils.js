import jwt from 'jsonwebtoken';
import { env } from '../config/env.config.js';

export function signAccessToken(user) {
  return jwt.sign({ sub: user.id }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
    issuer: 'sweety-api',
    audience: 'sweety-client',
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    issuer: 'sweety-api',
    audience: 'sweety-client',
  });
}
