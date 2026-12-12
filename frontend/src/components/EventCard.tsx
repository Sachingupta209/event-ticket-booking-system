import { EventItem } from '../types/event';
import {
  formatLocalDateTime,
  formatPaiseToRupees,
  isEventInPast,
} from '../utils/formatters';

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  conference: 'bg-sky-50 text-sky-700 ring-sky-200',
  sports: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  theatre: 'bg-amber-50 text-amber-700 ring-amber-200',
};

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const { date, time } = formatLocalDateTime(event.date_time);
  const past = isEventInPast(event.date_time);
  const soldOut = event.seats_available <= 0;
  const bookingDisabled = past || soldOut;

  const badgeClass =
    CATEGORY_STYLES[event.category.toLowerCase()] ??
    'bg-slate-100 text-slate-700 ring-slate-200';

  const buttonLabel = past
    ? 'Event started'
    : soldOut
      ? 'Sold out'
      : 'Book tickets';

  return (
    <article
      data-testid={`event-card-${event.id}`}
      className="flex flex-col justify-between rounded-2xl bg-white border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow"
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${badgeClass}`}
          >
            {event.category}
          </span>
          <span className="font-mono text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
            {event.event_code}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-bold text-slate-900 leading-snug">
          {event.name}
        </h2>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <svg
              className="h-4 w-4 text-indigo-600 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <dt className="sr-only">Venue</dt>
            <dd className="truncate">{event.venue}</dd>
          </div>

          <div className="flex items-center gap-2">
            <svg
              className="h-4 w-4 text-indigo-600 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            <dt className="sr-only">Date and time</dt>
            <dd>
              {date}
              {time ? ` · ${time}` : ''}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <div>
          <p className="text-lg font-bold text-slate-900">
            {formatPaiseToRupees(event.ticket_price)}
          </p>
          <p
            className={`text-xs font-medium ${
              soldOut ? 'text-red-600' : 'text-slate-500'
            }`}
          >
            {soldOut
              ? '0 seats available'
              : `${event.seats_available} ${
                  event.seats_available === 1 ? 'seat' : 'seats'
                } available`}
          </p>
        </div>

        <button
          type="button"
          disabled={bookingDisabled}
          onClick={() => onBookClick(event)}
          className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed min-h-11"
        >
          {buttonLabel}
        </button>
      </div>
    </article>
  );
}
