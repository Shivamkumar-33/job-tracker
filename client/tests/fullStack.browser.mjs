import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import test from "node:test";

import pg from "pg";

import { migrate } from "../../server/database/migrate.js";
import { createTestDatabaseServer } from "../../server/tests/testDatabase.js";

const password = "roleward-test-password";
const application = {
  company: "Northstar Labs",
  role: "Engineer",
  status: "Applied",
  applied_date: "2026-01-01",
  notes: "Ask about the team",
};

async function openPage(t, browser, options) {
  const context = await browser.newContext(options);
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  return page;
}

async function fillAccount(
  page,
  email,
  { register = false, secret = password } = {},
) {
  if (register) {
    await page.getByLabel("First name").fill("Test");
    await page.getByLabel("Last name").fill("Tracker");
  }
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(secret);
}

function heading(page, name) {
  return page.getByRole("heading", { name, exact: true }).waitFor();
}

function statusFilter(page, name, count) {
  return page
    .getByRole("group", { name: "Application status" })
    .getByRole("button", { name: name + " " + count, exact: true });
}

async function fillApplication(page, input) {
  await page.getByLabel("Company", { exact: true }).fill(input.company);
  await page.getByLabel("Job role").fill(input.role);
  await page.getByLabel("Status").selectOption(input.status);
  await page.getByLabel("Applied date").fill(input.applied_date);
  await page.getByLabel("Notes").fill(input.notes);
}

async function rowNames(page) {
  return page.locator("article.application-row .strong-link").allTextContents();
}

async function checkLayout(page, device, theme, path) {
  const layout = await page.evaluate(() => {
    const root = document.documentElement;
    const outside = [
      ...document.querySelectorAll("main *, header *, footer *"),
    ].filter((element) => {
      const rect = element.getBoundingClientRect();
      return (
        element.checkVisibility() &&
        rect.width > 0 &&
        (rect.left < -1 || rect.right > root.clientWidth + 1)
      );
    });
    return {
      overflow: Math.max(root.scrollWidth - root.clientWidth, outside.length),
      scheme: getComputedStyle(root).colorScheme,
      background: getComputedStyle(root).backgroundColor,
    };
  });
  assert.equal(layout.overflow, 0, `${device} ${theme} ${path}`);
  assert.equal(layout.scheme, theme);
  return layout.background;
}

test("Roleward Browser → Express → PostgreSQL", async (t) => {
  const server = createServer();
  let runtimePool;
  let browser;
  t.after(async () => {
    try {
      await browser?.close();
    } finally {
      if (server.listening) await new Promise((done) => server.close(done));
      await runtimePool?.end();
    }
  });

  const { createDatabase, runtimeUrl } = await createTestDatabaseServer(t);
  const database = await createDatabase();
  const owner = new pg.Pool({ connectionString: database.href });
  try {
    await migrate(owner);
  } finally {
    await owner.end();
  }

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: runtimeUrl(database),
    FRONTEND_ORIGIN: origin,
    JWT_SECRET: randomBytes(32).toString("hex"),
    TRUST_PROXY: "0",
    BCRYPT_ROUNDS: "10",
  });
  delete process.env.SUPABASE_CA_CERT;
  const { pool, verifyRuntimeDatabase } =
    await import("../../server/database/runtimeDatabase.js");
  runtimePool = pool;
  await verifyRuntimeDatabase();
  const { app } = await import("../../server/app.js");
  server.on("request", app);

  const { chromium } = await import(
    process.env.PLAYWRIGHT_MODULE || "playwright"
  );
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });

  async function request(page, path, { method = "GET", data, token } = {}) {
    return page.request.fetch(origin + "/api" + path, {
      method,
      data,
      headers: {
        Origin: origin,
        "X-CSRF-Protection": "1",
        ...(token && { Authorization: "Bearer " + token }),
      },
    });
  }

  async function register(page, name) {
    const response = await request(page, "/auth/register", {
      method: "POST",
      data: { email: name + "@example.test", password },
    });
    assert.equal(response.status(), 201);
    return (await response.json()).data.accessToken;
  }

  async function createApplication(page, token, data) {
    const response = await request(page, "/applications", {
      method: "POST",
      token,
      data,
    });
    assert.equal(response.status(), 201);
    return (await response.json()).data;
  }

  await t.test("two tabs renew, retry a rejected save once, and recover an expired draft", async (t) => {
    const page = await openPage(t, browser);
    await register(page, "renewal");
    const sibling = await page.context().newPage();
    const formUrl = origin + "/applications/new";
    await Promise.all([page.goto(formUrl), sibling.goto(formUrl)]);
    await Promise.all([heading(page, "Add application"), heading(sibling, "Add application")]);

    await fillApplication(page, application);
    const keys = [];
    await page.route("**/api/applications", async route => {
      if (route.request().method() !== "POST") return route.continue();
      keys.push(route.request().headers()["idempotency-key"]);
      if (keys.length === 1) return route.fulfill({ status: 401, json: { message: "Please log in." } });
      return route.continue();
    });
    await page.getByRole("button", { name: "Save application" }).click();
    await page.waitForURL(/applications\/[0-9a-f-]+$/);
    assert.equal(keys.length, 2);
    assert.ok(keys[0] && keys[0] === keys[1]);

    await fillApplication(sibling, application);
    const siblingKeys = [];
    await sibling.route("**/api/applications", async (route) => {
      if (route.request().method() === "POST") {
        siblingKeys.push(route.request().headers()["idempotency-key"]);
      }
      await route.continue();
    });
    const cookie = (await sibling.context().cookies()).find(item => item.name === "roleward_refresh");
    const admin = new pg.Pool({ connectionString: database.href });
    try {
      await admin.query("UPDATE app_private.auth_sessions SET last_used_at = now() - interval '31 minutes' WHERE id = $1", [cookie.value.split(".")[0]]);
    } finally {
      await admin.end();
    }
    await sibling.getByRole("button", { name: "Save application" }).click();
    await sibling.waitForURL(origin + "/login");
    await fillAccount(sibling, "renewal@example.test");
    await sibling.getByRole("button", { name: "Log in" }).click();
    await sibling.waitForURL(formUrl);
    assert.equal(await sibling.getByLabel("Notes").inputValue(), application.notes);
    assert.equal(await sibling.getByLabel("Company", { exact: true }).inputValue(), application.company);
    await sibling.getByRole("button", { name: "Save application" }).click();
    await sibling.waitForURL(/applications\/[0-9a-f-]+$/);
    assert.equal(siblingKeys.length, 2);
    assert.ok(siblingKeys[0]);
    assert.equal(siblingKeys[0], siblingKeys[1]);
  });

  await t.test("switching accounts in another tab protects the interrupted draft", async (t) => {
    const page = await openPage(t, browser);
    const formUrl = origin + "/applications/new";
    await register(page, "old-tab");
    await page.goto(formUrl);
    await fillApplication(page, application);

    const sibling = await page.context().newPage();
    await register(sibling, "new-tab");
    await sibling.goto(origin + "/dashboard");
    await heading(sibling, "My applications");
    await sibling.locator('summary[aria-label="Account"]').click();
    await sibling.getByText("new-tab@example.test", { exact: true }).waitFor();

    // Reject the old access token and let its renewal use the shared cookie.
    await page.route("**/api/applications", (route) =>
      route.fulfill({ status: 401, json: { message: "Please log in." } }),
      { times: 1 },
    );
    await page.getByRole("button", { name: "Save application" }).click();
    await page.waitForURL(origin + "/login");
    await fillAccount(page, "new-tab@example.test");
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL(formUrl);
    assert.equal(await page.getByLabel("Company", { exact: true }).inputValue(), "");
    assert.equal(await page.getByLabel("Notes").inputValue(), "");
  });

  await t.test(
    "protected pages, signup validation, duplicates, login, session restore and logout",
    async (t) => {
      const page = await openPage(t, browser);
      for (const path of [
        "/dashboard",
        "/applications",
        "/applications/new",
        "/applications/example",
        "/applications/example/edit",
      ]) {
        await page.goto(origin + path);
        await page.waitForURL(origin + "/login");
        assert.equal(
          await page.getByRole("heading", { name: "My applications" }).count(),
          0,
        );
      }

      await page.goto(origin + "/applications/new?source=test#form");
      await page.getByRole("link", { name: /Create an account/ }).click();
      await fillAccount(page, "invalid", { register: true });
      const signup = page.getByRole("button", { name: "Sign up" });
      await signup.click();
      assert.ok(
        await page
          .getByLabel("Email address")
          .evaluate((input) => input.validity.typeMismatch),
      );

      await fillAccount(page, "flow@example.test", {
        register: true,
        secret: "é".repeat(37),
      });
      await signup.click();
      await page
        .getByRole("alert")
        .filter({ hasText: "Use at most 72 bytes" })
        .waitFor();
      await fillAccount(page, "flow@example.test", { register: true });
      await signup.click();
      await page.waitForURL(origin + "/applications/new?source=test#form");
      await heading(page, "Add application");

      const cookie = (await page.context().cookies()).find(
        ({ name }) => name === "roleward_refresh",
      );
      assert.ok(cookie?.httpOnly);
      assert.equal(cookie.sameSite, "Lax");
      await page.reload();
      await heading(page, "Add application");
      await page.getByLabel("Account", { exact: true }).click();
      await page.getByText("Test Tracker", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Log out" }).click();
      await page.waitForURL(origin + "/login");
      assert.equal(
        (await page.context().cookies()).some(
          ({ name }) => name === "roleward_refresh",
        ),
        false,
      );

      await page.goto(origin + "/register");
      await fillAccount(page, "FLOW@example.test", { register: true });
      await signup.click();
      await page
        .getByRole("alert")
        .filter({ hasText: "An account already uses that email." })
        .waitFor();
      await page.getByRole("link", { name: /Already have an account/ }).click();
      await heading(page, "Welcome back");

      await fillAccount(page, "flow@example.test", {
        secret: "wrong-password",
      });
      const login = page.getByRole("button", { name: "Log in" });
      const [failedLogin] = await Promise.all([
        page.waitForResponse((response) =>
          response.url().endsWith("/api/auth/login"),
        ),
        login.click(),
      ]);
      assert.equal(failedLogin.status(), 401);
      await page
        .getByRole("alert")
        .filter({ hasText: "Incorrect email or password." })
        .waitFor();
      await fillAccount(page, "flow@example.test");
      await login.click();
      await page.waitForURL(origin + "/dashboard");
      await page.getByText("No applications yet.", { exact: true }).waitFor();
    },
  );

  await t.test(
    "application CRUD, refresh persistence and two-account isolation",
    async (t) => {
      const alice = await openPage(t, browser);
      const bob = await openPage(t, browser);
      const aliceToken = await register(alice, "crud-owner");
      const bobToken = await register(bob, "crud-other");
      await alice.goto(origin + "/applications/new");
      const save = alice.getByRole("button", { name: "Save application" });
      await save.click();
      assert.ok(
        await alice
          .getByLabel("Company", { exact: true })
          .evaluate((input) => input.validity.valueMissing),
      );
      await fillApplication(alice, { ...application, applied_date: "" });
      await save.click();
      assert.ok(
        await alice
          .getByLabel("Applied date")
          .evaluate((input) => input.validity.valueMissing),
      );
      await alice.getByLabel("Applied date").fill(application.applied_date);
      await alice.getByLabel("Location").fill("Remote");
      await alice.getByLabel("Source").selectOption("Referral");
      await alice.getByLabel("Priority").selectOption("High");
      await alice.getByLabel("Job posting URL").fill("https://example.test/job");
      await save.click();
      await heading(alice, application.company);
      const path = new URL(alice.url()).pathname;

      await alice.reload();
      await heading(alice, application.company);
      await alice.getByText(application.notes, { exact: true }).waitFor();
      assert.equal(
        await alice
          .getByRole("link", { name: "Open job posting" })
          .getAttribute("href"),
        "https://example.test/job",
      );
      const stored = await (
        await request(alice, path, { token: aliceToken })
      ).json();
      assert.equal(stored.data.applied_date, application.applied_date);
      assert.equal(stored.data.location, "Remote");
      assert.equal(stored.data.source, "Referral");
      assert.equal(stored.data.priority, "High");

      await bob.goto(origin + path);
      await bob
        .getByRole("alert")
        .filter({ hasText: "Application not found." })
        .waitFor();
      await bob.goto(origin + path + "/edit");
      await bob
        .getByRole("alert")
        .filter({ hasText: "Application not found." })
        .waitFor();
      await bob.goto(origin + "/dashboard");
      await statusFilter(bob, "All", 0).waitFor();
      await bob.getByText("No applications yet.", { exact: true }).waitFor();
      for (const method of ["GET", "PUT", "DELETE"]) {
        const data = method === "PUT" ? application : undefined;
        assert.equal(
          (
            await request(bob, path, { method, token: bobToken, data })
          ).status(),
          404,
        );
        assert.equal(
          (await request(bob, path, { method, data })).status(),
          401,
        );
      }
      assert.equal(
        (
          await request(bob, "/applications", {
            method: "POST",
            data: application,
          })
        ).status(),
        401,
      );
      assert.equal((await request(bob, "/applications/stats")).status(), 401);
      const other = await createApplication(bob, bobToken, {
        ...application,
        company: "Other owner's company",
      });
      assert.equal(
        (
          await request(alice, "/applications/" + other.id, {
            token: aliceToken,
          })
        ).status(),
        404,
      );

      await alice.getByRole("link", { name: "Edit application" }).click();
      assert.equal(
        await alice.getByLabel("Notes").inputValue(),
        application.notes,
      );
      await alice.getByLabel("Status").selectOption("Interview");
      await alice.getByLabel("Notes").fill("Interview confirmed");
      await save.click();
      await heading(alice, application.company);
      await alice.reload();
      await alice.getByText("Interview confirmed", { exact: true }).waitFor();
      await alice.getByText("Interview", { exact: true }).waitFor();

      const remove = alice.getByRole("button", { name: "Delete application" });
      const confirmation = alice.getByRole("dialog", { name: "Delete application?" });
      await remove.click();
      await confirmation.getByRole("button", { name: "Cancel" }).click();
      await heading(alice, application.company);
      await remove.click();
      await confirmation.getByRole("button", { name: "Delete application" }).click();
      await alice.waitForURL(origin + "/applications");
      await alice.getByText("No applications yet.", { exact: true }).waitFor();
      assert.equal(
        (await request(alice, path, { token: aliceToken })).status(),
        404,
      );
    },
  );

  await t.test(
    "company search, status filters, date order, pagination and dashboard counts",
    async (t) => {
      const page = await openPage(t, browser);
      const token = await register(page, "list");
      const names = Array.from(
        { length: 27 },
        (_, index) => "North " + String(index + 1).padStart(2, "0"),
      );
      for (const [index, company] of names.entries()) {
        await createApplication(page, token, {
          ...application,
          company,
          applied_date: "2026-01-" + String(index + 1).padStart(2, "0"),
        });
      }
      for (const status of ["Saved", "Interview", "Offered", "Rejected"]) {
        await createApplication(page, token, {
          ...application,
          company: "South " + status,
          status,
          applied_date: status === "Saved" ? null : application.applied_date,
        });
      }

      await page.goto(origin + "/dashboard");
      for (const [name, count] of [
        ["All", 31],
        ["Applied", 27],
        ["Saved", 1],
        ["Interview", 1],
        ["Offer", 1],
        ["Rejected", 1],
      ]) {
        await statusFilter(page, name, count).waitFor();
      }
      await statusFilter(page, "Applied", 27).click();
      const search = page.getByRole("searchbox", { name: "Search" });
      const [searchResponse] = await Promise.all([
        page.waitForResponse((response) => {
          const url = new URL(response.url());
          return url.pathname === "/api/applications" && url.searchParams.get("search") === "nOrTh";
        }),
        search.fill("nOrTh"),
      ]);
      assert.equal(searchResponse.status(), 200);
      const pages = page.getByRole("navigation", { name: "Application pages" });
      const previous = pages.getByRole("button", { name: "Previous" });
      const next = pages.getByRole("button", { name: "Next" });
      await page.getByRole("link", { name: "North 27", exact: true }).waitFor();
      assert.deepEqual(await rowNames(page), names.toReversed().slice(0, 25));
      assert.ok(await previous.isDisabled());
      await next.click();
      await pages.getByText("Page 2", { exact: true }).waitFor();
      assert.deepEqual(await rowNames(page), ["North 02", "North 01"]);
      assert.ok(await next.isDisabled());

      await page.reload();
      await pages.getByText("Page 2", { exact: true }).waitFor();
      assert.equal(await search.inputValue(), "nOrTh");
      assert.equal(
        await statusFilter(page, "Applied", 27).getAttribute("aria-pressed"),
        "true",
      );
      await previous.click();
      await pages.getByText("Page 1", { exact: true }).waitFor();
      await page.getByLabel("Applied date").selectOption("oldest");
      await page.getByRole("link", { name: "North 01", exact: true }).waitFor();
      assert.deepEqual(await rowNames(page), names.slice(0, 25));
      await next.click();
      await pages.getByText("Page 2", { exact: true }).waitFor();
      assert.deepEqual(await rowNames(page), ["North 26", "North 27"]);

      await statusFilter(page, "Interview", 1).click();
      await page.getByText("No applications match these filters.").waitFor();
      assert.equal(new URL(page.url()).searchParams.has("page"), false);
      await search.fill("south");
      await page
        .getByRole("link", { name: "South Interview", exact: true })
        .waitFor();
      assert.deepEqual(await rowNames(page), ["South Interview"]);
      await page.getByRole("button", { name: "Clear filters" }).click();
      await page.waitForURL(origin + "/dashboard");
      await page
        .getByRole("button", { name: "Clear filters", disabled: true })
        .waitFor();
      assert.equal(await search.inputValue(), "");
      assert.equal(
        await page.getByLabel("Applied date").inputValue(),
        "newest",
      );
    },
  );

  await t.test(
    "session and list loading, failed requests and retry",
    async (t) => {
      const page = await openPage(t, browser);
      const token = await register(page, "resource");
      await createApplication(page, token, application);
      const session = "**/api/auth/session";
      const list = (url) => url.pathname === "/api/applications";
      const sessionGate = Promise.withResolvers();
      const listGate = Promise.withResolvers();
      t.after(() => {
        sessionGate.resolve();
        listGate.resolve();
      });
      await page.route(
        session,
        async (route) => {
          await sessionGate.promise;
          await route.abort();
        },
        { times: 1 },
      );
      await page.route(
        list,
        async (route) => {
          await listGate.promise;
          await route.fulfill({
            status: 503,
            json: { message: "List unavailable" },
          });
        },
        { times: 1 },
      );

      await page.goto(origin + "/dashboard");
      await page
        .getByRole("status")
        .filter({ hasText: "Checking your session" })
        .waitFor();
      sessionGate.resolve();
      await page.getByRole("alert").waitFor();
      await page.getByRole("button", { name: "Try again" }).click();
      await heading(page, "My applications");
      await statusFilter(page, "All", 1).waitFor();
      await page.getByRole("status").filter({ hasText: "Loading" }).waitFor();
      listGate.resolve();
      await page
        .getByRole("alert")
        .filter({ hasText: "List unavailable" })
        .waitFor();
      await page.getByRole("button", { name: "Try again" }).click();
      await page
        .getByRole("link", { name: application.company, exact: true })
        .waitFor();
      assert.equal(await page.getByRole("alert").count(), 0);
    },
  );

  await t.test(
    "retry after a committed create loses its response without duplicating data",
    async (t) => {
      const page = await openPage(t, browser);
      const token = await register(page, "save-retry");
      await page.goto(origin + "/applications/new");
      await fillApplication(page, application);
      let firstStatus;
      await page.route(
        "**/api/applications",
        async (route) => {
          const response = await route.fetch();
          firstStatus = response.status();
          await route.abort();
        },
        { times: 1 },
      );
      const save = page.getByRole("button", { name: "Save application" });
      await save.click();
      await page.getByRole("alert").waitFor();
      assert.equal(firstStatus, 201);
      assert.equal(
        await page.getByLabel("Notes").inputValue(),
        application.notes,
      );
      await save.click();
      await heading(page, application.company);
      const response = await request(page, "/applications/stats", { token });
      assert.equal(response.status(), 200);
      assert.equal((await response.json()).data.total, 1);
    },
  );

  for (const [device, width, height] of [
    ["mobile", 390, 844],
    ["tablet", 820, 1180],
    ["desktop", 1440, 900],
  ]) {
    await t.test(device + " layout in light and dark mode", async (t) => {
      const page = await openPage(t, browser, {
        viewport: { width, height },
        reducedMotion: "reduce",
        colorScheme: "dark",
        hasTouch: device !== "desktop",
      });
      await page.goto(origin + "/login");
      const themeToggle = page.getByRole("button", { name: "Dark mode" });
      for (const theme of ["light", "dark"]) {
        await themeToggle.click();
        for (const [path, title] of [
          ["/", "Your next move starts here."],
          ["/register", "Create your account"],
          ["/login", "Welcome back"],
        ]) {
          await page.goto(origin + path);
          await heading(page, title);
          await checkLayout(page, device, theme, path);
        }
      }

      const token = await register(page, device);
      const record = await createApplication(page, token, {
        ...application,
        company: "LongCompanyName".repeat(10),
        role: "LongRole".repeat(18),
      });
      await page.goto(origin + "/dashboard");
      await page
        .getByRole("link", { name: record.company, exact: true })
        .waitFor();
      const backgrounds = [];
      for (const theme of ["light", "dark"]) {
        await themeToggle.click();
        assert.equal(
          await themeToggle.getAttribute("aria-pressed"),
          String(theme === "dark"),
        );
        for (const [path, title] of [
          ["/dashboard", "My applications"],
          ["/applications/new", "Add application"],
          ["/applications/" + record.id, record.company],
          ["/applications/" + record.id + "/edit", "Edit application"],
        ]) {
          await page.goto(origin + path);
          await heading(page, title);
          if (path.endsWith("/edit"))
            await page
              .getByRole("button", { name: "Save application" })
              .waitFor();
          if (path === "/dashboard")
            await page
              .getByRole("link", { name: record.company, exact: true })
              .waitFor();
          const background = await checkLayout(page, device, theme, path);
          if (path === "/dashboard") backgrounds.push(background);
        }
      }
      assert.notEqual(...backgrounds);
    });
  }
});
