import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { join } from "node:path";

const externalBaseUrl = process.env.SMOKE_BASE_URL;
const baseUrl = externalBaseUrl || "http://127.0.0.1:51234";
const publicRoutes = ["/", "/listings", "/about", "/contact", "/testimonials", "/privacy"];
const routes = publicRoutes.flatMap((path) => [path, path === "/" ? "/zh" : "/zh" + path]);
let server;

async function waitForServer() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${baseUrl}`);
}

if (!externalBaseUrl) {
  server = spawn(
    process.execPath,
    [
      join(process.cwd(), "node_modules/next/dist/bin/next"),
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "51234",
    ],
    { cwd: process.cwd(), stdio: "inherit" }
  );
  await waitForServer();
}

const browser = await chromium.launch({ headless: true });

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  for (const route of routes) {
    const response = await page.goto(`${baseUrl}${route}`, {
      waitUntil: "domcontentloaded",
      timeout: 30_000,
    });
    if (!response?.ok()) {
      throw new Error(`${route} returned ${response?.status() ?? "no response"}`);
    }
    const expectedCanonical = `https://aprilzhaohome.com${route === "/" ? "" : route}`;
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    if (canonical !== expectedCanonical) {
      throw new Error(`${route} has unexpected canonical URL: ${canonical}`);
    }
    const lang = route.startsWith("/zh") ? "zh-Hans" : "en";
    if ((await page.locator("html").getAttribute("lang")) !== lang) {
      throw new Error(`${route} has the wrong language`);
    }
    await page.waitForTimeout(100);
  }

  await page.goto(`${baseUrl}/listings?city=Belmont&year=2026`);
  await page.getByRole("link", { name: "中文", exact: true }).click();
  await page.waitForURL("**/zh/listings?city=Belmont&year=2026");
  await page.getByRole("heading", { name: "Belmont 房源与成交" }).waitFor();
  const listing = page.locator('main a[href^="/zh/listings/"]').first();
  const detailPath = await listing.getAttribute("href");
  await listing.click();
  await page.getByRole("heading", { name: "房源简介" }).waitFor();
  await page.getByRole("link", { name: "English", exact: true }).click();
  await page.waitForURL("**" + detailPath.slice(3));
  await page.getByRole("heading", { name: "About This Property" }).waitFor();

  await page.goto(`${baseUrl}/listings`, { waitUntil: "domcontentloaded" });
  const brokenImages = await page.locator("img").evaluateAll((images) =>
    images
      .filter((image) => image.complete && image.naturalWidth === 0)
      .map((image) => image.getAttribute("src"))
  );
  if (brokenImages.length > 0) {
    throw new Error(`Broken images on /listings: ${brokenImages.join(", ")}`);
  }
  if (errors.length > 0) {
    throw new Error(`Browser errors: ${errors.join(" | ")}`);
  }

  console.log(`Smoke-tested ${routes.length} public routes successfully.`);
} finally {
  await browser.close();
  server?.kill("SIGTERM");
}
