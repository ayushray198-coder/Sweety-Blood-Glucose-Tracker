import dotenv from 'dotenv';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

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
  EMAIL_USER: z.string().trim().email().or(z.literal('')).default(''),
  EMAIL_PASS: z.string().default(''),
  SMTP_HOST: z.string().trim().min(1).default('smtp.gmail.com'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(465),
  SMTP_SECURE: booleanFromEnv.default(true),
  SMTP_REQUIRE_TLS: booleanFromEnv.default(true),
  EMAIL_FROM_NAME: z.string().trim().min(1).default('Sweety Blood Glucose Tracker'),
  SIGNUP_OTP_TTL_MINUTES: z.coerce.number().int().min(5).max(30).default(10),
  SIGNUP_OTP_MAX_ATTEMPTS: z.coerce.number().int().min(3).max(10).default(5),
  SIGNUP_OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(30).max(600).default(60),
  DOCTOR_INVITATION_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  AI_ENABLED: booleanFromEnv.default(false),
  AI_API_KEY: z.string().default(''),
  AI_MODEL: z.string().trim().min(1).default('gpt-4o-mini'),
  AI_PROVIDER: z.string().trim().min(1).default('openai'),
}).superRefine((values, context) => {
  const placeholderSecret = values.JWT_SECRET.toLowerCase();
  if (values.NODE_ENV === 'production' && (
    placeholderSecret.startsWith('local-development-only')
    || placeholderSecret.startsWith('change-this-')
    || placeholderSecret.includes('replace-me')
  )) {
    context.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'Set a private production JWT_SECRET.' });
  }
  if (Boolean(values.EMAIL_USER) !== Boolean(values.EMAIL_PASS)) {
    context.addIssue({ code: 'custom', path: ['EMAIL_USER'], message: 'Set both EMAIL_USER and EMAIL_PASS, or leave both empty.' });
  }
  if (values.NODE_ENV === 'production' && values.WORKER_ENABLED && !values.EMAIL_USER) {
    context.addIssue({ code: 'custom', path: ['EMAIL_USER'], message: 'Set SMTP credentials when the production reminder worker is enabled.' });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
