import { pool, transaction } from "../config/db.js";
import { fail, found, send } from "../middleware/errors.js";
import { statuses } from "../validators/schemas.js";
import { applicationActivity, byStatus } from "./analyticsController.js";
import { suggestions } from "./followUpController.js";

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

export async function list(req, res) {
  const { search, status, sort } = req.validated.query;
  const pattern = search ? `%${search.replace(/[\\%_]/g, "\\$&")}%` : null;
  const direction = sort === "oldest" ? "ASC" : "DESC";
  const { rows } = await pool.query(
    `SELECT * FROM applications WHERE user_id = $1
    AND ($2::text IS NULL OR company ILIKE $2) AND ($3::text IS NULL OR status = $3)
    ORDER BY applied_date ${direction} NULLS LAST, id ${direction}`,
    [req.user.id, pattern, status],
  );
  return send(res, rows);
}

export async function stats(req, res) {
  const { id } = req.user;
  const { timeZone } = req.validated.query;
  const [counts, recent, upcoming, followUps, weekly] = await Promise.all([
    byStatus(id),
    pool.query(
      "SELECT * FROM applications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 5",
      [id],
    ),
    pool.query(
      `SELECT i.*, a.company FROM interviews i JOIN applications a ON a.id = i.application_id
      WHERE a.user_id = $1 AND i.status = 'Scheduled' AND i.scheduled_at >= now() ORDER BY i.scheduled_at LIMIT 5`,
      [id],
    ),
    suggestions(id, timeZone, 5),
    applicationActivity(id, timeZone),
  ]);
  return send(res, {
    total: statuses.reduce((total, status) => total + counts[status], 0),
    counts,
    recent: recent.rows,
    upcoming: upcoming.rows,
    follow_ups: followUps,
    weekly,
  });
}

export async function get(req, res) {
  const {
    rows: [row],
  } = await pool.query(
    "SELECT * FROM applications WHERE id = $1 AND user_id = $2",
    [req.validated.params.id, req.user.id],
  );
  return send(res, found(row));
}

export async function create(req, res) {
  const input = req.validated.body;
  const row = await transaction(async (client) => {
    const {
      rows: [created],
    } = await client.query(
      `INSERT INTO applications
      (user_id, company, role, status, applied_date, notes, job_url, source, location, priority)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [req.user.id, ...fields.map((field) => input[field])],
    );
    await client.query(
      "INSERT INTO status_history (application_id, new_status) VALUES ($1, $2)",
      [created.id, created.status],
    );
    return created;
  });
  return send(res, row, 201);
}

export async function update(req, res) {
  const id = req.validated.params.id;
  const input = req.validated.body;
  const row = await transaction(async (client) => {
    const {
      rows: [current],
    } = await client.query(
      `SELECT a.*, EXISTS (SELECT FROM status_history h WHERE h.application_id = a.id AND h.new_status <> 'Saved') AS has_submitted
       FROM applications a WHERE a.id = $1 AND a.user_id = $2 FOR UPDATE`,
      [id, req.user.id],
    );
    found(current);
    const values = "company" in input ? input : { ...current, ...input };
    if (current.has_submitted || values.status !== "Saved") {
      values.applied_date ??= current.applied_date;
    }
    if (values.status !== "Saved" && !values.applied_date)
      fail(400, "Enter the applied date before changing status.");
    const {
      rows: [updated],
    } = await client.query(
      `UPDATE applications SET company = $1, role = $2,
      status = $3, applied_date = $4, notes = $5, job_url = $6, source = $7, location = $8, priority = $9,
      updated_at = now() WHERE id = $10 AND user_id = $11 RETURNING *`,
      [...fields.map((field) => values[field]), id, req.user.id],
    );
    if (current.status !== updated.status) {
      await client.query(
        "INSERT INTO status_history (application_id, old_status, new_status) VALUES ($1,$2,$3)",
        [id, current.status, updated.status],
      );
    }
    return updated;
  });
  return send(res, row);
}

export async function remove(req, res) {
  const {
    rows: [row],
  } = await pool.query(
    "DELETE FROM applications WHERE id = $1 AND user_id = $2 RETURNING id",
    [req.validated.params.id, req.user.id],
  );
  found(row);
  return send(res, null);
}

export async function history(req, res) {
  const { rows } = await pool.query(
    `SELECT h.id, h.old_status, h.new_status, h.changed_at FROM applications a
    LEFT JOIN status_history h ON h.application_id = a.id WHERE a.user_id = $1 AND a.id = $2
    ORDER BY h.changed_at, h.id`,
    [req.user.id, req.validated.params.id],
  );
  found(rows[0]);
  return send(
    res,
    rows.filter((row) => row.id !== null),
  );
}
