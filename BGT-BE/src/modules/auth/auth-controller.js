import { authCookieName, authCookieOptions, clearAuthCookieOptions } from '../../config/auth.config.js';
import { sendSuccess } from '../../utils/api-response.js';
import { loginUser, registerUser } from './auth-service.js';

export async function register(request, response) {
  const { user, token } = await registerUser(request.validated.body);
  response.cookie(authCookieName, token, authCookieOptions);
  return sendSuccess(response, { user }, 'Account created successfully.', 201);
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
