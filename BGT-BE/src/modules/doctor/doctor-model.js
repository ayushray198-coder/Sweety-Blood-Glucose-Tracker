import { toPublicUser } from '../users/users-model.js';

export function toAssignedDoctor(row) {
  return {
    ...toPublicUser(row),
    medicalRegistrationNumber: row.medical_registration_number ?? null,
    specialization: row.specialization ?? null,
    selfReported: row.self_reported ?? null,
  };
}
