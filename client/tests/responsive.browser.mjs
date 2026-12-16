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
  location: "City".repeat(50),
  applied_date: "2026-12-02",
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
    preview: { host: "127.0.0.1", port: 0 },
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
  let rejectMove = false;
  let release;
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data;
    if (path.endsWith("/auth/session")) {
      if (!isSignedIn) return route.fulfill({ status: 401, json: {} });
      data = {
        accessToken: "sample",
        user: { name: "Tester", email: "long".repeat(45) + "@example.test" },
      };
    } else if (path.endsWith("/stats"))
      data = { total: 1, counts: { [record.status]: 1 } };
    else if (path.endsWith("/sample/status")) {
      assert.equal(route.request().method(), "PATCH");
      if (rejectMove) return route.fulfill({ status: 503, json: { message: "Try the move again." } });
      record = { ...record, ...route.request().postDataJSON() };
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
      data = {
        items: state === "empty" ? [] : [record],
        page: 1,
        hasNext: true,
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
    ["/applications?view=board", ".board-card"],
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
  await page.goto(url + "/applications?search=Company&page=2&sort=oldest");
  await page.getByRole("button", { name: "Board", exact: true }).click();
  const params = new URL(page.url()).searchParams;
  assert.equal(params.get("page"), "2");
  assert.equal(params.get("search"), "Company");
  assert.equal(params.get("sort"), "oldest");
  await page.setViewportSize({ width: 1440, height: 900 });
  const offered = page.getByRole("region", { name: "Offered", exact: true });
  await page.locator(".board-card").dragTo(offered);
  await offered.locator(".board-card").waitFor();
  await page.getByRole("button", { name: "Offer 1", exact: true }).waitFor();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole("button", { name: "List", exact: true }).tap();
  const statusControl = page.getByRole("combobox", { name: /^Status for/ });
  rejectMove = true;
  await statusControl.selectOption("Saved");
  await page.getByRole("alert").waitFor();
  assert.equal(await statusControl.inputValue(), "Offered");
  rejectMove = false;
  await statusControl.selectOption("Saved");
  await page.getByRole("button", { name: "Saved 1", exact: true }).waitFor();
  record.applied_date = null;
  await page.reload();
  await statusControl.selectOption("Applied");
  await page.getByRole("button", { name: "Cancel" }).tap();
  assert.equal(await statusControl.inputValue(), "Saved");
  await statusControl.selectOption("Applied");
  await page.getByRole("dialog").getByLabel("Applied date").fill("2026-12-10");
  await page.getByRole("button", { name: "Save status" }).tap();
  await page.getByRole("button", { name: "Applied 1", exact: true }).waitFor();
  assert.equal(record.applied_date, "2026-12-10");
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(url + "/dashboard");
  const menu = page.getByLabel("Navigation menu");
  await menu.tap();
  await checkBounds(page, "open mobile menu");
  await page.keyboard.press("Escape");
  assert.equal(await menu.evaluate((el) => el.parentElement.open), false);
  await menu.press("Enter");
  await page.locator(".mobile-menu").getByText("Add application").tap();
  await page.locator(".form-grid").waitFor();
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
  const dialog = page.waitForEvent("dialog").then(async (dialog) => {
    assert.equal(dialog.type(), "confirm");
    await dialog.dismiss();
  });
  await page.getByText("Delete application").tap();
  await dialog;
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
});
