import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { postgres } from '../../src/database/postgres.js';
import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env.config.js';
import { registerDatabaseHooks } from '../setup/database.js';

registerDatabaseHooks();
const origin = 'http://localhost:5173';
const credentials = { name: 'Test Patient', email: 'patient@example.test', password: 'TestPass!2026' };

describe('authentication API', () => {
  beforeEach(async () => {
    // The database setup hook resets only the guarded sweety_test_db database.
  });

  it('registers patient accounts, hashes passwords, and sets an HTTP-only session cookie', async () => {
    const response = await request(app).post('/api/auth/register').set('Origin', origin).send(credentials);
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
    await request(app).post('/api/auth/register').set('Origin', origin).send(credentials).expect(201);
    const duplicate = await request(app).post('/api/auth/register').set('Origin', origin).send(credentials);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe('EMAIL_ALREADY_EXISTS');
    const injected = await request(app).post('/api/auth/register').set('Origin', origin).send({ ...credentials, role: 'DOCTOR' });
    expect(injected.status).toBe(400);
    const invalidEmail = await request(app).post('/api/auth/register').set('Origin', origin).send({ ...credentials, email: 'not-an-email' });
    expect(invalidEmail.status).toBe(400);
    const invalidPassword = await request(app).post('/api/auth/register').set('Origin', origin).send({ ...credentials, password: 'short' });
    expect(invalidPassword.status).toBe(400);
  });

  it('logs in, restores the authenticated user, rejects bad credentials, and clears the cookie on logout', async () => {
    await request(app).post('/api/auth/register').set('Origin', origin).send(credentials).expect(201);
    const agent = request.agent(app);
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
