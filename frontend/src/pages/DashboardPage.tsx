import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import {
  bookEventTickets,
  fetchUpcomingEvents,
  searchUpcomingEvents,
} from '../api/eventsApi';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { EventItem, EventSearchFilters } from '../types/event';
import { formatPaiseToRupees } from '../utils/formatters';

export function DashboardPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [activeFilters, setActiveFilters] = useState<EventSearchFilters | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const loadEvents = useCallback(
    async (filters: EventSearchFilters | null) => {
      if (!token) return;

      setIsLoading(true);
      setError(null);
      try {
        const data = filters
          ? await searchUpcomingEvents(token, filters)
          : await fetchUpcomingEvents(token);
        setEvents(data.events);
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Failed to load upcoming events.');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void loadEvents(null);
  }, [loadEvents]);

  function handleSearch(filters: EventSearchFilters) {
    setSuccessMessage(null);
    setActiveFilters(filters);
    void loadEvents(filters);
  }

  function handleClearFilters() {
    setSuccessMessage(null);
    setActiveFilters(null);
    void loadEvents(null);
  }

  async function handleConfirmBooking(eventId: number, tickets: number) {
    if (!token) return;

    const result = await bookEventTickets(token, eventId, tickets);
    const bookedEvent = selectedEvent;
    setSelectedEvent(null);
    setSuccessMessage(
      `Booking confirmed for ${bookedEvent?.name ?? 'event'} (${tickets} ${
        tickets === 1 ? 'ticket' : 'tickets'
      } · ${formatPaiseToRupees(result.booking.total_price)}).`,
    );
    await loadEvents(activeFilters);
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Upcoming Events
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Discover live concerts, conferences, sports, and theatre shows.
            </p>
          </div>
          {!isLoading && !error ? (
            <p className="text-sm font-medium text-slate-500">
              {events.length} {events.length === 1 ? 'event' : 'events'} found
            </p>
          ) : null}
        </div>

        <EventFilters
          onSearch={handleSearch}
          onClear={handleClearFilters}
          isLoading={isLoading}
        />

        {successMessage ? (
          <div
            role="status"
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          >
            {successMessage}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        ) : null}

        {isLoading ? (
          <div
            role="status"
            className="rounded-2xl bg-white border border-slate-200 p-10 text-center text-sm font-medium text-slate-600 shadow-sm"
          >
            Loading events...
          </div>
        ) : events.length === 0 && !error ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              No upcoming events found
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Try adjusting or clearing your search filters.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onBookClick={(evt) => {
                  setSuccessMessage(null);
                  setSelectedEvent(evt);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <BookingModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onConfirm={handleConfirmBooking}
      />
    </Layout>
  );
}
