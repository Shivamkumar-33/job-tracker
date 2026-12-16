import { createHmac } from "node:crypto";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { pool } from "../database/runtimeDatabase.js";
import { fail } from "./errors.js";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 20;

export function authLimit(scope, maxAttempts = MAX_ATTEMPTS) {
  return rateLimit({
    windowMs: WINDOW_MS,
    limit: maxAttempts,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skipSuccessfulRequests: scope === "login",
    passOnStoreError: false,

    keyGenerator(req) {
      const network = ipKeyGenerator(req.ip);
      const windowId = Math.floor(Date.now() / WINDOW_MS);

      const digest = createHmac("sha256", process.env.JWT_SECRET)
        .update(`${scope}:${network}`)
        .digest("hex");

      return `${digest}:${windowId}`;
    },

    store: {
      prefix: scope,

      async increment(key) {
        const windowId = Number(key.split(":")[1]);
        const resetTime = new Date((windowId + 1) * WINDOW_MS);

        await pool.query(`
          DELETE FROM app_private.auth_limits
          WHERE expires_at < now() - interval '1 minute'
        `);

        const {
          rows: [row],
        } = await pool.query(
          `INSERT INTO app_private.auth_limits AS limits (
            bucket,
            hits,
            expires_at
          )
          VALUES ($1, 1, $2)
          ON CONFLICT (bucket)
          DO UPDATE SET hits = limits.hits + 1
          RETURNING hits`,
          [key, resetTime]
        );

        const totalHits = Number(row.hits);

        if (totalHits === maxAttempts + 1) {
          console.warn("Authentication limit reached:", scope);
        }

        return { totalHits, resetTime };
      },

      async decrement(key) {
        await pool.query(
          `UPDATE app_private.auth_limits
           SET hits = greatest(0, hits - 1)
           WHERE bucket = $1`,
          [key]
        );
      },

      async resetKey(key) {
        await pool.query(
          `DELETE FROM app_private.auth_limits
           WHERE bucket = $1`,
          [key]
        );
      },
    },

    handler() {
      fail(429, "Too many authentication attempts. Try again later.");
    },
  });
}