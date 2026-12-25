import app from './app.js';
import { env } from './config/env.config.js';
import { closePostgres, postgres } from './database/postgres.js';
import { closeRedis, connectRedis } from './database/redis.js';

let server;
let shuttingDown = false;

async function startServer() {
  await postgres.query('SELECT 1');
  await connectRedis();
  server = app.listen(env.PORT, () => {
    console.log(`Sweety API listening on http://localhost:${env.PORT}`);
  });
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received; closing server connections.`);
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  await Promise.allSettled([closePostgres(), closeRedis()]);
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

startServer().catch(async (error) => {
  console.error('Failed to start Sweety API:', error.message);
  await Promise.allSettled([closePostgres(), closeRedis()]);
  process.exitCode = 1;
});
