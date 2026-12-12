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

function seedUser(role: 'user' | 'admin') {
  localStorage.setItem('eventhub_token', `valid-${role}-token`);
  localStorage.setItem(
    'eventhub_user',
    JSON.stringify({
      id: role === 'admin' ? 1 : 10,
      name: role === 'admin' ? 'Platform Admin' : 'Normal User',
      email: `${role}@example.com`,
      role,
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
    seats_available: 25,
  },
];

describe('EventHub Admin Dashboard', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    seedUser('admin');
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function renderAdmin() {
    return render(
      <MemoryRouter initialEntries={['/admin']}>
        <App />
      </MemoryRouter>,
    );
  }

  it('prevents normal users from accessing the admin dashboard', async () => {
    localStorage.clear();
    seedUser('user');
    fetchMock.mockResolvedValueOnce(jsonResponse({ events: [] }, 200));

    renderAdmin();

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: /admin event management/i }),
      ).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole('heading', { name: /^upcoming events$/i, level: 1 }),
    ).toBeInTheDocument();
  });

  it('shows loading state and displays existing events', async () => {
    let resolveFetch!: (value: Response) => void;
    fetchMock.mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      }),
    );

    renderAdmin();

    expect(screen.getByText(/loading events/i)).toBeInTheDocument();

    resolveFetch(jsonResponse({ events: SAMPLE_EVENTS }, 200));

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.queryByText(/loading events/i)).not.toBeInTheDocument();

    const row = screen.getByTestId('admin-event-1');
    expect(within(row).getByText('EVT-101')).toBeInTheDocument();
    expect(within(row).getByText(/city arena/i)).toBeInTheDocument();
    expect(within(row).getByText(/500/)).toBeInTheDocument();
    expect(within(row).getByText(/^25$/)).toBeInTheDocument();
  });

  it('creates a new event converting rupee price to paise and local datetime to UTC', async () => {
    const user = userEvent.setup({ delay: null });
    const localInputValue = '2027-03-15T18:30';
    const expectedUtcIso = new Date(localInputValue).toISOString();

    const createdEvent = {
      id: 2,
      event_code: 'EVT-NEW',
      name: 'Spring Jazz Gala',
      venue: 'Opera House',
      category: 'concert',
      date_time: expectedUtcIso,
      ticket_price: 49950,
      seats_available: 80,
    };

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: [] }, 200))
      .mockResolvedValueOnce(jsonResponse({ event: createdEvent }, 201))
      .mockResolvedValueOnce(jsonResponse({ events: [createdEvent] }, 200));

    renderAdmin();
    expect(await screen.findByText(/no events/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), 'EVT-NEW');
    await user.type(screen.getByLabelText(/event name/i), 'Spring Jazz Gala');
    await user.type(screen.getByLabelText(/venue/i), 'Opera House');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/date and time/i), localInputValue);
    await user.type(screen.getByLabelText(/ticket price/i), '499.50');
    await user.type(screen.getByLabelText(/available seats/i), '80');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const postCall = fetchMock.mock.calls[1];
    expect(String(postCall[0])).toBe('/api/events');
    expect(postCall[1].method).toBe('POST');
    expect(JSON.parse(postCall[1].body)).toEqual({
      event_code: 'EVT-NEW',
      name: 'Spring Jazz Gala',
      venue: 'Opera House',
      category: 'concert',
      date_time: expectedUtcIso,
      ticket_price: 49950,
      seats_available: 80,
    });

    expect(await screen.findByText('Spring Jazz Gala')).toBeInTheDocument();
  });

  it('rejects invalid event form input without calling the API', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValueOnce(jsonResponse({ events: [] }, 200));

    renderAdmin();
    expect(await screen.findByText(/no events/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), 'EVT-BAD');
    await user.type(screen.getByLabelText(/event name/i), 'Bad Price Event');
    await user.type(screen.getByLabelText(/venue/i), 'Hall A');
    await user.type(screen.getByLabelText(/date and time/i), '2027-04-01T12:00');
    await user.type(screen.getByLabelText(/ticket price/i), '-50');
    await user.type(screen.getByLabelText(/available seats/i), '10');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('displays duplicate event code API error when creation fails', async () => {
    const user = userEvent.setup();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: SAMPLE_EVENTS }, 200))
      .mockResolvedValueOnce(
        jsonResponse(
          { error: 'An event with this event code already exists' },
          409,
        ),
      );

    renderAdmin();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), 'EVT-101');
    await user.type(screen.getByLabelText(/event name/i), 'Duplicate Show');
    await user.type(screen.getByLabelText(/venue/i), 'Hall B');
    await user.type(screen.getByLabelText(/date and time/i), '2027-04-01T12:00');
    await user.type(screen.getByLabelText(/ticket price/i), '300');
    await user.type(screen.getByLabelText(/available seats/i), '20');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /already exists/i,
    );
  });

  it('edits an existing event with rupee/paise conversion and refreshes the list', async () => {
    const user = userEvent.setup();
    const updatedEvent = {
      ...SAMPLE_EVENTS[0],
      name: 'Indie Rock Night (Deluxe)',
      ticket_price: 75000,
    };

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: SAMPLE_EVENTS }, 200))
      .mockResolvedValueOnce(jsonResponse({ event: updatedEvent }, 200))
      .mockResolvedValueOnce(jsonResponse({ events: [updatedEvent] }, 200));

    renderAdmin();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('admin-event-1')).getByRole('button', {
        name: /edit/i,
      }),
    );

    const nameInput = screen.getByLabelText(/event name/i);
    const priceInput = screen.getByLabelText(/ticket price/i);
    expect(priceInput).toHaveValue('500.00');

    await user.clear(nameInput);
    await user.type(nameInput, 'Indie Rock Night (Deluxe)');
    await user.clear(priceInput);
    await user.type(priceInput, '750');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const putCall = fetchMock.mock.calls[1];
    expect(String(putCall[0])).toBe('/api/events/1');
    expect(putCall[1].method).toBe('PUT');
    expect(JSON.parse(putCall[1].body)).toMatchObject({
      event_code: 'EVT-101',
      name: 'Indie Rock Night (Deluxe)',
      ticket_price: 75000,
    });

    expect(
      await screen.findByText('Indie Rock Night (Deluxe)'),
    ).toBeInTheDocument();
  });

  it('confirms and deletes an event, and shows error when event has bookings', async () => {
    const user = userEvent.setup();
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: SAMPLE_EVENTS }, 200))
      .mockResolvedValueOnce(
        jsonResponse(
          { error: 'Cannot delete an event that has existing booking records' },
          409,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({ message: 'Event deleted successfully' }, 200),
      )
      .mockResolvedValueOnce(jsonResponse({ events: [] }, 200));

    renderAdmin();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('admin-event-1')).getByRole('button', {
        name: /delete/i,
      }),
    );

    const dialog = screen.getByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: /confirm delete/i }),
    );

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /existing booking records/i,
    );

    await user.click(
      within(dialog).getByRole('button', { name: /confirm delete/i }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });
    expect(await screen.findByText(/no events/i)).toBeInTheDocument();
  });

  it('adds seats to an event with validation and refreshes seat count', async () => {
    const user = userEvent.setup();
    const updatedEvent = { ...SAMPLE_EVENTS[0], seats_available: 75 };

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: SAMPLE_EVENTS }, 200))
      .mockResolvedValueOnce(jsonResponse({ event: updatedEvent }, 200))
      .mockResolvedValueOnce(jsonResponse({ events: [updatedEvent] }, 200));

    renderAdmin();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('admin-event-1')).getByRole('button', {
        name: /add seats/i,
      }),
    );

    const dialog = screen.getByRole('dialog');
    const seatsInput = within(dialog).getByLabelText(/seats to add/i);

    await user.clear(seatsInput);
    await user.type(seatsInput, '0');
    await user.click(
      within(dialog).getByRole('button', { name: /confirm add seats/i }),
    );
    expect(within(dialog).getByRole('alert')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.clear(seatsInput);
    await user.type(seatsInput, '50');
    await user.click(
      within(dialog).getByRole('button', { name: /confirm add seats/i }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const addSeatsCall = fetchMock.mock.calls[1];
    expect(String(addSeatsCall[0])).toBe('/api/events/1/add-seats');
    expect(JSON.parse(addSeatsCall[1].body)).toEqual({ seats: 50 });

    const row = screen.getByTestId('admin-event-1');
    expect(within(row).getByText(/^75$/)).toBeInTheDocument();
  });

  it('omits seats_available when editing only metadata so concurrent customer bookings are not overwritten', async () => {
    const user = userEvent.setup();
    const initialEvent = { ...SAMPLE_EVENTS[0], seats_available: 10 };
    const serverAfterBooking = {
      ...initialEvent,
      name: 'Indie Rock Night (Updated)',
      seats_available: 7,
    };

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: [initialEvent] }, 200))
      .mockResolvedValueOnce(jsonResponse({ event: serverAfterBooking }, 200))
      .mockResolvedValueOnce(jsonResponse({ events: [serverAfterBooking] }, 200));

    renderAdmin();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('admin-event-1')).getByRole('button', {
        name: /edit/i,
      }),
    );

    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Indie Rock Night (Updated)');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const putBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(putBody).not.toHaveProperty('seats_available');
    expect(putBody).not.toHaveProperty('expected_seats_available');
    expect(putBody.name).toBe('Indie Rock Night (Updated)');

    const row = await screen.findByTestId('admin-event-1');
    expect(within(row).getByText('7')).toBeInTheDocument();
  });

  it('sends expected_seats_available on intentional seat edits, handles conflict errors, and lets admin refresh and retry', async () => {
    const user = userEvent.setup();
    const initialEvent = { ...SAMPLE_EVENTS[0], seats_available: 10 };
    const latestFromServer = { ...initialEvent, seats_available: 7 };
    const savedUpdated = { ...latestFromServer, seats_available: 20 };

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ events: [initialEvent] }, 200))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            error:
              'Available seats changed while you were editing this event (latest: 7). Please refresh the event details and try again.',
          },
          409,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ events: [latestFromServer] }, 200))
      .mockResolvedValueOnce(jsonResponse({ event: savedUpdated }, 200))
      .mockResolvedValueOnce(jsonResponse({ events: [savedUpdated] }, 200));

    renderAdmin();
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();

    await user.click(
      within(screen.getByTestId('admin-event-1')).getByRole('button', {
        name: /edit/i,
      }),
    );

    const seatsInput = screen.getByLabelText(/available seats/i);
    await user.clear(seatsInput);
    await user.type(seatsInput, '15');

    await user.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /available seats changed/i,
    );

    const putBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(putBody).toMatchObject({
      seats_available: 15,
      expected_seats_available: 10,
    });

    await user.click(
      screen.getByRole('button', { name: /refresh event details/i }),
    );
    await waitFor(() => {
      expect(screen.getByLabelText(/available seats/i)).toHaveValue(7);
    });

    await user.clear(screen.getByLabelText(/available seats/i));
    await user.type(screen.getByLabelText(/available seats/i), '20');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(5);
    });
    expect(JSON.parse(fetchMock.mock.calls[3][1].body)).toMatchObject({
      seats_available: 20,
      expected_seats_available: 7,
    });
    expect(
      within(await screen.findByTestId('admin-event-1')).getByText('20'),
    ).toBeInTheDocument();
  });
});
