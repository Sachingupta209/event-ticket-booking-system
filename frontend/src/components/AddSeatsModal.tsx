import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { EventItem } from '../types/event';

interface AddSeatsModalProps {
  event: EventItem | null;
  onClose: () => void;
  onConfirm: (eventId: number, seats: number) => Promise<void>;
}

export function AddSeatsModal({
  event,
  onClose,
  onConfirm,
}: AddSeatsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [seatsText, setSeatsText] = useState('10');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (event) {
      setSeatsText('10');
      setError(null);
      setIsSubmitting(false);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [event]);

  if (!event) {
    return <dialog ref={dialogRef} aria-labelledby={titleId} className="hidden" />;
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!event || isSubmitting) return;

    const trimmed = seatsText.trim();
    if (!/^\d+$/.test(trimmed) || Number(trimmed) < 1) {
      setError('Seats to add must be a whole number of at least 1.');
      return;
    }

    const seats = Number(trimmed);
    setError(null);
    setIsSubmitting(true);
    try {
      await onConfirm(event.id, seats);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to add seats right now.');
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
        Add seats: {event.name}
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Current available seats: {event.seats_available}
      </p>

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
            htmlFor="add-seats-input"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Seats to add
          </label>
          <input
            id="add-seats-input"
            name="seats"
            type="number"
            min={1}
            step={1}
            value={seatsText}
            onChange={(e) => {
              setSeatsText(e.target.value);
              if (error) setError(null);
            }}
            required
            className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/20 min-h-11"
          />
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
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 min-h-11"
          >
            {isSubmitting ? 'Adding...' : 'Confirm add seats'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
