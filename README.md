# Shortlist - Job application tracker

Shortlist lets each user create, view, edit, delete, and search their own job applications. The dashboard shows a count for every status and filters by company and status. React Router handles navigation, React Context holds the signed-in user, and Express verifies the JWT cookie before accessing applications in PostgreSQL.

## Run locally

Use Node 26 or Node 24.12+, npm, and a PostgreSQL database. Run the commands from the repository root.

1. Install dependencies with `npm ci`.
2. Create an application database in PostgreSQL. Using a role with permission to create roles, run [runtime-role.sql](server/database/runtime-role.sql) once per PostgreSQL server. Set a unique password with the interactive `psql` command `\password shortlist_runtime`.
3. Copy `server/.env.example` to `server/.env`. Set `DATABASE_URL` to the application database using `shortlist_runtime`, and set `FRONTEND_ORIGIN=http://localhost:3000,http://localhost:5173`. Generate `JWT_SECRET` with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
4. Set `MIGRATION_DATABASE_URL` in the migration shell to the same database using the schema owner. Run `npm run db:setup`. The runner records applied migrations and can be rerun safely.
5. Run `npm run build` and `npm start`. Open [Shortlist locally](http://localhost:3000) and register an account. For frontend development, keep Express running and run `npm run dev` in another terminal.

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

Application IDs are UUIDs. The API field for the job title is `role`, stored as `job_role` in PostgreSQL.

## Upgrade an existing database

Back up the database and put the old application in maintenance mode before running `npm run db:setup`. The schema owner needs permission to move both legacy tables. The migration copies user profiles, password hashes, application data, and ownership to `app_private` in one transaction. It moves the original tables to the owner-only `app_private_legacy` schema for recovery. The original bootstrap SQL is retained as a legacy test fixture.

If the old deployment seeded the shared reviewer account, disable its published credentials before starting the upgraded service. The upgrade preserves existing hashes, including the reviewer hash if it exists. Start the upgraded app with the restricted role and sign in again. Old cookies reference integer user IDs, and saved links with numeric application IDs need to be reopened through the dashboard. Keep the archive until verification and recovery requirements are satisfied. It represents the cutover snapshot and will diverge once the upgraded app receives writes.

## Use Supabase and Render

1. Disable the Supabase Data API and keep `app_private` and `app_private_legacy` out of Exposed schemas. Express handles application data through PostgreSQL. [Supabase Data API settings](https://supabase.com/docs/guides/api/securing-your-api#disable-the-data-api)
2. Use the direct connection or **Session pooler** from **Connect**. Download the Supabase database CA. Connect as the administrator and provision `shortlist_runtime` as in the local instructions. For the shared pooler, the runtime username is `shortlist_runtime.<project-ref>`. URL-encode passwords. [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. In the migration shell set `NODE_ENV=production`, `MIGRATION_DATABASE_URL` with `sslmode=verify-full`, and `SUPABASE_CA_CERT` to the complete PEM certificate. Run `npm run db:setup`. Supply the CA through the environment and omit `sslrootcert` from the URL.
4. Connect the branch with [render.yaml](render.yaml) to a Render Blueprint. Set the restricted role's `DATABASE_URL` with `sslmode=verify-full` and `SUPABASE_CA_CERT`. The blueprint generates a signing secret and starts Express. Render supplies its public service origin. For a custom domain, set `FRONTEND_ORIGIN` to the exact HTTPS origin or a comma-separated list of allowed origins. The blueprint assumes one trusted ingress proxy hop. [Render Blueprints](https://render.com/docs/blueprint-spec) · [Render environment variables](https://render.com/docs/environment-variables)
5. Check `/api/health`, register or sign in, create a test application, and refresh the dashboard to verify persistence.

## Verify

Run `npm run lint` and `npm run build`. For `npm test`, use a dedicated local PostgreSQL server and set `TEST_DATABASE_URL` to a database whose name contains `test`. The login must be allowed to create databases and roles. Use a server without an existing `shortlist_runtime` role since the test provisions and deletes its own restricted login. The suite creates temporary databases, exercises fresh and legacy migrations, and runs registration, login, and application requests using the restricted login.
