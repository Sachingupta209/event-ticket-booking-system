import { AppError } from '../../errors/AppError';
import { isPlainObject, parsePositiveIntId } from '../../utils/validation';
import { EventRow } from '../events/events.types';
import { BookingsRepository } from './bookings.repository';
import {
  AddSeatsInput,
  BookingRow,
  BookingWithEvent,
  BookTicketsInput,
} from './bookings.types';

function requirePositiveWholeNumber(value: unknown, fieldLabel: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) {
    throw new AppError(`${fieldLabel} must be a whole number of at least 1`, 400);
  }
  return value;
}

/**
 * Enforces ticket booking and seat replenishment business rules.
 */
export class BookingsService {
  constructor(private readonly bookingsRepository: BookingsRepository) {}

  bookTickets(
    userId: number,
    rawEventId: string,
    input: BookTicketsInput,
  ): BookingRow {
    const eventId = parsePositiveIntId(rawEventId, 'event ID');
    if (!isPlainObject(input)) {
      throw new AppError('Invalid request body', 400);
    }

    const tickets = requirePositiveWholeNumber(input.tickets, 'Ticket count');
    const nowUtcIso = new Date().toISOString();

    const outcome = this.bookingsRepository.bookTicketsAtomic(
      userId,
      eventId,
      tickets,
      nowUtcIso,
    );

    switch (outcome.status) {
      case 'EVENT_NOT_FOUND':
        throw new AppError('Event not found', 404);
      case 'PAST_EVENT':
        throw new AppError('Cannot book tickets for a past event', 409);
      case 'SOLD_OUT':
        throw new AppError('Event is sold out', 409);
      case 'INSUFFICIENT_SEATS':
        throw new AppError(
          `Only ${outcome.available} seat(s) available for this event`,
          409,
        );
      case 'OK':
        return outcome.booking;
    }
  }

  addSeats(rawEventId: string, input: AddSeatsInput): EventRow {
    const eventId = parsePositiveIntId(rawEventId, 'event ID');
    if (!isPlainObject(input)) {
      throw new AppError('Invalid request body', 400);
    }

    const seats = requirePositiveWholeNumber(input.seats, 'Seat count');
    const outcome = this.bookingsRepository.addSeatsAtomic(eventId, seats);

    if (outcome.status === 'EVENT_NOT_FOUND') {
      throw new AppError('Event not found', 404);
    }

    return outcome.event;
  }

  getMyBookings(userId: number): BookingWithEvent[] {
    return this.bookingsRepository.findByUserIdWithEvent(userId);
  }

  cancelBooking(userId: number, rawBookingId: string): BookingRow {
    const bookingId = parsePositiveIntId(rawBookingId, 'booking ID');
    const nowUtcIso = new Date().toISOString();

    const outcome = this.bookingsRepository.cancelBookingAtomic(
      bookingId,
      userId,
      nowUtcIso,
    );

    switch (outcome.status) {
      case 'BOOKING_NOT_FOUND':
        throw new AppError('Booking not found', 404);
      case 'FORBIDDEN':
        throw new AppError('You are not allowed to cancel this booking', 403);
      case 'ALREADY_CANCELLED':
        throw new AppError('Booking has already been cancelled', 409);
      case 'EVENT_ALREADY_STARTED':
        throw new AppError(
          'Cannot cancel a booking after the event has started',
          409,
        );
      case 'OK':
        return outcome.booking;
    }
  }
}
