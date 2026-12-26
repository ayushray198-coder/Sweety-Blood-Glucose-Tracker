import bcrypt from 'bcrypt';
import { ApiError } from '../../utils/api-error.js';
import { hashPassword, comparePassword } from '../../utils/password.utils.js';
import { signAccessToken } from '../../utils/token.utils.js';
import { createSignupOtp, hashSignupOtp } from '../../utils/otp.utils.js';
import { env } from '../../config/env.config.js';
import { sendSignupOtpEmail } from '../../services/email.service.js';
import {
  completePendingSignup,
  createPendingSignup,
  refreshPendingSignupOtp,
} from './pending-signup-repository.js';
import { findUserByEmail } from '../users/users-repository.js';

const dummyPasswordHash = bcrypt.hashSync('never-a-real-sweety-password', 12);

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function otpExpiry() {
  return new Date(Date.now() + env.SIGNUP_OTP_TTL_MINUTES * 60_000);
}

async function deliverSignupOtp({ email, name, otp }) {
  try {
    await sendSignupOtpEmail({
      to: email,
      patientName: name,
      otp,
      expiresInMinutes: env.SIGNUP_OTP_TTL_MINUTES,
    });
  } catch (error) {
    console.error('Signup verification email could not be sent:', error?.code || 'SMTP_ERROR');
    throw new ApiError(503, 'EMAIL_DELIVERY_FAILED', 'We could not send the verification email. Please try again shortly.');
  }
}

export async function requestSignupOtp(input) {
  const email = normalizeEmail(input.email);
  if (await findUserByEmail(email)) {
    throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
  }

  const otp = createSignupOtp();
  const pending = await createPendingSignup({
    name: input.name.trim(),
    email,
    role: input.role,
    medicalRegistrationNumber: input.medicalRegistrationNumber,
    specialization: input.specialization,
    passwordHash: await hashPassword(input.password),
    otpHash: hashSignupOtp(email, otp),
    expiresAt: otpExpiry(),
  });

  if (!pending) {
    throw new ApiError(409, 'SIGNUP_PENDING', 'A signup verification is already in progress for this email.');
  }

  if (pending.created) {
    await deliverSignupOtp({ email, name: pending.name, otp });
    return {
      email,
      expiresInMinutes: env.SIGNUP_OTP_TTL_MINUTES,
      resendAvailableInSeconds: env.SIGNUP_OTP_RESEND_COOLDOWN_SECONDS,
    };
  }

  const lastSentAt = new Date(pending.last_sent_at).getTime();
  const resendAvailableInSeconds = Math.max(
    1,
    Math.ceil((lastSentAt + env.SIGNUP_OTP_RESEND_COOLDOWN_SECONDS * 1000 - Date.now()) / 1000),
  );
  return { email, expiresInMinutes: env.SIGNUP_OTP_TTL_MINUTES, resendAvailableInSeconds };
}

export async function resendSignupOtp(input) {
  const email = normalizeEmail(input.email);
  const otp = createSignupOtp();
  const result = await refreshPendingSignupOtp({
    email,
    otpHash: hashSignupOtp(email, otp),
    expiresAt: otpExpiry(),
    cooldownSeconds: env.SIGNUP_OTP_RESEND_COOLDOWN_SECONDS,
    maxAttempts: env.SIGNUP_OTP_MAX_ATTEMPTS,
  });

  if (result.status === 'ready') await deliverSignupOtp({ email, name: result.name, otp });
  return {
    email,
    expiresInMinutes: env.SIGNUP_OTP_TTL_MINUTES,
    resendAvailableInSeconds: result.status === 'cooldown'
      ? result.retryAfterSeconds
      : env.SIGNUP_OTP_RESEND_COOLDOWN_SECONDS,
  };
}

export async function verifySignupOtp(input) {
  const email = normalizeEmail(input.email);
  let result;
  try {
    result = await completePendingSignup({
      email,
      otpHash: hashSignupOtp(email, input.otp),
      maxAttempts: env.SIGNUP_OTP_MAX_ATTEMPTS,
    });
  } catch (error) {
    if (error.constraint === 'doctor_profiles_registration_number_normalized_uidx') {
      throw new ApiError(409, 'DOCTOR_REGISTRATION_NUMBER_EXISTS', 'That medical registration number is already in use. Return to the form and check the number.');
    }
    throw error;
  }
  if (result.status === 'already_exists') {
    throw new ApiError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
  }
  if (result.status !== 'created') {
    throw new ApiError(400, 'OTP_INVALID_OR_EXPIRED', 'That verification code is invalid or expired. Request a new code and try again.');
  }
  return { user: result.user, token: signAccessToken(result.user) };
}

export async function loginUser(input) {
  const userRow = await findUserByEmail(input.email.trim().toLowerCase());
  const passwordMatches = userRow
    ? await comparePassword(input.password, userRow.password_hash)
    : await comparePassword(input.password, dummyPasswordHash);

  if (!userRow || !passwordMatches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const user = {
    id: userRow.id,
    name: userRow.name,
    email: userRow.email,
    role: userRow.role,
    createdAt: userRow.created_at,
  };
  return { user, token: signAccessToken(user) };
}
