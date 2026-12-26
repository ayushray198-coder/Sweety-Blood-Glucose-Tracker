import { authCookieName, authCookieOptions, clearAuthCookieOptions } from '../../config/auth.config.js';
import { sendSuccess } from '../../utils/api-response.js';
import { loginUser, requestSignupOtp, resendSignupOtp, verifySignupOtp } from './auth-service.js';

export async function register(request, response) {
  const signup = await requestSignupOtp(request.validated.body);
  return sendSuccess(response, signup, 'Enter the verification code we sent to your email.', 202);
}

export async function verifyRegistration(request, response) {
  const { user, token } = await verifySignupOtp(request.validated.body);
  response.cookie(authCookieName, token, authCookieOptions);
  return sendSuccess(response, { user }, 'Account created successfully.', 201);
}

export async function resendRegistrationCode(request, response) {
  const signup = await resendSignupOtp(request.validated.body);
  return sendSuccess(response, signup, 'If a signup is pending for this email, a verification code is on its way.', 202);
}

export async function login(request, response) {
  const { user, token } = await loginUser(request.validated.body);
  response.cookie(authCookieName, token, authCookieOptions);
  return sendSuccess(response, { user }, 'Signed in successfully.');
}

export function logout(_request, response) {
  response.clearCookie(authCookieName, clearAuthCookieOptions);
  return sendSuccess(response, {}, 'Signed out successfully.');
}

export function me(request, response) {
  return sendSuccess(response, { user: request.user });
}
