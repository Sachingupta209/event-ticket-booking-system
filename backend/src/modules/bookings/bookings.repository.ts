import type Database from 'better-sqlite3';
import { EventRow } from '../events/events.types';
import {
  AddSeatsOutcome,
  BookingRow,
  BookingStatus,
  BookingWithEvent,
  BookTicketsOutcome,
  CancelBookingOutcome,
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
          `INSERT INTO bookings (user_id, event_id, tickets, total_price, status, booked_at)
           VALUES (?, ?, ?, ?, 'confirmed', ?)`,
        )
        .run(userId, eventId, tickets, totalPrice, nowUtcIso);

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

  findByUserIdWithEvent(userId: number): BookingWithEvent[] {
    const rows = this.db
      .prepare(
        `SELECT
           b.id,
           b.user_id,
           b.event_id,
           b.tickets,
           b.total_price,
           b.status,
           b.booked_at,
           b.cancelled_at,
           e.event_code AS event_code,
           e.name AS event_name,
           e.venue AS event_venue,
           e.category AS event_category,
           e.date_time AS event_date_time,
           e.ticket_price AS event_ticket_price
         FROM bookings b
         INNER JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ?
         ORDER BY b.booked_at DESC, b.id DESC`,
      )
      .all(userId) as Array<{
      id: number;
      user_id: number;
      event_id: number;
      tickets: number;
      total_price: number;
      status: BookingStatus;
      booked_at: string;
      cancelled_at: string | null;
      event_code: string;
      event_name: string;
      event_venue: string;
      event_category: string;
      event_date_time: string;
      event_ticket_price: number;
    }>;

    return rows.map((row) => ({
      id: row.id,
      user_id: row.user_id,
      event_id: row.event_id,
      tickets: row.tickets,
      total_price: row.total_price,
      status: row.status,
      booked_at: row.booked_at,
      cancelled_at: row.cancelled_at,
      event: {
        id: row.event_id,
        event_code: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        date_time: row.event_date_time,
        ticket_price: row.event_ticket_price,
      },
    }));
  }

  cancelBookingAtomic(
    bookingId: number,
    userId: number,
    nowUtcIso: string,
  ): CancelBookingOutcome {
    const runTransaction = this.db.transaction((): CancelBookingOutcome => {
      const row = this.db
        .prepare(
          `SELECT
             b.id,
             b.user_id,
             b.event_id,
             b.tickets,
             b.status,
             e.date_time AS event_date_time
           FROM bookings b
           INNER JOIN events e ON e.id = b.event_id
           WHERE b.id = ?`,
        )
        .get(bookingId) as
        | {
            id: number;
            user_id: number;
            event_id: number;
            tickets: number;
            status: BookingStatus;
            event_date_time: string;
          }
        | undefined;

      if (!row) {
        return { status: 'BOOKING_NOT_FOUND' };
      }

      if (row.user_id !== userId) {
        return { status: 'FORBIDDEN' };
      }

      if (row.status === 'cancelled') {
        return { status: 'ALREADY_CANCELLED' };
      }

      if (row.event_date_time <= nowUtcIso) {
        return { status: 'EVENT_ALREADY_STARTED' };
      }

      const updateBooking = this.db
        .prepare(
          `UPDATE bookings
           SET status = 'cancelled',
               cancelled_at = ?
           WHERE id = ? AND status = 'confirmed'`,
        )
        .run(nowUtcIso, bookingId);

      if (updateBooking.changes !== 1) {
        return { status: 'ALREADY_CANCELLED' };
      }

      this.db
        .prepare(
          `UPDATE events
           SET seats_available = seats_available + ?,
               updated_at = datetime('now')
           WHERE id = ?`,
        )
        .run(row.tickets, row.event_id);

      const updated = this.findBookingById(bookingId);
      if (!updated) {
        throw new Error('Failed to retrieve cancelled booking');
      }

      return { status: 'OK', booking: updated };
    });

    return runTransaction.immediate();
  }
}
