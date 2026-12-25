import { postgres } from '../../database/postgres.js';
import { getLocalDate } from '../../utils/date.utils.js';

export async function logIncompletePatientReminders(database = postgres, now = new Date()) {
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

  let created = 0;
  for (const patient of result.rows) {
    const insert = await database.query(
      `INSERT INTO reminder_logs (user_id, reminder_date)
       VALUES ($1, $2::date)
       ON CONFLICT (user_id, reminder_date) DO NOTHING
       RETURNING id`,
      [patient.id, today],
    );
    created += insert.rowCount;
  }
  if (created > 0) console.info(`Development reminder events recorded: ${created}.`);
  return created;
}
