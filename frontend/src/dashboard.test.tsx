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

const SAMPLE_EVENTS = [
  {
    id: 1,
    event_code: 'EVT-101',
    name: 'Indie Rock Night',
    venue: 'City Arena',
    category: 'concert',
    date_time: futureIsoDate(48),
    ticket_price: 50000, // ₹500.00
    seats_available: 12,
  },
  {
    id: 2,
    event_code: 'EVT-202',
    name: 'Tech Summit 2026',
    venue: 'Grand Convention Center',
    category: 'conference',
    date_time: futureIsoDate(96),
    ticket_price: 120000, // ₹1,200.00
    seats_available: 0, // sold out
  },
  {
    id: 3,
    event_code: 'EVT-303',
    name: 'Classic Theatre Evening',
    venue: 'Royal Playhouse',
    category: 'theatre',
    date_time: pastIsoDate(2), // already started/past
    ticket_price: 30000, // ₹300.00
    seats_available: 8,
  },
];

describe('EventHub Dashboard & Ticket Booking', () => {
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

  function renderDashboard() {
    return render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
  }

  it('shows a loading state while fetching and renders event cards with all details', async () => {
    let resolveEvents!: (value: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveEvents = resolve;
      }),
    );

    renderDashboard();

    expect(screen.getByText(/loading events/i)).toBeInTheDocument();

    resolveEvents(jsonResponse({ events: SAMPLE_EVENTS }, 200));

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.queryByText(/loading events/i)).not.toBeInTheDocument();

    const rockCard = screen.getByTestId('event-card-1');
    expect(within(rockCard).getByText('EVT-101')).toBeInTheDocument();
    expect(within(rockCard).getByText(/city arena/i)).toBeInTheDocument();
    expect(within(rockCard).getByText(/concert/i)).toBeInTheDocument();
    expect(within(rockCard).getByText(/500/)).toBeInTheDocument();
    expect(
      within(rockCard).getByText(/12\s+seats?\s+available/i),
    ).toBeInTheDocument();
  });

  it('displays an empty state when there are no upcoming events', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ events: [] }, 200));

    renderDashboard();

    expect(
      await screen.findByText(/no upcoming events found/i),
    ).toBeInTheDocument();
  });

  it('displays an API error message when loading events fails', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ error: 'Unable to load events' }, 500),
    );

    renderDashboard();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /unable to load events/i,
    );
  });

  it('searches and filters events by name, venue, category, date range, and price range, and clears filters', async () => {
    const user = userEvent.setup();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: SAMPLE_EVENTS }, 200))
      .mockResolvedValueOnce(jsonResponse({ events: [SAMPLE_EVENTS[0]] }, 200))
      .mockResolvedValueOnce(jsonResponse({ events: SAMPLE_EVENTS }, 200));

    renderDashboard();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search by name/i), 'rock');
    await user.type(screen.getByLabelText(/venue/i), 'arena');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/from date/i), '2026-12-15');
    await user.type(screen.getByLabelText(/to date/i), '2026-12-30');
    await user.type(screen.getByLabelText(/min price/i), '200');
    await user.type(screen.getByLabelText(/max price/i), '800');

    await user.click(screen.getByRole('button', { name: /search|apply filters/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    const expectedStartUtc = encodeURIComponent(
      new Date(2026, 11, 15, 0, 0, 0, 0).toISOString(),
    );
    const expectedEndUtc = encodeURIComponent(
      new Date(2026, 11, 30, 23, 59, 59, 999).toISOString(),
    );

    const searchUrl = String(fetchMock.mock.calls[1][0]);
    expect(searchUrl).toContain('/api/events/search?');
    expect(searchUrl).toContain('name=rock');
    expect(searchUrl).toContain('venue=arena');
    expect(searchUrl).toContain('category=concert');
    expect(searchUrl).toContain(`startDate=${expectedStartUtc}`);
    expect(searchUrl).toContain(`endDate=${expectedEndUtc}`);
    expect(searchUrl).toContain('minPrice=20000');
    expect(searchUrl).toContain('maxPrice=80000');

    expect(screen.queryByText('Tech Summit 2026')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear filters/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });
    expect(String(fetchMock.mock.calls[2][0])).toBe('/api/events');
    expect(await screen.findByText('Tech Summit 2026')).toBeInTheDocument();
  });

  it('disables the Book button for sold-out and past events', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ events: SAMPLE_EVENTS }, 200));

    renderDashboard();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    const rockCard = screen.getByTestId('event-card-1');
    const soldOutCard = screen.getByTestId('event-card-2');
    const pastCard = screen.getByTestId('event-card-3');

    expect(within(rockCard).getByRole('button', { name: /book/i })).toBeEnabled();
    expect(within(soldOutCard).getByRole('button', { name: /sold out|book/i })).toBeDisabled();
    expect(within(pastCard).getByRole('button', { name: /started|ended|book/i })).toBeDisabled();
  });

  it('calculates total price, submits booking, prevents duplicate clicks, and refreshes available seats', async () => {
    const user = userEvent.setup();
    let resolveBooking!: (value: Response) => void;

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: [SAMPLE_EVENTS[0]] }, 200))
      .mockReturnValueOnce(
        new Promise<Response>((resolve) => {
          resolveBooking = resolve;
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            events: [{ ...SAMPLE_EVENTS[0], seats_available: 9 }],
          },
          200,
        ),
      );

    renderDashboard();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('event-card-1')).getByRole('button', {
        name: /book/i,
      }),
    );

    const dialog = screen.getByRole('dialog');
    const ticketInput = within(dialog).getByLabelText(/number of tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '3');

    expect(within(dialog).getByText(/1,500/)).toBeInTheDocument();

    const confirmBtn = within(dialog).getByRole('button', {
      name: /confirm booking/i,
    });
    await user.click(confirmBtn);

    // Button disables while in-flight, preventing duplicate submissions
    expect(confirmBtn).toBeDisabled();
    await user.click(confirmBtn);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    resolveBooking(
      jsonResponse(
        {
          booking: {
            id: 50,
            user_id: 10,
            event_id: 1,
            tickets: 3,
            total_price: 150000,
            status: 'confirmed',
            booked_at: new Date().toISOString(),
            cancelled_at: null,
          },
        },
        201,
      ),
    );

    expect(
      await screen.findByText(/9\s+seats?\s+available/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/booking confirmed/i);
  });

  it('rejects invalid ticket quantities in the booking modal without calling API', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ events: [SAMPLE_EVENTS[0]] }, 200),
    );

    renderDashboard();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('event-card-1')).getByRole('button', {
        name: /book/i,
      }),
    );

    const dialog = screen.getByRole('dialog');
    const ticketInput = within(dialog).getByLabelText(/number of tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, '0');
    await user.click(
      within(dialog).getByRole('button', { name: /confirm booking/i }),
    );

    expect(within(dialog).getByRole('alert')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.clear(ticketInput);
    await user.type(ticketInput, '20');
    await user.click(
      within(dialog).getByRole('button', { name: /confirm booking/i }),
    );

    expect(within(dialog).getByRole('alert')).toHaveTextContent(/only 12/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows API booking errors inside the modal when booking fails', async () => {
    const user = userEvent.setup();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: [SAMPLE_EVENTS[0]] }, 200))
      .mockResolvedValueOnce(
        jsonResponse({ error: 'Not enough seats available' }, 409),
      );

    renderDashboard();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('event-card-1')).getByRole('button', {
        name: /book/i,
      }),
    );

    const dialog = screen.getByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: /confirm booking/i }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /not enough seats available/i,
    );
  });
});
