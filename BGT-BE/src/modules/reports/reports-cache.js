import { env } from '../../config/env.config.js';
import { redis } from '../../database/redis.js';

function reportPattern(patientId) {
  return `sweety:reports:${patientId}:*`;
}

export function reportCacheKey(patientId, version, reportType, selectedDate) {
  return `sweety:reports:${patientId}:${version}:${reportType}:${selectedDate}`;
}

export async function getCachedReport(key) {
  if (!env.REDIS_ENABLED) return null;
  try {
    const value = await redis.get(key);
    if (!value) return null;
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && Array.isArray(parsed.readings) ? parsed : null;
  } catch {
    return null;
  }
}

export async function cacheReport(key, report) {
  if (!env.REDIS_ENABLED) return;
  try {
    await redis.set(key, JSON.stringify(report), 'EX', env.REPORT_CACHE_TTL);
  } catch {
    // Cache failures must not make report requests unavailable.
  }
}

export async function invalidatePatientReportCache(patientId) {
  if (!env.REDIS_ENABLED) return;
  try {
    let cursor = '0';
    let visited = 0;
    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', reportPattern(patientId), 'COUNT', 50);
      cursor = nextCursor;
      if (keys.length) {
        await redis.unlink(...keys.slice(0, 200 - visited));
        visited += Math.min(keys.length, 200 - visited);
      }
    } while (cursor !== '0' && visited < 200);
  } catch {
    // Versioned cache keys make cleanup optional; obsolete keys expire by TTL.
  }
}
