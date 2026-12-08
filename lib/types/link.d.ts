/**
 * The link to the glasses, as numbers.
 *
 * Everything Glyph draws reaches the G2 as image-container updates over
 * Bluetooth, one at a time. What that costs is not in any datasheet, but it has
 * been measured on real glasses and it comes in two parts:
 *
 *   - a fixed price for every update, about 150 ms, paid before any pixel moves;
 *   - the pixels themselves, compressed, at about 7 KB a second.
 *
 * That is the whole budget, and it decides what motion can look like: roughly
 * six small updates a second, or one full screen. This module turns it into
 * something code can ask questions of — what will this tile cost, when will it
 * land, how many frames of this animation can the link carry — so that the app
 * can paint the frames that will actually be seen and skip the ones that will
 * not.
 *
 * Nothing in here touches the Even SDK or a canvas.
 */
/** LZ4-compress a buffer (block format). */
export declare function lz4Compress(src: Uint8Array): Uint8Array;
/** How many bytes `src` compresses to, without producing them. */
export declare function lz4Size(src: Uint8Array): number;
/** Undo `lz4Compress`. `size` is the length of the original. */
export declare function lz4Decompress(src: Uint8Array, size: number): Uint8Array;
/**
 * Make a tile of flat, pixel-aligned shapes several times smaller on the wire,
 * by changing one pixel in some of its rows by one level. Works on packed
 * Gray4, in place, and returns how many pixels it changed.
 *
 * A panel, a bar, a figure made of square dots: rows and rows that are the
 * same as the row above. That ought to cost almost nothing — "the same again"
 * — and with LZ4 it does not. LZ4 remembers one place for each four bytes it
 * has seen: the last. When a row has several strokes at the same level, every
 * one of them starts with the same four bytes, so what LZ4 remembers at the
 * start of a stroke is the *previous stroke on this row*, not this stroke on
 * the row above. It copies that, the copy runs out a few bytes later, and
 * every stroke of every row ends up paid for separately. Four digits made of
 * square dots are 1.4 KB that way.
 *
 * So the first stroke of such a row is given a start that is its own: its
 * first pixel goes down a level. Those four bytes were now last seen directly
 * above, and LZ4 copies from there — the rest of the row, and every identical
 * row after it, in one go. The same four digits are 330 bytes.
 *
 * Rows do not have to match all the way across. Where a row and its
 * neighbour agree over a stretch — the digits beside an icon, say — it is the
 * first stroke of that stretch which is marked, and the stretch which is
 * copied. A stretch with fewer than two strokes in it is left alone: there is
 * nothing to gain.
 *
 * One level in sixteen on one pixel at the left edge of a shape does not show;
 * nothing that is off is ever lit; and shapes with soft edges — a ring, an
 * icon, smooth text — have no two rows the same, so they are left exactly as
 * they were.
 */
export declare function hintGray4(packed: Uint8Array, width: number, height: number): number;
/**
 * A description of a link: what each kind of update costs.
 *
 * The time for one image update is
 *
 *     imageMs + pixels × pixelMs + wireBytes ÷ bytesPerSecond
 *
 * where `wireBytes` is the tile's packed Gray4 after LZ4.
 */
export interface LinkProfile {
    name: string;
    /** Where the numbers come from, in a sentence. */
    note: string;
    /** What every image update costs before any pixel data moves, in ms. */
    imageMs: number;
    /** The host's own work per pixel of container, in ms. Small, but a full tile has 41,472 of them. */
    pixelMs: number;
    /** How fast compressed pixel data crosses, in bytes per second. */
    bytesPerSecond: number;
    /** What every text-container update costs, whatever it says, in ms. */
    textMs: number;
    /** What a text update adds for each pixel of its container — the glasses redraw all of it — in ms. */
    textPixelMs: number;
    /** One page rebuild, in ms. Not measured on hardware; an estimate. */
    rebuildMs: number;
    /** A touch on the temple reaching the app, in ms. Not measured; one connection interval. */
    inputMs: number;
    /** `lz4`: pixels cross compressed, as they do from SDK 0.0.12. `raw`: as packed Gray4. */
    wire: "lz4" | "raw";
}
/**
 * Links to budget against.
 *
 * `g2` is the one to design for. Its numbers are from a probe run on real G2
 * glasses in October 2026 (SDK 0.0.16, an iPhone as host): 24×24 to 288×144
 * tiles, empty, flat, detailed and pure noise. An empty tile took about 150 ms
 * whatever its size; noise crossed at about 7 KB a second. Even's own
 * documentation gives the same picture from the other end — around 800 ms for
 * a full-screen refresh, and never less than 100 ms between updates. See
 * docs/TRANSPORT.md for the table and the sources.
 *
 * `slow` and `fast` bracket it, for checking that a design does not fall apart
 * on a bad day or waste a good one. `none` is a link that costs nothing, which
 * is what the browser preview and the Even Hub simulator are.
 */
export declare const LINKS: {
    readonly g2: {
        readonly name: "g2";
        readonly note: "G2 as measured: 150 ms an update, plus compressed pixels at 7 KB/s";
        readonly imageMs: 150;
        readonly pixelMs: 0.0007;
        readonly bytesPerSecond: 7000;
        readonly textMs: 60;
        readonly textPixelMs: 0.0004;
        readonly rebuildMs: 120;
        readonly inputMs: 30;
        readonly wire: "lz4";
    };
    readonly slow: {
        readonly name: "slow";
        readonly note: "A bad day: phone in a bag, a crowded band — 240 ms an update, 4.5 KB/s";
        readonly imageMs: 240;
        readonly pixelMs: 0.001;
        readonly bytesPerSecond: 4500;
        readonly textMs: 105;
        readonly textPixelMs: 0.0006;
        readonly rebuildMs: 200;
        readonly inputMs: 45;
        readonly wire: "lz4";
    };
    readonly fast: {
        readonly name: "fast";
        readonly note: "What a quicker pipeline would give: the 100 ms floor, 16 KB/s";
        readonly imageMs: 100;
        readonly pixelMs: 0.0004;
        readonly bytesPerSecond: 16000;
        readonly textMs: 40;
        readonly textPixelMs: 0.00025;
        readonly rebuildMs: 80;
        readonly inputMs: 20;
        readonly wire: "lz4";
    };
    readonly none: {
        readonly name: "none";
        readonly note: "No link at all: the browser preview, the Even Hub simulator";
        readonly imageMs: 0;
        readonly pixelMs: 0;
        readonly bytesPerSecond: number;
        readonly textMs: 0;
        readonly textPixelMs: 0;
        readonly rebuildMs: 0;
        readonly inputMs: 0;
        readonly wire: "lz4";
    };
};
export type LinkName = keyof typeof LINKS;
/** Bytes a tile's packed Gray4 occupies on this link. */
export declare function wireBytes(link: LinkProfile, packed: Uint8Array): number;
/** Milliseconds one image update takes, given its size on the wire and in pixels. */
export declare function imageCost(link: LinkProfile, bytes: number, pixels: number): number;
/** How many bytes a string is on the wire: its UTF-8 length. A block character is three. */
export declare function utf8Length(text: string): number;
/**
 * Milliseconds one text update takes, given the size of its container in
 * pixels.
 *
 * What it says does not come into it. Measured on glasses, a text update is a
 * fixed price — 55 to 108 ms from one session to another, 60 the figure most
 * often reported — plus the redrawing of the container, about 65 ms for one
 * the size of the screen; a blank screenful, one full of dots and one with a
 * third fewer bytes all took the same time. So the way to make words move
 * quickly is not to say less but to say it in a smaller slot.
 * (docs/TRANSPORT.md has the sources.)
 */
export declare function textCost(link: LinkProfile, pixels: number): number;
/**
 * Milliseconds to build a page. Not measured on hardware: an estimate, the
 * price of a text update of the whole screen.
 */
export declare function pageCost(link: LinkProfile): number;
/** Milliseconds to send one tile on this link. */
export declare function tileCost(link: LinkProfile, tile: {
    pixels: Uint8Array;
    rect: {
        width: number;
        height: number;
    };
}): number;
/**
 * Learns what the link costs from the updates that cross it.
 *
 * The profile above is a prior — one probe run, on someone else's phone. The
 * runtime times every update it sends and feeds it here, and what comes out is
 * the fixed cost and the byte rate of *this* link, now. Painting ahead of time
 * only works if the estimate of "ahead" is good, so the app asks this, not the
 * constant.
 *
 * Two models, used in turn. While the updates seen so far are all about the
 * same size, their times cannot say how much of the cost is fixed and how much
 * is bytes — so the prior's shape is kept and simply scaled to fit: "this link
 * is 1.3 times the reference". Once sizes vary enough to tell the two apart, a
 * least-squares line through the recent updates takes over. Both have a short
 * memory, so the estimate follows a link that degrades when the phone goes
 * into a pocket.
 */
export declare class LinkEstimator {
    private readonly prior;
    private readonly decay;
    private sw;
    private sx;
    private sy;
    private sxx;
    private sxy;
    private took;
    private expected;
    /** The shape being scaled: a fixed cost and a cost per byte. */
    private shapeFixed;
    private shapePerByte;
    private fixed;
    /** Milliseconds per byte. */
    private perByte;
    private count;
    constructor(prior?: LinkProfile, options?: {
        memory?: number;
    });
    /** Forget everything measured and go back to the prior. */
    reset(): void;
    /** How many real updates have been observed. */
    get samples(): number;
    /** One finished image update: its size on the wire and how long it took. */
    observe(bytes: number, ms: number): void;
    /** Expected milliseconds for an update of this many bytes on the wire. */
    predict(bytes: number): number;
    /** The link as currently understood, in the same shape as the prior. */
    get profile(): LinkProfile;
}
/**
 * How bright each of the sixteen levels is drawn, 0..255.
 *
 * `linear` is the even ramp Glyph's own preview has always used. `simulator`
 * is what the official Even Hub simulator (0.9.5) draws, read off its
 * screenshots: a steep curve that reaches full brightness at level 9, so
 * levels 9 to 15 look the same. Whether the glasses do exactly that is not
 * something this project has been able to check; it is here so a design can be
 * looked at both ways.
 */
export declare const DISPLAY_RESPONSE: {
    readonly linear: readonly [0, 17, 34, 51, 68, 85, 102, 119, 136, 153, 170, 187, 204, 221, 238, 255];
    readonly simulator: readonly [0, 96, 131, 157, 179, 197, 214, 230, 244, 255, 255, 255, 255, 255, 255, 255];
};
export type DisplayResponse = keyof typeof DISPLAY_RESPONSE;
