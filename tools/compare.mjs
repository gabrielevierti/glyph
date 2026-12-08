/**
 * Films each demo twice at once — the browser preview above, the glasses
 * below — and says what every touch cost.
 *
 *   npm run compare                      every demo, to media/compare-<id>.mp4, on the measured G2 link
 *   npm run compare -- weather           one of them
 *   npm run compare -- --link slow       on another link: g2, slow, fast, none
 *   npm run compare -- --pace push       with the app painting on its own clock, as before 0.7
 *   npm run compare -- --numbers         no film: just the table of what each touch cost
 *   npm run compare -- --numbers --touches --log
 *                                        …and every touch, and every update that crossed the link
 *   npm run compare -- weather --sheet out.png --every 100 --from 900 --to 2400
 *                                        a contact sheet of both pictures, for checking a change
 *   npm run compare -- --gif --out img/compare
 *                                        also a GIF of each, for a README
 *
 * The glasses picture is simulated. `SimulatedGlasses` applies the platform's
 * rules and makes every update take as long as the link was measured to take:
 * about 150 ms before any pixel moves, then the tile's compressed bytes at
 * about 7 KB a second. That model, and where its numbers come from, is in
 * docs/TRANSPORT.md. It is the real app and the real transport code on both
 * sides; only the bridge and the clock are stand-ins.
 */
import { createServer } from "vite";
import { launchBrowser } from "./browser.mjs";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
};
const VALUED = new Set(["fps", "gif-fps", "out", "sheet", "every", "cols", "from", "to", "zoom", "length", "link", "pace", "json"]);
const wanted = args.filter((a, i) => !a.startsWith("--") && !(VALUED.has((args[i - 1] ?? "").slice(2)) && args[i - 1].startsWith("--")));

const fps = Number(option("fps", 30));
const outDir = option("out", "media");
const link = option("link", "g2");
const pace = option("pace", "auto");
const sheet = option("sheet", null);
const json = option("json", null);
const length = option("length", null) === null ? undefined : Number(option("length", 0));

const server = await createServer({ server: { port: 5193 }, logLevel: "silent" });
await server.listen();
const browser = await launchBrowser();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error?.stack ?? error)));

const pad = (value, width) => String(value ?? "–").padStart(width);
function table(rows) {
  console.log(`\nlink: ${link}   pace: ${pace}   (ms from the touch; simulated)\n`);
  console.log("demo        launch         touches   to glasses      complete     images  texts   wire    pages");
  console.log("            first  done              mean  worst    mean  worst");
  for (const [id, r] of rows) {
    console.log(
      id.padEnd(10), pad(r.launch.first, 6), pad(r.launch.settled, 5), pad(r.touches.length, 8), pad(r.firstMean, 8), pad(r.firstWorst, 6),
      pad(r.settledMean, 7), pad(r.settledWorst, 6), pad(r.updates, 8), pad(r.texts, 6), pad(`${(r.wireBytes / 1024).toFixed(1)} KB`, 9), pad(r.rebuilds, 5),
      r.unsettled ? `  (${r.unsettled} still moving when the next touch came)` : "",
      r.strayInk ? `  STRAY INK ${r.strayInk}` : "", r.mismatch ? `  MISMATCH ${r.mismatch}` : "",
      r.violations.length ? `  VIOLATIONS ${r.violations.length}` : ""
    );
    for (const problem of r.textProblems ?? []) console.log(`              text: ${problem}`);
    for (const violation of r.violations ?? []) console.log(`              violation: ${violation}`);
  }
}

let exitCode = 0;
try {
  await page.goto("http://localhost:5193/tools/compare.html");
  const ready = await Promise.race([
    page.waitForFunction("window.__ready === true", null, { timeout: 60000 }).then(() => true, () => false),
    new Promise((resolve) => page.once("pageerror", () => setTimeout(() => resolve(false), 300)))
  ]);
  if (!ready) throw new Error(`the comparison page did not load${errors.length ? `:\n  ${errors.join("\n  ")}` : "."}`);

  const available = await page.evaluate("window.__demos");
  const ids = wanted.length ? wanted : available.map((d) => d.id);
  const base = { fps, link, pace, length };

  if (sheet) {
    const made = await page.evaluate((o) => window.__sheet(o), {
      ...base, id: ids[0], every: Number(option("every", 200)), cols: Number(option("cols", 2)),
      from: Number(option("from", 0)), to: Number(option("to", 1e9))
    });
    fs.writeFileSync(sheet, Buffer.from(made.image.split(",")[1], "base64"));
    console.log(`contact sheet of "${ids[0]}" → ${sheet}`);
    table([[ids[0], made.report]]);
    if (flag("touches")) for (const t of made.report.touches) console.log(`  ${pad(t.at, 6)} ${t.input.padEnd(11)} first ${pad(t.first, 5)}  complete ${pad(t.settled, 5)}  images ${pad(t.updates, 2)}  texts ${pad(t.texts, 2)}  ${pad(t.bytes, 6)} B  pages ${t.rebuilds}`);
  } else if (flag("numbers")) {
    const rows = [];
    for (const id of ids) rows.push([id, await page.evaluate((o) => window.__measure(o), { ...base, id })]);
    table(rows);
    if (flag("touches")) for (const [id, r] of rows) { console.log(`\n${id}`); for (const t of r.touches) console.log(`  ${pad(t.at, 6)} ${t.input.padEnd(11)} first ${pad(t.first, 5)}  complete ${pad(t.settled, 5)}  images ${pad(t.updates, 2)}  texts ${pad(t.texts, 2)}  ${pad(t.bytes, 6)} B  pages ${t.rebuilds}`); }
    if (flag("log")) for (const [id, r] of rows) { console.log(`\n${id}`); for (const line of r.log) console.log(`  ${line}`); }
    if (json) fs.writeFileSync(json, JSON.stringify(Object.fromEntries(rows), null, 1));
  } else {
    if (spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status !== 0) throw new Error("ffmpeg is not on the PATH; it is what turns the frames into a film.");
    fs.mkdirSync(outDir, { recursive: true });
    let dir = "";
    await page.exposeFunction("__frame", (index, dataUrl) => {
      fs.writeFileSync(path.join(dir, `${String(index).padStart(5, "0")}.png`), Buffer.from(dataUrl.split(",")[1], "base64"));
    });
    const run = (argv) => {
      const result = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...argv], { stdio: ["ignore", "inherit", "inherit"] });
      if (result.status !== 0) throw new Error(`ffmpeg failed (${argv.join(" ")})`);
    };
    const size = (file) => `${(fs.statSync(file).size / 1024).toFixed(0)} KB`;
    const suffix = (link === "g2" ? "" : `-${link}`) + (pace === "auto" ? "" : `-${pace}`);
    const rows = [];
    for (const id of ids) {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), `glyph-compare-${id}-`));
      const info = await page.evaluate((o) => window.__compare(o), { ...base, id, zoom: Number(option("zoom", 2)) });
      rows.push([id, info.report]);
      const mp4 = path.join(outDir, `compare-${id}${suffix}.mp4`);
      run(["-framerate", String(fps), "-i", path.join(dir, "%05d.png"),
        "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
      const made = [`${(info.frames / fps).toFixed(1)} s → ${mp4} (${size(mp4)})`];
      if (flag("gif")) {
        const gif = path.join(outDir, `compare-${id}${suffix}.gif`);
        const gifFps = Number(option("gif-fps", 15));
        run(["-framerate", String(fps), "-i", path.join(dir, "%05d.png"),
          "-filter_complex", `fps=${gifFps},scale=iw/2:-1:flags=neighbor,split[a][b];[a]palettegen=max_colors=24:reserve_transparent=0:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
          "-loop", "0", gif]);
        made.push(`${gif} (${size(gif)})`);
      }
      fs.rmSync(dir, { recursive: true, force: true });
      console.log(`${id}: ${made.join(", ")}`);
    }
    table(rows);
    if (json) fs.writeFileSync(json, JSON.stringify(Object.fromEntries(rows), null, 1));
  }
} catch (error) {
  console.error(String(error?.message ?? error));
  exitCode = 1;
}
if (errors.length) {
  console.log("\npage errors:");
  for (const error of errors) console.log(`  ${error}`);
  exitCode = 1;
}
await browser.close();
await server.close();
process.exit(exitCode);
