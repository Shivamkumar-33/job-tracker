import {
  createApplication,
  deleteApplication,
  getApplication,
  getApplicationStats,
  listApplications,
  updateApplication,
} from "../database/applications.js";
import { fail, found, send } from "../middleware/errors.js";

export async function list(req, res) {
  const rows = await listApplications(req.user.id, req.validated.query);
  return send(res, rows);
}

export async function stats(req, res) {
  const summary = await getApplicationStats(req.user.id);
  return send(res, summary);
}

export async function get(req, res) {
  const row = await getApplication(req.user.id, req.validated.params.id);
  return send(res, found(row));
}

export async function create(req, res) {
  const requestKey = req.get("Idempotency-Key");
  if (requestKey !== undefined && !/^[a-zA-Z0-9_-]{1,128}$/.test(requestKey)) {
    fail(400, "Send a valid Idempotency-Key.");
  }
  const { application, conflict } = await createApplication(
    req.user.id,
    req.validated.body,
    requestKey,
  );
  if (conflict)
    fail(
      409,
      "This Idempotency-Key was used with different application details.",
    );
  if (!application)
    fail(410, "The application created with this Idempotency-Key was deleted.");
  return send(res, application, 201);
}

export async function update(req, res) {
  const row = await updateApplication(
    req.user.id,
    req.validated.params.id,
    req.validated.body,
  );
  return send(res, found(row));
}

export async function remove(req, res) {
  const row = await deleteApplication(req.user.id, req.validated.params.id);
  found(row);
  return send(res, null);
}
