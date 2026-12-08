import { GlyphFrame } from "./frame.js";
import type { FontMode, GlyphRaster } from "./raster.js";
import type { GlyphFontSet } from "./font.js";
import { type TransitionInput } from "./motion.js";
import { GlyphRuntime, type GlyphInputEvent, type GlyphRuntimeOptions, type TransportStats } from "./runtime.js";
import type { CanvasFactory, Frame, ListSlot, Point, Rect, SurfaceStyle, TextSlot, TileLayout } from "./types.js";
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
export declare class GlyphApp {
    readonly frame: GlyphFrame;
    readonly screens: Screen[];
    private index;
    private runtime;
    private started;
    private dirty;
    private running;
    private lastPaint;
    private readonly interval;
    private readonly transitionMs;
    private readonly defaultTransition;
    private readonly baseLayout;
    private inkMaps;
    private fits;
    private refits;
    private scratch;
    /** Layouts with a screen's text slots added, so the same pair is not built twice. */
    private composed;
    /** What `say()` has been told during the paint in progress. */
    private said;
    private checkedText;
    /**
     * Things said in text slots that the glasses would not show as written — a
     * character their font lacks, more lines than the slot holds — keyed by
     * `screen/slot`. Empty is what you want; `rehearse()` reports it.
     */
    readonly textProblems: Map<string, string>;
    private readonly clock;
    private enteredAt;
    /** Did the last paint read anything that had not settled? */
    private moving;
    private history;
    private readonly onPaint?;
    private readonly onSlowFrame?;
    private frameHandle;
    private timerHandle;
    private fromLayer;
    private toLayer;
    private transition;
    private readonly pace;
    private readonly snap;
    private readonly ambientGap;
    private readonly ambientTextGap;
    /** Something changed that the link has not been painted for yet. */
    private linkDirty;
    /** How many times a repaint has been asked for. A paint that is asked for one while it is painting has not answered it. */
    private asks;
    /** The last link paint read something on its way to rest. */
    private linkSettling;
    /** The last link paint read motion with no end to it. */
    private linkAmbient;
    /** Updates still to send after the last one. */
    private linkOutstanding;
    /** Some of those are owed — asked for, or the last of something settling — rather than ambient. */
    private linkOwing;
    /** Expect every tile to need sending: a new screen, a new page. */
    private linkFull;
    /** Until then, what was asked for is still on its way and nothing is rationed. */
    private owedUntil;
    /** When ambient motion may next send a picture, and words. */
    private ambientAfter;
    private ambientTextAfter;
    /** Updates the rationed frame in progress may still send. */
    private tileCredit;
    private textCredit;
    /** What has had its turn on the link in the round in progress: tile and slot names. */
    private sentRound;
    /** Text updates sent since the last picture. */
    private wordsRunning;
    /** The text slot in the middle of moving, and since when it has had the link to itself. */
    private flowing;
    /** When the screen said it will next change (`requestFrameAt`): for the preview, and for the link. */
    private wakeAt;
    private linkWakeAt;
    /** How long the update such a change leads to has been taking; 0 until one has been sent. */
    private wakeLead;
    /** When rationed motion last got a text update, and a picture, onto the link. */
    private ambientTextSentAt;
    private ambientTileSentAt;
    /** What is owed now is owed to an announced change, not to a touch or to something settling. */
    private owedByWake;
    /** The current screen's text slots, as the page was laid out with them, and its list. */
    private slots;
    private list;
    /**
     * Where the glasses are believed to have got to by themselves: how far the
     * scrolling slot — or the list — has been scrolled, in pixels, and which row
     * of the list is in focus. With no glasses attached the app plays their part and this is
     * exact; with them, it is only what they have let on — see `mirrorNative`.
     */
    private native;
    /** What the scrolling slot was last told to say. */
    private scrolled;
    private attention;
    private waitingSince;
    /**
     * `off` makes all motion instant: values read during a paint report where
     * they are going, and screens change with a cut. Can be changed at any time.
     */
    motion: "full" | "off";
    /** Painted frames per second, averaged. Shown in the dev preview. */
    fps: number;
    /**
     * How many tiles changed on the last paint. Tracked whether or not glasses
     * are attached, so you can see the transport cost of a design decision while
     * you are still making it.
     */
    lastDirtyTiles: number;
    private diff;
    /** The last frame painted for the link, or null if none has been. */
    lastLinkFrame: LinkFrame | null;
    constructor(options: GlyphAppOptions);
    get screen(): Screen;
    get screenIndex(): number;
    get now(): number;
    /** Is one screen still giving way to another? */
    get isTransitioning(): boolean;
    /** Are glasses attached, with the app painting for the link? */
    get isLinked(): boolean;
    /** Has the preview nothing left to paint: nothing changed, nothing moving, no screen change under way? */
    get isIdle(): boolean;
    /**
     * Have the glasses been sent everything that was asked for? True when no
     * change is waiting to be painted for the link, nothing owed is outstanding
     * and nothing the last link frame read was still on its way to rest. Motion
     * with no end to it — an `animated` screen, `requestFrame("ambient")` — does
     * not count: it is never finished. An update may still be in flight; ask
     * the runtime's `busy` for that.
     */
    get isLinkSettled(): boolean;
    /** How panels and tracks draw themselves. Changing it forces a repaint. */
    get surface(): SurfaceStyle;
    set surface(style: SurfaceStyle);
    /** Global output scale, 0..1, applied at resolve. */
    get brightness(): number;
    set brightness(value: number);
    /** Install a bitmap font set on this app's surface and its transition layers. */
    useFont(set: GlyphFontSet | null, mode?: FontMode): void;
    /** Request a repaint: on the next tick for the preview, and as soon as the link is free for the glasses. */
    invalidate(): void;
    /**
     * Attach the transport. From here on the app paints for the link — see
     * `LinkOptions` — and the runtime tells it each time the link falls idle.
     */
    attachRuntime(runtime: GlyphRuntime | null): void;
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
    connect(options?: GlyphRuntimeOptions): Promise<GlyphRuntime>;
    /** What the transport is costing right now, if any is attached. */
    get transportStats(): TransportStats | null;
    /**
     * Say where the wearer is looking. When several tiles need sending, the one
     * nearest this point goes first — so moving a selection lights the new row
     * before it clears the old one, and a screen that opens out of a card fills
     * in from that card outwards. Screen changes set it for you; pass null to
     * go back to sending in layout order.
     */
    attend(point: Point | null): void;
    private get layoutIsAuto();
    /**
     * Fit a layout to the current screen: draw it at rest on a spare layer, add
     * what it drew to everything it has drawn before, and wrap containers round
     * the lot.
     */
    private fitScreen;
    /** What the current screen's text slots were told during the paint just made, set as each slot sets it. */
    private takeSaid;
    /** Draw the stand-in for the current screen's text slots: their boxes, and what the paint in progress said. */
    private drawSaid;
    /** What the scrolling slot said when the preview last drew it. */
    private drawnScroll;
    /** The slot the glasses scroll, if this screen has one. */
    private get scrollSlot();
    /**
     * Where the glasses are believed to be in what they move themselves: the
     * scrolling slot's offset in pixels, the list's row in focus.
     */
    get nativeState(): {
        scroll: number;
        focus: number;
    };
    /**
     * Tell the app where the glasses have really got to, for the preview's
     * stand-in drawing of them. Real glasses never say; `SimulatedGlasses` does
     * (`glasses.native`), and a tool showing the two side by side passes it on
     * here. It changes nothing that is sent.
     */
    mirrorNative(state: {
        scroll?: number;
        focus?: number;
    }): void;
    /**
     * With no glasses attached, play their part: a swipe on a list moves its
     * focus and a swipe on a text that can scroll moves the text, and neither is
     * anything the screen hears about. Returns what the screen should hear —
     * a tap on a list as the `select` it would be — or null for nothing.
     */
    private actNatively;
    /**
     * A swipe from a scrolling slot means its text had nowhere further to go.
     * If new words for that slot are still on their way, the text in question
     * was the old one — a second swipe past the end of a chapter, made before
     * the next has landed — and it says nothing about the new. It is dropped;
     * and so is one that arrives in the moment after they land, because it was
     * made before they did.
     */
    private swipedOnOldWords;
    /** With glasses attached, what an event lets on about where they have got to. */
    private learnNative;
    /**
     * Lay the current screen out again: read its `layout` and its `text` slots
     * afresh and, if they are not what the page was built with, have the page
     * rebuilt. Call it after changing what a screen's `text` returns — a message
     * arrived and wants a bubble of its own, a panel opened. The rebuild is one
     * call; every word is in place when it lands, and the tiles follow.
     */
    relayout(): void;
    /**
     * What the text slots will be saying `ahead` milliseconds from now, found
     * without painting anywhere that shows. For the first page, which carries
     * its words with it: they should be the words for the moment it lands, so
     * that the updates which follow carry on from them.
     */
    private sayAt;
    /** Tile the surface the way the current screen wants. Returns true if that changed anything. */
    private applyLayout;
    /**
     * Show another screen, by position or by name. The second argument is a
     * direction (1 forwards, -1 back) or `{ direction, transition }`.
     */
    goto(target: number | string, options?: number | GotoOptions): void;
    /**
     * Go to a screen and remember where from, so `pop()` can come back. For
     * anything with depth — a list and the thing a row opens — rather than a
     * ring of pages.
     */
    push(target: number | string, options?: GotoOptions): void;
    /**
     * Go back to where the last `push()` came from, undoing its transition: a
     * screen that expanded out of a card collapses back into it. Returns false
     * if there is nowhere to go back to.
     */
    pop(options?: GotoOptions): boolean;
    /** How many `push()`es deep the app is. */
    get depth(): number;
    private ensureLayer;
    next(): void;
    previous(): void;
    handleInput(event: GlyphInputEvent): void;
    private context;
    /** Paint one frame now, regardless of the dirty flag. */
    paint(): Uint8Array;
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
    linkFrame(): Frame;
    private cutsOnLink;
    /** Paint the picture as it will be at `at`, treating anything that settles within `horizon` as settled. */
    private linkPaint;
    /** Which tile goes first. */
    private choose;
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
    pump(): void;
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
    private schedule;
    private cancelScheduled;
    /** The page was hidden or shown: move to the clock that works there. */
    private onVisibility;
    private tick;
    private previewTick;
    start(): void;
    stop(): void;
    /** Stop and release every canvas this app owns. */
    dispose(): void;
}
/**
 * Selection and scrolling for list screens. Keeps the cursor inside the window
 * so a screen only has to ask which rows to draw.
 */
export declare class Cursor {
    total: number;
    visible: number;
    index: number;
    offset: number;
    constructor(total: number, visible: number);
    move(delta: number): void;
    setTotal(total: number): void;
    /** Indices currently on screen. */
    window(): number[];
}
