import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { postgres } from '../../src/database/postgres.js';
import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env.config.js';
import { registerDatabaseHooks } from '../setup/database.js';
import { signupEmailCapture } from '../setup/env.js';
import { registerAndVerify } from '../helpers/signup.js';

registerDatabaseHooks();
const origin = 'http://localhost:5173';
const credentials = { name: 'Test Patient', email: 'patient@example.test', password: 'TestPass!2026', confirmPassword: 'TestPass!2026' };

describe('authentication API', () => {
  beforeEach(async () => {
    // The database setup hook resets only the guarded sweety_test_db database.
  });

  it('registers patient accounts, hashes passwords, and sets an HTTP-only session cookie', async () => {
    const signup = await request(app).post('/api/auth/register').set('Origin', origin).send(credentials);
    expect(signup.status).toBe(202);
    expect(signup.headers['set-cookie']).toBeUndefined();
    expect((await postgres.query('SELECT id FROM users WHERE email = $1', [credentials.email])).rowCount).toBe(0);
    const code = signupEmailCapture.find((message) => message.to === credentials.email).otp;
    const incorrectCode = code === '000000' ? '000001' : '000000';
    await request(app).post('/api/auth/register/verify').set('Origin', origin).send({ email: credentials.email, otp: incorrectCode }).expect(400);
    expect((await postgres.query('SELECT id FROM users WHERE email = $1', [credentials.email])).rowCount).toBe(0);
    const response = await request(app).post('/api/auth/register/verify').set('Origin', origin).send({ email: credentials.email, otp: code });
    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({ name: 'Test Patient', email: credentials.email, role: 'PATIENT' });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
    expect(response.headers['set-cookie'][0]).toMatch(/SameSite=Lax/i);
    const stored = await postgres.query('SELECT password_hash FROM users WHERE email = $1', [credentials.email]);
    expect(stored.rows[0].password_hash).not.toBe(credentials.password);
    expect(stored.rows[0].password_hash).toMatch(/^\$2[aby]\$/);
  });

  it('rejects duplicate email addresses and public role injection', async () => {
    const registration = await registerAndVerify(request(app), credentials);
    expect(registration.verification.status).toBe(201);
    const duplicate = await request(app).post('/api/auth/register').set('Origin', origin).send(credentials);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe('EMAIL_ALREADY_EXISTS');
    const injected = await request(app).post('/api/auth/register').set('Origin', origin).send({ ...credentials, role: 'DOCTOR' });
    expect(injected.status).toBe(400);
    const invalidEmail = await request(app).post('/api/auth/register').set('Origin', origin).send({ ...credentials, email: 'not-an-email' });
    expect(invalidEmail.status).toBe(400);
    const invalidPassword = await request(app).post('/api/auth/register').set('Origin', origin).send({ ...credentials, password: 'short' });
    expect(invalidPassword.status).toBe(400);
    const mismatchedPassword = await request(app).post('/api/auth/register').set('Origin', origin).send({ ...credentials, confirmPassword: 'DifferentPass!2026' });
    expect(mismatchedPassword.status).toBe(400);
    const unsupportedRole = await request(app).post('/api/auth/register').set('Origin', origin).send({ ...credentials, role: 'ADMIN' });
    expect(unsupportedRole.status).toBe(400);
  });

  it('registers a self-reported doctor profile and creates no patient assignments', async () => {
    const doctorCredentials = {
      role: 'DOCTOR',
      name: 'Dr. Nisha Rao',
      email: 'nisha.doctor@example.test',
      medicalRegistrationNumber: 'MRN-TEST-001',
      specialization: 'Endocrinology',
      password: 'DoctorPass!2026',
      confirmPassword: 'DoctorPass!2026',
    };
    const doctorAgent = request.agent(app);
    const signup = await registerAndVerify(doctorAgent, doctorCredentials);
    expect(signup.verification.status).toBe(201);
    expect(signup.verification.body.data.user.role).toBe('DOCTOR');
    const profile = await postgres.query(
      'SELECT medical_registration_number, specialization, self_reported FROM doctor_profiles WHERE user_id = $1',
      [signup.verification.body.data.user.id],
    );
    expect(profile.rows[0]).toMatchObject({
      medical_registration_number: doctorCredentials.medicalRegistrationNumber,
      specialization: doctorCredentials.specialization,
      self_reported: true,
    });
    const assignments = await postgres.query(
      'SELECT id FROM doctor_patient_assignments WHERE doctor_id = $1',
      [signup.verification.body.data.user.id],
    );
    expect(assignments.rowCount).toBe(0);
    expect((await doctorAgent.get('/api/doctor/patients')).body.data.patients).toEqual([]);
  });

  it('requires doctor details and rejects doctor fields on a patient signup', async () => {
    const patientWithDoctorDetails = {
      ...credentials,
      medicalRegistrationNumber: 'MRN-TEST-002',
      specialization: 'Family Medicine',
    };
    expect((await request(app).post('/api/auth/register').set('Origin', origin).send(patientWithDoctorDetails)).status).toBe(400);
    const doctorWithoutDetails = {
      ...credentials,
      email: 'missing.doctor.details@example.test',
      role: 'DOCTOR',
    };
    expect((await request(app).post('/api/auth/register').set('Origin', origin).send(doctorWithoutDetails)).status).toBe(400);
  });

  it('rejects a reused medical registration number without leaving a pending signup', async () => {
    const base = {
      role: 'DOCTOR',
      name: 'First Doctor',
      medicalRegistrationNumber: 'MRN-DUPLICATE-001',
      specialization: 'Cardiology',
      password: 'DoctorPass!2026',
      confirmPassword: 'DoctorPass!2026',
    };
    const first = await registerAndVerify(request.agent(app), { ...base, email: 'first.doctor@example.test' });
    expect(first.verification.status).toBe(201);
    const second = await registerAndVerify(request.agent(app), { ...base, name: 'Second Doctor', email: 'second.doctor@example.test' });
    expect(second.verification.status).toBe(409);
    expect(second.verification.body.code).toBe('DOCTOR_REGISTRATION_NUMBER_EXISTS');
    expect((await postgres.query('SELECT email FROM pending_signups WHERE email = $1', ['second.doctor@example.test'])).rowCount).toBe(0);
  });

  it('logs in, restores the authenticated user, rejects bad credentials, and clears the cookie on logout', async () => {
    const agent = request.agent(app);
    const registration = await registerAndVerify(agent, credentials);
    expect(registration.verification.status).toBe(201);
    const login = await agent.post('/api/auth/login').set('Origin', origin).send({ email: credentials.email, password: credentials.password });
    expect(login.status).toBe(200);
    expect((await agent.get('/api/auth/me')).body.data.user.email).toBe(credentials.email);
    expect((await request(app).post('/api/auth/login').set('Origin', origin).send({ email: credentials.email, password: 'WrongPass!2026' })).status).toBe(401);
    const logout = await agent.post('/api/auth/logout').set('Origin', origin);
    expect(logout.status).toBe(200);
    expect(logout.headers['set-cookie'][0]).toMatch(/sweety_session=;/);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('rejects unauthenticated access and cross-origin mutations', async () => {
    expect((await request(app).get('/api/users/profile')).status).toBe(401);
    const response = await request(app).post('/api/auth/register').set('Origin', 'https://untrusted.example').send(credentials);
    expect(response.status).toBe(403);
  });

  it('allows same-origin browser mutations when the browser omits Origin', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .set('Host', new URL(env.CLIENT_ORIGIN).host)
      .set('X-Sweety-Request', '1')
      .send({ ...credentials, email: 'same-origin@example.test' });
    expect(response.status).toBe(202);
  });

  it('rejects malformed and expired signed session cookies', async () => {
    expect((await request(app).get('/api/auth/me').set('Cookie', 'sweety_session=not-a-jwt')).status).toBe(401);
    const expiredToken = jwt.sign({ sub: '107daf5d-0cc1-4a40-b03f-55cde8c5b6f5' }, env.JWT_SECRET, {
      expiresIn: -1,
      issuer: 'sweety-api',
      audience: 'sweety-client',
    });
    expect((await request(app).get('/api/auth/me').set('Cookie', `sweety_session=${expiredToken}`)).status).toBe(401);
  });
});
