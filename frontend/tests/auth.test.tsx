import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../src/pages/auth';
import { Badge } from '../src/components/shared';

const login = vi.fn();
vi.mock('../src/lib/auth', () => ({
  useAuth: () => ({ user: null, loading: false, login }),
}));
describe('login form', () => {
  it('validates empty credentials before submitting', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });
  it('shows semantic status labels', () => {
    render(<Badge value="IN_PROGRESS" />);
    expect(screen.getByText('In Progress')).toBeInTheDocument();
  });
});
