# Roleward - Job application tracker

Roleward lets each user create, view, edit, delete, and search their own job applications. The dashboard shows the current status distribution, weekly and monthly activity, and recently added applications. React Router handles navigation, React Context holds the signed-in user, and Express verifies the Bearer JWT and its database session before accessing applications in PostgreSQL.

## Run locally

Use Node 26 or Node 24.12+, npm, and a PostgreSQL database. Run the commands from the repository root.

1. Install dependencies with `npm ci`.
2. Create an application database in PostgreSQL. Using a role with permission to create roles, run [runtime-role.sql](server/database/runtime-role.sql) once per PostgreSQL server. Set a unique password with the interactive `psql` command `\password shortlist_runtime`.
3. Copy `server/.env.example` to `server/.env`. Set `DATABASE_URL` to the application database using `shortlist_runtime`, and set `FRONTEND_ORIGIN=http://localhost:3000,http://localhost:5173`. Generate `JWT_SECRET` with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
4. Set `MIGRATION_DATABASE_URL` in the migration shell to the same database using the schema owner. Run `npm run db:setup`. The runner records applied migrations and can be rerun safely.
5. Run `npm run build` and `npm start`. Open [Roleward locally](http://localhost:3000) and register an account. For frontend development, keep Express running and run `npm run dev` in another terminal.

## API routes

All routes use the `/api` prefix. Send JSON for request bodies. Browser writes require an allowed origin and the `X-CSRF-Protection: 1` header.

| Method | Route               | Purpose                                                                  |
| ------ | ------------------- | ------------------------------------------------------------------------ |
| POST   | /auth/register      | Create an account with email and password. Supply firstName and lastName together to set the display name |
| POST   | /auth/login         | Sign in with email and password                                          |
| POST   | /auth/session       | Restore credentials from the HttpOnly cookie |
| GET    | /auth/me            | Retrieve the Bearer-authenticated profile                                     |
| POST   | /auth/logout        | Revoke this session and clear its cookie                                                 |
| GET    | /applications       | Return items, page and hasNext. Supports search, status, job_type, favorites, sort, page and limit (default 25, maximum 50) |
| GET    | /applications/stats | Count applications by status and optionally include dashboard analytics |
| POST   | /applications       | Create an application                                                    |
| GET    | /applications/:id   | View one application                                                     |
| PUT    | /applications/:id   | Save the complete edited application                                     |
| PATCH  | /applications/:id/status | Update the status of an owned application |
| PATCH  | /applications/:id/favorite | Set the favorite state for an owned application                   |
| DELETE | /applications/:id   | Delete an application                                                    |
| GET    | /health             | Check database connectivity                                              |

Login (200), registration (201), and session restoration (200) return `data: { user, accessToken }`. Send `Authorization: Bearer <accessToken>` on profile and application requests. React keeps the token in memory. On reload it calls POST /api/auth/session with the HttpOnly cookie and CSRF header. Access JWTs expire after 15 minutes. The auth-path HttpOnly cookie contains a separate rotating refresh credential and uses Secure in production. Authenticated API activity and successful renewal extend the 30-minute idle deadline. The original eight-hour deadline never moves. Logout revokes the session immediately. Migration 006 invalidates legacy sessions and adds hash-only rotation history. Apply it through the existing migration workflow before serving the new release and retire older server instances during cutover. BCRYPT_ROUNDS accepts 10 through 15 and defaults to 12.

A new application requires company, role, status and notes. Include applied_date (YYYY-MM-DD) for every status except Saved. The database links each application to its owner through applications.user_id. The API derives ownership from the signed-in session.

Application IDs are UUIDs. The API field for the job title is `role`, stored as `job_role` in PostgreSQL.

Search matches substrings of either company or job title, regardless of case. Status, job type, and favorites compose with search. Use `favorites=true` for favorites only and `sort=newest` or `sort=oldest` to order by applied date. Records without a date appear last in both orders. The dashboard keeps filters and the current page in the URL when switching between List and Board. Changing a filter resets pagination. Clear filters keeps the current view.

The heart on a row, card, or details page updates `is_favorite` through `PATCH /applications/:id/favorite`. The request body uses a boolean, and repeating the same request keeps the same state. Migration `008_application_favorites.sql` adds the favorite field and index. Existing applications start unmarked.

Add `?asOf=YYYY-MM-DD` to `/applications/stats` to include eight Monday-start weeks, six calendar months, and the five latest records by creation time. Activity counts the signed-in user's applications in Applied, Interview, Offered, or Rejected by recorded applied date through the requested day. Status counts cover all current records, including Saved.

Optional job details use `job_url`, `location`, `job_type`, `work_mode`, and `source`. Migration `007_application_job_details.sql` adds nullable job type and work mode columns for existing applications. Send `null` to clear either new field on edit. Omitting either new field retains its current value.

API callers can send an optional `Idempotency-Key` header on application creation. Generate a unique key per intended application and reuse it with the same body when the outcome of a request is unknown. Keys accept 1–128 letters, digits, underscores, or hyphens and belong to the signed-in account. A retry returns the existing application's current data with HTTP 201. Reusing the key with different details returns 409. If the application was deleted, the original request returns 410 on retry. Apply database migrations before starting this version of the server.

The workspace navigation opens Dashboard for analytics or Applications for the tracker alone. The tracker heading contains the List and Board switch. Board cards support drag and drop, and each card also has a keyboard-accessible status selector. Add and edit forms group application fields and optional job details.

## Upgrade an existing database

Before upgrading a database previously used with the shared demo, have its owner check for the historical seed identity from the retired demo script. If present, review ownership of its application records and retire shared access before exposing the service.

Back up the database and put the old application in maintenance mode before running `npm run db:setup`. The schema owner needs permission to move both legacy tables. The migration copies user profiles, password hashes, application data, and ownership to `app_private` in one transaction. It moves the original tables to the owner-only `app_private_legacy` schema for recovery. The original bootstrap SQL is retained as a legacy test fixture.

If the old deployment seeded the shared reviewer account, disable its published credentials before starting the upgraded service. The upgrade preserves existing hashes, including the reviewer hash if it exists. Start the upgraded app with the restricted role and sign in again. Old cookies reference integer user IDs, and saved links with numeric application IDs need to be reopened through the dashboard. Keep the archive until verification and recovery requirements are satisfied. It represents the cutover snapshot and will diverge once the upgraded app receives writes.

## Use Supabase and Render

1. Disable the Supabase Data API and keep `app_private` and `app_private_legacy` out of Exposed schemas. Express handles application data through PostgreSQL. [Supabase Data API settings](https://supabase.com/docs/guides/api/securing-your-api#disable-the-data-api)
2. In **Connect**, use the direct connection when your machine can reach it. Supabase direct endpoints use IPv6 by default. On an IPv4-only network, use the **Session pooler** on port `5432`. For the shared pooler, use the administrator username shown in **Connect** (typically `postgres.<project-ref>`) for `MIGRATION_DATABASE_URL` and `shortlist_runtime.<project-ref>` for `DATABASE_URL`. Download the Supabase database CA. Connect as the administrator and provision `shortlist_runtime` as in the local instructions. URL-encode passwords. [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. In the migration shell set `NODE_ENV=production`, `MIGRATION_DATABASE_URL` with `sslmode=verify-full`, and `SUPABASE_CA_CERT` to the complete PEM certificate. Run `npm run db:setup`. Supply the CA through the environment and omit `sslrootcert` from the URL.
4. Connect the branch with [render.yaml](render.yaml) to a Render Blueprint. Set the restricted role's `DATABASE_URL` with `sslmode=verify-full` and `SUPABASE_CA_CERT`. The blueprint generates a signing secret and starts Express. Render supplies its public service origin. For a custom domain, set `FRONTEND_ORIGIN` to the exact HTTPS origin or a comma-separated list of allowed origins. The blueprint assumes one trusted ingress proxy hop. [Render Blueprints](https://render.com/docs/blueprint-spec) · [Render environment variables](https://render.com/docs/environment-variables)
5. Check `/api/health`, register or sign in, create a test application, and refresh the dashboard to verify persistence.

If the connection times out, test the selected endpoint from the same Windows machine using the host and port shown in **Connect**. Use only the hostname, without the rest of the connection string.

```powershell
Test-NetConnection -ComputerName '<host-from-Supabase-Connect>' -Port 5432 -InformationLevel Quiet
```

If the check returns `False`, try the **Session pooler** endpoint if you were using the direct endpoint. If the pooler also fails, check the project's database network restrictions and whether your network allows outbound TCP on port `5432`. If the check returns `True` and PostgreSQL still times out, confirm the project is running and retry the read-only connection check with the exact Session pooler host, port, and username from **Connect**. The TCP check only verifies reachability. [Supabase network restrictions](https://supabase.com/docs/guides/platform/network-restrictions)

### Fix a Render startup failure after the session update

If Render fails during `verifySessionDatabase`, its runtime connection reached PostgreSQL. Open the SQL Editor for the same Supabase project and database used by Render. Run these read-only checks for the session tables and the migration record. Run the second query only if `has_migration_history` is `true`.

```sql
SELECT
  to_regclass('app_private.schema_migrations') IS NOT NULL AS has_migration_history,
  to_regclass('app_private.auth_sessions') IS NOT NULL AS has_sessions,
  to_regclass('app_private.used_refresh_tokens') IS NOT NULL AS has_used_tokens;

SELECT filename, applied_at
FROM app_private.schema_migrations
WHERE filename = '006_session_renewal.sql';
```

If migration 006 is pending and `has_used_tokens` is `false`, back up the database and schedule the cutover before running `npm run db:setup` from the repository root with the schema owner's `MIGRATION_DATABASE_URL` pointing to that database. Keep the owner URL in the migration shell and keep Render on `shortlist_runtime`. Migration 006 invalidates existing sessions, so users sign in again. The command reports `Applied: 006_session_renewal.sql` when it applies 006 by itself and lists all applied filenames if earlier migrations were pending.

If migration 006 is recorded and both tables exist, have the schema owner check `USAGE` on `app_private` and restore any missing column grants using only the `GRANT` statements in [migration 006](server/database/migrations/006_session_renewal.sql). The [`USAGE` grant is in migration 001](server/database/migrations/001_private_schema.sql). If the ledger and the refresh-token table disagree, investigate the schema drift before proceeding. The runner skips a recorded migration, and a preexisting refresh-token table would prevent a pending 006 from completing.

Once the database is ready, use **Manual Deploy** in Render to retry the failed release, then verify `/api/health` returns HTTP `200` and sign in. [Render deploys](https://render.com/docs/deploys)

## Verify

Run these commands from the repository root. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

```sh
npm ci
npx playwright install chromium
npm run lint
npm run build
```

For the integration and full-stack browser tests, start a fresh PostgreSQL cluster bound to loopback. Use a free port and an unused directory. This example uses PostgreSQL commands on your PATH and trust authentication for the temporary loopback-only cluster.

```sh
initdb -D .local-run/roleward-test-db -U roleward_test --auth=trust --encoding=UTF8
pg_ctl -D .local-run/roleward-test-db -l .local-run/roleward-test.log -o "-h 127.0.0.1 -p 55477" -w start
createdb -h 127.0.0.1 -p 55477 -U roleward_test roleward_test
```

Set `TEST_DATABASE_URL` in the current shell. In PowerShell, run:

```powershell
$env:TEST_DATABASE_URL = "postgresql://roleward_test@127.0.0.1:55477/roleward_test"
```

In Bash, run:

```sh
export TEST_DATABASE_URL=postgresql://roleward_test@127.0.0.1:55477/roleward_test
```

Run the suites in order. Each suite provisions its own temporary databases and a restricted `shortlist_runtime` login, then drops them after the run. Keep this cluster dedicated to testing and run one database suite at a time on it.

| Command | Coverage |
| --- | --- |
| `npm test` | Validation and status choices, fresh and legacy migrations, real API requests, session expiry and revocation, permissions, and application CRUD and queries |
| `npm run test:browser` | Builds the client and runs both mocked suites plus Chromium against Express and PostgreSQL |
| `npm run test:browser:mocked` | Builds the client and runs the two mocked suites without PostgreSQL |

The full-stack browser suite starts Express on a free loopback port and uses synthetic accounts. It covers registration, session restoration, validation, ownership, CRUD, filters and pagination, failure recovery, and responsive light and dark layouts. The test commands use the shell's `TEST_DATABASE_URL`. The production client build and test commands skip local environment files. Set `CHROMIUM_PATH` only if using a custom Chromium executable.

When finished, stop the temporary database server with `pg_ctl -D .local-run/roleward-test-db -m fast -w stop`.

## Coding standards

Apply these conventions to new code and the parts of existing files you touch.

- **Files and folders.** Keep folders lowercase and use the existing client and server layers. Use `PascalCase.jsx` for files centered on one React component, `camelCase.js` for JavaScript modules, `*.test.js` for Node tests, and `NNN_description.sql` for migrations.
- **Variables and functions.** Use `camelCase`, choose action names for functions, and give booleans names such as `isLoading` or `hasError`. Preserve existing API and database field names such as `applied_date`.
- **Components and hooks.** Use PascalCase for components, a `use` prefix for hooks, and an `on` prefix for callback props. Use default exports for route pages and named exports for shared helpers. Preserve established exports when editing existing modules.
- **Imports.** Group Node built-ins, third-party packages, and local modules in that order, with a blank line between groups. Include extensions on relative imports and preserve the evaluation order of side-effect imports such as entry-point stylesheets.
- **Formatting.** Use the installed Prettier defaults, including two-space indentation, double quotes in JavaScript and JSX, and trailing commas where supported. Use ESLint for code checks. Format only the files in the current batch.
- **Types and validation.** Use JavaScript and JSX. Validate HTTP inputs with Zod and read parsed values from `req.validated` in controllers. Use JSDoc when it clarifies a shared callback, hook, or response shape.
- **Errors.** Use `fail(status, message)` for expected API failures and let unexpected errors reach the Express error middleware. Use the shared client API wrapper to normalize request failures and `Resource` or `ErrorMessage` to display them where appropriate. Keep credentials, tokens, and raw database details out of responses and logs.
- **API conventions.** Use `send(res, data, status)` for the success envelope `{ success: true, data }` and the shared error middleware for `{ success: false, message }`. Preserve existing status codes and response shapes. Parameterize SQL and scope application operations to the authenticated owner.
- **React organization.** Let pages coordinate navigation, URL filters, and requests. Keep local form state in the form and shared session state in `AuthContext`. In components, place hooks and state before derived values, event handlers, and JSX.
- **Comments and documentation.** Explain decisions that are hard to infer, such as cancellation, calendar date handling, and migration constraints. Update setup instructions when commands or prerequisites change, and use placeholders in configuration examples.
