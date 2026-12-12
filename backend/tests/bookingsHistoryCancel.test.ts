import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { initializeDatabase } from '../src/db/database';
import { seedAdmin } from '../src/db/seedAdmin';

const TEST_JWT_SECRET = 'test-bookings-history-cancel-secret';

function futureIsoDate(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

function pastIsoDate(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
}

describe('Booking History and Cancellation APIs', () => {
  let tempDir: string;
  let db: Database.Database;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let user1Token: string;
  let user1Id: number;
  let user2Token: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'event-booking-history-cancel-test-'),
    );
    db = initializeDatabase(path.join(tempDir, 'test.db'));
    app = createApp({ db, jwtSecret: TEST_JWT_SECRET });

    await seedAdmin(db, {
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'AdminPassword123!',
    });
    adminToken = adminLogin.body.token;

    const reg1 = await request(app).post('/api/auth/register').send({
      name: 'User One',
      email: 'user1@example.com',
      password: 'UserPassword123!',
    });
    user1Id = reg1.body.user.id;
    const login1 = await request(app).post('/api/auth/login').send({
      email: 'user1@example.com',
      password: 'UserPassword123!',
    });
    user1Token = login1.body.token;

    await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'user2@example.com',
      password: 'UserPassword123!',
    });
    const login2 = await request(app).post('/api/auth/login').send({
      email: 'user2@example.com',
      password: 'UserPassword123!',
    });
    user2Token = login2.body.token;
  });

  afterEach(() => {
    if (db && db.open) {
      db.close();
    }
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  async function createEvent(overrides: {
    event_code?: string;
    name?: string;
    ticket_price?: number;
    seats_available?: number;
    date_time?: string;
  } = {}) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: overrides.event_code ?? 'EVT-HIST-1',
        name: overrides.name ?? 'Symphony Live',
        venue: 'Grand Hall',
        category: 'concert',
        date_time: overrides.date_time ?? futureIsoDate(48),
        ticket_price: overrides.ticket_price ?? 40000,
        seats_available: overrides.seats_available ?? 20,
      });
    return res.body.event;
  }

  describe('Authentication', () => {
    it('rejects unauthenticated requests to /api/bookings/me and /api/bookings/:id/cancel', async () => {
      const meRes = await request(app).get('/api/bookings/me');
      expect(meRes.status).toBe(401);

      const cancelRes = await request(app).post('/api/bookings/1/cancel');
      expect(cancelRes.status).toBe(401);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns an empty list when the user has no bookings', async () => {
      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toEqual([]);
    });

    it('returns personal bookings with event details and excludes other users bookings', async () => {
      const event1 = await createEvent({
        event_code: 'EVT-U1',
        name: 'User 1 Concert',
        ticket_price: 25000,
        seats_available: 10,
      });
      const event2 = await createEvent({
        event_code: 'EVT-U2',
        name: 'User 2 Conference',
        ticket_price: 50000,
        seats_available: 10,
      });

      await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 2 });

      await request(app)
        .post(`/api/events/${event2.id}/book`)
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ tickets: 1 });

      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(1);
      expect(response.body.bookings[0]).toMatchObject({
        user_id: user1Id,
        event_id: event1.id,
        tickets: 2,
        total_price: 50000,
        status: 'confirmed',
        event: {
          id: event1.id,
          event_code: 'EVT-U1',
          name: 'User 1 Concert',
          venue: 'Grand Hall',
          category: 'concert',
        },
      });
      expect(response.body.bookings[0].booked_at).toBeTypeOf('string');
    });

    it('preserves original total_price after the event ticket_price changes', async () => {
      const event = await createEvent({
        event_code: 'EVT-PRICE-LOCK',
        name: 'Early Bird Show',
        ticket_price: 30000,
        seats_available: 10,
      });

      await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 3 });

      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: event.event_code,
          name: event.name,
          venue: event.venue,
          category: event.category,
          date_time: event.date_time,
          ticket_price: 80000,
          seats_available: 7,
        });

      const response = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(response.status).toBe(200);
      expect(response.body.bookings).toHaveLength(1);
      expect(response.body.bookings[0].total_price).toBe(90000);
    });

    it('returns both confirmed and cancelled bookings for the user', async () => {
      const event1 = await createEvent({ event_code: 'EVT-CONF', seats_available: 10 });
      const event2 = await createEvent({ event_code: 'EVT-CANC', seats_available: 10 });

      await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 1 });

      const book2 = await request(app)
        .post(`/api/events/${event2.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 2 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${book2.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(cancelRes.status).toBe(200);

      const historyRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.bookings).toHaveLength(2);
      const statuses = historyRes.body.bookings
        .map((b: { status: string }) => b.status)
        .sort();
      expect(statuses).toEqual(['cancelled', 'confirmed']);
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('cancels the user booking and restores booked seats to the event', async () => {
      const event = await createEvent({
        event_code: 'EVT-CANCEL-OK',
        seats_available: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking).toMatchObject({
        id: bookingId,
        status: 'cancelled',
      });
      expect(cancelRes.body.booking.cancelled_at).toBeTypeOf('string');

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(event.id) as { seats_available: number };
      expect(eventRow.seats_available).toBe(10);
    });

    it('prevents cancelling another user booking without changing status or seats', async () => {
      const event = await createEvent({
        event_code: 'EVT-OTHER-USER',
        seats_available: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.booking.id;

      const forbiddenRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user2Token}`);

      expect(forbiddenRes.status).toBe(403);
      expect(forbiddenRes.body.error).toBeTruthy();

      const bookingRow = db
        .prepare('SELECT status FROM bookings WHERE id = ?')
        .get(bookingId) as { status: string };
      expect(bookingRow.status).toBe('confirmed');

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(event.id) as { seats_available: number };
      expect(eventRow.seats_available).toBe(7);
    });

    it('prevents cancelling a booking after the event has started without changing status or seats', async () => {
      const insertPastEvent = db
        .prepare(
          `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          'EVT-STARTED',
          'Started Show',
          'Arena',
          'concert',
          pastIsoDate(1),
          40000,
          5,
        );
      const eventId = Number(insertPastEvent.lastInsertRowid);

      const insertBooking = db
        .prepare(
          `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
           VALUES (?, ?, ?, ?, 'confirmed')`,
        )
        .run(user1Id, eventId, 2, 80000);
      const bookingId = Number(insertBooking.lastInsertRowid);

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);

      expect(cancelRes.status).toBe(409);
      expect(cancelRes.body.error).toBeTruthy();

      const bookingRow = db
        .prepare('SELECT status FROM bookings WHERE id = ?')
        .get(bookingId) as { status: string };
      expect(bookingRow.status).toBe('confirmed');

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(eventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(5);
    });

    it('prevents cancelling the same booking twice and does not double-restore seats', async () => {
      const event = await createEvent({
        event_code: 'EVT-DOUBLE-CANCEL',
        seats_available: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 3 });
      const bookingId = bookRes.body.booking.id;

      const firstCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(firstCancel.status).toBe(200);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${user1Token}`);
      expect(secondCancel.status).toBe(409);
      expect(secondCancel.body.error).toBeTruthy();

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(event.id) as { seats_available: number };
      expect(eventRow.seats_available).toBe(10);
    });

    it('returns 404 when booking is not found and 400 for invalid booking ID', async () => {
      const notFound = await request(app)
        .post('/api/bookings/99999/cancel')
        .set('Authorization', `Bearer ${user1Token}`);
      expect(notFound.status).toBe(404);

      const badId = await request(app)
        .post('/api/bookings/not-an-id/cancel')
        .set('Authorization', `Bearer ${user1Token}`);
      expect(badId.status).toBe(400);
    });

    it('prevents double seat restoration under concurrent cancellation requests', async () => {
      const event = await createEvent({
        event_code: 'EVT-CONCURRENT-CANCEL',
        seats_available: 10,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ tickets: 4 });
      const bookingId = bookRes.body.booking.id;

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${user1Token}`),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${user1Token}`),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(event.id) as { seats_available: number };
      expect(eventRow.seats_available).toBe(10);
    });
  });
});
