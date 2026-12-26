import { z } from 'zod';

export const patientIdParams = z.object({ patientId: z.string().uuid('Patient id must be a UUID.') }).strict();

export const doctorIdParams = z.object({ doctorId: z.string().uuid('Doctor id must be a UUID.') }).strict();

export const invitationCodeBody = z.object({
  code: z.string().trim().min(20, 'Enter a valid patient invitation code.').max(32).regex(/^[A-Za-z0-9_-]+$/, 'Enter a valid patient invitation code.'),
}).strict();
