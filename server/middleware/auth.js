import jwt from "jsonwebtoken";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { pool } from "../database/runtimeDatabase.js";
import { fail } from "./errors.js";

const secret = process.env.JWT_SECRET;
const userIdSchema = z.uuid();
const SESSION_DURATION = 15 * 60 * 1000;

if (!secret || secret.length < 32 || secret.startsWith("replace-with")) {
  throw new Error("Set JWT_SECRET to at least 32 random characters.");
}

// Keep the cookie name and JWT claims compatible with existing sessions.
export const SESSION_COOKIE_NAME = "careerpilot_session";

export const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

const SESSION_TOKEN_CLAIMS = { issuer: "careerpilot", audience: "careerpilot-api" };

function hashToken(token) {
  return createHash("sha256").update(token).digest();
}

export async function createSession(userId, database = pool) {
  const sessionId = randomUUID();

  const token = jwt.sign({}, secret, {
    ...SESSION_TOKEN_CLAIMS,
    jwtid: sessionId,
    subject: String(userId),
    algorithm: "HS256",
    expiresIn: SESSION_DURATION / 1000,
  });

  await database.query(`
    DELETE FROM app_private.auth_sessions
    WHERE expires_at <= now()
  `);

  await database.query(
    `INSERT INTO app_private.auth_sessions (
      user_id,
      refresh_token_hash,
      family_id,
      expires_at
    )
    VALUES ($1, $2, $3, now() + ($4 * interval '1 millisecond'))`,
    [userId, hashToken(token), sessionId, SESSION_DURATION],
  );

  return token;
}

export function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    ...SESSION_COOKIE_OPTIONS,
    maxAge: SESSION_DURATION,
  });
}

export async function revokeSession(token) {
  if (typeof token !== "string" || !token) return;

  await pool.query(
    `DELETE FROM app_private.auth_sessions
     WHERE refresh_token_hash = $1`,
    [hashToken(token)],
  );
}

export async function sessionUser(token) {
  if (typeof token !== "string" || !token) {
    return fail(401, "Please log in.");
  }

  let payload;

  try {
    payload = jwt.verify(token, secret, {
      ...SESSION_TOKEN_CLAIMS,
      algorithms: ["HS256"],
    });
  } catch {
    return fail(401, "Please log in.");
  }

  if (
    !Number.isInteger(payload?.exp) ||
    !userIdSchema.safeParse(payload?.sub).success
  ) {
    return fail(401, "Please log in.");
  }

  const {
    rows: [user],
  } = await pool.query(
    `SELECT u.id, u.name, u.email
     FROM app_private.users u
     JOIN app_private.auth_sessions s ON s.user_id = u.id
     WHERE u.id = $1
       AND s.refresh_token_hash = $2
       AND s.expires_at > now()`,
    [payload.sub, hashToken(token)],
  );

  if (!user) {
    return fail(401, "Please log in.");
  }

  return user;
}

export function bearerToken(req) {
  return /^Bearer ([^\s]+)$/i.exec(req.get("Authorization") || "")?.[1];
}

export async function requireUser(req, res, next) {
  req.user = await sessionUser(bearerToken(req));
  next();
}
