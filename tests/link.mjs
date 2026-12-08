/**
 * The link, tested: compression, what an update costs, the rules the glasses
 * enforce, text the glasses draw, the order and timing of what is sent — and
 * every demo played through its storyboard against simulated glasses and held
 * to a budget.
 *
 *   npm run test:link
 *
 * Everything runs on a clock stepped by hand, so the numbers are the same on
 * every machine and a twenty-second storyboard takes a few seconds to check.
 */
import { createServer } from "vite";
import { launchBrowser } from "../tools/browser.mjs";

const server = await createServer({ server: { port: 5198 }, logLevel: "silent" });
await server.listen();

let browser = null;
let exitCode = 1;
try {
  browser = await launchBrowser();
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  await page.goto("http://localhost:5198/tests/link.html");
  const finished = await Promise.race([
    page.waitForFunction("window.__done === true", null, { timeout: 420000 }).then(() => true, () => false),
    new Promise((resolve) => page.once("pageerror", () => setTimeout(() => resolve(false), 250)))
  ]);
  const results = await page.evaluate("window.__results || []");
  const budgets = await page.evaluate("window.__budgets || ''");

  let failed = 0;
  for (const test of results) {
    if (!test.pass) failed++;
    console.log(`${test.pass ? "  ok  " : "FAIL  "}${test.name}${!test.pass && test.detail ? `  — ${test.detail}` : ""}`);
  }
  if (budgets) console.log(`\ntouch → glasses, ms (mean/worst/complete): ${budgets}`);
  console.log(`\n${results.length - failed}/${results.length} passed`);
  if (!finished) console.log("\nThe link tests did not run to completion.");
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
