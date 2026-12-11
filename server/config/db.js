import pg from "pg";

if (!process.env.DATABASE_URL)
  throw new Error("Set DATABASE_URL before starting CareerPilot.");

// Serialize calendar dates directly instead of converting them through a time zone.
pg.types.setTypeParser(1082, (value) => value);

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
pool.on("error", (error) =>
  console.error("Database connection lost", error.code),
);

export async function transaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
