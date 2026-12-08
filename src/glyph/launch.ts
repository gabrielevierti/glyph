/**
 * `launch()`: one call that runs an app wherever the page happens to be.
 *
 * Inside the Even app it finds the bridge and goes live on the glasses. In a
 * plain browser it puts two pictures on the page instead — what the app draws,
 * frame by frame, and what the glasses would be showing, with every update
 * taking as long as the link takes — wires the keyboard and the mouse to the
 * four gestures, and says under them what each touch cost.
 *
 * That second picture is the one to design against. An animation that looks
 * right in the first and wrong in the second is wrong.
 */
import { GlyphApp, type GlyphAppOptions } from "./app.js";
import { loadFontSet, type GlyphFontSet } from "./font.js";
import { LINKS, type LinkProfile } from "./link.js";
import { nativeTextPainter } from "./native.js";
import type { GlyphInputEvent, GlyphRuntime, GlyphRuntimeOptions } from "./runtime.js";
import { SimulatedGlasses, type SimulatedGesture } from "./simulate.js";
import { screen as SCREEN } from "./theme.js";

export interface LaunchOptions extends GlyphAppOptions {
  /** The app's name, shown above the preview. */
  title?: string;
  /**
   * Bitmap font atlases to load before starting: the stand-in for the
   * glasses' own font (`fonts/g2-native.json`), so that text in the preview
   * sits exactly where the firmware puts it, and any atlas of your own.
   * Without them the preview uses whatever fonts the browser has.
   *
   *   import native from "@gabrielevierti/glyph/fonts/g2-native.json?url";
   *   launch({ screens, fonts: [native] });
   */
  fonts?: string[];
  /** Where the preview goes: an element, or a selector for one. Default: the page's body. */
  mount?: HTMLElement | string;
  /**
   * Which glasses to run on. `"auto"`, the default, uses the real ones when
   * the page is open in the Even app and simulated ones otherwise; add
   * `?glasses=real` or `?glasses=sim` to the page's address to say which.
   */
  glasses?: "auto" | "real" | "simulated";
  /** The link the simulated glasses stand in for. Default `LINKS.g2`; try `LINKS.slow`. */
  simulate?: LinkProfile;
  /** Options for the connection to real glasses. */
  runtime?: GlyphRuntimeOptions;
}

export interface Launched {
  app: GlyphApp;
  /** The transport, once connected. */
  runtime: GlyphRuntime | null;
  /** The stand-in glasses, when the real ones are not there. */
  glasses: SimulatedGlasses | null;
  /** Is this running on real glasses? */
  real: boolean;
  /** Send a gesture the way the wearer would. */
  input(gesture: SimulatedGesture): void;
  /** Stop, disconnect and take the preview off the page. */
  dispose(): void;
}

const CSS = `
.glyph-launch{font:13px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:#9fb8ad;background:#070a09;
  min-height:100vh;margin:0;padding:20px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:14px}
.glyph-launch *{box-sizing:border-box}
.glyph-launch header,.glyph-launch figure,.glyph-launch footer,.glyph-launch .glyph-keys{width:var(--glyph-width,100%);max-width:100%}
.glyph-launch header{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.glyph-launch header b{color:#d7efe4;font-size:15px;letter-spacing:.02em}
.glyph-launch figure{margin:0}
.glyph-launch figcaption{display:flex;justify-content:space-between;gap:12px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px}
.glyph-launch figcaption i{font-style:normal;color:#5f786d;text-transform:none;letter-spacing:0}
.glyph-launch canvas{display:block;width:100%;aspect-ratio:2;background:#000;border:1px solid #18221e;border-radius:6px;image-rendering:pixelated;cursor:pointer}
.glyph-launch footer{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px 16px;font-variant-numeric:tabular-nums}
.glyph-launch .glyph-touch{color:#8fe3b8}
.glyph-launch .glyph-touch.slow{color:#e3c98f}
.glyph-launch .glyph-keys{color:#5f786d;font-size:12px;margin:0}
.glyph-launch .glyph-problem{color:#e3a08f}
`;

const kb = (bytes: number): string => (bytes >= 1000 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`);

// The display is green. Sixteen levels of it, from off to full.
const OFF = [5, 8, 7], FULL = [143, 224, 180];
const GREEN = Uint8ClampedArray.from({ length: 16 * 3 }, (_, i) => {
  const level = Math.floor(i / 3) / 15, channel = i % 3;
  return OFF[channel] + (FULL[channel] - OFF[channel]) * level;
});
function show(levels: Uint8Array, into: ImageData): void {
  const data = into.data;
  for (let i = 0, j = 0; i < levels.length; i++, j += 4) {
    const at = (levels[i] & 15) * 3;
    data[j] = GREEN[at]; data[j + 1] = GREEN[at + 1]; data[j + 2] = GREEN[at + 2]; data[j + 3] = 255;
  }
}

function whichGlasses(wanted: "auto" | "real" | "simulated"): "real" | "simulated" {
  if (wanted !== "auto") return wanted;
  if (typeof window === "undefined") return "simulated";
  const asked = typeof location !== "undefined" ? new URLSearchParams(location.search).get("glasses") : null;
  if (asked === "real") return "real";
  if (asked === "sim" || asked === "simulated") return "simulated";
  // The Even app shows the page in a Flutter web view, which leaves its mark.
  return "flutter_inappwebview" in window ? "real" : "simulated";
}

/**
 * Start an app. On the glasses if the page is in the Even app; otherwise in a
 * preview that shows the app beside simulated glasses.
 *
 *   import { launch, textSlot, type Screen } from "@gabrielevierti/glyph";
 *
 *   const hello: Screen = {
 *     name: "Hello",
 *     text: [textSlot("line", 24, 130, 528)],
 *     render({ say }) { say("line", "Hello, glasses"); }
 *   };
 *   launch({ screens: [hello] });
 *
 * In the preview: Enter or a click is a tap, Backspace or a right-click a
 * double tap, the arrow keys or the wheel a scroll.
 */
export async function launch(options: LaunchOptions): Promise<Launched> {
  const { title, fonts, mount, glasses: wanted = "auto", simulate: link = LINKS.g2, runtime: runtimeOptions, ...appOptions } = options;

  let font: GlyphFontSet | null = appOptions.font ?? null;
  if (!font && fonts && fonts.length > 0) {
    try { font = await loadFontSet(fonts[0], ...fonts.slice(1)); } catch (error) { console.warn("Glyph: could not load the font atlases; using the browser's fonts", error); }
  }

  if (whichGlasses(wanted) === "real") {
    const app = new GlyphApp({ ...appOptions, font });
    app.start();
    try {
      const runtime = await app.connect({ timeoutMs: 8000, ...runtimeOptions });
      return {
        app, runtime, glasses: null, real: true,
        input: (gesture) => app.handleInput({ type: gesture } as GlyphInputEvent),
        dispose: () => { void runtime.stop(); app.dispose(); }
      };
    } catch (error) {
      // No glasses answered. Show the preview instead: something is better than a blank page.
      console.warn("Glyph: no glasses answered; showing the preview instead", error);
      app.dispose();
    }
  }
  if (typeof document === "undefined") throw new Error("Glyph: launch() needs either glasses or a page to show the preview on.");

  // ── the preview ────────────────────────────────────────────────────────────
  const host = (typeof mount === "string" ? document.querySelector<HTMLElement>(mount) : mount) ?? document.body;
  const root = document.createElement("div");
  root.className = "glyph-launch";
  const style = document.createElement("style");
  style.textContent = CSS;
  const describe = link.name === "none"
    ? "simulated · a link that costs nothing"
    : `simulated · ${link.imageMs} ms an image + ${(link.bytesPerSecond / 1000).toFixed(1)} KB/s · ${link.textMs} ms a text`;
  root.innerHTML = `
    <header><b></b><span>Glyph preview</span></header>
    <figure><figcaption>What the app draws <i>every frame, the moment it is painted</i></figcaption><canvas width="${SCREEN.width}" height="${SCREEN.height}"></canvas></figure>
    <figure><figcaption>On the glasses <i>${describe}</i></figcaption><canvas width="${SCREEN.width}" height="${SCREEN.height}"></canvas></figure>
    <footer><span class="glyph-touch">touch something</span><span class="glyph-totals"></span></footer>
    <p class="glyph-keys">Enter or click: tap · Backspace or right-click: double tap · ↑ ↓ or the wheel: scroll</p>`;
  root.prepend(style);
  root.querySelector("b")!.textContent = title ?? (typeof document.title === "string" && document.title !== "" ? document.title : "Glyph");
  host.appendChild(root);

  const [drawnCanvas, glassesCanvas] = Array.from(root.querySelectorAll("canvas"));
  // The display at a whole multiple of its size wherever there is room, so a
  // pixel on the glasses is a square of pixels here and nothing is smeared.
  const fit = (): void => {
    const room = root.clientWidth - 40;
    const scale = room >= SCREEN.width * 2 ? 2 : room >= SCREEN.width ? 1 : Math.max(0.3, room / SCREEN.width);
    root.style.setProperty("--glyph-width", `${Math.round(SCREEN.width * scale)}px`);
    for (const canvas of [drawnCanvas, glassesCanvas]) canvas.style.imageRendering = scale >= 1 ? "pixelated" : "auto";
  };
  fit();
  const resizing = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
  resizing?.observe(root);
  const drawn = drawnCanvas.getContext("2d")!;
  const shown = glassesCanvas.getContext("2d")!;
  const drawnData = drawn.createImageData(SCREEN.width, SCREEN.height);
  const shownData = shown.createImageData(SCREEN.width, SCREEN.height);
  const touchLabel = root.querySelector<HTMLSpanElement>(".glyph-touch")!;
  const totalsLabel = root.querySelector<HTMLSpanElement>(".glyph-totals")!;

  const app = new GlyphApp({
    ...appOptions,
    font,
    onPaint: (levels, self) => {
      show(levels, drawnData);
      drawn.putImageData(drawnData, 0, 0);
      appOptions.onPaint?.(levels, self);
    }
  });
  app.start();

  const glasses = new SimulatedGlasses({ link, paintText: nativeTextPainter(font, appOptions.supersample ?? 2) });
  const drawGlasses = (): void => {
    show(glasses.levels, shownData);
    shown.putImageData(shownData, 0, 0);
  };
  // What the glasses move themselves — a list's focus, a scrolling text — the
  // app is never told about. The simulated ones can say, so the left-hand
  // picture keeps up with the right.
  glasses.onChange = () => { app.mirrorNative(glasses.native); drawGlasses(); };
  drawGlasses();

  let runtime: GlyphRuntime | null = null;
  try {
    // Packed Gray4 rather than PNG: it is what the host turns a PNG into, and
    // it spares the page encoding and decoding one for every update.
    runtime = await app.connect({ bridge: glasses.bridge, link, imageFormat: "gray4", ...runtimeOptions });
  } catch (error) {
    console.warn("Glyph: the simulated glasses refused the page", error);
    touchLabel.textContent = "the simulated glasses refused this page — see the console";
    touchLabel.classList.add("glyph-problem");
  }

  // ── gestures ───────────────────────────────────────────────────────────────
  let touch: { at: number; from: number; first: number | null; done: number | null } | null = null;
  const input = (gesture: SimulatedGesture): void => {
    if (runtime) {
      touch = { at: performance.now(), from: glasses.log.length, first: null, done: null };
      glasses.input(gesture);
    } else {
      app.handleInput({ type: gesture } as GlyphInputEvent);
    }
  };
  const onKey = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return;
    const gesture: SimulatedGesture | null =
      event.key === "Enter" || event.key === " " ? "tap"
        : event.key === "Backspace" || event.key === "Escape" ? "double-tap"
          : event.key === "ArrowDown" ? "scroll-down"
            : event.key === "ArrowUp" ? "scroll-up" : null;
    if (!gesture) return;
    event.preventDefault();
    input(gesture);
  };
  let wheeled = 0;
  const onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    // One scroll for each flick of the wheel, not one for each of the events it is made of.
    if (performance.now() - wheeled < 160 || event.deltaY === 0) return;
    wheeled = performance.now();
    input(event.deltaY > 0 ? "scroll-down" : "scroll-up");
  };
  const onClick = (): void => input("tap");
  const onMenu = (event: Event): void => { event.preventDefault(); input("double-tap"); };
  window.addEventListener("keydown", onKey);
  for (const canvas of [drawnCanvas, glassesCanvas]) {
    canvas.addEventListener("click", onClick);
    canvas.addEventListener("contextmenu", onMenu);
    canvas.addEventListener("wheel", onWheel, { passive: false });
  }

  // ── what it cost ───────────────────────────────────────────────────────────
  let metering = 0;
  const meter = (): void => {
    metering = requestAnimationFrame(meter);
    if (!runtime) return;
    if (touch) {
      const at = touch.at;
      const since = glasses.log.slice(touch.from).filter((update) => update.landedAt >= at);
      if (touch.first === null && since.length > 0) touch.first = since[0].landedAt - at;
      const settled = app.isLinkSettled && !runtime.busy && performance.now() - at > link.inputMs + 50;
      if (touch.done === null && settled) touch.done = since.length > 0 ? since[since.length - 1].landedAt - at : 0;
      const images = since.filter((update) => update.kind === "image").length;
      const texts = since.filter((update) => update.kind === "text").length;
      const pages = since.filter((update) => update.kind === "page").length;
      touchLabel.textContent = since.length > 0 && since.every((update) => update.kind === "native")
        ? "touch → moved by the glasses themselves: 0 ms, nothing sent"
        : touch.first === null
        ? (touch.done === null ? "touch → …" : "touch → nothing to send")
        : `touch → glasses ${Math.round(touch.first)} ms` +
          (touch.done !== null ? ` · complete ${Math.round(touch.done)} ms` : " · …") +
          ` · ${images} image${images === 1 ? "" : "s"}, ${texts} text${texts === 1 ? "" : "s"}${pages ? `, ${pages} page` : ""}`;
      touchLabel.classList.toggle("slow", (touch.first ?? 0) > 400 || (touch.done ?? 0) > 1200);
    }
    const stats = runtime.stats;
    const parts = [`${stats.sent} images`, `${stats.texts} texts`, kb(stats.wireBytes)];
    const problem = glasses.violations[0] ?? [...app.textProblems.values()][0];
    totalsLabel.textContent = problem ? `${parts.join(" · ")} · ${problem}` : parts.join(" · ");
    totalsLabel.classList.toggle("glyph-problem", problem !== undefined);
  };
  metering = requestAnimationFrame(meter);

  return {
    app, runtime, glasses, real: false, input,
    dispose: () => {
      cancelAnimationFrame(metering);
      resizing?.disconnect();
      window.removeEventListener("keydown", onKey);
      void runtime?.stop();
      app.dispose();
      root.remove();
    }
  };
}
