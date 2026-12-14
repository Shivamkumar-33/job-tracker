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
  let message = error.message;
  if (status >= 500) {
    console.error("CareerPilot request failed", status, error.code);
    message =
      status === 503
        ? "Database unavailable."
        : "Something went wrong. Try again.";
  } else if (error.type === "entity.parse.failed") {
    message = "Send valid JSON.";
  }
  return res.status(status).json({ success: false, message });
}
