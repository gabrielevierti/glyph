/**
 * Glyph on stock firmware beside Glyph on the custom firmware: the same
 * touches, each panel at the glasses' true resolution, no captions.
 *
 *   node tools/versus.mjs [launcher|navigate|music] [out.mp4]
 *
 * Left, the 640 × 480 panel with the 576 × 288 that Even Hub apps get, on the
 * simulated stock link; right, the whole panel on the custom firmware, drawn
 * by the code the firmware runs, a frame every 11 ms. 60 frames a second.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import { createServer } from "vite";
import { launchBrowser } from "./browser.mjs";

const pair = process.argv[2] ?? "launcher";
const out = process.argv[3] ?? `media/versus-${pair}.mp4`;
fs.mkdirSync("media", { recursive: true });
const W = 1400, H = 560, PANEL = { w: 640, h: 480 }, LEFT = { x: 40, y: 40 }, RIGHT = { x: 720, y: 40 };
const STOCK = { x: LEFT.x + (PANEL.w - 576) / 2, y: LEFT.y + (PANEL.h - 288) / 2 };
// The lens's green: level 0 is black, 15 full.
const tint = Array.from({ length: 16 }, (_, v) => [Math.round(v * 3.6), v * 17, Math.round(v * 8.2)]);
const base = Buffer.alloc(W * H * 3);
const outline = (x0, y0, w, h, rgb) => {
  for (let x = x0 - 1; x <= x0 + w; x++) for (const y of [y0 - 1, y0 + h]) base.set(rgb, (y * W + x) * 3);
  for (let y = y0 - 1; y <= y0 + h; y++) for (const x of [x0 - 1, x0 + w]) base.set(rgb, (y * W + x) * 3);
};
outline(LEFT.x, LEFT.y, PANEL.w, PANEL.h, [16, 30, 24]);
outline(RIGHT.x, RIGHT.y, PANEL.w, PANEL.h, [16, 30, 24]);
outline(STOCK.x, STOCK.y, 576, 288, [26, 52, 40]);

const ffmpeg = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", "60", "-i", "-",
  "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] });
let frames = 0;
const put = (packed, offset, width, height, x0, y0, buffer) => {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x += 2) {
      const byte = packed[offset + ((y * width + x) >> 1)];
      buffer.set(tint[byte >> 4], ((y0 + y) * W + x0 + x) * 3);
      buffer.set(tint[byte & 15], ((y0 + y) * W + x0 + x + 1) * 3);
    }
  }
};

const server = await createServer({ server: { port: 5202 }, logLevel: "silent" });
await server.listen();
const browser = await launchBrowser();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(String(e)));
  await page.exposeFunction("__emit", async (b64) => {
    const packed = Buffer.from(b64, "base64");
    const frame = Buffer.from(base);
    put(packed, 0, 576, 288, STOCK.x, STOCK.y, frame);
    put(packed, 576 * 288 / 2, 640, 480, RIGHT.x, RIGHT.y, frame);
    frames++;
    if (!ffmpeg.stdin.write(frame)) await new Promise((r) => ffmpeg.stdin.once("drain", r));
  });
  await page.goto(`http://localhost:5202/tools/versus.html?pair=${pair}`);
  await page.waitForFunction("window.__done === true", null, { timeout: 900000, polling: 500 });
  ffmpeg.stdin.end();
  await new Promise((r) => ffmpeg.on("close", r));
  console.log(`${frames} frames → ${out}`);
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
