import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createDoctorInvitation,
  getDoctorPatients,
  getDoctorReport,
  getMyDoctors,
  redeemPatientInvitation,
  revokeDoctorAccess,
} from '../api/doctorApi.js';

export const doctorPatientsQueryKey = (doctorId) => ['doctor', doctorId, 'patients'];
export const patientDoctorsQueryKey = (patientId) => ['patient', patientId, 'doctors'];

export function useDoctorPatients(doctorId) {
  return useQuery({
    queryKey: doctorPatientsQueryKey(doctorId),
    queryFn: getDoctorPatients,
    enabled: Boolean(doctorId),
  });
}

export function useMyDoctors(patientId) {
  return useQuery({
    queryKey: patientDoctorsQueryKey(patientId),
    queryFn: getMyDoctors,
    enabled: Boolean(patientId),
  });
}

export function useCreateDoctorInvitation() {
  return useMutation({ mutationFn: createDoctorInvitation });
}

export function useRevokeDoctorAccess(patientId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: revokeDoctorAccess,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: patientDoctorsQueryKey(patientId) }),
  });
}

export function useRedeemPatientInvitation(doctorId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: redeemPatientInvitation,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: doctorPatientsQueryKey(doctorId) }),
  });
}

export function useDoctorReport(doctorId, patientId, type, date) {
  return useQuery({
    queryKey: ['doctor', doctorId, 'patient', patientId, 'reports', type, date],
    queryFn: () => getDoctorReport(patientId, type, date),
    enabled: Boolean(doctorId && patientId && date),
  });
}
