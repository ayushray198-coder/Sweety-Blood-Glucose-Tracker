import { env } from './env.config.js';

export const postgresPoolOptions = Object.freeze({
  connectionString: env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});
