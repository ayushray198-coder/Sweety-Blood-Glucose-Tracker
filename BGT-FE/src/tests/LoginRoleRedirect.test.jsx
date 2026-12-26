import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import authReducer from '../features/auth/authSlice.js';
import LoginPage from '../pages/public/LoginPage.jsx';
import * as authApi from '../features/auth/api/authApi.js';

vi.mock('../features/auth/api/authApi.js', () => ({
  loginAccount: vi.fn(),
}));

afterEach(() => vi.clearAllMocks());

function renderLogin() {
  const store = configureStore({ reducer: { auth: authReducer } });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/dashboard" element={<p>Patient dashboard</p>} />
            <Route path="/doctor" element={<p>Doctor dashboard</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

describe('shared role-aware login', () => {
  it.each([
    ['PATIENT', 'Patient dashboard'],
    ['DOCTOR', 'Doctor dashboard'],
  ])('redirects a %s account to its own dashboard', async (role, destination) => {
    const user = userEvent.setup();
    renderLogin();
    authApi.loginAccount.mockResolvedValue({
      user: { id: `${role.toLowerCase()}-login`, name: 'Login Test', email: 'login@example.test', role },
    });
    await user.type(screen.getByLabelText('Email'), 'login@example.test');
    await user.type(screen.getByLabelText('Password'), 'StrongPass!2026');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(screen.getByText(destination)).toBeInTheDocument());
  });
});
