import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import authReducer from '../features/auth/authSlice.js';
import RegisterPage from '../pages/public/RegisterPage.jsx';
import * as authApi from '../features/auth/api/authApi.js';

vi.mock('../features/auth/api/authApi.js', () => ({
  requestSignupOtp: vi.fn(),
  resendSignupOtp: vi.fn(),
  verifySignupOtp: vi.fn(),
}));

afterEach(() => vi.clearAllMocks());

function renderRegistration() {
  const store = configureStore({ reducer: { auth: authReducer } });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/register']}>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/dashboard" element={<p>Patient dashboard</p>} />
            <Route path="/doctor" element={<p>Doctor dashboard</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

async function completeSignup(role) {
  const user = userEvent.setup();
  renderRegistration();
  const email = role === 'DOCTOR' ? 'doctor-signup@example.test' : 'patient-signup@example.test';
  const password = 'StrongPass!2026';

  if (role === 'DOCTOR') {
    await user.click(screen.getByRole('radio', { name: /Doctor/ }));
  }
  await user.type(screen.getByLabelText('Full name'), role === 'DOCTOR' ? 'Dr. Signup Test' : 'Patient Signup Test');
  await user.type(screen.getByLabelText('Email'), email);
  if (role === 'DOCTOR') {
    await user.type(screen.getByLabelText('Medical registration number'), 'MRN-UI-TEST-001');
    await user.type(screen.getByLabelText('Specialization'), 'Endocrinology');
  }
  await user.type(screen.getByLabelText('Password'), password);
  await user.type(screen.getByLabelText('Confirm password'), password);

  authApi.requestSignupOtp.mockResolvedValue({ email, expiresInMinutes: 10, resendAvailableInSeconds: 60 });
  authApi.verifySignupOtp.mockResolvedValue({ user: { id: `${role.toLowerCase()}-id`, name: 'Signup Test', email, role } });
  await user.click(screen.getByRole('button', { name: 'Send verification code' }));

  await waitFor(() => expect(authApi.requestSignupOtp).toHaveBeenCalledOnce());
  const request = authApi.requestSignupOtp.mock.calls[0][0];
  expect(request).toMatchObject({ role, email, password, confirmPassword: password });
  if (role === 'DOCTOR') {
    expect(request).toMatchObject({ medicalRegistrationNumber: 'MRN-UI-TEST-001', specialization: 'Endocrinology' });
  } else {
    expect(request).not.toHaveProperty('medicalRegistrationNumber');
    expect(request).not.toHaveProperty('specialization');
  }

  await user.type(screen.getByLabelText('6-digit verification code'), '123456');
  await user.click(screen.getByRole('button', { name: 'Verify and create account' }));
  await waitFor(() => expect(screen.getByText(role === 'DOCTOR' ? 'Doctor dashboard' : 'Patient dashboard')).toBeInTheDocument());
  expect(authApi.verifySignupOtp.mock.calls[0][0]).toEqual({ email, otp: '123456' });
}

describe('role-aware registration', () => {
  it('completes the patient signup flow and redirects to the patient dashboard', async () => {
    await completeSignup('PATIENT');
  });

  it('completes the doctor signup flow and redirects to the doctor dashboard', async () => {
    await completeSignup('DOCTOR');
  });
});
