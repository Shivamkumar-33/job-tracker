import {
  createApplication,
  deleteApplication,
  getApplication,
  getApplicationStats,
  listApplications,
  updateApplication,
  updateApplicationFavorite,
  updateApplicationStatus,
} from "../database/applications.js";
import { fail, found, send } from "../middleware/errors.js";

const IDEMPOTENCY_KEY_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export async function listApplicationRecords(req, res) {
  const applications = await listApplications(
    req.user.id,
    req.validated.query
  );

  return send(res, applications);
}

export async function getApplicationSummary(req, res) {
  const summary = await getApplicationStats(req.user.id, req.validated.query.asOf);

  return send(res, summary);
}

export async function getApplicationRecord(req, res) {
  const application = await getApplication(
    req.user.id,
    req.validated.params.id
  );

  return send(res, found(application));
}

export async function createApplicationRecord(req, res) {
  const requestKey = req.get("Idempotency-Key");

  if (
    requestKey !== undefined &&
    !IDEMPOTENCY_KEY_PATTERN.test(requestKey)
  ) {
    fail(400, "Send a valid Idempotency-Key.");
  }

  const { application, hasConflict } = await createApplication(
    req.user.id,
    req.validated.body,
    requestKey
  );

  if (hasConflict) {
    fail(
      409,
      "This Idempotency-Key was used with different application details."
    );
  }

  if (!application) {
    fail(410, "The application created with this Idempotency-Key was deleted.");
  }

  return send(res, application, 201);
}

export async function updateApplicationRecord(req, res) {
  const application = await updateApplication(
    req.user.id,
    req.validated.params.id,
    req.validated.body
  );

  return send(res, found(application));
}

export async function changeApplicationStatus(req, res) {
  try {
    const application = await updateApplicationStatus(
      req.user.id,
      req.validated.params.id,
      req.validated.body,
    );
    return send(res, found(application));
  } catch (error) {
    if (error.code === "23514") fail(400, "Enter the applied date.");
    throw error;
  }
}

export async function deleteApplicationRecord(req, res) {
  const application = await deleteApplication(
    req.user.id,
    req.validated.params.id
  );

  found(application);

  return send(res, null);
}

export async function changeApplicationFavorite(req, res) {
  const application = await updateApplicationFavorite(
    req.user.id,
    req.validated.params.id,
    req.validated.body.is_favorite,
  );

  return send(res, found(application));
}
