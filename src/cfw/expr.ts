// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Expressions: small programs the glasses run for every frame they draw.
 *
 * A coordinate in a display list can be a number or one of these. The custom
 * firmware evaluates it on the glasses each time it redraws — up to 90 times a
 * second while anything is still moving — with `time()` reading the
 * milliseconds since the list was presented. So a highlight that slides, a
 * list that scrolls or a needle that swings is sent once, and moves on the
 * glasses with nothing more crossing the link.
 *
 * The machine is the firmware's (patches/draw_expression.c in g2flash): a
 * typed stack of i32 and f32 values, at most 32 deep, at most 1024 bytes of
 * program; anything that goes wrong evaluates to 0. `evaluate()` here follows
 * it operation for operation, f32 rounding included, so a preview shows what
 * the glasses will.
 */
import { Bytes, Reader } from "./wire.js";

export const OP = {
  PUSH_I32: 1, PUSH_F32: 2, DUP: 3, DROP: 4, SWAP: 5,
  IADD: 16, ISUB: 17, IMUL: 18, IDIV: 19, IMOD: 20, INEG: 21, IMIN: 22, IMAX: 23,
  FADD: 32, FSUB: 33, FMUL: 34, FDIV: 35, FNEG: 36, FMIN: 37, FMAX: 38,
  I2F: 48, F2I: 49, TIME: 50, FADE: 51,
  LERP: 64, SMOOTHSTEP: 65, EASE_IN_QUAD: 66, EASE_OUT_QUAD: 67, EASE_IN_OUT_QUAD: 68,
  EASE_IN_CUBIC: 69, EASE_OUT_CUBIC: 70, EASE_IN_OUT_CUBIC: 71
} as const;

export const EXPRESSION_MAX_BYTES = 1024;
export const EXPRESSION_MAX_STACK = 32;

/** The curves the firmware has built in. Each clamps its input to 0..1. */
export type FirmwareCurve = "smoothstep" | "inQuad" | "outQuad" | "inOutQuad" | "inCubic" | "outCubic" | "inOutCubic";

const CURVE_OP: Record<FirmwareCurve, number> = {
  smoothstep: OP.SMOOTHSTEP, inQuad: OP.EASE_IN_QUAD, outQuad: OP.EASE_OUT_QUAD, inOutQuad: OP.EASE_IN_OUT_QUAD,
  inCubic: OP.EASE_IN_CUBIC, outCubic: OP.EASE_OUT_CUBIC, inOutCubic: OP.EASE_IN_OUT_CUBIC
};

type Kind = "i32" | "f32";

/**
 * A value worked out on the glasses. Build one from `E`; every method returns
 * a new expression, and the types are checked as it is built, as the firmware
 * checks them as it runs.
 */
export class Expr {
  private constructor(readonly kind: Kind, readonly code: readonly number[]) {}

  /** @internal */
  static make(kind: Kind, code: readonly number[]): Expr { return new Expr(kind, code); }

  private binary(other: Expr | number, iop: number, fop: number): Expr {
    const b = lift(other, this.kind);
    if (b.kind !== this.kind) throw new TypeError(`Glyph CFW: an ${this.kind} with an ${b.kind}; convert one with toInt() or toFloat()`);
    return new Expr(this.kind, [...this.code, ...b.code, this.kind === "i32" ? iop : fop]);
  }

  add(other: Expr | number): Expr { return this.binary(other, OP.IADD, OP.FADD); }
  sub(other: Expr | number): Expr { return this.binary(other, OP.ISUB, OP.FSUB); }
  mul(other: Expr | number): Expr { return this.binary(other, OP.IMUL, OP.FMUL); }
  div(other: Expr | number): Expr { return this.binary(other, OP.IDIV, OP.FDIV); }
  min(other: Expr | number): Expr { return this.binary(other, OP.IMIN, OP.FMIN); }
  max(other: Expr | number): Expr { return this.binary(other, OP.IMAX, OP.FMAX); }
  neg(): Expr { return new Expr(this.kind, [...this.code, this.kind === "i32" ? OP.INEG : OP.FNEG]); }
  mod(other: Expr | number): Expr {
    if (this.kind !== "i32") throw new TypeError("Glyph CFW: mod() is for integers");
    return this.binary(other, OP.IMOD, OP.IMOD);
  }
  /** Clamp to `lo`..`hi`. */
  clamp(lo: number, hi: number): Expr { return this.max(lo).min(hi); }

  toFloat(): Expr { return this.kind === "f32" ? this : new Expr("f32", [...this.code, OP.I2F]); }
  /** Truncates toward zero, as the firmware does. */
  toInt(): Expr { return this.kind === "i32" ? this : new Expr("i32", [...this.code, OP.F2I]); }
  /** To the nearest integer, halves away from zero. */
  round(): Expr {
    if (this.kind === "i32") return this;
    // x + 0.5 truncated is right for x ≥ 0; for negative x, −(−x + 0.5).
    return this.max(0).add(0.5).toInt().sub(this.neg().max(0).add(0.5).toInt());
  }

  /** One of the firmware's curves of this, which it first clamps to 0..1. */
  curve(curve: FirmwareCurve): Expr { return new Expr("f32", [...this.toFloat().code, CURVE_OP[curve]]); }
  /** a + (b − a) × this. */
  lerp(a: Expr | number, b: Expr | number): Expr {
    const from = lift(a, "f32").toFloat(), to = lift(b, "f32").toFloat();
    return new Expr("f32", [...from.code, ...to.code, ...this.toFloat().code, OP.LERP]);
  }

  /** The program, as the firmware reads it. */
  encode(): Uint8Array {
    const bytes = new Bytes();
    for (let i = 0; i < this.code.length; i++) {
      const op = this.code[i];
      bytes.u8(op);
      if (op === OP.PUSH_I32) bytes.extended(this.code[++i]);
      else if (op === OP.PUSH_F32) bytes.f32(this.code[++i]);
    }
    const out = bytes.done();
    if (out.length > EXPRESSION_MAX_BYTES) throw new RangeError(`Glyph CFW: an expression of ${out.length} bytes; the firmware runs up to ${EXPRESSION_MAX_BYTES}`);
    return out;
  }

  /** What it evaluates to, `elapsed` milliseconds after the list was presented. */
  valueAt(elapsed: number): number { return evaluate(this.encode(), elapsed).value; }
}

function lift(value: Expr | number, kind: Kind): Expr {
  if (value instanceof Expr) return value;
  return kind === "i32" && Number.isInteger(value) ? E.i32(value) : E.f32(value);
}

/** Building blocks. */
export const E = {
  i32: (value: number): Expr => Expr.make("i32", [OP.PUSH_I32, value | 0]),
  f32: (value: number): Expr => Expr.make("f32", [OP.PUSH_F32, Math.fround(value)]),
  /**
   * Milliseconds since the list was presented, as an integer — but no more
   * than `max`. While it is short of `max` the glasses keep redrawing; once it
   * gets there, this frame is final and they stop. So `max` is how long the
   * motion lasts.
   */
  time: (max: number): Expr => Expr.make("i32", [OP.PUSH_I32, Math.max(0, Math.round(max)), OP.TIME]),
  /** 0 until `delay`, then rising evenly to 1 over `duration` ms, then 1. */
  progress: (duration: number, delay = 0): Expr => {
    const span = Math.max(1, duration);
    const t = E.time(delay + span).toFloat();
    return (delay > 0 ? t.sub(delay) : t).mul(1 / span).clamp(0, 1);
  },
  /** The screen's fade: 0 while dark, 1 once shown. The glasses redraw as long as it moves. */
  fade: (): Expr => Expr.make("f32", [OP.FADE])
};

export interface Evaluation {
  value: number;
  /** True if the frame is not final: a `time()` had not reached its maximum, or the fade was moving. */
  pending: boolean;
}

/**
 * Run a program as the firmware does. `elapsed` is milliseconds since the list
 * was presented; `fade` the screen's fade (1: shown, as the phone always draws
 * it).
 */
export function evaluate(program: Uint8Array, elapsed: number, fade = 1, fadeMoving = false): Evaluation {
  const zero = { value: 0, pending: false };
  if (program.length > EXPRESSION_MAX_BYTES) return zero;
  const values: number[] = [];
  const floats: boolean[] = [];
  let pending = false;
  const r = new Reader(program);
  const f = Math.fround;
  try {
    while (r.remaining > 0) {
      const op = r.u8();
      let result: number;
      let float = false;
      if (op === OP.PUSH_I32) result = r.extended(true);
      else if (op === OP.PUSH_F32) { result = r.f32(); float = true; }
      else if (op === OP.DUP) {
        if (!values.length) return zero;
        result = values[values.length - 1]; float = floats[floats.length - 1];
      } else if (op === OP.DROP) {
        if (!values.length) return zero;
        values.pop(); floats.pop(); continue;
      } else if (op === OP.SWAP) {
        if (values.length < 2) return zero;
        const n = values.length;
        [values[n - 1], values[n - 2]] = [values[n - 2], values[n - 1]];
        [floats[n - 1], floats[n - 2]] = [floats[n - 2], floats[n - 1]];
        continue;
      } else if (op >= OP.IADD && op <= OP.IMAX) {
        if (!values.length || floats[floats.length - 1]) return zero;
        floats.pop(); const b = values.pop()! | 0;
        if (op === OP.INEG) result = (-b) | 0;
        else {
          if (!values.length || floats[floats.length - 1]) return zero;
          floats.pop(); const a = values.pop()! | 0;
          switch (op) {
            case OP.IADD: result = (a + b) | 0; break;
            case OP.ISUB: result = (a - b) | 0; break;
            case OP.IMUL: result = Math.imul(a, b); break;
            case OP.IDIV: case OP.IMOD:
              if (b === 0) return zero;
              if (a === -2147483648 && b === -1) result = op === OP.IDIV ? a : 0;
              else result = op === OP.IDIV ? (a / b) | 0 : a % b;
              break;
            case OP.IMIN: result = Math.min(a, b); break;
            default: result = Math.max(a, b);
          }
        }
      } else if (op >= OP.FADD && op <= OP.FMAX) {
        if (!values.length || !floats[floats.length - 1]) return zero;
        floats.pop(); const b = values.pop()!; float = true;
        if (op === OP.FNEG) result = -b;
        else {
          if (!values.length || !floats[floats.length - 1]) return zero;
          floats.pop(); const a = values.pop()!;
          switch (op) {
            case OP.FADD: result = f(a + b); break;
            case OP.FSUB: result = f(a - b); break;
            case OP.FMUL: result = f(a * b); break;
            case OP.FDIV: if (b === 0) return zero; result = f(a / b); break;
            case OP.FMIN: result = a < b ? a : b; break;
            default: result = a > b ? a : b;
          }
        }
      } else if (op === OP.I2F || op === OP.F2I || op === OP.TIME) {
        if (!values.length || floats[floats.length - 1] !== (op === OP.F2I)) return zero;
        floats.pop(); const a = values.pop()!;
        if (op === OP.I2F) { result = f(a); float = true; }
        else if (op === OP.F2I) {
          if (!Number.isFinite(a) || a < -2147483648 || a >= 2147483648) return zero;
          result = Math.trunc(a);
        } else {
          if (a < 0) return zero;
          const now = Math.max(0, Math.floor(elapsed));
          result = Math.min(now, a);
          if (result !== a) pending = true;
        }
      } else if (op === OP.FADE) {
        result = f(fade); float = true;
        if (fadeMoving) pending = true;
      } else if (op === OP.LERP) {
        if (values.length < 3 || !floats.slice(-3).every(Boolean)) return zero;
        const t = values.pop()!, b = values.pop()!, a = values.pop()!;
        floats.length -= 3;
        result = f(a + f(f(b - a) * t)); float = true;
      } else if (op >= OP.SMOOTHSTEP && op <= OP.EASE_IN_OUT_CUBIC) {
        if (!values.length || !floats[floats.length - 1]) return zero;
        floats.pop();
        let t = values.pop()!;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const u = f(1 - t);
        float = true;
        switch (op) {
          case OP.SMOOTHSTEP: result = f(f(t * t) * f(3 - f(2 * t))); break;
          case OP.EASE_IN_QUAD: result = f(t * t); break;
          case OP.EASE_OUT_QUAD: result = f(1 - f(u * u)); break;
          case OP.EASE_IN_OUT_QUAD: result = t < 0.5 ? f(f(2 * t) * t) : f(1 - f(f(2 * u) * u)); break;
          case OP.EASE_IN_CUBIC: result = f(f(t * t) * t); break;
          case OP.EASE_OUT_CUBIC: result = f(1 - f(f(u * u) * u)); break;
          default: result = t < 0.5 ? f(f(f(4 * t) * t) * t) : f(1 - f(f(f(4 * u) * u) * u));
        }
      } else return zero;
      if (values.length === EXPRESSION_MAX_STACK || (float && !Number.isFinite(result))) return zero;
      values.push(result); floats.push(float);
    }
  } catch {
    return zero;
  }
  if (!values.length) return zero;
  let value = values[values.length - 1];
  if (floats[floats.length - 1]) {
    if (!Number.isFinite(value) || value < -2147483648 || value >= 2147483648) return zero;
    value = Math.trunc(value);
  }
  return { value, pending };
}
