import { pool } from "../config/db.js";
import { send } from "../middleware/errors.js";
import { statuses } from "../validators/schemas.js";

export async function byStatus(userId) {
  const { rows } = await pool.query(
    "SELECT status, count(*)::int AS count FROM applications WHERE user_id = $1 GROUP BY status",
    [userId],
  );
  return Object.assign(
    Object.fromEntries(statuses.map((status) => [status, 0])),
    Object.fromEntries(rows.map(({ status, count }) => [status, count])),
  );
}

export async function applicationActivity(userId, timeZone) {
  const { rows } = await pool.query(
    `WITH weeks AS (
    SELECT (date_trunc('week', now() AT TIME ZONE $2)::date - 7 * week_offset)::date AS week
    FROM generate_series(0, 7) AS weeks_back(week_offset)
  ) SELECT w.week, count(a.id)::int AS count FROM weeks w LEFT JOIN applications a
    ON a.user_id = $1 AND a.applied_date >= w.week AND a.applied_date < w.week + 7
    AND EXISTS (SELECT FROM status_history h WHERE h.application_id = a.id AND h.new_status <> 'Saved')
    GROUP BY w.week ORDER BY w.week`,
    [userId, timeZone],
  );
  return rows;
}

export async function analytics(req, res) {
  const { id } = req.user;
  const [counts, weekly, sources, stages] = await Promise.all([
    byStatus(id),
    applicationActivity(id, req.validated.query.timeZone),
    pool.query(
      "SELECT coalesce(source, 'Unspecified') AS source, count(*)::int AS count FROM applications WHERE user_id = $1 GROUP BY 1 ORDER BY 2 DESC, 1",
      [id],
    ),
    pool.query(
      `SELECT count(DISTINCT a.id) FILTER (WHERE h.new_status <> 'Saved')::int AS submitted,
      count(DISTINCT a.id) FILTER (WHERE h.new_status = 'Interview')::int AS interviewed,
      count(DISTINCT a.id) FILTER (WHERE h.new_status = 'Offered')::int AS offered
      FROM applications a JOIN status_history h ON h.application_id = a.id WHERE a.user_id = $1`,
      [id],
    ),
  ]);
  const { submitted, interviewed, offered } = stages.rows[0];
  return send(res, {
    submitted,
    interview_rate: submitted ? interviewed / submitted : 0,
    offer_rate: submitted ? offered / submitted : 0,
    counts,
    sources: sources.rows,
    weekly,
  });
}
