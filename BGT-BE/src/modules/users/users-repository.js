import { postgres } from '../../database/postgres.js';
import { toPublicUser } from './users-model.js';

export async function createUser({ name, email, passwordHash, role = 'PATIENT' }, database = postgres) {
  const result = await database.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at`,
    [name, email, passwordHash, role],
  );
  return toPublicUser(result.rows[0]);
}

export async function findUserByEmail(email, database = postgres) {
  const result = await database.query(
    'SELECT id, name, email, password_hash, role, created_at FROM users WHERE LOWER(email) = LOWER($1)',
    [email],
  );
  return result.rows[0] ?? null;
}

export async function findUserById(id, database = postgres) {
  const result = await database.query(
    'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
    [id],
  );
  return toPublicUser(result.rows[0]);
}

export async function listAssignedPatients(doctorId, database = postgres) {
  const result = await database.query(
    `SELECT u.id, u.name, u.email, u.role, u.created_at
       FROM doctor_patient_assignments a
       JOIN users u ON u.id = a.patient_id AND u.role = 'PATIENT'
      WHERE a.doctor_id = $1
      ORDER BY u.name, u.id`,
    [doctorId],
  );
  return result.rows.map(toPublicUser);
}
