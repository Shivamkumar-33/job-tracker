import { createHmac } from "node:crypto";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { pool } from "../config/db.js";
import { fail } from "./errors.js";

const windowMs = 15 * 60 * 1000;

export function authLimit(scope) {
  return rateLimit({
    windowMs,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: scope === "login",
    keyGenerator(req) {
      const network = ipKeyGenerator(req.ip);
      const window = Math.floor(Date.now() / windowMs);
      const digest = createHmac("sha256", process.env.JWT_SECRET)
        .update(scope + ":" + network)
        .digest("hex");
      return `${digest}:${window}`;
    },
    store: {
      prefix: scope,
      async increment(key) {
        const resetTime = new Date((Number(key.split(":")[1]) + 1) * windowMs);
        await pool.query(
          "DELETE FROM app_private.auth_limits WHERE expires_at < now() - interval '1 minute'",
        );
        const {
          rows: [row],
        } = await pool.query(
          `INSERT INTO app_private.auth_limits AS a (bucket, hits, expires_at)
           VALUES ($1, 1, $2) ON CONFLICT (bucket)
           DO UPDATE SET hits = a.hits + 1 RETURNING hits`,
          [key, resetTime],
        );
        if (row.hits === 21)
          console.warn("Authentication limit reached", scope);
        return { totalHits: row.hits, resetTime };
      },
      async decrement(key) {
        await pool.query(
          "UPDATE app_private.auth_limits SET hits = greatest(0, hits - 1) WHERE bucket = $1",
          [key],
        );
      },
      async resetKey(key) {
        await pool.query(
          "DELETE FROM app_private.auth_limits WHERE bucket = $1",
          [key],
        );
      },
    },
    handler: () =>
      fail(429, "Too many authentication attempts. Try again later."),
  });
}
