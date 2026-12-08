import "./style.css";
import {
  GlyphApp, LINKS, SimulatedGlasses, TILE_LAYOUTS, grayToRgba, loadFontSet, nativeTextPainter,
  screen as SCREEN,
  type GlyphFontSet, type LinkName, type SimulatedGesture, type SurfaceStyle, type TileLayout
} from "./glyph/index.js";
import type { GlyphInputEvent, GlyphRuntime } from "./glyph/runtime.js";
import { benchScreen } from "./apps/bench.js";
import { screens } from "./apps/index.js";
import { demos, type Demo } from "./demos/index.js";
import type { Screen } from "./glyph/index.js";

/**
 * Development harness.
 *
 * Two pictures of the same app. On the left, what it draws: every frame, the
 * moment it is painted — the same framebuffer the G2 gets, at the same 16
 * levels, scaled up with nearest-neighbour so you are looking at real pixels.
 * On the right, what the glasses would be showing: the same app, sending
 * through the real transport to `SimulatedGlasses` over a link that takes as
 * long as the real one was measured to. Touch something and watch how long the
 * right-hand picture takes to follow, and what it cost.
 *
 * That second picture is the point of the page. A design that is lovely on the
 * left and a second late on the right is not finished, and this is where you
 * find out — while the decision that causes it is still being made.
 *
 * Opened inside the Even app, or the Even Hub simulator, there is a real
 * bridge: the app is connected to that instead, and the right-hand picture
 * steps aside for the real thing.
 */

const FONTS = ["/fonts/inter.json", "/fonts/g2-native.json"] as const;

const query = new URLSearchParams(location.search);
const referenceScreens = query.has("bench") ? [...screens, benchScreen] : screens;
// Inside the Even app, and inside its simulator, the page is in a Flutter web view.
const real = query.get("glasses") === "real" || (query.get("glasses") !== "sim" && "flutter_inappwebview" in window);

/**
 * What the preview is showing: the reference screens, or one of the demo apps.
 * A demo's screens are made fresh each time it is chosen or replayed, so it
 * always starts from its first frame.
 */
let demo: Demo | null = demos.find((d) => d.id === query.get("demo")) ?? null;
let activeScreens: Screen[] = demo ? demo.create() : referenceScreens;

const option = (value: string, label: string, selected = false, title = ""): string =>
  `<option value="${value}"${selected ? " selected" : ""}${title ? ` title="${title}"` : ""}>${label}</option>`;

const root = document.querySelector<HTMLDivElement>("#app")!;
root.innerHTML = `
  <div class="shell${real ? " real" : ""}">
    <div class="panes">
      <figure class="pane">
        <figcaption><b>What the app draws</b><span>every frame, as it is painted</span></figcaption>
        <div class="stage"><canvas id="screen" width="${SCREEN.width}" height="${SCREEN.height}"></canvas><canvas id="overlay" class="overlay"></canvas></div>
      </figure>
      <figure class="pane" id="glasses-pane">
        <figcaption><b>On the glasses</b><span id="link-note">simulated</span></figcaption>
        <div class="stage"><canvas id="glasses" width="${SCREEN.width}" height="${SCREEN.height}"></canvas><canvas id="containers" class="overlay"></canvas></div>
      </figure>
    </div>
    <div class="bar">
      <div class="group">
        <button data-action="prev" aria-label="Previous screen">‹</button>
        <span id="screen-name">—</span>
        <button data-action="next" aria-label="Next screen">›</button>
      </div>
      <div class="group">
        <label>App
          <select id="demo">
            ${option("", "reference", !demo)}
            ${demos.map((d) => option(d.id, d.title.toLowerCase(), d.id === demo?.id, d.blurb)).join("")}
          </select>
        </label>
        <label class="check" title="Play the demo's storyboard, on a loop"><input type="checkbox" id="autoplay"> Autoplay</label>
      </div>
      <div class="group">
        <label title="The link the right-hand picture is sent over">Link
          <select id="link">
            ${(Object.keys(LINKS) as LinkName[]).map((name) => option(name, name, name === "g2", LINKS[name].note)).join("")}
          </select>
        </label>
        <label title="How the reference screens are cut into image containers. A demo screen brings its own layout.">Tiles
          <select id="layout">
            ${Object.entries(TILE_LAYOUTS).filter(([name]) => name !== "none").map(([name, layout]) => option(name, name, name === "quadrants", layout.note ?? "")).join("")}
            ${option("auto", "auto", false, "Fit containers round what each screen draws")}
          </select>
        </label>
        <label>Zoom
          <select id="zoom">${option("1", "1×", true)}${option("1.5", "1.5×")}${option("2", "2×")}</select>
        </label>
        <label>Surface
          <select id="surface">${option("outline", "outline", true)}${option("filled", "filled")}</select>
        </label>
        <label>Bright
          <input type="range" id="brightness" min="20" max="100" value="100" step="5">
        </label>
        <label class="check" title="Outline the image containers and text slots the page is built from"><input type="checkbox" id="boxesToggle" checked> Containers</label>
        <label class="check"><input type="checkbox" id="gridToggle"> Grid</label>
        <label class="check"><input type="checkbox" id="lintToggle"> Lint</label>
        <label class="check" title="Off lands every tween, spring and transition at once"><input type="checkbox" id="motionToggle" checked> Motion</label>
      </div>
    </div>
    <div class="bar meter">
      <span id="conn" class="dot">no glasses</span>
      <span id="touch">touch something</span>
      <span id="flow">—</span>
      <span id="stats">—</span>
    </div>
    <div class="bar notes"><span id="note">—</span></div>
  </div>
`;

const $ = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const screenCanvas = $<HTMLCanvasElement>("#screen");
const overlay = $<HTMLCanvasElement>("#overlay");
const glassesCanvas = $<HTMLCanvasElement>("#glasses");
const containersCanvas = $<HTMLCanvasElement>("#containers");
const nameLabel = $<HTMLSpanElement>("#screen-name");
const layoutSelect = $<HTMLSelectElement>("#layout");
const linkSelect = $<HTMLSelectElement>("#link");
const zoomSelect = $<HTMLSelectElement>("#zoom");
const gridToggle = $<HTMLInputElement>("#gridToggle");
const boxesToggle = $<HTMLInputElement>("#boxesToggle");
const lintToggle = $<HTMLInputElement>("#lintToggle");
const motionToggle = $<HTMLInputElement>("#motionToggle");
const demoSelect = $<HTMLSelectElement>("#demo");
const autoplayToggle = $<HTMLInputElement>("#autoplay");
const surfaceSelect = $<HTMLSelectElement>("#surface");
const brightnessInput = $<HTMLInputElement>("#brightness");
const connLabel = $<HTMLSpanElement>("#conn");
const touchLabel = $<HTMLSpanElement>("#touch");
const flowLabel = $<HTMLSpanElement>("#flow");
const statsLabel = $<HTMLSpanElement>("#stats");
const noteLabel = $<HTMLSpanElement>("#note");
const linkNote = $<HTMLSpanElement>("#link-note");

const ctx = screenCanvas.getContext("2d")!;
const imageData = ctx.createImageData(SCREEN.width, SCREEN.height);
const glassesCtx = glassesCanvas.getContext("2d")!;
const glassesData = glassesCtx.createImageData(SCREEN.width, SCREEN.height);

let fontSet: GlyphFontSet | null = null;
let slowFrames = 0;
let runtime: GlyphRuntime | null = null;
let glasses: SimulatedGlasses | null = null;
/** Bumped each time the app is rebuilt, so a connection that finishes late knows it is stale. */
let generation = 0;
/** The last touch: when, and how far through the link's log it came. */
let touch: { at: number; from: number; first: number | null; done: number | null } | null = null;

const kb = (bytes: number): string => (bytes >= 1000 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`);
const link = (): (typeof LINKS)[LinkName] => LINKS[linkSelect.value as LinkName] ?? LINKS.g2;

function tiling(): TileLayout | "auto" {
  if (layoutSelect.value === "auto") return "auto";
  return TILE_LAYOUTS[layoutSelect.value as keyof typeof TILE_LAYOUTS] ?? TILE_LAYOUTS.quadrants;
}

let app = createApp();

function createApp(): GlyphApp {
  const instance = new GlyphApp({
    screens: activeScreens,
    tileLayout: tiling(),
    supersample: 2,
    // The reference screens tick at the default rate. The demos are about
    // motion, so they get a few more frames to show it with.
    fps: demo ? 30 : 20,
    // The benchmark is there to load the link: no ration on motion that never ends.
    link: query.has("bench") ? { ambientFps: 60, ambientTextFps: 60 } : undefined,
    motion: motionToggle.checked ? "full" : "off",
    font: fontSet,
    brightness: Number(brightnessInput.value) / 100,
    surface: surfaceSelect.value as SurfaceStyle,
    onSlowFrame: () => { slowFrames++; },
    onPaint: (levels, a) => {
      imageData.data.set(grayToRgba(levels));
      ctx.putImageData(imageData, 0, 0);
      nameLabel.textContent = a.screen.name;
      if (lintToggle.checked) {
        const warnings = a.frame.raster.contrastWarnings;
        noteLabel.textContent = warnings.length === 0
          ? "contrast: clean"
          : `contrast: ${warnings.length} low-delta glyph${warnings.length === 1 ? "" : "s"} — ` +
            warnings.slice(0, 3).map((w) => `"${w.text}" ${w.gray} on ${w.background}`).join(", ");
        a.frame.raster.clearContrastWarnings();
      }
    }
  });
  instance.start();
  return instance;
}

function rebuild(keepScreen = true): void {
  const index = keepScreen ? app.screenIndex : 0;
  generation++;
  void runtime?.stop();
  runtime = null;
  app.dispose();
  slowFrames = 0;
  touch = null;
  app = createApp();
  if (lintToggle.checked) app.frame.raster.enableContrastLint();
  if (index !== 0) app.goto(index);
  void connect();
}

// ── The glasses ────────────────────────────────────────────────────────────

/**
 * Attach the app to glasses: the real ones if this page has a bridge to them,
 * otherwise simulated ones on the chosen link.
 */
async function connect(): Promise<void> {
  const mine = generation;
  try {
    if (real) {
      const connected = await app.connect({ debug: true, timeoutMs: 8000 });
      if (mine !== generation) { void connected.stop(); return; }
      runtime = connected;
      connLabel.textContent = "on the glasses";
      connLabel.classList.add("on");
      return;
    }
    glasses = new SimulatedGlasses({ link: link(), paintText: nativeTextPainter(fontSet) });
    const simulated = glasses;
    glasses.onChange = () => { app.mirrorNative(simulated.native); drawGlasses(); };
    drawGlasses();
    // Packed Gray4 rather than PNG: it is what the host turns a PNG into, and
    // it spares this page encoding and decoding one for every update.
    const connected = await app.connect({ bridge: glasses.bridge, link: link(), imageFormat: "gray4" });
    if (mine !== generation) { void connected.stop(); return; }
    runtime = connected;
    connLabel.textContent = `simulated · ${link().name}`;
    connLabel.classList.toggle("on", true);
    linkNote.textContent = link().name === "none"
      ? "simulated · a link that costs nothing"
      : `simulated · ${link().imageMs} ms an image + ${(link().bytesPerSecond / 1000).toFixed(1)} KB/s · ${link().textMs} ms a text`;
  } catch (error) {
    if (mine !== generation) return;
    connLabel.textContent = real ? "no glasses answered" : "not connected";
    connLabel.classList.remove("on");
    console.warn("Glyph preview: could not connect", error);
  }
}

function drawGlasses(): void {
  if (!glasses) return;
  glassesData.data.set(grayToRgba(glasses.levels));
  glassesCtx.putImageData(glassesData, 0, 0);
  drawOverlays();
}

/** Send a gesture the way the wearer would: through the glasses, if there are simulated ones. */
function gesture(type: SimulatedGesture): void {
  if (glasses && runtime) {
    touch = { at: performance.now(), from: glasses.log.length, first: null, done: null };
    glasses.input(type);
  } else {
    app.handleInput({ type } as GlyphInputEvent);
  }
}

/** The link's running commentary: what the last touch cost, what is crossing now, the totals. */
function meter(): void {
  requestAnimationFrame(meter);
  if (!glasses || !runtime) {
    if (runtime) {
      const t = runtime.stats;
      statsLabel.textContent = `${t.sent} images · ${t.texts} texts · ${kb(t.wireBytes)} · ${t.p50.toFixed(0)}/${t.p95.toFixed(0)} ms p50/p95`;
    }
    return;
  }
  if (touch) {
    const since = glasses.log.slice(touch.from).filter((update) => update.landedAt >= touch!.at);
    if (touch.first === null && since.length > 0) touch.first = since[0].landedAt - touch.at;
    const settled = app.isLinkSettled && !runtime.busy && performance.now() - touch.at > link().inputMs + 50;
    if (touch.done === null && settled) touch.done = since.length > 0 ? since[since.length - 1].landedAt - touch.at : 0;
    const images = since.filter((update) => update.kind === "image").length;
    const texts = since.filter((update) => update.kind === "text").length;
    const pages = since.filter((update) => update.kind === "page").length;
    touchLabel.textContent = touch.first === null
      ? (touch.done === null ? "touch → …" : "touch → nothing to send")
      : `touch → glasses ${Math.round(touch.first)} ms` +
        (touch.done !== null ? ` · complete ${Math.round(touch.done)} ms` : " · …") +
        ` · ${images} image${images === 1 ? "" : "s"}, ${texts} text${texts === 1 ? "" : "s"}${pages ? `, ${pages} page` : ""}`;
    touchLabel.classList.toggle("slow", (touch.first ?? 0) > 400 || (touch.done ?? 0) > 1200);
  }
  const crossing = glasses.crossing;
  flowLabel.textContent = crossing
    ? `${crossing.kind === "image" ? "image" : crossing.kind === "text" ? "text" : "new page"} ${crossing.name} · ${kb(crossing.wireBytes)}`
    : "link idle";
  flowLabel.classList.toggle("busy", crossing !== null);
  const t = runtime.stats;
  const parts = [`${t.sent} images`, `${t.texts} texts`, kb(t.wireBytes), `${app.fps.toFixed(0)} fps drawn`];
  if (glasses.violations.length > 0) parts.push(`${glasses.violations.length} rule${glasses.violations.length === 1 ? "" : "s"} broken — see the console`);
  if (app.textProblems.size > 0) parts.push(`text: ${[...app.textProblems.values()][0]}`);
  if (slowFrames) parts.push(`${slowFrames} slow`);
  statsLabel.textContent = parts.join(" · ");
}
requestAnimationFrame(meter);

// ── Zoom, pixel grid, containers ───────────────────────────────────────────

function applyZoom(): void {
  const zoom = Number(zoomSelect.value);
  for (const stage of document.querySelectorAll<HTMLDivElement>(".stage")) {
    stage.style.width = `${SCREEN.width * zoom}px`;
    stage.style.height = `${SCREEN.height * zoom}px`;
  }
  for (const canvas of [overlay, containersCanvas]) {
    canvas.width = SCREEN.width * zoom;
    canvas.height = SCREEN.height * zoom;
  }
  drawOverlays();
}

function drawOverlays(): void {
  const zoom = Number(zoomSelect.value);
  const octx = overlay.getContext("2d")!;
  octx.clearRect(0, 0, overlay.width, overlay.height);
  if (gridToggle.checked) {
    octx.strokeStyle = "rgba(120,220,170,0.16)";
    octx.lineWidth = 1;
    for (let x = 0; x <= SCREEN.width; x += 8) {
      octx.beginPath(); octx.moveTo(x * zoom + 0.5, 0); octx.lineTo(x * zoom + 0.5, overlay.height); octx.stroke();
    }
    for (let y = 0; y <= SCREEN.height; y += 8) {
      octx.beginPath(); octx.moveTo(0, y * zoom + 0.5); octx.lineTo(overlay.width, y * zoom + 0.5); octx.stroke();
    }
  }
  // What the page is built from: image containers in amber, text slots in blue.
  const cctx = containersCanvas.getContext("2d")!;
  cctx.clearRect(0, 0, containersCanvas.width, containersCanvas.height);
  if (!boxesToggle.checked) return;
  const layout = app.frame.tileLayout;
  cctx.setLineDash([3, 3]);
  cctx.strokeStyle = "rgba(255,180,120,0.5)";
  for (const tile of layout.tiles) cctx.strokeRect(tile.x * zoom + 0.5, tile.y * zoom + 0.5, tile.width * zoom - 1, tile.height * zoom - 1);
  cctx.strokeStyle = "rgba(120,170,255,0.45)";
  for (const slot of [...(layout.texts ?? []), ...(layout.list ? [layout.list] : [])]) cctx.strokeRect(slot.x * zoom + 0.5, slot.y * zoom + 0.5, slot.width * zoom - 1, slot.height * zoom - 1);
}

// ── Controls ───────────────────────────────────────────────────────────────

surfaceSelect.addEventListener("change", () => { app.surface = surfaceSelect.value as SurfaceStyle; });
brightnessInput.addEventListener("input", () => { app.brightness = Number(brightnessInput.value) / 100; });

lintToggle.addEventListener("change", () => {
  if (lintToggle.checked) {
    app.frame.raster.enableContrastLint();
    noteLabel.textContent = "contrast: measuring…";
  } else {
    describeDemo();
  }
  app.invalidate();
});

zoomSelect.addEventListener("change", applyZoom);
gridToggle.addEventListener("change", drawOverlays);
boxesToggle.addEventListener("change", drawOverlays);
linkSelect.addEventListener("change", () => rebuild());
layoutSelect.addEventListener("change", () => rebuild());

document.querySelector(".bar")!.addEventListener("click", (event) => {
  const action = (event.target as HTMLElement).dataset.action;
  if (action === "next") app.next();
  if (action === "prev") app.previous();
});

motionToggle.addEventListener("change", () => {
  app.motion = motionToggle.checked ? "full" : "off";
  app.invalidate();
});

// ── Gestures ───────────────────────────────────────────────────────────────
//
// The glasses have four. Here: click or Enter is a tap, right-click or
// Backspace a double tap, the wheel or the up and down arrows a scroll. The
// left and right arrows step through screens directly, which no gesture does —
// they are for looking around, not for testing an interaction.

for (const canvas of [screenCanvas, glassesCanvas]) {
  canvas.addEventListener("click", () => gesture("tap"));
  canvas.addEventListener("contextmenu", (event) => { event.preventDefault(); gesture("double-tap"); });
  let lastWheel = 0;
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    // One gesture per flick, not one per pixel of it.
    if (Math.abs(event.deltaY) < 4 || performance.now() - lastWheel < 180) return;
    lastWheel = performance.now();
    gesture(event.deltaY > 0 ? "scroll-down" : "scroll-up");
  }, { passive: false });
}

window.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return;
  if (event.key === "ArrowRight" || event.key === " ") { event.preventDefault(); app.next(); }
  if (event.key === "ArrowLeft") { event.preventDefault(); app.previous(); }
  if (event.key === "ArrowDown") { event.preventDefault(); gesture("scroll-down"); }
  if (event.key === "ArrowUp") { event.preventDefault(); gesture("scroll-up"); }
  if (event.key === "Enter") { event.preventDefault(); gesture("tap"); }
  if (event.key === "Backspace" || event.key === "Escape") { event.preventDefault(); gesture("double-tap"); }
  if (/^[1-9]$/.test(event.key)) app.goto(Number(event.key) - 1);
});

// ── Demo apps ──────────────────────────────────────────────────────────────

let playing: ReturnType<typeof setTimeout>[] = [];

function stopAutoplay(): void {
  for (const timer of playing) clearTimeout(timer);
  playing = [];
}

/**
 * Run the demo's storyboard: its gestures at their times, from a fresh start,
 * and round again when it ends. The same beats the films are made from.
 */
function startAutoplay(): void {
  stopAutoplay();
  if (!demo || !autoplayToggle.checked) return;
  const current = demo;
  activeScreens = current.create();
  rebuild(false);
  for (const beat of current.script) {
    playing.push(setTimeout(() => {
      if ("input" in beat) gesture(beat.input as SimulatedGesture);
      else noteLabel.textContent = beat.caption;
    }, beat.at));
  }
  playing.push(setTimeout(startAutoplay, current.length + 600));
}

function describeDemo(): void {
  noteLabel.textContent = demo
    ? `${demo.blurb}  ·  click or Enter: tap  ·  right-click or Backspace: double tap  ·  wheel or ↑ ↓: scroll`
    : "reference screens  ·  ← →: step through  ·  ↑ ↓: scroll";
  autoplayToggle.disabled = !demo;
  // A demo screen says how it is cut up; the reference screens take the choice here.
  layoutSelect.disabled = demo !== null;
}

demoSelect.addEventListener("change", () => {
  stopAutoplay();
  demo = demos.find((d) => d.id === demoSelect.value) ?? null;
  activeScreens = demo ? demo.create() : referenceScreens;
  const url = new URL(location.href);
  if (demo) url.searchParams.set("demo", demo.id); else url.searchParams.delete("demo");
  history.replaceState(null, "", url);
  rebuild(false);
  describeDemo();
  startAutoplay();
});

autoplayToggle.addEventListener("change", () => {
  if (autoplayToggle.checked) startAutoplay();
  else { stopAutoplay(); describeDemo(); }
});

if (query.has("autoplay")) autoplayToggle.checked = true;
if (query.get("link") && query.get("link")! in LINKS) linkSelect.value = query.get("link")!;

// ── Fonts ──────────────────────────────────────────────────────────────────

/**
 * Bitmap atlases make text host-independent: Inter for what the app draws, and
 * a stand-in for the glasses' own font for what it says. They are optional:
 * without them the preview falls back to canvas text, which looks the same on
 * this machine and subtly different on the next.
 */
async function loadFont(): Promise<void> {
  try {
    fontSet = await loadFontSet(FONTS[0], FONTS[1]);
    noteLabel.textContent = `bitmap font: ${fontSet.keys().length} faces`;
  } catch {
    noteLabel.textContent = "bitmap font: not built — run `npm run font` for host-independent text";
  }
  // The glasses' text painter is made with the fonts, so start again with them.
  rebuild(false);
  describeDemo();
  startAutoplay();
}

applyZoom();
describeDemo();
void loadFont();
