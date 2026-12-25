import { z } from 'zod';

export const patientIdParams = z.object({ patientId: z.string().uuid('Patient id must be a UUID.') }).strict();
