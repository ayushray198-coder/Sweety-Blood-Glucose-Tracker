import { postgres } from '../../database/postgres.js';
import { listAssignedPatients } from '../users/users-repository.js';
import { toPublicUser } from '../users/users-model.js';
import { toAssignedDoctor } from './doctor-model.js';

export async function getDoctorPatients(doctorId) {
  return listAssignedPatients(doctorId);
}

export async function isAssignedPatient(doctorId, patientId, database = postgres) {
  const result = await database.query(
    `SELECT 1 FROM doctor_patient_assignments a
       JOIN users d ON d.id = a.doctor_id AND d.role = 'DOCTOR'
       JOIN users p ON p.id = a.patient_id AND p.role = 'PATIENT'
      WHERE a.doctor_id = $1 AND a.patient_id = $2 LIMIT 1`,
    [doctorId, patientId],
  );
  return result.rowCount > 0;
}

export async function findDoctorAssignment(doctorId, patientId, database = postgres) {
  const result = await database.query(
    `SELECT a.id, a.patient_id
       FROM doctor_patient_assignments a
       JOIN users d ON d.id = a.doctor_id AND d.role = 'DOCTOR'
       JOIN users p ON p.id = a.patient_id AND p.role = 'PATIENT'
      WHERE a.doctor_id = $1 AND a.patient_id = $2`,
    [doctorId, patientId],
  );
  return result.rows[0] ?? null;
}

export async function createInvitation({ patientId, codeHash, expiresAt }, database = postgres) {
  const result = await database.query(
    `INSERT INTO doctor_invitation_codes (patient_id, code_hash, expires_at)
     SELECT id, $2, $3 FROM users WHERE id = $1 AND role = 'PATIENT'
     RETURNING id, expires_at`,
    [patientId, codeHash, expiresAt],
  );
  return result.rows[0] ?? null;
}

export async function redeemInvitation({ doctorId, codeHash }, database = postgres) {
  const client = await database.connect();
  let transactionOpen = false;
  try {
    await client.query('BEGIN');
    transactionOpen = true;
    const invitationResult = await client.query(
      `SELECT i.id, i.patient_id, i.expires_at, i.used_at, i.revoked_at
         FROM doctor_invitation_codes i
         JOIN users p ON p.id = i.patient_id AND p.role = 'PATIENT'
        WHERE i.code_hash = $1
        FOR UPDATE OF i`,
      [codeHash],
    );
    const invitation = invitationResult.rows[0];
    if (!invitation) {
      await client.query('ROLLBACK');
      transactionOpen = false;
      return { status: 'invalid' };
    }
    if (invitation.used_at || invitation.revoked_at) {
      await client.query('ROLLBACK');
      transactionOpen = false;
      return { status: 'used' };
    }
    if (new Date(invitation.expires_at).getTime() <= Date.now()) {
      await client.query('ROLLBACK');
      transactionOpen = false;
      return { status: 'expired' };
    }

    const doctor = await client.query(
      `SELECT id FROM users WHERE id = $1 AND role = 'DOCTOR'`,
      [doctorId],
    );
    if (doctor.rowCount === 0 || invitation.patient_id === doctorId) {
      await client.query('ROLLBACK');
      transactionOpen = false;
      return { status: 'invalid' };
    }

    const assigned = await client.query(
      `INSERT INTO doctor_patient_assignments (doctor_id, patient_id)
       VALUES ($1, $2)
       ON CONFLICT (doctor_id, patient_id) DO NOTHING
       RETURNING id`,
      [doctorId, invitation.patient_id],
    );
    if (assigned.rowCount === 0) {
      await client.query('ROLLBACK');
      transactionOpen = false;
      return { status: 'already_assigned' };
    }
    const consumed = await client.query(
      `UPDATE doctor_invitation_codes
          SET used_at = NOW()
        WHERE id = $1 AND used_at IS NULL AND revoked_at IS NULL AND expires_at > NOW()
        RETURNING id`,
      [invitation.id],
    );
    if (consumed.rowCount === 0) {
      await client.query('ROLLBACK');
      transactionOpen = false;
      return { status: 'expired' };
    }
    const patientResult = await client.query(
      'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
      [invitation.patient_id],
    );
    await client.query('COMMIT');
    transactionOpen = false;
    return { status: 'assigned', patient: toPublicUser(patientResult.rows[0]) };
  } catch (error) {
    if (transactionOpen) await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function listAssignedDoctors(patientId, database = postgres) {
  const result = await database.query(
    `SELECT d.id, d.name, d.email, d.role, d.created_at,
            profile.medical_registration_number, profile.specialization,
            profile.self_reported
       FROM doctor_patient_assignments a
       JOIN users d ON d.id = a.doctor_id AND d.role = 'DOCTOR'
       LEFT JOIN doctor_profiles profile ON profile.user_id = d.id
      WHERE a.patient_id = $1
      ORDER BY d.name, d.id`,
    [patientId],
  );
  return result.rows.map(toAssignedDoctor);
}

export async function revokeDoctorAssignment({ patientId, doctorId }, database = postgres) {
  const result = await database.query(
    `DELETE FROM doctor_patient_assignments a
      USING users d
      WHERE a.patient_id = $1 AND a.doctor_id = $2
        AND d.id = a.doctor_id AND d.role = 'DOCTOR'
      RETURNING a.id`,
    [patientId, doctorId],
  );
  return result.rowCount > 0;
}
