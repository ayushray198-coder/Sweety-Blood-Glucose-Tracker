import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const baseUrl = 'http://localhost:5000';
const screenshotDir = path.resolve('docs/screenshots');
const browserPath = String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
await mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-sandbox'] });
const errors = [];

async function pageAt(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  return { context, page };
}

async function snap(page, filename, fullPage = true) {
  await page.screenshot({ path: path.join(screenshotDir, filename), fullPage });
}

async function login(page, email, password, destination) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL(`**${destination}`, { timeout: 10000 });
  await page.waitForLoadState('networkidle');
}

try {
  const { page: publicPage } = await pageAt({ width: 1440, height: 1000 });
  await publicPage.goto(baseUrl, { waitUntil: 'networkidle' });
  await snap(publicPage, 'landing-desktop.png');
  await publicPage.goto(`${baseUrl}/login`, { waitUntil: 'networkidle' });
  await snap(publicPage, 'login-desktop.png');
  await publicPage.goto(`${baseUrl}/register`, { waitUntil: 'networkidle' });
  await snap(publicPage, 'register-desktop.png');

  await publicPage.route('**/api/auth/register', async (route) => {
    const headers = {
      'access-control-allow-origin': 'http://localhost:5000',
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'access-control-allow-headers': 'content-type',
    };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }
    await route.fulfill({
      status: 202,
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify({ success: true, message: 'Enter the code sent to your email.', data: { email: 'ayushray@sweety.local', expiresInMinutes: 10, resendAvailableInSeconds: 60 } }),
    });
  });
  await publicPage.getByLabel('Name').fill('Ayushray');
  await publicPage.getByLabel('Email').fill('ayushray@sweety.local');
  await publicPage.getByLabel('Password', { exact: true }).fill('AyushrayDemo!2026');
  await publicPage.getByLabel('Confirm password').fill('AyushrayDemo!2026');
  await publicPage.getByRole('button', { name: 'Send verification code' }).click();
  await publicPage.getByLabel('6-digit verification code').waitFor({ state: 'visible', timeout: 10000 });
  await snap(publicPage, 'signup-otp-desktop.png');
  const otpOverflow = await publicPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (otpOverflow) throw new Error('OTP desktop page overflows horizontally.');
  await publicPage.context().close();

  const { page: mobilePage, context: mobileContext } = await pageAt({ width: 390, height: 844 });
  await mobilePage.goto(baseUrl, { waitUntil: 'networkidle' });
  await snap(mobilePage, 'landing-mobile.png');
  await mobilePage.goto(`${baseUrl}/register`, { waitUntil: 'networkidle' });
  await mobilePage.route('**/api/auth/register', async (route) => {
    const headers = {
      'access-control-allow-origin': 'http://localhost:5000',
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      'access-control-allow-headers': 'content-type',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    return route.fulfill({ status: 202, headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify({ success: true, message: 'Code sent.', data: { email: 'ayushray@sweety.local', expiresInMinutes: 10, resendAvailableInSeconds: 60 } }) });
  });
  await mobilePage.getByLabel('Name').fill('Ayushray');
  await mobilePage.getByLabel('Email').fill('ayushray@sweety.local');
  await mobilePage.getByLabel('Password', { exact: true }).fill('AyushrayDemo!2026');
  await mobilePage.getByLabel('Confirm password').fill('AyushrayDemo!2026');
  await mobilePage.getByRole('button', { name: 'Send verification code' }).click();
  await mobilePage.getByLabel('6-digit verification code').waitFor({ state: 'visible', timeout: 10000 });
  await snap(mobilePage, 'signup-otp-mobile.png');
  const mobileOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (mobileOverflow) throw new Error('OTP mobile page overflows horizontally.');
  await mobileContext.close();

  const { page: patientPage, context: patientContext } = await pageAt({ width: 1440, height: 1000 });
  await login(patientPage, 'patient@sweety.local', 'SweetyDemo!2026', '/dashboard');
  await patientPage.getByRole('heading', { name: /Good to see you, Ayushray/ }).waitFor({ state: 'visible', timeout: 10000 });
  await snap(patientPage, 'patient-dashboard-desktop.png');
  await patientPage.goto(`${baseUrl}/readings`, { waitUntil: 'networkidle' });
  await snap(patientPage, 'readings-desktop.png');
  await patientPage.goto(`${baseUrl}/reports`, { waitUntil: 'networkidle' });
  await snap(patientPage, 'reports-desktop.png');
  await patientContext.close();

  const { page: doctorPage, context: doctorContext } = await pageAt({ width: 1440, height: 1000 });
  await login(doctorPage, 'doctor@sweety.local', 'DoctorDemo!2026', '/doctor');
  await doctorPage.locator('p').filter({ hasText: 'Ayushray' }).first().waitFor({ state: 'visible', timeout: 10000 });
  await snap(doctorPage, 'doctor-dashboard-desktop.png');
  await doctorContext.close();

  console.log(JSON.stringify({ screenshots: ['landing-desktop.png', 'landing-mobile.png', 'login-desktop.png', 'register-desktop.png', 'signup-otp-desktop.png', 'signup-otp-mobile.png', 'patient-dashboard-desktop.png', 'readings-desktop.png', 'reports-desktop.png', 'doctor-dashboard-desktop.png'], errors }));
  if (errors.length) throw new Error(`Browser page errors: ${errors.join('; ')}`);
} finally {
  await browser.close();
}




