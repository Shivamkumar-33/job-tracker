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
  const browser = await chromium.launch({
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
