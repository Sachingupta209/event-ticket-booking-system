import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import {
  addAdminEventSeats,
  createAdminEvent,
  deleteAdminEvent,
  fetchUpcomingEvents,
  updateAdminEvent,
} from '../api/eventsApi';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { AdminEventForm } from '../components/AdminEventForm';
import { AdminEventTable } from '../components/AdminEventTable';
import { DeleteEventModal } from '../components/DeleteEventModal';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { EventItem, EventMutationPayload } from '../types/event';

export function AdminPage() {
  const { token } = useAuth();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null);
  const [eventForSeats, setEventForSeats] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async (): Promise<EventItem[] | null> => {
    if (!token) return null;

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchUpcomingEvents(token);
      setEvents(data.events);
      return data.events;
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to load events.');
      }
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  async function handleRefreshEditingEvent() {
    const latestEvents = await loadEvents();
    if (!latestEvents || !editingEvent) return;

    const latestMatch = latestEvents.find((evt) => evt.id === editingEvent.id);
    if (latestMatch) {
      setEditingEvent(latestMatch);
    } else {
      setEditingEvent(null);
      setError('This event is no longer available to edit.');
    }
  }

  async function handleSaveEvent(
    payload: EventMutationPayload,
    editingId: number | null,
  ) {
    if (!token) return;

    if (editingId !== null) {
      const res = await updateAdminEvent(token, editingId, payload);
      setEditingEvent(null);
      setSuccessMessage(`Updated event "${res.event.name}".`);
    } else {
      const res = await createAdminEvent(token, payload);
      setSuccessMessage(`Created event "${res.event.name}".`);
    }
    await loadEvents();
  }

  async function handleDeleteConfirm(eventId: number) {
    if (!token) return;

    const deletedName = eventToDelete?.name ?? 'event';
    await deleteAdminEvent(token, eventId);
    setEventToDelete(null);
    if (editingEvent?.id === eventId) {
      setEditingEvent(null);
    }
    setSuccessMessage(`Deleted event "${deletedName}".`);
    await loadEvents();
  }

  async function handleAddSeatsConfirm(eventId: number, seats: number) {
    if (!token) return;

    const res = await addAdminEventSeats(token, eventId, seats);
    setEventForSeats(null);
    setSuccessMessage(
      `Added ${seats} seats to "${res.event.name}" (${res.event.seats_available} available).`,
    );
    await loadEvents();
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Admin Event Management
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create, update, delete events, and manage seat inventory.
            </p>
          </div>
          {editingEvent ? (
            <button
              type="button"
              onClick={() => {
                setEditingEvent(null);
                setSuccessMessage(null);
              }}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 min-h-11 self-start sm:self-auto"
            >
              Create Event
            </button>
          ) : null}
        </div>

        <AdminEventForm
          editingEvent={editingEvent}
          onSubmit={handleSaveEvent}
          onCancelEdit={() => setEditingEvent(null)}
          onRefreshEvent={handleRefreshEditingEvent}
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
              No events available
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Use the form above to create your first upcoming event.
            </p>
          </div>
        ) : (
          <AdminEventTable
            events={events}
            onEdit={(evt) => {
              setSuccessMessage(null);
              setEditingEvent(evt);
            }}
            onAddSeats={(evt) => {
              setSuccessMessage(null);
              setEventForSeats(evt);
            }}
            onDelete={(evt) => {
              setSuccessMessage(null);
              setEventToDelete(evt);
            }}
          />
        )}
      </div>

      <DeleteEventModal
        event={eventToDelete}
        onClose={() => setEventToDelete(null)}
        onConfirm={handleDeleteConfirm}
      />

      <AddSeatsModal
        event={eventForSeats}
        onClose={() => setEventForSeats(null)}
        onConfirm={handleAddSeatsConfirm}
      />
    </Layout>
  );
}
