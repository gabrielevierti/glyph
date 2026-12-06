import { GlyphFrame } from "./frame.js";
import type { FontMode, GlyphRaster } from "./raster.js";
import type { GlyphFontSet } from "./font.js";
import { type TransitionInput } from "./motion.js";
import type { GlyphInputEvent, GlyphRuntime, TransportStats } from "./runtime.js";
import type { CanvasFactory, Rect, SurfaceStyle, TileLayout } from "./types.js";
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
    constructor(options: GlyphAppOptions);
    get screen(): Screen;
    get screenIndex(): number;
    get now(): number;
    /** Is one screen still giving way to another? */
    get isTransitioning(): boolean;
    /** How panels and tracks draw themselves. Changing it forces a repaint. */
    get surface(): SurfaceStyle;
    set surface(style: SurfaceStyle);
    /** Global output scale, 0..1, applied at resolve. */
    get brightness(): number;
    set brightness(value: number);
    /** Install a bitmap font set on this app's surface and its transition layers. */
    useFont(set: GlyphFontSet | null, mode?: FontMode): void;
    /** Request a repaint on the next tick. */
    invalidate(): void;
    attachRuntime(runtime: GlyphRuntime | null): void;
    /** What the transport is costing right now, if any is attached. */
    get transportStats(): TransportStats | null;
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
    /** Paint one frame now, regardless of the dirty flag. */
    paint(): Uint8Array;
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
