import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { initializeDatabase } from '../src/db/database';
import { seedAdmin } from '../src/db/seedAdmin';

const TEST_JWT_SECRET = 'test-events-concurrency-jwt-secret';

function futureIsoDate(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 60 * 60 * 1000).toISOString();
}

describe('Concurrent Event Editing and Seat Consistency', () => {
  let tempDir: string;
  let db: Database.Database;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(
      path.join(os.tmpdir(), 'event-booking-concurrency-test-'),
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

    await request(app).post('/api/auth/register').send({
      name: 'Customer User',
      email: 'customer@example.com',
      password: 'UserPassword123!',
    });
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'customer@example.com',
      password: 'UserPassword123!',
    });
    userToken = userLogin.body.token;
  });

  afterEach(() => {
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  async function createSampleEvent(seats = 10) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'EVT-CONC-1',
        name: 'Midnight Symphony',
        venue: 'City Arena',
        category: 'concert',
        date_time: futureIsoDate(72),
        ticket_price: 50000,
        seats_available: seats,
      });
    expect(res.status).toBe(201);
    return res.body.event as {
      id: number;
      event_code: string;
      name: string;
      venue: string;
      category: string;
      date_time: string;
      ticket_price: number;
      seats_available: number;
    };
  }

  it('does not reset seats_available when admin updates metadata after a customer books tickets', async () => {
    const event = await createSampleEvent(10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);

    const updateRes = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: event.event_code,
        name: 'Midnight Symphony (Updated)',
        venue: event.venue,
        category: event.category,
        date_time: event.date_time,
        ticket_price: 65000,
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.event).toMatchObject({
      id: event.id,
      name: 'Midnight Symphony (Updated)',
      ticket_price: 65000,
      seats_available: 7,
    });

    const row = db
      .prepare('SELECT seats_available FROM events WHERE id = ?')
      .get(event.id) as { seats_available: number };
    expect(row.seats_available).toBe(7);
  });

  it('rejects stale seat_available overwrite with 409 when expected_seats_available no longer matches after booking', async () => {
    const event = await createSampleEvent(10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });
    expect(bookRes.status).toBe(201);

    const staleUpdate = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: event.event_code,
        name: 'Midnight Symphony (Stale)',
        venue: event.venue,
        category: event.category,
        date_time: event.date_time,
        ticket_price: 55000,
        seats_available: 10,
        expected_seats_available: 10,
      });

    expect(staleUpdate.status).toBe(409);
    expect(staleUpdate.body.error).toMatch(/seat/i);

    const row = db
      .prepare('SELECT name, ticket_price, seats_available FROM events WHERE id = ?')
      .get(event.id) as { name: string; ticket_price: number; seats_available: number };
    expect(row.seats_available).toBe(7);
    expect(row.name).toBe('Midnight Symphony');
    expect(row.ticket_price).toBe(50000);
  });

  it('preserves concurrent add-seats on metadata edits and rejects stale seat overwrites', async () => {
    const event = await createSampleEvent(10);

    const addSeatsRes = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 5 });
    expect(addSeatsRes.status).toBe(200);
    expect(addSeatsRes.body.event.seats_available).toBe(15);

    const staleUpdate = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: event.event_code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        date_time: event.date_time,
        ticket_price: event.ticket_price,
        seats_available: 12,
        expected_seats_available: 10,
      });
    expect(staleUpdate.status).toBe(409);

    const metadataUpdate = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: event.event_code,
        name: 'Midnight Symphony Encore',
        venue: event.venue,
        category: event.category,
        date_time: event.date_time,
        ticket_price: 55000,
      });
    expect(metadataUpdate.status).toBe(200);
    expect(metadataUpdate.body.event.seats_available).toBe(15);
  });

  it('preserves concurrent booking cancellations on metadata edits and rejects stale seat overwrites', async () => {
    const event = await createSampleEvent(10);

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    expect(bookRes.status).toBe(201);
    const bookingId = bookRes.body.booking.id as number;

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);

    const staleUpdate = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: event.event_code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        date_time: event.date_time,
        ticket_price: event.ticket_price,
        seats_available: 8,
        expected_seats_available: 6,
      });
    expect(staleUpdate.status).toBe(409);

    const metadataUpdate = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: event.event_code,
        name: 'Midnight Symphony Reopened',
        venue: event.venue,
        category: event.category,
        date_time: event.date_time,
        ticket_price: 52000,
      });
    expect(metadataUpdate.status).toBe(200);
    expect(metadataUpdate.body.event.seats_available).toBe(10);
  });

  it('allows intentional admin seat updates when expected_seats_available matches and rejects invalid values', async () => {
    const event = await createSampleEvent(10);

    const invalidExpected = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: event.event_code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        date_time: event.date_time,
        ticket_price: event.ticket_price,
        seats_available: 25,
        expected_seats_available: -1,
      });
    expect(invalidExpected.status).toBe(400);

    const validUpdate = await request(app)
      .put(`/api/events/${event.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: event.event_code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        date_time: event.date_time,
        ticket_price: 60000,
        seats_available: 25,
        expected_seats_available: 10,
      });
    expect(validUpdate.status).toBe(200);
    expect(validUpdate.body.event.seats_available).toBe(25);
    expect(validUpdate.body.event.ticket_price).toBe(60000);
  });

  it('prevents lost seat decrements when booking and event edit arrive concurrently', async () => {
    const event = await createSampleEvent(10);

    const [metaEditRes, firstBookRes] = await Promise.all([
      request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: event.event_code,
          name: 'Midnight Symphony Concurrent Meta',
          venue: event.venue,
          category: event.category,
          date_time: event.date_time,
          ticket_price: 58000,
        }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 }),
    ]);

    expect(metaEditRes.status).toBe(200);
    expect(firstBookRes.status).toBe(201);

    let row = db
      .prepare('SELECT seats_available, ticket_price FROM events WHERE id = ?')
      .get(event.id) as { seats_available: number; ticket_price: number };
    expect(row.seats_available).toBe(7);
    expect(row.ticket_price).toBe(58000);

    const [seatEditRes, secondBookRes] = await Promise.all([
      request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          event_code: event.event_code,
          name: 'Midnight Symphony Concurrent Meta',
          venue: event.venue,
          category: event.category,
          date_time: event.date_time,
          ticket_price: 60000,
          seats_available: 15,
          expected_seats_available: 7,
        }),
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 }),
    ]);

    expect(secondBookRes.status).toBe(201);
    expect([200, 409]).toContain(seatEditRes.status);

    row = db
      .prepare('SELECT seats_available FROM events WHERE id = ?')
      .get(event.id) as { seats_available: number };

    if (seatEditRes.status === 200) {
      expect(row.seats_available).toBe(13);
    } else {
      expect(row.seats_available).toBe(5);
    }
  });
});
