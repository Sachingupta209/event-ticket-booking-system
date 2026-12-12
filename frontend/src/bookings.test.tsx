import { render, screen, waitFor, within } from '@testing-library/react';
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

function futureIsoDate(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

function pastIsoDate(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
}

function seedLoggedInUser() {
  localStorage.setItem('eventhub_token', 'valid-user-token');
  localStorage.setItem(
    'eventhub_user',
    JSON.stringify({
      id: 10,
      name: 'Priya Sharma',
      email: 'priya@example.com',
      role: 'user',
    }),
  );
}

const SAMPLE_BOOKINGS = [
  {
    id: 101,
    user_id: 10,
    event_id: 1,
    tickets: 2,
    total_price: 100000, // ₹1,000.00 original total
    status: 'confirmed',
    booked_at: '2026-12-10T10:30:00.000Z',
    cancelled_at: null,
    event: {
      id: 1,
      event_code: 'EVT-101',
      name: 'Indie Rock Night',
      venue: 'City Arena',
      category: 'concert',
      date_time: futureIsoDate(48),
      ticket_price: 75000, // event price later increased, booking total remains ₹1,000.00
    },
  },
  {
    id: 102,
    user_id: 10,
    event_id: 2,
    tickets: 1,
    total_price: 45000, // ₹450.00
    status: 'cancelled',
    booked_at: '2026-12-09T09:00:00.000Z',
    cancelled_at: '2026-12-09T12:00:00.000Z',
    event: {
      id: 2,
      event_code: 'EVT-202',
      name: 'Design Meetup',
      venue: 'Tech Hub',
      category: 'conference',
      date_time: futureIsoDate(72),
      ticket_price: 45000,
    },
  },
  {
    id: 103,
    user_id: 10,
    event_id: 3,
    tickets: 3,
    total_price: 90000, // ₹900.00
    status: 'confirmed',
    booked_at: '2026-12-08T08:00:00.000Z',
    cancelled_at: null,
    event: {
      id: 3,
      event_code: 'EVT-303',
      name: 'Morning Marathon',
      venue: 'Central Park',
      category: 'sports',
      date_time: pastIsoDate(3), // already started
      ticket_price: 30000,
    },
  },
];

describe('EventHub My Bookings Page', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    seedLoggedInUser();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function renderBookings() {
    return render(
      <MemoryRouter initialEntries={['/bookings']}>
        <App />
      </MemoryRouter>,
    );
  }

  it('shows a loading state and renders confirmed and cancelled booking details', async () => {
    let resolveFetch!: (value: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      }),
    );

    renderBookings();

    expect(screen.getByText(/loading bookings/i)).toBeInTheDocument();

    resolveFetch(jsonResponse({ bookings: SAMPLE_BOOKINGS }, 200));

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.queryByText(/loading bookings/i)).not.toBeInTheDocument();

    const firstBooking = screen.getByTestId('booking-card-101');
    expect(within(firstBooking).getByText('Indie Rock Night')).toBeInTheDocument();
    expect(within(firstBooking).getByText(/city arena/i)).toBeInTheDocument();
    expect(within(firstBooking).getByText(/2\s+tickets?/i)).toBeInTheDocument();
    expect(within(firstBooking).getByText(/1,000/)).toBeInTheDocument();
    expect(within(firstBooking).getByText(/confirmed/i)).toBeInTheDocument();
    expect(within(firstBooking).getByText(/booked on/i)).toBeInTheDocument();

    const cancelledBooking = screen.getByTestId('booking-card-102');
    expect(within(cancelledBooking).getByText('Design Meetup')).toBeInTheDocument();
    expect(
      within(cancelledBooking).getByText(/^cancelled$/i),
    ).toBeInTheDocument();
  });

  it('displays an empty state when the user has no bookings', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ bookings: [] }, 200));

    renderBookings();

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });

  it('displays an API error message when loading bookings fails', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: 'Unable to fetch booking history' }, 500),
    );

    renderBookings();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /unable to fetch booking history/i,
    );
  });

  it('disables cancellation for already-cancelled bookings and past events', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ bookings: SAMPLE_BOOKINGS }, 200),
    );

    renderBookings();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    const cancellableCard = screen.getByTestId('booking-card-101');
    const alreadyCancelledCard = screen.getByTestId('booking-card-102');
    const startedEventCard = screen.getByTestId('booking-card-103');

    expect(
      within(cancellableCard).getByRole('button', { name: /cancel/i }),
    ).toBeEnabled();
    expect(
      within(alreadyCancelledCard).getByRole('button', { name: /cancel/i }),
    ).toBeDisabled();
    expect(
      within(startedEventCard).getByRole('button', {
        name: /cancel|event started/i,
      }),
    ).toBeDisabled();
  });

  it('asks for confirmation, prevents duplicate cancel requests, and refreshes booking history', async () => {
    const user = userEvent.setup();
    let resolveCancel!: (value: Response) => void;

    const updatedBooking = {
      ...SAMPLE_BOOKINGS[0],
      status: 'cancelled',
      cancelled_at: new Date().toISOString(),
    };

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ bookings: [SAMPLE_BOOKINGS[0]] }, 200))
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          resolveCancel = resolve;
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ bookings: [updatedBooking] }, 200));

    renderBookings();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('booking-card-101')).getByRole('button', {
        name: /cancel/i,
      }),
    );

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/indie rock night/i)).toBeInTheDocument();

    const confirmBtn = within(dialog).getByRole('button', {
      name: /confirm cancellation/i,
    });
    await user.click(confirmBtn);

    expect(confirmBtn).toBeDisabled();
    await user.click(confirmBtn);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[1][0])).toBe('/api/bookings/101/cancel');

    resolveCancel(jsonResponse({ booking: updatedBooking }, 200));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const card = screen.getByTestId('booking-card-101');
    expect(within(card).getByText(/^cancelled$/i)).toBeInTheDocument();
    expect(
      within(card).getByRole('button', { name: /cancel/i }),
    ).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/cancelled/i);
  });

  it('displays an API error message when cancellation fails', async () => {
    const user = userEvent.setup();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ bookings: [SAMPLE_BOOKINGS[0]] }, 200))
      .mockResolvedValueOnce(
        jsonResponse({ error: 'Cannot cancel after event starts' }, 409),
      );

    renderBookings();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('booking-card-101')).getByRole('button', {
        name: /cancel/i,
      }),
    );

    const dialog = screen.getByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: /confirm cancellation/i }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /cannot cancel after event starts/i,
    );
  });
});
