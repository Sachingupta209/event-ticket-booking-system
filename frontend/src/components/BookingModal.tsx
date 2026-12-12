import { FormEvent, useEffect, useId, useState } from 'react';
import { ApiError } from '../api/client';
import { EventItem } from '../types/event';
import { formatLocalDateTime, formatPaiseToRupees } from '../utils/formatters';
import { ModalDialog } from './ModalDialog';

interface BookingModalProps {
  event: EventItem | null;
  onClose: () => void;
  onConfirm: (eventId: number, tickets: number) => Promise<void>;
}

export function BookingModal({
  event,
  onClose,
  onConfirm,
}: BookingModalProps) {
  const titleId = useId();
  const [ticketCountText, setTicketCountText] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (event) {
      setTicketCountText('1');
      setError(null);
      setIsSubmitting(false);
    }
  }, [event]);

  const parsedTickets = /^\d+$/.test(ticketCountText.trim())
    ? Number(ticketCountText.trim())
    : Number.NaN;
  const validPreviewCount =
    Number.isInteger(parsedTickets) && parsedTickets >= 1 ? parsedTickets : 0;
  const totalPricePaise = (event?.ticket_price ?? 0) * validPreviewCount;
  const eventDate = event ? formatLocalDateTime(event.date_time) : null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event || isSubmitting) return;

    if (!Number.isInteger(parsedTickets) || parsedTickets < 1) {
      setError('Please enter a whole number of at least 1 ticket.');
      return;
    }

    if (parsedTickets > event.seats_available) {
      setError(`Only ${event.seats_available} seat(s) available for this event.`);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await onConfirm(event.id, parsedTickets);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to complete booking right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ModalDialog
      open={Boolean(event)}
      labelledBy={titleId}
      onClose={onClose}
      canClose={!isSubmitting}
    >
      {event && eventDate ? (
        <>
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-mono text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                {event.event_code}
              </span>
              <h1 id={titleId} className="mt-2 text-xl font-bold text-slate-900">
                Book tickets: {event.name}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {event.venue} · {eventDate.date}
                {eventDate.time ? ` · ${eventDate.time}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              aria-label="Close booking dialog"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            >
              ✕
            </button>
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          ) : null}

          <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="booking-tickets-input"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Number of tickets
              </label>
              <input
                id="booking-tickets-input"
                name="tickets"
                type="number"
                min={1}
                max={event.seats_available}
                step={1}
                value={ticketCountText}
                onChange={(e) => {
                  setTicketCountText(e.target.value);
                  if (error) setError(null);
                }}
                required
                className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
              />
              <p className="mt-1.5 text-xs text-slate-500">
                {event.seats_available} seats available ·{' '}
                {formatPaiseToRupees(event.ticket_price)} per ticket
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-600">
                Total price
              </span>
              <span className="text-lg font-bold text-indigo-700">
                {formatPaiseToRupees(totalPricePaise)}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 min-h-11"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60 disabled:cursor-not-allowed min-h-11"
              >
                {isSubmitting ? 'Booking...' : 'Confirm booking'}
              </button>
            </div>
          </form>
        </>
      ) : null}
    </ModalDialog>
  );
}
