import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanFromEnv = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return undefined;
  return value.toLowerCase() === 'true';
}, z.boolean());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .default('postgresql://sweety:sweety_dev_password@127.0.0.1:5432/sweety_db'),
  TEST_DATABASE_URL: z
    .string()
    .default('postgresql://sweety:sweety_dev_password@127.0.0.1:5432/sweety_test_db'),
  JWT_SECRET: z
    .string()
    .min(32)
    .default('local-development-only-change-this-sweety-jwt-secret'),
  JWT_EXPIRES_IN: z.string().regex(/^\d+(s|m|h|d)$/i).default('24h'),
  REDIS_URL: z.string().url().default('redis://127.0.0.1:6379'),
  REDIS_ENABLED: booleanFromEnv.default(true),
  REPORT_CACHE_TTL: z.coerce.number().int().positive().default(300),
  APP_TIMEZONE: z.string().default('Asia/Kolkata'),
  REMINDER_CRON: z.string().default('0 21 * * *'),
  WORKER_ENABLED: booleanFromEnv.default(true),
}).superRefine((values, context) => {
  const placeholderSecret = values.JWT_SECRET.toLowerCase();
  if (values.NODE_ENV === 'production' && (
    placeholderSecret.startsWith('local-development-only')
    || placeholderSecret.startsWith('change-this-')
    || placeholderSecret.includes('replace-me')
  )) {
    context.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'Set a private production JWT_SECRET.' });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
