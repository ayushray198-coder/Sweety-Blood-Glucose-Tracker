import { useQuery } from '@tanstack/react-query';
import { getDoctorPatients, getDoctorReport } from '../api/doctorApi.js';

export function useDoctorPatients(doctorId) {
  return useQuery({
    queryKey: ['doctor', doctorId, 'patients'],
    queryFn: getDoctorPatients,
    enabled: Boolean(doctorId),
  });
}

export function useDoctorReport(doctorId, patientId, type, date) {
  return useQuery({
    queryKey: ['doctor', doctorId, 'patient', patientId, 'reports', type, date],
    queryFn: () => getDoctorReport(patientId, type, date),
    enabled: Boolean(doctorId && patientId && date),
  });
}
