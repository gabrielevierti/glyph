/**
 * Films the demo apps.
 *
 *   npm run record                 every demo, to media/<id>.mp4
 *   npm run record -- weather      one of them
 *   npm run record -- --gif        also write media/<id>.gif: the framebuffer alone, at 20 fps
 *   npm run record -- --gif --zoom 2 --no-film --out img/demos
 *                                  only the GIFs, at twice the size: the loops in the README
 *   npm run record -- "screen:Motion · Transitions" --length 7200
 *                                  a reference screen, left to run for that many milliseconds
 *   npm run record -- weather --sheet out.png     a contact sheet, for checking a change
 *
 * Each demo carries a storyboard: which gesture, when. This steps the app's
 * clock one frame at a time, feeds it those gestures, and collects the frames,
 * so a recording is the same every run. ffmpeg turns the frames into a film.
 *
 * What it shows is the browser preview: the real framebuffer at the paint rate
 * you ask for. It is not footage of glasses. On a G2 every changed tile is an
 * image update over Bluetooth, and how many of these frames arrive depends on
 * that link — see "Motion and the transport" in the README.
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
const VALUED = new Set(["fps", "gif-fps", "out", "sheet", "every", "cols", "from", "to", "zoom", "length"]);
const wanted = args.filter((a, i) => !a.startsWith("--") && !(VALUED.has((args[i - 1] ?? "").slice(2)) && args[i - 1].startsWith("--")));

const fps = Number(option("fps", 30));
const outDir = option("out", "media");
const sheet = option("sheet", null);
const length = option("length", null) === null ? undefined : Number(option("length", 0));
/** A name for a file: `screen:Motion · Transitions` becomes `motion-transitions`. */
const slug = (id) => id.replace(/^screen:/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const server = await createServer({ server: { port: 5194 }, logLevel: "silent" });
await server.listen();
const browser = await launchBrowser();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(String(error?.stack ?? error)));

let exitCode = 0;
try {
  await page.goto("http://localhost:5194/tools/record.html");
  const ready = await Promise.race([
    page.waitForFunction("window.__ready === true", null, { timeout: 60000 }).then(() => true, () => false),
    new Promise((resolve) => page.once("pageerror", () => setTimeout(() => resolve(false), 300)))
  ]);
  if (!ready) throw new Error(`the recorder page did not load${errors.length ? `:\n  ${errors.join("\n  ")}` : "."}`);

  const available = await page.evaluate("window.__demos");
  const ids = wanted.length ? wanted : available.map((d) => d.id);

  if (sheet) {
    const data = await page.evaluate((o) => window.__sheet(o), {
      id: ids[0], fps, every: Number(option("every", 6)), cols: Number(option("cols", 4)),
      from: Number(option("from", 0)), to: Number(option("to", 1e9)), length
    });
    fs.writeFileSync(sheet, Buffer.from(data.split(",")[1], "base64"));
    console.log(`contact sheet of "${ids[0]}" → ${sheet}`);
  } else {
    const ffmpeg = spawnSync("ffmpeg", ["-version"], { stdio: "ignore" }).status === 0;
    if (!ffmpeg) console.log("ffmpeg is not on the PATH: frames will be kept as PNGs instead of being made into films.\n");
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

    for (const id of ids) {
      const name = slug(id);
      const made = [];

      // The film: framed, captioned, at 2×.
      if (!flag("no-film")) {
        dir = ffmpeg ? fs.mkdtempSync(path.join(os.tmpdir(), `glyph-${name}-`)) : path.join(outDir, `${name}-frames`);
        fs.mkdirSync(dir, { recursive: true });
        const info = await page.evaluate((o) => window.__film(o), { id, fps, bare: false, zoom: 2, length });
        if (!ffmpeg) { console.log(`${name}: ${info.frames} frames → ${dir}`); continue; }
        const mp4 = path.join(outDir, `${name}.mp4`);
        run(["-framerate", String(fps), "-i", path.join(dir, "%05d.png"),
          "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
        fs.rmSync(dir, { recursive: true, force: true });
        made.push(`${(info.frames / fps).toFixed(1)} s at ${fps} fps → ${mp4} (${size(mp4)})`);
      }

      // The loop for a README: the framebuffer alone, in the sixteen levels it
      // has, at the rate an app paints by default.
      if (flag("gif") && ffmpeg) {
        const gifFps = Number(option("gif-fps", 20));
        dir = fs.mkdtempSync(path.join(os.tmpdir(), `glyph-${name}-gif-`));
        await page.evaluate((o) => window.__film(o), { id, fps: gifFps, bare: true, zoom: Number(option("zoom", 1)), length });
        const gif = path.join(outDir, `${name}.gif`);
        // One palette for the whole film and no dithering: the picture is
        // already sixteen flat levels, and anything cleverer only adds noise.
        run(["-framerate", String(gifFps), "-i", path.join(dir, "%05d.png"),
          "-filter_complex", "split[a][b];[a]palettegen=max_colors=16:reserve_transparent=0:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle",
          "-loop", "0", gif]);
        fs.rmSync(dir, { recursive: true, force: true });
        made.push(`${gif} (${size(gif)})`);
      }
      const line = `${name}: ${made.join(", ")}`;
      console.log(line);
    }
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
