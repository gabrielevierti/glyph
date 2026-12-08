/**
 * Glyph for the custom firmware, tested: the wire format, the expression
 * machine against the firmware's rules, motion compiled to expressions, and
 * display lists drawn by the stand-in glasses.
 *
 *   npm run test:cfw
 */
import { createServer } from "vite";
import { launchBrowser } from "../tools/browser.mjs";

const server = await createServer({ server: { port: 5199 }, logLevel: "silent" });
await server.listen();

let browser = null;
let exitCode = 1;
try {
  browser = await launchBrowser();
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  await page.goto("http://localhost:5199/tests/cfw.html");
  const finished = await Promise.race([
    page.waitForFunction("window.__done === true", null, { timeout: 420000 }).then(() => true, () => false),
    new Promise((resolve) => page.once("pageerror", () => setTimeout(() => resolve(false), 250)))
  ]);
  const results = await page.evaluate("window.__results || []");

  let failed = 0;
  for (const test of results) {
    if (!test.pass) failed++;
    console.log(`${test.pass ? "  ok  " : "FAIL  "}${test.name}${!test.pass && test.detail ? `  — ${test.detail}` : ""}`);
  }
  console.log(`\n${results.length - failed}/${results.length} passed`);
  if (!finished) console.log("\nThe CFW tests did not run to completion.");
  if (pageErrors.length) {
    console.log("\npage errors:");
    for (const error of pageErrors) console.log(`  ${error}`);
  }
  exitCode = failed > 0 || pageErrors.length > 0 || !finished ? 1 : 0;
} catch (error) {
  console.error(String(error?.message ?? error));
} finally {
  await browser?.close();
  await server.close();
}
process.exit(exitCode);
