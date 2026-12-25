import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Provider, useSelector } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import authReducer from '../features/auth/authSlice.js';
import { ProtectedRoute } from '../routes/ProtectedRoute.jsx';
import { SessionInitializer } from '../app/SessionInitializer.jsx';
import * as authApi from '../features/auth/api/authApi.js';

function makeStore(auth = { user: null, status: 'unauthenticated' }) {
  return configureStore({ reducer: { auth: authReducer }, preloadedState: { auth } });
}

function AuthStatus() {
  const auth = useSelector((state) => state.auth);
  return <p>{auth.user?.name ?? auth.status}</p>;
}

afterEach(() => vi.restoreAllMocks());

describe('session routes', () => {
  it('redirects an unauthenticated user to login', async () => {
    const store = makeStore();
    render(<Provider store={store}><MemoryRouter initialEntries={['/private']}><Routes><Route path="/private" element={<ProtectedRoute allowedRoles={['PATIENT']}><p>private data</p></ProtectedRoute>} /><Route path="/login" element={<p>login screen</p>} /></Routes></MemoryRouter></Provider>);
    expect(await screen.findByText('login screen')).toBeInTheDocument();
    expect(screen.queryByText('private data')).not.toBeInTheDocument();
  });

  it('restores the authenticated user from the session API', async () => {
    vi.spyOn(authApi, 'getCurrentUser').mockResolvedValue({ user: { id: 'patient-2', name: 'Restored Patient', role: 'PATIENT' } });
    const store = makeStore({ user: null, status: 'loading' });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<Provider store={store}><QueryClientProvider client={client}><SessionInitializer /><AuthStatus /></QueryClientProvider></Provider>);
    await waitFor(() => expect(screen.getByText('Restored Patient')).toBeInTheDocument());
  });
});
