import { useId } from 'react';
import { EventItem } from '../types/event';
import { formatLocalDateTime, formatPaiseToRupees } from '../utils/formatters';

interface AdminEventTableProps {
  events: EventItem[];
  onEdit: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
}

export function AdminEventTable({
  events,
  onEdit,
  onAddSeats,
  onDelete,
}: AdminEventTableProps) {
  const captionId = useId();

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className="admin-table-wrapper rounded-2xl bg-white border border-slate-200 shadow-sm"
    >
      <table className="admin-table text-left text-sm text-slate-700">
        <caption
          id={captionId}
          className="px-5 py-4 text-left text-base font-bold text-slate-900 border-b border-slate-200 bg-white"
        >
          Manage Upcoming Events
        </caption>
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
          <tr>
            <th scope="col" className="px-4 py-3 border-b border-slate-200">
              Event
            </th>
            <th scope="col" className="px-4 py-3 border-b border-slate-200">
              Code
            </th>
            <th scope="col" className="px-4 py-3 border-b border-slate-200">
              Category
            </th>
            <th scope="col" className="px-4 py-3 border-b border-slate-200">
              Venue
            </th>
            <th scope="col" className="px-4 py-3 border-b border-slate-200">
              Date &amp; Time
            </th>
            <th scope="col" className="px-4 py-3 border-b border-slate-200">
              Price
            </th>
            <th scope="col" className="px-4 py-3 border-b border-slate-200">
              Seats
            </th>
            <th scope="col" className="px-4 py-3 border-b border-slate-200">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {events.map((event) => {
            const { date, time } = formatLocalDateTime(event.date_time);
            return (
              <tr
                key={event.id}
                data-testid={`admin-event-${event.id}`}
                className="hover:bg-slate-50/70"
              >
                <th
                  scope="row"
                  className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap"
                >
                  {event.name}
                </th>
                <td className="px-4 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                  {event.event_code}
                </td>
                <td className="px-4 py-3.5 capitalize whitespace-nowrap">
                  <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                    {event.category}
                  </span>
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">{event.venue}</td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  {date}
                  {time ? ` · ${time}` : ''}
                </td>
                <td className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                  {formatPaiseToRupees(event.ticket_price)}
                </td>
                <td className="px-4 py-3.5 font-medium whitespace-nowrap">
                  {event.seats_available}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(event)}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-9"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddSeats(event)}
                      className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 min-h-9"
                    >
                      Add seats
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(event)}
                      className="rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 min-h-9"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
