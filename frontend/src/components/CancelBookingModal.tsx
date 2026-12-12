import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { BookingWithEvent } from '../types/event';
import { formatLocalDateTime, formatPaiseToRupees } from '../utils/formatters';

interface CancelBookingModalProps {
  booking: BookingWithEvent | null;
  onClose: () => void;
  onConfirm: (bookingId: number) => Promise<void>;
}

export function CancelBookingModal({
  booking,
  onClose,
  onConfirm,
}: CancelBookingModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (booking) {
      setError(null);
      setIsSubmitting(false);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [booking]);

  if (!booking) {
    return <dialog ref={dialogRef} aria-labelledby={titleId} className="hidden" />;
  }

  const eventDate = formatLocalDateTime(booking.event.date_time);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!booking || isSubmitting) return;

    setError(null);
    setIsSubmitting(true);
    try {
      await onConfirm(booking.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to cancel booking right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!isSubmitting) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl text-slate-900"
    >
      <h1 id={titleId} className="text-xl font-bold text-slate-900">
        Cancel this booking?
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Are you sure you want to cancel your reservation for{' '}
        <span className="font-semibold text-slate-900">
          {booking.event.name}
        </span>
        ?
      </p>

      <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1 text-sm text-slate-600">
        <p className="font-medium text-slate-800">{booking.event.venue}</p>
        <p>
          {eventDate.date}
          {eventDate.time ? ` · ${eventDate.time}` : ''}
        </p>
        <p>
          {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ·{' '}
          {formatPaiseToRupees(booking.total_price)}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          autoFocus
          onClick={onClose}
          disabled={isSubmitting}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 min-h-11"
        >
          Keep booking
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-60 disabled:cursor-not-allowed min-h-11"
        >
          {isSubmitting ? 'Cancelling...' : 'Confirm cancellation'}
        </button>
      </form>
    </dialog>
  );
}
