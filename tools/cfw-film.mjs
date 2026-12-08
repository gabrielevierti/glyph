/**
 * Film the custom-firmware launcher at the glasses' own frame rate.
 *
 *   node tools/cfw-film.mjs [panel|launcher|navigate|music] [out.mp4]
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createServer } from "vite";
import { launchBrowser } from "./browser.mjs";

const scene = process.argv[2] ?? "launcher";
const out = process.argv[3] ?? `media/cfw-${scene}.mp4`;
fs.mkdirSync("media", { recursive: true });
const server = await createServer({ server: { port: 5201 }, logLevel: "silent" });
await server.listen();
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(String(e)));
  await page.goto(`http://localhost:5201/tools/cfw-film.html?scene=${scene}`);
  await page.waitForFunction("window.__ready === true", null, { timeout: 60000 });
  const count = await page.evaluate("window.__count");
  const ffmpeg = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", "640x560", "-r", "90", "-i", "-",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] });
  for (let from = 0; from < count; from += 30) {
    const frames = await page.evaluate(([a, b]) => window.__frames(a, b), [from, 30]);
    for (const f of frames) {
      if (!ffmpeg.stdin.write(Buffer.from(f, "base64"))) await new Promise((r) => ffmpeg.stdin.once("drain", r));
    }
  }
  ffmpeg.stdin.end();
  await new Promise((r) => ffmpeg.on("close", r));
  console.log(JSON.stringify(await page.evaluate("window.__summary()")), "→", out);
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
