import {
  createApplication,
  deleteApplication,
  getApplication,
  getApplicationStats,
  listApplications,
  updateApplication,
} from "../database/applications.js";
import { found, send } from "../middleware/errors.js";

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
  const row = await createApplication(req.user.id, req.validated.body);
  return send(res, row, 201);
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
