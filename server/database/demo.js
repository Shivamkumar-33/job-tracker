import bcrypt from "bcrypt";
import { pool } from "../config/db.js";

const email = "reviewer@shortlist.example";
const password = "Shortlist-Demo-2026";

try {
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    "INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING",
    ["Demo Reviewer", email, hash],
  );
  const { rows } = await pool.query(
    "SELECT password_hash FROM users WHERE email = $1",
    [email],
  );
  if (!(await bcrypt.compare(password, rows[0].password_hash))) {
    throw new Error("The demo address already belongs to a different account.");
  }
  console.log("Demo login is ready.");
} finally {
  await pool.end();
}
