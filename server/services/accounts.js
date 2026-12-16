import bcrypt from "bcrypt";
import { pool } from "../database/runtimeDatabase.js";
import { createSession } from "../middleware/auth.js";
import { fail } from "../middleware/errors.js";

const PASSWORD_COST = Number(process.env.BCRYPT_ROUNDS ?? 12);
if (
  !Number.isInteger(PASSWORD_COST) ||
  PASSWORD_COST < 10 ||
  PASSWORD_COST > 15
) {
  throw new Error("BCRYPT_ROUNDS must be an integer from 10 to 15.");
}

const DUMMY_PASSWORD_HASH = await bcrypt.hash(
  "unused-account-password",
  PASSWORD_COST,
);

export async function registerAccount({
  email,
  password,
  firstName,
  lastName,
}) {
  const name = firstName
    ? `${firstName} ${lastName}`
    : email.split("@")[0].slice(0, 120);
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

    const session = await createSession(user.id, client);

    await client.query("COMMIT");

    return { user, session };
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

  const passwordHash = user?.password_hash ?? DUMMY_PASSWORD_HASH;
  const isPasswordValid = await bcrypt.compare(password, passwordHash);

  if (!user || !isPasswordValid) {
    fail(401, "Incorrect email or password.");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
  };
}
