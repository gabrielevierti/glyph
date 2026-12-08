// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The custom-firmware scenes, in the browser and — with the button — on the
 * glasses.
 *
 *   npm run dev, then open /examples/cfw/index.html
 *
 * Without glasses the canvas shows what the lens would, drawn by the same
 * code the firmware runs. "Connect glasses" asks for the left arm and then
 * the right, checks for the custom firmware, and from then on every message
 * goes to the glasses too, and their touches drive the scene.
 */
import { loadFontSet } from "../../src/glyph/index.js";
import { CfwSession, G2CfwLink, webBluetoothArms } from "../../src/cfw/index.js";
import { CfwLauncher } from "./launcher.js";
import { CfwMusic } from "./music.js";
import { CfwNavigate } from "./navigate.js";
import { CfwPanel } from "./panel.js";
import type { CfwScene } from "./kit.js";

const SCENES = { launcher: CfwLauncher, navigate: CfwNavigate, music: CfwMusic, panel: CfwPanel } as const;
type Name = keyof typeof SCENES;

const font = await loadFontSet("/fonts/inter.json");
const canvas = document.querySelector<HTMLCanvasElement>("#lens")!;
const status = document.querySelector<HTMLElement>("#status")!;
const ctx = canvas.getContext("2d")!;
const image = ctx.createImageData(640, 480);

let link: G2CfwLink | null = null;
let session: CfwSession;
let scene: CfwScene & { tick?(now: number): void };

function open(name: Name): void {
  session = new CfwSession(link);
  scene = new SCENES[name](session, font);
  scene.start(performance.now());
}

function draw(): void {
  scene.tick?.(performance.now());
  const { levels } = session.frame();
  for (let i = 0; i < levels.length; i++) {
    const v = levels[i];
    image.data[i * 4] = v * 4; image.data[i * 4 + 1] = v * 17; image.data[i * 4 + 2] = v * 9; image.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  requestAnimationFrame(draw);
}

const input = (gesture: "up" | "down" | "tap"): void => scene.input(gesture, performance.now());
addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") input("down");
  else if (e.key === "ArrowUp") input("up");
  else if (e.key === "Enter" || e.key === " ") input("tap");
});

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-scene]")) {
  button.addEventListener("click", () => open(button.dataset.scene as Name));
}

document.querySelector("#connect")!.addEventListener("click", async () => {
  try {
    status.textContent = "Choose the left arm, then the right…";
    const arms = await webBluetoothArms();
    const next = new G2CfwLink(arms, { log: (line) => { status.textContent = line; } });
    status.textContent = "Starting a session…";
    await next.start();
    next.onGesture((g) => input(g === "scroll-down" ? "down" : g === "scroll-up" ? "up" : "tap"));
    link = next;
    status.textContent = `Connected: ${next.revision}`;
    open((new URLSearchParams(location.search).get("scene") as Name) ?? "launcher");
  } catch (error) {
    status.textContent = String((error as Error).message ?? error);
  }
});

open((new URLSearchParams(location.search).get("scene") as Name | null) ?? "launcher");
requestAnimationFrame(draw);
