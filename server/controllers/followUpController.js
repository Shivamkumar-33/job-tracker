import { pool, transaction } from "../config/db.js";
import { fail, found, send } from "../middleware/errors.js";

export async function suggestions(userId, timeZone, limit = null) {
  const { rows } = await pool.query(
    `SELECT candidate.* FROM (
    SELECT a.id AS application_id, a.company, a.role, a.applied_date,
      greatest(a.applied_date, (a.last_contact_at AT TIME ZONE $2)::date) AS last_activity
    FROM applications a WHERE a.user_id = $1 AND a.status = 'Applied'
    AND NOT EXISTS (SELECT FROM follow_ups f WHERE f.application_id = a.id AND NOT f.is_completed)
  ) candidate WHERE last_activity <= (now() AT TIME ZONE $2)::date - 7
    ORDER BY last_activity, application_id LIMIT $3`,
    [userId, timeZone, limit],
  );
  return rows;
}

export async function suggest(req, res) {
  return send(
    res,
    await suggestions(req.user.id, req.validated.query.timeZone),
  );
}

export async function list(req, res) {
  const { rows } = await pool.query(
    `SELECT f.*, a.company, a.role FROM follow_ups f JOIN applications a ON a.id = f.application_id
    WHERE a.user_id = $1 ORDER BY f.is_completed, f.reminder_at, f.id`,
    [req.user.id],
  );
  return send(res, rows);
}

export async function create(req, res) {
  const { application_id, reminder_at } = req.validated.body;
  try {
    const {
      rows: [row],
    } = await pool.query(
      `INSERT INTO follow_ups (application_id, reminder_at)
      SELECT id, $1 FROM applications WHERE id = $2 AND user_id = $3 RETURNING *`,
      [reminder_at, application_id, req.user.id],
    );
    return send(res, found(row), 201);
  } catch (error) {
    if (
      error.code === "23505" &&
      error.constraint === "follow_ups_one_pending_idx"
    )
      fail(409, "This application already has a pending follow-up.");
    throw error;
  }
}

export async function update(req, res) {
  const id = req.validated.params.id;
  const input = req.validated.body;
  const row = await transaction(async (client) => {
    const {
      rows: [current],
    } = await client.query(
      `SELECT f.* FROM follow_ups f JOIN applications a ON a.id = f.application_id
      WHERE f.id = $1 AND a.user_id = $2 FOR UPDATE OF a, f`,
      [id, req.user.id],
    );
    found(current, "Follow-up");
    if (input.is_completed && current.is_completed) return current;
    if (current.is_completed)
      fail(409, "Schedule a new reminder for completed follow-ups.");
    if (input.is_completed) {
      const {
        rows: [updated],
      } = await client.query(
        "UPDATE follow_ups SET is_completed = true, completed_at = now() WHERE id = $1 RETURNING *",
        [id],
      );
      await client.query(
        "UPDATE applications SET last_contact_at = $1, updated_at = now() WHERE id = $2 AND user_id = $3",
        [updated.completed_at, current.application_id, req.user.id],
      );
      return updated;
    }
    const {
      rows: [updated],
    } = await client.query(
      "UPDATE follow_ups SET reminder_at = $1 WHERE id = $2 RETURNING *",
      [input.reminder_at, id],
    );
    return updated;
  });
  return send(res, row);
}

export async function remove(req, res) {
  const {
    rows: [row],
  } = await pool.query(
    `DELETE FROM follow_ups f USING applications a
    WHERE a.id = f.application_id AND a.user_id = $1 AND f.id = $2 RETURNING f.id`,
    [req.user.id, req.validated.params.id],
  );
  found(row, "Follow-up");
  return send(res, null);
}
