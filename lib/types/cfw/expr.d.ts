export declare const OP: {
    readonly PUSH_I32: 1;
    readonly PUSH_F32: 2;
    readonly DUP: 3;
    readonly DROP: 4;
    readonly SWAP: 5;
    readonly IADD: 16;
    readonly ISUB: 17;
    readonly IMUL: 18;
    readonly IDIV: 19;
    readonly IMOD: 20;
    readonly INEG: 21;
    readonly IMIN: 22;
    readonly IMAX: 23;
    readonly FADD: 32;
    readonly FSUB: 33;
    readonly FMUL: 34;
    readonly FDIV: 35;
    readonly FNEG: 36;
    readonly FMIN: 37;
    readonly FMAX: 38;
    readonly I2F: 48;
    readonly F2I: 49;
    readonly TIME: 50;
    readonly FADE: 51;
    readonly LERP: 64;
    readonly SMOOTHSTEP: 65;
    readonly EASE_IN_QUAD: 66;
    readonly EASE_OUT_QUAD: 67;
    readonly EASE_IN_OUT_QUAD: 68;
    readonly EASE_IN_CUBIC: 69;
    readonly EASE_OUT_CUBIC: 70;
    readonly EASE_IN_OUT_CUBIC: 71;
};
export declare const EXPRESSION_MAX_BYTES = 1024;
export declare const EXPRESSION_MAX_STACK = 32;
/** The curves the firmware has built in. Each clamps its input to 0..1. */
export type FirmwareCurve = "smoothstep" | "inQuad" | "outQuad" | "inOutQuad" | "inCubic" | "outCubic" | "inOutCubic";
type Kind = "i32" | "f32";
/**
 * A value worked out on the glasses. Build one from `E`; every method returns
 * a new expression, and the types are checked as it is built, as the firmware
 * checks them as it runs.
 */
export declare class Expr {
    readonly kind: Kind;
    readonly code: readonly number[];
    private constructor();
    /** @internal */
    static make(kind: Kind, code: readonly number[]): Expr;
    private binary;
    add(other: Expr | number): Expr;
    sub(other: Expr | number): Expr;
    mul(other: Expr | number): Expr;
    div(other: Expr | number): Expr;
    min(other: Expr | number): Expr;
    max(other: Expr | number): Expr;
    neg(): Expr;
    mod(other: Expr | number): Expr;
    /** Clamp to `lo`..`hi`. */
    clamp(lo: number, hi: number): Expr;
    toFloat(): Expr;
    /** Truncates toward zero, as the firmware does. */
    toInt(): Expr;
    /** To the nearest integer, halves away from zero. */
    round(): Expr;
    /** One of the firmware's curves of this, which it first clamps to 0..1. */
    curve(curve: FirmwareCurve): Expr;
    /** a + (b − a) × this. */
    lerp(a: Expr | number, b: Expr | number): Expr;
    /** The program, as the firmware reads it. */
    encode(): Uint8Array;
    /** What it evaluates to, `elapsed` milliseconds after the list was presented. */
    valueAt(elapsed: number): number;
}
/** Building blocks. */
export declare const E: {
    i32: (value: number) => Expr;
    f32: (value: number) => Expr;
    /**
     * Milliseconds since the list was presented, as an integer — but no more
     * than `max`. While it is short of `max` the glasses keep redrawing; once it
     * gets there, this frame is final and they stop. So `max` is how long the
     * motion lasts.
     */
    time: (max: number) => Expr;
    /** 0 until `delay`, then rising evenly to 1 over `duration` ms, then 1. */
    progress: (duration: number, delay?: number) => Expr;
    /** The screen's fade: 0 while dark, 1 once shown. The glasses redraw as long as it moves. */
    fade: () => Expr;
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
export declare function evaluate(program: Uint8Array, elapsed: number, fade?: number, fadeMoving?: boolean): Evaluation;
export {};
