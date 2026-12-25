import { z } from 'zod';
import { isValidCalendarDate } from '../../utils/date.utils.js';

export const reportQuery = z.object({
  date: z.string().refine(isValidCalendarDate, 'date must be a valid YYYY-MM-DD calendar date.'),
}).strict();
