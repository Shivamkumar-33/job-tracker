// Run after npm run build using Node's --test flag.
// PLAYWRIGHT_MODULE and CHROMIUM_PATH support custom installations.

import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

async function openBrowser(t) {
  const { chromium } = await import(
    process.env.PLAYWRIGHT_MODULE || "playwright"
  );

  const server = await preview({
    configFile: false,
    envDir: false,
    root: fileURLToPath(new URL("../", import.meta.url)),
    preview: { host: "127.0.0.1", port: 4173 },
  });

  t.after(() => server.close());

  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });

  t.after(() => browser.close());

  const page = await browser.newPage();
  const { port } = server.httpServer.address();
  return { page, origin: `http://127.0.0.1:${port}` };
}

test("login restores the requested URL and a failed save retains the draft for retry", async (t) => {
  const { page, origin } = await openBrowser(t);
  const destination = origin + "/applications/new?source=dashboard#form";

  let isLoginFailureEnabled = true;
  let releaseLogin;
  const loginGate = new Promise((resolve) => {
    releaseLogin = resolve;
  });
  let attempts = 0;
  let savedApplication;

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());

    switch (pathname) {
      case "/api/auth/session":
        return route.fulfill({
          status: 401,
          json: { message: "Please log in." },
        });

      case "/api/auth/login":
        if (isLoginFailureEnabled) {
          isLoginFailureEnabled = false;
          await loginGate;
          return route.fulfill({
            status: 401,
            json: { message: "Incorrect email or password." },
          });
        }
        return route.fulfill({
          json: {
            data: {
              accessToken: "test-access-token",
              user: {
                id: "user",
                name: "Tester",
                email: "tester@example.test",
              },
            },
          },
        });

      case "/api/applications":
        if (request.method() !== "POST") break;

        assert.equal(
          request.headers().authorization,
          "Bearer test-access-token",
        );
        attempts += 1;

        if (attempts === 1) {
          return route.fulfill({
            status: 503,
            json: { message: "Save unavailable" },
          });
        }

        savedApplication = {
          ...request.postDataJSON(),
          id: "example",
        };

        return route.fulfill({
          json: { data: savedApplication },
        });

      case "/api/applications/example":
        if (request.method() === "PUT") {
          savedApplication = { ...savedApplication, ...request.postDataJSON() };
        }
        return route.fulfill({
          json: { data: savedApplication },
        });
    }

    return route.abort();
  });

  // Verify login restores the original URL.
  await page.goto(destination);

  await page.getByLabel("Email address", { exact: true }).fill("tester@example.test");

  await page.getByLabel("Password", { exact: true }).fill("test-password");

  const loginButton = page.getByRole("button", { name: "Log in" });

  await loginButton.click();
  assert.equal(
    await page.getByRole("button", { name: /Please wait/ }).isDisabled(),
    true,
  );
  releaseLogin();
  await page.getByText("Incorrect email or password.").waitFor();
  await loginButton.click();
  await page.waitForURL(destination);

  // Fill the application form.
  const company = page.getByLabel("Company", { exact: true });
  const role = page.getByLabel("Job role");
  const notes = page.getByLabel("Notes");
  const status = page.getByLabel("Status");
  const appliedDate = page.getByLabel("Applied date");
  const jobUrl = page.getByLabel("Job posting URL");
  const location = page.getByLabel("Location");
  const jobType = page.getByLabel("Job type");
  const workMode = page.getByLabel("Work mode");
  const source = page.getByLabel("Application source");

  const submit = page.getByRole("button", {
    name: "Save application",
  });

  await company.fill("Example employer");
  await role.fill("Engineer");
  await notes.fill("Follow up");
  await jobUrl.fill("https://example.test/jobs/engineer");
  await location.fill("Bengaluru");
  await jobType.selectOption("Full-time");
  await workMode.selectOption("Hybrid");
  await source.selectOption("Referral");

  // Verify required applied date validation.
  await status.selectOption("Applied");
  await submit.click();

  assert.equal(
    await appliedDate.evaluate((input) => input.validity.valueMissing),
    true,
  );

  assert.equal(attempts, 0);

  // Verify draft preservation after a failed save.
  await status.selectOption("Saved");
  await submit.click();

  await page.getByText("Save unavailable").waitFor();

  assert.equal(await company.inputValue(), "Example employer");
  assert.equal(await role.inputValue(), "Engineer");
  assert.equal(await notes.inputValue(), "Follow up");
  assert.equal(await status.inputValue(), "Saved");
  assert.equal(await jobType.inputValue(), "Full-time");
  assert.equal(await workMode.inputValue(), "Hybrid");

  // Retry and verify successful persistence.
  await submit.click();

  await page.getByRole("heading", { name: "Example employer" }).waitFor();

  assert.equal(attempts, 2);
  assert.equal(savedApplication.company, "Example employer");
  assert.equal(savedApplication.role, "Engineer");
  assert.equal(savedApplication.notes, "Follow up");
  assert.equal(savedApplication.status, "Saved");
  assert.equal(savedApplication.applied_date, null);
  assert.equal(savedApplication.job_url, "https://example.test/jobs/engineer");
  assert.equal(savedApplication.location, "Bengaluru");
  assert.equal(savedApplication.job_type, "Full-time");
  assert.equal(savedApplication.work_mode, "Hybrid");
  assert.equal(savedApplication.source, "Referral");
  assert.equal(
    await page.getByRole("link", { name: "Open job posting" }).getAttribute("href"),
    savedApplication.job_url,
  );
  for (const value of ["Bengaluru", "Full-time", "Hybrid", "Referral"]) {
    await page.locator(".details-grid").getByText(value, { exact: true }).waitFor();
  }

  await page.getByRole("link", { name: "Edit application" }).click();
  assert.equal(await jobUrl.inputValue(), savedApplication.job_url);
  assert.equal(await location.inputValue(), "Bengaluru");
  assert.equal(await jobType.inputValue(), "Full-time");
  assert.equal(await workMode.inputValue(), "Hybrid");
  assert.equal(await source.inputValue(), "Referral");
  await jobType.selectOption("");
  await workMode.selectOption("Remote");
  await submit.click();
  await page.locator(".details-grid").getByText("Remote", { exact: true }).waitFor();
  assert.equal(savedApplication.job_type, null);
  assert.equal(savedApplication.work_mode, "Remote");
  assert.equal(savedApplication.notes, "Follow up");
});

function mockSession(id) {
  const claims = Buffer.from(JSON.stringify({ sid: id })).toString("base64url");
  return {
    accessToken: "mock." + claims + ".signature",
    user: { id, name: id, email: id + "@example.test" },
  };
}

test("logout waits for in-progress renewal", { timeout: 15_000 }, async (t) => {
  const { page, origin } = await openBrowser(t);
  const renewalStarted = Promise.withResolvers();
  const releaseRenewal = Promise.withResolvers();
  const events = [];
  t.after(() => releaseRenewal.resolve());
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data;
    switch (path) {
      case "/api/auth/session":
        if (route.request().headers()["x-session-id"]) {
          renewalStarted.resolve();
          await releaseRenewal.promise;
          events.push("renewed");
        }
        data = mockSession("tester");
        break;
      case "/api/auth/logout":
        events.push("logged out");
        break;
      case "/api/applications":
        if (!events.length) return route.fulfill({ status: 401, json: {} });
        data = { items: [], page: 1 };
        break;
      case "/api/applications/stats":
        data = { counts: {}, total: 0 };
        break;
    }
    await route.fulfill({ json: { data } });
  });

  await page.goto(origin + "/dashboard");
  await renewalStarted.promise;
  await page.locator('summary[aria-label="Account"]').click();
  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForFunction(async () => {
    const { pending } = await document.defaultView.navigator.locks.query();
    return pending.some((lock) => lock.name === "roleward-refresh");
  });
  releaseRenewal.resolve();
  await page.waitForURL("**/login");
  assert.deepEqual(events, ["renewed", "logged out"]);
});

for (const account of ["alice", "bob"]) {
  test(`an interrupted draft returns only to its owner when ${account} logs in`, async (t) => {
    const { page, origin } = await openBrowser(t);
    const destination = origin + "/applications/new";
    const keys = [];
    await page.route("**/api/**", async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === "/api/auth/session" && !keys.length) {
        return route.fulfill({ json: { data: mockSession("alice") } });
      }
      if (path === "/api/auth/login") {
        return route.fulfill({ json: { data: mockSession(account) } });
      }
      if (path === "/api/applications" && request.method() === "POST") {
        keys.push(request.headers()["idempotency-key"]);
        if (keys.length > 1) {
          return route.fulfill({ status: 503, json: { message: "Retry captured" } });
        }
      }
      return route.fulfill({ status: 401, json: { message: "Please log in." } });
    });

    await page.goto(destination);
    const company = page.getByLabel("Company", { exact: true });
    await company.fill("Example employer");
    await page.getByLabel("Job role").fill("Engineer");
    await page.getByLabel("Notes").fill("Private draft notes");
    const save = page.getByRole("button", { name: "Save application" });
    await save.click();
    await page.waitForURL("**/login");
    await page.getByLabel("Email address").fill(account + "@example.test");
    await page.getByLabel("Password", { exact: true }).fill("test-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await page.waitForURL(destination);

    if (account === "alice") {
      assert.equal(await company.inputValue(), "Example employer");
      await save.click();
      await page.getByText("Retry captured").waitFor();
      assert.ok(keys[0]);
      assert.equal(keys[1], keys[0]);
    } else {
      assert.equal(await company.inputValue(), "");
      assert.equal(await page.getByLabel("Notes").inputValue(), "");
    }
  });
}
