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
  priority, job_type, work_mode, is_favorite, created_at, updated_at
`;

function applicationValues(input) {
  return WRITABLE_APPLICATION_FIELDS.map((field) => input[field] ?? null);
}

export async function listApplications(
  userId,
  { search, status, job_type, favorites = false, sort, page, limit },
) {
  const pattern = search
    ? `%${search.replace(/[\\%_]/g, "\\$&")}%`
    : null;

  const direction = sort === "oldest" ? "ASC" : "DESC";
  const offset = (page - 1) * limit;

  const { rows } = await pool.query(
    `SELECT id, user_id, company, job_role AS role,
            status, applied_date, is_favorite
     FROM app_private.applications
     WHERE user_id = $1
       AND ($2::text IS NULL OR company ILIKE $2 OR job_role ILIKE $2)
       AND ($3::text IS NULL OR status = $3)
       AND ($4::text IS NULL OR job_type = $4)
       AND (NOT $5::boolean OR is_favorite)
     ORDER BY applied_date ${direction} NULLS LAST,
              created_at ${direction},
              id ${direction}
     LIMIT $6 OFFSET $7`,
    [userId, pattern, status ?? null, job_type ?? null, favorites, limit + 1, offset],
  );

  return {
    items: rows.slice(0, limit),
    hasNext: rows.length > limit,
    page,
  };
}

const STATUS_COUNTS_QUERY = `
  SELECT status, count(*)::int AS count
     FROM app_private.applications
     WHERE user_id = $1
     GROUP BY status
`;

const APPLICATION_ANALYTICS_QUERY = `
  WITH bounds AS (
    SELECT $2::date AS today,
           date_trunc('week', $2::date::timestamp) AS this_week,
           date_trunc('month', $2::date::timestamp) AS this_month
  ),
  periods AS (
    SELECT 'weekly' AS series, start::date AS start, start::date + 7 AS finish
    FROM bounds, generate_series(this_week - interval '7 weeks', this_week, interval '1 week') AS week(start)
    UNION ALL
    SELECT 'monthly', start::date, (start + interval '1 month')::date
    FROM bounds, generate_series(this_month - interval '5 months', this_month, interval '1 month') AS month(start)
  ),
  dated_applications AS (
    SELECT applied_date
    FROM app_private.applications, bounds
    WHERE user_id = $1 AND status <> 'Saved'
      AND applied_date BETWEEN (this_month - interval '5 months')::date AND today
  ),
  activity AS (
    SELECT series, start, count(applied_date)::int AS count
    FROM periods
    LEFT JOIN dated_applications ON applied_date >= start AND applied_date < finish
    GROUP BY series, start
  ),
  recent AS (
    SELECT id, company, job_role AS role, status, created_at
    FROM app_private.applications
    WHERE user_id = $1
    ORDER BY created_at DESC, id DESC
    LIMIT 5
  )
  SELECT (SELECT json_agg(counts) FROM (${STATUS_COUNTS_QUERY}) AS counts) AS status_counts,
         (SELECT json_agg(activity ORDER BY start) FROM activity WHERE series = 'weekly') AS weekly,
         (SELECT json_agg(activity ORDER BY start) FROM activity WHERE series = 'monthly') AS monthly,
         (SELECT json_agg(recent ORDER BY created_at DESC, id DESC) FROM recent) AS recent
`;

export async function getApplicationStats(userId, asOf) {
  let statusCounts;
  let analytics;

  if (asOf) {
    const { rows: [summary] } = await pool.query(APPLICATION_ANALYTICS_QUERY, [userId, asOf]);
    statusCounts = summary.status_counts ?? [];
    analytics = {
      asOf,
      weekly: summary.weekly,
      monthly: summary.monthly,
      recent: summary.recent ?? [],
    };
  } else {
    const { rows } = await pool.query(STATUS_COUNTS_QUERY, [userId]);
    statusCounts = rows;
  }

  const counts = Object.fromEntries(
    APPLICATION_STATUSES.map((status) => [status, 0]),
  );

  let total = 0;

  for (const { status, count } of statusCounts) {
    counts[status] = count;
    total += count;
  }

  return { counts, total, ...analytics };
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
      notes, job_url, source, location, priority, job_type, work_mode
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    RETURNING ${APPLICATION_SELECT_COLUMNS}`,
    [userId, ...values],
  );

  return application;
}

export async function createApplication(userId, input, requestKey) {
  const originalValues = applicationValues(input);
  const jobDetails = [input.job_type ?? null, input.work_mode ?? null];
  const values = [...originalValues, ...jobDetails];

  if (requestKey === undefined) {
    const application = await insertApplication(pool, userId, values);

    return { application };
  }

  // Keep pre-migration create keys valid for requests without either new field.
  const hashValues = jobDetails.every((value) => value === null) ? originalValues : values;
  const requestHash = createHash("sha256")
    .update(JSON.stringify(hashValues))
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
  const { job_type, work_mode } = input;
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
         job_type = CASE WHEN $12 THEN $10 ELSE job_type END,
         work_mode = CASE WHEN $13 THEN $11 ELSE work_mode END,
         updated_at = now()
     WHERE id = $14 AND user_id = $15
     RETURNING ${APPLICATION_SELECT_COLUMNS}`,
    [
      ...applicationValues(input),
      job_type ?? null,
      work_mode ?? null,
      job_type !== undefined,
      work_mode !== undefined,
      id,
      userId,
    ],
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

export async function updateApplicationFavorite(userId, id, isFavorite) {
  const { rows: [application] } = await pool.query(
    `UPDATE app_private.applications
     SET is_favorite = $3
     WHERE id = $1 AND user_id = $2
     RETURNING id, is_favorite`,
    [id, userId, isFavorite],
  );

  return application;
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
