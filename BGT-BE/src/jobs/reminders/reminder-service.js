import { postgres } from '../../database/postgres.js';
import { getLocalDate } from '../../utils/date.utils.js';
import { env } from '../../config/env.config.js';
import { sendReadingReminderEmail } from '../../services/email.service.js';

export const REMINDER_MAX_DELIVERY_ATTEMPTS = 5;

export async function logIncompletePatientReminders(
  database = postgres,
  now = new Date(),
  sendEmail = sendReadingReminderEmail,
) {
  const today = getLocalDate(now);
  const result = await database.query(
    `SELECT u.id
       FROM users u
       LEFT JOIN readings r ON r.user_id = u.id AND r.reading_date = $1::date
      WHERE u.role = 'PATIENT'
      GROUP BY u.id
      HAVING COUNT(r.id) < 4`,
    [today],
  );

  for (const patient of result.rows) {
    await database.query(
      `INSERT INTO reminder_logs (user_id, reminder_date)
       VALUES ($1, $2::date)
       ON CONFLICT (user_id, reminder_date) DO NOTHING
       RETURNING id`,
      [patient.id, today],
    );
  }

  const claimed = await database.query(
    `WITH candidates AS (
       SELECT rl.id
         FROM reminder_logs rl
         JOIN users u ON u.id = rl.user_id
        WHERE rl.reminder_date = $1::date
          AND u.role = 'PATIENT'
          AND (
            rl.delivery_status = 'PENDING'
            OR (rl.delivery_status = 'SENDING' AND rl.claimed_at < NOW() - INTERVAL '15 minutes')
          )
          AND (
            SELECT COUNT(*)
              FROM readings r
             WHERE r.user_id = rl.user_id
               AND r.reading_date = rl.reminder_date
          ) < 4
        ORDER BY rl.id
        FOR UPDATE OF rl SKIP LOCKED
     ), updated AS (
       UPDATE reminder_logs rl
          SET delivery_status = 'SENDING',
              attempt_count = rl.attempt_count + 1,
              claimed_at = NOW(),
              last_error = NULL
         FROM candidates c
        WHERE rl.id = c.id
        RETURNING rl.id, rl.user_id, rl.reminder_date
     )
     SELECT updated.id AS reminder_id,
            updated.reminder_date,
            u.name AS patient_name,
            u.email AS patient_email
       FROM updated
       JOIN users u ON u.id = updated.user_id`,
    [today],
  );

  let sent = 0;
  const failures = [];
  const senderDomain = env.EMAIL_USER.split('@')[1] || 'localhost';

  for (const reminder of claimed.rows) {
    try {
      await sendEmail({
        to: reminder.patient_email,
        patientName: reminder.patient_name,
        reminderDate: reminder.reminder_date,
        messageId: `<sweety-reminder-${reminder.reminder_id}@${senderDomain}>`,
      });
      await database.query(
        `UPDATE reminder_logs
            SET delivery_status = 'SENT', sent_at = NOW(), claimed_at = NULL, last_error = NULL
          WHERE id = $1 AND delivery_status = 'SENDING'`,
        [reminder.reminder_id],
      );
      sent += 1;
    } catch (error) {
      const failureMessage = String(error?.message || 'Email delivery failed').slice(0, 1000);
      try {
        await database.query(
          `UPDATE reminder_logs
              SET delivery_status = CASE WHEN attempt_count >= $3 THEN 'FAILED' ELSE 'PENDING' END,
                  claimed_at = NULL,
                  last_error = $2
            WHERE id = $1 AND delivery_status = 'SENDING'`,
          [reminder.reminder_id, failureMessage, REMINDER_MAX_DELIVERY_ATTEMPTS],
        );
      } catch (stateError) {
        failures.push(stateError);
      }
      failures.push(error);
    }
  }

  if (sent > 0) console.info(`Daily reminder emails delivered: ${sent}.`);
  if (failures.length > 0) {
    throw new AggregateError(failures, `${failures.length} reminder email delivery operation(s) failed.`);
  }
  return sent;
}
