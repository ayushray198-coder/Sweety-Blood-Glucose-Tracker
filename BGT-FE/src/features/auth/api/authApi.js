import { apiClient } from '../../../services/apiClient.js';

async function unwrap(promise) {
  const response = await promise;
  return response.data.data;
}

export const getCurrentUser = () => unwrap(apiClient.get('/auth/me'));
export const requestSignupOtp = (input) => unwrap(apiClient.post('/auth/register', input));
export const verifySignupOtp = (input) => unwrap(apiClient.post('/auth/register/verify', input));
export const resendSignupOtp = (input) => unwrap(apiClient.post('/auth/register/resend', input));
export const loginAccount = (input) => unwrap(apiClient.post('/auth/login', input));
export const logoutAccount = () => unwrap(apiClient.post('/auth/logout'));
