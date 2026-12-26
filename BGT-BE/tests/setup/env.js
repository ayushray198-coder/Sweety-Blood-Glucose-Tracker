import { beforeEach, vi } from 'vitest';

const emailCapture = vi.hoisted(() => ({ signupMessages: [] }));

vi.mock('../../src/services/email.service.js', () => ({
  sendReadingReminderEmail: vi.fn(async () => ({})),
  sendSignupOtpEmail: vi.fn(async (message) => {
    emailCapture.signupMessages.push(message);
    return {};
  }),
}));

export const signupEmailCapture = emailCapture.signupMessages;

beforeEach(() => {
  emailCapture.signupMessages.length = 0;
});

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
  ?? 'postgresql://sweety:sweety_dev_password@127.0.0.1:5432/sweety_test_db';
process.env.REDIS_ENABLED = 'true';
process.env.AI_ENABLED = 'false';
