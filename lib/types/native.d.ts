import { GlyphRaster } from "./raster.js";
import type { GlyphFontSet } from "./font.js";
import type { ListSlot, Rect, TextSlot, TextStyle } from "./types.js";
/**
 * Text the glasses draw themselves.
 *
 * Everything else in Glyph is pixels: the app draws, the pixels are cut into
 * tiles, the tiles cross the link. That is the only way to get a picture onto
 * the display, and for a picture it is the right way. For words it is an
 * expensive one. A line of body text is about 900 bytes of tile, and at 7 KB a
 * second that is an eighth of a second of link on top of the 150 ms every
 * image update costs — to say something the glasses could have been told in
 * thirty bytes.
 *
 * The G2 has its own font and will draw text itself, in a *text container*:
 * you send the characters, it does the rest, and an update takes about 60 ms.
 * A screen may have seven of them. Their text comes with the page when the
 * page is built, so the words of a new screen cost nothing extra to arrive,
 * and they sit in front of the image containers with a see-through
 * background, so a label can lie over a picture.
 *
 * What you give up is everything about how it looks. One font, one size —
 * capitals 16 px tall on a 27 px line — one weight, left-aligned, five levels
 * of brightness. No measuring it with `g.measure`, no fading it, no moving it
 * without rebuilding the page.
 *
 * So the rule of thumb is: draw what has to look a particular way, and say
 * what only has to be read. A screen declares its text containers as `text`
 * slots and fills them from `render` with `say()`:
 *
 *   const screen: Screen = {
 *     name: "Timer",
 *     text: [textSlot("state", 200, 60, 180)],
 *     render({ g, say }) {
 *       say("state", paused ? "Paused" : "Focusing");
 *       g.text(clock, 288, 150, type.numeralXl, 15, "center", "middle");
 *     }
 *   };
 *
 * And the font can draw more than words. It has block characters in eight
 * heights and eight widths, lines and corners, filled and hollow shapes — Even
 * lists them in its design guidelines for exactly this — so a bar, a row of
 * levels, a list cursor or a row of dots can be text too (`nativeBar`,
 * `nativeSpark`, `nativeDots`), and move at 60 ms a step instead of 200.
 *
 * This module is the part of all that which can be known without the glasses:
 * which characters the font has and how wide each is, so text can be fitted
 * and wrapped the way the glasses will wrap it, and a stand-in drawing of it
 * for the preview. The numbers were read off the official Even Hub simulator
 * (0.9.5), which draws with the firmware's font: some 4,200 characters were
 * tried and 1,550 found. The letterforms in the preview are a stand-in with
 * the same measurements — Inter, thinned and narrowed — not the font itself.
 */
/** The firmware font's vertical measurements, in pixels from the top of a line. */
export declare const NATIVE_TEXT: {
    /** From one line to the next. */
    readonly lineHeight: 27;
    /** Capitals run from here… */
    readonly capTop: 6;
    /** …for this many rows. */
    readonly capHeight: 16;
    /** Where letters sit. Descenders go five rows below. */
    readonly baseline: 22;
    /** The gray level each brightness, 0 to 4, is drawn at. */
    readonly levels: readonly [2, 4, 5, 7, 15];
    /** The most a text container may hold when it is updated; a page may carry 1000 per container. */
    readonly maxLength: 2000;
};
/** The style Glyph's stand-in for the firmware font is drawn with, when its atlas is loaded. */
export declare const NATIVE_STYLE: TextStyle;
/**
 * Every character the firmware font was seen to draw, outside Chinese and
 * Korean: about 1,300 of them. ASCII, the Latin of Western and Central Europe,
 * Greek, Cyrillic, Vietnamese, kana, punctuation, arrows, box and block
 * characters, shapes, circled numbers. Not in it, among others: Hebrew,
 * Arabic, Thai, emoji, and most of the dingbats — no ✓, no ✗.
 */
export declare const NATIVE_CHARSET: string;
/** Will the glasses draw this character? One they do not have is silently dropped. */
export declare function nativeSupports(ch: string): boolean;
/** The characters in `text` the glasses would drop. Empty is what you want. */
export declare function nativeMissing(text: string): string;
/**
 * How far one character moves the pen, given the one that follows it. The
 * firmware font is kerned: "To" is a pixel tighter than "T" and "o", and a
 * space before a lowercase letter is narrower than a space before a capital.
 */
export declare function nativeAdvance(ch: string, next?: string): number;
/** Width in pixels of one line of text in the firmware font. */
export declare function nativeWidth(text: string): number;
/**
 * Break text into lines the way a text container `width` pixels wide will:
 * after a space or a piece of punctuation where there is one, in the middle of
 * a word where there is not. `\n` always breaks.
 *
 * A line that broke after punctuation keeps the space that followed it, at the
 * start of the next line — the glasses do that, so this does.
 */
export declare function nativeWrap(text: string, width: number): string[];
/**
 * Pad a line with spaces so that it sits centred or to the right in a
 * container `width` pixels wide. The firmware only sets text from the left,
 * but a space is seven pixels, which is alignment to within a few.
 */
export declare function nativeAlign(text: string, width: number, align: "left" | "center" | "right"): string;
/** How far a slot's box and padding push its text in from each edge. */
export declare function slotInset(slot: Pick<TextSlot, "border" | "padding">): number;
/** The part of a slot its text is set in: the rectangle less its box and padding. */
export declare function slotInner(slot: TextSlot): Rect;
/**
 * A text slot `lines` lines tall, at `x`, `y`, `width` pixels wide — all three
 * of the outside of the slot, box included. Text starts at the top-left of the
 * inside: capitals occupy rows 6 to 21 of each 27-row line.
 *
 *   textSlot("title", 24, 12, 300)                                  one line
 *   textSlot("body", 24, 60, 300, 4)                                four
 *   textSlot("card", 24, 60, 300, 2, { border: 1, radius: 8, padding: 8 })
 */
export declare function textSlot(name: string, x: number, y: number, width: number, lines?: number, options?: Pick<TextSlot, "align" | "border" | "borderColor" | "radius" | "padding" | "scroll">): TextSlot;
/**
 * How the glasses draw a list and scroll a text, as the official Even Hub
 * simulator (0.9.5) does it. Measured from its screenshots; see
 * docs/NATIVE-TEXT.md.
 */
export declare const NATIVE_LIST: {
    /** From one row to the next. */
    readonly row: 40;
    /** Where a row's words start: this far in, on a line this far down. */
    readonly textInset: 12;
    readonly textTop: 7;
    /** What a box fitted to its words (`itemWidth: 0`) adds to their width. */
    readonly fitted: 26;
    /** The corner radius of the box round the row in focus; it is one pixel wide, at full brightness. */
    readonly radius: 6;
    /** Text brightness, 0 to 4: the row in focus, and the others. */
    readonly focus: 4;
    readonly rest: 0;
};
/** The mark the glasses draw down the right of a text that is longer than its container. */
export declare const NATIVE_SCROLL: {
    /** A swipe moves the text one line. */
    readonly step: 27;
    /** The mark: this far in from the container's right edge, this wide, this far from its top and bottom, at this gray level. */
    readonly inset: 10;
    readonly width: 4;
    readonly margin: 6;
    readonly level: 3;
};
/**
 * A list `rows` rows tall, at `x`, `y`, `width` pixels wide — the outside of
 * it, box included.
 *
 *   listSlot("apps", 24, 44, 300, 5, ["Weather", "Focus", "Music", "Route", "Activity", "Messages"])
 *
 * It may hold more rows than it shows: the glasses scroll it, keeping the row
 * in focus near the middle.
 */
export declare function listSlot(name: string, x: number, y: number, width: number, rows: number, items: readonly string[], options?: Pick<ListSlot, "itemWidth" | "focusBox" | "border" | "borderColor" | "radius" | "padding">): ListSlot;
/**
 * How far a text slot saying `text` can be scrolled, in pixels: nothing if it
 * all fits. The glasses move it a line (27 px) a swipe, and stop here.
 */
export declare function nativeScrollRange(text: string, slot: TextSlot): number;
/**
 * How far the glasses scroll a list when its focus moves to row `focus`, from
 * having been scrolled `from` pixels. They keep the row before the one in
 * focus and the row after it in view, move by whole rows, and move no more
 * than that takes — so where a list stands depends on how the focus got
 * there, as well as on where it is.
 */
export declare function nativeListScroll(list: ListSlot, focus: number, from?: number): number;
/**
 * What to say in a scrolling slot so that no line runs under the scroll mark:
 * the text, broken a little short of the slot's edge. A slot whose box and
 * padding come to 14 pixels or more already keeps clear of it and is left alone.
 * `say()` does this for you.
 */
export declare function nativeScrollText(text: string, slot: TextSlot): string;
/**
 * What is wrong with saying `text` in `slot`, as the glasses would see it:
 * characters they do not have, more lines than fit (they would show a scroll
 * mark at the slot's right edge), more characters than a container holds.
 * Empty is what you want.
 */
export declare function nativeProblems(text: string, slot: TextSlot): string[];
/** How wide the block, box and shape characters are. They sit shoulder to shoulder with no gap. */
export declare const NATIVE_CELL = 20;
/**
 * A bar, as text: `cells` characters long, filled from the left to `fraction`
 * of its length in steps of an eighth of a character — 2.5 px. What is not
 * filled is `track`, a hairline by default; pass `""` for no track.
 *
 * The glasses' font has the block characters for it, and a text update costs
 * about 60 ms where an image costs 150 and up — so a bar made of text can move
 * two or three times as often as one made of pixels, and costs no bytes worth
 * counting. Each character is 20 px wide, so `cells: 10` is a 200 px bar.
 *
 *   say("progress", nativeBar(done / total, 12));
 */
export declare function nativeBar(fraction: number, cells: number, options?: {
    track?: string;
}): string;
/**
 * A row of columns, as text: one character per value, each filled from the
 * bottom in eight steps. Values are scaled between `min` (default 0) and
 * `max` (default the largest). A level meter, a sparkline, a week of steps.
 *
 *   say("levels", nativeSpark(spectrum));          // ▂▅▇█▆▃▁
 */
export declare function nativeSpark(values: readonly number[], options?: {
    min?: number;
    max?: number;
}): string;
/** `filled` of `total` marks, as text: ●●●○○. Pages, steps, a rating. */
export declare function nativeDots(filled: number, total: number, options?: {
    on?: string;
    off?: string;
}): string;
/**
 * Pad `text` with spaces to at least `width` pixels, so that what follows it
 * on the line starts in a column. To within a few pixels: a space is seven.
 *
 *   say("row", nativeTab("Weather", 140) + "29°");
 */
export declare function nativeTab(text: string, width: number): string;
/**
 * Set several pieces of text along one line, each starting as near to its
 * pixel position as spaces allow — column headings, labels under a chart.
 *
 *   say("axis", nativeColumns([[0, "00"], [120, "06"], [240, "12"], [360, "18"]]));
 */
export declare function nativeColumns(parts: ReadonlyArray<readonly [number, string]>): string;
/** A blank exactly one block character wide — the ideographic space. Spaces are 7 px and will not line up; this will. */
export declare const NATIVE_BLANK = "\u3000";
/** How many lines of text a big character is tall. A slot for them is `textSlot(name, x, y, width, NATIVE_BIG_LINES)`. */
export declare const NATIVE_BIG_LINES = 5;
/** The characters `nativeBig` can draw. Lowercase letters are drawn as capitals. */
export declare const NATIVE_BIG_CHARSET: string;
export interface NativeBigOptions {
    /** What a lit cell is made of. Any character one cell wide: "█" (the default) is solid, "■" and "●" are dots. */
    dot?: string;
    /** Blank cells between one character and the next. Default 1. */
    gap?: number;
}
/**
 * Big characters, as text: each one three block characters wide and five
 * lines tall — 60 px by 135. Digits, capitals and `: . , ' ! - + = / % ° ?`.
 *
 * This is the way to put a large figure on the glasses. A clock or a speed
 * drawn as a picture costs the link a fifth of a second every time it
 * changes; said this way it is one text update — about 90 ms for four digits
 * — so it can change as often as a figure needs to, and the link is free for
 * a touch the rest of the time.
 *
 *   text: [textSlot("clock", 118, 60, nativeBigWidth("00:00"), NATIVE_BIG_LINES)],
 *   say("clock", nativeBig("12:45"));
 *
 * Every row is the same length, so a slot's `align` keeps the rows together.
 * The rows are 20 px tall with 7 px between them: it reads as a display made
 * of bars, and that is the look to design for.
 */
export declare function nativeBig(text: string, options?: NativeBigOptions): string;
/** How wide `nativeBig(text)` comes out, in pixels. */
export declare function nativeBigWidth(text: string, options?: NativeBigOptions): number;
/**
 * Fade text in — or, run backwards, out. The glasses have five levels of text
 * brightness, so a fade is five steps: about a third of a second at the pace
 * the link can carry. Returns what to hand `say` after the slot's name:
 *
 *   say("title", ...nativeFade("Harbour Lights", fade.valueAt(now)));
 *
 * At 0 there is nothing; at 1 the text is at `brightness`.
 */
export declare function nativeFade(text: string, t: number, brightness?: number): [string, number];
/**
 * Uncover text from its start, a character at a time — the way a message
 * types itself out, or a line is read to you. Line breaks are kept, so a
 * paragraph fills from the top. Whole at 1, empty at 0.
 *
 *   say("body", nativeReveal(message, typed.valueAt(now)));
 */
export declare function nativeReveal(text: string, t: number): string;
/**
 * Bring a line in from the right: it starts `distance` pixels along and
 * closes up as `t` goes to 1. The steps are one space wide — five pixels,
 * inside a run of spaces — which with an easing that slows at the end is a
 * line that glides the last of the way.
 *
 *   say("title", nativeSlide(track.title, arriving.valueAt(now)));
 */
export declare function nativeSlide(text: string, t: number, distance?: number): string;
/**
 * A figure on its way to a value: what to show at progress `t` of going from
 * `from` to `to`, as a whole number or to `digits` places. For a count that
 * runs up when a screen opens or a total changes.
 */
export declare function nativeCount(from: number, to: number, t: number, digits?: number): string;
/**
 * Big characters on their way from one value to another: the characters that
 * differ roll, the way the wheels of a counter do — the old one leaves by the
 * top as the new one comes up from below (`down: true` for the other way),
 * and the rest stay still. `t` runs 0 to 1; there are six steps, so half a
 * second is a roll the link can show every step of.
 *
 *   const roll = shown.at(now);                                  // a StateTransition<string>
 *   say("clock", nativeBigRoll(roll.from, roll.to, roll.t));
 *
 * Both values should be the same shape — the same number of characters, each
 * as wide as the one it replaces, as two times of day are. If they are not,
 * the new one simply takes over half way.
 */
export declare function nativeBigRoll(from: string, to: string, t: number, options?: NativeBigOptions & {
    down?: boolean;
}): string;
/** Frames for `nativeSpinner`: a corner turning, a dot filling, a level rising, a pair of halves. */
export declare const NATIVE_SPINNERS: {
    readonly corner: "◢◣◤◥";
    readonly dot: "○◎●◎";
    readonly level: "▁▃▅▇▅▃";
    readonly half: "◐◑";
};
/**
 * Something that turns while you wait. One character, changed `period`
 * milliseconds apart — and all the frames of a set are the same width, so
 * nothing beside it moves.
 *
 *   say("status", `${nativeSpinner(now)} Loading`);
 *
 * It keeps itself turning: called from a `render`, it asks to be painted
 * again at its next beat (`requestFrameAt`), and on the glasses each frame is
 * sent to land on the beat. Stop calling it and it stops.
 */
export declare function nativeSpinner(now: number, frames?: string, period?: number): string;
/**
 * Draw text as the glasses would, for the preview: wrapped to the rectangle,
 * clipped to it, at the level the given brightness comes out as.
 *
 * With the stand-in atlas loaded (`fonts/g2-native.json`) every character sits
 * exactly where the firmware puts it. Without it the text is drawn in whatever
 * sans-serif the host has, which gets the line breaks right and the look
 * roughly.
 */
export declare function drawNativeText(g: GlyphRaster, text: string, rect: Rect, brightness?: number, scroll?: number, clip?: Rect): void;
/**
 * Draw a whole text slot as the glasses would: its box, if it has one, what it
 * says inside — moved up by `scroll` pixels — and, when it says more than
 * fits, the mark the glasses put down its right-hand side.
 */
export declare function drawNativeSlot(g: GlyphRaster, slot: TextSlot, text: string, brightness?: number, scroll?: number): void;
/**
 * Draw a list as the glasses would, with row `focus` in focus and scrolled
 * `scroll` pixels — by default, as far as it would be had the focus come
 * straight down from the top.
 */
export declare function drawNativeList(g: GlyphRaster, list: ListSlot, focus?: number, scrolled?: number): void;
/** What `SimulatedGlasses` hands its text painter: a container, less where it is. */
export interface NativeTextJob {
    content: string;
    brightness: number;
    width: number;
    height: number;
    border?: number;
    borderColor?: number;
    radius?: number;
    padding?: number;
    /** How far the glasses have scrolled it, in pixels. */
    scroll?: number;
    /** For a list: its rows, and which is in focus; `scroll` is how far it is scrolled. `content` and `brightness` are not looked at. */
    list?: {
        items: readonly string[];
        itemWidth?: number;
        focusBox?: boolean;
        focus: number;
    };
}
/**
 * A function that draws a text container — or a list — as levels, for
 * `SimulatedGlasses`. Results are kept, so the same words are drawn once.
 * `supersample` should be the app's (2 unless you changed it), so that the two
 * agree to the pixel.
 */
export declare function nativeTextPainter(font?: GlyphFontSet | null, supersample?: number): (job: NativeTextJob) => Uint8Array;
