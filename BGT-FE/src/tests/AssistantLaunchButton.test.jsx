import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const hooks = vi.hoisted(() => ({
  useCreateAssistantConversation: vi.fn(),
  useSendAssistantMessage: vi.fn(),
  useDoctorPatients: vi.fn(),
}));

vi.mock('../features/ai-assistant/hooks/useAiAssistant.js', () => hooks);
vi.mock('../features/doctor/hooks/useDoctorReports.js', () => ({ useDoctorPatients: hooks.useDoctorPatients }));

import { AssistantLaunchButton } from '../components/ai-assistant/AssistantLaunchButton.jsx';

describe('AssistantLaunchButton quick chat', () => {
  let createConversation;
  let sendMessage;

  beforeEach(() => {
    createConversation = vi.fn().mockResolvedValue({ id: 'quick-conversation' });
    sendMessage = vi.fn().mockResolvedValue({
      userMessage: { id: 'quick-user', role: 'USER', content: 'Summarize my readings today' },
      assistantMessage: { id: 'quick-assistant', role: 'ASSISTANT', content: 'I found no readings today.' },
    });
    hooks.useCreateAssistantConversation.mockReturnValue({ mutateAsync: createConversation, isPending: false });
    hooks.useSendAssistantMessage.mockReturnValue({ mutateAsync: sendMessage, isPending: false });
    hooks.useDoctorPatients.mockReturnValue({ data: [], isPending: false, isError: false });
  });

  it('opens a private quick chat panel and sends a patient-context message', async () => {
    const store = configureStore({
      reducer: { auth: (state = { user: { id: 'patient-1', name: 'Patient', role: 'PATIENT' } }) => state },
    });
    render(<Provider store={store}><MemoryRouter initialEntries={['/dashboard']}><Routes><Route path="/dashboard" element={<AssistantLaunchButton />} /></Routes></MemoryRouter></Provider>);

    fireEvent.click(screen.getByRole('button', { name: 'Open Sweety AI assistant' }));
    expect(screen.getByRole('dialog', { name: 'Sweety AI quick chat' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Summarize my readings today' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send quick message' }));

    await waitFor(() => expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({
      conversationId: 'quick-conversation',
      message: 'Summarize my readings today',
      externalProcessingConsent: false,
    })));
    expect(screen.getByText('I found no readings today.')).toBeInTheDocument();
  });
});
