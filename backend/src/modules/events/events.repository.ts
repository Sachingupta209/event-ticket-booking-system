import type Database from 'better-sqlite3';
import { EventRow, ValidatedEventData } from './events.types';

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
 * Encapsulates parameterized SQLite queries for event persistence.
 */
export class EventsRepository {
  constructor(private readonly db: Database.Database) {}

  findById(id: number): EventRow | undefined {
    return this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = ?`)
      .get(id) as EventRow | undefined;
  }

  findByEventCode(eventCode: string): EventRow | undefined {
    return this.db
      .prepare(`SELECT ${EVENT_COLUMNS} FROM events WHERE event_code = ?`)
      .get(eventCode) as EventRow | undefined;
  }

  findUpcoming(nowUtcIso: string): EventRow[] {
    return this.db
      .prepare(
        `SELECT ${EVENT_COLUMNS}
         FROM events
         WHERE date_time > ?
         ORDER BY date_time ASC, id ASC`,
      )
      .all(nowUtcIso) as EventRow[];
  }

  create(data: ValidatedEventData): EventRow {
    const result = this.db
      .prepare(
        `INSERT INTO events (
           event_code, name, venue, category, date_time, ticket_price, seats_available
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        data.event_code,
        data.name,
        data.venue,
        data.category,
        data.date_time,
        data.ticket_price,
        data.seats_available,
      );

    const created = this.findById(Number(result.lastInsertRowid));
    if (!created) {
      throw new Error('Failed to retrieve newly created event');
    }
    return created;
  }

  update(id: number, data: ValidatedEventData): EventRow | undefined {
    const result = this.db
      .prepare(
        `UPDATE events
         SET event_code = ?,
             name = ?,
             venue = ?,
             category = ?,
             date_time = ?,
             ticket_price = ?,
             seats_available = ?,
             updated_at = datetime('now')
         WHERE id = ?`,
      )
      .run(
        data.event_code,
        data.name,
        data.venue,
        data.category,
        data.date_time,
        data.ticket_price,
        data.seats_available,
        id,
      );

    if (result.changes === 0) {
      return undefined;
    }

    return this.findById(id);
  }

  hasBookings(eventId: number): boolean {
    const row = this.db
      .prepare(`SELECT 1 AS found FROM bookings WHERE event_id = ? LIMIT 1`)
      .get(eventId) as { found: number } | undefined;
    return row !== undefined;
  }

  delete(id: number): boolean {
    const result = this.db
      .prepare(`DELETE FROM events WHERE id = ?`)
      .run(id);
    return result.changes > 0;
  }
}
