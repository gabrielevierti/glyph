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

// ─────────────────────────────────────────────────────────────────────────────
// Frame demand
// ─────────────────────────────────────────────────────────────────────────────

interface MotionScope {
  /** Something read during this paint has not settled. */
  busy: boolean;
  /** Something read during this paint moves without ever settling. */
  ambient: boolean;
  /** Motion is switched off: every value reports its resting state. */
  instant: boolean;
  /** Anything that will have settled within this many milliseconds reports settled now. */
  snap: number;
  /** A value was reported settled early because of `snap`. */
  snapped: boolean;
  /** The earliest moment anything said it will next change. */
  wakeAt: number;
}

/**
 * The paint in progress, if there is one.
 *
 * A module-level variable, which this codebase otherwise avoids — but it is
 * set and cleared within one synchronous call, so two apps, a test and the app
 * it is testing, or a layer and its parent cannot see each other's. It is the
 * same trick a signals library uses to know who is reading.
 */
let scope: MotionScope | null = null;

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
export function measureMotion(paint: () => void, options: MotionOptions = {}): MotionReport {
  const outer = scope;
  const mine: MotionScope = {
    busy: false,
    ambient: false,
    instant: options.instant === true || outer?.instant === true,
    snap: Math.max(options.snap ?? 0, outer?.snap ?? 0),
    snapped: false,
    wakeAt: Infinity
  };
  scope = mine;
  try {
    paint();
  } finally {
    scope = outer;
  }
  if (outer && mine.busy) outer.busy = true;
  if (outer && mine.ambient) outer.ambient = true;
  if (outer && mine.snapped) outer.snapped = true;
  if (outer) outer.wakeAt = Math.min(outer.wakeAt, mine.wakeAt);
  return { moving: mine.busy || mine.ambient, snapped: mine.snapped, settling: mine.busy, ambient: mine.ambient, wakeAt: mine.wakeAt };
}

/**
 * Run a paint and report whether anything it read is still moving.
 *
 * `GlyphApp` wraps every paint in this; call it yourself if you run your own
 * paint loop. With `instant` set, every motion value read inside answers with
 * its resting state — one switch that turns all motion off without a single
 * screen knowing. The second argument is that switch, or `{ instant, snap }`.
 */
export function trackMotion(paint: () => void, options: boolean | MotionOptions = false): boolean {
  return measureMotion(paint, typeof options === "boolean" ? { instant: options } : options).moving;
}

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
export function requestFrame(kind: "settling" | "ambient" = "settling"): void {
  if (!scope) return;
  if (kind === "ambient") scope.ambient = true; else scope.busy = true;
}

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
export function requestFrameAt(time: number): void {
  if (!scope || !Number.isFinite(time)) return;
  scope.wakeAt = Math.min(scope.wakeAt, time);
}

/** Is motion switched off for the paint in progress? */
export function motionIsOff(): boolean {
  return scope !== null && scope.instant;
}

/**
 * Is something with `remaining` milliseconds left to run as good as finished,
 * for the paint in progress? True when the display will not get another frame
 * before it has. Use it in a hand-rolled animation that has an end:
 *
 *   const left = endsAt - now;
 *   if (left <= 0 || settlesSoon(left)) drawFinished(); else { requestFrame(); drawAt(now); }
 */
export function settlesSoon(remaining: number): boolean {
  if (scope === null || !(scope.snap > 0) || remaining > scope.snap) return false;
  scope.snapped = true;
  return true;
}

// ─────────────────────────────────────────────────────────────────────────────
// Easing
// ─────────────────────────────────────────────────────────────────────────────

export type Easing = (t: number) => number;

/**
 * A CSS-style cubic Bézier curve through (0,0) and (1,1). The same four
 * numbers a designer hands you out of any motion spec.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Easing {
  const ax = 3 * x1 - 3 * x2 + 1, bx = -6 * x1 + 3 * x2, cx = 3 * x1;
  const ay = 3 * y1 - 3 * y2 + 1, by = -6 * y1 + 3 * y2, cy = 3 * y1;
  const sampleX = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sampleY = (u: number) => ((ay * u + by) * u + cy) * u;
  const slopeX = (u: number) => (3 * ax * u + 2 * bx) * u + cx;

  return (t: number): number => {
    if (!(t > 0)) return 0;
    if (t >= 1) return 1;
    // Newton first: three or four steps on a curve this tame.
    let u = t;
    for (let i = 0; i < 8; i++) {
      const error = sampleX(u) - t;
      if (Math.abs(error) < 1e-6) return sampleY(u);
      const slope = slopeX(u);
      if (Math.abs(slope) < 1e-6) break;
      u -= error / slope;
    }
    // A flat stretch defeats Newton; bisection cannot fail.
    let lo = 0, hi = 1;
    u = t;
    for (let i = 0; i < 24; i++) {
      const x = sampleX(u);
      if (Math.abs(x - t) < 1e-6) break;
      if (x < t) lo = u; else hi = u;
      u = (lo + hi) / 2;
    }
    return sampleY(u);
  };
}

/**
 * Motion in `count` equal jumps instead of a continuous sweep.
 *
 * Worth more here than anywhere else: every distinct frame is a tile update
 * over Bluetooth, and identical frames are never sent. A transition eased with
 * `steps(4)` sends four updates however many times it is painted.
 */
export function steps(count: number, easing: Easing = (t) => t): Easing {
  const n = Math.max(1, Math.floor(Number.isFinite(count) ? count : 1));
  return (t: number): number => {
    if (!(t > 0)) return 0;
    if (t >= 1) return 1;
    return easing(Math.min(n, Math.floor(t * n) + 1) / n);
  };
}

/** Easing curves, all mapping 0..1 to 0..1. */
export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => t * (2 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  inCubic: (t: number) => t * t * t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inQuart: (t: number) => t * t * t * t,
  outQuart: (t: number) => 1 - Math.pow(1 - t, 4),
  inOutQuart: (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  inExpo: (t: number) => (t <= 0 ? 0 : Math.pow(2, 10 * t - 10)),
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutExpo: (t: number) =>
    t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  inBack: (t: number) => 2.70158 * t * t * t - 1.70158 * t * t,
  outBack: (t: number) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
  inOutBack: (t: number) => {
    const k = 1.70158 * 1.525;
    return t < 0.5
      ? (Math.pow(2 * t, 2) * ((k + 1) * 2 * t - k)) / 2
      : (Math.pow(2 * t - 2, 2) * ((k + 1) * (t * 2 - 2) + k) + 2) / 2;
  },
  outElastic: (t: number) =>
    t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin(((t * 10 - 0.75) * (2 * Math.PI)) / 3) + 1,
  outBounce: (t: number) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },

  // Named by job rather than by shape, for when the question is "what is this
  // thing doing" and not "which polynomial".
  /** Something arriving: fast at first, easing to rest. */
  enter: cubicBezier(0, 0, 0.2, 1),
  /** Something leaving: slow to start, gone quickly. */
  exit: cubicBezier(0.4, 0, 1, 1),
  /** Something moving from one place on screen to another. */
  move: cubicBezier(0.4, 0, 0.2, 1),
  /** A larger change of shape: a long, soft landing. */
  emphasized: cubicBezier(0.2, 0, 0, 1)
};

// ─────────────────────────────────────────────────────────────────────────────
// Tweens
// ─────────────────────────────────────────────────────────────────────────────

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
export class Tween {
  private startValue: number;
  private targetValue: number;
  // Minus infinity is "long ago": a tween that has never been sent anywhere is
  // at rest, and says so, whatever the clock reads.
  private startedAt = -Infinity;
  private duration: number;
  private easing: Easing;

  constructor(value: number, duration = 300, easing: Easing = ease.outCubic) {
    this.startValue = value;
    this.targetValue = value;
    this.duration = duration;
    this.easing = easing;
  }

  /**
   * Animate toward a new target from wherever the value currently is. The
   * third argument is a duration in milliseconds, or `{ duration, easing,
   * delay }`. A duration or easing given here is kept for later calls.
   */
  to(target: number, now: number, options?: number | TweenOptions): this {
    if (target === this.targetValue) return this;
    const o: TweenOptions = typeof options === "number" ? { duration: options } : options ?? {};
    this.startValue = this.sample(now);
    this.targetValue = target;
    this.startedAt = now + Math.max(0, o.delay ?? 0);
    if (o.duration !== undefined) this.duration = o.duration;
    if (o.easing) this.easing = o.easing;
    return this;
  }

  /** Jump immediately, with no animation. */
  set(value: number): this {
    this.startValue = value;
    this.targetValue = value;
    this.startedAt = -Infinity;
    return this;
  }

  private sample(now: number): number {
    if (this.duration <= 0) return now >= this.startedAt ? this.targetValue : this.startValue;
    const t = (now - this.startedAt) / this.duration;
    if (t >= 1) return this.targetValue;
    if (t <= 0) return this.startValue;
    return this.startValue + (this.targetValue - this.startValue) * this.easing(t);
  }

  valueAt(now: number): number {
    if (this.isSettled(now)) return this.targetValue;
    requestFrame();
    return this.sample(now);
  }

  /** How far through the current run it is, 0..1, before easing. */
  progress(now: number): number {
    if (this.isSettled(now)) return 1;
    const t = (now - this.startedAt) / this.duration;
    return t <= 0 ? 0 : t;
  }

  isSettled(now: number): boolean {
    if (motionIsOff() || this.startValue === this.targetValue) return true;
    const remaining = this.startedAt + Math.max(0, this.duration) - now;
    return remaining <= 0 || settlesSoon(remaining);
  }

  get target(): number { return this.targetValue; }

  /**
   * The current run, as data: where it started, where it is going, when, for
   * how long and on which curve. For something that plays the run elsewhere —
   * on glasses with custom firmware (`@gabrielevierti/glyph/cfw`) — rather
   * than asking for each frame.
   */
  plan(): { from: number; to: number; startedAt: number; duration: number; easing: Easing } {
    return { from: this.startValue, to: this.targetValue, startedAt: this.startedAt, duration: this.duration, easing: this.easing };
  }
}

/** Angular tween that always takes the short way round a circle. */
export class AngleTween extends Tween {
  toBearing(target: number, now: number, options?: number | TweenOptions): this {
    const delta = ((target - this.target) % 360 + 540) % 360 - 180;
    return this.to(this.target + delta, now, options);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Springs
// ─────────────────────────────────────────────────────────────────────────────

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
export const springs = {
  /** No overshoot, unhurried. Panels and sheets. */
  gentle: { response: 460, damping: 1 },
  /** No overshoot, quick. The default feel for focus and selection. */
  smooth: { response: 300, damping: 1 },
  /** A hint of overshoot. Things that answer a gesture. */
  snappy: { response: 260, damping: 0.8 },
  /** Visible bounce. Use it once per screen, on the thing you want noticed. */
  bouncy: { response: 380, damping: 0.55 }
} satisfies Record<string, SpringOptions>;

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
export class Spring {
  private from: number;
  private velocity = 0;
  private targetValue: number;
  private startedAt = -Infinity;
  private omega: number;
  private zeta: number;
  private precision: number;

  constructor(value: number, options: SpringOptions = {}) {
    this.from = value;
    this.targetValue = value;
    this.omega = 0;
    this.zeta = 1;
    this.precision = 0.01;
    this.configure(options);
  }

  /** Change the spring's character. Takes effect from the next `to`. */
  configure(options: SpringOptions): this {
    const response = options.response !== undefined && options.response > 0 ? options.response : 300;
    this.omega = (2 * Math.PI * 1000) / response;
    this.zeta = options.damping !== undefined && options.damping > 0 ? options.damping : 0.85;
    if (options.precision !== undefined && options.precision > 0) this.precision = options.precision;
    return this;
  }

  /** Displacement from the target, and velocity in units per second. */
  private sample(now: number): [number, number] {
    const x0 = this.from - this.targetValue;
    const v0 = this.velocity;
    const t = (now - this.startedAt) / 1000;
    if (!(t > 0)) return [x0, v0];
    if (!Number.isFinite(t)) return [0, 0];
    const w = this.omega;
    const z = this.zeta;

    if (z < 0.9999) {
      const wd = w * Math.sqrt(1 - z * z);
      const decay = Math.exp(-z * w * t);
      const c = Math.cos(wd * t), s = Math.sin(wd * t);
      const b = (v0 + z * w * x0) / wd;
      return [decay * (x0 * c + b * s), decay * ((b * wd - z * w * x0) * c - (x0 * wd + z * w * b) * s)];
    }
    if (z <= 1.0001) {
      const decay = Math.exp(-w * t);
      const k = v0 + w * x0;
      return [decay * (x0 + k * t), decay * (v0 - w * k * t)];
    }
    const root = Math.sqrt(z * z - 1);
    const r1 = -w * (z - root), r2 = -w * (z + root);
    const a = (v0 - r2 * x0) / (r1 - r2);
    const b = x0 - a;
    const e1 = Math.exp(r1 * t), e2 = Math.exp(r2 * t);
    return [a * e1 + b * e2, a * r1 * e1 + b * r2 * e2];
  }

  /** Head for a new target, keeping whatever speed it has now. */
  to(target: number, now: number): this {
    if (target === this.targetValue) return this;
    const [x, v] = this.sample(now);
    this.from = this.targetValue + x;
    this.velocity = v;
    this.targetValue = target;
    this.startedAt = now;
    return this;
  }

  /** Jump immediately, at rest. */
  set(value: number): this {
    this.from = value;
    this.targetValue = value;
    this.velocity = 0;
    this.startedAt = -Infinity;
    return this;
  }

  /** Give it a shove without changing where it is going, in units per second. */
  nudge(velocity: number, now: number): this {
    const [x, v] = this.sample(now);
    this.from = this.targetValue + x;
    this.velocity = v + velocity;
    this.startedAt = now;
    return this;
  }

  valueAt(now: number): number {
    if (this.isSettled(now)) return this.targetValue;
    requestFrame();
    return this.targetValue + this.sample(now)[0];
  }

  /** Units per second. Useful for stretching or tilting something by how fast it is going. */
  velocityAt(now: number): number {
    if (this.isSettled(now)) return 0;
    return this.sample(now)[1];
  }

  private atRest(now: number): boolean {
    const [x, v] = this.sample(now);
    return Math.abs(x) < this.precision && Math.abs(v) / this.omega < this.precision;
  }

  isSettled(now: number): boolean {
    if (motionIsOff() || this.atRest(now)) return true;
    // A spring has no end time to count down to, so ask the question the other
    // way round: will it be at rest by the time the next frame could land?
    const horizon = scope !== null ? scope.snap : 0;
    return horizon > 0 && this.atRest(now + horizon) && settlesSoon(horizon);
  }

  get target(): number { return this.targetValue; }
}

// ─────────────────────────────────────────────────────────────────────────────
// State: what is showing, and what it is turning into
// ─────────────────────────────────────────────────────────────────────────────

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
export class StateTransition<T> {
  private fromState: T;
  private toState: T;
  private mix: Tween;
  private duration: number;

  constructor(initial: T, duration = 320, easing: Easing = ease.move) {
    this.fromState = initial;
    this.toState = initial;
    this.duration = duration;
    this.mix = new Tween(1, duration, easing).set(1);
  }

  /**
   * Start changing to `next`. Asking for the state already being entered does
   * nothing. Asking to go back to the one being left retraces the change from
   * where it has got to; anything else starts from the state being entered.
   */
  go(next: T, now: number, options?: number | TweenOptions): this {
    if (Object.is(next, this.toState)) return this;
    const o: TweenOptions = typeof options === "number" ? { duration: options } : options ?? {};
    const duration = o.duration ?? this.duration;
    const done = this.mix.isSettled(now) ? 1 : this.mix.valueAt(now);

    if (done < 1 && Object.is(next, this.fromState)) {
      this.fromState = this.toState;
      this.toState = next;
      this.mix.set(1 - done).to(1, now, { ...o, duration: Math.max(1, duration * done) });
      return this;
    }
    this.fromState = this.toState;
    this.toState = next;
    this.mix.set(0).to(1, now, { ...o, duration });
    return this;
  }

  /** Be in `state` now, with no change to animate. */
  set(state: T): this {
    this.fromState = state;
    this.toState = state;
    this.mix.set(1);
    return this;
  }

  /** The state being entered — or simply the state, once it has arrived. */
  get state(): T { return this.toState; }
  /** The state being left. Equal to `state` when nothing is changing. */
  get previous(): T { return this.fromState; }

  /** Eased progress of the change, 0..1. 1 when at rest. */
  progress(now: number): number {
    return this.mix.valueAt(now);
  }

  /** Everything a morph needs: where from, where to, how far. */
  at(now: number): { from: T; to: T; t: number } {
    const t = this.mix.valueAt(now);
    return t >= 1 ? { from: this.toState, to: this.toState, t: 1 } : { from: this.fromState, to: this.toState, t };
  }

  isSettled(now: number): boolean { return this.mix.isSettled(now); }
}

/**
 * Whether something is on screen, with time to arrive and time to leave.
 *
 * A stateless component cannot animate its own exit — once you stop calling
 * it, it is gone. This keeps it drawn for as long as the leaving takes:
 *
 *   if (sheet.isVisible(now)) appear(g, box, sheet.value(now), (g) => bottomSheet(g, …));
 */
export class Visibility {
  private tween: Tween;
  private inMs: number;
  private outMs: number;
  private target: boolean;

  constructor(shown = false, options: { in?: number; out?: number; easing?: Easing } = {}) {
    this.inMs = options.in ?? 260;
    this.outMs = options.out ?? 180;
    this.target = shown;
    this.tween = new Tween(shown ? 1 : 0, this.inMs, options.easing ?? ease.move).set(shown ? 1 : 0);
  }

  show(now: number, delay = 0): this {
    this.target = true;
    this.tween.to(1, now, { duration: this.inMs, delay });
    return this;
  }

  hide(now: number, delay = 0): this {
    this.target = false;
    this.tween.to(0, now, { duration: this.outMs, delay });
    return this;
  }

  toggle(now: number): this { return this.target ? this.hide(now) : this.show(now); }

  /** Appear or vanish at once. */
  set(shown: boolean): this {
    this.target = shown;
    this.tween.set(shown ? 1 : 0);
    return this;
  }

  /** Where it is heading: shown or hidden. */
  get shown(): boolean { return this.target; }

  /** 0 hidden, 1 fully there. */
  value(now: number): number { return this.tween.valueAt(now); }

  /** Is there anything to draw — shown, arriving, or not yet finished leaving? */
  isVisible(now: number): boolean { return this.target || !this.tween.isSettled(now); }

  isSettled(now: number): boolean { return this.tween.isSettled(now); }
}

// ─────────────────────────────────────────────────────────────────────────────
// Choreography
// ─────────────────────────────────────────────────────────────────────────────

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
export function stagger(index: number, elapsed: number, options: StaggerOptions = {}): number {
  // No clock is "long ago": a tool rendering one still frame gets the settled picture.
  if (motionIsOff() || !Number.isFinite(elapsed)) return 1;
  const each = options.each ?? 45;
  const duration = Math.max(1, options.duration ?? 260);
  const count = options.count ?? 0;
  const order = options.from === "end" ? Math.max(0, count - 1 - index)
    : options.from === "center" ? Math.abs(index - (count - 1) / 2)
      : index;
  const t = (elapsed - (options.delay ?? 0) - order * each) / duration;
  if (t >= 1 || settlesSoon((1 - t) * duration)) return 1;
  requestFrame();
  return t <= 0 ? 0 : (options.easing ?? ease.enter)(t);
}

/**
 * The part of a 0..1 progress that falls between `begin` and `end`, stretched
 * back out to 0..1. How one driver runs several things in sequence:
 *
 *   const box = interval(t, 0, 0.6, ease.move);     // the container moves first
 *   const text = interval(t, 0.4, 1);               // then its contents arrive
 */
export function interval(t: number, begin: number, end: number, easing: Easing = ease.linear): number {
  if (!(end > begin)) return t >= end ? 1 : 0;
  const local = (t - begin) / (end - begin);
  return local <= 0 ? 0 : local >= 1 ? 1 : easing(local);
}

/**
 * A value that passes through several stops. Each stop is `[at, value]`, or
 * `[at, value, easing]` for the curve used on the way *to* that stop.
 *
 *   const lift = keyframes([[0, 0], [0.3, -8, ease.outCubic], [1, 0, ease.outBounce]]);
 *   const y = lift(t);
 */
export function keyframes(stops: ReadonlyArray<readonly [number, number, Easing?]>): (t: number) => number {
  const sorted = [...stops].sort((a, b) => a[0] - b[0]);
  return (t: number): number => {
    if (sorted.length === 0) return 0;
    if (!(t > sorted[0][0])) return sorted[0][1];
    for (let i = 1; i < sorted.length; i++) {
      const [at, value, easing] = sorted[i];
      if (t <= at) {
        const [prevAt, prevValue] = sorted[i - 1];
        const local = at === prevAt ? 1 : (t - prevAt) / (at - prevAt);
        return prevValue + (value - prevValue) * (easing ?? ease.linear)(local);
      }
    }
    return sorted[sorted.length - 1][1];
  };
}

/**
 * Blend two series point by point — what makes a chart glide from one dataset
 * to another. Series of different lengths are resampled to the longer one, so
 * seven days can turn into twenty-four hours.
 */
export function lerpValues(from: readonly number[], to: readonly number[], t: number): number[] {
  const k = t <= 0 ? 0 : t >= 1 ? 1 : t;
  if (k === 0) return [...from];
  if (k === 1) return [...to];
  const n = Math.max(from.length, to.length);
  const at = (values: readonly number[], i: number): number => {
    if (values.length === 0) return 0;
    if (values.length === n || n === 1) return values[Math.min(i, values.length - 1)];
    const pos = (i / (n - 1)) * (values.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(values.length - 1, lo + 1);
    return values[lo] + (values[hi] - values[lo]) * (pos - lo);
  };
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const a = at(from, i), b = at(to, i);
    out[i] = a + (b - a) * k;
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Loops
// ─────────────────────────────────────────────────────────────────────────────

/** 0..1 triangle wave — for pulsing emphasis without a state machine. */
export function pulse(now: number, period = 1000): number {
  const t = (now % period) / period;
  return t < 0.5 ? t * 2 : 2 - t * 2;
}

/** 0..1 sawtooth: climbs for one period, then starts again. A phase for spinners and sweeps. */
export function loop(now: number, period = 1000): number {
  if (!(period > 0) || !Number.isFinite(now)) return 0;
  return (((now % period) + period) % period) / period;
}

/** 0..1 sine wave: `pulse` with soft turns. Breathing, bobbing, idling. */
export function wave(now: number, period = 1000): number {
  return 0.5 - 0.5 * Math.cos(loop(now, period) * Math.PI * 2);
}
