import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import authReducer from '../features/auth/authSlice.js';
import { getReport } from '../features/reports/api/reportsApi.js';
import ReportsPage from '../pages/patient/ReportsPage.jsx';

vi.mock('../features/reports/api/reportsApi.js', () => ({
  getReport: vi.fn(),
  getDoctorPatients: vi.fn(),
  getDoctorReport: vi.fn(),
}));

function report(type, date) {
  return {
    reportType: type, selectedDate: date,
    range: type === 'daily' ? { from: date, to: date } : type === 'mtd' ? { from: `${date.slice(0, 7)}-01`, to: date } : { from: '2026-09-01', to: '2026-09-30' },
    highest: 150, lowest: 100, average: 128, count: 0, readings: [],
  };
}

function renderReports() {
  const store = configureStore({ reducer: { auth: authReducer }, preloadedState: { auth: { user: { id: 'patient-1', name: 'Test Patient', role: 'PATIENT' }, status: 'authenticated' } } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<Provider store={store}><QueryClientProvider client={client}><ReportsPage /></QueryClientProvider></Provider>);
}

afterEach(() => vi.clearAllMocks());

describe('reports page', () => {
  it('shows one decimal average and switches report tabs', async () => {
    getReport.mockImplementation(async (type, date) => report(type, date));
    const user = userEvent.setup();
    renderReports();
    expect(await screen.findByText('128.0')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Month-to-date' }));
    await waitFor(() => expect(getReport).toHaveBeenLastCalledWith('mtd', expect.any(String)));
    expect(screen.getByText(/Month-to-date:/)).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Monthly' }));
    await waitFor(() => expect(getReport).toHaveBeenLastCalledWith('monthly', expect.any(String)));
    expect(screen.getByText(/Previous complete month:/)).toBeInTheDocument();
  });

  it('displays an empty report without using zero-valued readings', async () => {
    getReport.mockImplementation(async (type, date) => report(type, date));
    renderReports();
    expect((await screen.findAllByText('No readings available for this period.')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(screen.queryByText('0 mg/dl')).not.toBeInTheDocument();
  });
});
