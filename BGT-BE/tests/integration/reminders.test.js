import { beforeEach, describe, expect, it } from 'vitest';
import { postgres } from '../../src/database/postgres.js';
import { createUser } from '../../src/modules/users/users-repository.js';
import { logIncompletePatientReminders } from '../../src/jobs/reminders/reminder-service.js';
import { getLocalDate } from '../../src/utils/date.utils.js';
import { hashPassword } from '../../src/utils/password.utils.js';
import { registerDatabaseHooks } from '../setup/database.js';

registerDatabaseHooks();
let patient;

describe('daily reminder logging', () => {
  const skipEmail = async () => {};

  beforeEach(async () => {
    patient = await createUser({ name: 'Reminder Patient', email: 'reminder@example.test', passwordHash: await hashPassword('ReminderPass!2026') });
  });

  it('includes patients with zero readings and is idempotent for one day', async () => {
    expect(await logIncompletePatientReminders(postgres, new Date(), skipEmail)).toBe(1);
    expect(await logIncompletePatientReminders(postgres, new Date(), skipEmail)).toBe(0);
    const result = await postgres.query('SELECT COUNT(*)::int AS count FROM reminder_logs WHERE user_id = $1 AND reminder_date = $2::date', [patient.id, getLocalDate()]);
    expect(result.rows[0].count).toBe(1);
  });

  it('logs patients with fewer than four readings and excludes doctors and complete days', async () => {
    const today = getLocalDate();
    await postgres.query(
      `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
       VALUES ($1, $2::date, 'MORNING_FASTING', 100), ($1, $2::date, 'AFTER_BREAKFAST', 120)`,
      [patient.id, today],
    );
    await createUser({ name: 'Complete Patient', email: 'complete@example.test', passwordHash: await hashPassword('CompletePass!2026') });
    const complete = await postgres.query("SELECT id FROM users WHERE email = 'complete@example.test'");
    await postgres.query(
      `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value) VALUES
       ($1, $2::date, 'MORNING_FASTING', 100), ($1, $2::date, 'AFTER_BREAKFAST', 120),
       ($1, $2::date, 'AFTER_LUNCH', 130), ($1, $2::date, 'AFTER_DINNER', 115)`,
      [complete.rows[0].id, today],
    );
    await createUser({ name: 'Reminder Doctor', email: 'reminder-doctor@example.test', passwordHash: await hashPassword('ReminderDoctor!2026'), role: 'DOCTOR' });
    expect(await logIncompletePatientReminders(postgres, new Date(), skipEmail)).toBe(1);
  });
});
