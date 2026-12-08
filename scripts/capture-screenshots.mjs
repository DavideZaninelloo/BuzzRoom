/**
 * Plays a whole demo game and captures the README screenshots.
 * Usage: start the server with ADMIN_PASSWORD set, then
 *   SCREENSHOT_BASE_URL=http://localhost:3000 ADMIN_PASSWORD=... npm run screenshots
 * Optional: EXTRA_DIR keeps the extra shots and the TV + phone frames for the demo GIF,
 * CHROMIUM_PATH uses a browser already on the machine instead of Playwright's own.
 */
import { chromium } from "playwright";
import { mkdir } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/screenshots");
const BASE = process.env.SCREENSHOT_BASE_URL || "http://localhost:3000";
const PASSWORD = process.env.ADMIN_PASSWORD;
const EXTRA = process.env.EXTRA_DIR;
const GAME = "demo-quiz-italia";
if (!PASSWORD) throw new Error("Set ADMIN_PASSWORD to the password the server uses");

const errors = [];

async function open(browser, options, label) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on("pageerror", (err) => errors.push(`${label}: ${err.message}`));
  page.on("console", (msg) => msg.type() === "error" && errors.push(`${label}: ${msg.text()}`));
  return { context, page };
}

const pause = (page, ms = 900) => page.waitForTimeout(ms);

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name) });
  console.log(`  ✓ ${name}`);
}

async function extra(page, name) {
  if (EXTRA) await page.screenshot({ path: path.join(EXTRA, name) });
}

const click = (page, name) => page.getByRole("button", { name, exact: true }).first().click();

async function join(page, roomId, name) {
  await page.goto(`${BASE}/play/${roomId}`, { waitUntil: "networkidle" });
  await pause(page);
  await page.getByLabel("Nome").fill(name);
  await click(page, "Entra in gioco");
}

async function main() {
  await mkdir(OUT, { recursive: true });
  if (EXTRA) await mkdir(EXTRA, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

  const host = await open(browser, { viewport: { width: 1280, height: 800 } }, "host");
  const admin = host.page;
  for (const [url, file] of [["/", "landing.png"], ["/play", "play-join.png"], ["/screen", "screen-join.png"]]) {
    await admin.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
    await pause(admin);
    await shot(admin, file);
  }

  await admin.goto(`${BASE}/admin/login`, { waitUntil: "networkidle" });
  await admin.locator('input[type="password"]').fill(PASSWORD);
  await click(admin, "Entra");
  await admin.waitForURL(/\/admin$/, { timeout: 15000 });
  await pause(admin);
  await shot(admin, "admin-dashboard.png");
  await admin.goto(`${BASE}/admin/game/${GAME}`, { waitUntil: "networkidle" });
  await pause(admin);
  await shot(admin, "admin-game-editor.png");
  await click(admin, "Modifica");
  await pause(admin);
  await extra(admin, "editor-dialog.png");

  const roomId = await admin.evaluate(async (gameId) => {
    const res = await fetch("/api/rooms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ gameId }) });
    return (await res.json()).room.id.toUpperCase();
  }, GAME);

  const phoneOptions = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
  const tv = await open(browser, { viewport: { width: 1280, height: 720 } }, "tv");
  const first = await open(browser, phoneOptions, "phone1");
  const second = await open(browser, phoneOptions, "phone2");
  const screen = tv.page;
  const phone = first.page;

  await screen.goto(`${BASE}/screen/${roomId}`, { waitUntil: "networkidle" });
  await phone.goto(`${BASE}/play/${roomId}`, { waitUntil: "networkidle" });
  await pause(phone);
  await shot(phone, "player-join-team.png");
  await phone.getByLabel("Nome").fill("Fulmini");
  await click(phone, "Entra in gioco");
  await pause(phone);
  await shot(phone, "player-lobby.png");

  let frames = 0;
  const frame = async () => {
    const id = String(++frames).padStart(2, "0");
    await extra(screen, `frame-${id}-tv.png`);
    await extra(phone, `frame-${id}-phone.png`);
  };
  await pause(screen, 1500);
  await frame();
  await join(second.page, roomId, "Marea");
  await pause(screen, 1800);
  await shot(screen, "screen-lobby.png");
  await frame();

  await admin.goto(`${BASE}/admin/game/${GAME}/live?roomId=${roomId}`, { waitUntil: "networkidle" });
  await pause(admin, 1500);
  await shot(admin, "admin-live-lobby.png");
  await click(admin, "Inizia partita");
  await pause(admin, 1800);
  await shot(admin, "admin-live-round.png");
  await click(admin, "Apri buzzer");
  await pause(screen, 2000);
  await shot(screen, "screen-round.png");
  await shot(phone, "player-buzzer.png");
  await frame();

  await phone.getByRole("button", { name: "Premi" }).click();
  await pause(screen, 2200);
  await shot(screen, "screen-buzz.png");
  await frame();
  await shot(admin, "admin-live-buzzer.png");
  await extra(phone, "phone-won.png");
  await extra(second.page, "phone-lost.png");
  await click(admin, "Giusto");
  await pause(screen, 1800);
  await extra(screen, "tv-correct.png");
  await frame();

  await click(admin, "Prossimo round");
  await pause(screen, 2500);
  await shot(phone, "player-answers.png");
  await extra(screen, "tv-choices.png");
  await frame();
  await phone.getByRole("button", { name: /Torino/ }).click();
  await pause(screen, 2000);
  await frame();

  await click(admin, "Prossimo round");
  await pause(screen, 2500);
  await extra(phone, "phone-truefalse.png");
  await click(admin, "Prossimo round");
  await pause(screen, 1800);
  await click(admin, "Marea");
  await pause(screen);
  await extra(screen, "tv-list.png");
  await extra(admin, "admin-list.png");
  await extra(phone, "phone-list.png");
  await click(admin, "Prossimo round");
  await pause(screen, 1800);
  await click(admin, "Rivela");
  await pause(screen);
  await extra(screen, "tv-clues.png");
  await extra(phone, "phone-clues.png");
  await click(admin, "Prossimo round");
  await pause(screen, 1500);
  await extra(screen, "tv-slide.png");
  await click(admin, "Prossimo round");
  await pause(screen, 2000);
  await extra(screen, "tv-winner.png");
  await extra(phone, "phone-end.png");

  await browser.close();
  console.log(`Room ${roomId} played to the end. Browser errors: ${errors.length}`);
  errors.forEach((e) => console.log(`  ! ${e}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
