import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { EventItem } from '../types/event';

interface DeleteEventModalProps {
  event: EventItem | null;
  onClose: () => void;
  onConfirm: (eventId: number) => Promise<void>;
}

export function DeleteEventModal({
  event,
  onClose,
  onConfirm,
}: DeleteEventModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (event) {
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

    setError(null);
    setIsSubmitting(true);
    try {
      await onConfirm(event.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to delete event right now.');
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
        Delete event?
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Are you sure you want to delete{' '}
        <span className="font-semibold text-slate-900">{event.name}</span> (
        {event.event_code})? This cannot be undone.
      </p>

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
          Keep event
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-60 min-h-11"
        >
          {isSubmitting ? 'Deleting...' : 'Confirm delete'}
        </button>
      </form>
    </dialog>
  );
}
