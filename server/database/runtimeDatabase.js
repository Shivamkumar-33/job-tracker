import pg from "pg";
import { createDatabasePool } from "./createDatabasePool.js";

// Preserve PostgreSQL DATE values without timezone conversion.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

export const pool = createDatabasePool("DATABASE_URL");

export async function verifySessionDatabase() {
  const {
    rows: [session],
  } = await pool.query(`
    SELECT
      has_schema_privilege(current_user, 'app_private', 'USAGE')
      AND has_column_privilege(current_user, used_tokens, 'token_hash', 'SELECT')
      AND has_column_privilege(current_user, used_tokens, 'session_id', 'SELECT')
      AND has_column_privilege(current_user, used_tokens, 'used_at', 'SELECT')
      AND has_column_privilege(current_user, used_tokens, 'token_hash', 'INSERT')
      AND has_column_privilege(current_user, used_tokens, 'session_id', 'INSERT')
      AND has_column_privilege(current_user, sessions, 'id', 'INSERT')
      AND has_column_privilege(current_user, sessions, 'id', 'SELECT')
      AND has_column_privilege(current_user, sessions, 'last_used_at', 'SELECT')
      AND has_column_privilege(current_user, sessions, 'last_used_at', 'UPDATE')
      AND has_column_privilege(current_user, sessions, 'refresh_token_hash', 'UPDATE')
      AS ready
    FROM (
      SELECT to_regclass('app_private.used_refresh_tokens') AS used_tokens,
             to_regclass('app_private.auth_sessions') AS sessions
    ) AS auth_tables
  `);

  if (!session?.ready) {
    throw new Error(
      "Apply migration 006 and check shortlist_runtime session grants.",
    );
  }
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

  await verifySessionDatabase();

  const queries = [
    "SELECT id FROM app_private.users LIMIT 0",
    "SELECT id FROM app_private.applications LIMIT 0",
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
