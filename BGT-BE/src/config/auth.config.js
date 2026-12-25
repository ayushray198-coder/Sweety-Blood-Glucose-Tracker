import { env } from './env.config.js';

const durationUnits = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
const [, amount, unit] = env.JWT_EXPIRES_IN.match(/^(\d+)([smhd])$/i);
const authLifetime = Number(amount) * durationUnits[unit.toLowerCase()];

export const authCookieName = 'sweety_session';
export const authCookieOptions = Object.freeze({
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: authLifetime,
});

export const clearAuthCookieOptions = Object.freeze({
  httpOnly: authCookieOptions.httpOnly,
  secure: authCookieOptions.secure,
  sameSite: authCookieOptions.sameSite,
  path: authCookieOptions.path,
});
