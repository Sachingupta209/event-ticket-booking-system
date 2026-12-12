# EventHub Test & Verification Report

**Project:** EventHub — Event Ticket Booking System  
**Repository Commit Tested (Automated Suites):** `429563b` (`main`)  
**Verification Date:** `2026-12-12` (`Asia/Calcutta`, UTC+05:30)

---

## Part A: Automated Test & Coverage Results

All automated tests and V8 code coverage checks were executed on **2026-12-12 at 23:34–23:35 IST** against the real source files without skipping or altering assertions. Verbatim command outputs are saved in:
- [backend-test-output.txt](./backend-test-output.txt)
- [frontend-test-output.txt](./frontend-test-output.txt)

### 1. Summary Table

| Suite | Directory | Command | Test Files | Total Tests | Passed | Failed | Statements | Branches | Functions | Lines |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Backend (Vitest + Supertest + SQLite)** | `backend/` | `npm run test:coverage` | 11 | 88 | 88 | 0 | 88.35% | 85.63% | 97.89% | 88.35% |
| **Frontend (Vitest + React Testing Library)** | `frontend/` | `npm run test:coverage` | 6 | 38 | 38 | 0 | 93.50% | 80.48% | 90.32% | 93.50% |
| **Combined Total** | — | — | **17** | **126** | **126** | **0** | — | — | — | — |

### 2. Backend Automated Breakdown (`backend/npm run test:coverage`)

- **Run Timestamp:** `2026-12-12 23:34:57` (Duration: `19.72s`)
- **Result:** `11 passed (11)` test files, `88 passed (88)` tests, `0` failed
- **Exclusions (`backend/vitest.config.ts`):** `src/**/*.types.ts` (TypeScript interface-only files)

| Test File | Tests Passed | Scope Covered |
| :--- | :---: | :--- |
| `tests/database.test.ts` | 6 / 6 | File-based SQLite initialization, WAL & FK enforcement, schema constraints, integer-only paise/seats |
| `tests/env.test.ts` | 5 / 5 | `JWT_SECRET`, `PORT`, `DB_PATH`, `JWT_EXPIRES_IN`, and `CORS_ORIGIN` parsing/validation |
| `tests/health.test.ts` | 4 / 4 | `GET /api/health`, JSON 404 handler for unknown `/api` routes, CORS origin allow/block behavior |
| `tests/auth.test.ts` | 11 / 11 | Registration, login, duplicate email `409`, bcrypt hashing & 72-byte limit, blocking admin self-registration |
| `tests/authMiddleware.test.ts` | 6 / 6 | JWT Bearer verification, invalid/expired/missing tokens (`401`), role-based admin guard (`403`) |
| `tests/seedAdmin.test.ts` | 4 / 4 | Env-based admin seeding, idempotency, refusing to promote existing normal users |
| `tests/events.test.ts` | 12 / 12 | Event CRUD, admin-only writes, unique `event_code`, UTC filtering, booking-history delete protection |
| `tests/eventsSearch.test.ts` | 11 / 11 | Case-insensitive search, category, UTC date ranges, paise price ranges, combined filters |
| `tests/eventsConcurrency.test.ts` | 6 / 6 | Preserving seats on metadata edits, atomic `expected_seats_available` conflict guard (`409`), `Promise.all` booking races |
| `tests/bookings.test.ts` | 12 / 12 | Atomic ticket booking, overbooking prevention, sold-out/past rejections, concurrent bookings, `add-seats` |
| `tests/bookingsHistoryCancel.test.ts` | 11 / 11 | Personal booking history, original price preservation, owner-only cancellation, seat restoration, double-cancel prevention |

- **Backend Overall Coverage (`All files`):** Statements `88.35%` | Branches `85.63%` | Functions `97.89%` | Lines `88.35%`  
  *(Note: CLI entrypoints `src/server.ts` and `src/db/seedAdminCli.ts` are included in `All files` at `0%` because they bind ports / invoke `process.exit` outside unit imports.)*

### 3. Frontend Automated Breakdown (`frontend/npm run test:coverage`)

- **Run Timestamp:** `2026-12-12 23:35:13` (Duration: `16.74s`)
- **Result:** `6 passed (6)` test files, `38 passed (38)` tests, `0` failed
- **Exclusions (`frontend/vite.config.ts`):** `src/main.tsx`, `src/vite-env.d.ts`, `src/test/**`, `src/types/**`, `src/**/*.test.{ts,tsx}`

| Test File | Tests Passed | Scope Covered |
| :--- | :---: | :--- |
| `src/App.test.tsx` | 1 / 1 | Default unauthenticated sign-in screen render |
| `src/apiClient.test.ts` | 2 / 2 | Relative `/api` dev proxy default and normalized `VITE_API_BASE_URL` production URL building |
| `src/auth.test.tsx` | 11 / 11 | Login, registration, client validation, API error alerts, logout, protected & admin routes |
| `src/dashboard.test.tsx` | 8 / 8 | Upcoming events display, multi-filter search, clear filters, booking modal, rupee/paise math, sold-out/past states |
| `src/bookings.test.tsx` | 6 / 6 | Booking history, original price display, confirmation modal, duplicate-cancel guard, disabled states |
| `src/admin.test.tsx` | 10 / 10 | Admin CRUD, `add-seats`, delete guard errors, omitting unchanged seats, `409` seat conflict refresh & retry |

- **Frontend Overall Coverage (`All files`):** Statements `93.50%` | Branches `80.48%` | Functions `90.32%` | Lines `93.50%`

---

## Part B: Live Browser End-to-End Testing Results

Live end-to-end verification was executed in a real Chromium browser against the running Express + SQLite backend (`http://localhost:4000`, using an isolated temporary SQLite database) and Vite React frontend (`http://localhost:5173`), with **no mocked APIs** and **zero exposed credentials**.

### 1. Full-Stack E2E Workflow Run
- **Verification Window:** `2026-12-12 22:32–22:39 IST` (conducted prior to the subsequent CSS polish `5d6a889`, concurrent-edit guard `026e61a`, and CI/env config commits `848ceb7`)
- **Database Persistence & Restart Check:** Verified both browser reload and a complete backend process restart against the same isolated SQLite file.

| Workflow Area | Checks Executed | Status |
| :--- | :--- | :---: |
| **Authentication & Route Guards** | Unauthenticated `/` redirect to `/login`, seeded admin login (`npm run seed:admin`), logout, user registration, normal user redirect away from `/admin` | **PASS** |
| **Admin Event CRUD & Guards** | Created events (`EVT-E2E-1`, `EVT-E2E-2` with `0` seats, `EVT-E2E-3`), duplicate `event_code` rejection (`HTTP 409`), edited ticket price (`₹500.00` -> `₹600.00`), added `5` seats (`5` -> `10`), deleted unused event (`EVT-E2E-3`), rejected deletion of booked event (`EVT-E2E-1`, `HTTP 409`) | **PASS** |
| **Dashboard Search, Filters & Booking** | Verified `Sold out` disabled button for `0` seats, filtered by query/category/price range & cleared filters, rejected invalid ticket quantities (`0`, `99`), booked `3` tickets (`₹1,800.00`), verified seats decreased (`10` -> `7`) | **PASS** |
| **Booking History & Cancellation** | Viewed confirmed booking on `/bookings` (`3 tickets`, `₹1,800.00`, local date/time), cancelled booking via confirmation dialog, verified `cancelled` status remained in history, verified seats restored (`7` -> `10`) on `/` | **PASS** |
| **Reload & Backend Restart Persistence** | Reloaded `/bookings` and restarted the backend process pointing at the same SQLite DB; confirmed admin events (`EVT-E2E-1` at `₹600.00`/`10` seats, `EVT-E2E-2` at `0` seats) and user `cancelled` booking persisted | **PASS** |
| **Console & Network Health** | `0` console errors; `0` failed or unexpected `HTTP >= 500` requests (only the 2 intentional `HTTP 409` checks above) | **PASS** |

### 2. Responsive Layout Verification (`1280x800` Desktop & `390x844` Mobile)
- **Verification Time:** `2026-12-12 23:01 IST` (after commit `5d6a889`)
- **Checks Executed:** Verified `/` and `/admin` in Chromium across `1280x800` desktop and `390x844` mobile viewports with an isolated SQLite database (`0` console errors, `0` failed requests across `50` recorded requests):
  - Confirmed `#filter-category` and `#admin-event-category` dropdown arrows render inline (`44px` height, no wrapping) on both desktop and mobile.
  - Confirmed `Manage Upcoming Events` table caption spans the full mobile card width (`341.6px × 56.8px`) on a single line.
  - Confirmed zero horizontal overflow on desktop and mobile (`375.2px <= 390px` on mobile).
