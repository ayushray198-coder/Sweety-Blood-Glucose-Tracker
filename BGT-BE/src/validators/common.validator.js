import { z } from 'zod';
import { isValidCalendarDate } from '../utils/date.utils.js';

export const uuidSchema = z.string().uuid('Expected a valid UUID.');
export const calendarDateSchema = z.string().refine(
  isValidCalendarDate,
  'Date must be a valid YYYY-MM-DD calendar date.',
);
