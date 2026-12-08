/**
 * Builds the stand-in for the glasses' own font, public/fonts/g2-native.json.
 *
 *   npm run font:native
 *
 * Text containers are drawn by the G2 in its firmware's font. The preview and
 * the simulated glasses need to show that text too, set where the glasses will
 * set it. This draws each character in Inter ExtraLight, one bit deep, on the
 * advance width measured for it in the official simulator (the table in
 * src/glyph/native.ts), and writes the result as an atlas like any other.
 *
 * It needs Inter installed on the machine that runs it. The atlas it writes is
 * committed, so nobody else has to.
 */
import { createServer } from "vite";
import { launchBrowser } from "./browser.mjs";
import fs from "node:fs";
import path from "node:path";

const OUT = "public/fonts/g2-native.json";

const server = await createServer({ server: { port: 5192 }, logLevel: "silent" });
await server.listen();
const browser = await launchBrowser();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error)));

await page.goto("http://localhost:5192/tools/native-font.html");
await page.waitForFunction("window.__done === true", null, { timeout: 60000 });
const atlas = await page.evaluate("window.__atlas");
const info = await page.evaluate("window.__info");

let exitCode = 0;
if (!info.present) {
  console.error(`Inter is not installed here (the browser resolved "${info.resolved}"), so the atlas was not written.`);
  exitCode = 1;
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(atlas));
  console.log(`${info.glyphs} glyphs, ${info.width}×${info.height} → ${OUT} (${(fs.statSync(OUT).size / 1024).toFixed(1)} KB)`);
  if (info.empty) console.log(`drawn as nothing by this machine's fonts: ${info.empty}`);
}
if (errors.length) {
  console.log("\npage errors:");
  for (const error of errors) console.log(`  ${error}`);
  exitCode = 1;
}
await browser.close();
await server.close();
process.exit(exitCode);
