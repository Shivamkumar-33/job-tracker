import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";

import pg from "pg";

export async function createTestDatabaseServer(t) {
  assert.ok(
    process.env.TEST_DATABASE_URL,
    "Set TEST_DATABASE_URL to a database on a disposable PostgreSQL cluster.",
  );
  const testUrl = new URL(process.env.TEST_DATABASE_URL);
  assert.ok(
    ["postgres:", "postgresql:"].includes(testUrl.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(testUrl.hostname) &&
      /test/i.test(testUrl.pathname) &&
      !testUrl.search &&
      !testUrl.hash,
    "Use a dedicated local test server and a test database without URL options.",
  );

  const admin = new pg.Pool({
    connectionString: testUrl.href,
    connectionTimeoutMillis: 5000,
  });
  const databases = [];
  let hasCreatedRuntimeRole = false;

  t.after(async () => {
    try {
      for (const database of databases) {
        await admin.query(`DROP DATABASE ${database} WITH (FORCE)`);
      }
      if (hasCreatedRuntimeRole) await admin.query("DROP ROLE shortlist_runtime");
    } finally {
      await admin.end();
    }
  });

  // CREATE ROLE fails if the login is already present, protecting existing roles.
  await admin.query(
    await readFile(
      new URL("../database/runtime-role.sql", import.meta.url),
      "utf8",
    ),
  );
  hasCreatedRuntimeRole = true;
  const runtimePassword = randomBytes(32).toString("hex");
  // PostgreSQL utility statements do not accept parameters. This value is hex.
  await admin.query(
    `ALTER ROLE shortlist_runtime PASSWORD '${runtimePassword}'`,
  );

  async function createDatabase() {
    const name = `roleward_test_${randomBytes(8).toString("hex")}`;
    await admin.query(`CREATE DATABASE ${name}`);
    databases.push(name);
    const url = new URL(testUrl);
    url.pathname = name;
    return url;
  }

  function runtimeUrl(databaseUrl) {
    const url = new URL(databaseUrl);
    url.username = "shortlist_runtime";
    url.password = runtimePassword;
    return url.href;
  }

  return { createDatabase, runtimeUrl };
}
