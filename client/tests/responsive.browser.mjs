import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { preview } from "vite";

const VIEWPORT_WIDTHS = [
  320, 360, 375, 390, 414, 430, 640, 768, 820, 1024, 1280, 1366, 1440, 1536,
  1920, 2560, 3840,
];
const application = {
  id: "sample",
  company: "Company".repeat(22),
  role: "PrincipalEngineer".repeat(9),
  notes: "Notes".repeat(400),
  applied_date: "2026-12-02",
  created_at: "2026-12-02T10:30:00Z",
  status: "Interview",
};

async function checkBounds(page, label) {
  const overflow = await page.evaluate(() =>
    [...document.querySelectorAll("main *, header *, footer *")]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return (
          rect.width &&
          el.checkVisibility() &&
          (rect.right > document.documentElement.clientWidth + 1 ||
            rect.left < -1)
        );
      })
      .map((el) => el.className || el.tagName)
      .slice(0, 5),
  );
  assert.deepEqual(overflow, [], label);
}

test("public and workspace pages reflow across supported viewport sizes", async (t) => {
  const { chromium } = await import(
    process.env.PLAYWRIGHT_MODULE || "playwright"
  );
  const server = await preview({
    root: fileURLToPath(new URL("../", import.meta.url)),
    configFile: false,
    envDir: false,
    preview: { host: "127.0.0.1", port: 4173 },
  });
  t.after(() => server.close());
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    hasTouch: true,
    reducedMotion: "reduce",
  });
  let isSignedIn = false;
  let state = "populated";
  let record = { ...application };
  let release;
  let deleteAttempts = 0;
  const releaseDelete = Promise.withResolvers();
  t.after(() => releaseDelete.resolve());
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const { pathname: path, searchParams } = new URL(request.url());
    let data;
    if (path.endsWith("/auth/session")) {
      if (!isSignedIn) return route.fulfill({ status: 401, json: {} });
      data = {
        accessToken: "sample",
        user: { name: "Tester", email: "long".repeat(45) + "@example.test" },
      };
    } else if (path.endsWith("/stats")) {
      data = record ? { total: 1, counts: { [record.status]: 1 } } : { total: 0, counts: {} };
    } else if (path.endsWith("/applications/sample")) {
      if (request.method() === "DELETE") {
        deleteAttempts += 1;
        if (deleteAttempts === 1) {
          await releaseDelete.promise;
          return route.fulfill({ status: 503, json: { message: "Try deleting again." } });
        }
        record = null;
      } else if (request.method() === "PUT") {
        record = { ...record, ...request.postDataJSON() };
      }
      data = record;
    }
    else if (path.endsWith("/applications")) {
      if (state === "error")
        return route.fulfill({
          status: 503,
          json: { message: "Unavailable".repeat(35) },
        });
      if (state === "loading")
        await new Promise((resolve) => {
          release = resolve;
        });
      const search = searchParams.get("search")?.toLowerCase() || "";
      const status = searchParams.get("status");
      const matches = record &&
        (!search || [record.company, record.role].some((value) => value.toLowerCase().includes(search))) &&
        (!status || record.status === status);
      data = {
        items: state === "empty" || !matches ? [] : [record],
        page: Number(searchParams.get("page") || 1),
        hasNext: Boolean(record),
      };
    } else data = application;
    await route.fulfill({ json: { data } });
  });
  const url = "http://127.0.0.1:" + server.httpServer.address().port;
  await page.goto(url);
  await page.evaluate(() =>
    document.defaultView.localStorage.setItem("shortlist-theme", "dark"),
  );
  await page.reload();
  const themeToggle = page.getByRole("button", { name: "Dark mode" });
  assert.equal(await themeToggle.getAttribute("aria-pressed"), "true");
  await themeToggle.click();
  assert.equal(
    await page.evaluate(() =>
      document.defaultView.localStorage.getItem("roleward-theme"),
    ),
    "light",
  );
  await page.reload();
  assert.equal(await themeToggle.getAttribute("aria-pressed"), "false");

  for (const [path, selector] of [
    ["/", ".rw-dashboard"],
    ["/login", ".auth-submit"],
    ["/register", ".auth-names"],
    ["/missing", ".center-card"],
    ["/dashboard", "article.application-row"],
    ["/applications", "article.application-row"],
    ["/applications/new", ".form-grid"],
    ["/applications/sample", ".details-grid"],
    ["/applications/sample/edit", ".form-grid"],
  ]) {
    isSignedIn = path.startsWith("/applications") || path === "/dashboard";
    await page.goto(url + path);
    await page.locator(selector).first().waitFor();
    for (const width of VIEWPORT_WIDTHS) {
      await page.setViewportSize({
        width,
        height: width < 640 ? 740 : width < 1024 ? 390 : 900,
      });
      await checkBounds(page, path + " at " + width);
    }
    await page.setViewportSize({ width: 640, height: 320 });
    await page.evaluate(() => {
      document.documentElement.style.zoom = "2";
    });
    await checkBounds(page, path + " at 200% page scale");
    await page.evaluate(() => {
      document.documentElement.style.zoom = "1";
      document.documentElement.style.fontSize = "200%";
    });
    await checkBounds(page, path + " at 200% text");
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(url + "/dashboard");
  await page.getByRole("heading", { name: "Dashboard", level: 1 }).waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Skip to workspace");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "workspace-content");
  await page.getByRole("button", { name: "Interview 1", exact: true }).waitFor();
  const menu = page.getByLabel("Navigation menu");
  await menu.tap();
  await menu.locator("..").getByRole("link", { name: "Applications", exact: true }).waitFor();
  await checkBounds(page, "open mobile menu");
  await page.keyboard.press("Escape");
  assert.equal(await menu.evaluate((el) => el.parentElement.open), false);
  await menu.press("Enter");
  await page.locator(".mobile-menu").getByText("Add application").tap();
  await page.locator(".form-grid").waitFor();
  await page.getByRole("group", { name: "Application", exact: true }).waitFor();
  await page.getByText("Save application").tap();
  assert.equal(
    await page
      .getByLabel("Company", { exact: true })
      .evaluate((el) => el.validity.valueMissing),
    true,
  );
  await page.getByLabel("Account", { exact: true }).tap();
  await checkBounds(page, "open profile");
  await page.goto(url + "/applications/sample");
  const confirmation = page.getByRole("dialog", { name: "Delete application?" });
  await page.getByRole("button", { name: "Delete application" }).tap();
  await checkBounds(page, "delete confirmation with long company and role");
  await page.evaluate(async () => {
    const dialog = document.querySelector("dialog");
    const remove = document.querySelector("section.panel button.danger");
    const closed = new Promise((resolve) => dialog.addEventListener("close", resolve, { once: true }));
    dialog.querySelector('button[type="button"]').click();
    remove.click();
    await closed;
  });
  await confirmation.waitFor();
  await page.keyboard.press("Escape");
  await confirmation.waitFor({ state: "hidden" });
  assert.equal(deleteAttempts, 0);
  assert.equal(await page.getByRole("button", { name: "Delete application" })
    .evaluate((button) => button === document.activeElement), true);
  for (const [mode, selector] of [
    ["empty", ".empty"],
    ["error", "[role=alert]"],
    ["loading", "[role=status]"],
  ]) {
    state = mode;
    await page.goto(url + "/dashboard");
    await page.locator(selector).first().waitFor();
    await checkBounds(page, mode);
    if (mode === "loading") {
      await page.waitForFunction(() => document.querySelector(".filters"));
      release();
      await page.locator("article.application-row").waitFor();
    }
  }

  state = "populated";
  const actions = page.getByLabel(/^Actions for/);
  await page.goto(url + "/applications");
  await actions.tap();
  await checkBounds(page, "open list application actions");
  await page.getByRole("link", { name: "Edit application" }).tap();
  await page.waitForURL("**/applications/sample/edit");
  await page.getByLabel("Job role").fill("Updated role");
  await page.getByRole("button", { name: "Save application" }).tap();
  await page.getByText("Updated role", { exact: true }).waitFor();

  await page.goto(url + "/applications?page=2");
  const titleSearch = page.getByRole("searchbox", { name: "Search" });
  await titleSearch.fill("Company");
  await page.getByRole("button", { name: "Interview 1", exact: true }).tap();
  await page.locator("article.application-row").waitFor();
  await checkBounds(page, "filtered applications");
  await page.getByRole("button", { name: "Clear filters" }).tap();
  await page.waitForFunction(() => document.querySelector('input[type="search"]')?.value === "");
  assert.equal(new URL(page.url()).search, "");
  await page.goto(url + "/applications?page=2&search=Company");
  await actions.tap();
  await page.getByRole("button", { name: "Delete application" }).tap();
  await confirmation.getByRole("button", { name: "Cancel" }).tap();
  assert.equal(deleteAttempts, 0);
  await actions.tap();
  await page.getByRole("button", { name: "Delete application" }).tap();
  const confirmDelete = confirmation.getByRole("button", { name: "Delete application" });
  await confirmDelete.tap();
  const pending = confirmation.getByRole("button", { name: "Deleting…" });
  await pending.waitFor();
  assert.equal(await pending.isDisabled(), true);
  await page.keyboard.press("Escape");
  assert.equal(await confirmation.isVisible(), true);
  releaseDelete.resolve();
  await confirmation.getByText("Try deleting again.").waitFor();
  assert.equal(await page.locator("article.application-row").count(), 1);
  await confirmDelete.tap();
  await confirmation.waitFor({ state: "hidden" });
  await page.waitForURL((location) =>
    location.pathname === "/applications" &&
    location.searchParams.get("page") === "1" &&
    location.searchParams.get("search") === "Company",
  );
  await page.getByText("No applications match these filters.").waitFor();
  await page.getByRole("button", { name: "All 0", exact: true }).waitFor();
  assert.equal(deleteAttempts, 2);
  state = "empty";
  await page.goto(url + "/dashboard");
  await page.getByRole("button", { name: "All 0", exact: true }).waitFor();
});
