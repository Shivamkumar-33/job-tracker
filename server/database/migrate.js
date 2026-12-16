import { readdir, readFile } from "node:fs/promises";

const MIGRATIONS_DIRECTORY = new URL("./migrations/", import.meta.url);
const MIGRATION_FILENAME_PATTERN = /^\d{3}_[a-z_]+\.sql$/;

export async function migrate(pool) {
  const files = (await readdir(MIGRATIONS_DIRECTORY))
    .filter((file) => MIGRATION_FILENAME_PATTERN.test(file))
    .sort();

  const client = await pool.connect();
  let releaseError;

  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '10s'");
    await client.query("SELECT pg_advisory_xact_lock(631631, 739247)");
    await client.query("SET LOCAL search_path = pg_catalog, pg_temp");

    await client.query(`
      CREATE SCHEMA IF NOT EXISTS app_private;

      CREATE TABLE IF NOT EXISTS app_private.schema_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );

      REVOKE ALL ON app_private.schema_migrations
      FROM PUBLIC, shortlist_runtime;
    `);

    const { rows } = await client.query(`
      SELECT filename
      FROM app_private.schema_migrations
    `);

    const appliedFiles = new Set(rows.map(({ filename }) => filename));
    const pendingFiles = files.filter((file) => !appliedFiles.has(file));
    const installed = [];

    for (const file of pendingFiles) {
      const sql = await readFile(
        new URL(file, MIGRATIONS_DIRECTORY),
        "utf8",
      );

      await client.query(sql);

      await client.query(
        `INSERT INTO app_private.schema_migrations (filename)
         VALUES ($1)`,
        [file],
      );

      installed.push(file);
    }

    await client.query("COMMIT");

    return installed;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      releaseError = rollbackError;
      console.error("Migration rollback failed:", rollbackError.code);
    }

    throw error;
  } finally {
    client.release(releaseError);
  }
}