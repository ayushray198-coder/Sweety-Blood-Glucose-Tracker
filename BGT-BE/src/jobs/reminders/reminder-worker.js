import { Worker } from 'bullmq';
import { REMINDER_QUEUE_NAME, createWorkerRedisConnection } from './reminder-queue.js';
import { logIncompletePatientReminders } from './reminder-service.js';

export function createReminderWorker(connection = createWorkerRedisConnection()) {
  const worker = new Worker(
    REMINDER_QUEUE_NAME,
    async (job) => {
      if (job.name === 'send-incomplete-patient-reminders' || job.name === 'log-incomplete-patient-reminders') {
        await logIncompletePatientReminders();
      }
    },
    { connection, concurrency: 1 },
  );
  worker.on('error', (error) => console.error('Reminder worker error:', error.message));
  return worker;
}
