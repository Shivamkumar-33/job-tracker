import { pool } from "../config/db.js";
import { found, send } from "../middleware/errors.js";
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

export async function list(req, res) {
  const { search, status, sort } = req.validated.query;
  const pattern = search ? `%${search.replace(/[\\%_]/g, "\\$&")}%` : null;
  const direction = sort === "oldest" ? "ASC" : "DESC";
  const { rows } = await pool.query(
    `SELECT ${columns} FROM app_private.applications WHERE user_id = $1
    AND ($2::text IS NULL OR company ILIKE $2) AND ($3::text IS NULL OR status = $3)
    ORDER BY applied_date ${direction} NULLS LAST, created_at ${direction}, id ${direction}`,
    [req.user.id, pattern, status],
  );
  return send(res, rows);
}

export async function stats(req, res) {
  const { rows } = await pool.query(
    "SELECT status, count(*)::int AS count FROM app_private.applications WHERE user_id = $1 GROUP BY status",
    [req.user.id],
  );
  const counts = Object.fromEntries(statuses.map((status) => [status, 0]));
  for (const row of rows) counts[row.status] = row.count;
  return send(res, {
    counts,
    total: rows.reduce((sum, row) => sum + row.count, 0),
  });
}

export async function get(req, res) {
  const {
    rows: [row],
  } = await pool.query(
    `SELECT ${columns} FROM app_private.applications WHERE id = $1 AND user_id = $2`,
    [req.validated.params.id, req.user.id],
  );
  return send(res, found(row));
}

export async function create(req, res) {
  const input = req.validated.body;
  const {
    rows: [row],
  } = await pool.query(
    `INSERT INTO app_private.applications
      (user_id, company, job_role, status, applied_date, notes, job_url, source, location, priority)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING ${columns}`,
    [req.user.id, ...fields.map((field) => input[field])],
  );
  return send(res, row, 201);
}

export async function update(req, res) {
  const id = req.validated.params.id;
  const input = req.validated.body;
  const {
    rows: [row],
  } = await pool.query(
    `UPDATE app_private.applications SET company = $1, job_role = $2,
      status = $3, applied_date = $4, notes = $5, job_url = $6, source = $7, location = $8, priority = $9,
      updated_at = now() WHERE id = $10 AND user_id = $11 RETURNING ${columns}`,
    [...fields.map((field) => input[field]), id, req.user.id],
  );
  return send(res, found(row));
}

export async function remove(req, res) {
  const {
    rows: [row],
  } = await pool.query(
    "DELETE FROM app_private.applications WHERE id = $1 AND user_id = $2 RETURNING id",
    [req.validated.params.id, req.user.id],
  );
  found(row);
  return send(res, null);
}
