import { createHmac, randomInt } from 'node:crypto';
import { env } from '../config/env.config.js';

export function createSignupOtp() {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashSignupOtp(email, otp) {
  return createHmac('sha256', env.JWT_SECRET)
    .update(`${email.trim().toLowerCase()}:${otp}`)
    .digest('hex');
}
