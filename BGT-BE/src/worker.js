import { env } from './config/env.config.js';
import { closeEmailTransport, isEmailConfigured, verifyEmailTransport } from './config/email.config.js';
import { closePostgres } from './database/postgres.js';
import { createReminderWorker } from './jobs/reminders/reminder-worker.js';
import { scheduleDailyReminderCheck } from './jobs/reminders/reminder-scheduler.js';

let worker;
let queue;
let stopping = false;

async function start() {
  if (!env.WORKER_ENABLED) {
    console.log('Reminder worker is disabled by WORKER_ENABLED.');
    return;
  }
  if (!isEmailConfigured()) {
    console.warn('Reminder worker was not started because EMAIL_USER and EMAIL_PASS are not configured.');
    return;
  }
  await verifyEmailTransport();
  worker = createReminderWorker();
  queue = await scheduleDailyReminderCheck();
  console.log(`Reminder worker scheduled with ${env.REMINDER_CRON} (${env.APP_TIMEZONE}).`);
}

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`${signal} received; closing reminder worker.`);
  await Promise.allSettled([worker?.close(), queue?.close(), closePostgres()]);
  closeEmailTransport();
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

start().catch(async (error) => {
  console.error('Failed to start reminder worker:', error.message);
  await Promise.allSettled([worker?.close(), queue?.close(), closePostgres()]);
  closeEmailTransport();
  process.exitCode = 1;
});
