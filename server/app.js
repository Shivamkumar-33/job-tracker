import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { pool } from "./config/db.js";
import { requireUser } from "./middleware/auth.js";
import { errorHandler, fail, send } from "./middleware/errors.js";
import authRoutes from "./routes/authRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import interviewRoutes from "./routes/interviewRoutes.js";
import followUpRoutes from "./routes/followUpRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";

const origins = (process.env.FRONTEND_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
if (!origins.length)
  throw new Error("Set FRONTEND_ORIGIN to the allowed application origin.");
const allowedOrigins = new Set(origins);
const production = process.env.NODE_ENV === "production";
const app = express();
app.set("trust proxy", Number(process.env.TRUST_PROXY || 0));
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        upgradeInsecureRequests: production ? [] : null,
        styleSrcAttr: ["'unsafe-inline'"],
      },
    },
    strictTransportSecurity: production,
  }),
);
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(
  "/api",
  cors({
    origin: (origin, done) => done(null, allowedOrigins.has(origin)),
    credentials: true,
  }),
);
app.use("/api", (req, res, next) => {
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    (!allowedOrigins.has(req.get("Origin")) ||
      req.get("X-CSRF-Protection") !== "1")
  ) {
    fail(403, "Request origin could not be verified.");
  }
  next();
});
app.use(express.json({ limit: "32kb" }), cookieParser());
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
  } catch {
    fail(503, "Database unavailable.");
  }
  return send(res, { status: "ok" });
});
app.use("/api/auth", authRoutes);
app.use("/api/applications", requireUser, applicationRoutes);
app.use("/api/interviews", requireUser, interviewRoutes);
app.use("/api/follow-ups", requireUser, followUpRoutes);
app.use("/api/analytics", requireUser, analyticsRoutes);
app.use("/api", () => fail(404, "API endpoint not found."));

const dist = fileURLToPath(new URL("../client/dist/", import.meta.url));
const index = fileURLToPath(
  new URL("../client/dist/index.html", import.meta.url),
);
if (existsSync(index)) {
  app.use(express.static(dist));
  app.get("/{*path}", (req, res) => res.sendFile(index));
}
app.use(errorHandler);

export { app };
