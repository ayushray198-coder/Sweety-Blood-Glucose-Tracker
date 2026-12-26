import { hashPassword } from '../../utils/password.utils.js';
import { env } from '../../config/env.config.js';
import { postgres, closePostgres } from '../postgres.js';
import { createUser, findUserByEmail } from '../../modules/users/users-repository.js';
import { getLocalDate } from '../../utils/date.utils.js';
import { TIME_SLOT_VALUES } from '../../constants/time-slots.constants.js';

function offsetDate(date, amount) {
  const [year, month, day] = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + amount));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}-${String(shifted.getUTCDate()).padStart(2, '0')}`;
}

function monthDatesBeforeToday(today) {
  const [year, month] = today.split('-').map(Number);
  const firstOfMonth = new Date(Date.UTC(year, month - 1, 1));
  const lastOfPreviousMonth = new Date(firstOfMonth.getTime() - 86_400_000);
  const lastDay = lastOfPreviousMonth.getUTCDate();
  const previousMonth = `${lastOfPreviousMonth.getUTCFullYear()}-${String(lastOfPreviousMonth.getUTCMonth() + 1).padStart(2, '0')}`;
  return [3, Math.max(4, Math.floor(lastDay / 2)), Math.max(1, lastDay - 2)]
    .map((day) => `${previousMonth}-${String(Math.min(day, lastDay)).padStart(2, '0')}`);
}

async function ensureUser({ name, email, password, role }) {
  const existing = await findUserByEmail(email);
  if (existing) return { ...existing, isNew: false };
  const user = await createUser({ name, email, passwordHash: await hashPassword(password), role });
  return { ...user, isNew: true };
}

export async function seedDemoData() {
  if (!['development', 'test'].includes(env.NODE_ENV)) {
    throw new Error('Demo seed data can only be created in development or test environments.');
  }

  const patient = await ensureUser({
    name: 'Aarav Mehta',
    email: 'patient@sweety.local',
    password: 'SweetyDemo!2026',
    role: 'PATIENT',
  });
  await ensureUser({
    name: 'Mira Shah',
    email: 'mira@sweety.local',
    password: 'MiraDemo!2026',
    role: 'PATIENT',
  });
  const doctor = await ensureUser({
    name: 'Dr. Kavya Rao',
    email: 'doctor@sweety.local',
    password: 'DoctorDemo!2026',
    role: 'DOCTOR',
  });

  await postgres.query(
    `INSERT INTO doctor_profiles (user_id, medical_registration_number, specialization)
     VALUES ($1, 'DEMO-MRN-001', 'Endocrinology')
     ON CONFLICT (user_id) DO NOTHING`,
    [doctor.id],
  );

  await postgres.query(
    `INSERT INTO doctor_patient_assignments (doctor_id, patient_id)
     VALUES ($1, $2) ON CONFLICT (doctor_id, patient_id) DO NOTHING`,
    [doctor.id, patient.id],
  );

  const today = getLocalDate();
  const entries = [
    { date: today, values: [108, 142] },
    { date: offsetDate(today, -1), values: [102, 136, 129, 118] },
    { date: offsetDate(today, -3), values: [99, 151, 126] },
    { date: offsetDate(today, -7), values: [111, 147, 139, 121] },
    ...monthDatesBeforeToday(today).map((date, index) => ({
      date,
      values: index === 1 ? [104, 135, 127, 116] : [96 + index * 7, 143 + index * 4],
    })),
  ];

  for (const entry of entries) {
    for (const [index, glucoseValue] of entry.values.entries()) {
      const result = await postgres.query(
        `INSERT INTO readings (user_id, reading_date, time_slot, glucose_value)
         VALUES ($1, $2::date, $3, $4)
         ON CONFLICT (user_id, reading_date, time_slot) DO NOTHING
         RETURNING id`,
        [patient.id, entry.date, TIME_SLOT_VALUES[index], glucoseValue],
      );
      if (result.rowCount > 0) {
        await postgres.query('UPDATE users SET readings_version = readings_version + 1 WHERE id = $1', [patient.id]);
      }
    }
  }
  return { patientEmail: 'patient@sweety.local', doctorEmail: 'doctor@sweety.local' };
}

if (process.argv[1]?.endsWith('demo.seed.js')) {
  seedDemoData()
    .then(() => console.log('Idempotent fictional demo data is ready.'))
    .catch((error) => {
      console.error('Demo seed failed:', error.message);
      process.exitCode = 1;
    })
    .finally(closePostgres);
}
