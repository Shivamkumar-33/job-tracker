import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import { fail } from "./errors.js";

const secret = process.env.JWT_SECRET;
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

export function setSession(res, id) {
  const token = jwt.sign({}, secret, {
    subject: String(id),
    algorithm: "HS256",
    expiresIn: "2h",
  });
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: 7_200_000 });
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
  if (!/^[1-9]\d{0,9}$/.test(subject) || Number(subject) > 2147483647)
    fail(401, "Please log in.");
  const {
    rows: [user],
  } = await pool.query("SELECT id, name, email FROM users WHERE id = $1", [
    subject,
  ]);
  if (!user) fail(401, "Please log in.");
  req.user = user;
  next();
}
