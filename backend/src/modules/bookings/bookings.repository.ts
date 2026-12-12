import type Database from 'better-sqlite3';
import { EventRow } from '../events/events.types';
import {
  AddSeatsOutcome,
  BookingRow,
  BookTicketsOutcome,
} from './bookings.types';

const BOOKING_COLUMNS = `
  id,
  user_id,
  event_id,
  tickets,
  total_price,
  status,
  booked_at,
  cancelled_at
`;

const EVENT_COLUMNS = `
  id,
  event_code,
  name,
  venue,
  category,
  date_time,
  ticket_price,
  seats_available,
  created_at,
  updated_at
`;

/**
 * Encapsulates atomic SQLite transactions for ticket bookings and seat updates.
 */
export class BookingsRepository {
  constructor(private readonly db: Database.Database) {}

  findBookingById(id: number): BookingRow | undefined {
    return this.db
      .prepare(`SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = ?`)
      .get(id) as BookingRow | undefined;
  }

  bookTicketsAtomic(
    userId: number,
    eventId: number,
    tickets: number,
    nowUtcIso: string,
  ): BookTicketsOutcome {
    const runTransaction = this.db.transaction((): BookTicketsOutcome => {
      const event = this.db
        .prepare(
          `SELECT id, date_time, ticket_price, seats_available
           FROM events
           WHERE id = ?`,
        )
        .get(eventId) as
        | {
            id: number;
            date_time: string;
            ticket_price: number;
            seats_available: number;
          }
        | undefined;

      if (!event) {
        return { status: 'EVENT_NOT_FOUND' };
      }

      if (event.date_time <= nowUtcIso) {
        return { status: 'PAST_EVENT' };
      }

      if (event.seats_available === 0) {
        return { status: 'SOLD_OUT' };
      }

      if (event.seats_available < tickets) {
        return {
          status: 'INSUFFICIENT_SEATS',
          available: event.seats_available,
        };
      }

      const updateResult = this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available - ?,
               updated_at = datetime('now')
           WHERE id = ? AND seats_available >= ?`,
        )
        .run(tickets, eventId, tickets);

      if (updateResult.changes !== 1) {
        return {
          status: 'INSUFFICIENT_SEATS',
          available: 0,
        };
      }

      const totalPrice = event.ticket_price * tickets;
      if (!Number.isSafeInteger(totalPrice)) {
        throw new Error('Calculated total price exceeds safe integer range');
      }

      const insertResult = this.db
        .prepare(
          `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
           VALUES (?, ?, ?, ?, 'confirmed')`,
        )
        .run(userId, eventId, tickets, totalPrice);

      const booking = this.findBookingById(Number(insertResult.lastInsertRowid));
      if (!booking) {
        throw new Error('Failed to retrieve newly created booking');
      }

      return { status: 'OK', booking };
    });

    return runTransaction.immediate();
  }

  addSeatsAtomic(eventId: number, seats: number): AddSeatsOutcome {
    const runTransaction = this.db.transaction((): AddSeatsOutcome => {
      const updateResult = this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available + ?,
               updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(seats, eventId);

      if (updateResult.changes === 0) {
        return { status: 'EVENT_NOT_FOUND' };
      }

      const event = this.db
        .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ?`)
        .get(eventId) as EventRow | undefined;

      if (!event) {
        return { status: 'EVENT_NOT_FOUND' };
      }

      return { status: 'OK', event };
    });

    return runTransaction.immediate();
  }
}
