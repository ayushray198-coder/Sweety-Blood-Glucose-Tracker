import { env } from '../config/env.config.js';
import { getEmailTransporter } from '../config/email.config.js';

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

export async function sendReadingReminderEmail({ to, patientName, reminderDate, messageId }) {
  const name = patientName?.trim() || 'there';
  const dashboardUrl = new URL('/', env.CLIENT_ORIGIN).toString();
  const text = [
    `Hello ${name},`,
    '',
    `You have recorded fewer than four blood glucose readings for ${reminderDate}.`,
    'If you still need to record a reading, you can sign in to Sweety and update your log.',
    `Open Sweety: ${dashboardUrl}`,
    '',
    'Follow the schedule provided by your healthcare professional.',
  ].join('\n');
  const htmlName = escapeHtml(name);
  const htmlDate = escapeHtml(reminderDate);

  return getEmailTransporter().sendMail({
    from: { name: env.EMAIL_FROM_NAME, address: env.EMAIL_USER },
    to,
    subject: 'Daily blood glucose reading reminder',
    messageId,
    text,
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f5f7fb;color:#202938;font-family:Arial,sans-serif;line-height:1.55">
    <main style="box-sizing:border-box;max-width:560px;margin:24px auto;padding:28px;background:#fff;border:1px solid #e5e9f0;border-radius:12px">
      <h1 style="margin:0 0 20px;font-size:22px">A reminder from Sweety</h1>
      <p>Hello ${htmlName},</p>
      <p>You have recorded fewer than four blood glucose readings for <strong>${htmlDate}</strong>.</p>
      <p>If you still need to record a reading, sign in to Sweety and update your log.</p>
      <p><a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;padding:12px 18px;background:#176b5b;color:#fff;text-decoration:none;border-radius:8px">Open Sweety</a></p>
      <p style="color:#596579;font-size:14px">Follow the schedule provided by your healthcare professional.</p>
    </main>
  </body>
</html>`,
  });
}

export async function sendSignupOtpEmail({ to, patientName, otp, expiresInMinutes }) {
  const name = patientName?.trim() || 'there';
  const htmlName = escapeHtml(name);
  const htmlOtp = escapeHtml(otp);

  return getEmailTransporter().sendMail({
    from: { name: env.EMAIL_FROM_NAME, address: env.EMAIL_USER },
    to,
    subject: 'Your Sweety signup verification code',
    text: [
      `Hello ${name},`,
      '',
      `Your Sweety verification code is ${otp}.`,
      `It expires in ${expiresInMinutes} minutes and can be used once.`,
      '',
      'If you did not start this signup, you can ignore this email.',
    ].join('\n'),
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f5f7fb;color:#202938;font-family:Arial,sans-serif;line-height:1.55">
    <main style="box-sizing:border-box;max-width:560px;margin:24px auto;padding:28px;background:#fff;border:1px solid #e5e9f0;border-radius:12px">
      <h1 style="margin:0 0 20px;font-size:22px">Verify your Sweety account</h1>
      <p>Hello ${htmlName},</p>
      <p>Enter this verification code to finish creating your account:</p>
      <p style="margin:24px 0;padding:16px;background:#f0fdfa;border-radius:8px;color:#115e59;text-align:center;font-size:30px;font-weight:700;letter-spacing:8px">${htmlOtp}</p>
      <p>This code expires in ${expiresInMinutes} minutes and can be used once.</p>
      <p style="color:#596579;font-size:14px">If you did not start this signup, you can ignore this email.</p>
    </main>
  </body>
</html>`,
  });
}
