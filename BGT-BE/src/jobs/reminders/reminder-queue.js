import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { env } from '../../config/env.config.js';

export const REMINDER_QUEUE_NAME = 'daily-reading-reminders';

export function createWorkerRedisConnection() {
  return new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
}

export function createReminderQueue(connection = createWorkerRedisConnection()) {
  return new Queue(REMINDER_QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 30_000 },
      removeOnComplete: { age: 7 * 24 * 60 * 60, count: 500 },
      removeOnFail: { age: 30 * 24 * 60 * 60, count: 1000 },
    },
  });
}
