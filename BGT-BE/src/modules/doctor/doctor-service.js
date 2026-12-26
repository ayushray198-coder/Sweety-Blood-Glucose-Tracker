import { createHash, randomBytes } from 'node:crypto';
import { env } from '../../config/env.config.js';
import { ApiError } from '../../utils/api-error.js';
import { getReport } from '../reports/reports-service.js';
import {
  createInvitation as createInvitationRow,
  getDoctorPatients,
  isAssignedPatient,
  listAssignedDoctors,
  redeemInvitation,
  revokeDoctorAssignment,
} from './doctor-repository.js';

export async function listPatients(doctorId) {
  return getDoctorPatients(doctorId);
}

export async function getPatientReport(doctorId, patientId, reportType, date) {
  if (!await isAssignedPatient(doctorId, patientId)) {
    throw new ApiError(404, 'NOT_FOUND', 'Patient not found or not assigned to this doctor.');
  }
  return getReport(patientId, reportType, date);
}

function hashInvitationCode(code) {
  return createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
}

export async function createPatientInvitation(patientId) {
  const code = randomBytes(16).toString('base64url').toUpperCase();
  const expiresAt = new Date(Date.now() + env.DOCTOR_INVITATION_TTL_MINUTES * 60_000);
  const invitation = await createInvitationRow({
    patientId,
    codeHash: hashInvitationCode(code),
    expiresAt,
  });
  if (!invitation) throw new ApiError(403, 'FORBIDDEN', 'Only a patient can create a doctor invitation.');
  return { code, expiresAt: invitation.expires_at };
}

export async function addPatientWithInvitation(doctorId, code) {
  const result = await redeemInvitation({ doctorId, codeHash: hashInvitationCode(code) });
  if (result.status === 'assigned') return result.patient;
  if (result.status === 'already_assigned') {
    throw new ApiError(409, 'ALREADY_ASSIGNED', 'This patient is already assigned to your account.');
  }
  if (result.status === 'expired') {
    throw new ApiError(410, 'INVITATION_EXPIRED', 'This invitation has expired. Ask the patient for a new code.');
  }
  if (result.status === 'used') {
    throw new ApiError(409, 'INVITATION_USED', 'This invitation code has already been used.');
  }
  throw new ApiError(400, 'INVITATION_INVALID', 'This invitation code is invalid. Ask the patient to check the code.');
}

export async function listMyDoctors(patientId) {
  return listAssignedDoctors(patientId);
}

export async function removeDoctor(patientId, doctorId) {
  const removed = await revokeDoctorAssignment({ patientId, doctorId });
  if (!removed) throw new ApiError(404, 'DOCTOR_NOT_ASSIGNED', 'That doctor is not currently connected to your account.');
  return { doctorId };
}
