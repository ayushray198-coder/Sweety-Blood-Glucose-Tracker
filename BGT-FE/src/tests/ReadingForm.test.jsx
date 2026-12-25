import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReadingFormDialog } from '../components/forms/ReadingFormDialog.jsx';
import * as readingsApi from '../features/readings/api/readingsApi.js';

function renderForm(props = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const onClose = props.onClose ?? vi.fn();
  render(<QueryClientProvider client={client}><ReadingFormDialog open onClose={onClose} userId="patient-1" {...props} /></QueryClientProvider>);
  return { client, onClose };
}

afterEach(() => vi.restoreAllMocks());

describe('reading form', () => {
  it('renders a date, one of the shared slots, and a glucose field', () => {
    renderForm({ initialDate: '2026-10-15' });
    expect(screen.getByRole('dialog', { name: 'Add a reading' })).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toHaveValue('2026-10-15');
    expect(screen.getByLabelText('Time slot')).toHaveDisplayValue('Morning (fasting)');
    expect(screen.getByLabelText('Glucose value')).toBeInTheDocument();
    expect(screen.getByText('mg/dl')).toBeInTheDocument();
  });

  it('shows the exact required and whole-number range messages', () => {
    renderForm({ initialDate: '2026-10-15' });
    const form = screen.getByRole('dialog').querySelector('form');
    fireEvent.submit(form);
    expect(screen.getByText('Please enter a glucose value.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Glucose value'), { target: { value: '40.5' } });
    fireEvent.submit(form);
    expect(screen.getByText('Value must be between 40 and 600 mg/dl.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Glucose value'), { target: { value: '601' } });
    fireEvent.submit(form);
    expect(screen.getByText('Value must be between 40 and 600 mg/dl.')).toBeInTheDocument();
  });

  it('rejects a future date before making an API request', () => {
    const create = vi.spyOn(readingsApi, 'createReading').mockResolvedValue({});
    renderForm({ initialDate: '9999-12-31' });
    fireEvent.change(screen.getByLabelText('Glucose value'), { target: { value: '110' } });
    fireEvent.submit(screen.getByRole('dialog').querySelector('form'));
    expect(screen.getByRole('alert')).toHaveTextContent('Date cannot be in the future.');
    expect(create).not.toHaveBeenCalled();
  });

  it('converts a valid form value to a number and closes only after success', async () => {
    const user = userEvent.setup();
    const create = vi.spyOn(readingsApi, 'createReading').mockResolvedValue({ reading: { id: 'reading-1' } });
    const onClose = vi.fn();
    renderForm({ initialDate: '2026-10-15', initialTimeSlot: 'AFTER_LUNCH', onClose });
    await user.type(screen.getByLabelText('Glucose value'), '128');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    await waitFor(() => expect(create.mock.calls[0]?.[0]).toEqual({ readingDate: '2026-10-15', timeSlot: 'AFTER_LUNCH', glucoseValue: 128 }));
    await waitFor(() => expect(onClose).toHaveBeenCalledWith(true));
  });

  it('keeps entered values and shows the server duplicate-slot message', async () => {
    const user = userEvent.setup();
    vi.spyOn(readingsApi, 'createReading').mockRejectedValue({ response: { data: { message: 'You already have an After lunch reading for this date.' } } });
    renderForm({ initialDate: '2026-10-15', initialTimeSlot: 'AFTER_LUNCH' });
    await user.type(screen.getByLabelText('Glucose value'), '145');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('You already have an After lunch reading for this date.');
    expect(screen.getByLabelText('Glucose value')).toHaveValue(145);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('disables save while a mutation is pending', async () => {
    const user = userEvent.setup();
    let finish;
    vi.spyOn(readingsApi, 'createReading').mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    renderForm({ initialDate: '2026-10-15' });
    await user.type(screen.getByLabelText('Glucose value'), '116');
    await user.click(screen.getByRole('button', { name: 'Save reading' }));
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    await act(async () => finish({ reading: { id: 'reading-2' } }));
  });

  it('prefills an edit and keeps the existing slot available', () => {
    renderForm({ initialReading: { id: 'r1', readingDate: '2026-10-10', timeSlot: 'AFTER_DINNER', glucoseValue: 151 }, occupiedSlots: ['AFTER_DINNER'] });
    expect(screen.getByRole('dialog', { name: 'Edit reading' })).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toHaveValue('2026-10-10');
    expect(screen.getByLabelText('Time slot')).toHaveValue('AFTER_DINNER');
    expect(screen.getByLabelText('Glucose value')).toHaveValue(151);
    expect(screen.getByRole('option', { name: 'After dinner' })).toBeEnabled();
  });
});
