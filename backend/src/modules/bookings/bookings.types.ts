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
