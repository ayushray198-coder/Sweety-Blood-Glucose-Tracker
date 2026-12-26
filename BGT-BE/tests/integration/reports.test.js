import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { redis } from '../../src/database/redis.js';
import { getReadingsVersion } from '../../src/modules/readings/readings-repository.js';
import { reportCacheKey } from '../../src/modules/reports/reports-cache.js';
import { env } from '../../src/config/env.config.js';
import { registerDatabaseHooks } from '../setup/database.js';
import { registerAndVerify } from '../helpers/signup.js';

registerDatabaseHooks();
const origin = 'http://localhost:5173';
let agent;

describe('reports API and cache', () => {
  beforeEach(async () => {
    agent = request.agent(app);
    const signup = await registerAndVerify(agent, { name: 'Report Patient', email: 'reports@example.test', password: 'ReportPass!2026' }, origin);
    expect(signup.verification.status).toBe(201);
  });

  function add(readingDate, timeSlot, glucoseValue) {
    return agent.post('/api/readings').set('Origin', origin).send({ readingDate, timeSlot, glucoseValue });
  }

  it('returns exact daily aggregates, one-decimal average, and slot ordering', async () => {
    await add('2026-10-15', 'AFTER_LUNCH', 150).expect(201);
    await add('2026-10-15', 'MORNING_FASTING', 100).expect(201);
    await add('2026-10-15', 'AFTER_BREAKFAST', 120).expect(201);
    const result = (await agent.get('/api/reports/daily?date=2026-10-15')).body.data.report;
    expect(result).toMatchObject({
      range: { from: '2026-10-15', to: '2026-10-15' },
      highest: 150,
      lowest: 100,
      average: 123.3,
      count: 3,
    });
    expect(result.readings.map((reading) => reading.timeSlot)).toEqual(['MORNING_FASTING', 'AFTER_BREAKFAST', 'AFTER_LUNCH']);
  });

  it('returns month-to-date and previous complete month ranges with actual readings', async () => {
    await add('2026-10-01', 'MORNING_FASTING', 95).expect(201);
    await add('2026-10-15', 'AFTER_DINNER', 145).expect(201);
    await add('2026-09-01', 'MORNING_FASTING', 101).expect(201);
    await add('2026-09-30', 'AFTER_DINNER', 159).expect(201);
    const mtd = (await agent.get('/api/reports/mtd?date=2026-10-15')).body.data.report;
    expect(mtd.range).toEqual({ from: '2026-10-01', to: '2026-10-15' });
    expect(mtd.readings.map((item) => item.glucoseValue)).toEqual([95, 145]);
    const monthly = (await agent.get('/api/reports/monthly?date=2026-10-15')).body.data.report;
    expect(monthly.range).toEqual({ from: '2026-09-01', to: '2026-09-30' });
    expect(monthly).toMatchObject({ highest: 159, lowest: 101, average: 130, count: 2 });
  });

  it('returns null aggregates and no readings for an empty period', async () => {
    const report = (await agent.get('/api/reports/daily?date=2026-10-15')).body.data.report;
    expect(report).toMatchObject({ highest: null, lowest: null, average: null, count: 0, readings: [] });
  });

  it('uses versioned patient-specific cache keys and removes obsolete keys after mutations', async () => {
    const user = (await agent.get('/api/auth/me')).body.data.user;
    const empty = (await agent.get('/api/reports/daily?date=2026-10-15')).body.data.report;
    expect(empty.count).toBe(0);
    const oldVersion = await getReadingsVersion(user.id);
    const oldKey = reportCacheKey(user.id, oldVersion, 'daily', '2026-10-15');
    expect(await redis.get(oldKey)).not.toBeNull();
    expect(env.REPORT_CACHE_TTL).toBeGreaterThan(0);
    expect(await redis.ttl(oldKey)).toBeGreaterThan(0);

    await add('2026-10-15', 'MORNING_FASTING', 114).expect(201);
    const updated = (await agent.get('/api/reports/daily?date=2026-10-15')).body.data.report;
    const newVersion = await getReadingsVersion(user.id);
    expect(newVersion).not.toBe(oldVersion);
    expect(updated.count).toBe(1);
    expect(await redis.get(oldKey)).toBeNull();
    expect(await redis.get(reportCacheKey(user.id, newVersion, 'daily', '2026-10-15'))).not.toBeNull();
  });

  it('falls back to PostgreSQL when Redis report reads fail', async () => {
    await add('2026-10-15', 'AFTER_BREAKFAST', 128).expect(201);
    const getSpy = vi.spyOn(redis, 'get').mockRejectedValueOnce(new Error('test redis failure'));
    const result = (await agent.get('/api/reports/daily?date=2026-10-15')).body.data.report;
    expect(result.count).toBe(1);
    expect(result.readings[0].glucoseValue).toBe(128);
    getSpy.mockRestore();
  });

  it('keeps report data isolated across patients', async () => {
    await add('2026-10-15', 'AFTER_DINNER', 154).expect(201);
    const other = request.agent(app);
    const signup = await registerAndVerify(other, { name: 'Separate Patient', email: 'separate@example.test', password: 'SeparatePass!2026' }, origin);
    expect(signup.verification.status).toBe(201);
    const privateReport = (await agent.get('/api/reports/daily?date=2026-10-15')).body.data.report;
    const otherReport = (await other.get('/api/reports/daily?date=2026-10-15')).body.data.report;
    expect(privateReport.count).toBe(1);
    expect(otherReport.count).toBe(0);
  });
});
