import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { registerDatabaseHooks } from '../setup/database.js';
import { registerAndVerify } from '../helpers/signup.js';

registerDatabaseHooks();
const origin = 'http://localhost:5173';
let agent;
const date = '2026-10-15';

describe('reading API', () => {
  beforeEach(async () => {
    agent = request.agent(app);
    const signup = await registerAndVerify(agent, { name: 'Reading Patient', email: 'readings@example.test', password: 'ReadingPass!2026' }, origin);
    expect(signup.verification.status).toBe(201);
  });

  function create(input) {
    return agent.post('/api/readings').set('Origin', origin).send({ readingDate: date, timeSlot: 'MORNING_FASTING', glucoseValue: 100, ...input });
  }

  it('creates, fetches, updates, and deletes an owned reading', async () => {
    const created = await create({}).expect(201);
    const id = created.body.data.reading.id;
    expect((await agent.get(`/api/readings/${id}`)).body.data.reading.glucoseValue).toBe(100);
    const updated = await agent.patch(`/api/readings/${id}`).set('Origin', origin).send({ glucoseValue: 123 }).expect(200);
    expect(updated.body.data.reading).toMatchObject({ glucoseValue: 123, timeSlot: 'MORNING_FASTING' });
    await agent.delete(`/api/readings/${id}`).set('Origin', origin).expect(200);
    await agent.get(`/api/readings/${id}`).expect(404);
  });

  it('returns the exact missing-value and integer-range validation messages', async () => {
    const missing = await agent.post('/api/readings').set('Origin', origin).send({ readingDate: date, timeSlot: 'MORNING_FASTING' });
    expect(missing.body.message).toBe('Please enter a glucose value.');
    for (const value of [39, 601, 40.5, '100', true]) {
      const response = await create({ timeSlot: 'AFTER_BREAKFAST', glucoseValue: value });
      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Value must be between 40 and 600 mg/dl.');
    }
    await create({ glucoseValue: 40 }).expect(201);
    await create({ timeSlot: 'AFTER_BREAKFAST', glucoseValue: 600 }).expect(201);
  });

  it('rejects invalid calendar dates, future dates, and unsupported slots', async () => {
    expect((await create({ readingDate: '2026-02-30' })).status).toBe(400);
    const future = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const futureResponse = await create({ readingDate: future });
    expect(futureResponse.body.message).toBe('Date cannot be in the future.');
    expect((await create({ timeSlot: 'MIDDLE_OF_NIGHT' })).status).toBe(400);
  });

  it('reports duplicate slots before the daily limit and enforces the four-slot maximum', async () => {
    await create({}).expect(201);
    const duplicate = await create({ glucoseValue: 120 });
    expect(duplicate.body).toMatchObject({ code: 'DUPLICATE_READING', message: 'You already have a Morning (fasting) reading for this date.' });
    for (const [timeSlot, glucoseValue] of [['AFTER_BREAKFAST', 110], ['AFTER_LUNCH', 120], ['AFTER_DINNER', 130]]) {
      await create({ timeSlot, glucoseValue }).expect(201);
    }
    const fifth = await create({ timeSlot: 'MORNING_FASTING', glucoseValue: 140 });
    expect(fifth.body).toMatchObject({ code: 'DAILY_LIMIT_REACHED', message: 'You can add only 4 readings per day.' });
  });

  it('validates merged updates and rejects conflicting slots without changing ownership', async () => {
    const first = (await create({ timeSlot: 'MORNING_FASTING' }).expect(201)).body.data.reading;
    const second = (await create({ timeSlot: 'AFTER_LUNCH' }).expect(201)).body.data.reading;
    const conflict = await agent.patch(`/api/readings/${first.id}`).set('Origin', origin).send({ timeSlot: 'AFTER_LUNCH' });
    expect(conflict.body.code).toBe('DUPLICATE_READING');
    const moved = await agent.patch(`/api/readings/${first.id}`).set('Origin', origin).send({ readingDate: '2026-10-14', glucoseValue: 150 }).expect(200);
    expect(moved.body.data.reading).toMatchObject({ readingDate: '2026-10-14', glucoseValue: 150 });
    await agent.delete(`/api/readings/${second.id}`).set('Origin', origin).expect(200);
  });

  it('does not reveal another patient’s reading and paginates with filters', async () => {
    const reading = (await create({}).expect(201)).body.data.reading;
    const other = request.agent(app);
    const signup = await registerAndVerify(other, { name: 'Other Patient', email: 'other@example.test', password: 'OtherPass!2026' }, origin);
    expect(signup.verification.status).toBe(201);
    expect((await other.get(`/api/readings/${reading.id}`)).status).toBe(404);
    const listing = await agent.get('/api/readings?page=1&limit=1&from=2026-10-01&to=2026-10-20').expect(200);
    expect(listing.body.data).toMatchObject({ pagination: { page: 1, limit: 1, total: 1, totalPages: 1, hasNextPage: false } });
  });

  it('serializes concurrent attempts at one time slot', async () => {
    const results = await Promise.all([
      create({ timeSlot: 'AFTER_DINNER', glucoseValue: 117 }),
      create({ timeSlot: 'AFTER_DINNER', glucoseValue: 118 }),
    ]);
    expect(results.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(results.find((response) => response.status === 409).body.code).toBe('DUPLICATE_READING');
  });
});
