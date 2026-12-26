import { timingSafeEqual } from 'node:crypto';
import { postgres } from '../../database/postgres.js';
import { toPublicUser } from '../users/users-model.js';

export async function createPendingSignup({
  name,
  email,
  role = 'PATIENT',
  medicalRegistrationNumber = null,
  specialization = null,
  passwordHash,
  otpHash,
  expiresAt,
}, database = postgres) {
  await database.query('DELETE FROM pending_signups WHERE expires_at < NOW() - INTERVAL \'1 day\'');
  await database.query('DELETE FROM pending_signups WHERE email = $1 AND expires_at <= NOW()', [email]);

  const inserted = await database.query(
    `INSERT INTO pending_signups (
       email, name, role, medical_registration_number, specialization,
       password_hash, otp_hash, expires_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (email) DO NOTHING
     RETURNING email, name, expires_at, last_sent_at`,
    [email, name, role, medicalRegistrationNumber, specialization, passwordHash, otpHash, expiresAt],
  );
  if (inserted.rowCount > 0) return { created: true, ...inserted.rows[0] };

  const existing = await database.query(
    `SELECT email, name, expires_at, last_sent_at
       FROM pending_signups
      WHERE email = $1`,
    [email],
  );
  return existing.rows[0] ? { created: false, ...existing.rows[0] } : null;
}

export async function refreshPendingSignupOtp({ email, otpHash, expiresAt, cooldownSeconds, maxAttempts }, database = postgres) {
  const updated = await database.query(
    `UPDATE pending_signups
        SET otp_hash = $2,
            expires_at = $3,
            failed_attempts = 0,
            last_sent_at = NOW(),
            updated_at = NOW()
      WHERE email = $1
        AND created_at > NOW() - INTERVAL '1 day'
        AND failed_attempts < $4
        AND last_sent_at <= NOW() - ($5 * INTERVAL '1 second')
      RETURNING name`,
    [email, otpHash, expiresAt, maxAttempts, cooldownSeconds],
  );
  if (updated.rowCount > 0) return { status: 'ready', name: updated.rows[0].name };

  const pending = await database.query(
    `SELECT failed_attempts,
            created_at,
            expires_at,
            GREATEST(0, CEIL(EXTRACT(EPOCH FROM (last_sent_at + ($2 * INTERVAL '1 second') - NOW()))))::int AS retry_after_seconds
       FROM pending_signups
      WHERE email = $1`,
    [email, cooldownSeconds],
  );
  if (pending.rowCount === 0) return { status: 'unavailable' };

  const row = pending.rows[0];
  if (new Date(row.created_at).getTime() <= Date.now() - 86_400_000 || row.failed_attempts >= maxAttempts) {
    await database.query('DELETE FROM pending_signups WHERE email = $1', [email]);
    return { status: 'unavailable' };
  }
  return { status: 'cooldown', retryAfterSeconds: Math.max(1, row.retry_after_seconds) };
}

function matchesOtpHash(storedHash, submittedHash) {
  const stored = Buffer.from(storedHash, 'hex');
  const submitted = Buffer.from(submittedHash, 'hex');
  return stored.length === submitted.length && timingSafeEqual(stored, submitted);
}

export async function completePendingSignup({ email, otpHash, maxAttempts }, database = postgres) {
  const client = await database.connect();
  let transactionOpen = false;
  try {
    await client.query('BEGIN');
    transactionOpen = true;
    const result = await client.query(
      `SELECT email, name, role, medical_registration_number, specialization,
              password_hash, otp_hash, failed_attempts, expires_at
         FROM pending_signups
        WHERE email = $1
        FOR UPDATE`,
      [email],
    );
    const pending = result.rows[0];
    if (!pending) {
      await client.query('ROLLBACK');
      transactionOpen = false;
      return { status: 'unavailable' };
    }

    if (new Date(pending.expires_at).getTime() <= Date.now() || pending.failed_attempts >= maxAttempts) {
      await client.query('DELETE FROM pending_signups WHERE email = $1', [email]);
      await client.query('COMMIT');
      transactionOpen = false;
      return { status: 'unavailable' };
    }

    if (!matchesOtpHash(pending.otp_hash, otpHash)) {
      const attempts = pending.failed_attempts + 1;
      if (attempts >= maxAttempts) {
        await client.query('DELETE FROM pending_signups WHERE email = $1', [email]);
      } else {
        await client.query(
          'UPDATE pending_signups SET failed_attempts = $2, updated_at = NOW() WHERE email = $1',
          [email, attempts],
        );
      }
      await client.query('COMMIT');
      transactionOpen = false;
      return { status: 'invalid' };
    }

    const created = await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING id, name, email, role, created_at`,
      [pending.name, pending.email, pending.password_hash, pending.role],
    );
    if (created.rowCount > 0 && pending.role === 'DOCTOR') {
      await client.query(
        `INSERT INTO doctor_profiles (user_id, medical_registration_number, specialization)
         VALUES ($1, $2, $3)`,
        [created.rows[0].id, pending.medical_registration_number, pending.specialization],
      );
    }
    await client.query('DELETE FROM pending_signups WHERE email = $1', [email]);
    await client.query('COMMIT');
    transactionOpen = false;

    if (created.rowCount === 0) return { status: 'already_exists' };
    return { status: 'created', user: toPublicUser(created.rows[0]) };
  } catch (error) {
    if (transactionOpen) await client.query('ROLLBACK');
    if (error.constraint === 'doctor_profiles_registration_number_normalized_uidx') {
      await database.query('DELETE FROM pending_signups WHERE email = $1', [email]);
    }
    throw error;
  } finally {
    client.release();
  }
}
