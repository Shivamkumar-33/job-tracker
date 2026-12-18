import pg from "pg";
import { createDatabasePool } from "./createDatabasePool.js";

// Preserve PostgreSQL DATE values without timezone conversion.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

export const pool = createDatabasePool("DATABASE_URL");

export async function verifyDatabaseReadiness() {
  const {
    rows: [session],
  } = await pool.query(`
    SELECT
      sessions.oid IS NOT NULL AS has_sessions,
      used_tokens.oid IS NOT NULL AS has_used_tokens,
      has_schema_privilege(current_user, schema_oid, 'USAGE')
      AND has_column_privilege(current_user, used_tokens.oid, 'token_hash', 'SELECT')
      AND has_column_privilege(current_user, used_tokens.oid, 'session_id', 'SELECT')
      AND has_column_privilege(current_user, used_tokens.oid, 'used_at', 'SELECT')
      AND has_column_privilege(current_user, used_tokens.oid, 'token_hash', 'INSERT')
      AND has_column_privilege(current_user, used_tokens.oid, 'session_id', 'INSERT')
      AND has_column_privilege(current_user, sessions.oid, 'id', 'INSERT')
      AND has_column_privilege(current_user, sessions.oid, 'id', 'SELECT')
      AND has_column_privilege(current_user, sessions.oid, 'last_used_at', 'SELECT')
      AND has_column_privilege(current_user, sessions.oid, 'last_used_at', 'UPDATE')
      AND has_column_privilege(current_user, sessions.oid, 'refresh_token_hash', 'UPDATE')
      AS has_session_grants
    FROM (SELECT to_regnamespace('app_private')::oid AS schema_oid) AS app_schema
    LEFT JOIN pg_catalog.pg_class AS sessions
      ON sessions.relnamespace = schema_oid AND sessions.relname = 'auth_sessions'
    LEFT JOIN pg_catalog.pg_class AS used_tokens
      ON used_tokens.relnamespace = schema_oid AND used_tokens.relname = 'used_refresh_tokens'
  `);

  if (!session?.has_sessions) {
    throw new Error(
      "Missing app_private.auth_sessions. Use the schema owner to run npm run db:setup against this database.",
    );
  }

  if (!session.has_used_tokens) {
    throw new Error(
      "Missing app_private.used_refresh_tokens. Apply migration 006 with npm run db:setup as the schema owner.",
    );
  }

  if (!session.has_session_grants) {
    throw new Error(
      "shortlist_runtime is missing session privileges. Check app_private schema USAGE and the grants in migration 006.",
    );
  }

  await pool.query(`
    SELECT id, user_id, company, job_role, status, applied_date, notes,
           job_url, source, location, priority, job_type, work_mode,
           is_favorite, created_at, updated_at
    FROM app_private.applications LIMIT 0
  `);
}

export async function verifyRuntimeDatabase() {
  const {
    rows: [role],
  } = await pool.query(`
    SELECT
      current_user = 'shortlist_runtime'
      AND NOT (
        r.rolsuper
        OR r.rolbypassrls
        OR r.rolcreaterole
        OR r.rolcreatedb
        OR r.rolreplication
      )
      AND NOT EXISTS (
        SELECT 1
        FROM pg_auth_members
        WHERE member = r.oid
      )
      AND NOT has_schema_privilege(current_user, n.oid, 'CREATE')
      AND NOT pg_has_role(current_user, n.nspowner, 'MEMBER')
      AND NOT EXISTS (
        SELECT 1
        FROM pg_class c
        WHERE c.relnamespace = n.oid
          AND pg_has_role(current_user, c.relowner, 'MEMBER')
      ) AS restricted
    FROM pg_roles r
    JOIN pg_namespace n ON n.nspname = 'app_private'
    WHERE r.rolname = current_user
  `);

  if (!role?.restricted) {
    throw new Error(
      "Run migrations and connect as the restricted shortlist_runtime role."
    );
  }

  await verifyDatabaseReadiness();

  const queries = [
    "SELECT id FROM app_private.users LIMIT 0",
    `SELECT user_id, request_key, request_hash, application_id
     FROM app_private.application_create_keys LIMIT 0`,
    `SELECT id, user_id, refresh_token_hash, last_used_at, expires_at
     FROM app_private.auth_sessions LIMIT 0`,
    `SELECT bucket, hits, expires_at
     FROM app_private.auth_limits LIMIT 0`,
  ];

  for (const query of queries) {
    await pool.query(query);
  }
}
