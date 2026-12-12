import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { initializeDatabase } from '../src/db/database';
import { seedAdmin } from '../src/db/seedAdmin';

const TEST_JWT_SECRET = 'test-bookings-jwt-secret';

function futureIsoDate(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

function pastIsoDate(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
}

describe('Ticket Booking and Seat Management APIs', () => {
  let tempDir: string;
  let db: Database.Database;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let userToken: string;
  let userId: number;
  let secondUserToken: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-book-test-'));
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
    userId = reg1.body.user.id;
    const login1 = await request(app).post('/api/auth/login').send({
      email: 'user1@example.com',
      password: 'UserPassword123!',
    });
    userToken = login1.body.token;

    await request(app).post('/api/auth/register').send({
      name: 'User Two',
      email: 'user2@example.com',
      password: 'UserPassword123!',
    });
    const login2 = await request(app).post('/api/auth/login').send({
      email: 'user2@example.com',
      password: 'UserPassword123!',
    });
    secondUserToken = login2.body.token;
  });

  afterEach(() => {
    if (db && db.open) {
      db.close();
    }
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  async function createUpcomingEvent(overrides: {
    event_code?: string;
    ticket_price?: number;
    seats_available?: number;
    date_time?: string;
  } = {}): Promise<number> {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: overrides.event_code ?? 'EVT-BOOK-1',
        name: 'Summer Concert',
        venue: 'City Stadium',
        category: 'concert',
        date_time: overrides.date_time ?? futureIsoDate(48),
        ticket_price: overrides.ticket_price ?? 25000, // 250 INR in paise
        seats_available: overrides.seats_available ?? 10,
      });
    return res.body.event.id;
  }

  describe('POST /api/events/:id/book', () => {
    it('rejects unauthenticated booking requests with 401', async () => {
      const eventId = await createUpcomingEvent();
      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .send({ tickets: 2 });

      expect(response.status).toBe(401);
    });

    it('books tickets, calculates total price in paise, reduces seats, and saves confirmed booking', async () => {
      const eventId = await createUpcomingEvent({
        ticket_price: 25000,
        seats_available: 10,
      });

      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(response.status).toBe(201);
      expect(response.body.booking).toMatchObject({
        user_id: userId,
        event_id: eventId,
        tickets: 3,
        total_price: 75000,
        status: 'confirmed',
      });
      expect(response.body.booking.id).toBeTypeOf('number');
      expect(response.body.booking.booked_at).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
      );

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(eventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(7);

      const bookingRow = db
        .prepare(
          'SELECT user_id, event_id, tickets, total_price, status, booked_at FROM bookings WHERE id = ?',
        )
        .get(response.body.booking.id) as {
        user_id: number;
        event_id: number;
        tickets: number;
        total_price: number;
        status: string;
        booked_at: string;
      };
      expect(bookingRow).toMatchObject({
        user_id: userId,
        event_id: eventId,
        tickets: 3,
        total_price: 75000,
        status: 'confirmed',
      });
      expect(bookingRow.booked_at).toBeTruthy();
    });

    it('rejects booking more tickets than available without changing seats or creating a booking', async () => {
      const eventId = await createUpcomingEvent({ seats_available: 4 });

      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 5 });

      expect(response.status).toBe(409);
      expect(response.body.error).toBeTruthy();

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(eventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(4);

      const bookingCount = db
        .prepare('SELECT COUNT(*) as count FROM bookings')
        .get() as { count: number };
      expect(bookingCount.count).toBe(0);
    });

    it('rejects booking a sold-out event without changing seats or creating a booking', async () => {
      const eventId = await createUpcomingEvent({ seats_available: 0 });

      const response = await request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(response.status).toBe(409);
      expect(response.body.error).toBeTruthy();

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(eventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(0);

      const bookingCount = db
        .prepare('SELECT COUNT(*) as count FROM bookings')
        .get() as { count: number };
      expect(bookingCount.count).toBe(0);
    });

    it('rejects booking a past event without changing seats or creating a booking', async () => {
      const insertPast = db
        .prepare(
          `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          'EVT-PAST-BOOK',
          'Past Show',
          'Old Theatre',
          'theatre',
          pastIsoDate(4),
          30000,
          15,
        );
      const pastEventId = Number(insertPast.lastInsertRowid);

      const response = await request(app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(409);
      expect(response.body.error).toBeTruthy();

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(pastEventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(15);

      const bookingCount = db
        .prepare('SELECT COUNT(*) as count FROM bookings')
        .get() as { count: number };
      expect(bookingCount.count).toBe(0);
    });

    it('rejects invalid ticket quantities (zero, negative, decimal, non-number) without modifying seats', async () => {
      const eventId = await createUpcomingEvent({ seats_available: 10 });

      for (const badPayload of [
        { tickets: 0 },
        { tickets: -2 },
        { tickets: 1.5 },
        { tickets: '2' },
        {},
      ]) {
        const res = await request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(badPayload);
        expect(res.status).toBe(400);
        expect(res.body.error).toBeTruthy();
      }

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(eventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(10);

      const bookingCount = db
        .prepare('SELECT COUNT(*) as count FROM bookings')
        .get() as { count: number };
      expect(bookingCount.count).toBe(0);
    });

    it('returns 404 when booking a non-existent event and 400 for invalid event ID', async () => {
      const notFound = await request(app)
        .post('/api/events/99999/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(notFound.status).toBe(404);

      const badId = await request(app)
        .post('/api/events/invalid-id/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });
      expect(badId.status).toBe(400);
    });

    it('prevents overbooking under concurrent booking requests', async () => {
      const eventId = await createUpcomingEvent({ seats_available: 3 });

      const [res1, res2] = await Promise.all([
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send({ tickets: 2 }),
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${secondUserToken}`)
          .send({ tickets: 2 }),
      ]);

      const statuses = [res1.status, res2.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(eventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(1);

      const bookingCount = db
        .prepare('SELECT COUNT(*) as count FROM bookings WHERE event_id = ?')
        .get(eventId) as { count: number };
      expect(bookingCount.count).toBe(1);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('rejects unauthenticated requests and normal users trying to add seats', async () => {
      const eventId = await createUpcomingEvent({ seats_available: 10 });

      const unauth = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .send({ seats: 20 });
      expect(unauth.status).toBe(401);

      const normalUser = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 20 });
      expect(normalUser.status).toBe(403);

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(eventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(10);
    });

    it('allows an admin to add seats to an event', async () => {
      const eventId = await createUpcomingEvent({ seats_available: 10 });

      const response = await request(app)
        .post(`/api/events/${eventId}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(response.status).toBe(200);
      expect(response.body.event).toMatchObject({
        id: eventId,
        seats_available: 60,
      });

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(eventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(60);
    });

    it('rejects invalid seat quantities (zero, negative, decimal, non-number)', async () => {
      const eventId = await createUpcomingEvent({ seats_available: 10 });

      for (const badPayload of [
        { seats: 0 },
        { seats: -5 },
        { seats: 2.5 },
        { seats: '10' },
        {},
      ]) {
        const res = await request(app)
          .post(`/api/events/${eventId}/add-seats`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(badPayload);
        expect(res.status).toBe(400);
        expect(res.body.error).toBeTruthy();
      }

      const eventRow = db
        .prepare('SELECT seats_available FROM events WHERE id = ?')
        .get(eventId) as { seats_available: number };
      expect(eventRow.seats_available).toBe(10);
    });

    it('returns 404 when adding seats to a non-existent event and 400 for invalid event ID', async () => {
      const notFound = await request(app)
        .post('/api/events/99999/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });
      expect(notFound.status).toBe(404);

      const badId = await request(app)
        .post('/api/events/not-an-id/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });
      expect(badId.status).toBe(400);
    });
  });
});
