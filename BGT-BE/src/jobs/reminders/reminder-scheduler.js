import { env } from '../../config/env.config.js';
import { createReminderQueue } from './reminder-queue.js';

export async function scheduleDailyReminderCheck(queue = createReminderQueue()) {
  await queue.upsertJobScheduler(
    'sweety-daily-incomplete-reading-check',
    { pattern: env.REMINDER_CRON, tz: env.APP_TIMEZONE },
    {
      name: 'log-incomplete-patient-reminders',
      data: {},
      opts: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: { age: 7 * 24 * 60 * 60, count: 500 },
        removeOnFail: { age: 30 * 24 * 60 * 60, count: 1000 },
      },
    },
  );
  return queue;
}
