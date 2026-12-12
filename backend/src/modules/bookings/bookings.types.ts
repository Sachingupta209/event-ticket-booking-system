import { EventRow } from '../events/events.types';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface BookingRow {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  status: BookingStatus;
  booked_at: string;
  cancelled_at: string | null;
}

export interface BookTicketsInput {
  tickets?: unknown;
}

export interface AddSeatsInput {
  seats?: unknown;
}

export type BookTicketsOutcome =
  | { status: 'EVENT_NOT_FOUND' }
  | { status: 'PAST_EVENT' }
  | { status: 'SOLD_OUT' }
  | { status: 'INSUFFICIENT_SEATS'; available: number }
  | { status: 'OK'; booking: BookingRow };

export type AddSeatsOutcome =
  | { status: 'EVENT_NOT_FOUND' }
  | { status: 'OK'; event: EventRow };

export interface BookingEventSummary {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
}

export interface BookingWithEvent extends BookingRow {
  event: BookingEventSummary;
}

export type CancelBookingOutcome =
  | { status: 'BOOKING_NOT_FOUND' }
  | { status: 'FORBIDDEN' }
  | { status: 'ALREADY_CANCELLED' }
  | { status: 'EVENT_ALREADY_STARTED' }
  | { status: 'OK'; booking: BookingRow };
