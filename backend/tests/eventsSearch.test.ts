import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type Database from 'better-sqlite3';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { initializeDatabase } from '../src/db/database';
import { seedAdmin } from '../src/db/seedAdmin';

const TEST_JWT_SECRET = 'test-events-search-jwt-secret';

function futureIsoDate(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

function pastIsoDate(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

describe('Event Search and Filtering API (GET /api/events/search)', () => {
  let tempDir: string;
  let db: Database.Database;
  let app: ReturnType<typeof createApp>;
  let adminToken: string;
  let userToken: string;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'event-booking-search-test-'));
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
      name: 'Search User',
      email: 'user@example.com',
      password: 'UserPassword123!',
    });
    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@example.com',
      password: 'UserPassword123!',
    });
    userToken = userLogin.body.token;

    const upcomingEvents = [
      {
        event_code: 'EVT-ROCK',
        name: 'Indie Rock Night',
        venue: 'City Arena',
        category: 'concert',
        date_time: futureIsoDate(5),
        ticket_price: 50000, // 500 INR
        seats_available: 100,
      },
      {
        event_code: 'EVT-TECH',
        name: 'Cloud Engineering Summit',
        venue: 'Grand Convention Center',
        category: 'conference',
        date_time: futureIsoDate(15),
        ticket_price: 150000, // 1500 INR
        seats_available: 250,
      },
      {
        event_code: 'EVT-JAZZ',
        name: 'Midnight Jazz Session',
        venue: 'Blue Note Club',
        category: 'concert',
        date_time: futureIsoDate(25),
        ticket_price: 80000, // 800 INR
        seats_available: 60,
      },
      {
        event_code: 'EVT-CRICKET',
        name: 'City Championship Final',
        venue: 'National Stadium',
        category: 'sports',
        date_time: futureIsoDate(10),
        ticket_price: 30000, // 300 INR
        seats_available: 500,
      },
    ];

    for (const evt of upcomingEvents) {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(evt);
    }

    // Past event that matches concert/rock/arena/price filters to verify exclusion
    db.prepare(
      `INSERT INTO events (event_code, name, venue, category, date_time, ticket_price, seats_available)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      'EVT-PAST-ROCK',
      'Retro Rock Night',
      'City Arena',
      'concert',
      pastIsoDate(3),
      50000,
      50,
    );
  });

  afterEach(() => {
    if (db && db.open) {
      db.close();
    }
    if (tempDir && fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });

  it('rejects unauthenticated access to search', async () => {
    const response = await request(app).get('/api/events/search?name=rock');
    expect(response.status).toBe(401);
  });

  it('searches events by name case-insensitively and excludes past events', async () => {
    const response = await request(app)
      .get('/api/events/search')
      .query({ name: 'ROCK' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].event_code).toBe('EVT-ROCK');
  });

  it('searches events by venue case-insensitively', async () => {
    const response = await request(app)
      .get('/api/events/search')
      .query({ venue: 'convention' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].event_code).toBe('EVT-TECH');
  });

  it('filters events by category case-insensitively', async () => {
    const response = await request(app)
      .get('/api/events/search')
      .query({ category: 'CONCERT' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(2);
    expect(
      response.body.events.map((e: { event_code: string }) => e.event_code),
    ).toEqual(['EVT-ROCK', 'EVT-JAZZ']);
  });

  it('filters events by date range (startDate and endDate)', async () => {
    const startDate = futureIsoDate(8);
    const endDate = futureIsoDate(20);

    const response = await request(app)
      .get('/api/events/search')
      .query({ startDate, endDate })
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(
      response.body.events.map((e: { event_code: string }) => e.event_code),
    ).toEqual(['EVT-CRICKET', 'EVT-TECH']);
  });

  it('includes events occurring later on a date-only endDate (YYYY-MM-DD in UTC)', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'EVT-SAME-DAY',
        name: 'Evening Gala',
        venue: 'City Hall',
        category: 'theatre',
        date_time: '2027-06-15T18:30:00.000Z',
        ticket_price: 45000,
        seats_available: 40,
      });

    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        event_code: 'EVT-NEXT-DAY',
        name: 'Morning Expo',
        venue: 'City Hall',
        category: 'conference',
        date_time: '2027-06-16T01:00:00.000Z',
        ticket_price: 45000,
        seats_available: 40,
      });

    const response = await request(app)
      .get('/api/events/search')
      .query({ startDate: '2027-06-15', endDate: '2027-06-15' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(
      response.body.events.map((e: { event_code: string }) => e.event_code),
    ).toEqual(['EVT-SAME-DAY']);
  });

  it('filters events by price range in integer paise (minPrice and maxPrice)', async () => {
    const response = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '40000', maxPrice: '90000' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(
      response.body.events.map((e: { event_code: string }) => e.event_code),
    ).toEqual(['EVT-ROCK', 'EVT-JAZZ']);
  });

  it('supports combining multiple filters together', async () => {
    const response = await request(app)
      .get('/api/events/search')
      .query({
        category: 'concert',
        venue: 'arena',
        minPrice: '40000',
        maxPrice: '60000',
        startDate: futureIsoDate(1),
        endDate: futureIsoDate(10),
      })
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].event_code).toBe('EVT-ROCK');
  });

  it('returns an empty list when no upcoming events match', async () => {
    const response = await request(app)
      .get('/api/events/search')
      .query({ name: 'NonExistentFestival' })
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(200);
    expect(response.body.events).toEqual([]);
  });

  it('rejects invalid date ranges with 400', async () => {
    const invalidDate = await request(app)
      .get('/api/events/search')
      .query({ startDate: 'not-a-date' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(invalidDate.status).toBe(400);

    const invertedRange = await request(app)
      .get('/api/events/search')
      .query({
        startDate: futureIsoDate(20),
        endDate: futureIsoDate(5),
      })
      .set('Authorization', `Bearer ${userToken}`);
    expect(invertedRange.status).toBe(400);
  });

  it('rejects invalid price ranges with 400', async () => {
    const negativeMin = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '-100' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(negativeMin.status).toBe(400);

    const fractionalPrice = await request(app)
      .get('/api/events/search')
      .query({ maxPrice: '500.5' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(fractionalPrice.status).toBe(400);

    const invertedPrice = await request(app)
      .get('/api/events/search')
      .query({ minPrice: '90000', maxPrice: '30000' })
      .set('Authorization', `Bearer ${userToken}`);
    expect(invertedPrice.status).toBe(400);
  });
});
