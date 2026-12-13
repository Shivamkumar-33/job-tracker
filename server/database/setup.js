import { createDatabasePool } from "../config/database.js";
import { migrate } from "./migrate.js";

let pool;
try {
  pool = createDatabasePool("MIGRATION_DATABASE_URL");
  const applied = await migrate(pool);
  console.log(
    applied.length
      ? `Applied: ${applied.join(", ")}`
      : "Database is up to date.",
  );
} catch (error) {
  console.error(
    "Database migration failed.",
    error.code || "Check migration configuration.",
  );
  process.exitCode = 1;
} finally {
  await pool?.end();
}
