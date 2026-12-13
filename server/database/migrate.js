import { readdir, readFile } from "node:fs/promises";

const folder = new URL("./migrations/", import.meta.url);

export async function migrate(pool) {
  const files = (await readdir(folder))
    .filter((file) => /^\d{3}_[a-z_]+\.sql$/.test(file))
    .sort();
  const client = await pool.connect();
  let releaseError;
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(631631, 739247)");
    await client.query("SET LOCAL search_path = pg_catalog, pg_temp");
    await client.query("SET LOCAL lock_timeout = '10s'");
    await client.query(`
      CREATE SCHEMA IF NOT EXISTS app_private;
      CREATE TABLE IF NOT EXISTS app_private.schema_migrations (
        filename text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      );
      REVOKE ALL ON app_private.schema_migrations FROM PUBLIC, shortlist_runtime;
    `);
    const applied = await client.query(
      "SELECT filename FROM app_private.schema_migrations",
    );
    const appliedFiles = new Set(applied.rows.map(({ filename }) => filename));
    const installed = [];
    for (const file of files) {
      if (appliedFiles.has(file)) continue;
      await client.query(await readFile(new URL(file, folder), "utf8"));
      await client.query(
        "INSERT INTO app_private.schema_migrations (filename) VALUES ($1)",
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
    }
    throw error;
  } finally {
    client.release(releaseError);
  }
}
