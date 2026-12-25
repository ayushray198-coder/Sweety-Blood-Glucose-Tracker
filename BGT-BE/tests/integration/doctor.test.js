import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { postgres } from '../../src/database/postgres.js';
import { createUser } from '../../src/modules/users/users-repository.js';
import { hashPassword } from '../../src/utils/password.utils.js';
import { registerDatabaseHooks } from '../setup/database.js';

registerDatabaseHooks();
const origin = 'http://localhost:5173';
let patientAgent;
let doctorAgent;
let patientId;
let unassignedPatientId;

describe('doctor assignment access', () => {
  beforeEach(async () => {
    patientAgent = request.agent(app);
    const patient = await patientAgent.post('/api/auth/register').set('Origin', origin).send({ name: 'Assigned Patient', email: 'assigned@example.test', password: 'AssignedPass!2026' }).expect(201);
    patientId = patient.body.data.user.id;
    const unassigned = await request.agent(app).post('/api/auth/register').set('Origin', origin).send({ name: 'Private Patient', email: 'private@example.test', password: 'PrivatePass!2026' }).expect(201);
    unassignedPatientId = unassigned.body.data.user.id;
    const doctor = await createUser({ name: 'Seeded Doctor', email: 'doctor@example.test', passwordHash: await hashPassword('DoctorPass!2026'), role: 'DOCTOR' });
    await postgres.query('INSERT INTO doctor_patient_assignments (doctor_id, patient_id) VALUES ($1, $2)', [doctor.id, patientId]);
    doctorAgent = request.agent(app);
    await doctorAgent.post('/api/auth/login').set('Origin', origin).send({ email: doctor.email, password: 'DoctorPass!2026' }).expect(200);
  });

  it('lists assigned patients and grants only assigned report access', async () => {
    const patients = (await doctorAgent.get('/api/doctor/patients')).body.data.patients;
    expect(patients.map((patient) => patient.id)).toEqual([patientId]);
    const report = await doctorAgent.get(`/api/doctor/patients/${patientId}/reports/daily?date=2026-10-15`);
    expect(report.status).toBe(200);
    expect(report.body.data.report.count).toBe(0);
    const denied = await doctorAgent.get(`/api/doctor/patients/${unassignedPatientId}/reports/daily?date=2026-10-15`);
    expect(denied.status).toBe(404);
  });

  it('keeps doctor report access read-only and denies patient doctor routes', async () => {
    expect((await doctorAgent.post('/api/readings').set('Origin', origin).send({ readingDate: '2026-10-15', timeSlot: 'MORNING_FASTING', glucoseValue: 100 })).status).toBe(403);
    expect((await patientAgent.get('/api/doctor/patients')).status).toBe(403);
  });
});
