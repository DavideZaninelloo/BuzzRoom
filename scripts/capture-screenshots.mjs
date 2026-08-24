/**
 * Capture portfolio/README screenshots against a running dev server.
 * Usage: npm run dev  (then) node scripts/capture-screenshots.mjs
 */
import { chromium } from "playwright";
import { mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "../public/screenshots");
const BASE = process.env.SCREENSHOT_BASE_URL || "http://localhost:3000";
const PASSWORD = process.env.ADMIN_PASSWORD || "demo123";

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`  ✓ ${name}`);
}

async function loginAdmin(page) {
  await page.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
  await page.locator('input[type="password"]').fill(PASSWORD);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL(/\/admin/, { timeout: 15000 });
}

async function main() {
  await mkdir(OUT, { recursive: true });

  const browser = await chromium.launch({ headless: true });

  // ── Desktop landing ──
  const desktop = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
  });
  const page = await desktop.newPage();
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await shot(page, "landing.png");

  await page.goto(`${BASE}/play`, { waitUntil: "networkidle" });
  await shot(page, "play-join.png");

  await page.goto(`${BASE}/screen`, { waitUntil: "networkidle" });
  await shot(page, "screen-join.png");

  await loginAdmin(page);
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await shot(page, "admin-dashboard.png");

  // Open demo game editor
  await page.goto(`${BASE}/admin/game/demo-quiz-italia`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  await shot(page, "admin-game-editor.png");

  // Create room via API (same session cookie)
  const roomData = await page.evaluate(async () => {
    const res = await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameId: "demo-quiz-italia" }),
    });
    if (!res.ok) throw new Error(`Room create failed: ${res.status}`);
    return res.json();
  });

  const roomId = roomData.room?.id?.toUpperCase();
  if (!roomId) {
    throw new Error("No room id in API response");
  }
  console.log(`  Room ID: ${roomId}`);

  // TV screen — lobby
  const tv = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  const screenPage = await tv.newPage();
  await screenPage.goto(`${BASE}/screen/${roomId}`, { waitUntil: "networkidle" });

  // Mobile players — create teams before admin live control
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  const playerPage = await mobile.newPage();
  await playerPage.goto(`${BASE}/play/${roomId}`, { waitUntil: "networkidle" });
  await playerPage.waitForTimeout(1500);
  await shot(playerPage, "player-join-team.png");

  const teamInput = playerPage.locator('input').first();
  await teamInput.fill("Rossi");
  await playerPage.locator('button').filter({ hasText: /Crea e Unisciti/i }).click();
  await playerPage.waitForTimeout(2000);
  await shot(playerPage, "player-lobby.png");

  const mobile2 = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  const player2 = await mobile2.newPage();
  await player2.goto(`${BASE}/play/${roomId}`, { waitUntil: "networkidle" });
  await player2.waitForTimeout(1000);
  await player2.locator('input').first().fill("Blu");
  await player2.locator('button').filter({ hasText: /Crea e Unisciti/i }).click();
  await player2.waitForTimeout(2000);

  await screenPage.waitForTimeout(2000);
  await shot(screenPage, "screen-lobby.png");

  // Admin live — after teams exist
  await page.goto(`${BASE}/admin/game/demo-quiz-italia/live?roomId=${roomId}`, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(3000);
  await shot(page, "admin-live-lobby.png");

  const startRound = page.locator('button').filter({ hasText: /Inizia Partita/i }).first();
  await startRound.waitFor({ state: "visible", timeout: 10000 });
  await startRound.click({ force: true });
  await page.waitForTimeout(2500);
  await shot(page, "admin-live-round.png");

  const openBuzzer = page.locator('button').filter({ hasText: /Apri Buzzer/i }).first();
  await openBuzzer.waitFor({ state: "visible", timeout: 10000 });
  await openBuzzer.click();
  await page.waitForTimeout(2000);
  await shot(page, "admin-live-buzzer.png");

  await screenPage.waitForTimeout(2500);
  await shot(screenPage, "screen-round.png");

  await playerPage.waitForTimeout(1500);
  await shot(playerPage, "player-buzzer.png");

  await screenPage.close();
  await playerPage.close();
  await player2.close();
  await tv.close();
  await mobile.close();
  await mobile2.close();

  await desktop.close();
  await browser.close();
  console.log("\nScreenshots saved to public/screenshots/");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
