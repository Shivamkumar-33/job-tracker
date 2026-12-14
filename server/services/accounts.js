import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import { createSession } from "../middleware/auth.js";
import { fail } from "../middleware/errors.js";

const PASSWORD_COST = 12;

const dummyPasswordHash = await bcrypt.hash(
  "unused-account-password",
  PASSWORD_COST,
);

export async function registerAccount({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, PASSWORD_COST);
  const client = await pool.connect();

  let rollbackError;

  try {
    await client.query("BEGIN");

    const {
      rows: [user],
    } = await client.query(
      `INSERT INTO app_private.users (name, email, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id, name, email`,
      [name, email, passwordHash],
    );

    if (!user) {
      fail(409, "An account already uses that email.");
    }

    const token = await createSession(user.id, client);

    await client.query("COMMIT");

    return { user, token };
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (cause) {
      rollbackError = cause;
      console.error("Registration rollback failed:", cause.code);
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
    `SELECT id, name, email, password_hash
     FROM app_private.users
     WHERE email = $1`,
    [email],
  );

  const passwordHash = user?.password_hash ?? dummyPasswordHash;
  const passwordMatches = await bcrypt.compare(password, passwordHash);

  if (!user || !passwordMatches) {
    fail(401, "Incorrect email or password.");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}