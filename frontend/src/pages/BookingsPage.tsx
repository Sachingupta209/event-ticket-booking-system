import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cancelUserBooking, fetchMyBookings } from '../api/bookingsApi';
import { ApiError } from '../api/client';
import { BookingCard } from '../components/BookingCard';
import { CancelBookingModal } from '../components/CancelBookingModal';
import { Layout } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { BookingWithEvent } from '../types/event';

export function BookingsPage() {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<BookingWithEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [bookingToCancel, setBookingToCancel] =
    useState<BookingWithEvent | null>(null);

  const loadBookings = useCallback(async () => {
    if (!token) return;

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchMyBookings(token);
      setBookings(data.bookings);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to fetch booking history.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleConfirmCancel(bookingId: number) {
    if (!token) return;

    await cancelUserBooking(token, bookingId);
    const cancelledName = bookingToCancel?.event.name ?? 'event';
    setBookingToCancel(null);
    setSuccessMessage(`Booking for ${cancelledName} was cancelled.`);
    await loadBookings();
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review your confirmed and cancelled ticket reservations.
            </p>
          </div>
          {!isLoading && !error ? (
            <p className="text-sm font-medium text-slate-500">
              {bookings.length}{' '}
              {bookings.length === 1 ? 'booking' : 'bookings'}
            </p>
          ) : null}
        </div>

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
            Loading bookings...
          </div>
        ) : bookings.length === 0 && !error ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              No bookings yet
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore upcoming events and reserve your first tickets.
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 min-h-11"
            >
              Browse upcoming events
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <BookingCard
                key={booking.id}
                booking={booking}
                onCancelClick={(item) => {
                  setSuccessMessage(null);
                  setBookingToCancel(item);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <CancelBookingModal
        booking={bookingToCancel}
        onClose={() => setBookingToCancel(null)}
        onConfirm={handleConfirmCancel}
      />
    </Layout>
  );
}
