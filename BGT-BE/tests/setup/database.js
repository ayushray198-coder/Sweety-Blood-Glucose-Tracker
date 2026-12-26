import { beforeAll, afterAll, beforeEach } from 'vitest';
import { env } from '../../src/config/env.config.js';
import { postgres, closePostgres } from '../../src/database/postgres.js';
import { runMigrations } from '../../src/database/migrate.js';
import { closeRedis, connectRedis } from '../../src/database/redis.js';

const configuredDatabaseName = decodeURIComponent(new URL(env.DATABASE_URL).pathname.slice(1));

if (env.NODE_ENV !== 'test' || configuredDatabaseName !== 'sweety_test_db') {
  throw new Error('Refusing to run integration tests outside sweety_test_db.');
}

export function registerDatabaseHooks() {
  beforeAll(async () => {
    await runMigrations();
    await connectRedis();
  });
  beforeEach(async () => {
    await postgres.query('TRUNCATE ai_messages, ai_conversations, reminder_logs, doctor_invitation_codes, pending_signups, readings, doctor_patient_assignments, doctor_profiles, users RESTART IDENTITY CASCADE');
  });
  afterAll(async () => {
    await Promise.allSettled([closePostgres(), closeRedis()]);
  });
}
