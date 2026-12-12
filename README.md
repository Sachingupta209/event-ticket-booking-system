# EventHub – Event Ticket Booking System

EventHub is a full-stack event ticket booking application developed for the Incubyte TDD Kata Assessment.

The application allows users to discover upcoming events, search for events, book tickets, view booking history and cancel eligible bookings. Administrators can create, update and delete events and manage available seats.

## Features

### Customer Features

- User registration and login
- JWT-based authentication
- Browse upcoming events
- Search by name, venue, category, date and price
- Book available tickets
- View personal booking history
- Cancel eligible bookings
- Responsive desktop and mobile interface

### Administrator Features

- Create, update and delete events
- Manage available seats
- Unique event code validation
- Protection against concurrent seat updates
- Booking history protection

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | SQLite, better-sqlite3 |
| Authentication | JWT, bcryptjs |
| Testing | Vitest, Supertest, React Testing Library |
| CI/CD | GitHub Actions (Continuous Integration) |
| Version Control | Git and GitHub |

## Architecture

```text
React Frontend
      |
   REST API
      |
Express Backend
      |
Routes and Controllers
      |
Business Logic / Services
      |
Repository Layer
      |
SQLite Database
```

The application follows a layered architecture that separates API handling, business logic and database operations. This makes the code easier to understand, maintain and test.

## Project Structure

```text
event-ticket-booking-system/
├── backend/
├── frontend/
├── docs/
│   └── screenshots/
├── reports/
├── prompts/
├── .github/
│   └── workflows/
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 24 recommended
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Sachingupta209/event-ticket-booking-system.git
cd event-ticket-booking-system
```

### 2. Backend Setup

Install the backend dependencies:

```bash
cd backend
npm ci
```

Create the environment file.

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Linux/macOS:

```bash
cp .env.example .env
```

Configure the environment variables using `.env.example` as a reference. Set a secure JWT secret and administrator credentials.

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Create the administrator account:

```bash
npm run seed:admin
```

Start the backend server:

```bash
npm run dev
```

Backend URL: http://localhost:4000

Health check: http://localhost:4000/api/health

### 3. Frontend Setup

Open a separate terminal from the project root:

```bash
cd frontend
npm ci
npm run dev
```

Frontend URL: http://localhost:5173

Register a normal user through the registration page. Use the seeded administrator credentials to access the Admin Dashboard.

## API Endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/events` | Authenticated |
| GET | `/api/events/search` | Authenticated |
| POST | `/api/events` | Admin |
| PUT | `/api/events/:id` | Admin |
| DELETE | `/api/events/:id` | Admin |
| POST | `/api/events/:id/book` | Authenticated |
| POST | `/api/events/:id/add-seats` | Admin |
| GET | `/api/bookings/me` | Authenticated |
| POST | `/api/bookings/:id/cancel` | Booking owner |

Protected endpoints require a valid JWT Bearer token.

## Business Rules

- Event codes must be unique.
- Ticket quantities must be positive whole numbers.
- Users cannot book more tickets than available seats.
- Past events cannot be booked.
- Invalid booking requests must not change seat availability.
- Booking and cancellation operations use database transactions.
- Cancelled bookings restore available seats.
- Only booking owners can cancel their bookings.
- Bookings cannot be cancelled after the event starts.
- A booking cannot be cancelled more than once.
- Booking records preserve the original total ticket price.
- Only administrators can manage events and available seats.

## Design Decisions

- Ticket prices are stored as integer paise to avoid floating-point calculation errors.
- SQLite provides persistent database storage.
- Events with booking history cannot be deleted to preserve historical records.
- Atomic database transactions prevent inconsistent seat availability.
- Concurrent administrative updates are checked to prevent stale seat counts from overwriting newer values.
- Administrator accounts are created through environment-based seeding instead of public registration.
- The backend separates routes, controllers, services and repositories for better maintainability.

## Test-Driven Development (TDD)

The project follows the Red-Green-Refactor approach.

1. **Red:** Write a failing test for the required behavior.
2. **Green:** Implement the functionality required to pass the test.
3. **Refactor:** Improve the implementation while keeping the tests passing.

The Git commit history documents the development stages, including failing tests, feature implementations and refactoring.

## Testing and Coverage

### Test Results

| Component | Passed Tests | Line Coverage |
|---|---:|---:|
| Backend | 88 | 88.90% |
| Frontend | 38 | 93.50% |
| Total | 126 | - |

These results are from the recorded local test runs.

### Backend Testing

From the project root:

```bash
cd backend
npm test
npm run test:coverage
npm run typecheck
npm run build
```

### Frontend Testing

From the project root:

```bash
cd frontend
npm test
npm run test:coverage
npm run typecheck
npm run build
```

### Test Reports

The generated test results and browser verification report are available below:

- [Backend Test Output](reports/backend-test-output.txt)
- [Frontend Test Output](reports/frontend-test-output.txt)
- [Complete Test Report](reports/test-report.md)

Browser testing covers authentication, event management, ticket booking, cancellation, database persistence and responsive layouts.

## Continuous Integration

The project includes a GitHub Actions workflow to automate:

- Dependency installation
- Backend and frontend testing
- Code coverage generation
- TypeScript type checking
- Production builds

The workflow is available in `.github/workflows/`.

## Application Screenshots

### 1. Login Page

![Login Page](docs/screenshots/01-login.png)

### 2. Registration Page

![Registration Page](docs/screenshots/02-register.png)

### 3. Upcoming Events Dashboard

![Events Dashboard](docs/screenshots/03-events-dashboard.png)

### 4. Search and Filters

![Search and Filters](docs/screenshots/04-search-filters.png)

### 5. Ticket Booking

![Ticket Booking](docs/screenshots/05-ticket-booking.png)

### 6. My Bookings

![My Bookings](docs/screenshots/06-my-bookings.png)

### 7. Cancellation Confirmation

![Cancellation Confirmation](docs/screenshots/07-cancel-booking.png)

### 8. Admin Dashboard

![Admin Dashboard](docs/screenshots/08-admin-dashboard.png)

### 9. Create Event

![Create Event](docs/screenshots/08a-create-event.png)

### 10. Edit Event

![Edit Event](docs/screenshots/08b-edit-event.png)

### 11. Add Seats

![Add Seats](docs/screenshots/08c-add-seats.png)

### 12. Mobile Responsive Interface

| Customer Dashboard | Admin Dashboard |
|---|---|
| <img src="docs/screenshots/09-mobile-dashboard.png" width="320" alt="Mobile Events Dashboard"> | <img src="docs/screenshots/10-mobile-admin.png" width="320" alt="Mobile Admin Dashboard"> |

## Security

The application implements the following security measures:

- Password hashing using bcryptjs
- JWT-based authentication
- Role-based authorization
- Parameterized SQL queries
- Input validation
- Environment-based secret management
- Configurable CORS origins
- Atomic database transactions

Local environment files are excluded from version control.

## Production Configuration

For separate frontend and backend hosting, configure `VITE_API_BASE_URL` before building the frontend and restrict `CORS_ORIGIN` to the intended frontend origin.

The SQLite database requires persistent storage.

The frontend currently stores authentication information in localStorage. This requires care to prevent cross-site scripting vulnerabilities. A future improvement would be to evaluate secure HTTP-only cookie-based authentication.

## My AI Usage

### AI Tools Used

- Google Antigravity (Gemini)
- ChatGPT (OpenAI)

### How AI Was Used

Google Antigravity was used for project planning, test generation, implementation, refactoring, debugging, code review and browser testing.

ChatGPT was used for understanding the assessment requirements, preparing development prompts, reviewing Antigravity's progress reports, identifying potential issues, troubleshooting local setup and preparing documentation.

The development process was divided into smaller stages to follow the Red-Green-Refactor approach instead of generating the entire application in a single step.

AI-assisted development is acknowledged through Git co-author trailers.

### AI Conversation Records

The AI conversation records are available in the [prompts](prompts/) directory.

- Google Antigravity conversation transcript
- ChatGPT conversation links

### Personal Reflection

[Write your actual personal reflection here before submission.]

## Future Improvements

- Live application deployment
- Improved authentication token storage
- Additional end-to-end automated tests
- Event pagination for larger datasets
- Email notifications for booking confirmations

## Author

**Sachin Gupta**

GitHub: [Sachingupta209](https://github.com/Sachingupta209)

Developed for the Incubyte TDD Kata Assessment.
