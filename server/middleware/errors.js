export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

export function send(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

export function found(row, label = "Application") {
  if (!row) fail(404, `${label} not found.`);
  return row;
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = error.status || 500;
  if (status >= 500)
    console.error("CareerPilot request failed", status, error.code);
  const message =
    status >= 500
      ? status === 503
        ? "Database unavailable."
        : "Something went wrong. Try again."
      : error.type === "entity.parse.failed"
        ? "Send valid JSON."
        : error.message;
  return res.status(status).json({ success: false, message });
}
