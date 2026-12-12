import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";

test("CareerPilot account isolation, CRUD, filters, and status counts", async (t) => {
  assert.ok(
    process.env.TEST_DATABASE_URL,
    "Set TEST_DATABASE_URL to a separate PostgreSQL database.",
  );
  const testUrl = new URL(process.env.TEST_DATABASE_URL);
  if (process.env.DATABASE_URL) {
    const mainUrl = new URL(process.env.DATABASE_URL);
    assert.notEqual(
      testUrl.host + testUrl.pathname,
      mainUrl.host + mainUrl.pathname,
      "Use a separate test database.",
    );
  }
  const schema = `test_${randomBytes(8).toString("hex")}`;
  const admin = new pg.Pool({ connectionString: testUrl.toString() });
  t.after(async () => {
    try {
      await admin.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    } finally {
      await admin.end();
    }
  });
  await admin.query(`CREATE SCHEMA ${schema}`);
  testUrl.searchParams.set("options", `-c search_path=${schema}`);
  process.env.DATABASE_URL = testUrl.toString();
  delete process.env.SUPABASE_CA_CERT;
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  process.env.FRONTEND_ORIGIN = "http://localhost:5173";
  process.env.NODE_ENV = "test";
  const { pool } = await import("../config/db.js");
  t.after(() => pool.end());
  await pool.query(
    await readFile(new URL("../database/schema.sql", import.meta.url), "utf8"),
  );
  const { app } = await import("../app.js");
  const server = app.listen(0, "127.0.0.1");
  await new Promise((done) => server.once("listening", done));
  t.after(() => new Promise((done) => server.close(done)));

  async function call(
    status,
    path,
    method = "GET",
    body,
    cookie = "",
    headers = {},
  ) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api${path}`,
      {
        method,
        headers: {
          cookie,
          "Content-Type": "application/json",
          Origin: "http://localhost:5173",
          "X-CSRF-Protection": "1",
          ...headers,
        },
        body: JSON.stringify(body),
      },
    );
    const result = await response.json();
    assert.equal(
      response.status,
      status,
      `${method} ${path}: ${JSON.stringify(result)}`,
    );
    assert.equal(result.success, status < 400);
    return { data: result.data, cookie: response.headers.get("set-cookie") };
  }

  await call(200, "/health");
  const password = "careerpilot-test-password";
  const account = {
    name: "Alice Example",
    email: " Alice@example.test ",
    password,
    confirm_password: password,
  };
  await call(401, "/applications");
  await call(403, "/auth/register", "POST", account, "", {
    Origin: "http://other.example",
  });
  await call(400, "/auth/register", "POST", {
    ...account,
    confirm_password: "wrong",
  });
  const registered = await call(201, "/auth/register", "POST", account);
  assert.equal(registered.data.email, "alice@example.test");
  assert.match(registered.cookie, /HttpOnly/);
  assert.match(registered.cookie, /SameSite=Lax/);
  await call(409, "/auth/register", "POST", {
    ...account,
    email: "ALICE@example.test",
  });
  await call(401, "/auth/login", "POST", {
    email: account.email,
    password: "wrong-password",
  });
  const alice = (
    await call(200, "/auth/login", "POST", { email: account.email, password })
  ).cookie.split(";")[0];
  const bob = (
    await call(201, "/auth/register", "POST", {
      ...account,
      name: "Bob Example",
      email: "bob@example.test",
    })
  ).cookie.split(";")[0];
  assert.equal(
    (await call(200, "/auth/me", "GET", undefined, alice)).data.name,
    "Alice Example",
  );

  const date = (days) =>
    new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const applied = {
    company: "Northstar",
    role: "Engineer",
    status: "Applied",
    applied_date: date(-7),
    notes: "Confirm next steps",
    source: "Referral",
  };
  await call(
    400,
    "/applications",
    "POST",
    { ...applied, applied_date: "2026-02-30" },
    alice,
  );
  await call(
    400,
    "/applications",
    "POST",
    { ...applied, job_url: "javascript:example" },
    alice,
  );
  await call(400, "/applications", "POST", { ...applied, user_id: 2 }, alice);
  const main = (await call(201, "/applications", "POST", applied, alice)).data;
  const newer = (
    await call(
      201,
      "/applications",
      "POST",
      { ...applied, company: "Northbridge", applied_date: date(-6) },
      alice,
    )
  ).data;
  const saved = (
    await call(
      201,
      "/applications",
      "POST",
      {
        ...applied,
        company: "Example Studio",
        status: "Saved",
        applied_date: null,
      },
      alice,
    )
  ).data;
  const item = `/applications/${main.id}`;
  assert.deepEqual(
    (await call(200, "/applications", "GET", undefined, bob)).data,
    [],
  );
  for (const method of ["GET", "PUT", "DELETE"])
    await call(404, item, method, method === "PUT" ? applied : undefined, bob);
  const normalized = (
    await call(
      200,
      "/applications?search=north&status=Applied&sort=oldest",
      "GET",
      undefined,
      alice,
    )
  ).data;
  assert.deepEqual(
    normalized.map(({ id }) => id),
    [main.id, newer.id],
  );
  assert.equal(
    (await call(200, "/applications?search=%25", "GET", undefined, alice)).data
      .length,
    0,
  );
  await call(400, "/applications?sort=invalid", "GET", undefined, alice);
  await call(
    400,
    `/applications/${saved.id}`,
    "PUT",
    { status: "Applied" },
    alice,
  );

  const edited = await call(
    200,
    item,
    "PUT",
    { ...applied, status: "Interview" },
    alice,
  );
  assert.equal(edited.data.status, "Interview");
  const stats = await call(200, "/applications/stats", "GET", undefined, alice);
  assert.equal(stats.data.counts.Interview, 1);
  assert.equal(stats.data.total, 3);
  assert.equal(
    (await call(200, "/applications/stats", "GET", undefined, bob)).data.total,
    0,
  );
  await call(200, item, "DELETE", undefined, alice);
  await call(404, item, "GET", undefined, alice);
  assert.match(
    (await call(200, "/auth/logout", "POST", undefined, alice)).cookie,
    /careerpilot_session=;/,
  );
});
