import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthPage } from '../components/AuthPage';
import { DashboardPage } from '../components/DashboardPage';
import type { User } from '../types';

const memberUser: User = {
  id: 3,
  fullName: 'Sofia Lindqvist',
  email: 'member@monolith.dev',
  role: 'member',
  jobTitle: 'Product Designer',
  department: 'Design',
  phone: '+1 (415) 555-0109',
  status: 'active',
  joinedAt: '2024-02-20',
  createdAt: '2024-02-20',
  permissions: ['users:read', 'roles:read'],
};

describe('AuthPage', () => {
  it('switches between login and register modes and validates mismatched passwords', async () => {
    const user = userEvent.setup();
    render(
      <AuthPage
        scheme="light"
        onToggleScheme={vi.fn()}
        onAuthenticated={vi.fn()}
      />
    );

    expect(screen.getByRole('heading', { name: /sign in to monolith/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /admin/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sign up/i }));
    expect(screen.getByRole('heading', { name: /create your account/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/full name/i), 'Test User');
    await user.type(screen.getByLabelText(/email address/i), 'test@monolith.dev');
    await user.type(screen.getByLabelText(/^password/i), 'Password1!');
    await user.type(screen.getByLabelText(/^confirm password/i), 'Different1!');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/passwords do not match/i);
  });

  it('invokes theme toggle callback for Black & White mode', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(
      <AuthPage
        scheme="light"
        onToggleScheme={onToggle}
        onAuthenticated={vi.fn()}
      />
    );

    await user.click(screen.getByRole('button', { name: /switch to dark mode/i }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});

describe('DashboardPage RBAC UI', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/users')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ users: [memberUser], departments: ['Design'] }),
          });
        }
        if (url.includes('/api/roles')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ roles: [], permissionCatalog: [] }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              summary: {
                totalUsers: 1,
                activeUsers: 1,
                inactiveUsers: 0,
                deniedEvents: 0,
                roleBreakdown: [],
              },
            }),
        });
      })
    );
  });

  it('disables Add User and restricts Audit Log for member role', async () => {
    const user = userEvent.setup();
    render(
      <DashboardPage
        currentUser={memberUser}
        scheme="dark"
        onToggleScheme={vi.fn()}
        onRefreshMe={vi.fn()}
        onLogout={vi.fn()}
      />
    );

    const addButton = screen.getByRole('button', { name: /add user/i });
    expect(addButton).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /audit log/i }));
    expect(await screen.findByText(/audit log restricted/i)).toBeInTheDocument();
  });
});
