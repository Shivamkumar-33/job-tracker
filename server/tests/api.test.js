import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import pg from "pg";
import { createDatabasePool } from "../config/database.js";
import { migrate } from "../database/migrate.js";

const run = promisify(execFile);

test("production database configuration requires verified TLS", async (t) => {
  const keys = ["NODE_ENV", "DATABASE_URL", "SUPABASE_CA_CERT"];
  const originalEnv = keys.map((key) => [key, process.env[key]]);
  t.after(() => {
    for (const [key, value] of originalEnv) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  process.env.NODE_ENV = "production";
  delete process.env.SUPABASE_CA_CERT;
  const url = "postgresql://test_role:unused@localhost/isolated_test";
  for (const query of ["", "?sslmode=disable", "?sslmode=no-verify"]) {
    process.env.DATABASE_URL = url + query;
    assert.throws(() => createDatabasePool("DATABASE_URL"), /verified TLS/);
  }
  process.env.DATABASE_URL = url + "?sslmode=verify-full";
  const pool = createDatabasePool("DATABASE_URL");
  await pool.end();
  assert.deepEqual(pool.options.ssl, { rejectUnauthorized: true });
  process.env.DATABASE_URL += "&uselibpqcompat=true";
  assert.throws(
    () => createDatabasePool("DATABASE_URL"),
    /sslmode URL parameter/,
  );
});

test("CareerPilot account isolation, CRUD, filters, and status counts", async (t) => {
  assert.ok(
    process.env.TEST_DATABASE_URL,
    "Set TEST_DATABASE_URL to a separate PostgreSQL database.",
  );
  const testUrl = new URL(process.env.TEST_DATABASE_URL);
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(testUrl.hostname) &&
      /test/i.test(testUrl.pathname),
    "Use a dedicated local test server and a test database.",
  );
  if (process.env.DATABASE_URL) {
    const mainUrl = new URL(process.env.DATABASE_URL);
    assert.notEqual(
      testUrl.host + testUrl.pathname,
      mainUrl.host + mainUrl.pathname,
      "Use a separate test database.",
    );
  }
  const admin = new pg.Pool({ connectionString: testUrl.toString() });
  const databases = [];
  let createdRole = false;
  let pool;
  let server;
  t.after(async () => {
    try {
      if (server) await new Promise((done) => server.close(done));
      await pool?.end();
      for (const database of databases) {
        await admin.query(`DROP DATABASE ${database} WITH (FORCE)`);
      }
      if (createdRole) await admin.query("DROP ROLE shortlist_runtime");
    } finally {
      await admin.end();
    }
  });
  await admin.query(
    await readFile(
      new URL("../database/runtime-role.sql", import.meta.url),
      "utf8",
    ),
  );
  createdRole = true;
  const runtimePassword = randomBytes(32).toString("hex");
  // PostgreSQL utility statements do not accept parameters. This value is hex.
  await admin.query(
    `ALTER ROLE shortlist_runtime PASSWORD '${runtimePassword}'`,
  );

  async function createTestDatabase() {
    const name = `shortlist_test_${randomBytes(8).toString("hex")}`;
    await admin.query(`CREATE DATABASE ${name}`);
    databases.push(name);
    const url = new URL(testUrl);
    url.pathname = name;
    return url;
  }

  const freshUrl = await createTestDatabase();
  await t.test(
    "fresh migrations are atomic, repeatable and serialized",
    async () => {
      const fresh = new pg.Pool({ connectionString: freshUrl.href });
      try {
        await fresh.query("CREATE TABLE public.users (id integer)");
        await assert.rejects(migrate(fresh), /Expected both legacy tables/);
        const {
          rows: [state],
        } = await fresh.query(
          "SELECT to_regnamespace('app_private') AS private_schema",
        );
        assert.equal(state.private_schema, null);
        await fresh.query("DROP TABLE public.users");
        const results = await Promise.all([migrate(fresh), migrate(fresh)]);
        assert.deepEqual(results.map((result) => result.length).sort(), [0, 2]);
        assert.deepEqual(await migrate(fresh), []);
        const { stdout } = await run(
          process.execPath,
          [fileURLToPath(new URL("../database/setup.js", import.meta.url))],
          {
            env: {
              ...process.env,
              NODE_ENV: "test",
              SUPABASE_CA_CERT: "",
              MIGRATION_DATABASE_URL: freshUrl.href,
            },
          },
        );
        assert.match(stdout, /Database is up to date/);
      } finally {
        await fresh.end();
      }
    },
  );

  const upgradeUrl = await createTestDatabase();
  const legacy = new pg.Pool({ connectionString: upgradeUrl.href });
  const legacyPassword = "previous-shortlist-user-password";
  await t.test(
    "legacy upgrade preserves accounts, metadata and ownership",
    async () => {
      try {
        const { default: bcrypt } = await import("bcrypt");
        const hash = await bcrypt.hash(legacyPassword, 12);
        await legacy.query(
          await readFile(
            new URL("../database/schema.sql", import.meta.url),
            "utf8",
          ),
        );
        await legacy.query(
          `INSERT INTO users (name, email, password_hash, created_at)
           VALUES ('Legacy User', 'legacy@example.test', $1, '2024-01-01T00:00:00Z')`,
          [hash],
        );
        await legacy.query(`
        INSERT INTO applications (user_id, company, role, status, applied_date,
          notes, job_url, source, location, priority, created_at, updated_at)
        SELECT id, 'Existing employer', 'Developer', 'Applied', '2024-01-02',
          'Existing notes', 'https://example.test', 'Referral', 'Remote', 'High',
          '2024-01-02T00:00:00Z', '2024-01-03T00:00:00Z' FROM users
      `);
        assert.equal((await migrate(legacy)).length, 2);
        const {
          rows: [record],
        } = await legacy.query(`
        SELECT a.*, u.email, u.password_hash, u.created_at AS user_created
        FROM app_private.applications a JOIN app_private.users u ON a.user_id = u.id
      `);
        assert.match(record.id, /^[\da-f-]{36}$/);
        assert.equal(record.email, "legacy@example.test");
        assert.equal(record.password_hash, hash);
        assert.equal(
          record.user_created.toISOString(),
          "2024-01-01T00:00:00.000Z",
        );
        assert.equal(record.job_role, "Developer");
        assert.equal(record.job_url, "https://example.test");
        assert.equal(record.source, "Referral");
        assert.equal(record.location, "Remote");
        assert.equal(record.priority, "High");
        assert.equal(
          record.updated_at.toISOString(),
          "2024-01-03T00:00:00.000Z",
        );
        const {
          rows: [archive],
        } = await legacy.query(`
        SELECT to_regclass('public.users') AS public_users,
          (SELECT count(*)::int FROM app_private_legacy.applications) AS archived,
          has_schema_privilege('shortlist_runtime', 'app_private_legacy', 'USAGE') AS runtime_access
      `);
        assert.deepEqual(archive, {
          public_users: null,
          archived: 1,
          runtime_access: false,
        });
      } finally {
        await legacy.end();
      }
    },
  );

  testUrl.pathname = upgradeUrl.pathname;
  testUrl.username = "shortlist_runtime";
  testUrl.password = runtimePassword;
  testUrl.search = "";
  process.env.DATABASE_URL = testUrl.toString();
  delete process.env.SUPABASE_CA_CERT;
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  process.env.FRONTEND_ORIGIN = "http://localhost:5173";
  process.env.NODE_ENV = "test";
  const runtime = await import("../config/db.js");
  pool = runtime.pool;
  await runtime.verifyRuntimeDatabase();
  await assert.rejects(pool.query("SELECT * FROM app_private.auth_sessions"), {
    code: "42501",
  });
  await assert.rejects(
    pool.query("CREATE TABLE app_private.unwanted (id int)"),
    {
      code: "42501",
    },
  );
  const { app } = await import("../app.js");
  server = app.listen(0, "127.0.0.1");
  await new Promise((done) => server.once("listening", done));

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
  const legacyLogin = await call(200, "/auth/login", "POST", {
    email: "legacy@example.test",
    password: legacyPassword,
  });
  const legacyCookie = legacyLogin.cookie.split(";")[0];
  const upgraded = await call(
    200,
    "/applications",
    "GET",
    undefined,
    legacyCookie,
  );
  assert.equal(upgraded.data[0].role, "Developer");
  assert.equal(upgraded.data[0].user_id, legacyLogin.data.id);
  await call(400, "/applications/1", "GET", undefined, legacyCookie);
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
  const publicUser = {
    id: registered.data.id,
    name: account.name,
    email: "alice@example.test",
  };
  assert.deepEqual(registered.data, publicUser);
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
  await call(401, "/auth/login", "POST", {
    email: "missing@example.test",
    password,
  });
  const login = await call(200, "/auth/login", "POST", {
    email: account.email,
    password,
  });
  assert.deepEqual(login.data, publicUser);
  const alice = login.cookie.split(";")[0];
  const bob = (
    await call(201, "/auth/register", "POST", {
      ...account,
      name: "Bob Example",
      email: "bob@example.test",
    })
  ).cookie.split(";")[0];
  assert.deepEqual(
    (await call(200, "/auth/me", "GET", undefined, alice)).data,
    publicUser,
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
