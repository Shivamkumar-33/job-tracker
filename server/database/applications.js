import { pool } from "../config/db.js";
import { statuses } from "../validators/schemas.js";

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

export async function listApplications(userId, { search, status, sort }) {
  const pattern = search ? `%${search.replace(/[\\%_]/g, "\\$&")}%` : null;
  const direction = sort === "oldest" ? "ASC" : "DESC";
  const { rows } = await pool.query(
    `SELECT ${columns} FROM app_private.applications WHERE user_id = $1
    AND ($2::text IS NULL OR company ILIKE $2) AND ($3::text IS NULL OR status = $3)
    ORDER BY applied_date ${direction} NULLS LAST, created_at ${direction}, id ${direction}`,
    [userId, pattern, status],
  );
  return rows;
}

export async function getApplicationStats(userId) {
  const { rows } = await pool.query(
    "SELECT status, count(*)::int AS count FROM app_private.applications WHERE user_id = $1 GROUP BY status",
    [userId],
  );
  const counts = Object.fromEntries(statuses.map((status) => [status, 0]));
  for (const row of rows) counts[row.status] = row.count;
  return {
    counts,
    total: rows.reduce((sum, row) => sum + row.count, 0),
  };
}

export async function getApplication(userId, id) {
  const {
    rows: [row],
  } = await pool.query(
    `SELECT ${columns} FROM app_private.applications WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  return row;
}

export async function createApplication(userId, input) {
  const {
    rows: [row],
  } = await pool.query(
    `INSERT INTO app_private.applications
      (user_id, company, job_role, status, applied_date, notes, job_url, source, location, priority)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING ${columns}`,
    [userId, ...fields.map((field) => input[field])],
  );
  return row;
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
