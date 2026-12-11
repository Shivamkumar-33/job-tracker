# CareerPilot — Smart Job Application Tracker

CareerPilot gives students, graduates, and job seekers one place to track applications they have entered, manage interviews and follow-ups, and see how their search is progressing.

**Live application and video walkthrough:** Pending deployment and recording. [Walkthrough outline](docs/demo.md)

![CareerPilot dashboard with synthetic applications](docs/careerpilot-dashboard.png)

## Quick start

Use Node.js 26 LTS or the supported Node 24 line in `package.json`, npm, and PostgreSQL. The schema targets PostgreSQL 19 and also runs on the local PostgreSQL 18 instance used for development.

1. Run `npm ci` from the project root.
2. Create empty PostgreSQL databases named `careerpilot` and `careerpilot_test`. Copy `server/.env.example` to `server/.env` and fill in the connection strings. Generate a private JWT secret with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
3. Run `npm run db:setup` once for the empty application database.
4. For a single local URL, build with `npm run build`, start with `npm start`, and visit [http://localhost:3000](http://localhost:3000). Include that origin in `FRONTEND_ORIGIN`.
5. To develop the frontend, keep the backend running and run `npm run dev` in another terminal. Use the URL printed by Vite and include its origin in `FRONTEND_ORIGIN`.

## Features and assignment mapping

| Assignment requirement | Implementation |
| --- | --- |
| Express REST API, JSON parsing, centralized errors, HTTP statuses | [Express app](server/app.js), [routers](server/routes), [error middleware](server/middleware/errors.js) |
| Registration, login, logout, bcrypt and JWT sessions | [Auth controller](server/controllers/authController.js), [session middleware](server/middleware/auth.js) |
| React Router, protected pages, auth Context | [Routes](client/src/App.jsx), [route guard](client/src/components/ProtectedRoute.jsx), [auth state](client/src/context/AuthContext.jsx) |
| Application CRUD, controlled form, validation, ownership | [Application controller](server/controllers/applicationController.js), [Zod rules](server/validators/schemas.js), [shared form](client/src/components/ApplicationForm.jsx) |
| Dashboard counts, company search, status filter, and sorting | [Dashboard](client/src/pages/Dashboard.jsx), [applications page](client/src/pages/Applications.jsx) |
| Kanban and transactional history | [Board](client/src/pages/Kanban.jsx), [controller](server/controllers/applicationController.js), [detail timeline](client/src/pages/ApplicationDetails.jsx) |
| Interview calendar, follow-ups, and analytics | [Interview calendar](client/src/pages/Interviews.jsx), [follow-up center](client/src/pages/FollowUps.jsx), [analytics](client/src/pages/Analytics.jsx) |
| Persistent relational storage and responsive layouts | [PostgreSQL schema](server/database/schema.sql), [styles](client/src/index.css) |
| Tests, API exploration, and demo | [API tests](server/tests/api.test.js), [Postman collection](docs/careerpilot.postman_collection.json), [demo](docs/demo.md) |

## Stack

| Area | Versions pinned in the workspace |
| --- | --- |
| Client | React and React DOM **19.3.1**, React Router **8.5.4**, Vite **8.4.2**, Tailwind CSS **4.3.5**, Axios **1.22.0**, Lucide React **1.90.0**, Recharts **3.11.3**, dnd-kit React **0.5.3** |
| Server | Express **5.3.0**, pg **8.23.1**, bcrypt **6.0.0**, jsonwebtoken **9.0.3**, Zod **4.6.7**, CORS **2.8.6**, Helmet **9.0.0**, cookie-parser **1.4.7**, express-rate-limit **8.7.6** |
| Development | ESLint **10.16.0**, Prettier **3.10.2**, Node test runner, Postman |

## Architecture and data

```mermaid
flowchart LR
  Browser[React pages] --> Axios[Axios]
  Axios --> Proxy[Same-origin API proxy]
  Proxy --> Express[Express routes and middleware]
  Express --> Controller[Controllers and parameterized SQL]
  Controller --> DB[(PostgreSQL)]
  Controller --> Response[JSON response]
  Response --> Browser
```

- `client/` holds the Vite frontend, routes, Context, shared components, and pages.
- `server/` holds Express routes, controllers, validation, PostgreSQL schema, and integration tests.
- `docs/` holds the [architecture and ER diagram](docs/careerpilot-phase-1.md), [API contract](docs/api.md), and walkthrough.

Each user owns applications. Status history, interviews, and follow-ups belong to an application. Account and application deletes cascade through foreign keys. Authentication issues an expiring HttpOnly cookie after registration or password verification. The API restores sessions through `/api/auth/me` and checks the parent application’s owner before reading or writing related data. Cookie writes require an allowed origin and `X-CSRF-Protection: 1`.

## Environment and testing

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Application PostgreSQL connection URL. Use a TLS-verified Neon connection in production. |
| `TEST_DATABASE_URL` | Separate PostgreSQL database for `npm test`. The test creates and drops its own schema. |
| `JWT_SECRET` | Private random signing secret. |
| `FRONTEND_ORIGIN` | Comma-separated exact browser origins, including scheme and port. |
| `PORT`, `TRUST_PROXY` | Server port and trusted proxy hop count. Configure proxy trust for the actual hosting path. |
| `NODE_ENV` | Set to `production` for HTTPS deployment and Secure cookies. |
| `API_PROXY_TARGET` | Optional client dev proxy destination. Defaults to `http://127.0.0.1:3000`. |

Run `npm test`, `npm run lint`, and `npm run build` from the root. Test registration, session refresh, status moves, date entry, and the sidebar at desktop and phone widths. Use the [Postman collection](docs/careerpilot.postman_collection.json) for manual API checks.

## Deploy

1. Create a Neon PostgreSQL project, apply [the schema](server/database/schema.sql) to its application database, and configure a verified TLS connection string for Render. Protect credentials in Render’s environment settings.
2. Connect the repository to a Render web service. Use the repository root, `npm ci` as the build command, `npm start` as the start command, and `/api/health` as the health-check path. Set Node 26, `NODE_ENV=production`, the PostgreSQL URL, a JWT secret, the actual Vercel origin, and proxy trust appropriate to the service.
3. Create a Vercel Vite project with the `client` root and access to the parent npm workspace. Build with Vite to `dist`. In [client/vercel.json](client/vercel.json), insert an external `/api/:path*` rewrite to your Render URL before the existing SPA rewrite.
4. Verify the Vercel URL over HTTPS. Test cookie forwarding, login and refresh, application CRUD, and direct navigation to a protected page on desktop and mobile. Then add the real live app and walkthrough links here.

## Limitations

Follow-ups are reminders inside the app. They don’t email users or run scheduled jobs. Logout clears the browser cookie and existing JWTs expire after two hours. The previous SQLite database is outside the PostgreSQL setup. Existing records need a dedicated import to preserve data accurately.
