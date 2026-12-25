import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { postgres, closePostgres } from './postgres.js';

const migrationsDirectory = fileURLToPath(new URL('./migrations/', import.meta.url));

export async function runMigrations(database = postgres) {
  await database.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const migrationNames = (await readdir(migrationsDirectory))
    .filter((name) => /^\d{3}-.*\.sql$/.test(name))
    .sort();

  for (const name of migrationNames) {
    const existing = await database.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
    if (existing.rowCount > 0) continue;

    const sql = await readFile(path.join(migrationsDirectory, name), 'utf8');
    const client = await database.connect();
    try {
      await client.query('BEGIN');
      const applied = await client.query('SELECT 1 FROM schema_migrations WHERE name = $1', [name]);
      if (applied.rowCount === 0) {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
      }
      await client.query('COMMIT');
      console.log(`Applied migration ${name}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runMigrations()
    .catch((error) => {
      console.error('Database migration failed:', error.message);
      process.exitCode = 1;
    })
    .finally(closePostgres);
}
