import { z } from 'zod';
import { TIME_SLOT_VALUES } from '../../constants/time-slots.constants.js';
import { isValidCalendarDate } from '../../utils/date.utils.js';

function validateReadingFields(value, context, { partial = false } = {}) {
  if (!partial || value.readingDate !== undefined) {
    if (typeof value.readingDate !== 'string' || !isValidCalendarDate(value.readingDate)) {
      context.addIssue({ code: 'custom', path: ['readingDate'], message: 'Date must be a valid YYYY-MM-DD calendar date.' });
    }
  }
  if (!partial || value.timeSlot !== undefined) {
    if (!TIME_SLOT_VALUES.includes(value.timeSlot)) {
      context.addIssue({ code: 'custom', path: ['timeSlot'], message: 'Select a valid time slot.' });
    }
  }
  if (!partial || value.glucoseValue !== undefined) {
    if (value.glucoseValue === undefined || value.glucoseValue === null || value.glucoseValue === '') {
      context.addIssue({ code: 'custom', path: ['glucoseValue'], message: 'Please enter a glucose value.' });
    } else if (typeof value.glucoseValue !== 'number' || !Number.isInteger(value.glucoseValue)
      || value.glucoseValue < 40 || value.glucoseValue > 600) {
      context.addIssue({ code: 'custom', path: ['glucoseValue'], message: 'Value must be between 40 and 600 mg/dl.' });
    }
  }
}

export const createReadingBody = z.object({
  readingDate: z.unknown().optional(),
  timeSlot: z.unknown().optional(),
  glucoseValue: z.unknown().optional(),
}).strict().superRefine((value, context) => validateReadingFields(value, context));

export const updateReadingBody = z.object({
  readingDate: z.unknown().optional(),
  timeSlot: z.unknown().optional(),
  glucoseValue: z.unknown().optional(),
}).strict().superRefine((value, context) => {
  if (Object.keys(value).length === 0) {
    context.addIssue({ code: 'custom', message: 'Provide at least one reading field to update.' });
  }
  validateReadingFields(value, context, { partial: true });
});

export const readingIdParams = z.object({ id: z.string().uuid('Reading id must be a UUID.') }).strict();

const positiveInteger = (fallback, max = Number.MAX_SAFE_INTEGER) => z.preprocess((value) => {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return Number.NaN;
  return Number(value);
}, z.number().int().min(1).max(max));

export const listReadingsQuery = z.object({
  page: positiveInteger(1),
  limit: positiveInteger(20, 100),
  from: z.string().refine(isValidCalendarDate, 'from must be a valid YYYY-MM-DD date.').optional(),
  to: z.string().refine(isValidCalendarDate, 'to must be a valid YYYY-MM-DD date.').optional(),
  timeSlot: z.enum(TIME_SLOT_VALUES).optional(),
}).strict().superRefine((query, context) => {
  if (query.from && query.to && query.from > query.to) {
    context.addIssue({ code: 'custom', path: ['from'], message: 'from must be on or before to.' });
  }
});
