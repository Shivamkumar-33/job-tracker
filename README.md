# Roleward | Job Application Tracker

Roleward is a full-stack web application that helps job seekers organize and track their job applications. Users can create an account, manage applications, update their progress, and view application statistics through a responsive dashboard.

Built with React, Node.js, Express, and PostgreSQL.

**[Live Application](https://shortlist-job-tracker.onrender.com/)** | **[GitHub Repository](https://github.com/Shivamkumar-33/job-tracker)** | **[API Health](https://shortlist-job-tracker.onrender.com/api/health)**

## Screenshots

### Landing Page — Light Mode

![Landing Page Light Mode](./screenshot/landing-light.png)

### Landing Page — Dark Mode

![Landing Page Dark Mode](./screenshot/landing-dark.png)

### Application Dashboard

![Application Dashboard](./screenshot/dashboard.png)

### Add Application

![Add Application](./screenshot/add-application.png)

## Demo Login

Use the following demo account to explore the application without registering.

| Field | Credentials |
| --- | --- |
| Email | `demo@roleward.example` |
| Password | `Roleward@Demo2026` |

[Open Login Page](https://shortlist-job-tracker.onrender.com/login)

Please use sample data when testing the shared demo account.

## Features

- User registration, login, and logout.
- Create, view, edit, and delete job applications.
- Track company, role, status, applied date, and notes.
- Search applications by company or job title.
- Filter applications by status.
- Dashboard with total and status-wise application counts.
- Automatic session renewal.
- User-specific application records.
- Form validation, loading indicators, and error handling.
- Responsive layouts with light and dark modes.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, React Router, Tailwind CSS, Vite |
| Backend | Node.js, Express.js |
| Database | PostgreSQL, Supabase |
| Authentication | JWT, bcrypt, HttpOnly cookies |
| Validation | Zod |
| State Management | React Context API |
| API Communication | Axios |
| Testing | Node.js Test Runner, Playwright |
| Deployment | Render |

## Project Structure

```text
job-tracker/
├── client/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── pages/
│       └── services/
├── server/
│   ├── controllers/
│   ├── database/
│   │   └── migrations/
│   ├── middleware/
│   ├── routes/
│   ├── services/
│   ├── validators/
│   ├── tests/
│   └── .env.example
├── shared/
├── screenshot/
│   ├── landing-light.png
│   ├── landing-dark.png
│   ├── dashboard.png
│   └── add-application.png
├── render.yaml
├── package.json
└── README.md
```

The frontend handles user interaction and application state. The backend handles authentication, request validation, business logic, and database operations. Shared constants maintain consistency between the frontend and backend.

![Roleward architecture diagram showing the React frontend, Node.js and Express backend, and PostgreSQL database](./screenshot/image.png)

## Getting Started

### Prerequisites

- Node.js 24.12+ (24.x) or Node.js 26.x
- npm
- PostgreSQL
- Git

### 1. Clone the repository

```bash
git clone https://github.com/Shivamkumar-33/job-tracker.git
cd job-tracker
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure PostgreSQL

Create a PostgreSQL database named `roleward`, or use an existing development database.

Run [runtime-role.sql](server/database/runtime-role.sql) using an account with `CREATEROLE` privileges and configure a password for the restricted `shortlist_runtime` role.

The application uses separate database connections for runtime operations and schema migrations.

### 4. Configure environment variables

Copy `server/.env.example` to `server/.env`.

**Windows PowerShell:**

```powershell
Copy-Item server/.env.example server/.env
```

**Linux or macOS:**

```bash
cp server/.env.example server/.env
```

Configure the required variables:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL for the restricted runtime role |
| `MIGRATION_DATABASE_URL` | Database owner connection URL |
| `JWT_SECRET` | Random secret containing at least 32 characters |
| `FRONTEND_ORIGIN` | Allowed frontend origins |
| `PORT` | Server port, default `3000` |
| `TRUST_PROXY` | Proxy configuration, default `0` locally |

Refer to [server/.env.example](server/.env.example) for the complete configuration.

Do not commit environment files or database credentials.

### 5. Apply database migrations

```bash
npm run db:setup
```

Migrations create and update the database schema, constraints, indexes, and required permissions.

### 6. Build and start the application

```bash
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000).

### Development Mode

Keep the Express server running and open another terminal in the project root.

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Vite forwards API requests to the Express server running on port 3000.

## Database

The application uses PostgreSQL with a relational schema.

| Table | Purpose |
| --- | --- |
| Users | Stores account information and hashed passwords |
| Applications | Stores job application records associated with users |
| Sessions | Maintains authentication session information |

Each application belongs to a user through a foreign key relationship. Application queries are scoped to the authenticated user's ID to prevent unauthorized access to other users' records.

Database schema changes are managed through versioned SQL migrations.

## REST API

All API endpoints use the `/api` prefix.

### Authentication

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Register a new account |
| POST | `/api/auth/login` | Log in |
| POST | `/api/auth/session` | Restore or renew a session |
| GET | `/api/auth/me` | Get the authenticated user |
| POST | `/api/auth/logout` | Log out and revoke the session |

### Applications

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/applications` | List the user's applications |
| POST | `/api/applications` | Create an application |
| GET | `/api/applications/:id` | Get an application |
| PUT | `/api/applications/:id` | Update an application |
| DELETE | `/api/applications/:id` | Delete an application |
| GET | `/api/applications/stats` | Get dashboard statistics |

### Health Check

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Check API and database readiness |

Application endpoints require authentication using a Bearer access token.

### Query Parameters

The application list endpoint supports:

| Parameter | Description |
| --- | --- |
| `search` | Search by company or job title |
| `status` | Filter by application status |
| `sort` | Sort by newest or oldest |
| `page` | Page number |
| `limit` | Number of records per page |

### Example Application Request

```json
{
  "company": "Example Labs",
  "role": "Frontend Developer",
  "status": "Applied",
  "applied_date": "2026-12-15",
  "notes": "Applied through the company careers page."
}
```

Supported status values:

- Saved
- Applied
- Interview
- Offered
- Rejected

A saved application may omit the applied date.

### API Response Format

Successful response:

```json
{
  "success": true,
  "data": {}
}
```

Error response:

```json
{
  "success": false,
  "message": "Error description"
}
```

## Application Architecture

The application follows a layered architecture that separates frontend interaction, request handling, validation, and database operations.

```text
React Form
    ↓
API Client
    ↓
Express Router and Middleware
    ↓
Authentication and Validation
    ↓
Controller
    ↓
PostgreSQL Query
    ↓
JSON Response
    ↓
React UI
```

When a user submits an application, the frontend sends a request to the API. Express authenticates the request, validates the input, and passes the authenticated user's ID to the database operation. The result is returned as JSON and displayed by the frontend.

## Authentication and Security

Passwords are hashed using bcrypt before being stored in PostgreSQL.

After successful registration or login, the server issues a short-lived JWT access token and a separate refresh credential.

- Access tokens are stored in frontend memory.
- Protected requests send the access token through the Authorization header.
- Refresh credentials are stored in HttpOnly cookies.
- Authentication middleware verifies the JWT and active database session.
- Session renewal rotates the refresh credential.
- Logout revokes the session.

Additional security measures include:

- Parameterized PostgreSQL queries.
- Request validation using Zod.
- CSRF protection and origin validation.
- Authentication rate limiting.
- Restricted database permissions.
- Centralized error handling.
- Verified database TLS connections in production.

## Testing

Run lint checks and verify the production build:

```bash
npm run lint
npm run build
```

Install the browser required for Playwright:

```bash
npx playwright install chromium
```

Run mocked frontend browser tests:

```bash
npm run test:browser:mocked
```

For backend integration and full-stack browser tests, configure `TEST_DATABASE_URL` using an isolated, disposable local PostgreSQL cluster with an administrative login. The database name must include `test`.

Run the following commands sequentially:

```bash
npm test
npm run test:browser
```

The test suites cover authentication, session renewal, user isolation, CRUD operations, validation, dashboard statistics, migrations, and responsive layouts.

Do not run integration tests against the production database.

## Deployment

The application is deployed on Render using Supabase PostgreSQL.

The React frontend and Express backend run as a single web service. Express serves the production frontend build and REST API from the same origin.

Deployment configuration is available in [render.yaml](render.yaml).

Production environment variables include the restricted `DATABASE_URL`, `JWT_SECRET`, and `SUPABASE_CA_CERT` when required.

Database migrations are applied separately using the database owner connection.

**Live application:** https://shortlist-job-tracker.onrender.com/

## Repository History

This repository was previously used for an earlier project and was reused for the Roleward assignment in December 2026. Commits before December 11, 2026, belong to the earlier project. The existing Git history has been preserved.

## Walkthrough Video

**Video link:** Pending

The walkthrough covers application functionality, frontend and backend structure, database operations, authentication, request flow, and a resolved development issue.

## Author

**Shivam Kumar**

[GitHub Profile](https://github.com/Shivamkumar-33)
