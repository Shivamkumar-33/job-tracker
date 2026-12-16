import { createHash } from "node:crypto";
import { pool } from "./runtimeDatabase.js";
import { APPLICATION_STATUSES } from "../../shared/applicationChoices.mjs";

const WRITABLE_APPLICATION_FIELDS = [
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

const APPLICATION_SELECT_COLUMNS = `
  id, user_id, company, job_role AS role, status,
  applied_date, notes, job_url, source, location,
  priority, created_at, updated_at
`;

function applicationValues(input) {
  return WRITABLE_APPLICATION_FIELDS.map((field) => input[field] ?? null);
}

export async function listApplications(
  userId,
  { search, status, sort, page, limit },
) {
  const pattern = search
    ? `%${search.replace(/[\\%_]/g, "\\$&")}%`
    : null;

  const direction = sort === "oldest" ? "ASC" : "DESC";
  const offset = (page - 1) * limit;

  const { rows } = await pool.query(
    `SELECT id, user_id, company, job_role AS role,
            status, applied_date
     FROM app_private.applications
     WHERE user_id = $1
       AND ($2::text IS NULL OR company ILIKE $2)
       AND ($3::text IS NULL OR status = $3)
     ORDER BY applied_date ${direction} NULLS LAST,
              created_at ${direction},
              id ${direction}
     LIMIT $4 OFFSET $5`,
    [userId, pattern, status ?? null, limit + 1, offset],
  );

  return {
    items: rows.slice(0, limit),
    hasNext: rows.length > limit,
    page,
  };
}

export async function getApplicationStats(userId) {
  const { rows } = await pool.query(
    `SELECT status, count(*)::int AS count
     FROM app_private.applications
     WHERE user_id = $1
     GROUP BY status`,
    [userId],
  );

  const counts = Object.fromEntries(
    APPLICATION_STATUSES.map((status) => [status, 0]),
  );

  let total = 0;

  for (const { status, count } of rows) {
    counts[status] = count;
    total += count;
  }

  return { counts, total };
}

export async function getApplication(userId, id, database = pool) {
  const {
    rows: [application],
  } = await database.query(
    `SELECT ${APPLICATION_SELECT_COLUMNS}
     FROM app_private.applications
     WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );

  return application;
}

async function insertApplication(database, userId, values) {
  const {
    rows: [application],
  } = await database.query(
    `INSERT INTO app_private.applications (
      user_id, company, job_role, status, applied_date,
      notes, job_url, source, location, priority
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING ${APPLICATION_SELECT_COLUMNS}`,
    [userId, ...values],
  );

  return application;
}

export async function createApplication(userId, input, requestKey) {
  const values = applicationValues(input);

  if (requestKey === undefined) {
    const application = await insertApplication(pool, userId, values);

    return { application };
  }

  const requestHash = createHash("sha256")
    .update(JSON.stringify(values))
    .digest("hex");

  const client = await pool.connect();
  let releaseError;

  try {
    await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");

    // Concurrent requests wait for the existing key reservation.
    const reservation = await client.query(
      `INSERT INTO app_private.application_create_keys (
        user_id, request_key, request_hash
      )
      VALUES ($1, $2, $3)
      ON CONFLICT (user_id, request_key) DO NOTHING`,
      [userId, requestKey, requestHash],
    );

    let result;

    if (reservation.rowCount > 0) {
      const application = await insertApplication(
        client,
        userId,
        values,
      );

      await client.query(
        `UPDATE app_private.application_create_keys
         SET application_id = $3
         WHERE user_id = $1 AND request_key = $2`,
        [userId, requestKey, application.id],
      );

      result = { application };
    } else {
      const {
        rows: [previous],
      } = await client.query(
        `SELECT request_hash, application_id
         FROM app_private.application_create_keys
         WHERE user_id = $1 AND request_key = $2`,
        [userId, requestKey],
      );

      if (!previous) {
        throw new Error("Idempotency reservation not found.");
      }

      if (previous.request_hash !== requestHash) {
        result = { hasConflict: true };
      } else {
        const application = previous.application_id
          ? await getApplication(userId, previous.application_id, client)
          : undefined;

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
      console.error("Application rollback failed:", rollbackError.code);
    }

    throw error;
  } finally {
    client.release(releaseError);
  }
}

export async function updateApplication(userId, id, input) {
  const {
    rows: [application],
  } = await pool.query(
    `UPDATE app_private.applications
     SET company = $1,
         job_role = $2,
         status = $3,
         applied_date = $4,
         notes = $5,
         job_url = $6,
         source = $7,
         location = $8,
         priority = $9,
         updated_at = now()
     WHERE id = $10 AND user_id = $11
     RETURNING ${APPLICATION_SELECT_COLUMNS}`,
    [...applicationValues(input), id, userId],
  );

  return application;
}

export async function updateApplicationStatus(userId, id, { status, applied_date }) {
  const { rows } = await pool.query(
    `UPDATE app_private.applications
     SET status = $3, applied_date = COALESCE(applied_date, $4::date), updated_at = now()
     WHERE id = $1 AND user_id = $2
     RETURNING ${APPLICATION_SELECT_COLUMNS}`,
    [id, userId, status, applied_date ?? null],
  );
  return rows[0];
}

export async function deleteApplication(userId, id) {
  const {
    rows: [application],
  } = await pool.query(
    `DELETE FROM app_private.applications
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [id, userId],
  );

  return application;
}
