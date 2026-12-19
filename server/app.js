import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";

import { verifyDatabaseReadiness } from "./database/runtimeDatabase.js";
import { requireUser } from "./middleware/auth.js";
import { errorHandler, fail, send } from "./middleware/errors.js";
import authRoutes from "./routes/authRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";

const isProduction = process.env.NODE_ENV === "production";

const allowedOrigins = new Set(
  (process.env.FRONTEND_ORIGIN || process.env.RENDER_EXTERNAL_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

const trustProxy = Number(process.env.TRUST_PROXY ?? 0);
const SAFE_HTTP_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

if (!allowedOrigins.size) {
  throw new Error("Set FRONTEND_ORIGIN to the allowed application origin.");
}

if (!Number.isInteger(trustProxy) || trustProxy < 0) {
  throw new Error("TRUST_PROXY must be a non-negative integer.");
}

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", trustProxy);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        upgradeInsecureRequests: isProduction ? [] : null,
        styleSrcAttr: ["'unsafe-inline'"],
      },
    },
    strictTransportSecurity: isProduction,
  }),
);

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.use(
  "/api",
  cors({
    origin(origin, callback) {
      callback(null, allowedOrigins.has(origin));
    },
    credentials: true,
  }),
);

// CSRF protection for state-changing requests
app.use("/api", (req, res, next) => {
  const isSafeMethod = SAFE_HTTP_METHODS.has(req.method);
  const isAllowedOrigin = allowedOrigins.has(req.get("Origin"));
  const hasCsrfHeader = req.get("X-CSRF-Protection") === "1";

  if (!isSafeMethod && (!isAllowedOrigin || !hasCsrfHeader)) {
    fail(403, "Request origin could not be verified.");
  }

  next();
});

app.use("/api", express.json({ limit: "32kb" }), cookieParser());

app.get("/api/health", async (req, res) => {
  try {
    await verifyDatabaseReadiness();
  } catch {
    fail(503, "Database unavailable.");
  }

  return send(res, { status: "ok" });
});

app.use("/api/auth", authRoutes);

app.use("/api/applications", requireUser, applicationRoutes);

app.use("/api", () => {
  fail(404, "API endpoint not found.");
});

// Serve the production frontend
const CLIENT_DIST_PATH = fileURLToPath(
  new URL("../client/dist/", import.meta.url),
);

const CLIENT_INDEX_PATH = fileURLToPath(
  new URL("../client/dist/index.html", import.meta.url),
);

if (existsSync(CLIENT_INDEX_PATH)) {
  app.use(express.static(CLIENT_DIST_PATH));

  app.get("/{*path}", (req, res) => {
    res.sendFile(CLIENT_INDEX_PATH);
  });
}

app.use(errorHandler);

export { app };
