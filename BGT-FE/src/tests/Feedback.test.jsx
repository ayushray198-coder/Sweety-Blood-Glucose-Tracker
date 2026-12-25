import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { LoadingState } from '../components/feedback/LoadingState.jsx';
import { ConfirmDialog } from '../components/forms/ConfirmDialog.jsx';

describe('shared feedback components', () => {
  it('shows loading and empty states with readable messages', () => {
    render(<><LoadingState label="Loading readings" /><EmptyState title="No readings yet" description="Add your first reading." /></>);
    expect(screen.getByRole('status')).toHaveTextContent('Loading readings');
    expect(screen.getByText('No readings yet')).toBeInTheDocument();
  });

  it('requires a clear confirmation action before deleting', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<ConfirmDialog open title="Delete reading?" description="This cannot be undone." confirmLabel="Delete reading" onConfirm={onConfirm} onClose={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Delete reading?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete reading' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
