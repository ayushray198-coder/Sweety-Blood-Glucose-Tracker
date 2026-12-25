import { describe, expect, it } from 'vitest';
import { getLocalDate, getReportRange, isFutureDate, isValidCalendarDate } from '../../src/utils/date.utils.js';

describe('date utilities', () => {
  it('rejects impossible and non-ISO calendar dates', () => {
    expect(isValidCalendarDate('2026-02-30')).toBe(false);
    expect(isValidCalendarDate('2026-2-03')).toBe(false);
    expect(isValidCalendarDate('2024-02-29')).toBe(true);
  });

  it('uses Asia/Kolkata calendar dates without UTC string conversion', () => {
    expect(getLocalDate(new Date('2026-10-14T19:00:00.000Z'), 'Asia/Kolkata')).toBe('2026-10-15');
    expect(isFutureDate('2026-10-15', new Date('2026-10-14T19:00:00.000Z'), 'Asia/Kolkata')).toBe(false);
    expect(isFutureDate('2026-10-16', new Date('2026-10-14T19:00:00.000Z'), 'Asia/Kolkata')).toBe(true);
  });

  it('computes exact daily and month-to-date boundaries', () => {
    expect(getReportRange('daily', '2026-10-15')).toEqual({ from: '2026-10-15', to: '2026-10-15' });
    expect(getReportRange('mtd', '2026-10-15')).toEqual({ from: '2026-10-01', to: '2026-10-15' });
  });

  it('uses the previous full month including leap and year boundaries', () => {
    expect(getReportRange('monthly', '2024-03-10')).toEqual({ from: '2024-02-01', to: '2024-02-29' });
    expect(getReportRange('monthly', '2026-10-15')).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(getReportRange('monthly', '2025-01-15')).toEqual({ from: '2024-12-01', to: '2024-12-31' });
  });
});
