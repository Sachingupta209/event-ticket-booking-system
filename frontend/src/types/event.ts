export interface EventItem {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number; // stored in integer paise
  seats_available: number;
  created_at?: string;
  updated_at?: string;
}

export interface EventSearchFilters {
  name: string;
  venue: string;
  category: string;
  startDate: string; // YYYY-MM-DD in local time
  endDate: string;   // YYYY-MM-DD in local time
  minPrice: string;  // rupees input string
  maxPrice: string;  // rupees input string
}

export interface BookingRecord {
  id: number;
  user_id: number;
  event_id: number;
  tickets: number;
  total_price: number;
  status: 'confirmed' | 'cancelled';
  booked_at: string;
  cancelled_at: string | null;
}

export interface EventsListResponse {
  events: EventItem[];
}

export interface BookEventResponse {
  booking: BookingRecord;
}

export interface BookingEventSummary {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
}

export interface BookingWithEvent extends BookingRecord {
  event: BookingEventSummary;
}

export interface MyBookingsResponse {
  bookings: BookingWithEvent[];
}

export interface CancelBookingResponse {
  booking: BookingRecord;
}

export interface EventMutationPayload {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: number;
  seats_available?: number;
  expected_seats_available?: number;
}

export interface EventResponse {
  event: EventItem;
}
