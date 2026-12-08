import { GlyphFrame, TileDiff, TILE_QUADRANTS, sameLayout, withText } from "./frame.js";
import {
  NATIVE_SCROLL, drawNativeList, drawNativeSlot, nativeAlign, nativeListScroll, nativeProblems, nativeScrollRange, nativeScrollText,
  slotInner
} from "./native.js";
import { InkMap, fitLayout } from "./autolayout.js";
import type { FontMode, GlyphRaster } from "./raster.js";
import type { GlyphFontSet } from "./font.js";
import { Tween, ease, measureMotion, type Easing, type MotionReport } from "./animate.js";
import { clamp, intersects } from "./geometry.js";
import { transitionFrame, type TransitionInput, type TransitionKind, type TransitionSpec } from "./motion.js";
import { safe as SAFE, screen as SCREEN } from "./theme.js";
import { LINKS } from "./link.js";
import { GlyphRuntime, type GlyphInputEvent, type GlyphRuntimeOptions, type TransportStats } from "./runtime.js";
import type { CanvasFactory, Frame, ListSlot, Point, Rect, SaidText, SurfaceStyle, TextSlot, Tile, TileLayout } from "./types.js";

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
  /**
   * Put words in one of this screen's text slots, to be drawn by the glasses
   * in their own font rather than by Glyph as pixels. `brightness` is 0
   * (dimmest) to 4, the default. A slot nothing is said in this frame is
   * blank. See `Screen.text`.
   */
  say(name: string, content: string, brightness?: number): void;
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
  /**
   * Where this screen's image containers go, if not where the app's do.
   *
   * `"auto"` wraps them around whatever the screen draws: a container per
   * cluster of ink, none where there is none. A layout from `regions()` says
   * exactly — which is what a screen with something moving in it wants, so
   * that the moving thing has a container to itself and each change is one
   * small update. Anything drawn outside an explicit layout is not sent to the
   * glasses; with `"auto"` the layout is refitted instead, at the cost of
   * rebuilding the page.
   */
  layout?: TileLayout | "auto";
  /**
   * For `"auto"`: places to keep a container over even while they are empty,
   * so that something which appears there later does not force a rebuild.
   */
  reserve?: Rect[];
  /**
   * Places for text the glasses draw themselves — up to seven. Fill them from
   * `render` with `ctx.say(name, words)`.
   *
   * Words sent this way cost the link almost nothing: they arrive with the
   * page when the screen is entered, and changing one takes about 60 ms where
   * the cheapest image update takes 150. The price is the look — one font,
   * one size, set from the left. Use it for what only has to be read, and
   * draw what has to look a particular way. Make slots with `textSlot()`.
   */
  text?: TextSlot[];
  /**
   * A list the glasses draw and move through themselves. Make one with
   * `listSlot()`.
   *
   * A swipe moves its focus on the glasses, with nothing crossing the link:
   * it answers the finger at once, which nothing an app sends can do. The app
   * is told nothing until a tap, which reaches `onInput` as
   * `{ type: "select", index }`; a double tap arrives as ever. The rows cannot
   * be changed in place — set a new list and call `app.relayout()` — and a
   * page that is rebuilt starts again with its first row in focus, so what a
   * row opens is best shown beside the list, in a text slot, rather than on a
   * screen of its own.
   */
  list?: ListSlot;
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

/** How the app behaves once glasses are attached. */
export interface LinkOptions {
  /**
   * `auto`, the default, paints for the link: only when it is free, for the
   * moment the tile will land rather than the moment it leaves, and with
   * anything that is about to settle drawn settled. `push` is the simpler
   * arrangement Glyph had before 0.7 — paint on the app's own clock and hand
   * every frame to the runtime, newest wins.
   */
  pace?: "auto" | "push";
  /**
   * How much of an update's cost counts as "about to settle". With the default
   * of 0.5, a tween that will finish within half an update of this frame
   * landing is drawn finished. 0 draws every pose the link has time for; 1
   * never spends an update on a pose that is nearly the last.
   */
  snap?: number;
  /**
   * The most image updates a second spent on motion that has no end to it — a
   * sweep, a marker moving along a route, an `animated` screen, anything that
   * calls `requestFrame("ambient")`. Default 2. What answers the wearer is
   * never held to it: a touch, an `invalidate()`, and any tween or spring on
   * its way to rest are sent as fast as the link will take them. The limit is
   * there so the link is free when the touch comes, and for the battery.
   */
  ambientFps?: number;
  /**
   * The same limit for text the glasses draw — a bar made of `nativeBar()`, a
   * row of levels. Default 12, which is three quarters of what the link will
   * carry: a text update is short enough that a touch arriving in the middle
   * of one waits a few hundredths of a second for it, not a few tenths. Lower
   * it for something that runs all day, to spare the batteries.
   */
  ambientTextFps?: number;
  /**
   * Mark tiles for the compressor as they are cut (`hintGray4`): one pixel in
   * a repeated row goes down a level, and flat shapes cross the link several
   * times smaller. Default true.
   */
  hints?: boolean;
}

/** What the last frame painted for the link was. For a readout in a dev tool. */
export interface LinkFrame {
  /** The tile — or, for words, the text slot — it was painted for. */
  tile: string;
  /** Was it words rather than a picture? */
  text: boolean;
  /** How far ahead of the clock it was painted, in ms: the predicted cost of sending it. */
  ahead: number;
  /** What counted as "about to settle", in ms. */
  horizon: number;
  /** Tiles still differing from the glasses after this one. */
  outstanding: number;
  /** Was anything still moving, or drawn settled early? */
  moving: boolean;
  snapped: boolean;
}

export interface GlyphAppOptions {
  screens: Screen[];
  /**
   * Where the image containers go, for screens that do not say. The default is
   * four quadrants, which shows anything and never changes. `"auto"` wraps the
   * containers around what each screen draws — fewer, smaller updates, and a
   * page rebuild whenever the screen changes.
   */
  tileLayout?: TileLayout | "auto";
  /** How to behave once glasses are attached. */
  link?: LinkOptions;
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
 *
 * There are two reasons to paint, and once glasses are attached they are kept
 * apart. A paint for the *preview* happens on the app's own clock, as often as
 * `fps` allows, and shows the motion as designed. A paint for the *link*
 * happens only when the link is free to carry a tile, and is a different
 * picture: it shows the moment that tile will land, with anything that is
 * about to settle already settled. An animation is therefore never queued,
 * never late and never left half-finished on the glasses — it is simply shown
 * in as many poses as the link has time for, down to one.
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
  private readonly baseLayout: TileLayout | "auto";
  // For screens laid out automatically: where each has put ink, the layout
  // that came out of it, and how often this visit has had to refit.
  private inkMaps = new Map<Screen, InkMap>();
  private fits = new Map<Screen, TileLayout>();
  private refits = 0;
  private scratch: Uint8Array | null = null;
  /** Layouts with a screen's text slots added, so the same pair is not built twice. */
  private composed = new Map<Screen, { tiles: TileLayout; slots: TextSlot[]; list: ListSlot | undefined; full: TileLayout }>();
  /** What `say()` has been told during the paint in progress. */
  private said: Map<string, SaidText> | null = null;
  private checkedText = new Map<string, string>();
  /**
   * Things said in text slots that the glasses would not show as written — a
   * character their font lacks, more lines than the slot holds — keyed by
   * `screen/slot`. Empty is what you want; `rehearse()` reports it.
   */
  readonly textProblems = new Map<string, string>();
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
  private transition: {
    tween: Tween; direction: number; spec: TransitionSpec;
    /** App time at which it is over, whoever is or is not painting. */
    endsAt: number;
    /** The two screens are tiled differently, so the glasses see a rebuilt page, not a blend. */
    relayout: boolean;
    /** One screen or the other has text the glasses draw. */
    textual: boolean;
  } | null = null;

  // Link state: what the glasses still need, as opposed to what the preview does.
  private readonly pace: "auto" | "push";
  private readonly snap: number;
  private readonly ambientGap: number;
  private readonly ambientTextGap: number;
  /** Something changed that the link has not been painted for yet. */
  private linkDirty = true;
  /** How many times a repaint has been asked for. A paint that is asked for one while it is painting has not answered it. */
  private asks = 0;
  /** The last link paint read something on its way to rest. */
  private linkSettling = false;
  /** The last link paint read motion with no end to it. */
  private linkAmbient = false;
  /** Updates still to send after the last one. */
  private linkOutstanding = 0;
  /** Some of those are owed — asked for, or the last of something settling — rather than ambient. */
  private linkOwing = false;
  /** Expect every tile to need sending: a new screen, a new page. */
  private linkFull = true;
  /** Until then, what was asked for is still on its way and nothing is rationed. */
  private owedUntil = -Infinity;
  /** When ambient motion may next send a picture, and words. */
  private ambientAfter = -Infinity;
  private ambientTextAfter = -Infinity;
  /** Updates the rationed frame in progress may still send. */
  private tileCredit = 0;
  private textCredit = 0;
  /** What has had its turn on the link in the round in progress: tile and slot names. */
  private sentRound = new Set<string>();
  /** Text updates sent since the last picture. */
  private wordsRunning = 0;
  /** The text slot in the middle of moving, and since when it has had the link to itself. */
  private flowing: { name: string; since: number } | null = null;
  /** When the screen said it will next change (`requestFrameAt`): for the preview, and for the link. */
  private wakeAt = Infinity;
  private linkWakeAt = Infinity;
  /** How long the update such a change leads to has been taking; 0 until one has been sent. */
  private wakeLead = 0;
  /** When rationed motion last got a text update, and a picture, onto the link. */
  private ambientTextSentAt = -Infinity;
  private ambientTileSentAt = -Infinity;
  /** What is owed now is owed to an announced change, not to a touch or to something settling. */
  private owedByWake = false;
  /** The current screen's text slots, as the page was laid out with them, and its list. */
  private slots: TextSlot[] = [];
  private list: ListSlot | undefined = undefined;
  /**
   * Where the glasses are believed to have got to by themselves: how far the
   * scrolling slot — or the list — has been scrolled, in pixels, and which row
   * of the list is in focus. With no glasses attached the app plays their part and this is
   * exact; with them, it is only what they have let on — see `mirrorNative`.
   */
  private native = { scroll: 0, focus: 0 };
  /** What the scrolling slot was last told to say. */
  private scrolled: { name: string; content: string } | null = null;
  private attention: Point | null = null;
  private waitingSince = new Map<number, number>();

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

  /** The last frame painted for the link, or null if none has been. */
  lastLinkFrame: LinkFrame | null = null;

  constructor(options: GlyphAppOptions) {
    if (options.screens.length === 0) throw new Error("Glyph: an app needs at least one screen.");
    this.screens = options.screens;
    this.baseLayout = options.tileLayout ?? TILE_QUADRANTS;
    this.frame = new GlyphFrame({
      width: SCREEN.width,
      height: SCREEN.height,
      supersample: options.supersample ?? 2,
      // An automatic layout needs the screen to have drawn something; until
      // `start()`, the whole surface stands in.
      tileLayout: [this.screens[0].layout, this.baseLayout].find((l): l is TileLayout => typeof l === "object") ?? TILE_QUADRANTS,
      createCanvas: options.createCanvas,
      surface: options.surface,
      brightness: options.brightness,
      hints: options.link?.hints
    });
    if (options.font) this.frame.raster.useFont(options.font, options.fontMode ?? "auto");
    this.interval = 1000 / (options.fps ?? 20);
    this.transitionMs = options.transitionMs ?? 220;
    this.defaultTransition = options.transition ?? "slide";
    this.motion = options.motion ?? "full";
    this.clock = options.clock ?? (() => performance.now());
    this.onPaint = options.onPaint;
    this.onSlowFrame = options.onSlowFrame;
    this.pace = options.link?.pace ?? "auto";
    this.snap = clamp(options.link?.snap ?? 0.5, 0, 1);
    this.ambientGap = 1000 / Math.max(0.1, options.link?.ambientFps ?? 2);
    this.ambientTextGap = 1000 / Math.max(0.1, options.link?.ambientTextFps ?? 12);
  }

  get screen(): Screen { return this.screens[this.index]; }
  get screenIndex(): number { return this.index; }
  get now(): number { return this.clock() - this.started; }

  /** Is one screen still giving way to another? */
  get isTransitioning(): boolean { return this.transition !== null; }

  /** Are glasses attached, with the app painting for the link? */
  get isLinked(): boolean { return this.pace === "auto" && this.runtime?.isConnected === true; }

  /** Has the preview nothing left to paint: nothing changed, nothing moving, no screen change under way? */
  get isIdle(): boolean { return !this.dirty && !this.moving && this.transition === null && this.screen.animated !== true; }

  /**
   * Have the glasses been sent everything that was asked for? True when no
   * change is waiting to be painted for the link, nothing owed is outstanding
   * and nothing the last link frame read was still on its way to rest. Motion
   * with no end to it — an `animated` screen, `requestFrame("ambient")` — does
   * not count: it is never finished. An update may still be in flight; ask
   * the runtime's `busy` for that.
   */
  get isLinkSettled(): boolean {
    if (this.linkDirty || this.linkOwing || this.linkSettling) return false;
    return this.transition === null || (this.runtime !== null && this.cutsOnLink(this.runtime));
  }

  /** How panels and tracks draw themselves. Changing it forces a repaint. */
  get surface(): SurfaceStyle { return this.frame.raster.surface; }
  set surface(style: SurfaceStyle) {
    this.frame.raster.surface = style;
    if (this.fromLayer) this.fromLayer.surface = style;
    if (this.toLayer) this.toLayer.surface = style;
    this.diff.reset();
    this.invalidate();
  }

  /** Global output scale, 0..1, applied at resolve. */
  get brightness(): number { return this.frame.raster.brightness; }
  set brightness(value: number) {
    this.frame.raster.brightness = value;
    this.diff.reset();
    this.invalidate();
  }

  /** Install a bitmap font set on this app's surface and its transition layers. */
  useFont(set: GlyphFontSet | null, mode: FontMode = set ? "auto" : "canvas"): void {
    this.frame.raster.useFont(set, mode);
    this.fromLayer?.useFont(set, mode);
    this.toLayer?.useFont(set, mode);
    this.diff.reset();
    this.invalidate();
  }

  /** Request a repaint: on the next tick for the preview, and as soon as the link is free for the glasses. */
  invalidate(): void {
    this.dirty = true;
    this.linkDirty = true;
    this.asks++;
  }

  /**
   * Attach the transport. From here on the app paints for the link — see
   * `LinkOptions` — and the runtime tells it each time the link falls idle.
   */
  attachRuntime(runtime: GlyphRuntime | null): void {
    if (this.runtime && this.runtime !== runtime) this.runtime.onIdle = undefined;
    this.runtime = runtime;
    if (runtime && this.pace === "auto") runtime.onIdle = () => this.pump();
    this.linkFull = true;
    this.linkOutstanding = 0;
    this.waitingSince.clear();
    this.invalidate();
  }

  /**
   * Go live on the glasses: find the Even Hub bridge, create the page with
   * this app's layout, route touches to `handleInput`, and start painting for
   * the link. Resolves with the runtime once connected; rejects if there is no
   * bridge to find — which, in a plain browser, there is not.
   *
   *   const app = new GlyphApp({ screens });
   *   app.start();
   *   await app.connect();
   *
   * Pass `{ bridge }` to use one you already hold, or `SimulatedGlasses.bridge`
   * to run against glasses that are not there.
   */
  async connect(options: GlyphRuntimeOptions = {}): Promise<GlyphRuntime> {
    const landing = (options.link ?? LINKS.g2).rebuildMs;
    const runtime = new GlyphRuntime({ tileLayout: this.frame.tileLayout, texts: this.sayAt(landing), ...options });
    await runtime.start();
    runtime.onInput((event) => this.handleInput(event));
    this.attachRuntime(runtime);
    this.pump();
    return runtime;
  }

  /** What the transport is costing right now, if any is attached. */
  get transportStats(): TransportStats | null {
    return this.runtime?.isConnected ? this.runtime.stats : null;
  }

  /**
   * Say where the wearer is looking. When several tiles need sending, the one
   * nearest this point goes first — so moving a selection lights the new row
   * before it clears the old one, and a screen that opens out of a card fills
   * in from that card outwards. Screen changes set it for you; pass null to
   * go back to sending in layout order.
   */
  attend(point: Point | null): void { this.attention = point; }

  private get layoutIsAuto(): boolean { return (this.screen.layout ?? this.baseLayout) === "auto"; }

  /**
   * Fit a layout to the current screen: draw it at rest on a spare layer, add
   * what it drew to everything it has drawn before, and wrap containers round
   * the lot.
   */
  private fitScreen(extra?: Uint8Array): TileLayout {
    const screen = this.screen;
    let ink = this.inkMaps.get(screen);
    if (!ink) {
      ink = new InkMap(this.frame.width, this.frame.height);
      this.inkMaps.set(screen, ink);
    }
    for (const r of screen.reserve ?? []) ink.reserve(r);
    if (extra) {
      ink.add(extra);
    } else {
      const layer = this.ensureLayer("to");
      layer.clear(0);
      const outer = this.said;
      this.said = new Map();
      measureMotion(() => screen.render(this.context(layer, this.now)), { instant: true });
      this.said = outer;
      this.scratch ??= new Uint8Array(this.frame.width * this.frame.height);
      ink.add(layer.toLevels(this.scratch));
    }
    // A screen that keeps drawing outside its containers is not one to chase:
    // after two refits in a visit it gets the whole surface and keeps it.
    const layout = this.refits > 2 ? TILE_QUADRANTS : fitLayout(ink, { name: `auto:${screen.name}`.slice(0, 40) });
    this.fits.set(screen, layout);
    return layout;
  }

  /** What the current screen's text slots were told during the paint just made, set as each slot sets it. */
  private takeSaid(): SaidText[] {
    const said = this.said;
    this.said = null;
    const slots = this.slots;
    if (!said) return [];
    for (const name of said.keys()) {
      if (!slots.some((slot) => slot.name === name)) {
        throw new Error(`Glyph: screen "${this.screen.name}" said something in a text slot called "${name}", which it does not have.`);
      }
    }
    const out: SaidText[] = [];
    for (const slot of slots) {
      const entry = said.get(slot.name);
      if (!entry || entry.content === "") continue;
      const content = slot.scroll
        // Broken short of the mark the glasses draw down the side of a text they can scroll.
        ? nativeScrollText(entry.content, slot)
        : slot.align && slot.align !== "left"
          ? entry.content.split("\n").map((line) => nativeAlign(line, slotInner(slot).width, slot.align ?? "left")).join("\n")
          : entry.content;
      if (slot.scroll && !this.list) this.scrolled = { name: slot.name, content };
      // Checked once per distinct thing said: what would the glasses make of it?
      const key = `${this.screen.name}/${slot.name}`;
      if (this.checkedText.get(key) !== content) {
        this.checkedText.set(key, content);
        const problems = nativeProblems(content, slot);
        if (problems.length > 0) this.textProblems.set(key, `"${content.slice(0, 40)}${content.length > 40 ? "…" : ""}": ${problems.join("; ")}`);
      }
      out.push({ ...entry, content });
    }
    return out;
  }

  /** Draw the stand-in for the current screen's text slots: their boxes, and what the paint in progress said. */
  private drawSaid(g: GlyphRaster, texts: SaidText[] = this.takeSaid()): void {
    if (this.list) drawNativeList(g, this.list, this.native.focus, this.native.scroll);
    const scrolling = this.scrollSlot;
    for (const slot of this.slots) {
      const entry = texts.find((t) => t.name === slot.name);
      const content = entry?.content ?? "";
      if (slot === scrolling) {
        // New words start from the top, as they do on the glasses.
        if (this.drawnScroll !== content) { if (this.drawnScroll !== null) this.native.scroll = 0; this.drawnScroll = content; }
      }
      drawNativeSlot(g, slot, content, entry?.brightness ?? 4, slot === scrolling ? this.native.scroll : 0);
    }
  }

  /** What the scrolling slot said when the preview last drew it. */
  private drawnScroll: string | null = null;

  /** The slot the glasses scroll, if this screen has one. */
  private get scrollSlot(): TextSlot | undefined {
    return this.list ? undefined : this.slots.find((slot) => slot.scroll);
  }

  /**
   * Where the glasses are believed to be in what they move themselves: the
   * scrolling slot's offset in pixels, the list's row in focus.
   */
  get nativeState(): { scroll: number; focus: number } { return { ...this.native }; }

  /**
   * Tell the app where the glasses have really got to, for the preview's
   * stand-in drawing of them. Real glasses never say; `SimulatedGlasses` does
   * (`glasses.native`), and a tool showing the two side by side passes it on
   * here. It changes nothing that is sent.
   */
  mirrorNative(state: { scroll?: number; focus?: number }): void {
    const scroll = state.scroll ?? this.native.scroll, focus = state.focus ?? this.native.focus;
    if (scroll === this.native.scroll && focus === this.native.focus) return;
    this.native = { scroll, focus };
    this.dirty = true;
  }

  /**
   * With no glasses attached, play their part: a swipe on a list moves its
   * focus and a swipe on a text that can scroll moves the text, and neither is
   * anything the screen hears about. Returns what the screen should hear —
   * a tap on a list as the `select` it would be — or null for nothing.
   */
  private actNatively(event: GlyphInputEvent): GlyphInputEvent | null {
    const swipe = event.type === "scroll-down" ? 1 : event.type === "scroll-up" ? -1 : 0;
    const list = this.list;
    if (list) {
      if (swipe !== 0) {
        const focus = clamp(this.native.focus + swipe, 0, list.items.length - 1);
        this.native = { focus, scroll: nativeListScroll(list, focus, this.native.scroll) };
        return null;
      }
      return event.type === "tap" ? { type: "select", index: this.native.focus } : event;
    }
    const slot = this.scrollSlot;
    if (slot && swipe !== 0) {
      const range = this.scrolled?.name === slot.name ? nativeScrollRange(this.scrolled.content, slot) : 0;
      const next = clamp(this.native.scroll + swipe * NATIVE_SCROLL.step, 0, range);
      if (next !== this.native.scroll) { this.native.scroll = next; return null; }
    }
    return event;
  }

  /**
   * A swipe from a scrolling slot means its text had nowhere further to go.
   * If new words for that slot are still on their way, the text in question
   * was the old one — a second swipe past the end of a chapter, made before
   * the next has landed — and it says nothing about the new. It is dropped;
   * and so is one that arrives in the moment after they land, because it was
   * made before they did.
   */
  private swipedOnOldWords(event: GlyphInputEvent, runtime: GlyphRuntime): boolean {
    if (event.type !== "scroll-up" && event.type !== "scroll-down") return false;
    const slot = this.scrollSlot;
    if (!slot || this.scrolled?.name !== slot.name) return false;
    const showing = runtime.showing(slot.name);
    return (showing !== undefined && showing !== this.scrolled.content.slice(0, 2000)) || runtime.sinceText(slot.name) < 150;
  }

  /** With glasses attached, what an event lets on about where they have got to. */
  private learnNative(event: GlyphInputEvent): void {
    if (event.type === "select" && this.list && event.index !== this.native.focus) {
      this.native = { focus: event.index, scroll: nativeListScroll(this.list, event.index, this.native.scroll) };
    }
    const slot = this.scrollSlot;
    if (!slot || this.scrolled?.name !== slot.name) return;
    // A swipe only arrives from a scrolling slot when there was nowhere further to go.
    if (event.type === "scroll-up") this.native.scroll = 0;
    else if (event.type === "scroll-down") this.native.scroll = nativeScrollRange(this.scrolled.content, slot);
  }

  /**
   * Lay the current screen out again: read its `layout` and its `text` slots
   * afresh and, if they are not what the page was built with, have the page
   * rebuilt. Call it after changing what a screen's `text` returns — a message
   * arrived and wants a bubble of its own, a panel opened. The rebuild is one
   * call; every word is in place when it lands, and the tiles follow.
   */
  relayout(): void {
    if (this.applyLayout()) this.transition = null;
    this.invalidate();
  }

  /**
   * What the text slots will be saying `ahead` milliseconds from now, found
   * without painting anywhere that shows. For the first page, which carries
   * its words with it: they should be the words for the moment it lands, so
   * that the updates which follow carry on from them.
   */
  private sayAt(ahead: number): SaidText[] {
    const layer = this.ensureLayer("to");
    layer.clear(0);
    this.said = new Map();
    measureMotion(() => this.screen.render(this.context(layer, this.now + ahead)), {
      instant: this.motion === "off", snap: ahead * this.snap
    });
    return this.takeSaid();
  }

  /** Tile the surface the way the current screen wants. Returns true if that changed anything. */
  private applyLayout(refit?: Uint8Array): boolean {
    const choice = this.screen.layout ?? this.baseLayout;
    const tiles = choice !== "auto" ? choice
      : refit ? this.fitScreen(refit)
        : this.fits.get(this.screen) ?? this.fitScreen();
    let wanted = tiles;
    const slots = this.screen.text ?? [];
    const list = this.screen.list;
    this.slots = slots;
    this.list = list;
    if (slots.length > 0 || list) {
      const made = this.composed.get(this.screen);
      if (made && made.tiles === tiles && made.slots === slots && made.list === list) wanted = made.full;
      else {
        wanted = withText(tiles, slots, list);
        this.composed.set(this.screen, { tiles, slots, list, full: wanted });
      }
    }
    if (sameLayout(wanted, this.frame.tileLayout)) return false;
    // A new page: its list starts with the first row in focus, its text from the top.
    this.native = { scroll: 0, focus: 0 };
    this.scrolled = null;
    this.drawnScroll = null;
    this.frame.setLayout(wanted);
    this.diff.reset();
    this.waitingSince.clear();
    this.linkFull = true;
    return true;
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
    const worded = (screen: Screen): boolean => (screen.text?.length ?? 0) > 0 || screen.list !== undefined;
    const textual = worded(this.screen) || worded(this.screens[next]);
    // Pushing every frame to the glasses, a screen whose words they draw can
    // only cut: the words cannot slide with the picture.
    const cut = textual && this.pace === "push" && this.runtime?.isConnected === true;
    if (spec.kind !== "none" && spec.duration > 0 && this.motion !== "off" && !cut) {
      // Whatever is on the surface now is what the wearer is looking at — mid
      // transition included — so that is what the next one starts from.
      const from = this.ensureLayer("from");
      from.clear(0);
      if (this.transition) {
        from.drawRaster(this.frame.raster);
      } else {
        // At rest the surface may last have been painted for the link — ahead
        // of the clock, and without the preview's stand-in for the words the
        // glasses draw. So the screen being left is drawn afresh.
        this.said = new Map();
        measureMotion(() => this.screen.render(this.context(from, this.now)));
        this.drawSaid(from);
      }
      this.ensureLayer("to");
      this.transition = {
        tween: new Tween(0, spec.duration, spec.easing).to(1, this.now),
        direction: dir,
        spec,
        endsAt: this.now + spec.duration,
        relayout: false,
        textual
      };
    } else {
      this.transition = null;
    }

    this.screen.onExit?.(this);
    this.index = next;
    this.enteredAt = this.now;
    this.refits = 0;
    this.screen.onEnter?.(this);
    const relayout = this.applyLayout();
    if (this.transition) this.transition.relayout = relayout;
    // On the glasses the new screen arrives a tile at a time, so choose where
    // it starts: at the thing it grew out of, or at the edge it came in from.
    this.attention = spec.origin
      ? { x: spec.origin.x + spec.origin.width / 2, y: spec.origin.y + spec.origin.height / 2 }
      : { x: dir >= 0 ? 0 : SCREEN.width, y: SCREEN.height / 2 };
    this.linkFull = true;
    this.invalidate();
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
      this.linkFull = true;
    }
    // Something on this screen may be the glasses' own to move. Attached, they
    // have already moved it and kept the swipe; alone, the app plays their part.
    let heard: GlyphInputEvent | null = event;
    if (this.runtime?.isConnected !== true) heard = this.actNatively(event);
    else if (this.swipedOnOldWords(event, this.runtime)) return;
    else this.learnNative(event);
    if (heard === null) { this.dirty = true; return; }
    if (this.screen.onInput?.(heard, this) !== true) {
      if (heard.type === "tap" || heard.type === "scroll-down") this.next();
      else if (heard.type === "scroll-up") this.previous();
      else if (heard.type === "double-tap") this.pop();
    }
    this.invalidate();
    // A touch should not wait for the next tick to start crossing the link.
    this.pump();
  }

  private context(g: GlyphRaster, now: number): RenderContext {
    return {
      g, now, age: now - this.enteredAt, screen: { x: 0, y: 0, ...SCREEN }, safe: SAFE, app: this,
      say: (name, content, brightness = 4) => { this.said?.set(name, { name, content: String(content), brightness }); }
    };
  }

  /** Paint one frame now, regardless of the dirty flag. */
  paint(): Uint8Array {
    const startedAt = performance.now();
    const now = this.now;

    const pushing = this.pace === "push" && this.runtime?.isConnected === true;
    let pushed = false;
    // Anything read in here that has not settled asks for another frame; when
    // nothing does, the loop goes back to waiting for `invalidate()`.
    this.said = new Map();
    const report = measureMotion(() => {
      if (this.transition && this.fromLayer && this.toLayer) {
        const t = clamp(this.transition.tween.valueAt(now), 0, 1);
        this.toLayer.clear(0);
        this.screen.render(this.context(this.toLayer, now));
        // In the preview a screen's words travel with it. (On the glasses a
        // screen with words in it arrives all at once; see `cutsOnLink`.)
        this.drawSaid(this.toLayer);
        transitionFrame(this.frame.raster, this.fromLayer, this.toLayer, t, this.transition.spec, this.transition.direction);
        if (t >= 1) this.transition = null;
      } else {
        this.frame.raster.clear(0);
        this.screen.render(this.context(this.frame.raster, now));
        const texts = this.takeSaid();
        if (pushing && this.slots.length > 0) {
          // The glasses draw these words themselves, so the tiles are cut
          // before the preview's stand-in for them goes on.
          const frame = this.frame.toFrame(this.frame.toLevels());
          frame.texts = texts;
          void this.runtime?.render(frame).catch(() => undefined);
          pushed = true;
        }
        // Text the glasses will draw is drawn here as a stand-in, last and on
        // top, which is where the glasses put it. It is no part of any tile.
        this.drawSaid(this.frame.raster, texts);
      }
    }, { instant: this.motion === "off" });
    this.moving = report.moving;
    // A screen that said when it will next change is painted again then.
    // (One that names a moment already here is asked again on the next frame.)
    this.wakeAt = report.wakeAt > now ? report.wakeAt : report.wakeAt === Infinity ? Infinity : now + 1;

    const levels = this.frame.toLevels();
    const frame = this.frame.toFrame(levels);

    this.lastDirtyTiles = this.diff.changed(frame.tiles).length;

    this.onPaint?.(levels, this);
    if (pushing && !pushed) void this.runtime?.render(frame).catch(() => undefined);

    const elapsed = performance.now() - startedAt;
    if (this.onSlowFrame && elapsed > this.interval) {
      this.onSlowFrame({ screen: this.screen.name, ms: elapsed, budgetMs: this.interval }, this);
    }
    return levels;
  }

  // ── painting for the link ─────────────────────────────────────────────────

  /**
   * Is a screen change in progress shown on the glasses as a cut? It is when
   * the page has to be rebuilt, and whenever the link could not carry a
   * handful of full repaints in the time the transition takes — which, at 150
   * ms a tile, is any transition a person would call a transition.
   */
  /**
   * The frame the glasses should be showing once everything owed to them has
   * landed: the current screen, with anything on its way to rest drawn at
   * rest, cut into tiles as they would be sent, with what its text slots say
   * — and without the stand-in drawing of that text, which is the preview's.
   * For tools and tests; `rehearse()` checks the simulated glasses against it.
   * The frame's buffers are reused by the next paint, so take what you need
   * from it first.
   */
  linkFrame(): Frame {
    this.said = new Map();
    measureMotion(() => {
      this.frame.raster.clear(0);
      this.screen.render(this.context(this.frame.raster, this.now));
    }, { instant: this.motion === "off", snap: Infinity });
    const frame = this.frame.toFrame(this.frame.toLevels());
    frame.texts = this.takeSaid();
    this.dirty = true;
    return frame;
  }

  private cutsOnLink(runtime: GlyphRuntime): boolean {
    const t = this.transition;
    if (!t) return false;
    // A new page empties every container, and text the glasses draw cannot be
    // moved or faded: either way there is nothing to animate with.
    if (t.relayout || t.textual) return true;
    const repaint = runtime.typicalMs * this.frame.tileLayout.tiles.length;
    return (t.spec.duration ?? 0) < 3 * repaint;
  }

  /** Paint the picture as it will be at `at`, treating anything that settles within `horizon` as settled. */
  private linkPaint(runtime: GlyphRuntime, at: number, horizon: number): { frame: Frame } & MotionReport {
    const cut = this.cutsOnLink(runtime);
    this.said = new Map();
    const report = measureMotion(() => {
      if (this.transition && !cut && this.fromLayer && this.toLayer) {
        const t = clamp(this.transition.tween.valueAt(at), 0, 1);
        this.toLayer.clear(0);
        this.screen.render(this.context(this.toLayer, at));
        transitionFrame(this.frame.raster, this.fromLayer, this.toLayer, t, this.transition.spec, this.transition.direction);
      } else {
        this.frame.raster.clear(0);
        this.screen.render(this.context(this.frame.raster, at));
      }
    }, { instant: this.motion === "off", snap: horizon });
    const frame = this.frame.toFrame(this.frame.toLevels());
    frame.texts = this.takeSaid();
    return { frame, ...report };
  }

  /** Which tile goes first. */
  private choose(dirty: Tile[], now: number): Tile {
    for (const id of [...this.waitingSince.keys()]) {
      if (!dirty.some((t) => t.id === id)) this.waitingSince.delete(id);
    }
    for (const tile of dirty) if (!this.waitingSince.has(tile.id)) this.waitingSince.set(tile.id, now);
    if (dirty.length === 1) return dirty[0];

    const focus = this.attention;
    let best = dirty[0];
    let bestScore = -Infinity;
    dirty.forEach((tile, order) => {
      const waited = now - (this.waitingSince.get(tile.id) ?? now);
      const r = tile.rect;
      // How far the attention point is from the tile, zero if inside it.
      const away = focus
        ? Math.hypot(Math.max(r.x - focus.x, 0, focus.x - (r.x + r.width)), Math.max(r.y - focus.y, 0, focus.y - (r.y + r.height)))
        : 0;
      // A tile that has waited a second jumps the queue — something that keeps
      // moving in one region must not starve the others for ever. Otherwise:
      // what the wearer is looking at, then what moves, then layout order.
      const score = (waited > 1000 ? 1e6 + waited : 0) - away + (tile.live ? 200 : 0) - order * 1e-3;
      if (score > bestScore) { bestScore = score; best = tile; }
    });
    return best;
  }

  /**
   * Give the link a tile, if it is free and the glasses are owed one.
   *
   * The loop calls this on every tick, the runtime calls it each time an
   * update lands, and a touch calls it at once. Call it yourself only when you
   * are stepping the clock by hand.
   *
   * The frame it paints is not the frame for *now*. A tile takes a fifth of a
   * second or so to arrive, so it is painted for when it will arrive; and if
   * several tiles are owed, anything that will have settled before they have
   * all been delivered is painted settled, so that each is sent once and the
   * picture they add up to is one picture. What that leaves — motion inside a
   * single tile, long enough to outlast an update — is shown one pose per
   * update, each where the motion really is at the moment it lands.
   */
  pump(): void {
    const runtime = this.runtime;
    if (!runtime || !this.isLinked || runtime.busy || runtime.cooling) return;
    const now = this.now;
    if (this.transition && now >= this.transition.endsAt && !this.onPaint) this.transition = null;

    // A screen that said when it will next change (`requestFrameAt`) is
    // answered as a touch would be — one that comes just early enough for
    // the update to land at that moment.
    const lead = this.wakeLead > 0 ? this.wakeLead : runtime.typicalTextMs;
    const waking = now >= this.linkWakeAt - lead;
    const touched = this.linkDirty || !sameLayout(runtime.tileLayout, this.frame.tileLayout);
    const asked = touched || waking;
    const settling = this.linkSettling || (this.transition !== null && !this.cutsOnLink(runtime));
    // An announced change is answered at once — in words. It is not a touch:
    // it does not lift the ration on pictures that were moving anyway.
    if (touched || settling) this.owedByWake = false;
    else if (waking) this.owedByWake = true;
    const idling = this.linkAmbient || this.screen.animated === true;
    if (!asked && !settling && !idling && this.linkOutstanding === 0) return;

    // What answers the wearer goes as fast as the link will take it: a touch,
    // an `invalidate()`, anything on its way to rest, and whatever of those is
    // still to send. Motion with no end to it is rationed, pictures and words
    // each to their own allowance, so the link is free when a touch comes.
    const ambient = !asked && !settling && now >= this.owedUntil;
    if (asked) { this.sentRound.clear(); this.wordsRunning = 0; }
    if (!ambient) { this.tileCredit = 0; this.textCredit = 0; }
    else if (this.tileCredit <= 0 && this.textCredit <= 0 && now < this.ambientAfter && now < this.ambientTextAfter) return;

    // How long until the frame after this one could land: one update, or — for
    // rationed motion — the ration. Anything that will have settled within a
    // share of that is painted settled, so the last pose is the resting one.
    const spacing = (cost: number, gap: number): number => (ambient ? Math.max(cost, gap) : cost) * this.snap;
    const asks = this.asks;

    // First the screen as it will be when words could next land, which is
    // soon: a text update is the quickest thing the link carries.
    const textAhead = runtime.typicalTextMs;
    const textHorizon = spacing(textAhead, this.ambientTextGap);
    const textAt = waking ? Math.max(now + textAhead, this.linkWakeAt) : now + textAhead;
    let painted = this.linkPaint(runtime, textAt, textHorizon);
    // (A screen that names a moment already painted for is asked again at once: it will name the next.)
    this.linkWakeAt = painted.wakeAt > textAt ? painted.wakeAt : painted.wakeAt === Infinity ? Infinity : textAt + 1;
    if (this.layoutIsAuto && this.frame.strayInk(painted.frame.pixels) > 0) {
      // The screen has drawn somewhere it has no container. Refit, and let the
      // rebuild come round again.
      this.refits++;
      if (this.applyLayout(painted.frame.pixels)) { this.linkDirty = true; this.pump(); return; }
    }
    // The page has to be rebuilt first — because the screen changed, or
    // because the paint just made called `relayout()` — and the screen's
    // words go with it. The runtime calls back when it is done.
    if (!sameLayout(runtime.tileLayout, this.frame.tileLayout)) {
      this.linkFull = true;
      this.linkDirty = true;
      this.flowing = null;
      void runtime.setLayout(this.frame.tileLayout, painted.frame.texts).catch(() => undefined);
      return;
    }

    const layout = this.frame.tileLayout;
    const stale = runtime.dirtyTexts(painted.frame);
    let dirty = runtime.dirty(painted.frame);
    let moves = painted.settling;
    let idles = painted.ambient;

    if (asked || settling) {
      // What this frame needs is owed, for as long as it takes to send — and
      // no longer, or motion with no end would keep the account open for ever.
      let owed = stale.length * textAhead;
      for (const tile of dirty) owed += runtime.predict(tile);
      this.owedUntil = now + owed + 60;
    } else if (ambient) {
      // A rationed frame goes out whole, and the next of its kind waits its turn.
      if (this.textCredit <= 0 && now >= this.ambientTextAfter && stale.length > 0) {
        this.textCredit = stale.length;
        this.ambientTextAfter = now + stale.length * this.ambientTextGap;
      }
      if (this.tileCredit <= 0 && now >= this.ambientAfter) {
        // Whether a picture has changed is only known once it is painted for
        // its own landing, below; the allowance is taken up there.
        this.tileCredit = -1;
      }
    }
    // Nothing rationed is started that would still be crossing when a change
    // the screen has announced is due to be sent — unless such changes come
    // so thick and fast that it would otherwise never be sent at all.
    const clearUntil = this.linkWakeAt - lead;
    const starved = (since: number, gap: number): boolean => now - since > 3 * gap;
    const mayText = !ambient || (this.textCredit > 0
      && (now + textAhead <= clearUntil || starved(this.ambientTextSentAt, this.ambientTextGap)));
    const mayTile = ambient
      ? this.tileCredit !== 0 && (now + runtime.typicalMs <= clearUntil || starved(this.ambientTileSentAt, this.ambientGap))
      : !this.owedByWake || now >= this.ambientAfter;

    // Everything waiting gets one turn before anything gets a second, so that
    // a bar which never stops moving cannot keep a picture off the link.
    // (Only what may go now is waiting: a picture held back by its ration
    // does not hold up the words, which have a ration of their own.)
    const turn = <T extends { name: string }>(items: T[]): T[] => items.filter((item) => !this.sentRound.has(item.name));
    if ((mayTile ? turn(dirty).length : 0) + (mayText ? turn(stale).length : 0) === 0) this.sentRound.clear();

    const note = (sent: boolean): void => {
      // A repaint asked for from inside the paint — a screen that noticed, as
      // it drew, that something had run out — has not been answered by it.
      this.linkDirty = this.asks !== asks;
      this.linkSettling = moves;
      this.linkAmbient = idles;
      this.linkOutstanding = Math.max(0, dirty.length + stale.length - (sent ? 1 : 0));
      this.linkOwing = !ambient && this.linkOutstanding > 0;
    };

    // Words before pictures: a text update is a third the price of the
    // cheapest image, and is usually what the touch was about. The exception
    // is words that sit on a picture which is itself about to change — a label
    // inside a card that is opening. Those follow their picture; and words
    // being taken away go before anything.
    const slotOf = (name: string): TextSlot | undefined => layout.texts?.find((slot) => slot.name === name);
    const under = (said: SaidText, tiles: Tile[]): Tile[] => {
      const slot = slotOf(said.name);
      return slot ? turn(tiles).filter((tile) => intersects(tile.rect, slot)) : [];
    };
    const free = turn(stale).filter((said) => said.content.trim() === "" || under(said, dirty).length === 0);
    free.sort((a, b) => Number(b.content.trim() === "") - Number(a.content.trim() === ""));

    // Which of the words are in the middle of moving — a bar filling, a line
    // sliding in — and which have simply changed? Paint once more with
    // everything at rest: a slot that would say something else then is on
    // its way there now. (The frame's pixel buffers are reused by that paint;
    // nothing below reads the old ones.)
    const moving = new Set<string>();
    const inFlow = this.flowing !== null && !ambient && now - this.flowing.since < 500 ? this.flowing.name : null;
    if (painted.settling && (stale.length > 0 || inFlow !== null)) {
      const saidNow = inFlow === null ? undefined : painted.frame.texts?.find((entry) => entry.name === inFlow);
      const rest = this.linkPaint(runtime, textAt, Infinity).frame.texts ?? [];
      for (const said of stale) {
        const then = rest.find((entry) => entry.name === said.name);
        if ((then?.content ?? "") !== said.content || (then?.brightness ?? said.brightness) !== said.brightness) moving.add(said.name);
      }
      // The slot in the middle of moving has nothing new to say this instant —
      // a wheel between two of its steps — and will have in a moment. The link
      // is kept for it: an update of something else now would land in the
      // middle of the motion, as a frame that came late.
      if (inFlow !== null && !stale.some((said) => said.name === inFlow)) {
        const then = rest.find((entry) => entry.name === inFlow);
        if ((then?.content ?? "") !== (saidNow?.content ?? "") || (then?.brightness ?? 4) !== (saidNow?.brightness ?? 4)) {
          note(false);
          return;
        }
      }
    }

    // Words that are moving keep the link until they arrive: fifteen frames a
    // second in a row is smooth, and the same frames with a picture sent
    // between them are not. (Up to half a second of them — however many
    // frames the link makes of that — then everything else has its turn.)
    // The frame that brings them to rest is one of theirs, and goes too.
    const flowing = this.flowing !== null && !ambient && now - this.flowing.since < 500
      ? stale.find((said) => said.name === this.flowing?.name && under(said, dirty).length === 0)
      : undefined;
    if (!flowing) this.flowing = null;
    // Words that have simply changed go two at a time: after that a picture
    // which is waiting has its turn, so a screen with a lot to say does not
    // keep its picture back. Words that are moving do not wait for it — they
    // will have arrived by the time it has crossed.
    const pictureDue = this.wordsRunning >= 2 && mayTile && turn(dirty).length > 0;
    const words = flowing ?? free.find((said) => said.content.trim() === "" || !pictureDue || moving.has(said.name));
    if (words && mayText) {
      note(true);
      // A slot that says a lot takes longer to cross than most. If this one is
      // moving, say what it will be saying when it lands, not a moment before.
      const cost = runtime.predictText(words);
      let saying = words;
      if (waking) this.wakeLead = cost;
      else if (painted.moving && Math.abs(cost - textAhead) > 12) {
        saying = this.linkPaint(runtime, now + cost, textHorizon).frame.texts?.find((entry) => entry.name === words.name) ?? words;
      }
      this.sentRound.add(words.name);
      // A line that is moving counts once, however many frames it takes.
      if (this.flowing?.name !== words.name) this.wordsRunning++;
      this.flowing = moving.has(words.name) && !ambient
        ? { name: words.name, since: this.flowing?.name === words.name ? this.flowing.since : now }
        : null;
      if (ambient) { this.textCredit--; this.ambientTextSentAt = now; }
      this.lastLinkFrame = {
        tile: words.name, text: true, ahead: textAhead, horizon: textHorizon, outstanding: this.linkOutstanding,
        moving: painted.moving, snapped: painted.snapped
      };
      // New words in the slot the glasses scroll start again from the top.
      if (this.scrollSlot?.name === saying.name) { this.native.scroll = 0; this.drawnScroll = saying.content; }
      void runtime.sendText(saying);
      return;
    }

    // Then a picture — painted again, for the moment *it* would land, which is
    // further off: a picture takes three or four times as long to cross.
    if (layout.tiles.length > 0 && mayTile) {
      const typical = runtime.typicalMs;
      const expected = Math.max(1, this.linkFull ? layout.tiles.length : dirty.length);
      const guess = typical * (expected - 1) + spacing(typical, this.ambientGap);
      painted = this.linkPaint(runtime, now + typical, guess);
      moves ||= painted.settling;
      idles ||= painted.ambient;
      dirty = runtime.dirty(painted.frame);

      // One that words are waiting on, if there is one.
      const waiting = turn(dirty);
      const held = turn(stale).filter((said) => !free.includes(said)).flatMap((said) => under(said, dirty));
      let tile = waiting.length > 0 ? this.choose(held.length > 0 ? held : waiting, now) : null;
      let ahead = typical;
      let horizon = guess;
      if (tile && (painted.moving || painted.snapped)) {
        // Now the tile is known, so is its cost, and so is how long the rest
        // will take. If that is not what was guessed, paint again for it.
        ahead = runtime.predict(tile);
        horizon = spacing(ahead, this.ambientGap);
        for (const other of dirty) if (other !== tile) horizon += runtime.predict(other);
        if (Math.abs(ahead - typical) > 25 || Math.abs(horizon - guess) > 25) {
          const id = tile.id;
          painted = this.linkPaint(runtime, now + ahead, horizon);
          dirty = runtime.dirty(painted.frame);
          tile = dirty.find((t) => t.id === id) ?? null;
        }
      }
      this.linkFull = false;
      if (ambient && this.tileCredit < 0) {
        this.tileCredit = dirty.length;
        if (dirty.length > 0) this.ambientAfter = now + dirty.length * this.ambientGap;
      }
      if (tile) {
        note(true);
        this.sentRound.add(tile.name);
        this.wordsRunning = 0;
        this.flowing = null;
        this.waitingSince.delete(tile.id);
        if (ambient) { this.tileCredit--; this.ambientTileSentAt = now; }
        // A picture sent on the strength of an announced change counts against the ration.
        else if (this.owedByWake) { this.ambientAfter = now + this.ambientGap; this.ambientTileSentAt = now; }
        this.lastLinkFrame = {
          tile: tile.name, text: false, ahead, horizon, outstanding: this.linkOutstanding,
          moving: painted.moving, snapped: painted.snapped
        };
        void runtime.send(tile);
        return;
      }
      if (dirty.length === 0) this.waitingSince.clear();
    } else if (ambient && this.tileCredit < 0) {
      this.tileCredit = 0;
    }

    // Nothing that may go now: either all is as it should be, or what is left
    // is waiting for its ration, or for a picture to go first.
    note(false);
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

    // With glasses attached and nobody watching a preview, the only paints
    // worth doing are the ones the link can carry.
    const linked = this.isLinked;
    if (!linked || this.onPaint) this.previewTick();
    if (linked) this.pump();
  };

  private previewTick(): void {
    const now = performance.now();
    // A hair of tolerance: a timer that fires a fraction early should paint,
    // not wait a whole further interval.
    if (now - this.lastPaint < this.interval - 1) return;

    const animating = this.screen.animated === true || this.transition !== null || this.moving || this.now >= this.wakeAt;
    if (!this.dirty && !animating) return;

    const delta = now - this.lastPaint;
    this.lastPaint = now;
    this.fps = this.fps === 0 ? 1000 / delta : this.fps * 0.9 + (1000 / delta) * 0.1;
    this.dirty = false;
    this.paint();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.started = this.clock();
    this.enteredAt = 0;
    this.lastPaint = performance.now() - this.interval;
    this.screen.onEnter?.(this);
    this.applyLayout();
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
    if (this.runtime) this.runtime.onIdle = undefined;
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
