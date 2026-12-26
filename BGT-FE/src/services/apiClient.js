import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15_000,
  withCredentials: true,
  headers: {
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (['post', 'put', 'patch', 'delete'].includes(config.method?.toLowerCase())) {
    config.headers.set('X-Sweety-Request', '1');
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const path = error.config?.url ?? '';
    if (error.response?.status === 401 && !path.includes('/auth/me')
      && !path.includes('/auth/login') && !path.includes('/auth/register')) {
      window.dispatchEvent(new CustomEvent('sweety:session-expired'));
    }
    return Promise.reject(error);
  },
);
