import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { postgres } from '../../src/database/postgres.js';
import { createUser } from '../../src/modules/users/users-repository.js';
import { hashPassword } from '../../src/utils/password.utils.js';
import { registerDatabaseHooks } from '../setup/database.js';
import { registerAndVerify } from '../helpers/signup.js';

registerDatabaseHooks();
const origin = 'http://localhost:5173';
let patientAgent;
let doctorAgent;
let unassignedDoctorAgent;
let unassignedDoctorId;
let patientId;
let unassignedPatientId;

describe('doctor assignment access', () => {
  beforeEach(async () => {
    patientAgent = request.agent(app);
    const patientSignup = await registerAndVerify(patientAgent, { name: 'Assigned Patient', email: 'assigned@example.test', password: 'AssignedPass!2026' }, origin);
    const patient = patientSignup.verification;
    patientId = patient.body.data.user.id;
    const unassignedSignup = await registerAndVerify(request.agent(app), { name: 'Private Patient', email: 'private@example.test', password: 'PrivatePass!2026' }, origin);
    const unassigned = unassignedSignup.verification;
    unassignedPatientId = unassigned.body.data.user.id;
    const doctor = await createUser({ name: 'Seeded Doctor', email: 'doctor@example.test', passwordHash: await hashPassword('DoctorPass!2026'), role: 'DOCTOR' });
    await postgres.query('INSERT INTO doctor_patient_assignments (doctor_id, patient_id) VALUES ($1, $2)', [doctor.id, patientId]);
    doctorAgent = request.agent(app);
    await doctorAgent.post('/api/auth/login').set('Origin', origin).send({ email: doctor.email, password: 'DoctorPass!2026' }).expect(200);
    const unassignedDoctor = await createUser({ name: 'New Doctor', email: 'new-doctor@example.test', passwordHash: await hashPassword('NewDoctorPass!2026'), role: 'DOCTOR' });
    unassignedDoctorId = unassignedDoctor.id;
    unassignedDoctorAgent = request.agent(app);
    await unassignedDoctorAgent.post('/api/auth/login').set('Origin', origin).send({ email: unassignedDoctor.email, password: 'NewDoctorPass!2026' }).expect(200);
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
    const reading = await patientAgent.post('/api/readings').set('Origin', origin).send({ readingDate: '2026-10-15', timeSlot: 'MORNING_FASTING', glucoseValue: 100 }).expect(201);
    expect((await doctorAgent.get('/api/readings')).status).toBe(403);
    expect((await doctorAgent.patch(`/api/readings/${reading.body.data.reading.id}`).set('Origin', origin).send({ glucoseValue: 130 })).status).toBe(403);
    expect((await doctorAgent.delete(`/api/readings/${reading.body.data.reading.id}`).set('Origin', origin)).status).toBe(403);
    expect((await patientAgent.get('/api/doctor/patients')).status).toBe(403);
  });

  it('links a doctor only when a patient redeems a single-use invitation code', async () => {
    expect((await unassignedDoctorAgent.get('/api/doctor/patients')).body.data.patients).toEqual([]);
    const created = await patientAgent.post('/api/patient/doctors/invitations').set('Origin', origin).expect(201);
    const code = created.body.data.invitation.code;
    expect(code).toMatch(/^[A-Z0-9_-]{20,32}$/);
    const stored = await postgres.query('SELECT code_hash FROM doctor_invitation_codes WHERE patient_id = $1', [patientId]);
    expect(stored.rowCount).toBe(1);
    expect(stored.rows[0].code_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored.rows[0].code_hash).not.toBe(code);

    const linked = await unassignedDoctorAgent.post('/api/doctor/patients/invitations/redeem').set('Origin', origin).send({ code }).expect(201);
    expect(linked.body.data.patient.id).toBe(patientId);
    expect((await unassignedDoctorAgent.get('/api/doctor/patients')).body.data.patients.map((patient) => patient.id)).toContain(patientId);
    expect((await patientAgent.get('/api/patient/doctors')).body.data.doctors.map((doctor) => doctor.id)).toContain(unassignedDoctorId);

    const replay = await unassignedDoctorAgent.post('/api/doctor/patients/invitations/redeem').set('Origin', origin).send({ code });
    expect(replay.status).toBe(409);
    expect(replay.body.code).toBe('INVITATION_USED');
  });

  it('denies expired invitation codes and permits a patient to revoke access', async () => {
    const invitation = await patientAgent.post('/api/patient/doctors/invitations').set('Origin', origin).expect(201);
    const code = invitation.body.data.invitation.code;
    await postgres.query('UPDATE doctor_invitation_codes SET created_at = NOW() - INTERVAL \'1 hour\', expires_at = NOW() - INTERVAL \'1 minute\' WHERE patient_id = $1', [patientId]);
    const expired = await unassignedDoctorAgent.post('/api/doctor/patients/invitations/redeem').set('Origin', origin).send({ code });
    expect(expired.status).toBe(410);
    expect(expired.body.code).toBe('INVITATION_EXPIRED');
    expect((await postgres.query('SELECT id FROM doctor_patient_assignments WHERE doctor_id = $1 AND patient_id = $2', [unassignedDoctorId, patientId])).rowCount).toBe(0);

    const secondInvitation = await patientAgent.post('/api/patient/doctors/invitations').set('Origin', origin).expect(201);
    await unassignedDoctorAgent.post('/api/doctor/patients/invitations/redeem').set('Origin', origin).send({ code: secondInvitation.body.data.invitation.code }).expect(201);
    await patientAgent.delete(`/api/patient/doctors/${unassignedDoctorId}`).set('Origin', origin).expect(200);
    expect((await patientAgent.get('/api/patient/doctors')).body.data.doctors.map((doctor) => doctor.id)).not.toContain(unassignedDoctorId);
    expect((await unassignedDoctorAgent.get(`/api/doctor/patients/${patientId}/reports/daily?date=2026-10-15`)).status).toBe(404);
  });

  it('does not let a doctor issue patient invitations', async () => {
    expect((await unassignedDoctorAgent.post('/api/patient/doctors/invitations').set('Origin', origin)).status).toBe(403);
  });
});
