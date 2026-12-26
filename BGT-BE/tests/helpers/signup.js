import { signupEmailCapture } from '../setup/env.js';

export async function registerAndVerify(client, credentials, origin = 'http://localhost:5173') {
  const signupInput = {
    ...credentials,
    confirmPassword: credentials.confirmPassword ?? credentials.password,
  };
  const signup = await client
    .post('/api/auth/register')
    .set('Origin', origin)
    .send(signupInput);
  if (signup.status !== 202) return { signup, verification: null };

  const message = signupEmailCapture.filter((item) => item.to === credentials.email).at(-1);
  if (!message) throw new Error('The test signup OTP mail was not captured.');

  const verification = await client
    .post('/api/auth/register/verify')
    .set('Origin', origin)
    .send({ email: credentials.email, otp: message.otp });
  return { signup, verification };
}
