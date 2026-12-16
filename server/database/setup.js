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
  console.error(
    "Database migration failed:",
    error.code || "Check migration configuration.",
  );

  process.exitCode = 1;
} finally {
  try {
    await pool?.end();
  } catch (error) {
    console.error("Database connection cleanup failed:", error.code);
    process.exitCode = 1;
  }
}