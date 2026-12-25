import pg from 'pg';
import { env } from '../src/config/env.config.js';

const testDatabaseUrl = new URL(env.TEST_DATABASE_URL);
const testDatabaseName = decodeURIComponent(testDatabaseUrl.pathname.slice(1));
const applicationDatabaseName = decodeURIComponent(new URL(env.DATABASE_URL).pathname.slice(1));

if (testDatabaseName !== 'sweety_test_db' || testDatabaseName === applicationDatabaseName) {
  throw new Error('TEST_DATABASE_URL must point only to the isolated sweety_test_db database.');
}

const adminUrl = new URL(env.DATABASE_URL);
adminUrl.pathname = '/postgres';
const client = new pg.Client({ connectionString: adminUrl.toString() });

try {
  await client.connect();
  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [testDatabaseName]);
  if (exists.rowCount === 0) {
    await client.query('CREATE DATABASE sweety_test_db');
    console.log('Created the isolated sweety_test_db database.');
  } else {
    console.log('The isolated sweety_test_db database already exists.');
  }
} finally {
  await client.end();
}
