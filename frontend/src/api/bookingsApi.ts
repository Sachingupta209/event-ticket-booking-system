import { CancelBookingResponse, MyBookingsResponse } from '../types/event';
import { apiFetch } from './client';

export function fetchMyBookings(token: string): Promise<MyBookingsResponse> {
  return apiFetch<MyBookingsResponse>('/api/bookings/me', {
    method: 'GET',
    token,
  });
}

export function cancelUserBooking(
  token: string,
  bookingId: number,
): Promise<CancelBookingResponse> {
  return apiFetch<CancelBookingResponse>(`/api/bookings/${bookingId}/cancel`, {
    method: 'POST',
    token,
  });
}
