/**
 * What each tile layout costs each reference screen over a second of its
 * animation — and what a layout wrapped around the screen's ink would cost.
 *
 *   npm run tiles
 *
 * The figures are a ceiling: 150 ms for every container a change touches,
 * before any of its bytes. They are for comparing layouts, and they leave out
 * what the app does about it (it sends one update at a time and skips frames
 * the link has no room for) — `npm run compare -- --numbers` says what a
 * wearer would actually wait.
 */
import { createServer } from "vite";
import { launchBrowser } from "../tools/browser.mjs";

const server = await createServer({ server: { port: 5196 }, logLevel: "silent" });
await server.listen();
const browser = await launchBrowser();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));
let exitCode = 0;
try {
  await page.goto("http://localhost:5196/tests/tiles.html");
  const finished = await Promise.race([
    page.waitForFunction("window.__done === true", null, { timeout: 180000 }).then(() => true, () => false),
    new Promise((resolve) => page.once("pageerror", () => setTimeout(() => resolve(false), 250)))
  ]);
  if (!finished) throw new Error("the report did not run to completion");
  const report = await page.evaluate("window.__report");
  const fitted = await page.evaluate("window.__fitted");
  const source = await page.evaluate("window.__source");

  const screens = Object.keys(report);
  const layouts = Object.keys(report[screens[0]]);
  console.log("Image updates a changed frame needs, and the most frames a second the link could then carry\n");
  console.log("screen".padEnd(22) + layouts.map((l) => l.padStart(18)).join("") + "fitted".padStart(18));
  const cell = (c) => (c.perFrame === 0 ? "still" : `${c.perFrame.toFixed(1)} → ${(1000 / c.ms).toFixed(1)} fps`).padStart(18);
  for (const screen of screens) {
    console.log(screen.padEnd(22) + layouts.map((l) => cell(report[screen][l])).join("") + cell(fitted[screen]));
  }
  console.log("\nThat is the ceiling: 150 ms an update, before any of its bytes. A screen that moves all");
  console.log("over wants fewer, smaller containers — or its moving parts said as text, at 60 ms each.\n");
  for (const screen of screens) console.log(`${screen}: ${fitted[screen].note}`);
  console.log("\nPaste-ready source for the first of them:\n");
  console.log(source[screens[0]]);
} catch (error) {
  console.error(String(error?.message ?? error));
  exitCode = 1;
}
if (errors.length) {
  console.log("page errors:");
  for (const error of errors) console.log(`  ${error}`);
  exitCode = 1;
}
await browser.close();
await server.close();
process.exit(exitCode);
