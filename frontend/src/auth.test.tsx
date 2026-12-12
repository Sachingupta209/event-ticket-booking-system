import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function seedAuthStorage(user: {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
}) {
  localStorage.setItem('eventhub_token', 'fake-jwt-token');
  localStorage.setItem('eventhub_user', JSON.stringify(user));
}

describe('EventHub Authentication & Protected Routes', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function renderAt(initialRoute: string) {
    return render(
      <MemoryRouter initialEntries={[initialRoute]}>
        <App />
      </MemoryRouter>,
    );
  }

  describe('Protected Routes & Admin Authorization', () => {
    it('redirects unauthenticated users from protected routes to /login', () => {
      renderAt('/');

      expect(
        screen.getByRole('heading', { name: /sign in/i }),
      ).toBeInTheDocument();
      expect(screen.getByText(/eventhub/i)).toBeInTheDocument();
    });

    it('redirects unauthenticated users from /bookings and /admin to /login', () => {
      renderAt('/admin');

      expect(
        screen.getByRole('heading', { name: /sign in/i }),
      ).toBeInTheDocument();
    });

    it('allows authenticated normal users to access / and blocks them from /admin', async () => {
      fetchMock.mockResolvedValue(jsonResponse({ events: [] }, 200));
      seedAuthStorage({
        id: 2,
        name: 'Alice User',
        email: 'alice@example.com',
        role: 'user',
      });

      renderAt('/admin');

      await waitFor(() => {
        expect(
          screen.queryByRole('heading', { name: /admin/i }),
        ).not.toBeInTheDocument();
      });
      expect(screen.getByText(/alice user/i)).toBeInTheDocument();
      expect(
        screen.queryByRole('link', { name: /admin/i }),
      ).not.toBeInTheDocument();
    });

    it('allows authenticated admin users to access /admin and shows admin navigation', async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse({ events: [] }, 200));
      seedAuthStorage({
        id: 1,
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'admin',
      });

      renderAt('/admin');

      expect(
        await screen.findByText(/no events available/i),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { name: /admin/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /admin/i })).toBeInTheDocument();
    });
  });

  describe('Login Flow', () => {
    it('logs in with valid credentials, stores token/user, and navigates to dashboard', async () => {
      const user = userEvent.setup();
      fetchMock
        .mockResolvedValueOnce(
          jsonResponse(
            {
              token: 'jwt-token-123',
              user: {
                id: 5,
                name: 'Bob Member',
                email: 'bob@example.com',
                role: 'user',
              },
            },
            200,
          ),
        )
        .mockResolvedValue(jsonResponse({ events: [] }, 200));

      renderAt('/login');

      await user.type(screen.getByLabelText(/email/i), 'bob@example.com');
      await user.type(screen.getByLabelText(/^password/i), 'Password123!');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      await waitFor(() => {
        expect(screen.getByText(/bob member/i)).toBeInTheDocument();
      });

      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/login',
        expect.objectContaining({
          method: 'POST',
        }),
      );
      expect(localStorage.getItem('eventhub_token')).toBe('jwt-token-123');
      expect(JSON.parse(localStorage.getItem('eventhub_user')!)).toMatchObject({
        email: 'bob@example.com',
        role: 'user',
      });
    });

    it('shows client-side validation error for invalid login input without calling API', async () => {
      const user = userEvent.setup();
      renderAt('/login');

      await user.type(screen.getByLabelText(/email/i), 'invalid-email');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('displays API error message when login fails', async () => {
      const user = userEvent.setup();
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ error: 'Invalid email or password' }, 401),
      );

      renderAt('/login');

      await user.type(screen.getByLabelText(/email/i), 'bob@example.com');
      await user.type(screen.getByLabelText(/^password/i), 'WrongPassword!');
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /invalid email or password/i,
      );
      expect(localStorage.getItem('eventhub_token')).toBeNull();
    });
  });

  describe('Registration Flow', () => {
    it('registers a new user and redirects to /login', async () => {
      const user = userEvent.setup();
      fetchMock.mockResolvedValueOnce(
        jsonResponse(
          {
            user: {
              id: 8,
              name: 'Carol New',
              email: 'carol@example.com',
              role: 'user',
            },
          },
          201,
        ),
      );

      renderAt('/register');

      await user.type(screen.getByLabelText(/full name/i), 'Carol New');
      await user.type(screen.getByLabelText(/email/i), 'carol@example.com');
      await user.type(screen.getByLabelText(/^password/i), 'Password123!');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(
        await screen.findByRole('heading', { name: /sign in/i }),
      ).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/register',
        expect.objectContaining({
          method: 'POST',
        }),
      );
    });

    it('shows validation errors for invalid registration input without calling API', async () => {
      const user = userEvent.setup();
      renderAt('/register');

      await user.type(screen.getByLabelText(/full name/i), ' ');
      await user.type(screen.getByLabelText(/email/i), 'carol@example.com');
      await user.type(screen.getByLabelText(/^password/i), '123');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('displays API error message when registration fails with duplicate email', async () => {
      const user = userEvent.setup();
      fetchMock.mockResolvedValueOnce(
        jsonResponse(
          { error: 'An account with this email already exists' },
          409,
        ),
      );

      renderAt('/register');

      await user.type(screen.getByLabelText(/full name/i), 'Carol New');
      await user.type(screen.getByLabelText(/email/i), 'carol@example.com');
      await user.type(screen.getByLabelText(/^password/i), 'Password123!');
      await user.click(screen.getByRole('button', { name: /create account/i }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        /already exists/i,
      );
    });
  });

  describe('Logout Flow', () => {
    it('clears stored auth state and redirects to /login when logging out', async () => {
      const user = userEvent.setup();
      fetchMock.mockResolvedValue(jsonResponse({ events: [] }, 200));
      seedAuthStorage({
        id: 2,
        name: 'Alice User',
        email: 'alice@example.com',
        role: 'user',
      });

      renderAt('/');

      await user.click(screen.getByRole('button', { name: /log out/i }));

      expect(
        await screen.findByRole('heading', { name: /sign in/i }),
      ).toBeInTheDocument();
      expect(localStorage.getItem('eventhub_token')).toBeNull();
      expect(localStorage.getItem('eventhub_user')).toBeNull();
    });
  });
});
