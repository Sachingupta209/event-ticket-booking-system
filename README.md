# EventHub – Event Ticket Booking System

EventHub is a full-stack event ticket booking application developed for the Incubyte TDD Kata Assessment.

The application allows users to discover upcoming events, search for events, book tickets, view their booking history and cancel eligible bookings. Administrators can create, update and delete events and manage available seats.

The project follows Test-Driven Development (TDD), a layered architecture, automated testing, Continuous Integration and Docker-based containerization.

## Features

### Customer Features

- User registration and login
- JWT-based authentication
- Browse upcoming events
- Search events by name, venue, category, date and price
- Book available tickets
- View personal booking history
- Cancel eligible bookings
- Responsive desktop and mobile interface

### Administrator Features

- Create new events
- Update existing events
- Delete eligible events
- Manage available seats
- Unique event code validation
- Protection against concurrent seat updates
- Booking history protection

### Engineering Features

- Test-Driven Development using Red-Green-Refactor
- Layered backend architecture
- REST API
- Persistent SQLite database
- Automated backend and frontend testing
- GitHub Actions Continuous Integration
- Docker and Docker Compose support
- Multi-stage Docker builds
- Nginx reverse proxy
- Persistent Docker volume
- Environment-based secret management

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, TypeScript, Tailwind CSS, Vite |
| Backend | Node.js, Express, TypeScript |
| Database | SQLite, better-sqlite3 |
| Authentication | JWT, bcryptjs |
| Backend Testing | Vitest, Supertest |
| Frontend Testing | Vitest, React Testing Library |
| Containerization | Docker, Docker Compose |
| Web Server | Nginx |
| Continuous Integration | GitHub Actions |
| Version Control | Git and GitHub |

## Application Architecture

```text
React Frontend
      |
      v
   REST API
      |
      v
Express Backend
      |
      v
Routes and Controllers
      |
      v
Business Logic / Services
      |
      v
Repository Layer
      |
      v
SQLite Database
```

The application follows a layered architecture that separates API handling, business logic and database operations.

This separation makes the application easier to understand, maintain, extend and test.

## Docker Architecture

```text
              User / Browser
                     |
                     v
          http://localhost:8090
                     |
                     v
       +----------------------------+
       |       Docker Compose       |
       |                            |
       |  +----------------------+  |
       |  | Frontend Container   |  |
       |  | React + Nginx        |  |
       |  | Port: 80             |  |
       |  +----------+-----------+  |
       |             |              |
       |       Private Network      |
       |             |              |
       |  +----------v-----------+  |
       |  | Backend Container    |  |
       |  | Node.js + Express    |  |
       |  | Port: 4000           |  |
       |  +----------+-----------+  |
       |             |              |
       |  +----------v-----------+  |
       |  | Persistent Volume    |  |
       |  | SQLite Database      |  |
       |  +----------------------+  |
       +----------------------------+
```

The frontend and backend run in separate Docker containers.

Nginx serves the production React application and forwards API requests to the backend through a private Docker network.

The SQLite database is stored in a persistent Docker volume, allowing application data to survive container removal and recreation.

## Project Structure

```text
event-ticket-booking-system/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── db/
│   │   ├── middleware/
│   │   ├── modules/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── nginx.conf
│   └── package.json
│
├── docs/
│   └── screenshots/
│
├── reports/
│   ├── backend-test-output.txt
│   ├── frontend-test-output.txt
│   └── test-report.md
│
├── prompts/
│
├── .github/
│   └── workflows/
│
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

## Getting Started

The application can be started using either of the following methods:

- Docker Compose
- Manual local development setup

Docker Compose is recommended for quickly running the complete application.

## Option 1: Running with Docker

### Prerequisites

- Git
- Docker
- Docker Compose

Make sure the Docker engine is running before starting the application.

### Step 1: Clone the Repository

```bash
git clone https://github.com/Sachingupta209/event-ticket-booking-system.git
cd event-ticket-booking-system
```

### Step 2: Configure Environment Variables

Create a `.env` file in the project root using the provided `.env.example` file.

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Linux/macOS:

```bash
cp .env.example .env
```

Set a secure random value for `JWT_SECRET` inside the `.env` file.

```env
JWT_SECRET=replace-with-your-secure-random-secret
```

If Node.js is installed locally, a secure secret can be generated using:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Alternatively, generate the secret using Docker:

```bash
docker run --rm node:24-bookworm-slim node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the generated value into the `.env` file.

Never commit the actual `.env` file to version control.

### Step 3: Build and Start the Application

```bash
docker compose up --build -d
```

This command:

- Builds the frontend Docker image.
- Builds the backend Docker image.
- Creates a private Docker network.
- Creates a persistent SQLite volume.
- Starts the backend container.
- Waits for the backend health check.
- Starts the frontend container.

The first build may take several minutes because Docker needs to download the required images and install dependencies.

### Step 4: Verify Container Status

```bash
docker compose ps
```

The backend container should show a healthy status, and the frontend container should be running.

### Step 5: Open the Application

Application URL:

http://localhost:8090

API health check:

http://localhost:8090/api/health

Expected health check response:

```json
{
  "status": "ok"
}
```

The application is bound to the local machine and is not publicly exposed.

### Step 6: Create an Administrator Account

Docker uses a separate SQLite database. Therefore, an administrator account must be created for the Docker environment.

Windows PowerShell:

```powershell
$adminPassword = Read-Host "Enter a strong admin password"

docker compose exec -e "ADMIN_NAME=Admin User" -e "ADMIN_EMAIL=admin@example.com" -e "ADMIN_PASSWORD=$adminPassword" backend node dist/db/seedAdminCli.js

Remove-Variable adminPassword
```

Linux/macOS using Bash:

```bash
read -r -s -p "Enter a strong admin password: " ADMIN_PASSWORD
echo

docker compose exec \
  -e "ADMIN_NAME=Admin User" \
  -e "ADMIN_EMAIL=admin@example.com" \
  -e "ADMIN_PASSWORD=$ADMIN_PASSWORD" \
  backend node dist/db/seedAdminCli.js

unset ADMIN_PASSWORD
```

Use the following email and the password you selected to log in as an administrator:

```text
Email: admin@example.com
Password: Your chosen password
```

Normal users can register directly through the application's registration page.

No real administrator password is stored in this repository.

### Docker Management Commands

| Command | Purpose |
|---|---|
| `docker compose up --build -d` | Build and start the application |
| `docker compose up -d` | Start existing application images |
| `docker compose ps` | Check container status |
| `docker compose logs -f` | View application logs |
| `docker compose logs backend` | View backend logs |
| `docker compose logs frontend` | View frontend logs |
| `docker compose restart` | Restart application containers |
| `docker compose down` | Stop and remove containers while preserving data |

### Persistent Database Storage

The SQLite database is stored at the following location inside the backend container:

```text
/app/data/app.db
```

The database directory is connected to a named Docker volume.

```text
eventhub_data
```

This ensures that users, events and booking records are preserved when application containers are removed and recreated.

To verify database persistence:

```bash
docker compose down
docker compose up -d
```

Open the application again and verify that previously created records remain available.

**Warning:** Running `docker compose down -v` removes the database volume and permanently deletes the data stored in that volume.

### Docker Verification

The Docker configuration was manually built and tested.

| Verification | Result |
|---|---|
| Backend Docker image build | Passed |
| Frontend Docker image build | Passed |
| Backend health check | Passed |
| Nginx reverse proxy | Passed |
| Administrator authentication | Passed |
| User registration and login | Passed |
| Event creation and management | Passed |
| Event search | Passed |
| Ticket booking | Passed |
| Booking cancellation | Passed |
| Seat restoration | Passed |
| Container removal and recreation | Passed |
| Database persistence | Passed |

These results are based on manual local Docker verification.

## Option 2: Manual Local Development Setup

### Prerequisites

- Node.js 24 recommended
- npm
- Git

### Step 1: Clone the Repository

```bash
git clone https://github.com/Sachingupta209/event-ticket-booking-system.git
cd event-ticket-booking-system
```

### Step 2: Backend Setup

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

Configure the environment variables using `backend/.env.example` as a reference.

```env
PORT=4000
DB_PATH=./data/app.db
JWT_SECRET=replace-with-a-secure-secret
JWT_EXPIRES_IN=1d
CORS_ORIGIN=http://localhost:5173
ADMIN_NAME=Admin User
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-strong-password
```

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Replace the example JWT secret and administrator password with secure values.

Create the administrator account:

```bash
npm run seed:admin
```

Start the backend server:

```bash
npm run dev
```

Backend URL:

http://localhost:4000

Health check:

http://localhost:4000/api/health

### Step 3: Frontend Setup

Open a separate terminal from the project root:

```bash
cd frontend
npm ci
npm run dev
```

Frontend URL:

http://localhost:5173

Register a normal user through the registration page.

Use the seeded administrator credentials to access the Admin Dashboard.

## API Endpoints

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |

### Events

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/events` | Authenticated |
| GET | `/api/events/search` | Authenticated |
| POST | `/api/events` | Admin |
| PUT | `/api/events/:id` | Admin |
| DELETE | `/api/events/:id` | Admin |
| POST | `/api/events/:id/book` | Authenticated |
| POST | `/api/events/:id/add-seats` | Admin |

### Bookings

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/bookings/me` | Authenticated |
| POST | `/api/bookings/:id/cancel` | Booking owner |

### Health Check

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/health` | Public |

Protected endpoints require a valid JWT Bearer token.

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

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
- Events with booking history cannot be deleted.

## Design Decisions

### Layered Architecture

The backend separates routes, controllers, services and repositories.

This separation keeps HTTP handling, business logic and database operations independent and easier to maintain.

### Persistent Database

SQLite was selected because it provides persistent relational database storage without requiring a separate database server.

Docker uses a persistent named volume to preserve the database across container recreation.

### Accurate Price Calculations

Ticket prices are stored as integer paise to avoid floating-point calculation errors.

### Atomic Database Transactions

Booking and cancellation operations use database transactions to prevent inconsistent seat availability.

### Concurrent Seat Management

Concurrent administrative updates are checked to prevent stale seat counts from overwriting newer values.

### Booking History Protection

Events with booking history cannot be deleted because historical booking information must be preserved.

### Administrator Account Management

Administrator accounts are created through environment-based seeding instead of public registration.

This prevents normal users from assigning themselves administrator privileges.

### Docker Containerization

The frontend and backend are packaged separately using multi-stage Docker builds.

The backend production container excludes development dependencies and runs as a non-root user.

Nginx serves the production frontend and forwards API requests to the backend without requiring the backend port to be publicly exposed.

## Test-Driven Development (TDD)

The project follows the Red-Green-Refactor approach.

### Red

Write a failing test for the required behavior before implementing the functionality.

### Green

Implement the functionality required to make the test pass.

### Refactor

Improve the implementation while keeping the tests passing.

```text
Write Failing Test
        |
        v
       RED
        |
        v
Implement Functionality
        |
        v
      GREEN
        |
        v
Improve Code Quality
        |
        v
     REFACTOR
        |
        v
Repeat for Next Requirement
```

The Git commit history documents the development stages, including failing tests, feature implementations and refactoring.

## Testing and Coverage

### Test Results

| Component | Passed Tests | Line Coverage |
|---|---:|---:|
| Backend | 88 | 88.90% |
| Frontend | 38 | 93.50% |
| Total | 126 | - |

### Detailed Coverage

| Coverage Type | Backend | Frontend |
|---|---:|---:|
| Statements | 88.90% | 93.50% |
| Branches | 85.63% | 80.48% |
| Functions | 97.89% | 90.32% |
| Lines | 88.90% | 93.50% |

These results are from the recorded local automated test runs.

### Backend Testing

From the project root:

```bash
cd backend
npm ci
npm test
npm run test:coverage
npm run typecheck
npm run build
```

Backend tests cover authentication, authorization, event management, searching, booking, cancellation, database operations and concurrent seat management.

### Frontend Testing

From the project root:

```bash
cd frontend
npm ci
npm test
npm run test:coverage
npm run typecheck
npm run build
```

Frontend tests cover authentication, protected routes, event browsing, booking functionality, booking history and administrator workflows.

### Test Reports

The generated test results and browser verification report are available below:

- [Backend Test Output](reports/backend-test-output.txt)
- [Frontend Test Output](reports/frontend-test-output.txt)
- [Complete Test Report](reports/test-report.md)

Browser testing covers authentication, event management, ticket booking, cancellation, database persistence and responsive layouts.

Docker functionality was additionally verified through manual local testing.

## Continuous Integration

The project includes a GitHub Actions workflow to automate:

- Dependency installation
- Backend automated testing
- Frontend automated testing
- Code coverage generation
- TypeScript type checking
- Production builds

### CI Workflow

```text
Git Push / Pull Request
          |
          v
Install Dependencies
          |
          v
Run Automated Tests
          |
          v
Generate Coverage Reports
          |
          v
TypeScript Type Checking
          |
          v
Production Builds
          |
          v
CI Result
```

The workflow is available at:

[GitHub Actions CI Workflow](.github/workflows/ci.yml)

View workflow execution results:

[GitHub Actions](https://github.com/Sachingupta209/event-ticket-booking-system/actions)

Continuous Integration is implemented. Automated deployment is not currently configured.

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
- Booking ownership verification
- Administrator-only event management

### Docker Security

The Docker configuration includes:

- Multi-stage Docker builds
- Non-root backend container execution
- Private Docker networking
- Backend port isolation
- Localhost-only frontend port binding
- Environment-based JWT secret configuration
- Docker ignore files to exclude sensitive local files
- Production frontend served through Nginx

Actual environment files and local database files are excluded from version control.

These measures provide a foundation for secure application execution but do not replace a complete production security audit.

## Production Configuration

The application supports production builds and local production-style execution using Docker Compose.

For separate frontend and backend hosting, configure `VITE_API_BASE_URL` before building the frontend and restrict `CORS_ORIGIN` to the intended frontend origin.

The SQLite database requires persistent storage.

The frontend currently stores authentication information in localStorage. This requires care to prevent cross-site scripting vulnerabilities.

A future improvement would be to evaluate secure HTTP-only cookie-based authentication.

The current Docker deployment is local and is not a publicly hosted live application.

## My AI Usage

### AI Tools Used

- Google Antigravity (Gemini)
- ChatGPT (OpenAI)

### How AI Was Used

Google Antigravity was used for project planning, test generation, implementation, refactoring, debugging, code review and browser testing.

ChatGPT was used for understanding the assessment requirements, preparing development prompts, reviewing Antigravity's progress reports, identifying potential issues, troubleshooting local setup and preparing documentation.

ChatGPT also assisted with Docker containerization, including:

- Multi-stage Dockerfile configuration
- Docker Compose configuration
- Nginx reverse proxy configuration
- Persistent SQLite volume configuration
- Environment variable management
- Docker security considerations
- Docker build troubleshooting
- Administrator seeding inside the Docker container
- Manual Docker verification guidance

I implemented the Docker configuration, executed the required commands and manually verified the application functionality and database persistence.

The development process was divided into smaller stages to follow the Red-Green-Refactor approach instead of generating the entire application in a single step.

AI-assisted development is acknowledged through Git co-author trailers.

### AI Conversation Records

The AI conversation records are available in the [prompts](prompts/) directory.

The directory contains:

- Google Antigravity conversation transcript
- ChatGPT conversation links or transcripts

These records document AI assistance during planning, implementation, testing, troubleshooting, documentation and containerization.

### Personal Reflection

[Replace this placeholder with your actual personal reflection before submission. Describe what you learned, how AI helped you, what you personally implemented and verified, and the challenges you faced during development.]

## Future Improvements

- Public live application deployment
- Automated deployment pipeline
- Automated Docker build verification in CI
- Improved authentication token storage
- Additional end-to-end automated tests
- Event pagination for larger datasets
- Email notifications for booking confirmations
- Production monitoring and logging
- Automated database backup and recovery

## Author

**Sachin Gupta**

GitHub: [Sachingupta209](https://github.com/Sachingupta209)

Developed for the Incubyte TDD Kata Assessment.
