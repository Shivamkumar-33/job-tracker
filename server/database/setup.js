import { createDatabasePool } from "./createDatabasePool.js";
import { migrate } from "./migrate.js";

let pool;

try {
  pool = createDatabasePool("MIGRATION_DATABASE_URL");

  const applied = await migrate(pool);

  if (applied.length) {
    console.log(`Applied: ${applied.join(", ")}`);
  } else {
    console.log("Database is up to date.");
  }
} catch (error) {
  const connectionTimedOut =
    error.code === "ETIMEDOUT" ||
    error.message === "Connection terminated due to connection timeout";

  const details = connectionTimedOut
    ? "The database connection timed out. Check the host and port in MIGRATION_DATABASE_URL. For Supabase on an IPv4-only network, use the Session pooler on port 5432."
    : error.code || "Check migration configuration.";

  console.error("Database migration failed:", details);

  process.exitCode = 1;
} finally {
  try {
    await pool?.end();
  } catch (error) {
    console.error("Database connection cleanup failed:", error.code);
    process.exitCode = 1;
  }
}
