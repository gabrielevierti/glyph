/**
 * Renders the framework in a real browser and asserts on the result.
 *
 * Glyph's output is pixels, so the only test that means anything is one that
 * actually rasterizes. Vite serves the TypeScript directly; Playwright opens
 * the suite and reports back.
 *
 *   npm test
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
  page.on("console", (message) => {
    if (message.type() === "error") pageErrors.push(`console: ${message.text()}`);
  });

  await page.goto("http://localhost:5199/tests/suite.html");

  // The suite is one module: an exception anywhere stops it before it can say
  // it is done. Waiting out the full timeout for that would hide the actual
  // error behind "Timeout exceeded", so a page error ends the wait at once.
  const finished = await Promise.race([
    page.waitForFunction("window.__done === true", null, { timeout: 120000 }).then(() => true, () => false),
    new Promise((resolve) => page.once("pageerror", () => setTimeout(() => resolve(false), 250)))
  ]);
  const results = await page.evaluate("window.__results || []");

  // The preview is the front door of the repository, and nothing else loads
  // it: it once shipped with its stylesheet never imported and nobody noticed.
  if (finished) {
    const preview = await browser.newPage();
    const previewErrors = [];
    preview.on("pageerror", (error) => previewErrors.push(String(error)));
    await preview.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());   // no network needed
    await preview.goto("http://localhost:5199/");
    await preview.waitForFunction("document.querySelector('#stats')?.textContent?.includes('fps')", null, { timeout: 15000 })
      .catch(() => undefined);
    const state = await preview.evaluate(`({
      styled: getComputedStyle(document.querySelector(".shell") ?? document.body).display === "flex",
      painting: /fps/.test(document.querySelector("#stats")?.textContent ?? "")
    })`);
    results.push({ name: "preview loads and paints", pass: state.painting && previewErrors.length === 0, detail: previewErrors[0] ?? "" });
    results.push({ name: "preview stylesheet is applied", pass: state.styled, detail: "" });

    // And the other thing the preview does: run a demo app, on autoplay.
    previewErrors.length = 0;
    await preview.goto("http://localhost:5199/?demo=home&autoplay");
    await preview.waitForFunction("document.querySelector('#stats')?.textContent?.includes('fps')", null, { timeout: 15000 })
      .catch(() => undefined);
    await preview.waitForFunction("document.querySelector('#screen-name')?.textContent !== 'Home'", null, { timeout: 8000 })
      .catch(() => undefined);
    const demo = await preview.evaluate(`({
      chosen: document.querySelector("#demo")?.value,
      screen: document.querySelector("#screen-name")?.textContent
    })`);
    results.push({
      name: "preview plays a demo's storyboard",
      pass: demo.chosen === "home" && demo.screen !== "Home" && previewErrors.length === 0,
      detail: previewErrors[0] ?? `on "${demo.screen}"`
    });
    await preview.close();

    // `launch()` is how everyone else's app starts: an example, in a browser,
    // beside simulated glasses, with a key press that reaches them.
    const example = await browser.newPage();
    const exampleErrors = [];
    example.on("pageerror", (error) => exampleErrors.push(String(error)));
    await example.goto("http://localhost:5199/examples/?example=counter");
    await example.waitForSelector(".glyph-launch canvas", { timeout: 15000 }).catch(() => undefined);
    await example.waitForFunction("/texts/.test(document.querySelector('.glyph-totals')?.textContent ?? '')", null, { timeout: 15000 }).catch(() => undefined);
    await example.keyboard.press("Enter");
    await example.waitForFunction("/complete/.test(document.querySelector('.glyph-touch')?.textContent ?? '')", null, { timeout: 15000 }).catch(() => undefined);
    const launched = await example.evaluate(`({
      touch: document.querySelector(".glyph-touch")?.textContent ?? "",
      totals: document.querySelector(".glyph-totals")?.textContent ?? "",
      problem: document.querySelector(".glyph-problem")?.textContent ?? ""
    })`);
    results.push({
      name: "launch() shows an app beside simulated glasses, and a key press reaches them",
      pass: /touch → glasses \d+ ms · complete/.test(launched.touch) && launched.problem === "" && exampleErrors.length === 0,
      detail: exampleErrors[0] ?? launched.problem ?? launched.touch
    });
    await example.close();
  }

  let failed = 0;
  for (const test of results) {
    if (!test.pass) failed++;
    const mark = test.pass ? "  ok  " : "FAIL  ";
    console.log(`${mark}${test.name}${test.detail ? `  — ${test.detail}` : ""}`);
  }
  console.log(`\n${results.length - failed}/${results.length} passed`);
  if (!finished) console.log("\nThe suite did not run to completion.");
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
