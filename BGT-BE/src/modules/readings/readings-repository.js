import { postgres } from '../../database/postgres.js';
import { toReading } from './readings-model.js';

export async function lockUser(userId, database) {
  const result = await database.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
  return result.rowCount > 0;
}

export async function countByDate(userId, readingDate, database, excludeId) {
  const values = [userId, readingDate];
  let exclude = '';
  if (excludeId) {
    values.push(excludeId);
    exclude = ' AND id <> $3';
  }
  const result = await database.query(
    `SELECT COUNT(*)::int AS count FROM readings WHERE user_id = $1 AND reading_date = $2::date${exclude}`,
    values,
  );
  return result.rows[0].count;
}

export async function hasSlot(userId, readingDate, timeSlot, database, excludeId) {
  const values = [userId, readingDate, timeSlot];
  let exclude = '';
  if (excludeId) {
    values.push(excludeId);
    exclude = ' AND id <> $4';
  }
  const result = await database.query(
    `SELECT 1 FROM readings WHERE user_id = $1 AND reading_date = $2::date AND time_slot = $3${exclude} LIMIT 1`,
    values,
  );
  return result.rowCount > 0;
}

export async function insertReading({ userId, readingDate, timeSlot, glucoseValue }, database) {
  const result = await database.query(
    `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
     VALUES ($1, $2::date, $3, $4)
     RETURNING id, user_id, reading_date::text, time_slot, glucose_value, created_at, updated_at`,
    [userId, readingDate, timeSlot, glucoseValue],
  );
  return toReading(result.rows[0]);
}

export async function findReadingById(userId, id, database = postgres, forUpdate = false) {
  const result = await database.query(
    `SELECT id, user_id, reading_date::text, time_slot, glucose_value, created_at, updated_at
       FROM readings WHERE user_id = $1 AND id = $2${forUpdate ? ' FOR UPDATE' : ''}`,
    [userId, id],
  );
  return toReading(result.rows[0]);
}

export async function updateReading(id, userId, reading, database) {
  const result = await database.query(
    `UPDATE readings
        SET reading_date = $3::date, time_slot = $4, glucose_value = $5, updated_at = NOW()
      WHERE id = $1 AND user_id = $2
      RETURNING id, user_id, reading_date::text, time_slot, glucose_value, created_at, updated_at`,
    [id, userId, reading.readingDate, reading.timeSlot, reading.glucoseValue],
  );
  return toReading(result.rows[0]);
}

export async function deleteReading(id, userId, database) {
  const result = await database.query(
    `DELETE FROM readings WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, reading_date::text, time_slot, glucose_value, created_at, updated_at`,
    [id, userId],
  );
  return toReading(result.rows[0]);
}

export async function incrementReadingsVersion(userId, database) {
  await database.query('UPDATE users SET readings_version = readings_version + 1, updated_at = NOW() WHERE id = $1', [userId]);
}

export async function getReadingsVersion(userId, database = postgres) {
  const result = await database.query('SELECT readings_version::text AS version FROM users WHERE id = $1', [userId]);
  return result.rows[0]?.version ?? '0';
}

export async function listReadings({ userId, page, limit, from, to, timeSlot }, database = postgres) {
  const conditions = ['user_id = $1'];
  const values = [userId];
  if (from) { values.push(from); conditions.push(`reading_date >= $${values.length}::date`); }
  if (to) { values.push(to); conditions.push(`reading_date <= $${values.length}::date`); }
  if (timeSlot) { values.push(timeSlot); conditions.push(`time_slot = $${values.length}`); }
  const where = conditions.join(' AND ');
  const countResult = await database.query(`SELECT COUNT(*)::int AS total FROM readings WHERE ${where}`, values);
  const total = countResult.rows[0].total;
  const pagedValues = [...values, limit, (page - 1) * limit];
  const result = await database.query(
    `SELECT id, user_id, reading_date::text, time_slot, glucose_value, created_at, updated_at
       FROM readings WHERE ${where}
       ORDER BY reading_date DESC,
         CASE time_slot WHEN 'MORNING_FASTING' THEN 1 WHEN 'AFTER_BREAKFAST' THEN 2
           WHEN 'AFTER_LUNCH' THEN 3 WHEN 'AFTER_DINNER' THEN 4 END,
         id ASC
       LIMIT $${pagedValues.length - 1} OFFSET $${pagedValues.length}`,
    pagedValues,
  );
  return { items: result.rows.map(toReading), total };
}
