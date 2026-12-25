import { postgres } from '../../database/postgres.js';
import { listAssignedPatients } from '../users/users-repository.js';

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
