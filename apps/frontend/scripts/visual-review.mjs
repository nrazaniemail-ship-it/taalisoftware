/* global process, URL, document, window, console */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const baseURL = process.env.PREVIEW_URL ?? "http://127.0.0.1:4173";
const outputDir = "artifacts/visual-review";

const viewports = [
  { name: "mobile-375", width: 375, height: 812 },
  { name: "mobile-430", width: 430, height: 932 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1366", width: 1366, height: 768 },
  { name: "desktop-1920", width: 1920, height: 1080 },
];

const routes = [
  { path: "/", heading: "داشبورد", name: "dashboard" },
  { path: "/organizations", heading: "سازمان‌ها", name: "organizations" },
  { path: "/organizations/ORG-001", heading: "شرکت توسعه فناوری نجات", name: "organization-detail" },
  { path: "/projects", heading: "مدیریت پروژه‌ها", name: "projects" },
];

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];
let failures = 0;

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport });

    // Synthetic identity is confined to this Playwright runner. The app and production auth code remain unchanged.
    await context.addInitScript(() => {
      window.sessionStorage.setItem("nejat.firebase.refreshToken", "visual-review-only-refresh-token");
    });
    await context.route("**/api/v1/auth/refresh", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            idToken: "visual-review-only-id-token",
            refreshToken: "visual-review-only-refresh-token",
            expiresIn: "3600",
            uid: "visual-review-user",
          },
        }),
      });
    });
    await context.route("**/api/v1/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: "visual-review-user",
            username: "visual-review",
            fullName: "کارشناس آزمون بصری",
            subject: "visual-review-user",
            emailVerified: true,
          },
        }),
      });
    });

    const page = await context.newPage();
    let currentRoute = null;

    page.on("pageerror", (error) => {
      results.push({ viewport: viewport.name, route: currentRoute, error: error.message, passed: false });
      failures += 1;
    });

    for (const route of routes) {
      currentRoute = route.path;
      try {
        const response = await page.goto(new URL(route.path, baseURL).toString(), { waitUntil: "networkidle" });
        await page.locator("#main-content").waitFor();
        await page.getByRole("heading", { name: route.heading }).waitFor();
        const metrics = await page.evaluate(() => ({
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: window.innerWidth,
          direction: document.documentElement.dir,
          mainVisible: Boolean(document.querySelector("#main-content")?.getClientRects().length),
          tableOverflow: Array.from(document.querySelectorAll(".table-scroll-region")).some((region) => region.scrollWidth > region.clientWidth + 2),
        }));
        const passed = Boolean(response?.ok() && metrics.documentWidth <= metrics.viewportWidth && metrics.direction === "rtl" && metrics.mainVisible && !metrics.tableOverflow);
        await page.screenshot({ path: outputDir + "/" + route.name + "-" + viewport.name + ".png", fullPage: true });
        results.push({ viewport: viewport.name, width: viewport.width, height: viewport.height, route: route.path, status: response?.status(), ...metrics, passed });
        if (!passed) failures += 1;
      } catch (error) {
        results.push({ viewport: viewport.name, route: route.path, error: error.message, passed: false });
        failures += 1;
      }
    }

    currentRoute = "/organizations [no-results]";
    try {
      const response = await page.goto(new URL("/organizations", baseURL).toString(), { waitUntil: "networkidle" });
      const search = page.getByRole("textbox", { name: "جست‌وجو در سازمان‌ها" });
      await search.fill("ناموجود");
      await page.getByRole("status").getByText("سازمانی با این مشخصات پیدا نشد.").waitFor();
      await page.getByRole("button", { name: "پاک کردن جست‌وجو" }).waitFor();
      const metrics = await page.evaluate(() => ({
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        direction: document.documentElement.dir,
        mainVisible: Boolean(document.querySelector("#main-content")?.getClientRects().length),
      }));
      const emptyStatePassed = Boolean(response?.ok() && metrics.documentWidth <= metrics.viewportWidth && metrics.direction === "rtl" && metrics.mainVisible);
      await page.screenshot({ path: outputDir + "/organizations-empty-" + viewport.name + ".png", fullPage: true });
      await page.getByRole("button", { name: "پاک کردن جست‌وجو" }).click();
      await page.getByRole("region", { name: "جدول سازمان‌ها" }).waitFor();
      const recoveryPassed = await page.getByText("شرکت توسعه فناوری نجات").isVisible();
      const passed = emptyStatePassed && recoveryPassed;
      results.push({ viewport: viewport.name, width: viewport.width, height: viewport.height, route: currentRoute, status: response?.status(), ...metrics, emptyStateVisible: true, recoveryActionWorks: recoveryPassed, passed });
      if (!passed) failures += 1;
    } catch (error) {
      results.push({ viewport: viewport.name, route: currentRoute, error: error.message, passed: false });
      failures += 1;
    }
    await context.close();
  }
} finally {
  await browser.close();
}

const report = { baseURL, viewportCount: viewports.length, routeCount: routes.length, additionalStateCount: 1, expectedScreenshots: viewports.length * (routes.length + 1), results, failures, passed: failures === 0 };
await writeFile(outputDir + "/report.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (failures > 0) process.exitCode = 1;