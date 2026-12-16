import jwt from "jsonwebtoken";
import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";
import { pool } from "../database/runtimeDatabase.js";
import { fail } from "./errors.js";

const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32 || secret.startsWith("replace-with")) {
  throw new Error("Set JWT_SECRET to at least 32 random characters.");
}
const claims = { issuer: "careerpilot", audience: "careerpilot-api" };
const uuid = z.uuid();
const live = `s.expires_at > clock_timestamp()
  AND s.last_used_at > clock_timestamp() - interval '30 minutes'`;
export const SESSION_COOKIE_NAME = "roleward_refresh";
export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/api/auth",
};

function credentials(userId, sessionId) {
  const refreshToken = sessionId + "." + randomBytes(32).toString("base64url");
  const accessToken = jwt.sign({ sid: sessionId }, secret, {
    ...claims,
    subject: userId,
    jwtid: randomUUID(),
    algorithm: "HS256",
    expiresIn: "15m",
  });
  return { accessToken, refreshToken };
}

function digest(value) {
  return createHash("sha256").update(value).digest();
}

function refreshId(value) {
  if (typeof value !== "string") return;
  const parts = value.split(".");
  if (
    parts.length === 2 &&
    uuid.safeParse(parts[0]).success &&
    /^[\w-]{43}$/.test(parts[1])
  )
    return parts[0];
}

export async function createSession(userId, database = pool) {
  const id = randomUUID();
  const tokens = credentials(userId, id);
  await database.query(
    "DELETE FROM app_private.auth_sessions WHERE expires_at <= now()",
  );
  const {
    rows: [row],
  } = await database.query(
    `INSERT INTO app_private.auth_sessions (id, user_id, family_id, refresh_token_hash, expires_at)
     VALUES ($1, $2, $1, $3, now() + interval '8 hours') RETURNING expires_at`,
    [id, userId, digest(tokens.refreshToken)],
  );
  return { ...tokens, expires: row.expires_at };
}

export async function renewSession(value, expectedId) {
  const id = refreshId(value);
  if (!id || (expectedId && expectedId !== id)) fail(401, "Please log in.");
  const hash = digest(value);
  const db = await pool.connect();
  let session;
  let conflict = false;
  let releaseError;
  try {
    await db.query("BEGIN");
    const {
      rows: [row],
    } = await db.query(
      `SELECT s.refresh_token_hash, s.expires_at, u.id, u.name, u.email
       FROM app_private.auth_sessions s JOIN app_private.users u ON u.id = s.user_id
       WHERE s.id = $1 AND ${live} FOR UPDATE OF s`,
      [id],
    );
    if (row && timingSafeEqual(hash, row.refresh_token_hash)) {
      const tokens = credentials(row.id, id);
      await db.query(
        "INSERT INTO app_private.used_refresh_tokens (session_id, token_hash) VALUES ($1,$2)",
        [id, hash],
      );
      const updated = await db.query(
        `UPDATE app_private.auth_sessions s SET refresh_token_hash = $2, last_used_at = clock_timestamp()
         WHERE s.id = $1 AND ${live}`,
        [id, digest(tokens.refreshToken)],
      );
      if (updated.rowCount) {
        session = {
          ...tokens,
          expires: row.expires_at,
          user: { id: row.id, name: row.name, email: row.email },
        };
      }
    } else if (row) {
      const {
        rows: [spent],
      } = await db.query(
        `SELECT used_at > clock_timestamp() - interval '3 seconds' AS racing
         FROM app_private.used_refresh_tokens WHERE session_id = $1 AND token_hash = $2`,
        [id, hash],
      );
      conflict = spent?.racing;
      if (spent && !conflict)
        await db.query("DELETE FROM app_private.auth_sessions WHERE id = $1", [
          id,
        ]);
    }
    await db.query("COMMIT");
  } catch (error) {
    try {
      await db.query("ROLLBACK");
    } catch (cause) {
      releaseError = cause;
    }
    throw error;
  } finally {
    db.release(releaseError);
  }
  if (conflict) fail(409, "Another request renewed this session. Try again.");
  if (!session) fail(401, "Please log in.");
  return session;
}

function verifyAccess(token, ignoreExpiration = false) {
  try {
    const payload = jwt.verify(token, secret, {
      ...claims,
      algorithms: ["HS256"],
      ignoreExpiration,
    });
    if (
      Number.isInteger(payload.exp) &&
      uuid.safeParse(payload.sub).success &&
      uuid.safeParse(payload.sid).success
    )
      return payload;
  } catch {
    /* Invalid credentials. */
  }
}

export async function revokeSession(token, refresh) {
  const access = verifyAccess(token, true);
  const cookieId = refreshId(refresh);
  // A different tab may have replaced this tab's refresh cookie.
  const fallbackId = access ? null : cookieId;
  await pool.query(
    `DELETE FROM app_private.auth_sessions s WHERE (s.id = $1 AND s.user_id = $2)
     OR (s.id = $3 AND (s.refresh_token_hash = $4 OR EXISTS
       (SELECT 1 FROM app_private.used_refresh_tokens WHERE session_id = s.id AND token_hash = $4)))`,
    [access?.sid, access?.sub, fallbackId, fallbackId ? digest(refresh) : null],
  );
  return !access || !cookieId || access.sid === cookieId;
}

export function bearerToken(req) {
  return /^Bearer ([^\s]+)$/i.exec(req.get("Authorization") || "")?.[1];
}

export async function requireUser(req, res, next) {
  const payload = verifyAccess(bearerToken(req));
  if (!payload) fail(401, "Please log in.");
  const {
    rows: [user],
  } = await pool.query(
    `UPDATE app_private.auth_sessions s SET last_used_at = clock_timestamp()
     FROM app_private.users u WHERE u.id = $1 AND s.user_id = u.id AND s.id = $2 AND ${live}
     RETURNING u.id, u.name, u.email`,
    [payload.sub, payload.sid],
  );
  if (!user) fail(401, "Please log in.");
  req.user = user;
  next();
}
