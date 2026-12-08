// SPDX-License-Identifier: GPL-3.0-or-later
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
import { ease, type Easing, type Tween } from "../glyph/animate.js";
import { E, EXPRESSION_MAX_BYTES, OP, Expr, type FirmwareCurve } from "./expr.js";

/** Glyph easings the firmware has as a single operation. */
const BUILT_IN = new Map<Easing, FirmwareCurve | "linear">([
  [ease.linear, "linear"],
  [ease.inQuad, "inQuad"], [ease.outQuad, "outQuad"], [ease.inOutQuad, "inOutQuad"],
  [ease.inCubic, "inCubic"], [ease.outCubic, "outCubic"], [ease.inOutCubic, "inOutCubic"]
]);

/** The built-in curve that is this easing, if there is one. */
export function firmwareCurve(easing: Easing): FirmwareCurve | "linear" | null {
  return BUILT_IN.get(easing) ?? null;
}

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
export function track(value: (ms: number) => number, length: number, options: TrackOptions = {}): Expr {
  const total = Math.max(1, Math.round(length));
  const period = options.period ? Math.max(1, Math.round(options.period)) : 0;
  const span = period || total;
  const tolerance = options.tolerance ?? 0.35;
  const most = options.pieces ?? 40;
  const samples: number[] = [];
  for (let t = 0; t <= span; t++) samples.push(value(t));
  const end = samples[span];
  if (samples.every((v) => Math.abs(v - end) < 1e-9)) return E.i32(Math.round(end));
  // Knots: greedy, each piece as long as it can be while every sample in it stays near the line.
  let knots = [0];
  const fits = (a: number, b: number, slack: number): boolean => {
    for (let t = a + 1; t < b; t++) {
      const line = samples[a] + ((samples[b] - samples[a]) * (t - a)) / (b - a);
      if (Math.abs(line - samples[t]) > slack) return false;
    }
    return true;
  };
  for (let slack = tolerance; ; slack *= 1.5) {
    knots = [0];
    let at = 0;
    while (at < span) {
      let next = at + 1;
      while (next < span && fits(at, next + 1, slack)) next++;
      knots.push(next);
      at = next;
    }
    if (knots.length - 1 <= most) break;
  }
  return piecewise(knots.map((t) => [t, samples[t]] as [number, number]), total, period);
}

/**
 * Straight pieces through `[ms, value]` points, as one program:
 *
 *   value(t) = c + Σ slopeₖ × clamp(t, tₖ, tₖ₊₁)
 *
 * where each piece reads the clock again rather than juggling it on the
 * stack, which keeps the stack two deep however many pieces there are.
 */
function piecewise(points: Array<[number, number]>, length: number, period = 0): Expr {
  const code: number[] = [];
  let constant = points[0][1];
  let first = true;
  for (let k = 0; k + 1 < points.length; k++) {
    const [t0, v0] = points[k], [t1, v1] = points[k + 1];
    if (v1 === v0) continue;
    const slope = (v1 - v0) / (t1 - t0);
    constant -= slope * t0;
    code.push(OP.PUSH_I32, length, OP.TIME);
    if (period) code.push(OP.PUSH_I32, period, OP.IMOD);
    code.push(OP.I2F);
    if (t0 > 0) code.push(OP.PUSH_F32, Math.fround(t0), OP.FMAX);
    code.push(OP.PUSH_F32, Math.fround(t1), OP.FMIN, OP.PUSH_F32, Math.fround(slope), OP.FMUL);
    if (!first) code.push(OP.FADD);
    first = false;
  }
  // Rounded to the nearest pixel: shifted positive, half added, truncated, shifted back.
  const shift = 8192;
  code.push(OP.PUSH_F32, Math.fround(constant + shift + 0.5), OP.FADD, OP.F2I, OP.PUSH_I32, shift, OP.ISUB);
  const expr = Expr.make("i32", code);
  if (expr.encode().length > EXPRESSION_MAX_BYTES) throw new RangeError("Glyph CFW: a motion too long for one expression; lower `pieces`");
  return expr;
}

/**
 * Where a tween will be, as an expression, with `presentAt` on the tween's
 * clock being the moment the list is presented. A tween on a built-in curve
 * is exact; any other is `track()`ed.
 */
export function tweenExpr(tween: Tween, presentAt: number, options: TrackOptions = {}): Expr {
  const { from, to, startedAt, duration, easing } = tween.plan();
  const delay = startedAt - presentAt;
  if (from === to || !Number.isFinite(startedAt) || delay + duration <= 0) return E.i32(Math.round(to));
  const curve = firmwareCurve(easing);
  if (curve !== null && delay >= 0) {
    const t = E.progress(duration, delay);
    const shaped = curve === "linear" ? t : t.curve(curve);
    return shaped.lerp(from, to).add(8192.5).toInt().sub(8192);
  }
  return track((ms) => tween.valueAt(presentAt + ms), Math.max(0, delay) + duration, options);
}

/**
 * Where any motion value will be — a `Spring`, a `Tween`, anything with
 * `valueAt(now)` — for `length` ms after `presentAt`, as an expression.
 */
export function motionExpr(motion: { valueAt(now: number): number }, presentAt: number, length: number, options: TrackOptions = {}): Expr {
  return track((ms) => motion.valueAt(presentAt + ms), length, options);
}
