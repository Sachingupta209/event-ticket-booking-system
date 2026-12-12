import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { initializeDatabase } from '../src/db/database';
import { seedAdmin } from '../src/db/seedAdmin';

const TEST_JWT_SECRET = 'test-events-jwt-secret';

function futureIsoDate(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

function pastIsoDate(hoursAgo: number): string {
  return new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();
}

describe('Events Management API (/api/events)', () => {
  let tempDir: string;
  let db: Database.Database;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let userToken: string;
  let userId: number;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-events-test-'));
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

    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'UserPassword123!',
    });
    userId = registerRes.body.user.id;

    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'UserPassword123!',
    });
    userToken = userLogin.body.token;
  });

  afterEach(() => {
    if (db && db.open) {
      db.close();
    }
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  describe('Authentication & Authorization', () => {
    it('rejects unauthenticated access to all event endpoints', async () => {
      const listRes = await request(app).get('/api/events');
      expect(listRes.status).toBe(401);

      const createRes = await request(app).post('/api/events').send({});
      expect(createRes.status).toBe(401);

      const updateRes = await request(app).put('/api/events/1').send({});
      expect(updateRes.status).toBe(401);

      const deleteRes = await request(app).delete('/api/events/1');
      expect(deleteRes.status).toBe(401);
    });

    it('rejects normal users trying to create, update, or delete events', async () => {
      const createRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          event_code: 'EVT-USER',
          name: 'Unauthorized Event',
          venue: 'Arena',
          category: 'concert',
          date_time: futureIsoDate(24),
          ticket_price: 50000,
          seats_available: 100,
        });
      expect(createRes.status).toBe(403);

      const updateRes = await request(app)
        .put('/api/events/1')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Updated' });
      expect(updateRes.status).toBe(403);

      const deleteRes = await request(app)
        .delete('/api/events/1')
        .set('Authorization', `Bearer ${userToken}`);
      expect(deleteRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('allows an admin to create a new event', async () => {
      const dateTime = futureIsoDate(48);
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-101',
          name: 'Indie Music Night',
          venue: 'Open Air Theatre',
          category: 'concert',
          date_time: dateTime,
          ticket_price: 75000, // 750.00 INR in paise
          seats_available: 200,
        });

      expect(response.status).toBe(201);
      expect(response.body.event).toMatchObject({
        event_code: 'EVT-101',
        name: 'Indie Music Night',
        venue: 'Open Air Theatre',
        category: 'concert',
        date_time: dateTime,
        ticket_price: 75000,
        seats_available: 200,
      });
      expect(response.body.event.id).toBeTypeOf('number');
    });

    it('rejects duplicate event codes on creation', async () => {
      const payload = {
        event_code: 'EVT-DUP',
        name: 'First Event',
        venue: 'Hall A',
        category: 'conference',
        date_time: futureIsoDate(24),
        ticket_price: 50000,
        seats_available: 50,
      };

      const first = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(payload);
      expect(first.status).toBe(201);

      const duplicate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...payload,
          event_code: 'evt-dup',
          name: 'Second Event',
        });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error).toBeTruthy();
    });

    it('rejects invalid event input (missing fields, bad date, negative or fractional price/seats)', async () => {
      const missingFields = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: '',
          name: '',
        });
      expect(missingFields.status).toBe(400);

      const invalidDate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-BAD-DATE',
          name: 'Bad Date Event',
          venue: 'Hall A',
          category: 'sports',
          date_time: 'not-a-valid-date',
          ticket_price: 10000,
          seats_available: 10,
        });
      expect(invalidDate.status).toBe(400);

      const fractionalPrice = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-FRAC-PRICE',
          name: 'Fractional Price',
          venue: 'Hall A',
          category: 'theatre',
          date_time: futureIsoDate(24),
          ticket_price: 199.5,
          seats_available: 10,
        });
      expect(fractionalPrice.status).toBe(400);

      const fractionalSeats = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-FRAC-SEATS',
          name: 'Fractional Seats',
          venue: 'Hall A',
          category: 'theatre',
          date_time: futureIsoDate(24),
          ticket_price: 10000,
          seats_available: 5.5,
        });
      expect(fractionalSeats.status).toBe(400);

      const negativeSeats = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-NEG-SEATS',
          name: 'Negative Seats',
          venue: 'Hall A',
          category: 'theatre',
          date_time: futureIsoDate(24),
          ticket_price: 10000,
          seats_available: -1,
        });
      expect(negativeSeats.status).toBe(400);
    });
  });

  describe('GET /api/events', () => {
    it('returns all upcoming events to logged-in users and excludes past events', async () => {
      // Insert one past event directly in DB to simulate elapsed time
      db.prepare(
        `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        'EVT-PAST',
        'Past Concert',
        'Old Arena',
        'concert',
        pastIsoDate(12),
        30000,
        20,
      );

      const laterDate = futureIsoDate(72);
      const soonerDate = futureIsoDate(12);

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-LATER',
          name: 'Later Conference',
          venue: 'Hall 2',
          category: 'conference',
          date_time: laterDate,
          ticket_price: 100000,
          seats_available: 40,
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-SOONER',
          name: 'Sooner Match',
          venue: 'Stadium',
          category: 'sports',
          date_time: soonerDate,
          ticket_price: 50000,
          seats_available: 100,
        });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body.events)).toBe(true);
      expect(response.body.events).toHaveLength(2);
      expect(response.body.events.map((e: { event_code: string }) => e.event_code)).toEqual([
        'EVT-SOONER',
        'EVT-LATER',
      ]);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows an admin to update an event including keeping its own event code', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-EDIT',
          name: 'Original Name',
          venue: 'Old Venue',
          category: 'theatre',
          date_time: futureIsoDate(24),
          ticket_price: 40000,
          seats_available: 30,
        });
      const eventId = created.body.event.id;
      const newDate = futureIsoDate(96);

      const updated = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-EDIT',
          name: 'Updated Play',
          venue: 'Grand Theatre',
          category: 'theatre',
          date_time: newDate,
          ticket_price: 60000,
          seats_available: 45,
        });

      expect(updated.status).toBe(200);
      expect(updated.body.event).toMatchObject({
        id: eventId,
        event_code: 'EVT-EDIT',
        name: 'Updated Play',
        venue: 'Grand Theatre',
        date_time: newDate,
        ticket_price: 60000,
        seats_available: 45,
      });
    });

    it('rejects updating an event to another existing event code', async () => {
      const first = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-ONE',
          name: 'Event One',
          venue: 'Venue 1',
          category: 'concert',
          date_time: futureIsoDate(24),
          ticket_price: 20000,
          seats_available: 50,
        });
      const second = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-TWO',
          name: 'Event Two',
          venue: 'Venue 2',
          category: 'concert',
          date_time: futureIsoDate(48),
          ticket_price: 25000,
          seats_available: 60,
        });

      const conflict = await request(app)
        .put(`/api/events/${second.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-ONE',
          name: 'Event Two',
          venue: 'Venue 2',
          category: 'concert',
          date_time: futureIsoDate(48),
          ticket_price: 25000,
          seats_available: 60,
        });

      expect(conflict.status).toBe(409);
      expect(conflict.body.error).toBeTruthy();
      expect(first.body.event.event_code).toBe('EVT-ONE');
    });

    it('returns 404 when updating a non-existent event and 400 for invalid id or input', async () => {
      const notFound = await request(app)
        .put('/api/events/99999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-NONE',
          name: 'Missing',
          venue: 'Venue',
          category: 'concert',
          date_time: futureIsoDate(24),
          ticket_price: 10000,
          seats_available: 10,
        });
      expect(notFound.status).toBe(404);

      const badId = await request(app)
        .put('/api/events/abc')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Bad ID' });
      expect(badId.status).toBe(400);

      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-VALID',
          name: 'Valid',
          venue: 'Venue',
          category: 'concert',
          date_time: futureIsoDate(24),
          ticket_price: 10000,
          seats_available: 10,
        });

      const badBody = await request(app)
        .put(`/api/events/${created.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-VALID',
          name: 'Valid',
          venue: 'Venue',
          category: 'concert',
          date_time: futureIsoDate(24),
          ticket_price: -50,
          seats_available: 10,
        });
      expect(badBody.status).toBe(400);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows an admin to delete an event with no bookings', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-DEL',
          name: 'Deletable Event',
          venue: 'Hall C',
          category: 'conference',
          date_time: futureIsoDate(24),
          ticket_price: 15000,
          seats_available: 25,
        });
      const eventId = created.body.event.id;

      const delRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(delRes.status).toBe(200);

      const listRes = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.events).toHaveLength(0);
    });

    it('rejects deleting an event that has existing booking records', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: 'EVT-BOOKED',
          name: 'Booked Event',
          venue: 'Main Hall',
          category: 'concert',
          date_time: futureIsoDate(36),
          ticket_price: 50000,
          seats_available: 10,
        });
      const eventId = created.body.event.id;

      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price)
         VALUES (?, ?, ?, ?)`,
      ).run(userId, eventId, 2, 100000);

      const delRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(delRes.status).toBe(409);
      expect(delRes.body.error).toBeTruthy();

      const stillExists = db
        .prepare('SELECT id FROM events WHERE id = ?')
        .get(eventId) as { id: number } | undefined;
      expect(stillExists).toBeDefined();
    });

    it('returns 404 when deleting a non-existent event and 400 for invalid id', async () => {
      const notFound = await request(app)
        .delete('/api/events/99999')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(notFound.status).toBe(404);

      const badId = await request(app)
        .delete('/api/events/not-a-number')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(badId.status).toBe(400);
    });
  });
});
