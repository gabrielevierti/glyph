// The Even SDK is imported for its types only. Its bridge is looked up when
// `start()` needs it and no bridge was supplied; everything sent to it is
// plain data, which the SDK accepts as readily as its own classes. That keeps
// this module — and everything built on it, the simulated glasses included —
// loadable where the SDK is not installed.
import type { EvenAppBridge } from "@evenrealities/even_hub_sdk";

import { MAX_IMAGE_CONTAINERS, TILE_QUADRANTS, blankTileHash, sameLayout, validateLayout } from "./frame.js";
import { LINKS, LinkEstimator, lz4Size, textCost, type LinkProfile } from "./link.js";
import type { BridgeLike } from "./simulate.js";
import type { CanvasFactory, Frame, SaidText, TextSlot, Tile, TileLayout } from "./types.js";

export type GlyphInputEvent =
  | { type: "tap" }
  | { type: "double-tap" }
  | { type: "scroll-up" }
  | { type: "scroll-down" }
  /** A press held on the temple. Reported by Even Hub SDK 0.0.14 and later. */
  | { type: "long-press" }
  /**
   * A tap on a list the glasses draw (`Screen.list`): the row that was in
   * focus. The glasses move the focus themselves and say nothing about it
   * until this.
   */
  | { type: "select"; index: number }
  /** The app came back to the foreground on the glasses. The runtime repaints. */
  | { type: "foreground-enter" }
  /** The app left the foreground. Nothing drawn now will be seen. */
  | { type: "foreground-exit" };

/**
 * Event type codes from the Even Hub bridge (`OsEventTypeList`). The SDK
 * reports them as bare numbers; naming them here is the difference between
 * reading this function and guessing at it.
 *
 * `click` is 0, and a protobuf default is omitted on the wire — so a click
 * routinely arrives with `eventType` *undefined*. Everything else from 6 up
 * (abnormal exit, system exit, IMU reports, the release of a long press) is
 * not input at all.
 */
const EVENT = {
  click: 0, scrollUp: 1, scrollDown: 2, doubleTap: 3,
  foregroundEnter: 4, foregroundExit: 5, longPress: 9
} as const;

/**
 * Translate one bridge event code. Returns null for codes that are not input —
 * an earlier version mapped *every* unrecognised system event to a tap, so
 * re-entering the app, an IMU sample or an exit notice all advanced the screen.
 */
export function inputFromEventType(code: number | undefined | null): GlyphInputEvent | null {
  switch (code) {
    case undefined:
    case null:
    case EVENT.click: return { type: "tap" };
    case EVENT.scrollUp: return { type: "scroll-up" };
    case EVENT.scrollDown: return { type: "scroll-down" };
    case EVENT.doubleTap: return { type: "double-tap" };
    case EVENT.longPress: return { type: "long-press" };
    case EVENT.foregroundEnter: return { type: "foreground-enter" };
    case EVENT.foregroundExit: return { type: "foreground-exit" };
    default: return null;
  }
}

export interface RuntimeState {
  connected: boolean;
  message: string;
}

/**
 * What the transport actually cost.
 *
 * Bytes per second is half the story. What caps the frame rate is the round
 * trip for one image-container update, most of which is a fixed price paid
 * whatever the tile holds. `link` is that price as measured on this
 * connection; `npm run bench` puts it on the glasses.
 */
export interface TransportStats {
  /** Tiles handed to the bridge and accepted since the last reset. */
  sent: number;
  /** Tiles that were superseded by a newer frame before they went out. */
  dropped: number;
  /** Updates the bridge refused or that threw. */
  failed: number;
  /** Times the page was rebuilt for a new layout. */
  rebuilds: number;
  /** Text-container updates sent. */
  texts: number;
  /** Packed Gray4 bytes of the tiles sent. */
  bytes: number;
  /** Those bytes after LZ4 — what Glyph expects to have crossed the link. */
  wireBytes: number;
  /** Bytes actually handed to the bridge: PNG, or packed Gray4 if that is the format. */
  encodedBytes: number;
  /** Per-tile round trip, milliseconds. */
  p50: number;
  p95: number;
  last: number;
  /** Tile updates per second, averaged over the sample window. */
  rate: number;
  /** The link as measured so far: fixed cost per image update, bytes per second, and what a text update has been taking. */
  link: LinkProfile;
}

export interface GlyphRuntimeOptions {
  /** The layout of the first page. Default: four quadrants. */
  tileLayout?: TileLayout;
  /** What the first page's text slots say. Text sent with the page costs no update of its own. */
  texts?: SaidText[];
  debug?: boolean;
  /** How long to wait for the Even Hub bridge before giving up. */
  timeoutMs?: number;
  /** Send every tile every frame instead of only the changed ones. */
  disableDiffing?: boolean;
  createCanvas?: CanvasFactory;
  /**
   * A bridge you already hold. Apps that call `waitForEvenAppBridge()`
   * themselves (for storage, audio, device info) pass it here instead of
   * waiting twice; tests and the preview pass `SimulatedGlasses.bridge`.
   */
  bridge?: EvenAppBridge | BridgeLike;
  /**
   * How a tile is handed to the host. `png` is what every G2 app in the wild
   * sends and is the default. `gray4` hands over the packed pixels as they
   * are — the SDK and the official simulator accept that, and it saves the
   * phone an encode and a decode per tile, but it has not been confirmed on
   * glasses from here, so it is opt-in.
   */
  imageFormat?: "png" | "gray4";
  /** What to assume about the link before any update has been timed. Default `LINKS.g2`. */
  link?: LinkProfile;
  /** Milliseconds, for timing updates. Defaults to `performance.now()`. */
  clock?: () => number;
}

/** What the bridge answers, spelled out here so the SDK's enums need not be loaded to read them. */
const PAGE_CREATED = 0;
const PAGE_RESULTS = ["success", "invalid", "oversize", "outOfMemory"];
const IMAGE_ACCEPTED = "success";

interface PageSpec {
  containerTotalNum: number;
  textObject: Array<Record<string, string | number>>;
  imageObject: Array<Record<string, string | number>>;
  listObject?: Array<Record<string, unknown>>;
}

/** Container ids: 1 is the input layer, 2 a list, tiles carry their own (10 and up), text slots follow from here. */
const LIST_ID = 2;
const TEXT_ID = 30;
/** What an empty text container holds. The host is not happy with nothing at all. */
const BLANK = " ";
const PAGE_TEXT_LIMIT = 1000;
const UPDATE_TEXT_LIMIT = 2000;

const brightnessOf = (value: number | undefined): number => Math.min(4, Math.max(0, Math.round(value ?? 4)));
const contentOf = (value: string | undefined, limit: number): string => {
  const text = value === undefined || value === "" ? BLANK : value;
  return text.length > limit ? text.slice(0, limit) : text;
};

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); }
    );
  });
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return sorted[index];
}

/** A tile with its pixel data detached from the frame's reusable buffers. */
type DetachedTile = Tile;

/** Encoder scratch for one tile size. */
interface Encoder { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; image: ImageData; }

const detach = (tile: Tile): DetachedTile => ({ ...tile, pixels: Uint8Array.from(tile.pixels) });

/**
 * Transport. Turns resolved frames into image-container updates.
 *
 * The link carries one update at a time and each costs about 150 ms before a
 * pixel moves, so the questions that matter are *which* tile goes next and
 * *what* it should show by the time it lands. The runtime answers the first
 * half and leaves the second to whoever is painting:
 *
 *   - `dirty(frame)` says which tiles the glasses are not showing;
 *   - `predict(tile)` says how long one would take, from the link as measured;
 *   - `send(tile)` puts one on the link;
 *   - `busy` and `onIdle` say when the link is free for another.
 *
 * `GlyphApp` drives those: it paints only when the link is free, paints the
 * moment the tile will arrive rather than the moment it leaves, and so never
 * sends a frame that is already out of date. `render(frame)` is the older,
 * simpler way in — hand over whole frames and let the newest win — and is
 * still here for a loop that wants nothing more.
 *
 * Four things hold either way.
 *
 * Only tiles whose contents actually changed are sent, and a tile with nothing
 * in it is never sent to a container that is already empty.
 *
 * Nothing queues. A display has no use for a stale frame; whatever is waiting
 * when a newer one arrives is counted and dropped.
 *
 * Calls to the bridge are strictly one at a time — image updates, and the page
 * rebuild that a change of layout needs — because the host does not take them
 * any other way.
 *
 * "Changed" is judged against what the glasses will be showing once the write
 * in flight lands, not against what they showed before it started. Comparing
 * against the last *acknowledged* tile alone has a hole: paint A changes a
 * tile, paint B changes it back while A is still on the wire, B looks clean
 * against the acknowledged state and is skipped — and the glasses keep showing
 * A until something else happens to repaint that tile. On a static screen,
 * that is forever.
 */
export class GlyphRuntime {
  private bridge: BridgeLike | null = null;
  private readonly suppliedBridge: BridgeLike | null;
  private started = false;
  private starting: Promise<void> | null = null;
  private listener: (() => void) | null = null;
  private onState?: (state: RuntimeState) => void;
  private readonly debug: boolean;
  private readonly timeoutMs: number;
  private readonly diffing: boolean;
  private readonly makeCanvas: CanvasFactory;
  private readonly imageFormat: "png" | "gray4";
  private readonly clock: () => number;

  /** The layout the glasses should have, and the one they do. */
  private wanted: TileLayout;
  private page: TileLayout | null = null;
  /** Per container: the hash of what the glasses show. */
  private shown = new Map<number, number>();
  /** The image update on the link right now. */
  private flying: { id: number; hash: number } | null = null;
  /** Per text slot: what the glasses show, and what is on its way to them. */
  private shownText = new Map<string, { content: string; brightness: number }>();
  private flyingText: { name: string; content: string; brightness: number } | null = null;
  /** What the text slots should say when the page is next built. */
  private pageTexts: SaidText[];
  private typicalText: number;
  /** What the last update of each text slot took. */
  private readonly textTook = new Map<string, number>();
  /** When each text slot's words last changed on the glasses. */
  private readonly textLandedAt = new Map<string, number>();
  /** Everything in flight, chained: image updates and rebuilds take turns. */
  private working: Promise<void> | null = null;
  private encoding: Promise<unknown> | null = null;

  private pending: DetachedTile[] | null = null;
  private draining: Promise<void> | null = null;
  /** Bumped by stop(), so work from a previous session cannot keep writing. */
  private session = 0;
  private encoders = new Map<string, Encoder>();

  private readonly estimator: LinkEstimator;
  private typical: number;
  private durations: number[] = [];
  private sampleStart = 0;
  private counters = { sent: 0, dropped: 0, failed: 0, rebuilds: 0, texts: 0, bytes: 0, wireBytes: 0, encodedBytes: 0 };
  private failedAt = -Infinity;

  /** Tiles sent on the most recent flush — useful for a stats readout. */
  lastTilesSent = 0;

  /**
   * Called each time the link falls idle: the update in flight has landed and
   * nothing else is waiting. This is the moment to paint the next one.
   */
  onIdle?: () => void;

  constructor(options: GlyphRuntimeOptions = {}) {
    this.wanted = options.tileLayout ?? TILE_QUADRANTS;
    const problems = validateLayout(this.wanted);
    if (problems.length > 0) {
      throw new Error(`Glyph: invalid tile layout "${this.wanted.name}":\n  ${problems.join("\n  ")}`);
    }
    this.debug = options.debug ?? false;
    this.timeoutMs = options.timeoutMs ?? 12000;
    this.diffing = !options.disableDiffing;
    this.suppliedBridge = (options.bridge as BridgeLike | undefined) ?? null;
    this.imageFormat = options.imageFormat ?? "png";
    this.clock = options.clock ?? now;
    this.estimator = new LinkEstimator(options.link ?? LINKS.g2);
    this.typical = this.estimator.predict(400);
    this.typicalText = (options.link ?? LINKS.g2).textMs;
    this.pageTexts = options.texts ?? [];
    this.makeCanvas = options.createCanvas ?? ((w, h) => {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      return c;
    });
  }

  get isConnected(): boolean { return this.started; }

  /** The layout the glasses have been asked for. */
  get tileLayout(): TileLayout { return this.wanted; }

  /** Is something on the link — an image update, or a page rebuild? */
  get busy(): boolean { return this.working !== null; }

  /**
   * Has an update failed in the last quarter of a second? Whoever is driving
   * the link should hold off rather than retry at once: a refused update is
   * usually refused again, and a tight loop of them helps nobody.
   */
  get cooling(): boolean { return this.clock() - this.failedAt < 250; }

  /** What an image update has been taking lately, in ms. A guess to paint ahead by before the tile is known. */
  get typicalMs(): number { return this.typical; }

  /** What a text update has been taking lately, in ms. */
  get typicalTextMs(): number { return this.typicalText; }

  /**
   * How long a text update of this slot is likely to take: what its last one
   * took, or, before there has been one, what the link's model says for a
   * container of its size. The glasses redraw the whole of a slot whatever
   * changed in it, so a large one — a page of reading — takes half as long
   * again as a line.
   */
  predictText(said: Pick<SaidText, "name">): number {
    const slot = this.page?.texts?.find((entry) => entry.name === said.name);
    const modelled = textCost(this.estimator.profile, slot ? slot.width * slot.height : 0);
    return this.textTook.get(said.name) ?? Math.max(this.typicalText, modelled);
  }

  /** The link as measured so far. */
  get link(): LinkProfile { return this.estimator.profile; }

  /** What a text slot is showing on the glasses now — not counting an update still on its way. Undefined if that is not known. */
  showing(name: string): string | undefined { return this.shownText.get(name)?.content; }

  /** Milliseconds since a text slot's words last changed on the glasses: an update landed, or the page was built. */
  sinceText(name: string): number { return this.clock() - (this.textLandedAt.get(name) ?? -Infinity); }

  setOnStateChange(cb: (state: RuntimeState) => void): void { this.onState = cb; }
  private emit(state: RuntimeState): void { this.onState?.(state); }

  /** Connect and create the page. Safe to call twice: the second call joins the first. */
  start(): Promise<void> {
    if (this.started) return Promise.resolve();
    if (!this.starting) {
      const attempt = this.connect().finally(() => {
        if (this.starting === attempt) this.starting = null;
      });
      this.starting = attempt;
    }
    return this.starting;
  }

  /**
   * The containers of a page: one text container at the back to receive
   * input, then the tiles in their stacking order. Even's guidance for an app
   * that draws everything itself is exactly this — a full-screen text
   * container holding a single space, behind the images.
   *
   * Exactly one container on a page takes its input. Where the page has
   * something the glasses move themselves — a list, a text slot that scrolls
   * — that container takes it, because that is how the glasses know what to
   * move, and the layer at the back is left out.
   */
  private pageSpec(layout: TileLayout, said: readonly SaidText[]): PageSpec {
    const ordered = [...layout.tiles].sort((a, b) => a.zOrder - b.zOrder);
    const images = layout.tiles.map((t) => ({
      xPosition: t.x,
      yPosition: t.y,
      width: t.width,
      height: t.height,
      containerID: t.id,
      containerName: t.name,
      zOrderIndex: 2 + ordered.indexOf(t)
    }));
    const eventLayer = {
      xPosition: 0, yPosition: 0, width: 576, height: 288,
      borderWidth: 0, paddingLength: 0,
      containerID: 1, containerName: "events",
      content: " ", isEventCapture: 1, zOrderIndex: 1
    };
    const list = layout.list;
    const scrolling = list ? undefined : (layout.texts ?? []).find((slot) => slot.scroll);
    const lists = list ? [{
      xPosition: list.x, yPosition: list.y, width: list.width, height: list.height,
      borderWidth: list.border ?? 0, borderColor: list.borderColor ?? 15, borderRadius: list.radius ?? 0,
      paddingLength: list.padding ?? 0,
      containerID: LIST_ID, containerName: list.name,
      isEventCapture: 1, zOrderIndex: 2 + images.length,
      itemContainer: {
        itemCount: list.items.length,
        itemWidth: list.itemWidth ?? list.width - 2 * ((list.border ?? 0) + (list.padding ?? 0)),
        isItemSelectBorderEn: (list.focusBox ?? true) ? 1 : 0,
        itemName: [...list.items]
      }
    }] : [];
    // Text slots sit in front of every tile, with what they are to say already
    // in them: words that arrive with the page cost no update of their own.
    const texts = (layout.texts ?? []).map((slot, index) => {
      const wanted = said.find((entry) => entry.name === slot.name);
      return {
        xPosition: slot.x, yPosition: slot.y, width: slot.width, height: slot.height,
        borderWidth: slot.border ?? 0, borderColor: slot.borderColor ?? 15, borderRadius: slot.radius ?? 0,
        paddingLength: slot.padding ?? 0,
        containerID: TEXT_ID + index, containerName: slot.name,
        content: contentOf(wanted?.content, PAGE_TEXT_LIMIT), textColor: brightnessOf(wanted?.brightness),
        isEventCapture: slot === scrolling ? 1 : 0, zOrderIndex: 2 + images.length + lists.length + index
      };
    });
    const others = list || scrolling ? texts : [eventLayer, ...texts];
    return {
      containerTotalNum: images.length + others.length + lists.length,
      textObject: others, imageObject: images,
      ...(lists.length > 0 ? { listObject: lists } : {})
    };
  }

  private async connect(): Promise<void> {
    const session = this.session;
    this.emit({ connected: false, message: "Waiting for Even Hub bridge…" });

    let bridge: BridgeLike;
    try {
      bridge = this.suppliedBridge ?? await withTimeout(
        import("@evenrealities/even_hub_sdk").then((sdk) => sdk.waitForEvenAppBridge()),
        this.timeoutMs, "Bridge timeout"
      ) as unknown as BridgeLike;
    } catch (error) {
      const message = `No G2 bridge available (${error instanceof Error ? error.message : error})`;
      this.emit({ connected: false, message });
      throw new Error(message);
    }
    if (session !== this.session) throw new Error("Glyph: runtime stopped while connecting.");

    const layout = this.wanted;
    const spec = this.pageSpec(layout, this.pageTexts);
    const result: unknown = await bridge.createStartUpPageContainer(spec);
    if (session !== this.session) throw new Error("Glyph: runtime stopped while connecting.");

    if (result !== PAGE_CREATED) {
      // The start-up page can be created once. If the host already has one —
      // the page was reloaded while the app stayed open, or a runtime was
      // stopped and another started — it says no, and the way in is to
      // rebuild the page that is there.
      let rebuilt = false;
      try { rebuilt = (await bridge.rebuildPageContainer(spec)) === true; } catch { /* the first answer stands */ }
      if (session !== this.session) throw new Error("Glyph: runtime stopped while connecting.");
      if (!rebuilt) {
        const message =
          `createStartUpPageContainer failed: ${PAGE_RESULTS[result as number] ?? String(result)}. ` +
          `Sent ${layout.tiles.length} image containers (the limit is ${MAX_IMAGE_CONTAINERS}, each at most 288×144), ` +
          `${layout.texts?.length ?? 0} text containers and one input layer.`;
        this.emit({ connected: false, message });
        throw new Error(message);
      }
    }

    this.bridge = bridge;
    this.started = true;
    this.adopt(layout, spec);
    this.resetStats();
    this.emit({ connected: true, message: `Connected · ${layout.tiles.length} ${layout.tiles.length === 1 ? "tile" : "tiles"}` });
    // The layout may have been changed while the page was being created.
    if (!sameLayout(this.wanted, layout)) void this.rebuild();
  }

  /** The glasses now have this page: every image container empty, every text slot saying what the page said. */
  private adopt(layout: TileLayout, spec: PageSpec): void {
    this.page = layout;
    this.shown.clear();
    for (const t of layout.tiles) this.shown.set(t.id, blankTileHash((t.width * t.height) >> 1));
    this.flying = null;
    this.shownText.clear();
    for (const text of spec.textObject) {
      if (text.containerID === 1) continue;
      this.shownText.set(String(text.containerName), { content: String(text.content), brightness: Number(text.textColor) });
      this.textLandedAt.set(String(text.containerName), this.clock());
    }
    this.flyingText = null;
  }

  /**
   * Put the glasses on a different layout. The page is rebuilt — one call, and
   * every image container starts empty again — as soon as the link is free.
   * Nothing can be sent in between, so `busy` is true until it is done.
   *
   * `texts` is what the new page's text slots should say. It travels with the
   * rebuild, so the words of a new screen are there the moment the page is.
   */
  setLayout(layout: TileLayout, texts?: readonly SaidText[]): Promise<void> {
    if (texts) this.pageTexts = [...texts];
    if (!sameLayout(layout, this.wanted)) {
      const problems = validateLayout(layout);
      if (problems.length > 0) {
        throw new Error(`Glyph: invalid tile layout "${layout.name}":\n  ${problems.join("\n  ")}`);
      }
    }
    this.wanted = layout;
    if (!this.started || (this.page && sameLayout(this.page, layout))) return Promise.resolve();
    return this.rebuild();
  }

  private rebuild(): Promise<void> {
    const session = this.session;
    return this.exclusive(async () => {
      const bridge = this.bridge;
      const target = this.wanted;
      if (!bridge || session !== this.session || (this.page && sameLayout(this.page, target))) return;
      // Anything queued was cut to the old layout.
      if (this.pending) { this.counters.dropped += this.pending.length; this.pending = null; }
      let ok = false;
      const spec = this.pageSpec(target, this.pageTexts);
      try {
        ok = await bridge.rebuildPageContainer(spec);
      } catch (error) {
        if (this.debug) console.warn("Glyph: rebuildPageContainer threw", error);
      }
      if (session !== this.session) return;
      if (ok) {
        this.adopt(target, spec);
        this.counters.rebuilds++;
        this.emit({ connected: true, message: `Connected · ${target.name} · ${target.tiles.length} ${target.tiles.length === 1 ? "tile" : "tiles"}` });
      } else {
        this.failedAt = this.clock();
        this.counters.failed++;
        // Keep showing what is there rather than chase a layout the glasses refused.
        if (this.page) this.wanted = this.page;
        this.emit({ connected: true, message: `Layout "${target.name}" was refused; staying on "${this.page?.name ?? "none"}"` });
      }
    });
  }

  /** Run one bridge job after whatever is in flight, and say when the link is free. */
  private exclusive(job: () => Promise<void>): Promise<void> {
    const run = (this.working ?? Promise.resolve()).then(job);
    const tracked: Promise<void> = run.catch(() => undefined).finally(() => {
      if (this.working !== tracked) return;
      this.working = null;
      if (this.started) this.onIdle?.();
    });
    this.working = tracked;
    return run;
  }

  /** Forget what was sent, so the next frame is a full repaint. */
  invalidate(): void { this.shown.clear(); this.shownText.clear(); }

  // ── pulling ────────────────────────────────────────────────────────────────

  private differs(tile: Pick<Tile, "id" | "hash">): boolean {
    if (!this.diffing) return true;
    const known = this.flying?.id === tile.id ? this.flying.hash : this.shown.get(tile.id);
    return known !== tile.hash;
  }

  /**
   * The tiles of this frame the glasses are not showing — nor will be, once
   * the update in flight has landed. Empty while a layout change is pending,
   * because nothing cut to the new layout can be sent until the page exists.
   */
  dirty(frame: Frame): Tile[] {
    if (!this.started) return [];
    // A frame cut for another layout says nothing about this page's tiles.
    // Asking does not change the page: that is `setLayout`'s to do, with the
    // words the new page should start with.
    if (frame.layout && !sameLayout(frame.layout, this.wanted)) return [];
    if (!this.page || !sameLayout(this.page, this.wanted)) return [];
    return frame.tiles.filter((tile) => this.differs(tile));
  }

  /** How long this tile would take to send, in ms, on the link as measured so far. */
  predict(tile: Pick<Tile, "pixels">): number {
    return this.estimator.predict(lz4Size(tile.pixels));
  }

  /**
   * Put one tile on the link. Resolves true once the glasses have accepted it.
   * The pixels are copied, so the frame they came from can be repainted at
   * once. If something is already in flight the tile waits its turn — but the
   * point of `busy` is not to get into that position.
   */
  send(tile: Tile): Promise<boolean> {
    if (!this.started || !this.bridge) return Promise.resolve(false);
    const copy = detach(tile);
    if (!this.flying) this.flying = { id: copy.id, hash: copy.hash };
    const session = this.session;
    let accepted = false;
    return this.exclusive(async () => {
      const bridge = this.bridge;
      const slot = this.page?.tiles.find((t) => t.id === copy.id);
      // Stopped, or the page changed under this tile while it waited.
      if (!bridge || session !== this.session || !slot
        || slot.width !== copy.rect.width || slot.height !== copy.rect.height
        || slot.x !== copy.rect.x || slot.y !== copy.rect.y) {
        if (this.flying?.id === copy.id) this.flying = null;
        return;
      }
      this.flying = { id: copy.id, hash: copy.hash };
      const startedAt = this.clock();
      const wire = lz4Size(copy.pixels);
      try {
        let data: Uint8Array = copy.pixels;
        if (this.imageFormat === "png") {
          const encode = this.encodeTile(copy.pixels, copy.rect.width, copy.rect.height);
          this.encoding = encode;
          try { data = await encode; } finally { if (this.encoding === encode) this.encoding = null; }
          if (session !== this.session) return;
        }
        const result: unknown = await bridge.updateImageRawData(
          { containerID: copy.id, containerName: copy.name, imageData: data }
        );
        if (session !== this.session) return;
        if (result === IMAGE_ACCEPTED) {
          accepted = true;
          // Only if the page is still the one this tile was cut to.
          if (this.page?.tiles.includes(slot)) this.shown.set(copy.id, copy.hash);
          this.counters.sent++;
          this.counters.bytes += copy.pixels.length;
          this.counters.wireBytes += wire;
          this.counters.encodedBytes += data.length;
          const took = this.clock() - startedAt;
          this.estimator.observe(wire, took);
          this.typical = this.typical * 0.6 + took * 0.4;
        } else {
          this.shown.delete(copy.id);
          this.counters.failed++;
          this.failedAt = this.clock();
          if (this.debug) {
            console.warn(`Glyph: tile ${copy.name} update failed (${String(result)})`);
          }
        }
      } catch (error) {
        if (session !== this.session) return;
        this.shown.delete(copy.id);
        this.counters.failed++;
        this.failedAt = this.clock();
        if (this.debug) console.warn(`Glyph: tile ${copy.name} threw`, error);
      } finally {
        if (session === this.session) {
          if (this.flying?.id === copy.id && this.flying.hash === copy.hash) this.flying = null;
          this.record(this.clock() - startedAt);
        }
      }
    }).then(() => accepted, () => false);
  }

  // ── text ───────────────────────────────────────────────────────────────────

  /**
   * The text slots that are not saying what this frame wants them to — nor
   * will be, once the update in flight has landed. A slot the frame does not
   * mention should be blank.
   */
  dirtyTexts(frame: Frame): SaidText[] {
    if (!this.started || !this.page || !sameLayout(this.page, this.wanted)) return [];
    if (frame.layout && !sameLayout(frame.layout, this.wanted)) return [];
    const out: SaidText[] = [];
    for (const slot of this.page.texts ?? []) {
      const said = frame.texts?.find((entry) => entry.name === slot.name);
      const content = contentOf(said?.content, UPDATE_TEXT_LIMIT);
      const brightness = brightnessOf(said?.brightness);
      const known = this.flyingText?.name === slot.name ? this.flyingText : this.shownText.get(slot.name);
      if (!known || known.content !== content || known.brightness !== brightness) out.push({ name: slot.name, content, brightness });
    }
    return out;
  }

  /**
   * Change what one text slot says. About 60 ms on a G2 and the redrawing of
   * the slot, whatever it says — a third of the cheapest image update.
   * Resolves true once accepted.
   */
  sendText(said: SaidText): Promise<boolean> {
    if (!this.started || !this.bridge) return Promise.resolve(false);
    const content = contentOf(said.content, UPDATE_TEXT_LIMIT);
    const brightness = brightnessOf(said.brightness);
    if (!this.flyingText) this.flyingText = { name: said.name, content, brightness };
    const session = this.session;
    let accepted = false;
    return this.exclusive(async () => {
      const bridge = this.bridge;
      const index = this.page?.texts?.findIndex((slot: TextSlot) => slot.name === said.name) ?? -1;
      if (!bridge || session !== this.session || index < 0) {
        if (this.flyingText?.name === said.name) this.flyingText = null;
        return;
      }
      this.flyingText = { name: said.name, content, brightness };
      const startedAt = this.clock();
      try {
        const ok = await bridge.textContainerUpgrade({
          containerID: TEXT_ID + index, containerName: said.name, content, textColor: brightness
        });
        if (session !== this.session) return;
        if (ok) {
          accepted = true;
          this.shownText.set(said.name, { content, brightness });
          this.textLandedAt.set(said.name, this.clock());
          this.counters.texts++;
          const took = this.clock() - startedAt;
          this.textTook.set(said.name, took);
          this.typicalText = this.typicalText * 0.6 + took * 0.4;
        } else {
          this.shownText.delete(said.name);
          this.counters.failed++;
          this.failedAt = this.clock();
          if (this.debug) console.warn(`Glyph: text slot "${said.name}" update was refused`);
        }
      } catch (error) {
        if (session !== this.session) return;
        this.shownText.delete(said.name);
        this.counters.failed++;
        this.failedAt = this.clock();
        if (this.debug) console.warn(`Glyph: text slot "${said.name}" threw`, error);
      } finally {
        if (session === this.session && this.flyingText?.name === said.name) this.flyingText = null;
      }
    }).then(() => accepted, () => false);
  }

  /**
   * Resolves once the runtime is not in the middle of encoding a tile. For
   * stepping time by hand: after this, an update in flight has reached the
   * bridge, and its landing is the bridge's to decide.
   */
  async whenQuiet(): Promise<void> {
    while (this.encoding) { try { await this.encoding; } catch { /* reported by send() */ } }
  }

  // ── pushing ────────────────────────────────────────────────────────────────

  /**
   * Queue a frame. Resolves once the transport has drained past it — but the
   * frame itself may have been superseded and never sent, which is the point.
   */
  async render(frame: Frame): Promise<void> {
    if (!this.bridge || !this.started) return;
    if (frame.layout && !sameLayout(frame.layout, this.wanted)) void this.setLayout(frame.layout, frame.texts);

    if (this.pending) {
      this.counters.dropped += this.pending.length;
      this.pending = null;
    }
    // Cut to a layout the glasses do not have yet: there will be another.
    if (!this.page || !sameLayout(this.page, this.wanted)) return;

    // Words first; each waits its turn on the link behind whatever is on it.
    for (const said of this.dirtyTexts(frame)) void this.sendText(said);

    const dirty = frame.tiles.filter((tile) => this.differs(tile));
    if (dirty.length === 0) {
      if (!this.draining) this.lastTilesSent = 0;
      return;
    }

    // Copy now: the frame's buffers are reused on the next paint.
    this.pending = dirty.map(detach);

    if (!this.draining) {
      const task = this.drain(this.session);
      this.draining = task;
      void task.catch(() => undefined).finally(() => {
        if (this.draining === task) this.draining = null;
      });
    }
    await this.draining;
  }

  private async drain(session: number): Promise<void> {
    const live = (): boolean => session === this.session && this.started && this.bridge !== null;

    while (this.pending && live()) {
      const batch = this.pending;
      this.pending = null;
      let sentNow = 0;

      for (let i = 0; i < batch.length; i++) {
        if (!live()) return;                         // stop() while draining
        // A newer frame is waiting. The rest of this one is already history:
        // send none of it, or a tile the new frame thought was clean would be
        // overwritten with what the old frame wanted.
        if (this.pending) { this.counters.dropped += batch.length - i; break; }
        const tile = batch[i];
        if (this.diffing && this.shown.get(tile.id) === tile.hash) continue;
        if (await this.send(tile)) sentNow++;
      }
      this.lastTilesSent = sentNow;
    }
  }

  // ── stats ────────────────────────────────────────────────────────────────

  private record(ms: number): void {
    this.durations.push(ms);
    if (this.durations.length > 256) this.durations.shift();
  }

  resetStats(): void {
    this.durations = [];
    this.counters = { sent: 0, dropped: 0, failed: 0, rebuilds: 0, texts: 0, bytes: 0, wireBytes: 0, encodedBytes: 0 };
    this.sampleStart = this.clock();
  }

  get stats(): TransportStats {
    const sorted = [...this.durations].sort((a, b) => a - b);
    const elapsed = Math.max(1, this.clock() - this.sampleStart) / 1000;
    return {
      ...this.counters,
      p50: percentile(sorted, 0.5),
      p95: percentile(sorted, 0.95),
      last: this.durations[this.durations.length - 1] ?? 0,
      rate: this.counters.sent / elapsed,
      link: { ...this.estimator.profile, textMs: this.typicalText }
    };
  }

  // ── input ────────────────────────────────────────────────────────────────

  /**
   * Subscribe to input. Taps, double taps, long presses and scrolls arrive as
   * they happen; `foreground-enter` also forgets what was sent, because a page
   * that was away may not be showing what it showed when it left.
   *
   * On a page with something the glasses move themselves, they keep the
   * swipes that move it. A text slot that scrolls passes on only the swipe
   * that finds it already at its top (`scroll-up`) or its end (`scroll-down`);
   * a list passes on none, and a tap on it arrives as `select`.
   */
  onInput(handler: (event: GlyphInputEvent) => void): () => void {
    if (!this.bridge) throw new Error("Glyph: call start() before onInput().");
    this.listener?.();
    const unsubscribe = this.bridge.onEvenHubEvent((event) => {
      // A press on a list the glasses draw is a choice: the row that was in
      // focus, which only the glasses knew until now. A host leaves a zero
      // out, so no index at all is the first row.
      const rows = this.page?.list?.items.length ?? 0;
      const pressed = event.listEvent;
      if (pressed && rows > 0 && (pressed.eventType === undefined || pressed.eventType === null || pressed.eventType === EVENT.click)) {
        const index = Number(pressed.currentSelectItemIndex ?? 0);
        handler({ type: "select", index: Number.isFinite(index) ? Math.min(rows - 1, Math.max(0, Math.round(index))) : 0 });
        return;
      }
      // One physical gesture is reported through exactly one of these, and
      // which one depends on the host (glasses, ring, simulator).
      const source = event.sysEvent ?? event.textEvent ?? event.listEvent;
      if (!source) return;
      const input = inputFromEventType(source.eventType);
      if (!input) return;
      if (input.type === "foreground-enter") this.invalidate();
      handler(input);
    });
    this.listener = unsubscribe;
    return unsubscribe;
  }

  async stop(): Promise<void> {
    this.session++;
    this.listener?.();
    this.listener = null;
    this.bridge = null;
    this.started = false;
    this.starting = null;
    this.pending = null;
    this.draining = null;
    this.working = null;
    this.encoding = null;
    this.flying = null;
    this.flyingText = null;
    this.page = null;
    this.shown.clear();
    this.shownText.clear();
    for (const { canvas } of this.encoders.values()) { canvas.width = 0; canvas.height = 0; }
    this.encoders.clear();
    this.emit({ connected: false, message: "Disconnected" });
  }

  /**
   * The host accepts an encoded image, and PNG is the one every G2 app sends.
   * It converts it to 4-bit gray and compresses that for the link itself, so
   * the size of the PNG decides nothing — which is why the fast, barely
   * compressing encoder a canvas gives you is the right one.
   *
   * The encoding canvas and its ImageData are cached per tile size. Allocating
   * them per tile per frame is four canvases several times a second, which the
   * garbage collector notices even if you do not.
   */
  private async encodeTile(packed: Uint8Array, width: number, height: number): Promise<Uint8Array> {
    const { canvas, ctx, image } = this.encoderFor(width, height);
    const data = image.data;
    const count = width * height;
    for (let i = 0, j = 0; i < count; i++, j += 4) {
      const byte = packed[i >> 1];
      const v = ((i & 1) === 0 ? byte >> 4 : byte & 0x0f) * 17;
      data[j] = v; data[j + 1] = v; data[j + 2] = v; data[j + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Glyph: PNG encoding failed.");
    return new Uint8Array(await blob.arrayBuffer());
  }

  private encoderFor(width: number, height: number): Encoder {
    const key = `${width}x${height}`;
    const cached = this.encoders.get(key);
    if (cached) return cached;
    const canvas = this.makeCanvas(width, height);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Glyph: Canvas 2D unavailable for tile encoding.");
    const encoder: Encoder = { canvas, ctx, image: ctx.createImageData(width, height) };
    this.encoders.set(key, encoder);
    return encoder;
  }
}

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}
