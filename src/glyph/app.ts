import { GlyphFrame, TileDiff, TILE_QUADRANTS } from "./frame.js";
import type { FontMode, GlyphRaster } from "./raster.js";
import type { GlyphFontSet } from "./font.js";
import { Tween, ease, trackMotion, type Easing } from "./animate.js";
import { clamp } from "./geometry.js";
import { transitionFrame, type TransitionInput, type TransitionKind, type TransitionSpec } from "./motion.js";
import { safe as SAFE, screen as SCREEN } from "./theme.js";
import type { GlyphInputEvent, GlyphRuntime, TransportStats } from "./runtime.js";
import type { CanvasFactory, Rect, SurfaceStyle, TileLayout } from "./types.js";

/** How long each kind of transition runs, as a multiple of the app's `transitionMs`. */
const PACE: Record<TransitionKind, number> = {
  none: 0, slide: 1, cover: 1, reveal: 1, fade: 1, zoom: 1.25,
  wipe: 1.1, iris: 1.4, dissolve: 1.6, expand: 2, collapse: 1.7
};

/** A transition with its duration and easing filled in. */
function resolveTransition(input: TransitionInput, baseMs: number): TransitionSpec & { duration: number; easing: Easing } {
  const spec: TransitionSpec = typeof input === "string" ? { kind: input } : input;
  const kind: TransitionKind = spec.kind in PACE ? spec.kind : "slide";
  const duration = spec.duration ?? baseMs * PACE[kind];
  return {
    ...spec,
    kind,
    duration: Number.isFinite(duration) ? Math.max(0, duration) : 0,
    easing: spec.easing ?? (kind === "slide" || kind === "fade" || kind === "dissolve" ? ease.inOutCubic : ease.move)
  };
}

/** The transition that undoes this one: what going back should look like. */
function reverseTransition(spec: TransitionSpec): TransitionSpec {
  const kind: TransitionKind = spec.kind === "expand" ? "collapse" : spec.kind === "collapse" ? "expand"
    : spec.kind === "cover" ? "reveal" : spec.kind === "reveal" ? "cover" : spec.kind;
  const reversed: TransitionSpec = { ...spec, kind };
  if (spec.direction !== undefined) reversed.direction = -spec.direction;
  return reversed;
}

export interface RenderContext {
  /** The surface to draw on. */
  g: GlyphRaster;
  /** Milliseconds since the app started. Use this, not Date.now(), for animation. */
  now: number;
  /**
   * Milliseconds since this screen was entered. The clock to choreograph an
   * arrival against: `stagger(i, age)` brings a list in row by row each time
   * the screen is shown.
   */
  age: number;
  /** The full 576x288 surface. */
  screen: Rect;
  /** The surface minus the margin that a badly-fitted waveguide may clip. */
  safe: Rect;
  app: GlyphApp;
}

export interface Screen {
  name: string;
  /**
   * Paint one frame. Called when something has changed, for as long as a
   * motion value it read is still moving, or every tick if `animated`.
   */
  render(ctx: RenderContext): void;
  /** Return true if the event was handled and should not fall through to the app. */
  onInput?(event: GlyphInputEvent, app: GlyphApp): boolean | void;
  /**
   * Repaint continuously rather than only on `invalidate()`. For things that
   * never come to rest — a clock, a sweep, live data. Tweens, springs and
   * transitions do not need it: reading one that is still moving keeps the
   * app painting, and it stops by itself when they settle.
   */
  animated?: boolean;
  /** How this screen arrives, unless the call that shows it says otherwise. */
  transition?: TransitionInput;
  onEnter?(app: GlyphApp): void;
  onExit?(app: GlyphApp): void;
}

export interface GotoOptions {
  /** 1 for forwards, -1 for back. Defaults to the order of the screens. */
  direction?: number;
  /** How to get there. Overrides the screen's own `transition` and the app's. */
  transition?: TransitionInput;
}

/** A paint that overran the frame budget. */
export interface SlowFrame {
  screen: string;
  /** How long the paint took, in milliseconds. */
  ms: number;
  /** The budget it was supposed to fit in. */
  budgetMs: number;
}

export interface GlyphAppOptions {
  screens: Screen[];
  tileLayout?: TileLayout;
  supersample?: number;
  /** Upper bound on repaints per second. */
  fps?: number;
  /** How long a screen change takes. Set 0 to switch instantly. */
  transitionMs?: number;
  /** How screens change when nothing more specific is said. Default `slide`. */
  transition?: TransitionInput;
  /**
   * `off` lands every tween, spring, stagger and transition at once. For a
   * link too slow to show them, or a wearer who would rather not have them.
   */
  motion?: "full" | "off";
  /**
   * Milliseconds, from any fixed starting point. Defaults to
   * `performance.now()`. Supply your own to step time by hand — a test, a
   * recording, a replay.
   */
  clock?: () => number;
  /** How panels and tracks draw themselves. Defaults to `outline`. */
  surface?: SurfaceStyle;
  /** Global output scale, 0..1. */
  brightness?: number;
  /** Bitmap font set, for host-independent text. */
  font?: GlyphFontSet | null;
  fontMode?: FontMode;
  createCanvas?: CanvasFactory;
  /** Called after every paint, with the resolved levels. Drives the preview. */
  onPaint?: (levels: Uint8Array, app: GlyphApp) => void;
  /**
   * Called when a paint takes longer than the frame budget. Without this a slow
   * screen just quietly runs at a lower frame rate and nobody finds out until
   * it is on someone's face.
   */
  onSlowFrame?: (info: SlowFrame, app: GlyphApp) => void;
}

/**
 * The app shell: screens, input routing, and a paint loop that does nothing
 * when nothing has changed.
 *
 * Screens are plain objects with a `render` function. There is no retained
 * tree — on a display this size, a full repaint is cheaper than reconciling
 * one, and the tile diffing downstream means an unchanged screen costs no
 * transport at all.
 */
export class GlyphApp {
  readonly frame: GlyphFrame;
  readonly screens: Screen[];
  private index = 0;
  private runtime: GlyphRuntime | null = null;
  private started = 0;
  private dirty = true;
  private running = false;
  private lastPaint = 0;
  private readonly interval: number;
  private readonly transitionMs: number;
  private readonly defaultTransition: TransitionInput;
  private readonly clock: () => number;
  private enteredAt = 0;
  /** Did the last paint read anything that had not settled? */
  private moving = false;
  private history: Array<{ index: number; transition: TransitionInput; direction: number }> = [];
  private readonly onPaint?: (levels: Uint8Array, app: GlyphApp) => void;
  private readonly onSlowFrame?: (info: SlowFrame, app: GlyphApp) => void;
  private frameHandle: number | null = null;
  private timerHandle: ReturnType<typeof setTimeout> | null = null;

  // Transition state. The two layers are allocated once and reused: a full
  // 576x288 raster at 2x supersampling is a 1152x576 canvas, and churning two
  // of those on every screen change is a lot of garbage for an animation the
  // wearer sees for a fifth of a second.
  private fromLayer: GlyphRaster | null = null;
  private toLayer: GlyphRaster | null = null;
  private transition: { tween: Tween; direction: number; spec: TransitionSpec } | null = null;

  /**
   * `off` makes all motion instant: values read during a paint report where
   * they are going, and screens change with a cut. Can be changed at any time.
   */
  motion: "full" | "off";

  /** Painted frames per second, averaged. Shown in the dev preview. */
  fps = 0;

  /**
   * How many tiles changed on the last paint. Tracked whether or not glasses
   * are attached, so you can see the transport cost of a design decision while
   * you are still making it.
   */
  lastDirtyTiles = 0;
  private diff = new TileDiff();

  constructor(options: GlyphAppOptions) {
    if (options.screens.length === 0) throw new Error("Glyph: an app needs at least one screen.");
    this.screens = options.screens;
    this.frame = new GlyphFrame({
      width: SCREEN.width,
      height: SCREEN.height,
      supersample: options.supersample ?? 2,
      tileLayout: options.tileLayout ?? TILE_QUADRANTS,
      createCanvas: options.createCanvas,
      surface: options.surface,
      brightness: options.brightness
    });
    if (options.font) this.frame.raster.useFont(options.font, options.fontMode ?? "auto");
    this.interval = 1000 / (options.fps ?? 20);
    this.transitionMs = options.transitionMs ?? 220;
    this.defaultTransition = options.transition ?? "slide";
    this.motion = options.motion ?? "full";
    this.clock = options.clock ?? (() => performance.now());
    this.onPaint = options.onPaint;
    this.onSlowFrame = options.onSlowFrame;
  }

  get screen(): Screen { return this.screens[this.index]; }
  get screenIndex(): number { return this.index; }
  get now(): number { return this.clock() - this.started; }

  /** Is one screen still giving way to another? */
  get isTransitioning(): boolean { return this.transition !== null; }

  /** How panels and tracks draw themselves. Changing it forces a repaint. */
  get surface(): SurfaceStyle { return this.frame.raster.surface; }
  set surface(style: SurfaceStyle) {
    this.frame.raster.surface = style;
    if (this.fromLayer) this.fromLayer.surface = style;
    if (this.toLayer) this.toLayer.surface = style;
    this.runtime?.invalidate();
    this.diff.reset();
    this.dirty = true;
  }

  /** Global output scale, 0..1, applied at resolve. */
  get brightness(): number { return this.frame.raster.brightness; }
  set brightness(value: number) {
    this.frame.raster.brightness = value;
    this.runtime?.invalidate();
    this.diff.reset();
    this.dirty = true;
  }

  /** Install a bitmap font set on this app's surface and its transition layers. */
  useFont(set: GlyphFontSet | null, mode: FontMode = set ? "auto" : "canvas"): void {
    this.frame.raster.useFont(set, mode);
    this.fromLayer?.useFont(set, mode);
    this.toLayer?.useFont(set, mode);
    this.runtime?.invalidate();
    this.diff.reset();
    this.dirty = true;
  }

  /** Request a repaint on the next tick. */
  invalidate(): void { this.dirty = true; }

  attachRuntime(runtime: GlyphRuntime | null): void {
    this.runtime = runtime;
    runtime?.invalidate();
    this.dirty = true;
  }

  /** What the transport is costing right now, if any is attached. */
  get transportStats(): TransportStats | null {
    return this.runtime?.isConnected ? this.runtime.stats : null;
  }

  /**
   * Show another screen, by position or by name. The second argument is a
   * direction (1 forwards, -1 back) or `{ direction, transition }`.
   */
  goto(target: number | string, options?: number | GotoOptions): void {
    const next = typeof target === "number"
      ? ((target % this.screens.length) + this.screens.length) % this.screens.length
      : this.screens.findIndex((s) => s.name === target);
    if (next < 0 || next === this.index) return;

    const o: GotoOptions = typeof options === "number" ? { direction: options } : options ?? {};
    const dir = o.direction ?? (next > this.index ? 1 : -1);
    const spec = resolveTransition(
      o.transition ?? this.screens[next].transition ?? this.defaultTransition, this.transitionMs
    );
    if (spec.kind !== "none" && spec.duration > 0 && this.motion !== "off") {
      // Whatever is on the surface now is what the wearer is looking at — mid
      // transition included — so that is what the next one starts from.
      const from = this.ensureLayer("from");
      from.clear(0);
      from.drawRaster(this.frame.raster);
      this.ensureLayer("to");
      this.transition = {
        tween: new Tween(0, spec.duration, spec.easing).to(1, this.now),
        direction: dir,
        spec
      };
    } else {
      this.transition = null;
    }

    this.screen.onExit?.(this);
    this.index = next;
    this.enteredAt = this.now;
    this.screen.onEnter?.(this);
    this.dirty = true;
  }

  /**
   * Go to a screen and remember where from, so `pop()` can come back. For
   * anything with depth — a list and the thing a row opens — rather than a
   * ring of pages.
   */
  push(target: number | string, options: GotoOptions = {}): void {
    const from = this.index;
    this.goto(target, { direction: 1, ...options });
    if (this.index === from) return;
    this.history.push({
      index: from,
      transition: options.transition ?? this.screen.transition ?? this.defaultTransition,
      direction: options.direction ?? 1
    });
  }

  /**
   * Go back to where the last `push()` came from, undoing its transition: a
   * screen that expanded out of a card collapses back into it. Returns false
   * if there is nowhere to go back to.
   */
  pop(options: GotoOptions = {}): boolean {
    const entry = this.history.pop();
    if (!entry) return false;
    const spec: TransitionSpec = typeof entry.transition === "string" ? { kind: entry.transition } : entry.transition;
    this.goto(entry.index, { direction: -entry.direction, transition: reverseTransition(spec), ...options });
    return true;
  }

  /** How many `push()`es deep the app is. */
  get depth(): number { return this.history.length; }

  private ensureLayer(which: "from" | "to"): GlyphRaster {
    const existing = which === "from" ? this.fromLayer : this.toLayer;
    if (existing) return existing;
    const layer = this.frame.raster.layer();
    if (which === "from") this.fromLayer = layer; else this.toLayer = layer;
    return layer;
  }

  next(): void { this.goto(this.index + 1, 1); }
  previous(): void { this.goto(this.index - 1, -1); }

  handleInput(event: GlyphInputEvent): void {
    // Coming back to the foreground: whatever the glasses showed when the app
    // left is not to be trusted, so send everything again.
    if (event.type === "foreground-enter") {
      this.runtime?.invalidate();
      this.diff.reset();
    }
    if (this.screen.onInput?.(event, this) === true) { this.dirty = true; return; }
    if (event.type === "tap" || event.type === "scroll-down") this.next();
    else if (event.type === "scroll-up") this.previous();
    else if (event.type === "double-tap") this.pop();
    this.dirty = true;
  }

  /** Paint one frame now, regardless of the dirty flag. */
  paint(): Uint8Array {
    const startedAt = performance.now();
    const now = this.now;
    const context = (g: GlyphRaster): RenderContext => ({
      g, now, age: now - this.enteredAt, screen: { x: 0, y: 0, ...SCREEN }, safe: SAFE, app: this
    });

    // Anything read in here that has not settled asks for another frame; when
    // nothing does, the loop goes back to waiting for `invalidate()`.
    this.moving = trackMotion(() => {
      if (this.transition && this.fromLayer && this.toLayer) {
        const t = clamp(this.transition.tween.valueAt(now), 0, 1);
        this.toLayer.clear(0);
        this.screen.render(context(this.toLayer));
        transitionFrame(this.frame.raster, this.fromLayer, this.toLayer, t, this.transition.spec, this.transition.direction);
        if (t >= 1) this.transition = null;
      } else {
        this.frame.raster.clear(0);
        this.screen.render(context(this.frame.raster));
      }
    }, this.motion === "off");

    const levels = this.frame.toLevels();
    const frame = this.frame.toFrame(levels);

    this.lastDirtyTiles = this.diff.changed(frame.tiles).length;

    this.onPaint?.(levels, this);
    if (this.runtime?.isConnected) {
      void this.runtime.render(frame).catch(() => undefined);
    }

    const elapsed = performance.now() - startedAt;
    if (this.onSlowFrame && elapsed > this.interval) {
      this.onSlowFrame({ screen: this.screen.name, ms: elapsed, budgetMs: this.interval }, this);
    }
    return levels;
  }

  /**
   * Arm the next tick.
   *
   * `requestAnimationFrame` is the right clock while the page is visible, and
   * no clock at all once it is not: browsers stop it for hidden pages. An Even
   * Hub app lives in a WebView on a phone that spends most of its life locked
   * in a pocket while the glasses are very much still being looked at, so a
   * hidden page falls back to a timer. Timers are throttled in the background
   * too — typically to about one a second — but a slow display beats a frozen
   * one.
   */
  private schedule(): void {
    if (!this.running) return;
    const hidden = typeof document !== "undefined" && document.visibilityState === "hidden";
    if (hidden || typeof requestAnimationFrame !== "function") {
      this.timerHandle = setTimeout(this.tick, this.interval);
    } else {
      this.frameHandle = requestAnimationFrame(this.tick);
    }
  }

  private cancelScheduled(): void {
    if (this.frameHandle !== null) cancelAnimationFrame(this.frameHandle);
    if (this.timerHandle !== null) clearTimeout(this.timerHandle);
    this.frameHandle = null;
    this.timerHandle = null;
  }

  /** The page was hidden or shown: move to the clock that works there. */
  private onVisibility = (): void => {
    if (!this.running) return;
    this.cancelScheduled();
    this.schedule();
  };

  private tick = (): void => {
    this.frameHandle = null;
    this.timerHandle = null;
    if (!this.running) return;
    this.schedule();
    const now = performance.now();
    // A hair of tolerance: a timer that fires a fraction early should paint,
    // not wait a whole further interval.
    if (now - this.lastPaint < this.interval - 1) return;

    const animating = this.screen.animated === true || this.transition !== null || this.moving;
    if (!this.dirty && !animating) return;

    const delta = now - this.lastPaint;
    this.lastPaint = now;
    this.fps = this.fps === 0 ? 1000 / delta : this.fps * 0.9 + (1000 / delta) * 0.1;
    this.dirty = false;
    this.paint();
  };

  start(): void {
    if (this.running) return;
    this.running = true;
    this.started = this.clock();
    this.enteredAt = 0;
    this.lastPaint = performance.now() - this.interval;
    this.screen.onEnter?.(this);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", this.onVisibility);
    this.schedule();
  }

  stop(): void {
    this.running = false;
    this.cancelScheduled();
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", this.onVisibility);
  }

  /** Stop and release every canvas this app owns. */
  dispose(): void {
    this.stop();
    this.fromLayer?.dispose();
    this.toLayer?.dispose();
    this.fromLayer = null;
    this.toLayer = null;
    this.transition = null;
    this.frame.dispose();
  }
}

/**
 * Selection and scrolling for list screens. Keeps the cursor inside the window
 * so a screen only has to ask which rows to draw.
 */
export class Cursor {
  index = 0;
  offset = 0;

  constructor(public total: number, public visible: number) {}

  move(delta: number): void {
    this.index = clamp(this.index + delta, 0, Math.max(0, this.total - 1));
    if (this.index < this.offset) this.offset = this.index;
    if (this.index >= this.offset + this.visible) this.offset = this.index - this.visible + 1;
  }

  setTotal(total: number): void {
    this.total = total;
    this.index = clamp(this.index, 0, Math.max(0, total - 1));
    this.offset = clamp(this.offset, 0, Math.max(0, total - this.visible));
  }

  /** Indices currently on screen. */
  window(): number[] {
    const out: number[] = [];
    for (let i = this.offset; i < Math.min(this.total, this.offset + this.visible); i++) out.push(i);
    return out;
  }
}
