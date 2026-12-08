/**
 * Glyph's motion, played by the glasses.
 *
 * A `Tween` on one of the curves the firmware has built in becomes an exact
 * expression: the same curve, worked out on the glasses for every frame. Any
 * other motion — a spring, an overshoot, a bounce, a function of your own — is
 * sampled on the phone and sent as a run of straight pieces, chosen so that
 * no frame is more than a third of a pixel from the real curve; at the scale
 * of a 640-pixel panel that is the curve.
 *
 * Times are milliseconds after the list is presented: whatever the motion's
 * own clock said when `present()` was called is 0.
 */
import { type Easing, type Tween } from "../glyph/animate.js";
import { Expr, type FirmwareCurve } from "./expr.js";
/** The built-in curve that is this easing, if there is one. */
export declare function firmwareCurve(easing: Easing): FirmwareCurve | "linear" | null;
export interface TrackOptions {
    /**
     * Repeat: the motion's first `period` ms, over and over, for as long as
     * `length` (which may then be much longer — a minute of an equaliser is one
     * expression). The glasses redraw it all that time.
     */
    period?: number;
    /** How far a frame may be from the real curve, in pixels. Default 0.35. */
    tolerance?: number;
    /** Most straight pieces. Default 40, which is what fits in an expression. */
    pieces?: number;
}
/**
 * Any value over time, from `0` to `length` ms after presenting, as an
 * expression the glasses evaluate: straight pieces between samples of
 * `value(ms)`, rounded to whole pixels. After `length` it holds the last
 * value, and the glasses stop redrawing for it.
 */
export declare function track(value: (ms: number) => number, length: number, options?: TrackOptions): Expr;
/**
 * Where a tween will be, as an expression, with `presentAt` on the tween's
 * clock being the moment the list is presented. A tween on a built-in curve
 * is exact; any other is `track()`ed.
 */
export declare function tweenExpr(tween: Tween, presentAt: number, options?: TrackOptions): Expr;
/**
 * Where any motion value will be — a `Spring`, a `Tween`, anything with
 * `valueAt(now)` — for `length` ms after `presentAt`, as an expression.
 */
export declare function motionExpr(motion: {
    valueAt(now: number): number;
}, presentAt: number, length: number, options?: TrackOptions): Expr;
