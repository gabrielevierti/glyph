/**
 * Motion values: numbers that change over time, and the bookkeeping that lets
 * the app know whether anything is still moving.
 *
 * Everything here is pull-based. A tween does not push frames at you; you ask
 * it for its value while painting, and it answers for the time you give it.
 * That has three consequences worth knowing about:
 *
 *   - Nothing animates unless something draws, so an animation costs nothing
 *     the moment it leaves the screen.
 *   - A frame that is late, dropped or never sent does no harm: the next one is
 *     computed from the clock, not from the frame before it, and the last one
 *     is always exactly the resting state.
 *   - The app can tell when to stop. Reading a value that has not settled yet
 *     asks for one more frame (`requestFrame`); when a paint reads nothing that
 *     is still moving, the loop goes idle and the transport goes quiet.
 *
 * Nothing in this file draws. The things that do are in `motion.ts`.
 */
export interface MotionOptions {
    /** Every motion value answers with its resting state. */
    instant?: boolean;
    /**
     * Milliseconds. A value that will have come to rest within this long is
     * reported at rest already.
     *
     * This is for a display that cannot show the next frame until some time
     * after this one. If a tween has 60 ms left and the next frame is 200 ms
     * away, drawing it 60 ms short of its target buys a frame that is almost
     * right followed by a correction; drawing it finished buys the right picture
     * now and nothing to correct. `GlyphApp` sets this from what the link costs.
     */
    snap?: number;
}
/** What a paint read: was anything still moving, and was anything finished early? */
export interface MotionReport {
    /** Something had not settled, or asked for another frame: paint again. */
    moving: boolean;
    snapped: boolean;
    /** Something is on its way to a resting place: a tween, a spring, a transition. */
    settling: boolean;
    /** Something asked for another frame as motion with no end to it: `requestFrame("ambient")`. */
    ambient: boolean;
    /** The earliest moment anything said it will next change (`requestFrameAt`); `Infinity` if nothing did. */
    wakeAt: number;
}
/**
 * Run a paint and report what it read. `trackMotion` is this with only the
 * first answer.
 */
export declare function measureMotion(paint: () => void, options?: MotionOptions): MotionReport;
/**
 * Run a paint and report whether anything it read is still moving.
 *
 * `GlyphApp` wraps every paint in this; call it yourself if you run your own
 * paint loop. With `instant` set, every motion value read inside answers with
 * its resting state — one switch that turns all motion off without a single
 * screen knowing. The second argument is that switch, or `{ instant, snap }`.
 */
export declare function trackMotion(paint: () => void, options?: boolean | MotionOptions): boolean;
/**
 * Ask for another frame after this one. Call it from a `render` that is
 * animating something by hand; tweens, springs and the rest call it for you.
 * Outside a paint it does nothing.
 *
 * Say `"ambient"` when what is moving has no end to it — a level meter while
 * music plays, a clock, a position along a route — rather than being on its
 * way somewhere. The preview treats the two alike. The link does not: motion
 * that is settling is sent as fast as the link will take it, because it is the
 * answer to something; ambient motion is sent at a ration (`ambientFps`,
 * `ambientTextFps`), so that the link is free when the next touch comes.
 */
export declare function requestFrame(kind?: "settling" | "ambient"): void;
/**
 * Say when this screen will next look different: a clock at the turn of the
 * minute, a countdown at the next second. `time` is on the clock `render` is
 * given (`now`). Outside a paint it does nothing.
 *
 *   const left = endsAt - now;
 *   say("time", nativeBig(clock(Math.ceil(left / 1000))));
 *   requestFrameAt(now + (left % 1000 || 1000));
 *
 * This is the way to draw anything that ticks. The app sleeps until then —
 * nothing is painted in between, as it would be with `requestFrame` — and on
 * the glasses the change is sent just early enough to *land* at that moment,
 * with anything ambient held back so the link is free for it. A second hand
 * that is asked for this way keeps time; one that is polled for is late by
 * however long the ration is.
 */
export declare function requestFrameAt(time: number): void;
/** Is motion switched off for the paint in progress? */
export declare function motionIsOff(): boolean;
/**
 * Is something with `remaining` milliseconds left to run as good as finished,
 * for the paint in progress? True when the display will not get another frame
 * before it has. Use it in a hand-rolled animation that has an end:
 *
 *   const left = endsAt - now;
 *   if (left <= 0 || settlesSoon(left)) drawFinished(); else { requestFrame(); drawAt(now); }
 */
export declare function settlesSoon(remaining: number): boolean;
export type Easing = (t: number) => number;
/**
 * A CSS-style cubic Bézier curve through (0,0) and (1,1). The same four
 * numbers a designer hands you out of any motion spec.
 */
export declare function cubicBezier(x1: number, y1: number, x2: number, y2: number): Easing;
/**
 * Motion in `count` equal jumps instead of a continuous sweep.
 *
 * Worth more here than anywhere else: every distinct frame is a tile update
 * over Bluetooth, and identical frames are never sent. A transition eased with
 * `steps(4)` sends four updates however many times it is painted.
 */
export declare function steps(count: number, easing?: Easing): Easing;
/** Easing curves, all mapping 0..1 to 0..1. */
export declare const ease: {
    linear: (t: number) => number;
    inQuad: (t: number) => number;
    outQuad: (t: number) => number;
    inOutQuad: (t: number) => number;
    inCubic: (t: number) => number;
    outCubic: (t: number) => number;
    inOutCubic: (t: number) => number;
    inQuart: (t: number) => number;
    outQuart: (t: number) => number;
    inOutQuart: (t: number) => number;
    inExpo: (t: number) => number;
    outExpo: (t: number) => number;
    inOutExpo: (t: number) => number;
    inBack: (t: number) => number;
    outBack: (t: number) => number;
    inOutBack: (t: number) => number;
    outElastic: (t: number) => number;
    outBounce: (t: number) => number;
    /** Something arriving: fast at first, easing to rest. */
    enter: Easing;
    /** Something leaving: slow to start, gone quickly. */
    exit: Easing;
    /** Something moving from one place on screen to another. */
    move: Easing;
    /** A larger change of shape: a long, soft landing. */
    emphasized: Easing;
};
export interface TweenOptions {
    /** Milliseconds. Defaults to the duration the tween was built with. */
    duration?: number;
    easing?: Easing;
    /** Milliseconds to hold the current value before moving. */
    delay?: number;
}
/**
 * A value that animates toward a target over time.
 * Deliberately pull-based: you ask for the value during a paint, rather than
 * having the tween push frames at you. Nothing animates unless something draws.
 */
export declare class Tween {
    private startValue;
    private targetValue;
    private startedAt;
    private duration;
    private easing;
    constructor(value: number, duration?: number, easing?: Easing);
    /**
     * Animate toward a new target from wherever the value currently is. The
     * third argument is a duration in milliseconds, or `{ duration, easing,
     * delay }`. A duration or easing given here is kept for later calls.
     */
    to(target: number, now: number, options?: number | TweenOptions): this;
    /** Jump immediately, with no animation. */
    set(value: number): this;
    private sample;
    valueAt(now: number): number;
    /** How far through the current run it is, 0..1, before easing. */
    progress(now: number): number;
    isSettled(now: number): boolean;
    get target(): number;
    /**
     * The current run, as data: where it started, where it is going, when, for
     * how long and on which curve. For something that plays the run elsewhere —
     * on glasses with custom firmware (`@gabrielevierti/glyph/cfw`) — rather
     * than asking for each frame.
     */
    plan(): {
        from: number;
        to: number;
        startedAt: number;
        duration: number;
        easing: Easing;
    };
}
/** Angular tween that always takes the short way round a circle. */
export declare class AngleTween extends Tween {
    toBearing(target: number, now: number, options?: number | TweenOptions): this;
}
export interface SpringOptions {
    /**
     * How long one swing would take with no damping, in milliseconds. This is
     * the "speed" knob: 200 is brisk, 500 is leisurely. Default 300.
     */
    response?: number;
    /**
     * Damping ratio. 1 arrives without overshooting; below 1 it overshoots and
     * comes back, more so the lower it goes. Default 0.85.
     */
    damping?: number;
    /** How close to the target counts as arrived, in the value's own units. Default 0.01. */
    precision?: number;
}
/** Spring settings that are worth having names for. */
export declare const springs: {
    /** No overshoot, unhurried. Panels and sheets. */
    gentle: {
        response: number;
        damping: number;
    };
    /** No overshoot, quick. The default feel for focus and selection. */
    smooth: {
        response: number;
        damping: number;
    };
    /** A hint of overshoot. Things that answer a gesture. */
    snappy: {
        response: number;
        damping: number;
    };
    /** Visible bounce. Use it once per screen, on the thing you want noticed. */
    bouncy: {
        response: number;
        damping: number;
    };
};
/**
 * A value that moves toward its target like a mass on a damped spring.
 *
 * The reason to prefer it to a tween is what happens when the target changes
 * mid-flight. A tween starts over from a standstill; a spring carries its
 * velocity into the new motion, so a focus marker chasing three quick scroll
 * gestures moves as one continuous thing rather than three.
 *
 * The motion is the closed-form solution of the spring equation, evaluated for
 * whatever time you ask about — there is no simulation step, so it is exactly
 * as pull-based as a tween and indifferent to frame rate.
 */
export declare class Spring {
    private from;
    private velocity;
    private targetValue;
    private startedAt;
    private omega;
    private zeta;
    private precision;
    constructor(value: number, options?: SpringOptions);
    /** Change the spring's character. Takes effect from the next `to`. */
    configure(options: SpringOptions): this;
    /** Displacement from the target, and velocity in units per second. */
    private sample;
    /** Head for a new target, keeping whatever speed it has now. */
    to(target: number, now: number): this;
    /** Jump immediately, at rest. */
    set(value: number): this;
    /** Give it a shove without changing where it is going, in units per second. */
    nudge(velocity: number, now: number): this;
    valueAt(now: number): number;
    /** Units per second. Useful for stretching or tilting something by how fast it is going. */
    velocityAt(now: number): number;
    private atRest;
    isSettled(now: number): boolean;
    get target(): number;
}
/**
 * Something that is in one of several states and takes time to get from one to
 * the next — which tab, which card, which of four layouts.
 *
 * It holds the state being left, the state being entered and how far along the
 * change is, which is exactly what `morph`, `swap` and `iconMorph` want to be
 * given. Components stay stateless; this is the one small thing that remembers.
 *
 *   const view = new StateTransition<"pill" | "card">("pill");
 *   view.go("card", app.now);                       // in onInput
 *   const { from, to, t } = view.at(now);           // in render
 */
export declare class StateTransition<T> {
    private fromState;
    private toState;
    private mix;
    private duration;
    constructor(initial: T, duration?: number, easing?: Easing);
    /**
     * Start changing to `next`. Asking for the state already being entered does
     * nothing. Asking to go back to the one being left retraces the change from
     * where it has got to; anything else starts from the state being entered.
     */
    go(next: T, now: number, options?: number | TweenOptions): this;
    /** Be in `state` now, with no change to animate. */
    set(state: T): this;
    /** The state being entered — or simply the state, once it has arrived. */
    get state(): T;
    /** The state being left. Equal to `state` when nothing is changing. */
    get previous(): T;
    /** Eased progress of the change, 0..1. 1 when at rest. */
    progress(now: number): number;
    /** Everything a morph needs: where from, where to, how far. */
    at(now: number): {
        from: T;
        to: T;
        t: number;
    };
    isSettled(now: number): boolean;
}
/**
 * Whether something is on screen, with time to arrive and time to leave.
 *
 * A stateless component cannot animate its own exit — once you stop calling
 * it, it is gone. This keeps it drawn for as long as the leaving takes:
 *
 *   if (sheet.isVisible(now)) appear(g, box, sheet.value(now), (g) => bottomSheet(g, …));
 */
export declare class Visibility {
    private tween;
    private inMs;
    private outMs;
    private target;
    constructor(shown?: boolean, options?: {
        in?: number;
        out?: number;
        easing?: Easing;
    });
    show(now: number, delay?: number): this;
    hide(now: number, delay?: number): this;
    toggle(now: number): this;
    /** Appear or vanish at once. */
    set(shown: boolean): this;
    /** Where it is heading: shown or hidden. */
    get shown(): boolean;
    /** 0 hidden, 1 fully there. */
    value(now: number): number;
    /** Is there anything to draw — shown, arriving, or not yet finished leaving? */
    isVisible(now: number): boolean;
    isSettled(now: number): boolean;
}
export interface StaggerOptions {
    /** Milliseconds between one item starting and the next. Default 45. */
    each?: number;
    /** Milliseconds each item takes. Default 260. */
    duration?: number;
    easing?: Easing;
    /** Milliseconds before the first item starts. */
    delay?: number;
    /** Which item leads. `end` and `center` need `count`. */
    from?: "start" | "end" | "center";
    count?: number;
}
/**
 * Progress, 0..1, of item `index` in a run of items that start one after
 * another. `elapsed` is milliseconds since the run began — a screen's `age`
 * from its render context is the usual thing to pass.
 *
 * A pure function of its arguments, so there is nothing to create, reset or
 * keep in step with the list it animates.
 */
export declare function stagger(index: number, elapsed: number, options?: StaggerOptions): number;
/**
 * The part of a 0..1 progress that falls between `begin` and `end`, stretched
 * back out to 0..1. How one driver runs several things in sequence:
 *
 *   const box = interval(t, 0, 0.6, ease.move);     // the container moves first
 *   const text = interval(t, 0.4, 1);               // then its contents arrive
 */
export declare function interval(t: number, begin: number, end: number, easing?: Easing): number;
/**
 * A value that passes through several stops. Each stop is `[at, value]`, or
 * `[at, value, easing]` for the curve used on the way *to* that stop.
 *
 *   const lift = keyframes([[0, 0], [0.3, -8, ease.outCubic], [1, 0, ease.outBounce]]);
 *   const y = lift(t);
 */
export declare function keyframes(stops: ReadonlyArray<readonly [number, number, Easing?]>): (t: number) => number;
/**
 * Blend two series point by point — what makes a chart glide from one dataset
 * to another. Series of different lengths are resampled to the longer one, so
 * seven days can turn into twenty-four hours.
 */
export declare function lerpValues(from: readonly number[], to: readonly number[], t: number): number[];
/** 0..1 triangle wave — for pulsing emphasis without a state machine. */
export declare function pulse(now: number, period?: number): number;
/** 0..1 sawtooth: climbs for one period, then starts again. A phase for spinners and sweeps. */
export declare function loop(now: number, period?: number): number;
/** 0..1 sine wave: `pulse` with soft turns. Breathing, bobbing, idling. */
export declare function wave(now: number, period?: number): number;
