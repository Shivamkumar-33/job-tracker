export function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

export function send(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

export function found(row) {
  if (!row) {
    fail(404, "Application not found.");
  }

  return row;
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const errorStatus = error.status ?? error.statusCode;

  const status =
    Number.isInteger(errorStatus) &&
    errorStatus >= 400 &&
    errorStatus <= 599
      ? errorStatus
      : 500;

  let message = error.message || "Request failed.";

  if (status >= 500) {
    console.error("CareerPilot request failed:", {
      status,
      code: error.code,
    });

    message =
      status === 503
        ? "Database unavailable."
        : "Something went wrong. Try again.";
  } else if (error.type === "entity.parse.failed") {
    message = "Send valid JSON.";
  } else if (error.type === "entity.too.large") {
    message = "Request body is too large.";
  }

  return res.status(status).json({
    success: false,
    message,
  });
}