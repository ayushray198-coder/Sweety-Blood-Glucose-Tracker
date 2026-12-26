import { z } from 'zod';
import { exceedsBcryptByteLimit } from '../../utils/password.utils.js';
import { ROLES } from '../../constants/roles.constants.js';

const passwordSchema = z.string().min(8, 'Password must be at least 8 characters.').refine(
  (value) => !exceedsBcryptByteLimit(value),
  'Password must not exceed bcrypt’s 72-byte limit.',
);

export const registerBody = z.object({
  role: z.enum([ROLES.PATIENT, ROLES.DOCTOR]).default(ROLES.PATIENT),
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
  email: z.string().trim().email('Enter a valid email address.').max(320).transform((value) => value.toLowerCase()),
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Confirm your password.'),
  medicalRegistrationNumber: z.string().trim().min(3).max(80).optional(),
  specialization: z.string().trim().min(2).max(120).optional(),
}).strict().superRefine((value, context) => {
  if (value.password !== value.confirmPassword) {
    context.addIssue({ code: 'custom', path: ['confirmPassword'], message: 'Passwords do not match.' });
  }
  if (value.role === ROLES.DOCTOR) {
    if (!value.medicalRegistrationNumber) {
      context.addIssue({ code: 'custom', path: ['medicalRegistrationNumber'], message: 'Medical registration number is required.' });
    }
    if (!value.specialization) {
      context.addIssue({ code: 'custom', path: ['specialization'], message: 'Specialization is required.' });
    }
  } else {
    if (value.medicalRegistrationNumber !== undefined || value.specialization !== undefined) {
      context.addIssue({ code: 'custom', path: ['role'], message: 'Patient signups cannot include doctor registration details.' });
    }
  }
});

export const verifySignupOtpBody = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(320).transform((value) => value.toLowerCase()),
  otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
}).strict();

export const resendSignupOtpBody = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(320).transform((value) => value.toLowerCase()),
}).strict();

export const loginBody = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(320).transform((value) => value.toLowerCase()),
  password: z.string().min(1, 'Password is required.').refine(
    (value) => !exceedsBcryptByteLimit(value),
    'Invalid email or password.',
  ),
}).strict();
