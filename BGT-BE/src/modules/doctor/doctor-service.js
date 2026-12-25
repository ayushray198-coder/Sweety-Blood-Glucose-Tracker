import { ApiError } from '../../utils/api-error.js';
import { getReport } from '../reports/reports-service.js';
import { getDoctorPatients, isAssignedPatient } from './doctor-repository.js';

export async function listPatients(doctorId) {
  return getDoctorPatients(doctorId);
}

export async function getPatientReport(doctorId, patientId, reportType, date) {
  if (!await isAssignedPatient(doctorId, patientId)) {
    throw new ApiError(404, 'NOT_FOUND', 'Patient not found or not assigned to this doctor.');
  }
  return getReport(patientId, reportType, date);
}
