/**
 * Motion: the things that move.
 *
 * Components in Glyph are plain functions of a rect, and that turns out to be
 * most of what animation needs. A component that can draw itself in any box
 * can draw itself in the box halfway between two others; one that can be
 * called at all can be called inside a clip, a group or an offset. So nothing
 * here is an "animated version" of a component. These are wrappers: hand them
 * a progress from 0 to 1 and the ordinary draw calls.
 *
 * Every one of them is exact at its ends. At 0 and at 1 they blend nothing and
 * call your draw function directly, so a finished animation leaves precisely
 * the pixels a screen that never animated would have — and a tile that has
 * stopped changing stops being sent.
 *
 * Progress comes from `animate.ts`: a `Tween`, a `Spring`, a `StateTransition`,
 * `stagger()`. Reading one of those during a paint is also what keeps the app
 * painting until the motion is over.
 */
import { type PanelOptions } from "./components.js";
import { type Easing } from "./animate.js";
import { type GlyphIconName } from "./icons.js";
import { GlyphPath } from "./path.js";
import { type TrimOptions } from "./shape.js";
import type { GlyphRaster } from "./raster.js";
import type { Corners, Gray, HAlign, Paint, Rect, TextStyle, VAlign } from "./types.js";
/**
 * How content copes with a box that is not its own size.
 *
 * `reflow` — it is drawn into the in-between box and lays itself out again.
 *            Right for anything that is mostly layout: bars, rows, rings.
 * `crop`   — it is drawn at its own size and the box uncovers it. Right for
 *            text, which should not re-wrap on every frame.
 * `scale`  — it is drawn once at its own size and the picture is stretched.
 *            Right for artwork, icons and photographs.
 */
export type MorphFit = "reflow" | "crop" | "scale";
/** One end of a morph: a component, and the box it lives in when it is the only thing showing. */
export interface MorphEnd {
    rect: Rect;
    /** Draw the component into `r` — which, part-way through, is not `rect`. */
    draw: (g: GlyphRaster, r: Rect) => void;
    /** Corner radius of its outline, so the box can round itself to match on the way. */
    radius?: Corners;
    /** What the content does with a box that is not its size. Default `reflow`. */
    fit?: MorphFit;
    /**
     * For `crop`: the point of the content that stays fixed to the same point of
     * the box. 0,0 pins the top-left corner (the default); 0.5,0.5 the centre.
     */
    anchor?: {
        x: number;
        y: number;
    };
}
export interface MorphOptions {
    /**
     * Have the morph draw the box itself, as a `panel`, and treat both ends as
     * content only. The outline then stays crisp and continuous all the way
     * across instead of being two outlines cross-fading. `true` for a plain
     * panel, or panel options.
     */
    container?: boolean | PanelOptions;
    /**
     * Clear what is underneath the box. While it is moving the box is cleared by
     * default, because it passes over things; pass `true` to clear it at rest as
     * well, or `false` never to.
     */
    knockout?: boolean;
    /**
     * The stretch of the journey, as `[begin, end]` within 0..1, over which one
     * content gives way to the other. Before it only the first is drawn, after
     * it only the second, and across it the two always add up to full strength —
     * so an outline both of them draw never dims on the way. Default [0.15, 0.6]:
     * early, because the new content is the one that suits the box it is becoming.
     */
    fade?: readonly [number, number];
}
/**
 * One component turning into another: a pill into a card, a button into a
 * dialog, a list row into the screen it opens.
 *
 * The box travels from one rect to the other, rounding its corners to match on
 * the way, while the first component fades out of it and the second fades in.
 * Neither component knows — each is simply asked to draw in a box. Returns the
 * box as it is at `t`, so other things can be placed against it.
 */
export declare function morph(g: GlyphRaster, t: number, from: MorphEnd, to: MorphEnd, opts?: MorphOptions): Rect;
/**
 * How something arrives.
 *
 * `fade`             — it brightens in place.
 * `rise` / `drop`    — it fades in while settling up, or down, into place.
 * `left` / `right`   — it fades in while sliding in from that side.
 * `scale`            — it fades in while growing the last few percent.
 * `wipe`             — an edge sweeps across and uncovers it. No blending at
 *                      all, so it is the cheapest and the crispest.
 * `iris`             — a circle opens from its centre.
 * `unfold`           — it opens out from its own middle line.
 */
export type AppearEffect = "fade" | "rise" | "drop" | "left" | "right" | "scale" | "wipe" | "iris" | "unfold";
export interface AppearOptions {
    effect?: AppearEffect;
    /** How far a sliding effect travels, in pixels. Default 10. */
    distance?: number;
    /** For `wipe`: the side the edge starts from. Default `left`. */
    from?: "left" | "right" | "top" | "bottom";
}
/**
 * Bring anything on, or take it off. `t` is 0 for absent and 1 for fully
 * there; run it backwards and the same effect is an exit. `r` is the area the
 * thing occupies, which is what the effect is measured against.
 *
 *   appear(g, box, stagger(i, age), (g) => listRow(g, box, item));
 */
export declare function appear(g: GlyphRaster, r: Rect, t: number, draw: (g: GlyphRaster) => void, opts?: AppearOptions): void;
export interface SwapOptions {
    /** `slide` pushes the old content out as the new comes in; `fade` goes through empty. Default `slide`. */
    effect?: "slide" | "fade";
    /** 1 moves things toward the start of the axis (forwards), -1 the other way. */
    direction?: number;
    axis?: "x" | "y";
}
/**
 * Replace what is in a box with something else — the body under a tab bar, a
 * value that has changed, one step of a wizard for the next. Both are drawn
 * into the same rect; nothing escapes it.
 */
export declare function swap(g: GlyphRaster, r: Rect, t: number, from: (g: GlyphRaster, r: Rect) => void, to: (g: GlyphRaster, r: Rect) => void, opts?: SwapOptions): void;
/**
 * Stroke a path as though it were being drawn: `t` of its length, 0..1. Route
 * lines, chart lines, ticks, signatures — anything that reads better arriving
 * than appearing.
 */
export declare function drawOn(g: GlyphRaster, path: GlyphPath, t: number, x?: number, y?: number, scale?: number, paint?: Paint, opts?: TrimOptions): void;
/** An icon that draws itself, stroke by stroke. Centred on (cx, cy) like `icon`. */
export declare function iconDrawOn(g: GlyphRaster, name: GlyphIconName, t: number, cx: number, cy: number, size?: number, gray?: Gray, paint?: Paint): void;
/**
 * One icon turning into another: play into pause, a menu into a cross, an
 * arrow into a tick. Strokes split and merge where the two have different
 * numbers of them. At 0 and 1 this is exactly `icon()`.
 */
export declare function iconMorph(g: GlyphRaster, from: GlyphIconName, to: GlyphIconName, t: number, cx: number, cy: number, size?: number, gray?: Gray, paint?: Paint): void;
/**
 * Rings spreading from a point and fading as they go — the acknowledgement a
 * tap gets when there is no glass under a finger to feel it land. Draws
 * nothing at 0 and nothing at 1.
 */
export declare function ripple(g: GlyphRaster, cx: number, cy: number, radius: number, t: number, opts?: {
    rings?: number;
    gray?: Gray;
    width?: number;
}): void;
/**
 * "Done", drawn: a ring closes, then a tick is written inside it. `size` is
 * the diameter. Complete at 1, where it stays.
 */
export declare function successMark(g: GlyphRaster, cx: number, cy: number, size: number, t: number, opts?: {
    gray?: Gray;
    width?: number;
}): void;
export interface MorphTextOptions {
    /** How far a changing character travels, in pixels. Default: the height of a capital. */
    roll?: number;
    /** 1: new characters come up from below, as a count going up. -1: down from above. */
    direction?: 1 | -1;
    /** Share of the time spent setting characters off one after another, 0..1. Default 0.35. */
    stagger?: number;
}
/**
 * One line of text turning into another. Characters the two have in common
 * stay where they are; each one that differs rolls out as its replacement
 * rolls in, left to right, like a departure board.
 *
 * Takes the same position and alignment arguments as `raster.text()`, and at
 * 0 and 1 it *is* `raster.text()`. Right-aligned text is matched from its
 * right-hand end, so "9" becoming "10" keeps its units in place.
 */
export declare function morphText(g: GlyphRaster, from: string, to: string, t: number, x: number, y: number, style?: TextStyle, gray?: Gray, hAlign?: HAlign, vAlign?: VAlign, opts?: MorphTextOptions): void;
export interface OdometerOptions {
    style?: TextStyle;
    gray?: Gray;
    /** Digits after the decimal point. Default 0. */
    decimals?: number;
    /** Always show at least this many digits before the point, padded with zeros, so the width never changes. */
    digits?: number;
    align?: HAlign;
}
/**
 * A number on wheels, like a mileage counter. Give it a value that is itself
 * being animated — a tween from the old figure to the new — and the last digit
 * turns continuously while each one above it turns only as the wheel below
 * rolls over from nine.
 *
 * Stateless like everything else: the position of every wheel follows from the
 * value alone. Returns the width used.
 */
export declare function odometer(g: GlyphRaster, r: Rect, value: number, opts?: OdometerOptions): number;
/**
 * How one screen gives way to the next.
 *
 * `none`     — a cut.
 * `slide`    — both move together, the new one pushing the old one out.
 * `cover`    — the new one slides in over the old, which stays put.
 * `reveal`   — the old one slides away and the new one is underneath.
 * `fade`     — a cross-fade.
 * `zoom`     — the old one grows past you as the new one comes up to size.
 * `wipe`     — an edge sweeps across. Only the tiles the edge is crossing
 *              change, so it is the cheapest to send.
 * `iris`     — a circle opens from the middle, or from `origin`.
 * `dissolve` — pixel by pixel through a dither screen. Nothing is blended.
 * `expand`   — the new screen grows out of `origin`: a card opening into the
 *              screen it stands for.
 * `collapse` — the reverse: the old screen shrinks back into `origin`.
 */
export type TransitionKind = "none" | "slide" | "cover" | "reveal" | "fade" | "zoom" | "wipe" | "iris" | "dissolve" | "expand" | "collapse";
export interface TransitionSpec {
    kind: TransitionKind;
    /** Milliseconds. Defaults to the app's `transitionMs`, scaled to suit the kind. */
    duration?: number;
    easing?: Easing;
    /** Which way things travel: 1 forwards, -1 back. Defaults to the direction of the change. */
    direction?: number;
    /** For `slide`, `cover`, `reveal` and `wipe`. Default `x`. */
    axis?: "x" | "y";
    /** For `expand`, `collapse` and `iris`: the rect on screen the change grows from or shrinks to. */
    origin?: Rect;
    /** Corner radius of `origin`. Default 12. */
    radius?: number;
}
/** A transition, by name or spelled out. */
export type TransitionInput = TransitionKind | TransitionSpec;
/**
 * Compose one frame of a transition between two finished pictures. `t` is the
 * eased progress: at 0 the surface is `from`, at 1 it is `to`, exactly.
 *
 * `GlyphApp` calls this between screens. It is exported because the same thing
 * works for any two rasters — two states of a panel drawn onto layers, say.
 */
export declare function transitionFrame(g: GlyphRaster, from: GlyphRaster, to: GlyphRaster, t: number, transition?: TransitionInput, direction?: number): void;
