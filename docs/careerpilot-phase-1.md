# CareerPilot · Phase 1 architecture review

**CareerPilot — Smart Job Application Tracker**

Track smarter. Apply better. Get hired.

CareerPilot gives students, graduates, and job seekers one private place to track applications they have submitted or intend to submit. Users enter their own records and use them to plan interviews, follow up, and evaluate their search. The scope is the applicant’s workflow. Job listings, scraping, direct submissions, recruiter accounts, and admin panels are outside the assignment.

The existing Shortlist checkout already has React, Vite, Express, JWT cookie authentication, and owner-scoped application CRUD. It uses SQLite, stores no account display name or status history, and calls the offer status `Offer`. The plan keeps the useful application patterns and moves CareerPilot to PostgreSQL with the status `Offered`, separate client and server folders, and a documented API contract. An import, if needed for existing records, would be a separate reviewed migration that preserves SQLite data and avoids inventing missing history.

## Requirements and delivery scope

| Priority | Functional requirements | Review evidence |
| --- | --- | --- |
| Mandatory | Register with name, normalized email, password, and confirmation. Log in and out. Restore sessions after refresh and protect account pages. | Registration rejects duplicate email and invalid input. Login rejects incorrect credentials. Two users can use the app independently. |
| Mandatory | Create, view, edit, delete, and change status on applications. Capture company, role, status, notes, and applied date except for Saved. Support optional job URL, source, location, and priority. | Confirm deletion. Validate both form and API. Requests for another user’s record receive the same `404` as a missing record. |
| Mandatory | Search by company, combine search and status filters, sort by applied date, and clear filters. Show current status counts, recent applications, and an add button. | Counts come from the full owned dataset. Filtering affects the list independently of dashboard totals. |
| Additional | Kanban board and status timeline. Drag or use a dropdown to move a card, and review creation and status events on the details page. | A successful move updates the card and counts. A failed move leaves the card in its original column. An unchanged status creates no event. |
| Additional | Follow-up assistant. Show suggestions, schedule or reschedule a date, mark complete, delete reminders, and copy a professional email draft. | Test day six and day seven, last contact, status eligibility, and duplicate prevention. |
| Additional | Interview calendar. Schedule, edit, and delete interviews. Show upcoming and previous interviews, monthly calendar, and interview details. | Verify local-time display and each interview status. Dashboard shows upcoming scheduled interviews. |
| Additional | Analytics. Show submitted totals, interview and offer conversion, current status and source breakdowns, and weekly activity on the dashboard and analytics page. | A rejected application still counts as having reached a stage if its history shows it. Empty data returns zero counts and rates. |

| Non-functional requirement | Planned implementation |
| --- | --- |
| Security and privacy | Bcrypt, expiring JWTs, HttpOnly cookies, production Secure and SameSite settings, CSRF protection, restricted CORS, Helmet, auth rate limiting, Zod, parameterized SQL, and ownership checks through the application. Keep secrets server-side and serve private responses with `Cache-Control: no-store`. |
| Accessibility and responsive design | Desktop sidebar and header with a profile menu. Collapsible mobile navigation, stacked application cards, touch-friendly forms, and horizontal Kanban scrolling. Pair readable status labels with color, use visible focus and form labels, and announce errors. The palette starts with indigo `#4F46E5`, slate `#0F172A`, background `#F8FAFC`, white surfaces, and `#E2E8F0` borders. |
| Reliability | PostgreSQL constraints and transactions protect writes. All requests show loading, error, and success outcomes. Form submission is disabled while pending. Validate production health and deep links. |
| Maintainability | JavaScript ES modules, Express 5, React Router and Context for auth, local page state, one Axios client, focused controllers and forms, and lockfile installs. Keep reports and reminders on demand. |
| Reviewability | Separate database for automated API tests, a Postman collection, responsive browser checks, a synthetic demo workflow, and a 7–10 minute walkthrough. Record only verified GitHub, live app, and video links. |

## System architecture

```mermaid
flowchart LR
  User[Job seeker] --> Page[React Router page on Vercel]
  Page --> Axios[Axios client and AuthContext]
  Axios --> Proxy[Same-origin API rewrite]
  Proxy --> Route[Express API routes on Render]
  Route --> Checks[Security, authentication and validation middleware]
  Checks --> Controller[Controller]
  Controller --> Pool[node-postgres pool]
  Pool --> DB[(Neon PostgreSQL)]
  Controller --> JSON[JSON response or central error handler]
  JSON --> Page
```

Vite proxies `/api` during development. Vercel rewrites `/api/*` to Render in production before the SPA fallback, so both the API and the React pages appear under the frontend origin to the browser. Express owns application logic and uses a TLS-verified database connection. Configure the deployed frontend origin explicitly, verify proxy trust settings for rate limiting, and exercise cookie forwarding and deep-link refreshes during deployment. [Vercel rewrites](https://vercel.com/docs/routing/rewrites) · [Render Express deployment](https://render.com/docs/deploy-node-express-app) · [node-postgres TLS](https://node-postgres.com/features/ssl)

**Authentication flow**

1. Validate registration and confirmation, normalize email, and hash the password with bcrypt. PostgreSQL enforces unique normalized email even when registration requests race. On login, check the password and return a generic message for invalid credentials.
2. After successful login or registration, issue a short-lived JWT in a host-only HttpOnly cookie with `Path=/`, `SameSite=Lax`, and `Secure` in production. Verify the signature, expected algorithm, expiration, and user on protected requests. `GET /api/auth/me` restores the user in AuthContext. Logout clears the cookie and frontend auth state.
3. Require an exact allowed `Origin` and a custom `X-CSRF-Protection` header for browser writes, including registration, login, and logout. Apply credentialed CORS only to configured origins. The API derives ownership from the authenticated user. Child queries join their parent application, including during edits and deletes.

## User workflow and frontend pages

Landing → Register or log in → Dashboard → Add an application → Search or filter the list → Open details → Change status and inspect history → Schedule an interview or follow-up → Review analytics → Delete with confirmation or log out.

| Route | Access | Page and primary actions |
| --- | --- | --- |
| `/` | Public | Landing page with product summary and account entry links. |
| `/login` | Public | Email and password. |
| `/register` | Public | Name, email, password, and confirmation. |
| `/dashboard` | Protected | Name, total and per-status counts, recent applications, weekly activity, upcoming interviews, follow-ups, and add button. |
| `/applications` | Protected | Search, filter, sort, reset, and view applications. |
| `/applications/new` | Protected | Add using the shared `ApplicationForm`. |
| `/applications/:id` | Protected | View fields and timeline, navigate to edit, or delete with confirmation. |
| `/applications/:id/edit` | Protected | Edit using the shared `ApplicationForm`. |
| `/kanban` | Protected | Saved, Applied, Interview, Offered, and Rejected columns with drag and dropdown controls. |
| `/interviews` | Protected | Monthly calendar, interview details, create/edit/delete, and upcoming/previous views. |
| `/follow-ups` | Protected | Suggestions, pending and completed reminders, and clipboard email draft action. |
| `/analytics` | Protected | Total submitted, conversion rates, status and source breakdowns, and weekly activity. |
| `*` | Public | Not Found with the appropriate return link. |

Protected routes share `ProtectedRoute` and `DashboardLayout`. The route guard waits for session restoration before choosing whether to redirect. Navigation links cover Dashboard, Applications, Kanban Board, Interviews, Follow-ups, and Analytics. Reuse the application table and mobile card, search controls, status badge, stats card, and loading, error, empty, and confirmation UI where they serve the same purpose.

## Database entities and relationships

| Entity | Purpose and key constraints |
| --- | --- |
| `users` | Identity, display name, unique normalized email, password hash, and creation timestamp. |
| `applications` | Owned job record with five permitted statuses, submission date, notes, optional URL, source, location, priority, last contact, and creation/update timestamps. |
| `status_history` | One event at creation with `old_status` set to null, plus one event for each actual status change. |
| `interviews` | Application link, title, round, scheduled instant, optional meeting URL and notes, status, and audit timestamps. |
| `follow_ups` | Application link, reminder calendar date, completion flag and time, and creation timestamp. A partial unique index allows one pending reminder per application. |

A user owns zero or more applications. Each application has one owner and can have multiple interviews, follow-ups over time, and history events. Each child belongs to one application. Deleting a parent cascades to its children. The application controller creates the first history event in the same transaction as the application. [PostgreSQL partial indexes](https://www.postgresql.org/docs/current/indexes-partial.html) · [node-postgres transactions](https://node-postgres.com/features/transactions)

```mermaid
erDiagram
    USERS ||--o{ APPLICATIONS : owns
    APPLICATIONS ||--|{ STATUS_HISTORY : records
    APPLICATIONS ||--o{ INTERVIEWS : schedules
    APPLICATIONS ||--o{ FOLLOW_UPS : tracks
    USERS {
      integer id PK
      varchar email UK
      varchar name
      text password_hash
    }
    APPLICATIONS {
      integer id PK
      integer user_id FK
      text status
      date applied_date
      timestamptz last_contact_at
    }
    STATUS_HISTORY {
      integer id PK
      integer application_id FK
      text old_status
      text new_status
      timestamptz changed_at
    }
    INTERVIEWS {
      integer id PK
      integer application_id FK
      timestamptz scheduled_at
      text status
    }
    FOLLOW_UPS {
      integer id PK
      integer application_id FK
      date reminder_at
      boolean is_completed
      timestamptz completed_at
    }
```

[Review the complete PostgreSQL DDL](../server/database/schema.sql). It creates the five tables, keys, checks, and indexes in one transaction for a fresh database. The API accepts `YYYY-MM-DD` for calendar dates and ISO 8601 timestamps with a UTC offset for interview times. The UI renders interview times in the browser’s local zone and renders calendar dates directly. Zod checks complete, valid dates and allows only HTTP or HTTPS job and meeting URLs. The controller sets `updated_at` on edits.

To review the DDL locally, set `TEST_DATABASE_URL` to an empty, disposable PostgreSQL database and run from the project root in PowerShell. Expect `BEGIN`, five `CREATE TABLE` results, index creation, and `COMMIT`.

```powershell
psql $env:TEST_DATABASE_URL -v ON_ERROR_STOP=1 -f server/database/schema.sql
```

The draft was applied to a disposable PostgreSQL 18.3 instance. Smoke checks verified required notes, the applied-date rule, rejection of unchanged history events, one pending reminder per application, and cascading deletion. PostgreSQL 19 remains the deployment target and will be checked in the setup phase.

### Business rules to review

- **Applications and history.** Statuses are Saved, Applied, Interview, Offered, and Rejected. Priorities are Low, Medium, and High. Sources are LinkedIn, Naukri, Indeed, Referral, Company website, and Other. Saved can omit an applied date. Moving a dateless Saved card to another column asks for the real applied date. Keep the date on a previously submitted application if it moves back to Saved. The status-only update uses the same endpoint as the edit form and preserves the other fields. The transaction locks the owned application row, updates it, and inserts history only for an actual transition. The board displays the new status after the server confirms it.
- **Follow-ups.** Suggest only current Applied records with no pending reminder when at least seven calendar days have elapsed since the later of the applied date and recorded contact date. Use the browser’s IANA time zone for the comparison. Completing a reminder records contact in the same transaction, and repeated completion preserves the original timestamp. Handle manual scheduling, rescheduling, and completion from the Follow-ups page. The email template is copied on request.
- **Interviews.** Scheduled interviews at or after the current instant appear in Upcoming. Past, Completed, and Cancelled interviews appear in the previous or inactive view, with their status labels. The selected month is computed in the user’s local time zone.
- **Analytics.** An application is submitted if its history contains a non-Saved status, including an initial non-Saved status. Among submitted applications, count each application once per stage it actually reached, even if it later moved backward or was rejected. Rates are `applications that reached the stage / submitted applications`, with zero for an empty denominator. Count submissions in the last eight Monday-start weeks by applied date and fill empty weeks with zeros. Breakdowns use current status and source, with `Unspecified` for a missing source.

## REST API contract

Use `/api` as the prefix. Successful responses use `{ "success": true, "data": ... }`. Errors use `{ "success": false, "message": "..." }`. Successful deletes return `200` with `data: null` so the envelope stays consistent. Register static paths ahead of dynamic IDs. The centralized error handler maps validation to `400`, missing sessions to `401`, CSRF rejection to `403`, missing or unowned records to `404`, conflicts to `409`, and login throttling to `429`. Health may return `503` if the database is unavailable.

| Method | Endpoint | Access | Success and purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | `200` for application and database readiness. |
| POST | `/auth/register` | Public | `201` with user profile and session cookie. |
| POST | `/auth/login` | Public | `200` with user profile and session cookie. |
| POST | `/auth/logout` | Public | `200` with `data: null` and cleared cookie, including after expiry. |
| GET | `/auth/me` | Protected | `200` with current user profile. |
| GET | `/applications` | Protected | `200` with owned records, filtered by optional `search` and `status`. `sort` accepts `newest` or `oldest` by applied date, with undated records last and ID as the tie-breaker. |
| GET | `/applications/stats` | Protected | `200` with total, current per-status counts, recent applications, upcoming interviews, follow-up suggestions, and weekly activity. |
| GET | `/applications/:id` | Protected | `200` with one owned application. |
| POST | `/applications` | Protected | `201` with created application and an initial history event stored. |
| PUT | `/applications/:id` | Protected | `200` with updated application. Accept the full form, or `status` with optional `applied_date` for a board move. |
| DELETE | `/applications/:id` | Protected | `200` after deleting an owned application and its child records. |
| GET | `/applications/:id/history` | Protected | `200` with ordered creation and status events. |
| GET | `/interviews` | Protected | `200` with owned interviews and application labels. |
| POST | `/interviews` | Protected | `201` after scheduling for an owned application. |
| PUT | `/interviews/:id` | Protected | `200` with the edited interview and unchanged parent application. |
| DELETE | `/interviews/:id` | Protected | `200` after deletion. |
| GET | `/follow-ups` | Protected | `200` with owned scheduled and completed reminders. |
| GET | `/follow-ups/suggestions` | Protected | `200` with eligible applications and the date used for each suggestion. |
| POST | `/follow-ups` | Protected | `201` with a pending reminder. Return `409` for a duplicate pending reminder. |
| PUT | `/follow-ups/:id` | Protected | `200` after rescheduling a pending reminder or marking it complete. |
| DELETE | `/follow-ups/:id` | Protected | `200` after deletion. |
| GET | `/analytics` | Protected | `200` with submitted count, conversion rates, breakdowns, and weekly activity. |

Write endpoints require the CSRF header and origin check regardless of session requirement. Validate numeric IDs, query parameters, and bodies before controller queries. The stats, suggestions, and analytics requests accept an optional validated `timeZone` query parameter with a UTC default. For search, escape SQL pattern metacharacters and bind the search value. Choose sort direction from validated options.

## Planned folder structure

```text
careerpilot/
├── client/
│   ├── src/
│   │   ├── components/             # ApplicationForm, ProtectedRoute, shared UI
│   │   ├── context/AuthContext.jsx
│   │   ├── layouts/DashboardLayout.jsx
│   │   ├── pages/                  # One page per route in the table
│   │   ├── services/api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.js
│   ├── vercel.json
│   ├── .env.example
│   └── package.json
├── server/
│   ├── config/db.js
│   ├── controllers/               # Auth, applications, interviews, follow-ups, analytics
│   ├── routes/                    # Express routers with validation and auth wiring
│   ├── middleware/                # Authentication, CSRF, validation, errors
│   ├── validators/                # Zod request schemas
│   ├── database/schema.sql
│   ├── tests/                     # API integration tests against a separate database
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── docs/                          # Architecture, database, API, demo and Postman collection
├── package.json                   # npm workspace and shared scripts
├── package-lock.json
├── .gitignore
└── README.md
```

Use one root npm workspace lockfile. Keep Postgres and JWT settings in the server environment example. The client example documents public build settings only. Add folders when they hold working code or useful assets.

## Verified stack candidates

Checked 11 December 2026 using upstream docs and stable npm registry release metadata. These are candidates for implementation. Their published Node engine and React/Vite peer ranges agree on paper. Confirm the full dependency tree with a clean install, build, and test in Phase 2, then record the actual resolved versions in the manifests and README.

| Area | Candidate versions | Compatibility checked |
| --- | --- | --- |
| Runtime and database | Node.js 26.15.0 LTS, PostgreSQL 19.0 | Node 26 is available on Vercel and selectable on Render. PostgreSQL 19 is stable and available on Neon. [Node release](https://nodejs.org/en/blog/release/v26.15.0) · [Vercel Node 26](https://vercel.com/changelog/node-js-26-lts-is-now-generally-available-on-vercel) · [Render Node settings](https://render.com/docs/node-version) · [PostgreSQL version policy](https://www.postgresql.org/support/versioning/) · [Neon release notes](https://neon.com/blog/category/changelog) |
| React and build | React and React DOM 19.3.1, Vite 8.4.2, React Router 8.5.4 | Router v8 is stable and compatible with the proposed React and Node releases. Use its declarative `react-router` package. [React versions](https://react.dev/versions) · [Vite releases](https://vite.dev/releases) · [React Router v8 migration](https://reactrouter.com/upgrading/v7) |
| UI and networking | Tailwind CSS and `@tailwindcss/vite` 4.3.5, Axios 1.22.0, Lucide React 1.90.0 | Tailwind’s plugin lists Vite 8 support. Lucide declares React 19 support. [Tailwind Vite setup](https://tailwindcss.com/docs/installation/using-vite) · [Axios](https://axios-http.com/docs/intro) · [Lucide React](https://lucide.dev/guide/packages/lucide-react) |
| Charts and Kanban | Recharts 3.11.3, `react-is` 19.3.1, `@dnd-kit/react` 0.5.3 | Both libraries declare React 19 support. Match `react-is` to React as Recharts documents. The dnd-kit package uses the current documented React API and has a stable npm tag. [Recharts installation](https://recharts.github.io/en-US/guide/installation/) · [dnd-kit React setup](https://dndkit.com/react/quickstart/) |
| API and validation | Express 5.3.0, `pg` 8.23.1, Zod 4.6.7 | Express and `pg` Node requirements are met by Node 26. Use Express 5 async error handling and native Node `.env` loading. [Express 5](https://expressjs.com/guide/migrating-5/) · [node-postgres](https://node-postgres.com/) · [Zod](https://zod.dev/) |
| Authentication and HTTP middleware | bcrypt 6.0.0, jsonwebtoken 9.0.3, CORS 2.8.6, Helmet 9.0.0, cookie-parser 1.4.7, express-rate-limit 8.7.6 | Declared Node and Express requirements accept the proposed runtime and server release. Verify bcrypt's native installation on Windows and Render. [Express middleware](https://expressjs.com/en/resources/middleware.html) · [Helmet](https://helmetjs.github.io/) · [Express Rate Limit](https://express-rate-limit.mintlify.app/) |
| Development | ESLint 10.16.0, `@eslint/js` 10.0.1, Prettier 3.10.2, Node test runner, Git, GitHub, and Postman | ESLint and its JS config are compatible with each other and Node 26. GitHub hosts the repository. Postman exercises the deployed or local API. [ESLint](https://eslint.org/docs/latest/use/getting-started) · [Prettier](https://prettier.io/docs/install) |

## Development milestones

| Phase | Work and files | Expected verification |
| --- | --- | --- |
| 1. Planning | Review this document and the draft DDL. Agree on application, follow-up, and analytics rules. | Requirements, diagrams, endpoints, and database constraints agree. |
| 2. Project setup | Set up `client` and `server` npm workspaces, environment examples, PostgreSQL pool, schema, and health endpoint. Run `npm ci` once the lockfile exists. | Clean install and frontend build succeed. An empty local PostgreSQL database applies the schema and responds through `/api/health`. |
| 3. Authentication | Auth routes, middleware, AuthContext, and protected routing. | Registration, duplicate email, login failure, refresh, logout, cookie settings, CSRF rejection, and rate limit checks. |
| 4. Core backend | Application routes, validation, ownership-aware queries, search, sorting, and statistics. | CRUD, filter combinations, counts, invalid dates, and cross-user reads and mutations pass on a separate test database. |
| 5. Core frontend | Public pages, protected shell, application list, dashboard, editor, and application details. | All mandatory assignment flows work in the browser at desktop, tablet, and phone widths. |
| 6. Additional features | Kanban, timeline, interviews, follow-ups, and analytics. | Verify drag and dropdown, failed status moves, no duplicate history or pending reminder, local dates, and historical conversions after status changes. |
| 7. Review and polish | Loading/error states, accessibility checks, README requirement mapping, diagrams, Postman collection, screenshot, and synthetic demo steps. | A fresh install and two-user test suite pass. Verify the responsive pages and review the Git staging list for secrets. |
| 8. Deployment and submission | Deploy Neon, Render, and Vercel. Verify live flows, then document GitHub/live/video links and prepare the 7–10 minute walkthrough. | Confirm live sign-up, login, CRUD, session restoration, and mobile navigation. Review the complete submission links after publishing. |

For the architecture review, discuss where authorization is enforced, how the status and history write stays atomic, how duplicate reminders are prevented under concurrency, and how an application can contribute to conversion after rejection. Common mistakes to watch for are trusting request ownership fields, treating date-only values as UTC instants in the browser, counting only current statuses in analytics, and routing `/api` through the SPA fallback.
