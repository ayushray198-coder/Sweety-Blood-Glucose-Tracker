import { env } from '../config/env.config.js';

export function isValidCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function getLocalDate(now = new Date(), timeZone = env.APP_TIMEZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function isFutureDate(value, now = new Date(), timeZone = env.APP_TIMEZONE) {
  return value > getLocalDate(now, timeZone);
}

export function getReportRange(type, selectedDate) {
  if (type === 'daily') return { from: selectedDate, to: selectedDate };
  if (type === 'mtd') return { from: `${selectedDate.slice(0, 7)}-01`, to: selectedDate };
  if (type === 'monthly') {
    const [year, month] = selectedDate.split('-').map(Number);
    const firstOfSelectedMonth = new Date(Date.UTC(year, month - 1, 1));
    const lastOfPreviousMonth = new Date(firstOfSelectedMonth.getTime() - 86_400_000);
    const previousYear = lastOfPreviousMonth.getUTCFullYear();
    const previousMonth = String(lastOfPreviousMonth.getUTCMonth() + 1).padStart(2, '0');
    return {
      from: `${previousYear}-${previousMonth}-01`,
      to: `${previousYear}-${previousMonth}-${String(lastOfPreviousMonth.getUTCDate()).padStart(2, '0')}`,
    };
  }
  throw new TypeError(`Unsupported report type: ${type}`);
}
