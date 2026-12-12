export interface EventRow {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
  created_at: string;
  updated_at: string;
}

export interface EventInput {
  event_code?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  date_time?: unknown;
  ticket_price?: unknown;
  seats_available?: unknown;
  expected_seats_available?: unknown;
}

export interface ValidatedEventData {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available: number;
}

export interface ValidatedEventUpdateData {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available?: number;
  expected_seats_available?: number;
}

export type UpdateEventOutcome =
  | { status: 'UPDATED'; event: EventRow }
  | { status: 'NOT_FOUND' }
  | { status: 'DUPLICATE_CODE' }
  | { status: 'SEAT_CONFLICT'; currentSeats: number };

export interface EventSearchQuery {
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  minPrice?: unknown;
  maxPrice?: unknown;
}

export interface EventSearchCriteria {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: number;
  maxPrice?: number;
}
