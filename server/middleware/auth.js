import jwt from "jsonwebtoken";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { pool } from "../config/db.js";
import { fail } from "./errors.js";

const secret = process.env.JWT_SECRET;
const userId = z.uuid();
if (!secret || secret.length < 32 || secret.startsWith("replace-with")) {
  throw new Error("Set JWT_SECRET to at least 32 random characters.");
}

export const cookieName = "careerpilot_session";
export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

function digest(token) {
  return createHash("sha256").update(token).digest();
}

export async function createSession(id, database = pool) {
  const sessionId = randomUUID();
  const token = jwt.sign({}, secret, {
    jwtid: sessionId,
    subject: String(id),
    algorithm: "HS256",
    expiresIn: "2h",
  });
  await database.query(
    "DELETE FROM app_private.auth_sessions WHERE expires_at <= now()",
  );
  await database.query(
    "INSERT INTO app_private.auth_sessions (user_id, refresh_token_hash, family_id, expires_at) VALUES ($1, $2, $3, now() + interval '2 hours')",
    [id, digest(token), sessionId],
  );
  return token;
}

export function setSessionCookie(res, token) {
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: 7_200_000 });
}

export async function revokeSession(token) {
  if (typeof token === "string")
    await pool.query(
      "DELETE FROM app_private.auth_sessions WHERE refresh_token_hash = $1",
      [digest(token)],
    );
}

export async function requireUser(req, res, next) {
  let subject;
  try {
    subject = jwt.verify(req.cookies[cookieName], secret, {
      algorithms: ["HS256"],
    }).sub;
  } catch {
    fail(401, "Please log in.");
  }
  if (!userId.safeParse(subject).success) fail(401, "Please log in.");
  const {
    rows: [user],
  } = await pool.query(
    `SELECT u.id, u.name, u.email FROM app_private.users u
      JOIN app_private.auth_sessions s ON s.user_id = u.id
      WHERE u.id = $1 AND s.refresh_token_hash = $2 AND s.expires_at > now()`,
    [subject, digest(req.cookies[cookieName])],
  );
  if (!user) fail(401, "Please log in.");
  req.user = user;
  next();
}
