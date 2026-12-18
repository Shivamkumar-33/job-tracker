import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import pg from "pg";
import { createDatabasePool } from "../database/createDatabasePool.js";
import { migrate } from "../database/migrate.js";
import { createTestDatabaseServer } from "./testDatabase.js";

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
  for (const query of ["", "?sslmode=disable"]) {
    process.env.DATABASE_URL = url + query;
    assert.throws(() => createDatabasePool("DATABASE_URL"), /verified TLS/);
  }
  process.env.DATABASE_URL = url + "?sslmode=no-verify";
  assert.throws(
    () => createDatabasePool("DATABASE_URL"),
    /unsupported sslmode/,
  );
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

test("Roleward account isolation, CRUD, filters, and status counts", async (t) => {
  let pool;
  let server;
  t.after(async () => {
    if (server) await new Promise((done) => server.close(done));
    await pool?.end();
  });
  const { createDatabase, runtimeUrl } = await createTestDatabaseServer(t);

  const freshUrl = await createDatabase();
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
        const holder = await fresh.connect();
        try {
          await holder.query("BEGIN");
          await holder.query("SELECT pg_advisory_xact_lock(631631, 739247)");
          await assert.rejects(migrate(fresh), { code: "55P03" });
        } finally {
          await holder.query("ROLLBACK");
          holder.release();
        }
        const results = await Promise.all([migrate(fresh), migrate(fresh)]);
        const [skipped, applied] = results.sort((a, b) => a.length - b.length);
        assert.deepEqual(skipped, []);
        assert.ok(applied.includes("007_application_job_details.sql"));
        assert.ok(applied.includes("008_application_favorites.sql"));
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

  const upgradeUrl = await createDatabase();
  const legacy = new pg.Pool({ connectionString: upgradeUrl.href });
  const legacyPassword = "legacy-roleward-test-password";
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
        assert.ok(
          (await migrate(legacy)).includes("005_application_create_keys.sql"),
        );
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
        assert.equal(record.job_type, null);
        assert.equal(record.work_mode, null);
        assert.equal(record.is_favorite, false);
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

  process.env.DATABASE_URL = runtimeUrl(upgradeUrl);
  delete process.env.SUPABASE_CA_CERT;
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  process.env.FRONTEND_ORIGIN = "http://localhost:5173";
  process.env.NODE_ENV = "test";
  process.env.TRUST_PROXY = "0";
  process.env.BCRYPT_ROUNDS = "10";
  const runtime = await import("../database/runtimeDatabase.js");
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

  const accessTokens = new Map();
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
          ...(accessTokens.has(cookie) && {
            Authorization: "Bearer " + accessTokens.get(cookie),
          }),
          "Content-Type": "application/json",
          Origin: "http://localhost:5173",
          "X-CSRF-Protection": "1",
          ...headers,
        },
        body: JSON.stringify(body),
      },
    );
    const result = await response.json();
    const accepted = Array.isArray(status) ? status : [status];
    assert.ok(accepted.includes(response.status),
      `${method} ${path} returned ${response.status}, expected ${accepted.join(" or ")}: ${result.message ?? response.statusText}`);
    assert.equal(result.success, response.status < 400);
    if (path === "/auth/login" && status === 401)
      assert.equal(result.message, "Incorrect email or password.");
    const issuedCookie = response.headers.get("set-cookie");
    if (issuedCookie && result.data?.accessToken)
      accessTokens.set(issuedCookie.split(";")[0], result.data.accessToken);
    return {
      status: response.status,
      data: result.data?.user ?? result.data,
      cookie: response.headers.get("set-cookie"),
    };
  }

  await call(200, "/health");
  await t.test("health rejects missing session token write privileges", async () => {
    const admin = new pg.Pool({ connectionString: upgradeUrl.href });
    try {
      await admin.query(`
        REVOKE INSERT (token_hash) ON app_private.used_refresh_tokens
        FROM shortlist_runtime
      `);
      await assert.rejects(
        runtime.verifyRuntimeDatabase(),
        /shortlist_runtime is missing session privileges/,
      );
      await call(503, "/health");
    } finally {
      await admin.query(`
        GRANT INSERT (token_hash) ON app_private.used_refresh_tokens
        TO shortlist_runtime
      `);
      await admin.end();
    }
    await call(200, "/health");
  });
  await t.test("startup and health reject incomplete application migrations", async () => {
    const admin = new pg.Pool({ connectionString: upgradeUrl.href });
    try {
      for (const column of ["job_type", "work_mode", "is_favorite"]) {
        await admin.query(`ALTER TABLE app_private.applications RENAME COLUMN ${column} TO missing_for_test`);
        try {
          await assert.rejects(runtime.verifyRuntimeDatabase(), { code: "42703" });
          await call(503, "/health");
        } finally {
          await admin.query(`ALTER TABLE app_private.applications RENAME COLUMN missing_for_test TO ${column}`);
        }
      }
    } finally {
      await admin.end();
    }
    await runtime.verifyRuntimeDatabase();
    await call(200, "/health");
  });
  await call(200, "/auth/logout", "POST", undefined, "roleward_refresh=j%3A%7B%7D");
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
  assert.equal(upgraded.data.items[0].role, "Developer");
  assert.equal(upgraded.data.items[0].user_id, legacyLogin.data.id);
  await call(400, "/applications/1", "GET", undefined, legacyCookie);
  const password = "roleward-test-password";
  const account = {
    firstName: " Alice ",
    lastName: " Rivera ",
    email: " Alice@example.test ",
    password,
  };
  await call(401, "/applications");
  await call(403, "/auth/register", "POST", account, "", {
    Origin: "http://other.example",
  });
  for (const invalid of [
    { email: "missing-domain" },
    { firstName: " " },
    { firstName: "Alice\0Name" },
    { lastName: "Rivera\0Name" },
    { lastName: undefined },
    { firstName: "a".repeat(120) },
    { password: "short" },
    { password: "\u00e9".repeat(37) },
  ]) {
    await call(400, "/auth/register", "POST", { ...account, ...invalid });
  }
  await t.test(
    "signup rolls back the account if session creation fails",
    async () => {
      const owner = new pg.Pool({ connectionString: upgradeUrl.toString() });
      try {
        await owner.query(
          "ALTER TABLE app_private.auth_sessions ADD CONSTRAINT simulate_write_failure CHECK (false) NOT VALID",
        );
        const failed = await call(500, "/auth/register", "POST", account);
        assert.equal(failed.cookie, null);
        const result = await owner.query(
          "SELECT id FROM app_private.users WHERE email = $1",
          ["alice@example.test"],
        );
        assert.equal(result.rowCount, 0);
      } finally {
        try {
          await owner.query(
            "ALTER TABLE app_private.auth_sessions DROP CONSTRAINT IF EXISTS simulate_write_failure",
          );
        } finally {
          await owner.end();
        }
      }
    },
  );
  const registered = await call(201, "/auth/register", "POST", account);
  const publicUser = {
    id: registered.data.id,
    name: "Alice Rivera",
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
  let alice = login.cookie.split(";")[0];
  const restored = await call(200, "/auth/session", "POST", undefined, alice, {
    Authorization: "",
  });
  alice = restored.cookie.split(";")[0];
  await call(401, "/auth/me", "GET", undefined, alice, { Authorization: "" });
  await call(401, "/auth/me", "GET", undefined, "", {
    Authorization: "Bearer invalid",
  });
  await t.test(
    "expired access JWT can renew with its separate cookie",
    async (t) => {
      const jwt = (await import("jsonwebtoken")).default;
      const { iat, exp } = jwt.decode(accessTokens.get(alice));
      assert.equal(exp - iat, 900);
      await call(200, "/auth/me", "GET", undefined, alice);
      t.mock.timers.enable({ apis: ["Date"], now: exp * 1000 - 1000 });
      await call(200, "/auth/me", "GET", undefined, alice);
      t.mock.timers.tick(1000);
      await call(401, "/auth/me", "GET", undefined, alice);
      alice = (await call(200, "/auth/session", "POST", undefined, alice)).cookie.split(";")[0];
    },
  );
  await t.test("rotation races, replay and server-side session deadlines", async () => {
    const admin = new pg.Pool({ connectionString: upgradeUrl.href });
    try {
      const loginCookie = async () => (await call(200, "/auth/login", "POST", {
        email: publicUser.email, password,
      })).cookie.split(";")[0];
      const old = await loginCookie();
      const results = await Promise.all([1, 2].map(() =>
        call([200, 409], "/auth/session", "POST", undefined, old)));
      assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
      const current = results.find(r => r.status === 200).cookie.split(";")[0];
      assert.ok(old !== current);
      const id = current.split("=")[1].split(".")[0];
      await admin.query("UPDATE app_private.used_refresh_tokens SET used_at = now() - interval '4 seconds' WHERE session_id = $1", [id]);
      await call(401, "/auth/session", "POST", undefined, old);
      await call(401, "/applications", "GET", undefined, current);
      await call(401, "/auth/session", "POST", undefined, current);
      for (const deadline of ["last_used_at = now() - interval '30 minutes'", "expires_at = now()"]) {
        const cookie = await loginCookie();
        await admin.query(`UPDATE app_private.auth_sessions SET ${deadline} WHERE id = $1`, [cookie.split("=")[1].split(".")[0]]);
        await call(401, "/applications", "GET", undefined, cookie);
        await call(401, "/auth/session", "POST", undefined, cookie);
      }
    } finally {
      await admin.end();
    }
  });
  const bob = (
    await call(201, "/auth/register", "POST", {
      password,
      email: "bob@example.test",
    })
  ).cookie.split(";")[0];

  await t.test("a lost refresh response requires login once the old cookie ages out", async () => {
    const old = (await call(200, "/auth/login", "POST", { email: publicUser.email, password })).cookie.split(";")[0];
    await call(200, "/auth/session", "POST", undefined, old);
    // Keep sending the old cookie, as a browser would if it never received Set-Cookie.
    await call(409, "/auth/session", "POST", undefined, old);
    const admin = new pg.Pool({ connectionString: upgradeUrl.href });
    try {
      const sessionId = old.split("=")[1].split(".")[0];
      await admin.query(
        "UPDATE app_private.used_refresh_tokens SET used_at = now() - interval '4 seconds' WHERE session_id = $1",
        [sessionId],
      );
      await call(401, "/auth/session", "POST", undefined, old);
      const fresh = (await call(200, "/auth/login", "POST", { email: publicUser.email, password })).cookie.split(";")[0];
      assert.deepEqual((await call(200, "/auth/me", "GET", undefined, fresh)).data, publicUser);
    } finally {
      await admin.end();
    }
  });

  await t.test("logout with a different tab's cookie revokes only the bearer session", async () => {
    const oldTab = (await call(200, "/auth/login", "POST", { email: publicUser.email, password })).cookie.split(";")[0];
    const oldTabToken = accessTokens.get(oldTab);
    const logout = await call(200, "/auth/logout", "POST", undefined, bob, {
      Authorization: "Bearer " + oldTabToken,
    });
    assert.equal(logout.cookie, null);
    await call(401, "/auth/me", "GET", undefined, oldTab);
    await call(401, "/auth/session", "POST", undefined, oldTab);
    await call(200, "/auth/me", "GET", undefined, bob);
  });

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
  for (const invalid of [
    { applied_date: "2026-02-30" },
    { applied_date: "0000-01-01" },
    { job_url: "javascript:example" },
    { job_url: "https://example.test/job\0posting" },
    { company: "North\0star" },
    { role: "Engineer\0" },
    { notes: "Confirm\0next steps" },
    { location: "City\0name" },
  ]) {
    await call(400, "/applications", "POST", { ...applied, ...invalid }, alice);
  }
  await call(400, "/applications", "POST", { ...applied, user_id: 2 }, alice);
  const main = (await call(201, "/applications", "POST", { ...applied, job_type: "Full-time" }, alice)).data;
  const newer = (
    await call(
      201,
      "/applications",
      "POST",
      { ...applied, company: "Northbridge", applied_date: date(-6), job_type: "Full-time" },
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
        job_type: "Internship",
        work_mode: "Hybrid",
      },
      alice,
    )
  ).data;
  const item = `/applications/${main.id}`;
  await t.test("status updates enforce ownership and preserve application details", async () => {
    const path = `/applications/${saved.id}/status`;
    const change = { status: "Applied", applied_date: date(-3) };
    await call(401, path, "PATCH", change);
    await call(404, path, "PATCH", change, bob);
    await call(400, path, "PATCH", { status: "Interview" }, alice);
    await call(400, path, "PATCH", { ...change, applied_date: "0000-01-01" }, alice);
    await call(400, path, "PATCH", { ...change, notes: "replacement" }, alice);
    const updated = (await call(200, path, "PATCH", change, alice)).data;
    assert.deepEqual(updated, { ...saved, ...change, updated_at: updated.updated_at });
    const moved = (await call(200, path, "PATCH", { status: "Saved" }, alice)).data;
    assert.equal(moved.applied_date, change.applied_date);
    Object.assign(saved, moved);
  });
  await t.test(
    "an invalid status change preserves the saved application",
    async () => {
      const path = `/applications/${saved.id}`;
      await call(400, path, "PUT", { ...applied, applied_date: null }, alice);
      assert.deepEqual(
        (await call(200, path, "GET", undefined, alice)).data,
        saved,
      );
    },
  );
  await t.test(
    "anonymous users cannot read counts or update an application",
    async () => {
      await call(401, "/applications/stats");
      await call(401, item, "PUT", applied);
      assert.deepEqual(
        (await call(200, item, "GET", undefined, alice)).data,
        main,
      );
    },
  );
  assert.deepEqual(
    (await call(200, "/applications", "GET", undefined, bob)).data.items,
    [],
  );
  for (const method of ["GET", "PUT", "DELETE"])
    await call(404, item, method, method === "PUT" ? applied : undefined, bob);
  assert.deepEqual(
    (
      await call(
        200,
        "/applications?search=north&status=Applied",
        "GET",
        undefined,
        bob,
      )
    ).data.items,
    [],
  );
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
    normalized.items.map(({ id }) => id),
    [main.id, newer.id],
  );
  assert.equal(
    (await call(200, "/applications?search=%25", "GET", undefined, alice)).data
      .items.length,
    0,
  );
  await call(400, "/applications?sort=invalid", "GET", undefined, alice);
  await call(400, "/applications?search=North%00star", "GET", undefined, alice);
  await t.test("title search and favorite filters paginate within the signed-in account", async () => {
    const favoritePath = `${item}/favorite`;
    const favorite = { is_favorite: true };
    assert.equal(main.is_favorite, false);
    await call(401, favoritePath, "PATCH", favorite);
    await call(404, favoritePath, "PATCH", favorite, bob);
    await call(400, favoritePath, "PATCH", { is_favorite: "true" }, alice);
    await call(400, favoritePath, "PATCH", { ...favorite, company: "Unexpected" }, alice);
    await call(400, "/applications?favorites=yes", "GET", undefined, alice);
    await call(400, "/applications?job_type=Unknown", "GET", undefined, alice);

    for (const id of [main.id, newer.id]) {
      const path = `/applications/${id}/favorite`;
      const expected = { id, ...favorite };
      assert.deepEqual((await call(200, path, "PATCH", favorite, alice)).data, expected);
      assert.deepEqual((await call(200, path, "PATCH", favorite, alice)).data, expected);
    }
    const query = "/applications?search=eNGineER&job_type=Full-time&status=Applied&favorites=true&sort=newest&limit=1";
    const first = (await call(200, query, "GET", undefined, alice)).data;
    const second = (await call(200, query + "&page=2", "GET", undefined, alice)).data;
    assert.deepEqual(first.items.map(({ id }) => id), [newer.id]);
    assert.equal(first.hasNext, true);
    assert.deepEqual(second.items.map(({ id }) => id), [main.id]);
    assert.equal(second.hasNext, false);
    assert.equal(second.items[0].is_favorite, true);
    assert.deepEqual((await call(200, query, "GET", undefined, bob)).data.items, []);
    await call(200, `/applications/${newer.id}/favorite`, "PATCH", { is_favorite: false }, alice);
    const remaining = (await call(200, query, "GET", undefined, alice)).data;
    assert.deepEqual(remaining.items.map(({ id }) => id), [main.id]);
  });
  for (const page of [1, 2]) {
    const { data } = await call(
      200,
      `/applications?search=north&sort=oldest&limit=1&page=${page}`,
      "GET",
      undefined,
      alice,
    );
    assert.equal(data.items[0].id, page === 1 ? main.id : newer.id);
    assert.equal(data.hasNext, page === 1);
    assert.equal("notes" in data.items[0], false);
  }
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
    { ...applied, status: "Interview", job_type: "Full-time", work_mode: "Remote" },
    alice,
  );
  assert.equal(edited.data.status, "Interview");
  assert.equal(edited.data.job_type, "Full-time");
  assert.equal(edited.data.work_mode, "Remote");
  assert.equal(edited.data.is_favorite, true);
  const legacyEdit = await call(200, item, "PUT", { ...applied, status: "Interview" }, alice);
  assert.equal(legacyEdit.data.job_type, "Full-time");
  assert.equal(legacyEdit.data.work_mode, "Remote");
  const cleared = await call(
    200,
    item,
    "PUT",
    { ...applied, status: "Interview", job_type: null },
    alice,
  );
  const updated = (await call(200, item, "GET", undefined, alice)).data;
  assert.deepEqual(updated, cleared.data);
  assert.equal(updated.job_type, null);
  assert.equal(updated.work_mode, "Remote");
  const stats = await call(200, "/applications/stats", "GET", undefined, alice);
  assert.equal(stats.data.counts.Interview, 1);
  assert.equal(stats.data.total, 3);
  assert.equal(
    (await call(200, "/applications/stats", "GET", undefined, bob)).data.total,
    0,
  );
  await t.test("dashboard activity and recent records are scoped to their owner", async () => {
    const path = `/applications/stats?asOf=${date(-7)}`;
    await call(401, path);
    await call(400, "/applications/stats?asOf=2026-02-30", "GET", undefined, alice);
    const analytics = (await call(200, path, "GET", undefined, alice)).data;
    assert.equal(analytics.total, stats.data.total);
    assert.deepEqual(analytics.counts, stats.data.counts);
    assert.equal(analytics.asOf, date(-7));
    assert.equal(analytics.weekly.length, 8);
    assert.equal(analytics.monthly.length, 6);
    for (const series of [analytics.weekly, analytics.monthly]) {
      assert.deepEqual(series.map(({ count }) => count), [
        ...Array(series.length - 1).fill(0), 1,
      ]);
    }
    assert.deepEqual(analytics.recent.map(({ id }) => id), [saved.id, newer.id, main.id]);
    const other = (await call(200, path, "GET", undefined, bob)).data;
    assert.equal(other.total, 0);
    assert.deepEqual(other.recent, []);
    assert.ok([...other.weekly, ...other.monthly].every(({ count }) => count === 0));
  });
  await call(200, item, "DELETE", undefined, alice);
  await call(404, item, "GET", undefined, alice);
  await t.test(
    "create keys serialize retries and are scoped to the account",
    async () => {
      const headers = { "Idempotency-Key": "test-create-retry" };
      const post = (
        status,
        body = applied,
        cookie = alice,
        keyHeaders = headers,
      ) => call(status, "/applications", "POST", body, cookie, keyHeaders);
      await post(400, applied, alice, { "Idempotency-Key": "invalid key" });
      const [first, retry] = await Promise.all([post(201), post(201)]);
      assert.deepEqual(retry.data, first.data);
      const { rows: [reservation] } = await pool.query(
        "SELECT request_hash FROM app_private.application_create_keys WHERE application_id = $1",
        [first.data.id],
      );
      const originalHash = createHash("sha256").update(JSON.stringify([
        applied.company, applied.role, applied.status, applied.applied_date,
        applied.notes, null, applied.source, null, null,
      ])).digest("hex");
      assert.equal(reservation.request_hash, originalHash);
      assert.equal((await post(201, { ...applied, job_type: null, work_mode: null })).data.id, first.data.id);
      await post(409, { ...applied, role: "Different role" });
      await post(409, { ...applied, job_type: "Contract" });

      const other = await post(201, applied, bob);
      assert.notEqual(other.data.id, first.data.id);
      assert.equal(
        (await call(200, "/applications/stats", "GET", undefined, alice)).data
          .total,
        3,
      );
      await call(
        200,
        `/applications/${first.data.id}`,
        "DELETE",
        undefined,
        alice,
      );
      await post(410);
    },
  );
  await t.test(
    "logout revokes both credentials and preserves other sessions",
    async () => {
      assert.match(
        (await call(200, "/auth/logout", "POST", undefined, alice)).cookie,
        /roleward_refresh=;/,
      );
      await call(401, "/auth/me", "GET", undefined, alice);
      await call(401, "/auth/session", "POST", undefined, alice);
      await call(
        200,
        "/auth/me",
        "GET",
        undefined,
        registered.cookie.split(";")[0],
      );
    },
  );
  await t.test("the login rate limit rejects attempt 21", async (t) => {
    // Start in the next rate limit window so previous requests cannot affect this count.
    const windowMs = 15 * 60 * 1000;
    const nextWindow = (Math.floor(Date.now() / windowMs) + 1) * windowMs;
    t.mock.timers.enable({ apis: ["Date"], now: nextWindow });
    for (let i = 0; i < 20; i++) await call(400, "/auth/login", "POST", {});
    await call(429, "/auth/login", "POST", {});
  });
});
