let c = null;
function I(e, t = {}) {
  const s = c, i = {
    busy: !1,
    ambient: !1,
    instant: t.instant === !0 || s?.instant === !0,
    snap: Math.max(t.snap ?? 0, s?.snap ?? 0),
    snapped: !1,
    wakeAt: 1 / 0
  };
  c = i;
  try {
    e();
  } finally {
    c = s;
  }
  return s && i.busy && (s.busy = !0), s && i.ambient && (s.ambient = !0), s && i.snapped && (s.snapped = !0), s && (s.wakeAt = Math.min(s.wakeAt, i.wakeAt)), { moving: i.busy || i.ambient, snapped: i.snapped, settling: i.busy, ambient: i.ambient, wakeAt: i.wakeAt };
}
function O(e, t = !1) {
  return I(e, typeof t == "boolean" ? { instant: t } : t).moving;
}
function y(e = "settling") {
  c && (e === "ambient" ? c.ambient = !0 : c.busy = !0);
}
function F(e) {
  !c || !Number.isFinite(e) || (c.wakeAt = Math.min(c.wakeAt, e));
}
function x() {
  return c !== null && c.instant;
}
function w(e) {
  return c === null || !(c.snap > 0) || e > c.snap ? !1 : (c.snapped = !0, !0);
}
function A(e, t, s, i) {
  const r = 3 * e - 3 * s + 1, u = -6 * e + 3 * s, n = 3 * e, a = 3 * t - 3 * i + 1, l = -6 * t + 3 * i, f = 3 * t, m = (h) => ((r * h + u) * h + n) * h, M = (h) => ((a * h + l) * h + f) * h, S = (h) => (3 * r * h + 2 * u) * h + n;
  return (h) => {
    if (!(h > 0)) return 0;
    if (h >= 1) return 1;
    let o = h;
    for (let p = 0; p < 8; p++) {
      const g = m(o) - h;
      if (Math.abs(g) < 1e-6) return M(o);
      const k = S(o);
      if (Math.abs(k) < 1e-6) break;
      o -= g / k;
    }
    let d = 0, V = 1;
    o = h;
    for (let p = 0; p < 24; p++) {
      const g = m(o);
      if (Math.abs(g - h) < 1e-6) break;
      g < h ? d = o : V = o, o = (d + V) / 2;
    }
    return M(o);
  };
}
function B(e, t = (s) => s) {
  const s = Math.max(1, Math.floor(Number.isFinite(e) ? e : 1));
  return (i) => i > 0 ? i >= 1 ? 1 : t(Math.min(s, Math.floor(i * s) + 1) / s) : 0;
}
const b = {
  linear: (e) => e,
  inQuad: (e) => e * e,
  outQuad: (e) => e * (2 - e),
  inOutQuad: (e) => e < 0.5 ? 2 * e * e : -1 + (4 - 2 * e) * e,
  inCubic: (e) => e * e * e,
  outCubic: (e) => 1 - Math.pow(1 - e, 3),
  inOutCubic: (e) => e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2,
  inQuart: (e) => e * e * e * e,
  outQuart: (e) => 1 - Math.pow(1 - e, 4),
  inOutQuart: (e) => e < 0.5 ? 8 * e * e * e * e : 1 - Math.pow(-2 * e + 2, 4) / 2,
  inExpo: (e) => e <= 0 ? 0 : Math.pow(2, 10 * e - 10),
  outExpo: (e) => e >= 1 ? 1 : 1 - Math.pow(2, -10 * e),
  inOutExpo: (e) => e <= 0 ? 0 : e >= 1 ? 1 : e < 0.5 ? Math.pow(2, 20 * e - 10) / 2 : (2 - Math.pow(2, -20 * e + 10)) / 2,
  inBack: (e) => 2.70158 * e * e * e - 1.70158 * e * e,
  outBack: (e) => 1 + 2.70158 * Math.pow(e - 1, 3) + 1.70158 * Math.pow(e - 1, 2),
  inOutBack: (e) => {
    const t = 2.5949095;
    return e < 0.5 ? Math.pow(2 * e, 2) * ((t + 1) * 2 * e - t) / 2 : (Math.pow(2 * e - 2, 2) * ((t + 1) * (e * 2 - 2) + t) + 2) / 2;
  },
  outElastic: (e) => e === 0 || e === 1 ? e : Math.pow(2, -10 * e) * Math.sin((e * 10 - 0.75) * (2 * Math.PI) / 3) + 1,
  outBounce: (e) => e < 1 / 2.75 ? 7.5625 * e * e : e < 2 / 2.75 ? 7.5625 * (e -= 1.5 / 2.75) * e + 0.75 : e < 2.5 / 2.75 ? 7.5625 * (e -= 2.25 / 2.75) * e + 0.9375 : 7.5625 * (e -= 2.625 / 2.75) * e + 0.984375,
  // Named by job rather than by shape, for when the question is "what is this
  // thing doing" and not "which polynomial".
  /** Something arriving: fast at first, easing to rest. */
  enter: A(0, 0, 0.2, 1),
  /** Something leaving: slow to start, gone quickly. */
  exit: A(0.4, 0, 1, 1),
  /** Something moving from one place on screen to another. */
  move: A(0.4, 0, 0.2, 1),
  /** A larger change of shape: a long, soft landing. */
  emphasized: A(0.2, 0, 0, 1)
};
class v {
  startValue;
  targetValue;
  // Minus infinity is "long ago": a tween that has never been sent anywhere is
  // at rest, and says so, whatever the clock reads.
  startedAt = -1 / 0;
  duration;
  easing;
  constructor(t, s = 300, i = b.outCubic) {
    this.startValue = t, this.targetValue = t, this.duration = s, this.easing = i;
  }
  /**
   * Animate toward a new target from wherever the value currently is. The
   * third argument is a duration in milliseconds, or `{ duration, easing,
   * delay }`. A duration or easing given here is kept for later calls.
   */
  to(t, s, i) {
    if (t === this.targetValue) return this;
    const r = typeof i == "number" ? { duration: i } : i ?? {};
    return this.startValue = this.sample(s), this.targetValue = t, this.startedAt = s + Math.max(0, r.delay ?? 0), r.duration !== void 0 && (this.duration = r.duration), r.easing && (this.easing = r.easing), this;
  }
  /** Jump immediately, with no animation. */
  set(t) {
    return this.startValue = t, this.targetValue = t, this.startedAt = -1 / 0, this;
  }
  sample(t) {
    if (this.duration <= 0) return t >= this.startedAt ? this.targetValue : this.startValue;
    const s = (t - this.startedAt) / this.duration;
    return s >= 1 ? this.targetValue : s <= 0 ? this.startValue : this.startValue + (this.targetValue - this.startValue) * this.easing(s);
  }
  valueAt(t) {
    return this.isSettled(t) ? this.targetValue : (y(), this.sample(t));
  }
  /** How far through the current run it is, 0..1, before easing. */
  progress(t) {
    if (this.isSettled(t)) return 1;
    const s = (t - this.startedAt) / this.duration;
    return s <= 0 ? 0 : s;
  }
  isSettled(t) {
    if (x() || this.startValue === this.targetValue) return !0;
    const s = this.startedAt + Math.max(0, this.duration) - t;
    return s <= 0 || w(s);
  }
  get target() {
    return this.targetValue;
  }
  /**
   * The current run, as data: where it started, where it is going, when, for
   * how long and on which curve. For something that plays the run elsewhere —
   * on glasses with custom firmware (`@gabrielevierti/glyph/cfw`) — rather
   * than asking for each frame.
   */
  plan() {
    return { from: this.startValue, to: this.targetValue, startedAt: this.startedAt, duration: this.duration, easing: this.easing };
  }
}
class Q extends v {
  toBearing(t, s, i) {
    const r = ((t - this.target) % 360 + 540) % 360 - 180;
    return this.to(this.target + r, s, i);
  }
}
const N = {
  /** No overshoot, unhurried. Panels and sheets. */
  gentle: { response: 460, damping: 1 },
  /** No overshoot, quick. The default feel for focus and selection. */
  smooth: { response: 300, damping: 1 },
  /** A hint of overshoot. Things that answer a gesture. */
  snappy: { response: 260, damping: 0.8 },
  /** Visible bounce. Use it once per screen, on the thing you want noticed. */
  bouncy: { response: 380, damping: 0.55 }
};
class q {
  from;
  velocity = 0;
  targetValue;
  startedAt = -1 / 0;
  omega;
  zeta;
  precision;
  constructor(t, s = {}) {
    this.from = t, this.targetValue = t, this.omega = 0, this.zeta = 1, this.precision = 0.01, this.configure(s);
  }
  /** Change the spring's character. Takes effect from the next `to`. */
  configure(t) {
    const s = t.response !== void 0 && t.response > 0 ? t.response : 300;
    return this.omega = 2 * Math.PI * 1e3 / s, this.zeta = t.damping !== void 0 && t.damping > 0 ? t.damping : 0.85, t.precision !== void 0 && t.precision > 0 && (this.precision = t.precision), this;
  }
  /** Displacement from the target, and velocity in units per second. */
  sample(t) {
    const s = this.from - this.targetValue, i = this.velocity, r = (t - this.startedAt) / 1e3;
    if (!(r > 0)) return [s, i];
    if (!Number.isFinite(r)) return [0, 0];
    const u = this.omega, n = this.zeta;
    if (n < 0.9999) {
      const o = u * Math.sqrt(1 - n * n), d = Math.exp(-n * u * r), V = Math.cos(o * r), p = Math.sin(o * r), g = (i + n * u * s) / o;
      return [d * (s * V + g * p), d * ((g * o - n * u * s) * V - (s * o + n * u * g) * p)];
    }
    if (n <= 1.0001) {
      const o = Math.exp(-u * r), d = i + u * s;
      return [o * (s + d * r), o * (i - u * d * r)];
    }
    const a = Math.sqrt(n * n - 1), l = -u * (n - a), f = -u * (n + a), m = (i - f * s) / (l - f), M = s - m, S = Math.exp(l * r), h = Math.exp(f * r);
    return [m * S + M * h, m * l * S + M * f * h];
  }
  /** Head for a new target, keeping whatever speed it has now. */
  to(t, s) {
    if (t === this.targetValue) return this;
    const [i, r] = this.sample(s);
    return this.from = this.targetValue + i, this.velocity = r, this.targetValue = t, this.startedAt = s, this;
  }
  /** Jump immediately, at rest. */
  set(t) {
    return this.from = t, this.targetValue = t, this.velocity = 0, this.startedAt = -1 / 0, this;
  }
  /** Give it a shove without changing where it is going, in units per second. */
  nudge(t, s) {
    const [i, r] = this.sample(s);
    return this.from = this.targetValue + i, this.velocity = r + t, this.startedAt = s, this;
  }
  valueAt(t) {
    return this.isSettled(t) ? this.targetValue : (y(), this.targetValue + this.sample(t)[0]);
  }
  /** Units per second. Useful for stretching or tilting something by how fast it is going. */
  velocityAt(t) {
    return this.isSettled(t) ? 0 : this.sample(t)[1];
  }
  atRest(t) {
    const [s, i] = this.sample(t);
    return Math.abs(s) < this.precision && Math.abs(i) / this.omega < this.precision;
  }
  isSettled(t) {
    if (x() || this.atRest(t)) return !0;
    const s = c !== null ? c.snap : 0;
    return s > 0 && this.atRest(t + s) && w(s);
  }
  get target() {
    return this.targetValue;
  }
}
class C {
  fromState;
  toState;
  mix;
  duration;
  constructor(t, s = 320, i = b.move) {
    this.fromState = t, this.toState = t, this.duration = s, this.mix = new v(1, s, i).set(1);
  }
  /**
   * Start changing to `next`. Asking for the state already being entered does
   * nothing. Asking to go back to the one being left retraces the change from
   * where it has got to; anything else starts from the state being entered.
   */
  go(t, s, i) {
    if (Object.is(t, this.toState)) return this;
    const r = typeof i == "number" ? { duration: i } : i ?? {}, u = r.duration ?? this.duration, n = this.mix.isSettled(s) ? 1 : this.mix.valueAt(s);
    return n < 1 && Object.is(t, this.fromState) ? (this.fromState = this.toState, this.toState = t, this.mix.set(1 - n).to(1, s, { ...r, duration: Math.max(1, u * n) }), this) : (this.fromState = this.toState, this.toState = t, this.mix.set(0).to(1, s, { ...r, duration: u }), this);
  }
  /** Be in `state` now, with no change to animate. */
  set(t) {
    return this.fromState = t, this.toState = t, this.mix.set(1), this;
  }
  /** The state being entered — or simply the state, once it has arrived. */
  get state() {
    return this.toState;
  }
  /** The state being left. Equal to `state` when nothing is changing. */
  get previous() {
    return this.fromState;
  }
  /** Eased progress of the change, 0..1. 1 when at rest. */
  progress(t) {
    return this.mix.valueAt(t);
  }
  /** Everything a morph needs: where from, where to, how far. */
  at(t) {
    const s = this.mix.valueAt(t);
    return s >= 1 ? { from: this.toState, to: this.toState, t: 1 } : { from: this.fromState, to: this.toState, t: s };
  }
  isSettled(t) {
    return this.mix.isSettled(t);
  }
}
class E {
  tween;
  inMs;
  outMs;
  target;
  constructor(t = !1, s = {}) {
    this.inMs = s.in ?? 260, this.outMs = s.out ?? 180, this.target = t, this.tween = new v(t ? 1 : 0, this.inMs, s.easing ?? b.move).set(t ? 1 : 0);
  }
  show(t, s = 0) {
    return this.target = !0, this.tween.to(1, t, { duration: this.inMs, delay: s }), this;
  }
  hide(t, s = 0) {
    return this.target = !1, this.tween.to(0, t, { duration: this.outMs, delay: s }), this;
  }
  toggle(t) {
    return this.target ? this.hide(t) : this.show(t);
  }
  /** Appear or vanish at once. */
  set(t) {
    return this.target = t, this.tween.set(t ? 1 : 0), this;
  }
  /** Where it is heading: shown or hidden. */
  get shown() {
    return this.target;
  }
  /** 0 hidden, 1 fully there. */
  value(t) {
    return this.tween.valueAt(t);
  }
  /** Is there anything to draw — shown, arriving, or not yet finished leaving? */
  isVisible(t) {
    return this.target || !this.tween.isSettled(t);
  }
  isSettled(t) {
    return this.tween.isSettled(t);
  }
}
function T(e, t, s = {}) {
  if (x() || !Number.isFinite(t)) return 1;
  const i = s.each ?? 45, r = Math.max(1, s.duration ?? 260), u = s.count ?? 0, n = s.from === "end" ? Math.max(0, u - 1 - e) : s.from === "center" ? Math.abs(e - (u - 1) / 2) : e, a = (t - (s.delay ?? 0) - n * i) / r;
  return a >= 1 || w((1 - a) * r) ? 1 : (y(), a <= 0 ? 0 : (s.easing ?? b.enter)(a));
}
function j(e, t, s, i = b.linear) {
  if (!(s > t)) return e >= s ? 1 : 0;
  const r = (e - t) / (s - t);
  return r <= 0 ? 0 : r >= 1 ? 1 : i(r);
}
function P(e) {
  const t = [...e].sort((s, i) => s[0] - i[0]);
  return (s) => {
    if (t.length === 0) return 0;
    if (!(s > t[0][0])) return t[0][1];
    for (let i = 1; i < t.length; i++) {
      const [r, u, n] = t[i];
      if (s <= r) {
        const [a, l] = t[i - 1], f = r === a ? 1 : (s - a) / (r - a);
        return l + (u - l) * (n ?? b.linear)(f);
      }
    }
    return t[t.length - 1][1];
  };
}
function R(e, t, s) {
  const i = s <= 0 ? 0 : s >= 1 ? 1 : s;
  if (i === 0) return [...e];
  if (i === 1) return [...t];
  const r = Math.max(e.length, t.length), u = (a, l) => {
    if (a.length === 0) return 0;
    if (a.length === r || r === 1) return a[Math.min(l, a.length - 1)];
    const f = l / (r - 1) * (a.length - 1), m = Math.floor(f), M = Math.min(a.length - 1, m + 1);
    return a[m] + (a[M] - a[m]) * (f - m);
  }, n = new Array(r);
  for (let a = 0; a < r; a++) {
    const l = u(e, a), f = u(t, a);
    n[a] = l + (f - l) * i;
  }
  return n;
}
function X(e, t = 1e3) {
  const s = e % t / t;
  return s < 0.5 ? s * 2 : 2 - s * 2;
}
function z(e, t = 1e3) {
  return !(t > 0) || !Number.isFinite(e) ? 0 : (e % t + t) % t / t;
}
function Y(e, t = 1e3) {
  return 0.5 - 0.5 * Math.cos(z(e, t) * Math.PI * 2);
}
export {
  Q as A,
  q as S,
  v as T,
  E as V,
  C as a,
  z as b,
  A as c,
  x as d,
  b as e,
  y as f,
  N as g,
  T as h,
  j as i,
  B as j,
  P as k,
  R as l,
  I as m,
  X as p,
  F as r,
  w as s,
  O as t,
  Y as w
};
