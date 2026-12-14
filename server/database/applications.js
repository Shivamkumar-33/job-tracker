import { createHash } from "node:crypto";
import { pool } from "../config/db.js";
import { statuses } from "../../shared/applicationChoices.mjs";

const fields = [
  "company",
  "role",
  "status",
  "applied_date",
  "notes",
  "job_url",
  "source",
  "location",
  "priority",
];
const columns =
  "id, user_id, company, job_role AS role, status, applied_date, notes, job_url, source, location, priority, created_at, updated_at";

export async function listApplications(
  userId,
  { search, status, sort, page, limit },
) {
  const pattern = search ? `%${search.replace(/[\\%_]/g, "\\$&")}%` : null;
  const direction = sort === "oldest" ? "ASC" : "DESC";
  const { rows } = await pool.query(
    `SELECT id, user_id, company, job_role AS role, status, applied_date FROM app_private.applications WHERE user_id = $1
    AND ($2::text IS NULL OR company ILIKE $2) AND ($3::text IS NULL OR status = $3)
    ORDER BY applied_date ${direction} NULLS LAST, created_at ${direction}, id ${direction}
    LIMIT $4 OFFSET $5`,
    [userId, pattern, status, limit + 1, (page - 1) * limit],
  );
  return { items: rows.slice(0, limit), hasNext: rows.length > limit, page };
}

export async function getApplicationStats(userId) {
  const { rows } = await pool.query(
    "SELECT status, count(*)::int AS count FROM app_private.applications WHERE user_id = $1 GROUP BY status",
    [userId],
  );
  const counts = Object.fromEntries(statuses.map((status) => [status, 0]));
  let total = 0;
  for (const { status, count } of rows) {
    counts[status] = count;
    total += count;
  }
  return { counts, total };
}

export async function getApplication(userId, id, database = pool) {
  const {
    rows: [row],
  } = await database.query(
    `SELECT ${columns} FROM app_private.applications WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  return row;
}

async function insertApplication(database, userId, values) {
  const {
    rows: [row],
  } = await database.query(
    `INSERT INTO app_private.applications
      (user_id, company, job_role, status, applied_date, notes, job_url, source, location, priority)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING ${columns}`,
    [userId, ...values],
  );
  return row;
}

export async function createApplication(userId, input, requestKey) {
  const values = fields.map((field) => input[field] ?? null);
  if (requestKey === undefined) {
    return { application: await insertApplication(pool, userId, values) };
  }

  const hash = createHash("sha256")
    .update(JSON.stringify(values))
    .digest("hex");
  const client = await pool.connect();
  let releaseError;
  try {
    await client.query("BEGIN");
    // A competing insert waits for the first transaction before checking the key.
    const reservation = await client.query(
      `INSERT INTO app_private.application_create_keys (user_id, request_key, request_hash)
       VALUES ($1, $2, $3) ON CONFLICT (user_id, request_key) DO NOTHING`,
      [userId, requestKey, hash],
    );
    let result;
    if (reservation.rowCount) {
      const application = await insertApplication(client, userId, values);
      await client.query(
        `UPDATE app_private.application_create_keys SET application_id = $3
         WHERE user_id = $1 AND request_key = $2`,
        [userId, requestKey, application.id],
      );
      result = { application };
    } else {
      const {
        rows: [previous],
      } = await client.query(
        `SELECT request_hash, application_id FROM app_private.application_create_keys
         WHERE user_id = $1 AND request_key = $2`,
        [userId, requestKey],
      );
      if (previous.request_hash !== hash) {
        result = { conflict: true };
      } else {
        const application = await getApplication(
          userId,
          previous.application_id,
          client,
        );
        result = { application };
      }
    }
    await client.query("COMMIT");
    return result;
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

export async function updateApplication(userId, id, input) {
  const {
    rows: [row],
  } = await pool.query(
    `UPDATE app_private.applications SET company = $1, job_role = $2,
      status = $3, applied_date = $4, notes = $5, job_url = $6, source = $7, location = $8, priority = $9,
      updated_at = now() WHERE id = $10 AND user_id = $11 RETURNING ${columns}`,
    [...fields.map((field) => input[field]), id, userId],
  );
  return row;
}

export async function deleteApplication(userId, id) {
  const {
    rows: [row],
  } = await pool.query(
    "DELETE FROM app_private.applications WHERE id = $1 AND user_id = $2 RETURNING id",
    [id, userId],
  );
  return row;
}
