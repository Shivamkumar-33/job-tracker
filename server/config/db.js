import pg from "pg";
import { parseIntoClientConfig } from "pg-connection-string";

if (!process.env.DATABASE_URL)
  throw new Error("Set DATABASE_URL before starting CareerPilot.");

// Serialize calendar dates directly instead of converting them through a time zone.
pg.types.setTypeParser(1082, (value) => value);

const config = parseIntoClientConfig(process.env.DATABASE_URL);
if (process.env.SUPABASE_CA_CERT) {
  config.ssl = { ca: process.env.SUPABASE_CA_CERT, rejectUnauthorized: true };
}
export const pool = new pg.Pool(config);
pool.on("error", (error) =>
  console.error("Database connection lost", error.code),
);
