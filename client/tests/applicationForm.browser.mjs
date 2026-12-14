// Run after npm run build with Node's --test flag and a Playwright installation.
// PLAYWRIGHT_MODULE may point to an existing installation's index.mjs file URL.
import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

test("login restores the requested URL and a failed save retains the draft for retry", async (t) => {
  const { chromium } = await import(
    process.env.PLAYWRIGHT_MODULE || "playwright"
  );
  const server = await preview({
    root: fileURLToPath(new URL("../", import.meta.url)),
    preview: { host: "127.0.0.1", port: 0 },
  });
  t.after(() => server.close());
  const browser = await// Run after npm run build using Node's --test flag.
// PLAYWRIGHT_MODULE and CHROMIUM_PATH support custom installations.

import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

test("login restores the requested URL and a failed save retains the draft for retry", async (t) => {
  const { chromium } = await import(
    process.env.PLAYWRIGHT_MODULE || "playwright"
  );

  const server = await preview({
    root: fileURLToPath(new URL("../", import.meta.url)),
    preview: { host: "127.0.0.1", port: 0 },
  });

  t.after(() => server.close());

  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });

  t.after(() => browser.close());

  const page = await browser.newPage();
  const { port } = server.httpServer.address();

  const destination =
    `http://127.0.0.1:${port}/applications/new?source=dashboard#form`;

  let attempts = 0;
  let savedApplication;

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());

    switch (pathname) {
      case "/api/auth/me":
        return route.fulfill({
          status: 401,
          json: { message: "Please log in." },
        });

      case "/api/auth/login":
        return route.fulfill({
          json: {
            data: {
              id: "user",
              name: "Tester",
              email: "tester@example.test",
            },
          },
        });

      case "/api/applications":
        if (request.method() !== "POST") break;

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
        return route.fulfill({
          json: { data: savedApplication },
        });
    }

    return route.abort();
  });

  // Verify login restores the original URL.
  await page.goto(destination);

  await page
    .getByLabel("Email", { exact: true })
    .fill("tester@example.test");

  await page
    .getByLabel("Password", { exact: true })
    .fill("test-password");

  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(destination);

  // Fill the application form.
  const company = page.getByLabel("Company", { exact: true });
  const role = page.getByLabel("Job role");
  const notes = page.getByLabel("Notes");
  const status = page.getByLabel("Status");
  const appliedDate = page.getByLabel("Applied date");
  const submit = page.getByRole("button", {
    name: "Save application",
  });

  await company.fill("Example employer");
  await role.fill("Engineer");
  await notes.fill("Follow up");

  // Verify the applied date is required for Applied status.
  await status.selectOption("Applied");
  await submit.click();

  assert.equal(
    await appliedDate.evaluate((input) => input.validity.valueMissing),
    true
  );

  assert.equal(attempts, 0);

  // Simulate a failed save and verify draft preservation.
  await status.selectOption("Saved");
  await submit.click();

  await page.getByText("Save unavailable").waitFor();

  assert.equal(await company.inputValue(), "Example employer");
  assert.equal(await role.inputValue(), "Engineer");
  assert.equal(await notes.inputValue(), "Follow up");
  assert.equal(await status.inputValue(), "Saved");

  // Retry and verify successful persistence.
  await submit.click();

  await page
    .getByRole("heading", { name: "Example employer" })
    .waitFor();

  assert.equal(attempts, 2);
  assert.equal(savedApplication.company, "Example employer");
  assert.equal(savedApplication.role, "Engineer");
  assert.equal(savedApplication.notes, "Follow up");
  assert.equal(savedApplication.status, "Saved");
  assert.equal(savedApplication.applied_date, null);
});

// Execution requires a built application and Playwright.
// Refactored test has not been executed. chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  let attempts = 0;
  let saved;
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/me")
      return route.fulfill({
        status: 401,
        json: { message: "Please log in." },
      });
    if (path === "/api/auth/login")
      return route.fulfill({ json: { data: { id: "user", name: "Tester" } } });
    if (path === "/api/applications" && route.request().method() === "POST") {
      attempts++;
      if (attempts === 1)
        return route.fulfill({
          status: 503,
          json: { message: "Save unavailable" },
        });
      saved = { ...route.request().postDataJSON(), id: "example" };
      return route.fulfill({ json: { data: saved } });
    }
    if (path === "/api/applications/example")
      return route.fulfill({ json: { data: saved } });
    return route.abort();
  });
  const destination = `http://127.0.0.1:${server.httpServer.address().port}/applications/new?source=dashboard#form`;
  await page.goto(destination);
  await page.getByLabel("Email", { exact: true }).fill("tester@example.test");
  await page.getByLabel("Password", { exact: true }).fill("test-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(destination);
  await page.getByLabel("Company", { exact: true }).fill("Example employer");
  await page.getByLabel("Job role").fill("Engineer");
  await page.getByLabel("Notes").fill("Follow up");
  await page.getByLabel("Status").selectOption("Applied");
  const submit = page.getByRole("button", { name: "Save application" });
  await submit.click();
  assert.equal(
    await page
      .getByLabel("Applied date")
      .evaluate((input) => input.validity.valueMissing),
    true,
  );
  await page.getByLabel("Status").selectOption("Saved");
  await submit.click();
  await page.getByText("Save unavailable").waitFor();
  await submit.click();
  await page.getByRole("heading", { name: "Example employer" }).waitFor();
  assert.equal(attempts, 2);
  assert.equal(saved.notes, "Follow up");
  assert.equal(saved.applied_date, null);
});
