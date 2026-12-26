import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const aiHooks = vi.hoisted(() => ({
  useAssistantConversations: vi.fn(),
  useAssistantConversation: vi.fn(),
  useCreateAssistantConversation: vi.fn(),
  useDeleteAssistantConversation: vi.fn(),
  useRegenerateAssistantMessage: vi.fn(),
  useSendAssistantMessage: vi.fn(),
}));

const doctorHooks = vi.hoisted(() => ({ useDoctorPatients: vi.fn() }));

vi.mock('../features/ai-assistant/hooks/useAiAssistant.js', () => aiHooks);
vi.mock('../features/doctor/hooks/useDoctorReports.js', () => doctorHooks);

import AIAssistantPage from '../pages/ai/AIAssistantPage.jsx';

function renderPage() {
  const store = configureStore({
    reducer: { auth: (state = { user: { id: 'patient-1', name: 'Patient', role: 'PATIENT' } }) => state },
  });
  return render(<Provider store={store}><MemoryRouter initialEntries={['/assistant']}><Routes><Route path="/assistant" element={<AIAssistantPage />} /></Routes></MemoryRouter></Provider>);
}

describe('AIAssistantPage', () => {
  let createConversation;
  let sendMessage;

  beforeEach(() => {
    createConversation = vi.fn().mockResolvedValue({ id: 'conversation-1' });
    sendMessage = vi.fn().mockResolvedValue({});
    aiHooks.useAssistantConversations.mockReturnValue({ data: [], isPending: false, isError: false });
    aiHooks.useAssistantConversation.mockReturnValue({ data: null, isPending: false, isError: false, refetch: vi.fn() });
    aiHooks.useCreateAssistantConversation.mockReturnValue({ mutateAsync: createConversation, isPending: false });
    aiHooks.useDeleteAssistantConversation.mockReturnValue({ mutateAsync: vi.fn(), isPending: false });
    aiHooks.useRegenerateAssistantMessage.mockReturnValue({ mutateAsync: vi.fn(), isPending: false });
    aiHooks.useSendAssistantMessage.mockReturnValue({ mutateAsync: sendMessage, isPending: false });
    doctorHooks.useDoctorPatients.mockReturnValue({ data: [], isPending: false, isError: false });
  });

  it('uses a fullscreen mobile chat layout and shows role-specific starter prompts', () => {
    const { container } = renderPage();
    expect(container.firstChild).toHaveClass('fixed', 'inset-0');
    expect(screen.getByRole('heading', { name: 'How can I help today?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Summarize my readings today' })).toBeInTheDocument();
    expect(screen.getByText(/Patient assistant/)).toBeInTheDocument();
  });

  it('shows conversation loading state and sends a message with a request id', async () => {
    aiHooks.useAssistantConversations.mockReturnValue({
      data: [{ id: 'conversation-1', title: 'Saved chat', patientId: null }],
      isPending: false,
      isError: false,
    });
    aiHooks.useAssistantConversation.mockReturnValue({ data: null, isPending: true, isError: false, refetch: vi.fn() });
    renderPage();
    fireEvent.click(screen.getByText('Saved chat').closest('button'));
    expect(screen.getByText(/Loading conversation/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Message Sweety AI'), { target: { value: 'What does glucose mean?' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({
      conversationId: 'conversation-1',
      message: 'What does glucose mean?',
      externalProcessingConsent: false,
    })));
    expect(sendMessage.mock.calls[0][0].clientRequestId).toMatch(/^[\da-f-]{36}$/i);
  });

  it('shows a retry action when sending fails', async () => {
    sendMessage.mockRejectedValue(new Error('network unavailable'));
    renderPage();
    fireEvent.change(screen.getByLabelText('Message Sweety AI'), { target: { value: 'Hello assistant' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('could not answer right now');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
