import type { EvenAppBridge } from "@evenrealities/even_hub_sdk";
import { type LinkProfile } from "./link.js";
import type { BridgeLike } from "./simulate.js";
import type { CanvasFactory, Frame, SaidText, Tile, TileLayout } from "./types.js";
export type GlyphInputEvent = {
    type: "tap";
} | {
    type: "double-tap";
} | {
    type: "scroll-up";
} | {
    type: "scroll-down";
}
/** A press held on the temple. Reported by Even Hub SDK 0.0.14 and later. */
 | {
    type: "long-press";
}
/**
 * A tap on a list the glasses draw (`Screen.list`): the row that was in
 * focus. The glasses move the focus themselves and say nothing about it
 * until this.
 */
 | {
    type: "select";
    index: number;
}
/** The app came back to the foreground on the glasses. The runtime repaints. */
 | {
    type: "foreground-enter";
}
/** The app left the foreground. Nothing drawn now will be seen. */
 | {
    type: "foreground-exit";
};
/**
 * Translate one bridge event code. Returns null for codes that are not input —
 * an earlier version mapped *every* unrecognised system event to a tap, so
 * re-entering the app, an IMU sample or an exit notice all advanced the screen.
 */
export declare function inputFromEventType(code: number | undefined | null): GlyphInputEvent | null;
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
export declare class GlyphRuntime {
    private bridge;
    private readonly suppliedBridge;
    private started;
    private starting;
    private listener;
    private onState?;
    private readonly debug;
    private readonly timeoutMs;
    private readonly diffing;
    private readonly makeCanvas;
    private readonly imageFormat;
    private readonly clock;
    /** The layout the glasses should have, and the one they do. */
    private wanted;
    private page;
    /** Per container: the hash of what the glasses show. */
    private shown;
    /** The image update on the link right now. */
    private flying;
    /** Per text slot: what the glasses show, and what is on its way to them. */
    private shownText;
    private flyingText;
    /** What the text slots should say when the page is next built. */
    private pageTexts;
    private typicalText;
    /** What the last update of each text slot took. */
    private readonly textTook;
    /** When each text slot's words last changed on the glasses. */
    private readonly textLandedAt;
    /** Everything in flight, chained: image updates and rebuilds take turns. */
    private working;
    private encoding;
    private pending;
    private draining;
    /** Bumped by stop(), so work from a previous session cannot keep writing. */
    private session;
    private encoders;
    private readonly estimator;
    private typical;
    private durations;
    private sampleStart;
    private counters;
    private failedAt;
    /** Tiles sent on the most recent flush — useful for a stats readout. */
    lastTilesSent: number;
    /**
     * Called each time the link falls idle: the update in flight has landed and
     * nothing else is waiting. This is the moment to paint the next one.
     */
    onIdle?: () => void;
    constructor(options?: GlyphRuntimeOptions);
    get isConnected(): boolean;
    /** The layout the glasses have been asked for. */
    get tileLayout(): TileLayout;
    /** Is something on the link — an image update, or a page rebuild? */
    get busy(): boolean;
    /**
     * Has an update failed in the last quarter of a second? Whoever is driving
     * the link should hold off rather than retry at once: a refused update is
     * usually refused again, and a tight loop of them helps nobody.
     */
    get cooling(): boolean;
    /** What an image update has been taking lately, in ms. A guess to paint ahead by before the tile is known. */
    get typicalMs(): number;
    /** What a text update has been taking lately, in ms. */
    get typicalTextMs(): number;
    /**
     * How long a text update of this slot is likely to take: what its last one
     * took, or, before there has been one, what the link's model says for a
     * container of its size. The glasses redraw the whole of a slot whatever
     * changed in it, so a large one — a page of reading — takes half as long
     * again as a line.
     */
    predictText(said: Pick<SaidText, "name">): number;
    /** The link as measured so far. */
    get link(): LinkProfile;
    /** What a text slot is showing on the glasses now — not counting an update still on its way. Undefined if that is not known. */
    showing(name: string): string | undefined;
    /** Milliseconds since a text slot's words last changed on the glasses: an update landed, or the page was built. */
    sinceText(name: string): number;
    setOnStateChange(cb: (state: RuntimeState) => void): void;
    private emit;
    /** Connect and create the page. Safe to call twice: the second call joins the first. */
    start(): Promise<void>;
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
    private pageSpec;
    private connect;
    /** The glasses now have this page: every image container empty, every text slot saying what the page said. */
    private adopt;
    /**
     * Put the glasses on a different layout. The page is rebuilt — one call, and
     * every image container starts empty again — as soon as the link is free.
     * Nothing can be sent in between, so `busy` is true until it is done.
     *
     * `texts` is what the new page's text slots should say. It travels with the
     * rebuild, so the words of a new screen are there the moment the page is.
     */
    setLayout(layout: TileLayout, texts?: readonly SaidText[]): Promise<void>;
    private rebuild;
    /** Run one bridge job after whatever is in flight, and say when the link is free. */
    private exclusive;
    /** Forget what was sent, so the next frame is a full repaint. */
    invalidate(): void;
    private differs;
    /**
     * The tiles of this frame the glasses are not showing — nor will be, once
     * the update in flight has landed. Empty while a layout change is pending,
     * because nothing cut to the new layout can be sent until the page exists.
     */
    dirty(frame: Frame): Tile[];
    /** How long this tile would take to send, in ms, on the link as measured so far. */
    predict(tile: Pick<Tile, "pixels">): number;
    /**
     * Put one tile on the link. Resolves true once the glasses have accepted it.
     * The pixels are copied, so the frame they came from can be repainted at
     * once. If something is already in flight the tile waits its turn — but the
     * point of `busy` is not to get into that position.
     */
    send(tile: Tile): Promise<boolean>;
    /**
     * The text slots that are not saying what this frame wants them to — nor
     * will be, once the update in flight has landed. A slot the frame does not
     * mention should be blank.
     */
    dirtyTexts(frame: Frame): SaidText[];
    /**
     * Change what one text slot says. About 60 ms on a G2 and the redrawing of
     * the slot, whatever it says — a third of the cheapest image update.
     * Resolves true once accepted.
     */
    sendText(said: SaidText): Promise<boolean>;
    /**
     * Resolves once the runtime is not in the middle of encoding a tile. For
     * stepping time by hand: after this, an update in flight has reached the
     * bridge, and its landing is the bridge's to decide.
     */
    whenQuiet(): Promise<void>;
    /**
     * Queue a frame. Resolves once the transport has drained past it — but the
     * frame itself may have been superseded and never sent, which is the point.
     */
    render(frame: Frame): Promise<void>;
    private drain;
    private record;
    resetStats(): void;
    get stats(): TransportStats;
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
    onInput(handler: (event: GlyphInputEvent) => void): () => void;
    stop(): Promise<void>;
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
    private encodeTile;
    private encoderFor;
}
