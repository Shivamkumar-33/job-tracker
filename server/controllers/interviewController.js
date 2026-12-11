import { pool } from "../config/db.js";
import { found, send } from "../middleware/errors.js";

const fields = [
  "title",
  "interview_round",
  "scheduled_at",
  "meeting_url",
  "notes",
  "status",
];

export async function list(req, res) {
  const { rows } = await pool.query(
    `SELECT i.*, a.company, a.role FROM interviews i JOIN applications a ON a.id = i.application_id
    WHERE a.user_id = $1 ORDER BY i.scheduled_at, i.id`,
    [req.user.id],
  );
  return send(res, rows);
}

export async function create(req, res) {
  const input = req.validated.body;
  const {
    rows: [row],
  } = await pool.query(
    `INSERT INTO interviews
    (application_id, title, interview_round, scheduled_at, meeting_url, notes, status)
    SELECT id, $1, $2, $3, $4, $5, $6 FROM applications WHERE id = $7 AND user_id = $8 RETURNING *`,
    [...fields.map((field) => input[field]), input.application_id, req.user.id],
  );
  return send(res, found(row), 201);
}

export async function update(req, res) {
  const {
    rows: [row],
  } = await pool.query(
    `UPDATE interviews i SET title = $1, interview_round = $2, scheduled_at = $3,
    meeting_url = $4, notes = $5, status = $6, updated_at = now() FROM applications a
    WHERE a.id = i.application_id AND a.user_id = $7 AND i.id = $8 RETURNING i.*`,
    [
      ...fields.map((field) => req.validated.body[field]),
      req.user.id,
      req.validated.params.id,
    ],
  );
  return send(res, found(row, "Interview"));
}

export async function remove(req, res) {
  const {
    rows: [row],
  } = await pool.query(
    `DELETE FROM interviews i USING applications a
    WHERE a.id = i.application_id AND a.user_id = $1 AND i.id = $2 RETURNING i.id`,
    [req.user.id, req.validated.params.id],
  );
  found(row, "Interview");
  return send(res, null);
}
