import type Database from 'better-sqlite3';
import {
  EventRow,
  EventSearchCriteria,
  UpdateEventOutcome,
  ValidatedEventData,
  ValidatedEventUpdateData,
} from './events.types';

function escapeLikeTerm(term: string): string {
  return term.replace(/[\\%_]/g, '\\$&');
}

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
    return this.searchUpcoming(nowUtcIso, {});
  }

  searchUpcoming(
    nowUtcIso: string,
    criteria: EventSearchCriteria,
  ): EventRow[] {
    const conditions: string[] = ['date_time > ?'];
    const params: Array<string | number> = [nowUtcIso];

    if (criteria.name) {
      conditions.push("LOWER(name) LIKE ? ESCAPE '\\'");
      params.push(`%${escapeLikeTerm(criteria.name.toLowerCase())}%`);
    }

    if (criteria.venue) {
      conditions.push("LOWER(venue) LIKE ? ESCAPE '\\'");
      params.push(`%${escapeLikeTerm(criteria.venue.toLowerCase())}%`);
    }

    if (criteria.category) {
      conditions.push('LOWER(category) = ?');
      params.push(criteria.category.toLowerCase());
    }

    if (criteria.startDate) {
      conditions.push('date_time >= ?');
      params.push(criteria.startDate);
    }

    if (criteria.endDate) {
      conditions.push('date_time <= ?');
      params.push(criteria.endDate);
    }

    if (criteria.minPrice !== undefined) {
      conditions.push('ticket_price >= ?');
      params.push(criteria.minPrice);
    }

    if (criteria.maxPrice !== undefined) {
      conditions.push('ticket_price <= ?');
      params.push(criteria.maxPrice);
    }

    const sql = `
      SELECT ${EVENT_COLUMNS}
      FROM events
      WHERE ${conditions.join(' AND ')}
      ORDER BY date_time ASC, id ASC
    `;

    return this.db.prepare(sql).all(...params) as EventRow[];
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

  updateAtomic(id: number, data: ValidatedEventUpdateData): UpdateEventOutcome {
    const runTransaction = this.db.transaction((): UpdateEventOutcome => {
      const existing = this.findById(id);
      if (!existing) {
        return { status: 'NOT_FOUND' };
      }

      const eventWithCode = this.findByEventCode(data.event_code);
      if (eventWithCode && eventWithCode.id !== id) {
        return { status: 'DUPLICATE_CODE' };
      }

      if (data.seats_available !== undefined) {
        if (
          data.expected_seats_available !== undefined &&
          existing.seats_available !== data.expected_seats_available
        ) {
          return {
            status: 'SEAT_CONFLICT',
            currentSeats: existing.seats_available,
          };
        }

        const whereClause =
          data.expected_seats_available !== undefined
            ? 'WHERE id = ? AND seats_available = ?'
            : 'WHERE id = ?';
        const params =
          data.expected_seats_available !== undefined
            ? [
                data.event_code,
                data.name,
                data.venue,
                data.category,
                data.date_time,
                data.ticket_price,
                data.seats_available,
                id,
                data.expected_seats_available,
              ]
            : [
                data.event_code,
                data.name,
                data.venue,
                data.category,
                data.date_time,
                data.ticket_price,
                data.seats_available,
                id,
              ];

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
             ${whereClause}`,
          )
          .run(...params);

        if (result.changes === 0) {
          return {
            status: 'SEAT_CONFLICT',
            currentSeats: existing.seats_available,
          };
        }
      } else {
        // Omit seats_available so concurrent bookings/cancellations/add-seats are never overwritten.
        const result = this.db
          .prepare(
            `UPDATE events
             SET event_code = ?,
                 name = ?,
                 venue = ?,
                 category = ?,
                 date_time = ?,
                 ticket_price = ?,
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
            id,
          );

        if (result.changes === 0) {
          return { status: 'NOT_FOUND' };
        }
      }

      const updated = this.findById(id);
      if (!updated) {
        return { status: 'NOT_FOUND' };
      }
      return { status: 'UPDATED', event: updated };
    });

    return runTransaction.immediate();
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
