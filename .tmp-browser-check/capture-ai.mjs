import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const appUrl = 'http://localhost:5173';
const screenshotDir = path.resolve('docs/screenshots');
const browserPath = String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`;
await mkdir(screenshotDir, { recursive: true });
const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-sandbox'] });
const errors = [];

async function hideDevTools(page) {
  await page.evaluate(() => document.querySelectorAll('devframes-dock-embedded').forEach((widget) => widget.remove()));
}

async function login(page, email, password, destination) {
  await page.goto(`${appUrl}/login`, { waitUntil: 'networkidle' });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL(`**${destination}`, { timeout: 10000 });
}

async function captureChat({ role, viewport, filename }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/api/**', (route) => route.continue({
    headers: { ...route.request().headers(), origin: 'http://localhost:5173' },
  }));
  const destination = role === 'doctor' ? '/doctor' : '/dashboard';
  const email = role === 'doctor' ? 'doctor@sweety.local' : 'patient@sweety.local';
  const password = role === 'doctor' ? 'DoctorDemo!2026' : 'SweetyDemo!2026';
  await login(page, email, password, destination);
  await page.goto(`${appUrl}${role === 'doctor' ? '/doctor/assistant' : '/assistant'}`, { waitUntil: 'networkidle' });
  await hideDevTools(page);
  await page.getByRole('heading', { name: 'How can I help today?' }).waitFor({ state: 'visible', timeout: 10000 });

  if (role === 'doctor') {
    await page.locator('#assistant-patient').selectOption({ index: 1 });
  }
  const prompt = role === 'doctor' ? 'Summarize this patient’s readings' : 'Summarize my readings today';
  await page.getByRole('region', { name: 'Sweety AI chat' }).getByRole('button', { name: prompt }).click();
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.getByText(/saved reading/i).last().waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForTimeout(700);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (overflow) throw new Error(`${filename} has horizontal overflow at ${viewport.width}px.`);
  await page.screenshot({ path: path.join(screenshotDir, filename), fullPage: true });
  await context.close();
}

async function captureQuickPanel() {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  await login(page, 'patient@sweety.local', 'SweetyDemo!2026', '/dashboard');
  await hideDevTools(page);
  await page.getByRole('button', { name: 'Open Sweety AI assistant' }).click();
  await page.getByRole('dialog', { name: 'Sweety AI quick chat' }).waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Summarize my readings today' }).click();
  await page.getByRole('button', { name: 'Send quick message' }).click();
  await page.getByText(/saved reading/i).last().waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(screenshotDir, 'ai-assistant-quick-panel-desktop.png'), fullPage: true });
  await context.close();
}

try {
  await captureChat({ role: 'patient', viewport: { width: 1440, height: 1000 }, filename: 'ai-assistant-patient-desktop.png' });
  await captureChat({ role: 'patient', viewport: { width: 390, height: 844 }, filename: 'ai-assistant-patient-mobile.png' });
  await captureChat({ role: 'doctor', viewport: { width: 1440, height: 1000 }, filename: 'ai-assistant-doctor-desktop.png' });
  await captureQuickPanel();
  console.log(JSON.stringify({ screenshots: ['ai-assistant-patient-desktop.png', 'ai-assistant-patient-mobile.png', 'ai-assistant-doctor-desktop.png', 'ai-assistant-quick-panel-desktop.png'], errors }));
  if (errors.length) throw new Error(`Browser page errors: ${errors.join('; ')}`);
} finally {
  await browser.close();
}
