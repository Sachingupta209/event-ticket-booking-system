\# EventHub – Event Ticket Booking System



An event ticket booking application developed for the Incubyte TDD Kata assessment. EventHub allows users to discover upcoming events, book tickets, view booking history and cancel eligible bookings. Administrators can manage events and available seats.



\## Features



\### Customer

\- User registration and login

\- JWT-based authentication

\- Browse upcoming events

\- Search by name, venue, category, date and price

\- Book available tickets

\- View personal booking history

\- Cancel eligible bookings

\- Responsive desktop and mobile interface



\### Administrator

\- Create, update and delete events

\- Manage available seats

\- Unique event code validation

\- Protection against concurrent seat updates

\- Booking history protection



\## Technology Stack



| Component | Technology |

|---|---|

| Frontend | React, TypeScript, Tailwind CSS, Vite |

| Backend | Node.js, Express, TypeScript |

| Database | SQLite, better-sqlite3 |

| Authentication | JWT, bcryptjs |

| Testing | Vitest, Supertest, React Testing Library |

| CI | GitHub Actions |

| Version Control | Git |



\## Architecture



```text

React Frontend

&#x20;     |

&#x20;  REST API

&#x20;     |

Express Backend

&#x20;     |

Routes and Controllers

&#x20;     |

Business Logic / Services

&#x20;     |

Repository Layer

&#x20;     |

SQLite Database

```



The application separates API handling, business logic and database operations to improve maintainability and testability.



\## Project Structure



```text

eventhub/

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



\## Local Setup



\### Prerequisites



\- Node.js 24 recommended

\- npm

\- Git



\### Backend Setup



Open a terminal inside the backend folder.



```bash

cd backend

npm ci

```



Copy `.env.example` to `.env`.



Windows PowerShell:



```powershell

Copy-Item .env.example .env

```



Linux/macOS:



```bash

cp .env.example .env

```



Configure the environment variables using `.env.example` as a reference. Set a secure JWT secret and your local administrator credentials.



Generate a JWT secret using:



```bash

node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

```



Create the administrator account:



```bash

npm run seed:admin

```



Start the backend:



```bash

npm run dev

```



Backend URL: http://localhost:4000



Health check: http://localhost:4000/api/health



\### Frontend Setup



Open a separate terminal.



```bash

cd frontend

npm ci

npm run dev

```



Frontend URL: http://localhost:5173



Register a normal user through the registration page. Use the seeded administrator credentials to access the Admin Dashboard.



\## API Endpoints



| Method | Endpoint | Access |

|---|---|---|

| POST | /api/auth/register | Public |

| POST | /api/auth/login | Public |

| GET | /api/events | Authenticated |

| GET | /api/events/search | Authenticated |

| POST | /api/events | Admin |

| PUT | /api/events/:id | Admin |

| DELETE | /api/events/:id | Admin |

| POST | /api/events/:id/book | Authenticated |

| POST | /api/events/:id/add-seats | Admin |

| GET | /api/bookings/me | Authenticated |

| POST | /api/bookings/:id/cancel | Booking owner |



Protected endpoints require a valid JWT Bearer token.



\## Business Rules and Design Decisions



\- Event codes must be unique.

\- Ticket quantities must be positive whole numbers.

\- Users cannot book more tickets than available seats.

\- Past events cannot be booked.

\- Booking and cancellation operations use database transactions to maintain consistent seat counts.

\- Cancelled bookings restore available seats.

\- Only booking owners can cancel their eligible bookings.

\- Ticket prices are stored as integer paise to avoid floating-point calculation errors.

\- Events with booking history cannot be deleted, preserving historical records.

\- Concurrent administrative updates are checked to prevent stale seat counts from overwriting newer values.

\- Administrator accounts are created through environment-based seeding rather than public registration.



\## Test-Driven Development



The project follows the Red-Green-Refactor approach:



1\. Red: Write a failing test for the required behavior.

2\. Green: Implement the functionality required to pass the test.

3\. Refactor: Improve the implementation while keeping tests passing.



The Git commit history documents these development stages.



\## Testing



\### Backend



```bash

cd backend

npm test

npm run test:coverage

npm run typecheck

npm run build

```



\### Frontend



```bash

cd frontend

npm test

npm run test:coverage

npm run typecheck

npm run build

```



\### Test Reports



The generated test results and browser verification report are available in:



\- \[Backend test output](reports/backend-test-output.txt)

\- \[Frontend test output](reports/frontend-test-output.txt)

\- \[Complete test report](reports/test-report.md)



Browser testing covers authentication, event management, ticket booking, cancellation, database persistence and responsive layouts.



\## Continuous Integration



A GitHub Actions workflow is included to automate dependency installation, testing, coverage generation, TypeScript checks and production builds for the backend and frontend.



\## Application Screenshots



\### Login



!\[Login](docs/screenshots/01-login.png)



\### Registration



!\[Registration](docs/screenshots/02-register.png)



\### Upcoming Events



!\[Events Dashboard](docs/screenshots/03-events-dashboard.png)



\### Search and Filters



!\[Search and Filters](docs/screenshots/04-search-filters.png)



\### Ticket Booking



!\[Ticket Booking](docs/screenshots/05-ticket-booking.png)



\### My Bookings



!\[My Bookings](docs/screenshots/06-my-bookings.png)



\### Cancellation Confirmation



!\[Cancellation](docs/screenshots/07-cancel-booking.png)



\### Admin Dashboard



!\[Admin Dashboard](docs/screenshots/08-admin-dashboard.png)



\### Create Event



!\[Create Event](docs/screenshots/08a-create-event.png)



\### Edit Event



!\[Edit Event](docs/screenshots/08b-edit-event.png)



\### Add Seats



!\[Add Seats](docs/screenshots/08c-add-seats.png)



\### Mobile Events Dashboard



<img src="docs/screenshots/09-mobile-dashboard.png" width="320" alt="Mobile Events Dashboard">



\### Mobile Admin Dashboard



<img src="docs/screenshots/10-mobile-admin.png" width="320" alt="Mobile Admin Dashboard">



\## Security



\- Password hashing using bcryptjs

\- JWT-based authentication

\- Role-based authorization

\- Parameterized SQL queries

\- Input validation

\- Environment-based secret management

\- Configurable CORS origins

\- Atomic database transactions



Actual environment files and credentials are excluded from version control.



\## Production Configuration



For separate frontend and backend hosting, configure `VITE\_API\_BASE\_URL` before building the frontend and restrict `CORS\_ORIGIN` to the intended frontend origin.



The SQLite database requires persistent storage. The frontend currently stores authentication information in localStorage, which requires care to prevent cross-site scripting vulnerabilities.



\## My AI Usage



\### AI Tools Used



\- Google Antigravity (Gemini)

\- ChatGPT (OpenAI)



\### How AI Was Used



Google Antigravity was used for project planning, test generation, implementation, refactoring, debugging, code review and browser testing.



ChatGPT was used for understanding the assessment requirements, preparing development prompts, reviewing Antigravity's progress reports, identifying potential issues, troubleshooting local setup and preparing documentation.



AI-assisted development is acknowledged through Git co-author trailers. The original AI conversation records are provided in the `prompts/` directory.



\### Personal Reflection



\[Replace this paragraph with your own reflection about what you learned, which AI suggestions you reviewed, what problems you encountered, and what you would improve in the future.]



\## Author



Sachin Gupta



Developed for the Incubyte TDD Kata Assessment.

