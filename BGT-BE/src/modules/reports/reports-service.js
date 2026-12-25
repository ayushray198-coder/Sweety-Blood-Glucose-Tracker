import { postgres } from '../../database/postgres.js';
import { getReportRange } from '../../utils/date.utils.js';
import { getReadingsVersion } from '../readings/readings-repository.js';
import { cacheReport, getCachedReport, reportCacheKey } from './reports-cache.js';
import { getReportData } from './reports-repository.js';

const reportTypes = new Set(['daily', 'mtd', 'monthly']);

export async function getReport(userId, reportType, selectedDate) {
  if (!reportTypes.has(reportType)) throw new TypeError(`Unsupported report type: ${reportType}`);
  const version = await getReadingsVersion(userId);
  const key = reportCacheKey(userId, version, reportType, selectedDate);
  const cached = await getCachedReport(key);
  if (cached) return cached;

  const range = getReportRange(reportType, selectedDate);
  const client = await postgres.connect();
  let data;
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    data = await getReportData(userId, range, client);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const report = {
    reportType,
    selectedDate,
    range,
    ...data,
  };
  await cacheReport(key, report);
  return report;
}
