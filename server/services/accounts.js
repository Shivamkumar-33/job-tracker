import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import { createSession } from "../middleware/auth.js";
import { fail } from "../middleware/errors.js";

const passwordCost = 12;
const missingUserHash = await bcrypt.hash(
  "unused-account-password",
  passwordCost,
);

export async function registerAccount({ name, email, password }) {
  const hash = await bcrypt.hash(password, passwordCost);
  const client = await pool.connect();
  let rollbackError;
  try {
    await client.query("BEGIN");
    const {
      rows: [user],
    } = await client.query(
      `INSERT INTO app_private.users (name, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING RETURNING id, name, email`,
      [name, email, hash],
    );
    if (!user) fail(409, "An account already uses that email.");
    const token = await createSession(user.id, client);
    await client.query("COMMIT");
    return { user, token };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (cause) {
      rollbackError = cause;
    }
    throw error;
  } finally {
    client.release(rollbackError);
  }
}

export async function authenticateAccount({ email, password }) {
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
  return { id: user.id, name: user.name, email: user.email };
}
