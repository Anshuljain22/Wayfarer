import puppeteer from "puppeteer-core";
import path from "path";
import fs from "fs";

const screenshotsDir = path.resolve("docs/screenshots");
if (!fs.existsSync(screenshotsDir)) {
  fs.mkdirSync(screenshotsDir, { recursive: true });
}

async function run() {
  const browser = await puppeteer.launch({
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu-sandbox"],
    defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
  });

  const page = await browser.newPage();
  console.log("Navigating to http://localhost:4173...");
  await page.goto("http://localhost:4173/", { waitUntil: "networkidle0", timeout: 30000 });

  // 1. Wait for WebGL globe & stars to render
  await new Promise((r) => setTimeout(r, 4500));
  await page.screenshot({ path: path.join(screenshotsDir, "01-hero-globe.png") });
  console.log("Captured 01-hero-globe.png");

  // 2. Scroll to Journey Chapter
  await page.evaluate(() => {
    const el = document.getElementById("journey-feed");
    if (el) el.scrollIntoView({ behavior: "instant", block: "start" });
  });
  await new Promise((r) => setTimeout(r, 2500));
  await page.screenshot({ path: path.join(screenshotsDir, "02-journey-chapters.png") });
  console.log("Captured 02-journey-chapters.png");

  // 3. Scroll to Core Memories
  await page.evaluate(() => {
    window.scrollTo({ top: document.body.scrollHeight * 0.72, behavior: "instant" });
  });
  await new Promise((r) => setTimeout(r, 2000));
  await page.screenshot({ path: path.join(screenshotsDir, "03-core-memories.png") });
  console.log("Captured 03-core-memories.png");

  // 4. Mobile Viewport
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await new Promise((r) => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(screenshotsDir, "04-mobile-hero.png") });
  console.log("Captured 04-mobile-hero.png");

  await page.evaluate(() => {
    window.scrollTo({ top: 480, behavior: "instant" });
  });
  await new Promise((r) => setTimeout(r, 1500));
  await page.screenshot({ path: path.join(screenshotsDir, "05-mobile-chapters.png") });
  console.log("Captured 05-mobile-chapters.png");

  await browser.close();
  console.log("All screenshots captured successfully!");
}

run().catch((err) => {
  console.error("Screenshot capture error:", err);
  process.exit(1);
});
