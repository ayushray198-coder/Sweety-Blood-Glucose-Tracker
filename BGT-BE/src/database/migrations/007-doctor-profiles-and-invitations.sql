ALTER TABLE pending_signups
  ADD COLUMN role TEXT NOT NULL DEFAULT 'PATIENT',
  ADD COLUMN medical_registration_number VARCHAR(80),
  ADD COLUMN specialization VARCHAR(120),
  ADD CONSTRAINT pending_signups_role_check CHECK (role IN ('PATIENT', 'DOCTOR')),
  ADD CONSTRAINT pending_signups_profile_fields_check CHECK (
    (role = 'PATIENT' AND medical_registration_number IS NULL AND specialization IS NULL)
    OR
    (role = 'DOCTOR' AND medical_registration_number IS NOT NULL AND specialization IS NOT NULL)
  );

CREATE TABLE IF NOT EXISTS doctor_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  medical_registration_number VARCHAR(80) NOT NULL,
  specialization VARCHAR(120) NOT NULL,
  self_reported BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT doctor_profiles_registration_number_length_check
    CHECK (CHAR_LENGTH(TRIM(medical_registration_number)) BETWEEN 3 AND 80),
  CONSTRAINT doctor_profiles_specialization_length_check
    CHECK (CHAR_LENGTH(TRIM(specialization)) BETWEEN 2 AND 120)
);

CREATE UNIQUE INDEX IF NOT EXISTS doctor_profiles_registration_number_normalized_uidx
  ON doctor_profiles (LOWER(TRIM(medical_registration_number)));

CREATE TABLE IF NOT EXISTS doctor_invitation_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash CHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT doctor_invitation_codes_expiry_check CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS doctor_invitation_codes_patient_active_idx
  ON doctor_invitation_codes (patient_id, expires_at)
  WHERE used_at IS NULL AND revoked_at IS NULL;
