import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import { cookieName, cookieOptions, setSession } from "../middleware/auth.js";
import { fail, send } from "../middleware/errors.js";

const passwordCost = 12;
const missingUserHash = await bcrypt.hash(
  "unused-account-password",
  passwordCost,
);

export async function register(req, res) {
  const { name, email, password } = req.validated.body;
  const hash = await bcrypt.hash(password, passwordCost);
  const {
    rows: [user],
  } = await pool.query(
    `
    INSERT INTO app_private.users (name, email, password_hash) VALUES ($1, $2, $3)
    ON CONFLICT (email) DO NOTHING RETURNING id, name, email`,
    [name, email, hash],
  );
  if (!user) fail(409, "An account already uses that email.");
  setSession(res, user.id);
  return send(res, user, 201);
}

export async function login(req, res) {
  const { email, password } = req.validated.body;
  const {
    rows: [user],
  } = await pool.query(
    "SELECT id, name, email, password_hash FROM app_private.users WHERE email = $1",
    [email],
  );
  const matches = await bcrypt.compare(
    password,
    user?.password_hash ?? missingUserHash,
  );
  if (!user || !matches) fail(401, "Incorrect email or password.");
  setSession(res, user.id);
  return send(res, { id: user.id, name: user.name, email: user.email });
}

export function logout(req, res) {
  res.clearCookie(cookieName, cookieOptions);
  return send(res, null);
}

export function me(req, res) {
  return send(res, req.user);
}
