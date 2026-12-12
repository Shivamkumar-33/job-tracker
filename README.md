# Shortlist - Job application tracker

Shortlist lets each user create, view, edit, delete, and search their own job applications. The dashboard shows a count for every status and filters by company and status. React Router handles navigation, React Context holds the signed-in user, and Express verifies the JWT cookie before accessing applications in PostgreSQL.

## Run locally

Use Node 26 or Node 24.12+, npm, and a PostgreSQL database. Run the commands from the repository root.

1. Install dependencies with `npm ci`.
2. Copy `server/.env.example` to `server/.env`. Set `DATABASE_URL` to your application database and `FRONTEND_ORIGIN=http://localhost:3000,http://localhost:5173`. Set `JWT_SECRET` to the output of `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
3. Run `npm run db:setup` once on an empty application database, then `npm run db:demo` to create the reviewer account.
4. Run `npm run build` and `npm start`. Open [Shortlist locally](http://localhost:3000). For frontend development, keep Express running and run `npm run dev` in another terminal.

## Demo login

| Email | Password |
| --- | --- |
| reviewer@shortlist.example | Shortlist-Demo-2026 |

This shared reviewer account is for synthetic applications. Register a separate account to see how the app isolates each user's records.

## API routes

All routes use the `/api` prefix. Send JSON for request bodies. Browser writes require an allowed origin and the `X-CSRF-Protection: 1` header.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | /auth/register | Register with name, email, password and confirm_password |
| POST | /auth/login | Sign in with email and password |
| GET | /auth/me | Restore the signed-in user's session |
| POST | /auth/logout | Clear the session cookie |
| GET | /applications | List your applications, with optional search, status and sort parameters |
| GET | /applications/stats | Count your applications by status |
| POST | /applications | Create an application |
| GET | /applications/:id | View one application |
| PUT | /applications/:id | Save the complete edited application |
| DELETE | /applications/:id | Delete an application |
| GET | /health | Check database connectivity |

A new application requires company, role, status and notes. Include applied_date (YYYY-MM-DD) for every status except Saved. The database links each application to its owner through applications.user_id. The API derives ownership from the signed-in session.

## Use Supabase and Render

1. Create a Supabase PostgreSQL project and disable its Data API before creating tables. Express handles all application data access. [Supabase Data API settings](https://supabase.com/docs/guides/api/securing-your-api#disable-the-data-api)
2. Copy the Session pooler URL from **Connect**. Substitute the URL-encoded database password. Use verified TLS with `sslmode=verify-full` and `sslrootcert` pointing to the downloaded CA file on the machine running Express. Keep the URL in the server's `DATABASE_URL`. [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. Run [schema.sql](server/database/schema.sql) once in the new database. Run `npm run db:demo` against that database to enable the demo login.
4. Create a Render Node web service from this repository. Use the repository root, build command `npm ci --include=dev && npm run build`, start command `npm start`, and health path `/api/health`. Set Node 26, `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, and `FRONTEND_ORIGIN` to the exact public HTTPS origin. Configure `TRUST_PROXY` for the trusted proxy hops. Store the CA as a Render secret file and reference its path under `/etc/secrets/`. Express serves the React build and API at the same URL. [Render web services](https://render.com/docs/web-services)

## Verify

Run `npm run lint` and `npm run build`. For `npm test`, set `TEST_DATABASE_URL` to a separate PostgreSQL database whose role can create schemas. The integration test creates a temporary schema and checks signup, login, account isolation, application CRUD, validation, filters and counts.
