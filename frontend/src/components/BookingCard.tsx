import { BookingWithEvent } from '../types/event';
import {
  formatLocalDateTime,
  formatPaiseToRupees,
  isEventInPast,
} from '../utils/formatters';

interface BookingCardProps {
  booking: BookingWithEvent;
  onCancelClick: (booking: BookingWithEvent) => void;
}

export function BookingCard({ booking, onCancelClick }: BookingCardProps) {
  const eventDate = formatLocalDateTime(booking.event.date_time);
  const bookedDate = formatLocalDateTime(booking.booked_at);
  const isConfirmed = booking.status === 'confirmed';
  const eventStarted = isEventInPast(booking.event.date_time);
  const canCancel = isConfirmed && !eventStarted;

  const statusBadgeClass = isConfirmed
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : 'bg-red-50 text-red-700 ring-red-200';

  const buttonLabel = eventStarted ? 'Event started' : 'Cancel booking';

  return (
    <article
      data-testid={`booking-card-${booking.id}`}
      className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5"
    >
      <div className="space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${statusBadgeClass}`}
          >
            {booking.status}
          </span>
          <span className="font-mono text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
            {booking.event.event_code}
          </span>
          <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded capitalize">
            {booking.event.category}
          </span>
        </div>

        <h2 className="text-lg font-bold text-slate-900">
          {booking.event.name}
        </h2>

        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
          <span>{booking.event.venue}</span>
          <span>
            {eventDate.date}
            {eventDate.time ? ` · ${eventDate.time}` : ''}
          </span>
        </div>

        <p className="text-xs text-slate-500">
          Booked on {bookedDate.date}
          {bookedDate.time ? ` · ${bookedDate.time}` : ''}
        </p>
      </div>

      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 pt-4 sm:pt-0 border-t sm:border-t-0 border-slate-100 shrink-0">
        <div className="sm:text-right">
          <p className="text-lg font-bold text-slate-900">
            {formatPaiseToRupees(booking.total_price)}
          </p>
          <p className="text-xs font-medium text-slate-500">
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
          </p>
        </div>

        <button
          type="button"
          disabled={!canCancel}
          onClick={() => onCancelClick(booking)}
          className="rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-indigo-600 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed min-h-11"
        >
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
