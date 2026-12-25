CREATE TABLE IF NOT EXISTS doctor_patient_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT doctor_patient_assignments_pair_uidx UNIQUE (doctor_id, patient_id),
  CONSTRAINT doctor_patient_assignments_no_self CHECK (doctor_id <> patient_id)
);

CREATE INDEX IF NOT EXISTS doctor_patient_assignments_patient_idx
  ON doctor_patient_assignments (patient_id, doctor_id);
