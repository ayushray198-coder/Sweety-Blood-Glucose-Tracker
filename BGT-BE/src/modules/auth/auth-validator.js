import { z } from 'zod';
import { exceedsBcryptByteLimit } from '../../utils/password.utils.js';

const passwordSchema = z.string().min(8, 'Password must be at least 8 characters.').refine(
  (value) => !exceedsBcryptByteLimit(value),
  'Password must not exceed bcrypt’s 72-byte limit.',
);

export const registerBody = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(320).transform((value) => value.toLowerCase()),
  password: passwordSchema,
}).strict();

export const loginBody = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(320).transform((value) => value.toLowerCase()),
  password: z.string().min(1, 'Password is required.').refine(
    (value) => !exceedsBcryptByteLimit(value),
    'Invalid email or password.',
  ),
}).strict();
