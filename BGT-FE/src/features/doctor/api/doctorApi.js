import { apiClient } from '../../../services/apiClient.js';

export async function getDoctorPatients() {
  const response = await apiClient.get('/doctor/patients');
  return response.data.data.patients;
}

export async function getDoctorReport(patientId, reportType, date) {
  const response = await apiClient.get(`/doctor/patients/${patientId}/reports/${reportType}`, { params: { date } });
  return response.data.data.report;
}
