import { postgres } from '../../database/postgres.js';
import { toReading } from '../readings/readings-model.js';

export async function getReportData(userId, range, database = postgres) {
  const aggregate = await database.query(
    `SELECT MAX(glucose_value)::int AS highest,
            MIN(glucose_value)::int AS lowest,
            ROUND(AVG(glucose_value)::numeric, 1)::text AS average,
            COUNT(*)::int AS count
       FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2::date AND $3::date`,
    [userId, range.from, range.to],
  );
  const readings = await database.query(
    `SELECT id, user_id, reading_date::text, time_slot, glucose_value, created_at, updated_at
       FROM readings
      WHERE user_id = $1 AND reading_date BETWEEN $2::date AND $3::date
      ORDER BY reading_date ASC,
        CASE time_slot WHEN 'MORNING_FASTING' THEN 1 WHEN 'AFTER_BREAKFAST' THEN 2
          WHEN 'AFTER_LUNCH' THEN 3 WHEN 'AFTER_DINNER' THEN 4 END,
        id ASC`,
    [userId, range.from, range.to],
  );
  const row = aggregate.rows[0];
  return {
    highest: row.highest === null ? null : Number(row.highest),
    lowest: row.lowest === null ? null : Number(row.lowest),
    average: row.average === null ? null : Number(row.average),
    count: row.count,
    readings: readings.rows.map(toReading),
  };
}
