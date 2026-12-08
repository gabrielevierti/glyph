import { type LinkProfile } from "./link.js";
/**
 * Glasses that are not there.
 *
 * `SimulatedGlasses` stands in for the Even Hub bridge. It accepts the same
 * calls the runtime makes — create a page, rebuild it, update an image, update
 * a text — applies the rules the real thing applies, and makes each call take
 * as long as the link says it would. What you read back from `levels` is what
 * would be lit at that moment: old tiles until new ones land, one at a time.
 *
 * It exists because the browser preview lies by omission. A canvas shows every
 * frame the moment it is painted; the glasses show about six tiles a second.
 * Anything tuned against the canvas alone is tuned for a display nobody owns.
 * With this beside it, the difference is on screen while the design is still
 * being made — and it is the real transport code that is being exercised, not
 * a model of it.
 *
 * What it knows comes from Even's documentation, from the official simulator,
 * and from a probe run on real glasses (docs/TRANSPORT.md). It is a model: the
 * rules are the published ones, the timing is the measured one, and where
 * neither says, the comment says so.
 */
/** The part of the Even Hub bridge that Glyph uses. `SimulatedGlasses.bridge` and the real bridge both fit. */
export interface BridgeLike {
    createStartUpPageContainer(page: any): Promise<any>;
    rebuildPageContainer(page: any): Promise<boolean>;
    updateImageRawData(update: any): Promise<any>;
    textContainerUpgrade(update: any): Promise<boolean>;
    onEvenHubEvent(handler: (event: any) => void): () => void;
}
export type SimulatedGesture = "tap" | "double-tap" | "scroll-up" | "scroll-down" | "long-press";
export interface SimulatedContainer {
    kind: "image" | "text" | "list";
    id: number;
    name: string;
    x: number;
    y: number;
    width: number;
    height: number;
    /** Stacking order; larger is in front. */
    z: number;
    /** Receives input. Exactly one container on a page does. */
    capture: boolean;
    /** Image containers: one level per pixel, or null while still empty. */
    levels: Uint8Array | null;
    /** Text containers: what they say, and how brightly (0 to 4). */
    content: string;
    brightness: number;
    /** Text containers and lists: the box round them. */
    border: number;
    borderColor: number;
    radius: number;
    padding: number;
    /** Lists: the rows, how wide each is (undefined: the full width; 0: fitted to its words), and whether the one in focus is boxed. */
    items: string[];
    itemWidth?: number;
    focusBox: boolean;
    /** The container that takes input: how far the glasses have scrolled it, in pixels, and which row of a list is in focus. */
    scroll: number;
    focus: number;
}
/**
 * One thing that happened on the glasses: an update that crossed the link —
 * or, `native`, something the glasses did by themselves in answer to a swipe
 * (a text scrolled, a list's focus moved), which crossed nothing and took no
 * time.
 */
export interface SimulatedUpdate {
    kind: "image" | "text" | "page" | "native";
    /** Container id; 0 for a page. */
    id: number;
    name: string;
    /** When the call was made and when it took effect, on the simulation's clock. */
    sentAt: number;
    landedAt: number;
    /** Packed Gray4 size, and size on the wire. Zero for anything but an image. */
    bytes: number;
    wireBytes: number;
}
export interface SimulatedGlassesOptions {
    /** The link to simulate. Default `LINKS.g2`. Can be changed at any time. */
    link?: LinkProfile;
    /** Milliseconds, from any fixed point. Defaults to `performance.now()`. */
    clock?: () => number;
    /**
     * Step time by hand: nothing lands until `advance()` is called. For a film
     * or a test, where the clock is not the wall clock.
     */
    manual?: boolean;
    /**
     * Refuse what the glasses refuse: more than four image containers, an image
     * over 288×144, a page without exactly one input container. Default true —
     * the official simulator lets some of these through, and that is how a
     * layout that cannot work gets shipped.
     */
    strict?: boolean;
    /** Turn an encoded image into gray bytes. Defaults to the browser's own decoder. */
    decode?: (bytes: Uint8Array) => Promise<{
        width: number;
        height: number;
        gray: Uint8Array;
    }>;
    /**
     * Draw a text container's words: return one level per pixel, `width` by
     * `height`, zero where nothing is lit. `nativeTextPainter()` makes one that
     * sets text the way the glasses do. Without it, text containers hold their
     * text but show nothing.
     */
    paintText?: (text: {
        content: string;
        brightness: number;
        width: number;
        height: number;
        border: number;
        borderColor: number;
        radius: number;
        padding: number;
        /** How far the glasses have scrolled it, in pixels. */
        scroll?: number;
        /** Set for a list: its rows, and which is in focus. */
        list?: {
            items: readonly string[];
            itemWidth?: number;
            focusBox?: boolean;
            focus: number;
        };
    }) => Uint8Array | null;
}
/** Limits a page has to keep to. From the Even Hub display documentation. */
export declare const PAGE_LIMITS: {
    readonly width: 576;
    readonly height: 288;
    readonly images: 4;
    readonly others: 8;
    readonly image: {
        readonly minWidth: 20;
        readonly maxWidth: 288;
        readonly minHeight: 20;
        readonly maxHeight: 144;
    };
};
/** Something on the link right now. */
export interface SimulatedCrossing {
    kind: "image" | "text" | "page";
    name: string;
    /** When it started crossing and when it will land. */
    startedAt: number;
    landAt: number;
    /** Bytes on the wire; zero for anything but an image. */
    wireBytes: number;
}
export declare class SimulatedGlasses {
    readonly width: 576;
    readonly height: 288;
    /** The link being simulated. Assign a different profile to change it mid-run. */
    link: LinkProfile;
    /** What is lit now, one level (0..15) per pixel. Updated in place. */
    readonly levels: Uint8Array;
    /** Goes up by one every time the picture changes. */
    version: number;
    /** Everything that has crossed the link, oldest first. */
    readonly log: SimulatedUpdate[];
    /** Calls that broke a rule of the platform. Should stay empty. */
    readonly violations: string[];
    /** Called after the picture changes. */
    onChange?: (glasses: SimulatedGlasses) => void;
    private readonly clock;
    private readonly manual;
    private readonly strict;
    private readonly decode;
    private readonly paintText;
    private page;
    private queue;
    private freeAt;
    private imageInFlight;
    private handlers;
    private decoding;
    private timer;
    constructor(options?: SimulatedGlassesOptions);
    /** The containers of the current page, back to front. Empty before a page exists. */
    get containers(): readonly SimulatedContainer[];
    /** Is something crossing the link right now? */
    get busy(): boolean;
    /** When the link will next be free, on the simulation's clock. */
    get idleAt(): number;
    /**
     * When the next thing lands, or Infinity if nothing is on its way. With a
     * manual clock, this is the next moment worth advancing to.
     */
    get nextAt(): number;
    /** Resolves once no image handed over is still being decoded. Only encoded images take any time. */
    settle(): Promise<void>;
    /** Forget the page and everything in flight, as if the app had just been opened. */
    reset(): void;
    /**
     * Land everything that is due. With a manual clock this is how time passes;
     * otherwise it is called for you.
     */
    advance(now?: number): void;
    private arm;
    /** What is crossing the link at this moment, or null if it is idle. */
    get crossing(): SimulatedCrossing | null;
    /** Put an operation on the link. It starts when the link is free and lands `ms` later. */
    private cross;
    private schedule;
    /** Hand this to `GlyphRuntime` as its `bridge`. */
    get bridge(): BridgeLike;
    private parsePage;
    private createPage;
    private updateImage;
    private toLevels;
    private updateText;
    /**
     * A touch on the temple. It reaches the app after the link's input delay,
     * in the shape the real bridge reports it — including a tap arriving with no
     * event type at all, which is what a protobuf default looks like on the wire.
     *
     * Unless the glasses keep it. A swipe on a text that has further to scroll
     * moves the text a line, and a swipe on a list moves its focus; both happen
     * on the glasses, at once, and the app is not told. Returns whether the app
     * will hear of the touch.
     */
    input(gesture: SimulatedGesture): boolean;
    /**
     * Where the glasses have got to by themselves: how far the text or the list
     * that takes input has been scrolled, in pixels, and which row of a list is
     * in focus. The app cannot know either; a tool showing the two side by side
     * can pass this to `app.mirrorNative()`.
     */
    get native(): {
        scroll: number;
        focus: number;
    };
    /**
     * Redraw `levels` from the containers, back to front. An image container
     * covers what is behind it across its whole rectangle, lit or not; a text
     * container, or a list, covers only where it is lit. (All as the official
     * simulator draws them.)
     */
    private composite;
}
