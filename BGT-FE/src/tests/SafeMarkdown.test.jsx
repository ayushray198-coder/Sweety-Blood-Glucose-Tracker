import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SafeMarkdown } from '../components/ai-assistant/SafeMarkdown.jsx';

describe('SafeMarkdown', () => {
  it('renders simple formatting and only allows safe web links', () => {
    render(<SafeMarkdown content={'**Recorded** values\n- 2 readings\n[Read more](https://example.com) [unsafe](javascript:alert(1))'} />);

    expect(screen.getByText('Recorded')).toBeInTheDocument();
    expect(screen.getByText('2 readings')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Read more' })).toHaveAttribute('href', 'https://example.com');
    expect(screen.queryByRole('link', { name: 'unsafe' })).not.toBeInTheDocument();
  });

  it('treats raw HTML as text instead of creating elements', () => {
    render(<SafeMarkdown content={'Hello <img src="x" onerror="alert(1)">'} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Hello <img src="x" onerror="alert(1)">')).toBeInTheDocument();
  });
});
