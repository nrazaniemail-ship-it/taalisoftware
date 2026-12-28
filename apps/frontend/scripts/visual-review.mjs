/* global process, URL, document, window, console, sessionStorage */
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";

const baseURL = process.env.PREVIEW_URL ?? "http://127.0.0.1:4173";
// the CI build is served under the GitHub Pages sub-path (see vite.config.ts)
const basePath = process.env.PREVIEW_BASE ?? (process.env.GITHUB_ACTIONS === "true" ? "/taalisoftware" : "");
const pageUrl = (path) => new URL(basePath + path, baseURL).toString();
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
  { path: "/organizations/org-r1", heading: "صنعتی آرمان", exact: true, name: "organization-detail" },
  { path: "/projects", heading: "پروژه‌های ارزیابی تعالی", name: "projects" },
];

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];
let failures = 0;

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport });
    // the Center starts with a name + password gate; the review opens it already signed in
    // the app ships no built-in organizations any more, so the review brings its own fixture (ids outside the removed old demo set)
    await context.addInitScript(() => {
      const org = (n, code, legal, name, industry, size, year) => ({ createdYear: year, id: "org-r" + n, code, legalName: legal, displayName: name, status: "active", industry, sizeCategory: size });
      globalThis.localStorage.setItem("nejat.demo.v2", JSON.stringify({ orgs: [
        org(1, "ORG-R01", "شرکت نمونه‌ی صنعتی آرمان", "صنعتی آرمان", "تولید صنعتی", "large", 1404),
        org(2, "ORG-R02", "مؤسسه‌ی فناوری پارس", "فناوری پارس", "فناوری اطلاعات", "medium", 1403),
        org(3, "ORG-R03", "بیمارستان نمونه‌ی مهر", "بیمارستان مهر", "سلامت", "medium", 1403),
        org(4, "ORG-R04", "دانشگاه نمونه‌ی البرز", "دانشگاه البرز", "آموزش", "large", 1404),
      ], projects: [], submissions: [], orgUsers: [] }));
    });
    await context.addInitScript(() => { sessionStorage.setItem("nejat.portal", "center"); sessionStorage.setItem("nejat.centerUser", JSON.stringify({ id: "p-1", fullName: "بازبین نمایشی" })); });
    const page = await context.newPage();
    let currentRoute = null;

    page.on("pageerror", (error) => {
      results.push({ viewport: viewport.name, route: currentRoute, error: error.message, passed: false });
      failures += 1;
    });

    for (const route of routes) {
      currentRoute = route.path;
      try {
        const response = await page.goto(pageUrl(route.path), { waitUntil: "networkidle" });
        await page.locator("#main-content").waitFor();
        await page.getByRole("heading", { name: route.heading, exact: route.exact === true }).waitFor();
        const metrics = await page.evaluate(() => ({
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: window.innerWidth,
          direction: document.documentElement.dir,
          mainVisible: Boolean(document.querySelector("#main-content")?.getClientRects().length),
          wide: Array.from(document.querySelectorAll("body *")).filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1 || el.getBoundingClientRect().left < -1).slice(0, 6).map((el) => el.tagName.toLowerCase() + "." + String(el.className).split(" ").slice(0, 3).join(".") + " w=" + Math.round(el.getBoundingClientRect().width)),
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
      const response = await page.goto(pageUrl("/organizations"), { waitUntil: "networkidle" });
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
      const recoveryPassed = await page.getByText("صنعتی آرمان", { exact: true }).first().isVisible();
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
console.log("FAILED ROWS: " + JSON.stringify(results.filter((r) => !r.passed), null, 1));
if (failures > 0) process.exitCode = 1;