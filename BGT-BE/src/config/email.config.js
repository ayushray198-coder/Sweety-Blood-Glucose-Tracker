import nodemailer from 'nodemailer';
import { env } from './env.config.js';

let transporter;

export function isEmailConfigured() {
  return Boolean(env.EMAIL_USER && env.EMAIL_PASS);
}

export function getEmailTransporter() {
  if (!isEmailConfigured()) {
    throw new Error('Email delivery is not configured. Set EMAIL_USER and EMAIL_PASS.');
  }

  if (!transporter) {
    const password = env.SMTP_HOST.toLowerCase() === 'smtp.gmail.com'
      ? env.EMAIL_PASS.replace(/\s/g, '')
      : env.EMAIL_PASS;

    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      requireTLS: env.SMTP_REQUIRE_TLS,
      auth: { user: env.EMAIL_USER, pass: password },
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
      tls: { minVersion: 'TLSv1.2' },
    });
  }

  return transporter;
}

export async function verifyEmailTransport() {
  await getEmailTransporter().verify();
}

export function closeEmailTransport() {
  transporter?.close();
  transporter = undefined;
}
