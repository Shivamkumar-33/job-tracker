# Roleward — Job Application Tracker

Roleward is a full-stack web application that helps job seekers organize, track, and manage their job applications in one place. It provides an interactive dashboard, secure authentication, and personalized application tracking.

**[Live Demo](https://shortlist-job-tracker.onrender.com/)** | **[GitHub Repository](https://github.com/Shivamkumar-33/job-tracker)**

## Demo login

A dedicated reviewer account is required before submission. Use a test-only account with synthetic applications, and add its public demo email and password here after creating and verifying it on the live deployment.

- Email: `<demo-email>`
- Password: `<demo-password>`

## Features

- **Authentication:** Secure registration, login, logout, and automatic session renewal.
- **Application Management:** Create, view, update, and delete job applications.
- **Dashboard:** Total applications and counts by status.
- **Search & Filters:** Search by company or job title and filter by status.
- **Responsive Design:** Mobile, tablet, and desktop support with light and dark modes.
- **Data Privacy:** Each user can access only their own applications.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, React Router, Tailwind CSS, Vite |
| Backend | Node.js, Express.js |
| Database | PostgreSQL, Supabase |
| Authentication | JWT, bcrypt, HttpOnly cookies |
| Validation | Zod |
| State Management | React Context API |
| Testing | Node.js Test Runner, Playwright |
| Deployment | Render |

## Architecture

The application follows a layered full-stack architecture with separate frontend, backend, and database layers.

- **Frontend:** Reusable components, custom hooks, protected routes, and centralized API communication.
- **Backend:** RESTful APIs, controllers, services, middleware, and centralized error handling.
- **Database:** Relational schema, foreign keys, indexes, versioned migrations, and connection pooling.
- **Security:** JWT access tokens, rotating refresh credentials, password hashing, rate limiting, CSRF protection, and restricted database permissions.

## REST API

All endpoints use the `/api` prefix.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register a user |
| POST | `/auth/login` | Sign in |
| POST | `/auth/session` | Restore or renew session |
| GET | `/auth/me` | Get current user |
| POST | `/auth/logout` | Sign out |
| GET | `/applications` | List applications |
| POST | `/applications` | Create an application |
| GET | `/applications/:id` | View an application |
| PUT | `/applications/:id` | Update an application |
| DELETE | `/applications/:id` | Delete an application |
| GET | `/applications/stats` | Get dashboard statistics |
| GET | `/health` | Check API health |

## Getting Started

### Prerequisites

- Node.js 26 or 24.12+
- npm
- PostgreSQL

### Installation

1. Clone the repository.

```bash
git clone https://github.com/Shivamkumar-33/job-tracker.git
cd job-tracker
npm ci
```

2. Create a PostgreSQL database and configure the restricted runtime role using [runtime-role.sql](server/database/runtime-role.sql).

3. Copy `server/.env.example` to `server/.env` and configure the required environment variables.

4. Set `MIGRATION_DATABASE_URL` using the database owner's connection and apply migrations.

```bash
npm run db:setup
```

5. Build and start the application.

```bash
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000).

## Testing

```bash
npm run lint
npm run build
npm test
npm run test:browser
```

Integration and full-stack browser tests require an isolated PostgreSQL test database configured through `TEST_DATABASE_URL`. Browser tests require Chromium, installed using `npx playwright install chromium`.

Tests cover authentication, authorization, CRUD operations, validation, database migrations, and responsive layouts.

## Deployment

The React frontend and Express backend are deployed as a single Render web service, connected to Supabase PostgreSQL.

Deployment configuration is available in [render.yaml](render.yaml).

## Walkthrough video

Pending. The walkthrough will demonstrate registration, login, creating and editing an application, search, status filters, dashboard counts, deletion, and mobile layout.
