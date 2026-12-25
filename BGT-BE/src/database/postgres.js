import pg from 'pg';
import { postgresPoolOptions } from '../config/database.config.js';

const { Pool } = pg;

export const postgres = new Pool(postgresPoolOptions);

postgres.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error);
});

export async function closePostgres() {
  await postgres.end();
}
