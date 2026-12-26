import { apiClient } from '../../../services/apiClient.js';

export async function getDoctorPatients() {
  const response = await apiClient.get('/doctor/patients');
  return response.data.data.patients;
}

export async function getDoctorReport(patientId, reportType, date) {
  const response = await apiClient.get(`/doctor/patients/${patientId}/reports/${reportType}`, { params: { date } });
  return response.data.data.report;
}

export async function redeemPatientInvitation(code) {
  const response = await apiClient.post('/doctor/patients/invitations/redeem', { code });
  return response.data.data.patient;
}

export async function getMyDoctors() {
  const response = await apiClient.get('/patient/doctors');
  return response.data.data.doctors;
}

export async function createDoctorInvitation() {
  const response = await apiClient.post('/patient/doctors/invitations');
  return response.data.data.invitation;
}

export async function revokeDoctorAccess(doctorId) {
  const response = await apiClient.delete(`/patient/doctors/${doctorId}`);
  return response.data.data;
}
