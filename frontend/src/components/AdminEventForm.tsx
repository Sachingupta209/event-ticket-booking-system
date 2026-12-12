import { FormEvent, useEffect, useState } from 'react';
import { ApiError } from '../api/client';
import { EventItem, EventMutationPayload } from '../types/event';
import {
  localDateTimeInputToUtcIso,
  paiseToRupeesInput,
  rupeesToPaise,
  utcIsoToLocalDateTimeInput,
} from '../utils/formatters';

interface AdminEventFormProps {
  editingEvent: EventItem | null;
  onSubmit: (
    payload: EventMutationPayload,
    editingId: number | null,
  ) => Promise<void>;
  onCancelEdit: () => void;
  onRefreshEvent?: () => Promise<void>;
}

const CATEGORIES = [
  { value: 'concert', label: 'Concert' },
  { value: 'conference', label: 'Conference' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
];

export function AdminEventForm({
  editingEvent,
  onSubmit,
  onCancelEdit,
  onRefreshEvent,
}: AdminEventFormProps) {
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('concert');
  const [dateTime, setDateTime] = useState('');
  const [priceRupees, setPriceRupees] = useState('');
  const [seatsAvailable, setSeatsAvailable] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isConflict, setIsConflict] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function resetForm() {
    setEventCode('');
    setName('');
    setVenue('');
    setCategory('concert');
    setDateTime('');
    setPriceRupees('');
    setSeatsAvailable('');
    setError(null);
    setIsConflict(false);
  }

  useEffect(() => {
    if (editingEvent) {
      setEventCode(editingEvent.event_code);
      setName(editingEvent.name);
      setVenue(editingEvent.venue);
      setCategory(editingEvent.category);
      setDateTime(utcIsoToLocalDateTimeInput(editingEvent.date_time));
      setPriceRupees(paiseToRupeesInput(editingEvent.ticket_price));
      setSeatsAvailable(String(editingEvent.seats_available));
      setError(null);
      setIsConflict(false);
    } else {
      resetForm();
    }
  }, [editingEvent]);

  async function handleRefreshClick() {
    if (!onRefreshEvent || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefreshEvent();
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedCode = eventCode.trim();
    const trimmedName = name.trim();
    const trimmedVenue = venue.trim();
    const trimmedCategory = category.trim();

    if (!trimmedCode || !trimmedName || !trimmedVenue || !trimmedCategory) {
      setError('Event code, name, venue, and category are required.');
      return;
    }

    const utcIso = localDateTimeInputToUtcIso(dateTime);
    if (!utcIso) {
      setError('Please enter a valid event date and time.');
      return;
    }

    const pricePaise = rupeesToPaise(priceRupees);
    if (pricePaise === null || Number.isNaN(pricePaise) || pricePaise < 0) {
      setError('Ticket price must be a non-negative amount in rupees.');
      return;
    }

    const trimmedSeats = seatsAvailable.trim();
    if (!/^\d+$/.test(trimmedSeats)) {
      setError('Available seats must be a non-negative whole number.');
      return;
    }
    const parsedSeats = Number(trimmedSeats);
    if (!Number.isSafeInteger(parsedSeats) || parsedSeats < 0) {
      setError('Available seats must be a non-negative whole number.');
      return;
    }

    setError(null);
    setIsConflict(false);
    setIsSubmitting(true);
    try {
      const payload: EventMutationPayload = {
        event_code: trimmedCode.toUpperCase(),
        name: trimmedName,
        venue: trimmedVenue,
        category: trimmedCategory.toLowerCase(),
        date_time: utcIso,
        ticket_price: pricePaise,
      };

      if (!editingEvent) {
        payload.seats_available = parsedSeats;
      } else if (parsedSeats !== editingEvent.seats_available) {
        payload.seats_available = parsedSeats;
        payload.expected_seats_available = editingEvent.seats_available;
      }

      await onSubmit(payload, editingEvent ? editingEvent.id : null);
      if (!editingEvent) {
        resetForm();
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setIsConflict(err.status === 409);
      } else {
        setError('Unable to save event right now. Please try again.');
        setIsConflict(false);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="admin-form-heading"
      className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2
          id="admin-form-heading"
          className="text-lg font-bold text-slate-900"
        >
          {editingEvent ? `Edit event: ${editingEvent.event_code}` : 'Create a new event'}
        </h2>
        {editingEvent ? (
          <button
            type="button"
            onClick={onCancelEdit}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-9"
          >
            Cancel edit
          </button>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
        >
          <span>{error}</span>
          {editingEvent && isConflict && onRefreshEvent ? (
            <button
              type="button"
              onClick={() => void handleRefreshClick()}
              disabled={isRefreshing}
              className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60 self-start sm:self-auto min-h-9 shrink-0"
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh event details'}
            </button>
          ) : null}
        </div>
      ) : null}

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="admin-event-code"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Event code
            </label>
            <input
              id="admin-event-code"
              name="event_code"
              type="text"
              value={eventCode}
              onChange={(e) => {
                setEventCode(e.target.value);
                if (error) setError(null);
              }}
              spellCheck={false}
              placeholder="EVT-101"
              required
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="admin-event-name"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Event name
            </label>
            <input
              id="admin-event-name"
              name="name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Indie Rock Night"
              required
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-venue"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Venue
            </label>
            <input
              id="admin-event-venue"
              name="venue"
              type="text"
              value={venue}
              onChange={(e) => {
                setVenue(e.target.value);
                if (error) setError(null);
              }}
              placeholder="City Arena"
              required
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-category"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Category
            </label>
            <select
              id="admin-event-category"
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-event-datetime"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Date and time
            </label>
            <input
              id="admin-event-datetime"
              name="date_time"
              type="datetime-local"
              value={dateTime}
              onChange={(e) => {
                setDateTime(e.target.value);
                if (error) setError(null);
              }}
              required
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-price"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Ticket price (₹)
            </label>
            <input
              id="admin-event-price"
              name="ticket_price"
              type="text"
              inputMode="decimal"
              value={priceRupees}
              onChange={(e) => {
                setPriceRupees(e.target.value);
                if (error) setError(null);
              }}
              placeholder="500.00"
              required
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>

          <div>
            <label
              htmlFor="admin-event-seats"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Available seats
            </label>
            <input
              id="admin-event-seats"
              name="seats_available"
              type="number"
              min={0}
              step={1}
              value={seatsAvailable}
              onChange={(e) => {
                setSeatsAvailable(e.target.value);
                if (error) setError(null);
              }}
              placeholder="100"
              required
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 min-h-11"
          >
            {isSubmitting
              ? 'Saving...'
              : editingEvent
                ? 'Save changes'
                : 'Create event'}
          </button>
        </div>
      </form>
    </section>
  );
}
