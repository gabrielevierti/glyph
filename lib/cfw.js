import { e as F } from "./chunks/animate.js";
class b {
  data = new Uint8Array(64);
  length = 0;
  room(t) {
    if (this.length + t <= this.data.length) return;
    const e = new Uint8Array(Math.max(this.data.length * 2, this.length + t));
    e.set(this.data.subarray(0, this.length)), this.data = e;
  }
  u8(t) {
    return this.room(1), this.data[this.length++] = t & 255, this;
  }
  s8(t) {
    return this.u8(t < 0 ? t + 256 : t);
  }
  u16(t) {
    return this.u8(t).u8(t >>> 8);
  }
  s16(t) {
    return this.u16(t < 0 ? t + 65536 : t);
  }
  u32(t) {
    return this.u16(t & 65535).u16(t >>> 16);
  }
  f32(t) {
    const e = new DataView(new ArrayBuffer(4));
    e.setFloat32(0, t, !0);
    for (let n = 0; n < 4; n++) this.u8(e.getUint8(n));
    return this;
  }
  bytes(t) {
    return this.room(t.length), this.data.set(t, this.length), this.length += t.length, this;
  }
  /** An extended integer: 1 to 5 bytes, the first byte's leading ones saying how many follow. */
  extended(t, e = !0) {
    const n = t | 0, i = (o) => e ? n >= -(2 ** (o - 1)) && n < 2 ** (o - 1) : n >= 0 && n < 2 ** o, s = (o) => e && n < 0 ? n + 2 ** o : n;
    if (i(7)) return this.u8(s(7));
    if (i(14)) {
      const o = s(14);
      return this.u8(128 | o >>> 8).u8(o);
    }
    if (i(21)) {
      const o = s(21);
      return this.u8(192 | o >>> 16).u8(o >>> 8).u8(o);
    }
    if (i(28)) {
      const o = s(28);
      return this.u8(224 | o >>> 24).u8(o >>> 16).u8(o >>> 8).u8(o);
    }
    const r = n >>> 0;
    return this.u8(240).u8(r >>> 24).u8(r >>> 16).u8(r >>> 8).u8(r);
  }
  done() {
    return this.data.slice(0, this.length);
  }
}
class N {
  constructor(t, e = 0, n = t.length) {
    this.data = t, this.at = e, this.end = n;
  }
  data;
  at;
  end;
  get remaining() {
    return this.end - this.at;
  }
  u8() {
    if (this.at >= this.end) throw new RangeError("Glyph CFW: truncated draw data");
    return this.data[this.at++];
  }
  s8() {
    return this.u8() << 24 >> 24;
  }
  u16() {
    return this.u8() | this.u8() << 8;
  }
  s16() {
    return this.u16() << 16 >> 16;
  }
  f32() {
    const t = new DataView(new ArrayBuffer(4));
    for (let e = 0; e < 4; e++) t.setUint8(e, this.u8());
    return t.getFloat32(0, !0);
  }
  take(t) {
    if (t < 0 || t > this.remaining) throw new RangeError("Glyph CFW: truncated draw data");
    const e = this.data.subarray(this.at, this.at + t);
    return this.at += t, e;
  }
  /** An extended integer, as the firmware reads it. A first byte of 0xf1 to 0xff is not one. */
  extended(t = !0, e = this.u8()) {
    const n = e < 128 ? 1 : e < 192 ? 2 : e < 224 ? 3 : e < 240 ? 4 : e === 240 ? 5 : 0;
    if (n === 0) throw new RangeError("Glyph CFW: reserved extended-integer prefix");
    let i = n === 5 ? 0 : e & (1 << 8 - n) - 1;
    for (let r = 1; r < n; r++) i = (i << 8 | this.u8()) >>> 0;
    const s = [7, 14, 21, 28, 32][n - 1];
    return t && s < 32 && i & 1 << s - 1 && (i -= 2 ** s), t ? i | 0 : i >>> 0;
  }
}
const d = {
  PUSH_I32: 1,
  PUSH_F32: 2,
  DUP: 3,
  DROP: 4,
  SWAP: 5,
  IADD: 16,
  ISUB: 17,
  IMUL: 18,
  IDIV: 19,
  IMOD: 20,
  INEG: 21,
  IMIN: 22,
  IMAX: 23,
  FADD: 32,
  FSUB: 33,
  FMUL: 34,
  FDIV: 35,
  FNEG: 36,
  FMIN: 37,
  FMAX: 38,
  I2F: 48,
  F2I: 49,
  TIME: 50,
  FADE: 51,
  LERP: 64,
  SMOOTHSTEP: 65,
  EASE_IN_QUAD: 66,
  EASE_OUT_QUAD: 67,
  EASE_IN_OUT_QUAD: 68,
  EASE_IN_CUBIC: 69,
  EASE_OUT_CUBIC: 70,
  EASE_IN_OUT_CUBIC: 71
}, Q = 1024, ot = 32, ht = {
  smoothstep: d.SMOOTHSTEP,
  inQuad: d.EASE_IN_QUAD,
  outQuad: d.EASE_OUT_QUAD,
  inOutQuad: d.EASE_IN_OUT_QUAD,
  inCubic: d.EASE_IN_CUBIC,
  outCubic: d.EASE_OUT_CUBIC,
  inOutCubic: d.EASE_IN_OUT_CUBIC
};
class A {
  constructor(t, e) {
    this.kind = t, this.code = e;
  }
  kind;
  code;
  /** @internal */
  static make(t, e) {
    return new A(t, e);
  }
  binary(t, e, n) {
    const i = Y(t, this.kind);
    if (i.kind !== this.kind) throw new TypeError(`Glyph CFW: an ${this.kind} with an ${i.kind}; convert one with toInt() or toFloat()`);
    return new A(this.kind, [...this.code, ...i.code, this.kind === "i32" ? e : n]);
  }
  add(t) {
    return this.binary(t, d.IADD, d.FADD);
  }
  sub(t) {
    return this.binary(t, d.ISUB, d.FSUB);
  }
  mul(t) {
    return this.binary(t, d.IMUL, d.FMUL);
  }
  div(t) {
    return this.binary(t, d.IDIV, d.FDIV);
  }
  min(t) {
    return this.binary(t, d.IMIN, d.FMIN);
  }
  max(t) {
    return this.binary(t, d.IMAX, d.FMAX);
  }
  neg() {
    return new A(this.kind, [...this.code, this.kind === "i32" ? d.INEG : d.FNEG]);
  }
  mod(t) {
    if (this.kind !== "i32") throw new TypeError("Glyph CFW: mod() is for integers");
    return this.binary(t, d.IMOD, d.IMOD);
  }
  /** Clamp to `lo`..`hi`. */
  clamp(t, e) {
    return this.max(t).min(e);
  }
  toFloat() {
    return this.kind === "f32" ? this : new A("f32", [...this.code, d.I2F]);
  }
  /** Truncates toward zero, as the firmware does. */
  toInt() {
    return this.kind === "i32" ? this : new A("i32", [...this.code, d.F2I]);
  }
  /** To the nearest integer, halves away from zero. */
  round() {
    return this.kind === "i32" ? this : this.max(0).add(0.5).toInt().sub(this.neg().max(0).add(0.5).toInt());
  }
  /** One of the firmware's curves of this, which it first clamps to 0..1. */
  curve(t) {
    return new A("f32", [...this.toFloat().code, ht[t]]);
  }
  /** a + (b − a) × this. */
  lerp(t, e) {
    const n = Y(t, "f32").toFloat(), i = Y(e, "f32").toFloat();
    return new A("f32", [...n.code, ...i.code, ...this.toFloat().code, d.LERP]);
  }
  /** The program, as the firmware reads it. */
  encode() {
    const t = new b();
    for (let n = 0; n < this.code.length; n++) {
      const i = this.code[n];
      t.u8(i), i === d.PUSH_I32 ? t.extended(this.code[++n]) : i === d.PUSH_F32 && t.f32(this.code[++n]);
    }
    const e = t.done();
    if (e.length > Q) throw new RangeError(`Glyph CFW: an expression of ${e.length} bytes; the firmware runs up to ${Q}`);
    return e;
  }
  /** What it evaluates to, `elapsed` milliseconds after the list was presented. */
  valueAt(t) {
    return nt(this.encode(), t).value;
  }
}
function Y(a, t) {
  return a instanceof A ? a : t === "i32" && Number.isInteger(a) ? O.i32(a) : O.f32(a);
}
const O = {
  i32: (a) => A.make("i32", [d.PUSH_I32, a | 0]),
  f32: (a) => A.make("f32", [d.PUSH_F32, Math.fround(a)]),
  /**
   * Milliseconds since the list was presented, as an integer — but no more
   * than `max`. While it is short of `max` the glasses keep redrawing; once it
   * gets there, this frame is final and they stop. So `max` is how long the
   * motion lasts.
   */
  time: (a) => A.make("i32", [d.PUSH_I32, Math.max(0, Math.round(a)), d.TIME]),
  /** 0 until `delay`, then rising evenly to 1 over `duration` ms, then 1. */
  progress: (a, t = 0) => {
    const e = Math.max(1, a), n = O.time(t + e).toFloat();
    return (t > 0 ? n.sub(t) : n).mul(1 / e).clamp(0, 1);
  },
  /** The screen's fade: 0 while dark, 1 once shown. The glasses redraw as long as it moves. */
  fade: () => A.make("f32", [d.FADE])
};
function nt(a, t, e = 1, n = !1) {
  const i = { value: 0, pending: !1 };
  if (a.length > Q) return i;
  const s = [], r = [];
  let o = !1;
  const c = new N(a), h = Math.fround;
  try {
    for (; c.remaining > 0; ) {
      const g = c.u8();
      let l, p = !1;
      if (g === d.PUSH_I32) l = c.extended(!0);
      else if (g === d.PUSH_F32)
        l = c.f32(), p = !0;
      else if (g === d.DUP) {
        if (!s.length) return i;
        l = s[s.length - 1], p = r[r.length - 1];
      } else if (g === d.DROP) {
        if (!s.length) return i;
        s.pop(), r.pop();
        continue;
      } else if (g === d.SWAP) {
        if (s.length < 2) return i;
        const u = s.length;
        [s[u - 1], s[u - 2]] = [s[u - 2], s[u - 1]], [r[u - 1], r[u - 2]] = [r[u - 2], r[u - 1]];
        continue;
      } else if (g >= d.IADD && g <= d.IMAX) {
        if (!s.length || r[r.length - 1]) return i;
        r.pop();
        const u = s.pop() | 0;
        if (g === d.INEG) l = -u | 0;
        else {
          if (!s.length || r[r.length - 1]) return i;
          r.pop();
          const w = s.pop() | 0;
          switch (g) {
            case d.IADD:
              l = w + u | 0;
              break;
            case d.ISUB:
              l = w - u | 0;
              break;
            case d.IMUL:
              l = Math.imul(w, u);
              break;
            case d.IDIV:
            case d.IMOD:
              if (u === 0) return i;
              w === -2147483648 && u === -1 ? l = g === d.IDIV ? w : 0 : l = g === d.IDIV ? w / u | 0 : w % u;
              break;
            case d.IMIN:
              l = Math.min(w, u);
              break;
            default:
              l = Math.max(w, u);
          }
        }
      } else if (g >= d.FADD && g <= d.FMAX) {
        if (!s.length || !r[r.length - 1]) return i;
        r.pop();
        const u = s.pop();
        if (p = !0, g === d.FNEG) l = -u;
        else {
          if (!s.length || !r[r.length - 1]) return i;
          r.pop();
          const w = s.pop();
          switch (g) {
            case d.FADD:
              l = h(w + u);
              break;
            case d.FSUB:
              l = h(w - u);
              break;
            case d.FMUL:
              l = h(w * u);
              break;
            case d.FDIV:
              if (u === 0) return i;
              l = h(w / u);
              break;
            case d.FMIN:
              l = w < u ? w : u;
              break;
            default:
              l = w > u ? w : u;
          }
        }
      } else if (g === d.I2F || g === d.F2I || g === d.TIME) {
        if (!s.length || r[r.length - 1] !== (g === d.F2I)) return i;
        r.pop();
        const u = s.pop();
        if (g === d.I2F)
          l = h(u), p = !0;
        else if (g === d.F2I) {
          if (!Number.isFinite(u) || u < -2147483648 || u >= 2147483648) return i;
          l = Math.trunc(u);
        } else {
          if (u < 0) return i;
          const w = Math.max(0, Math.floor(t));
          l = Math.min(w, u), l !== u && (o = !0);
        }
      } else if (g === d.FADE)
        l = h(e), p = !0, n && (o = !0);
      else if (g === d.LERP) {
        if (s.length < 3 || !r.slice(-3).every(Boolean)) return i;
        const u = s.pop(), w = s.pop(), E = s.pop();
        r.length -= 3, l = h(E + h(h(w - E) * u)), p = !0;
      } else if (g >= d.SMOOTHSTEP && g <= d.EASE_IN_OUT_CUBIC) {
        if (!s.length || !r[r.length - 1]) return i;
        r.pop();
        let u = s.pop();
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        const w = h(1 - u);
        switch (p = !0, g) {
          case d.SMOOTHSTEP:
            l = h(h(u * u) * h(3 - h(2 * u)));
            break;
          case d.EASE_IN_QUAD:
            l = h(u * u);
            break;
          case d.EASE_OUT_QUAD:
            l = h(1 - h(w * w));
            break;
          case d.EASE_IN_OUT_QUAD:
            l = u < 0.5 ? h(h(2 * u) * u) : h(1 - h(h(2 * w) * w));
            break;
          case d.EASE_IN_CUBIC:
            l = h(h(u * u) * u);
            break;
          case d.EASE_OUT_CUBIC:
            l = h(1 - h(h(w * w) * w));
            break;
          default:
            l = u < 0.5 ? h(h(h(4 * u) * u) * u) : h(1 - h(h(h(4 * w) * w) * w));
        }
      } else return i;
      if (s.length === ot || p && !Number.isFinite(l)) return i;
      s.push(l), r.push(p);
    }
  } catch {
    return i;
  }
  if (!s.length) return i;
  let f = s[s.length - 1];
  if (r[r.length - 1]) {
    if (!Number.isFinite(f) || f < -2147483648 || f >= 2147483648) return i;
    f = Math.trunc(f);
  }
  return { value: f, pending: o };
}
const L = 65535, at = 65534, S = {
  BOUNDING_BOX: 1,
  RECT_COPY: 2,
  STOCK_FONT_STRING: 3,
  IMAGE: 4,
  TEXT: 5,
  REMAP_COLORS: 6,
  DISPLAY_LIST: 7,
  ROUNDED_RECT: 8,
  CLEAR: 9,
  LINE: 10
}, U = { RESOURCE_TARGET: 1, DEPTH: 2, CLIP: 4, CLIP_ANIMATED: 8 }, T = { IMAGE: 0, FONT: 1, DISPLAY_LIST: 2, LARGE: 4, RLE: 8 }, m = {
  /** Draw calls walked for one frame, nested lists included. */
  calls: 4096,
  /** Lists inside lists. */
  depth: 8,
  /** One resource. */
  resourceBytes: 65536,
  /** Every resource at once, headers included. */
  cacheBytes: 320 * 1024,
  resources: 512,
  /** The panel the firmware draws on. */
  width: 640,
  height: 480
}, D = (a) => a instanceof A;
function I(a, t) {
  if (t instanceof A) {
    const e = t.encode();
    a.u8(255).extended(e.length, !1).bytes(e);
  } else
    a.extended(Math.round(t));
}
const v = (a, t) => {
  if (!Number.isInteger(t) || t < 0 || t > 15) throw new RangeError(`Glyph CFW: ${a} ${t} is not a level from 0 to 15`);
  return t;
};
class it {
  calls = [];
  /** Whether any call has a coordinate that moves. */
  moving = !1;
  get length() {
    return this.calls.length;
  }
  call(t, e, n) {
    const i = new b();
    let s = 0;
    const r = e.clip, o = r !== void 0 && [r.x, r.y, r.width, r.height].some(D);
    if (e.into !== void 0 && (s |= U.RESOURCE_TARGET), e.depth && (s |= U.DEPTH), r && (s |= o ? U.CLIP_ANIMATED : U.CLIP), i.u8(t).u8(s), e.into !== void 0 && i.u16(e.into), e.depth && i.s8(Math.max(-128, Math.min(127, Math.round(e.depth)))), r && o)
      I(i, r.x), I(i, r.y), I(i, r.width), I(i, r.height), this.moving = !0;
    else if (r) {
      const h = r;
      i.s16(h.x).s16(h.y).u16(Math.max(0, h.width)).u16(Math.max(0, h.height));
    }
    n(i);
    const c = i.done();
    if (c.length > 65535) throw new RangeError("Glyph CFW: one draw call of more than 64 KiB");
    return this.calls.push(c), this;
  }
  /** Fill the target — or, with a clip, just the clipped rectangle — with one level. */
  clear(t, e = {}) {
    return this.call(S.CLEAR, e, (n) => n.u8(v("clear", t)));
  }
  /** A rectangle filled with a level: a clear, clipped to it. Its position may move. */
  fill(t, e, n = {}) {
    return this.clear(e, { ...n, clip: t });
  }
  /** A rectangle with rounded corners, an outline and a fill. Its x and y may move. */
  roundRect(t, e, n, i, s, r = {}) {
    if (n < 1 || i < 1 || n > m.width || i > m.height) throw new RangeError(`Glyph CFW: a rounded rectangle of ${n}×${i}`);
    return (D(t) || D(e)) && (this.moving = !0), this.call(S.ROUNDED_RECT, r, (o) => {
      I(o, t), I(o, e), o.u16(Math.round(n)).u16(Math.round(i)).u16(Math.max(0, Math.round(s.radius ?? 0))), o.u8(v("fill", s.fill ?? 0)).u8(s.border === void 0 ? 16 : v("border", s.border)), s.outside !== void 0 && o.u8(v("outside", s.outside));
    });
  }
  /** A one-pixel line, both ends included. The ends may move. */
  line(t, e, n, i, s, r = {}) {
    return [t, e, n, i].some(D) && (this.moving = !0), this.call(S.LINE, r, (o) => {
      I(o, t), I(o, e), I(o, n), I(o, i), o.u8(v("line", s));
    });
  }
  /** An image resource, with its top-left corner at x, y. Its position may move. */
  image(t, e, n, i = {}, s = {}) {
    (D(e) || D(n)) && (this.moving = !0);
    const r = v("brightness", i.brightness ?? 15) | (i.transparent ? 16 : 0) | (i.inverse ? 32 : 0);
    return this.call(S.IMAGE, s, (o) => {
      o.u16(t), I(o, e), I(o, n), o.u8(r);
    });
  }
  /**
   * Copy a `width`×`height` region of an image resource — or of the screen as
   * it was sent (`SCREEN`), or of what this list has drawn (`CURRENT`) — from
   * `sx`, `sy` to `dx`, `dy`. All four may move: a window sliding over a tall
   * image is a list that scrolls. The source rectangle must stay inside the
   * source at every moment, or the glasses refuse the list.
   */
  copy(t, e, n, i, s, r, o, c = {}) {
    return [e, n, r, o].some(D) && (this.moving = !0), this.call(S.RECT_COPY, c, (h) => {
      h.u16(t), I(h, e), I(h, n), h.u16(i).u16(s), I(h, r), I(h, o);
    });
  }
  /** Draw another list, uploaded as resource `id`, here. */
  list(t, e = {}) {
    return this.call(S.DISPLAY_LIST, e, (n) => n.u16(t));
  }
  /** The calls, as the firmware walks them: `[count16]` then `[length16][call]` each. */
  encode() {
    const t = new b().u16(this.calls.length);
    for (const e of this.calls) t.u16(e.length).bytes(e);
    return t.done();
  }
  /** The list as a resource to upload: a type byte, then the calls. */
  toResource() {
    const t = new b().u8(T.DISPLAY_LIST).bytes(this.encode()).done();
    if (t.length > m.resourceBytes) throw new RangeError(`Glyph CFW: a list of ${t.length} bytes; a resource holds ${m.resourceBytes}`);
    return t;
  }
}
function ct(a, t, e) {
  if (t < 1 || e < 1 || t > m.width || e > m.height) throw new RangeError(`Glyph CFW: an image of ${t}×${e}`);
  const n = t > 255 || e > 255, i = new b().u8(T.IMAGE | (n ? T.LARGE : 0));
  n ? i.u16(t).u16(e) : i.u8(t).u8(e);
  const s = t + 1 >> 1, r = new Uint8Array(s * e);
  for (let c = 0; c < e; c++)
    for (let h = 0; h < t; h++) {
      const f = Math.max(0, Math.min(15, Math.round(a[c * t + h]))) & 15;
      r[c * s + (h >> 1)] |= h & 1 ? f : f << 4;
    }
  const o = i.bytes(r).done();
  if (o.length > m.resourceBytes) throw new RangeError(`Glyph CFW: an image of ${o.length} bytes; a resource holds ${m.resourceBytes}. Split it.`);
  return o;
}
const lt = /* @__PURE__ */ new Map([
  [F.linear, "linear"],
  [F.inQuad, "inQuad"],
  [F.outQuad, "outQuad"],
  [F.inOutQuad, "inOutQuad"],
  [F.inCubic, "inCubic"],
  [F.outCubic, "outCubic"],
  [F.inOutCubic, "inOutCubic"]
]);
function ut(a) {
  return lt.get(a) ?? null;
}
function rt(a, t, e = {}) {
  const n = Math.max(1, Math.round(t)), i = e.period ? Math.max(1, Math.round(e.period)) : 0, s = i || n, r = e.tolerance ?? 0.35, o = e.pieces ?? 40, c = [];
  for (let l = 0; l <= s; l++) c.push(a(l));
  const h = c[s];
  if (c.every((l) => Math.abs(l - h) < 1e-9)) return O.i32(Math.round(h));
  let f = [0];
  const g = (l, p, u) => {
    for (let w = l + 1; w < p; w++) {
      const E = c[l] + (c[p] - c[l]) * (w - l) / (p - l);
      if (Math.abs(E - c[w]) > u) return !1;
    }
    return !0;
  };
  for (let l = r; ; l *= 1.5) {
    f = [0];
    let p = 0;
    for (; p < s; ) {
      let u = p + 1;
      for (; u < s && g(p, u + 1, l); ) u++;
      f.push(u), p = u;
    }
    if (f.length - 1 <= o) break;
  }
  return ft(f.map((l) => [l, c[l]]), n, i);
}
function ft(a, t, e = 0) {
  const n = [];
  let i = a[0][1], s = !0;
  for (let c = 0; c + 1 < a.length; c++) {
    const [h, f] = a[c], [g, l] = a[c + 1];
    if (l === f) continue;
    const p = (l - f) / (g - h);
    i -= p * h, n.push(d.PUSH_I32, t, d.TIME), e && n.push(d.PUSH_I32, e, d.IMOD), n.push(d.I2F), h > 0 && n.push(d.PUSH_F32, Math.fround(h), d.FMAX), n.push(d.PUSH_F32, Math.fround(g), d.FMIN, d.PUSH_F32, Math.fround(p), d.FMUL), s || n.push(d.FADD), s = !1;
  }
  const r = 8192;
  n.push(d.PUSH_F32, Math.fround(i + r + 0.5), d.FADD, d.F2I, d.PUSH_I32, r, d.ISUB);
  const o = A.make("i32", n);
  if (o.encode().length > Q) throw new RangeError("Glyph CFW: a motion too long for one expression; lower `pieces`");
  return o;
}
function Ut(a, t, e = {}) {
  const { from: n, to: i, startedAt: s, duration: r, easing: o } = a.plan(), c = s - t;
  if (n === i || !Number.isFinite(s) || c + r <= 0) return O.i32(Math.round(i));
  const h = ut(o);
  if (h !== null && c >= 0) {
    const f = O.progress(r, c);
    return (h === "linear" ? f : f.curve(h)).lerp(n, i).add(8192.5).toInt().sub(8192);
  }
  return rt((f) => a.valueAt(t + f), Math.max(0, c) + r, e);
}
function bt(a, t, e, n = {}) {
  return rt((i) => a.valueAt(t + i), e, n);
}
const dt = 11;
class y extends Error {
}
class gt {
  width = m.width;
  height = m.height;
  /** The screen buffer: what was sent as pixels, before any list is drawn over it. */
  screen = new Uint8Array(m.width * m.height);
  resources = /* @__PURE__ */ new Map();
  images = /* @__PURE__ */ new Map();
  root = L;
  calls = 0;
  pending = !1;
  /** Keep a resource, as an upload does. Replaces one with the same id. */
  upload(t, e) {
    if (t < 0 || t >= m.resources) throw new RangeError(`Glyph CFW: resource id ${t}; there are ${m.resources}`);
    if (e.length > m.resourceBytes) throw new RangeError(`Glyph CFW: a resource of ${e.length} bytes`);
    if (this.resources.set(t, e), this.images.delete(t), this.cacheBytes > m.cacheBytes) throw new RangeError(`Glyph CFW: ${this.cacheBytes} bytes of resources; the glasses keep ${m.cacheBytes}`);
  }
  evict(t) {
    this.resources.delete(t), this.images.delete(t);
  }
  /** What the resources take, with the firmware's 16-byte header for each. */
  get cacheBytes() {
    let t = 0;
    for (const e of this.resources.values()) t += 16 + (e.length + 15 & -16);
    return t;
  }
  partial = /* @__PURE__ */ new Map();
  /** When the last present arrived, on whatever clock the caller keeps; see `apply`. */
  presentedAt = 0;
  /**
   * Apply one message of the draw protocol, as the firmware does: 21 upload,
   * 22 evict, 26 draw into the screen buffer, 27 set the root, 28 present.
   * Returns false for one the firmware would refuse (it then changes nothing).
   */
  apply(t, e = 0) {
    try {
      const n = new N(t), i = n.u8() & 127;
      if (i === 21) {
        const s = n.u16();
        for (let r = 0; r < s; r++) {
          const o = n.u16(), c = n.u16() | n.u16() << 16, h = n.u16(), f = n.u16();
          if (h + f > c || c > m.resourceBytes) return !1;
          let g = this.partial.get(o);
          (!g || g.length !== c || h === 0) && (g = new Uint8Array(c), this.partial.set(o, g)), g.set(n.take(f), h), h + f === c && (this.partial.delete(o), this.upload(o, g));
        }
      } else if (i === 22) {
        const s = n.u16();
        for (let r = 0; r < s; r++) this.evict(n.u16());
      } else if (i === 26) {
        const s = new Uint8Array(1 + t.length - 1);
        s[0] = 2, s.set(t.subarray(1), 1);
        const r = m.resources;
        this.resources.set(r, s), this.calls = m.calls;
        try {
          this.drawList(r, { pixels: this.screen, width: this.width, height: this.height, shift: 0, clip: null }, 0, []);
        } finally {
          this.resources.delete(r);
        }
      } else if (i === 27)
        this.setRoot(n.u16());
      else if (i === 28)
        this.presentedAt = e;
      else return !1;
      return !0;
    } catch {
      return !1;
    }
  }
  /** The list drawn over the screen buffer: a resource id, or `SCREEN` for none. */
  setRoot(t) {
    this.root = t;
  }
  /**
   * Draw the frame `elapsed` milliseconds after the root list was presented.
   *
   * With no root list the screen buffer is shown as it is. With one, the list
   * composes the whole frame, over what the panel showed before — so a root
   * list starts by copying the screen buffer, or clearing (`SessionList`
   * does it for you). Here, as in Faceclaw's reference emulator, it starts
   * from black, which makes a list that forgets to do so plain to see.
   */
  frame(t) {
    const e = this.root === L ? this.screen.slice() : new Uint8Array(this.screen.length);
    if (this.pending = !1, this.root !== L) {
      this.calls = m.calls;
      try {
        this.drawList(this.root, { pixels: e, width: this.width, height: this.height, shift: 0, clip: null }, t, []);
      } catch (n) {
        if (n instanceof y || n instanceof RangeError) return { levels: this.screen.slice(), moving: !1, refused: String(n.message) };
        throw n;
      }
    }
    return { levels: e, moving: this.pending };
  }
  /**
   * The moments the glasses would draw, from presenting until nothing moves
   * (or `limit` ms): 0, 11, 22, … — the frames a film of the lens would hold.
   */
  frameTimes(t = 1e4) {
    const e = [];
    for (let n = 0; n <= t && (e.push(n), !!this.frame(n).moving); n += dt)
      ;
    return e;
  }
  // ── the walk ───────────────────────────────────────────────────────────────
  drawList(t, e, n, i) {
    if (i.length >= m.depth || i.includes(t)) throw new y("list nesting");
    const s = this.resources.get(t);
    if (!s || s.length < 3 || s[0] !== T.DISPLAY_LIST) throw new y(`no list ${t}`);
    const r = new N(s, 1), o = r.u16();
    for (let c = 0; c < o; c++) {
      const h = r.u16(), f = r.take(h);
      this.drawCall(f, e, n, [...i, t]);
    }
    if (r.remaining !== 0) throw new y("trailing bytes");
  }
  value(t, e) {
    const n = t.u8();
    if (n !== 255) return t.extended(!0, n);
    const i = t.extended(!1), s = nt(t.take(i), e);
    return s.pending && (this.pending = !0), s.value;
  }
  drawCall(t, e, n, i) {
    if (this.calls-- <= 0) throw new y("too many calls");
    const s = new N(t), r = s.u8(), o = s.u8();
    if (o & -16) throw new y("flags");
    let c = { ...e };
    if (o & U.RESOURCE_TARGET) {
      const h = this.image(s.u16());
      c = { pixels: h.pixels, width: h.width, height: h.height, shift: e.shift, clip: null };
    }
    if (o & U.DEPTH) {
      const h = s.s8();
      c.shift += h < 0 ? Math.trunc((h - 1) / 2) : Math.trunc(h / 2);
    }
    if (o & (U.CLIP | U.CLIP_ANIMATED)) {
      let h, f, g, l;
      if (o & U.CLIP_ANIMATED) {
        if (o & U.CLIP) throw new y("two clips");
        h = this.value(s, n), f = this.value(s, n), g = this.value(s, n), l = this.value(s, n), (h + 32768 < 0 || h + 32768 > 65535 || f + 32768 < 0 || f + 32768 > 65535 || g < 0 || g > 65535 || l < 0 || l > 65535) && (h = f = g = l = 0);
      } else
        h = s.s16(), f = s.s16(), g = s.u16(), l = s.u16();
      h += c.shift;
      let p = { x0: h, y0: f, x1: h + g, y1: f + l };
      c.clip && (p = {
        x0: Math.max(p.x0, c.clip.x0),
        y0: Math.max(p.y0, c.clip.y0),
        x1: Math.min(p.x1, c.clip.x1),
        y1: Math.min(p.y1, c.clip.y1)
      }), c.clip = p;
    }
    switch (r) {
      case S.CLEAR:
        return this.clear(s, c);
      case S.ROUNDED_RECT:
        return this.roundRect(s, c, n);
      case S.LINE:
        return this.line(s, c, n);
      case S.IMAGE:
        return this.drawImage(s, c, n);
      case S.RECT_COPY:
        return this.copy(s, c, n);
      case S.DISPLAY_LIST: {
        const h = s.u16();
        if (s.remaining) throw new y("list call");
        return this.drawList(h, c, n, i);
      }
      default:
        throw new y(`draw op ${r} is not one Glyph sends`);
    }
  }
  // ── pixels ─────────────────────────────────────────────────────────────────
  bounds(t) {
    return t.clip ? {
      x0: Math.max(0, t.clip.x0),
      y0: Math.max(0, t.clip.y0),
      x1: Math.min(t.width, t.clip.x1),
      y1: Math.min(t.height, t.clip.y1)
    } : { x0: 0, y0: 0, x1: t.width, y1: t.height };
  }
  /** A run of one level along a row; `blend` keeps whichever of the two is brighter. */
  span(t, e, n, i, s, r, o, c) {
    if (s = Math.max(s, n), r = Math.min(r, i), s >= r || c && o === 0) return;
    o === 15 && (c = !1);
    const h = e * t.width;
    for (let f = s; f < r; f++)
      (!c || t.pixels[h + f] < o) && (t.pixels[h + f] = o);
  }
  clear(t, e) {
    const n = t.u8();
    if (t.remaining || n > 15) throw new y("clear");
    const i = this.bounds(e);
    for (let s = i.y0; s < i.y1; s++) this.span(e, s, i.x0, i.x1, i.x0, i.x1, n, !1);
  }
  roundRect(t, e, n) {
    let i = this.value(t, n);
    const s = this.value(t, n), r = t.u16(), o = t.u16();
    let c = t.u16();
    const h = t.u8(), f = t.u8();
    let g = 16;
    if (t.remaining === 1 && (g = t.u8()), t.remaining || !r || !o || r > 640 || o > 480 || h > 15 || f > 16 || g > 16) throw new y("rounded rectangle");
    if (i < -r - e.shift || i >= e.width - e.shift || s < -o || s >= e.height) return;
    i += e.shift;
    const l = this.bounds(e);
    c = Math.min(c, r >> 1, o >> 1);
    const p = c ? c - 1 : 0, u = s < l.y0 ? l.y0 - s : 0, w = Math.min(l.y1 - s, o);
    let E = 0, x = 0;
    for (let C = u; C < w; C++) {
      E = tt(C, o, c, E);
      const B = i + E, $ = i + r - E, _ = s + C;
      if (g !== 16 && (this.span(e, _, l.x0, l.x1, i, B, g, !1), this.span(e, _, l.x0, l.x1, $, i + r, g, !1)), f === 16) this.span(e, _, l.x0, l.x1, B, $, h, !0);
      else if (r <= 2 || o <= 2 || C === 0 || C === o - 1) this.span(e, _, l.x0, l.x1, B, $, f, !1);
      else {
        x = tt(C - 1, o - 2, p, x);
        const j = i + 1 + x, J = i + r - 1 - x;
        this.span(e, _, l.x0, l.x1, B, j, f, !1), this.span(e, _, l.x0, l.x1, j, J, h, !0), this.span(e, _, l.x0, l.x1, J, $, f, !1);
      }
    }
  }
  line(t, e, n) {
    let i = this.value(t, n), s = this.value(t, n), r = this.value(t, n);
    const o = this.value(t, n), c = t.u8();
    if (t.remaining || c > 15) throw new y("line");
    const h = 4096;
    if ([i, s, r, o].some((E) => E < -h || E > h)) return;
    i += e.shift, r += e.shift;
    const f = this.bounds(e), g = Math.abs(r - i), l = i < r ? 1 : -1, p = -Math.abs(o - s), u = s < o ? 1 : -1;
    let w = g + p;
    for (; ; ) {
      if (i >= f.x0 && i < f.x1 && s >= f.y0 && s < f.y1 && (e.pixels[s * e.width + i] = c), i === r && s === o) return;
      const E = 2 * w;
      E >= p && (w += p, i += l), E <= g && (w += g, s += u);
    }
  }
  /** An image resource, unpacked once; drawing into it changes it, as on the glasses. */
  image(t) {
    const e = this.images.get(t);
    if (e) return e;
    const n = this.resources.get(t);
    if (!n) throw new y(`no resource ${t}`);
    if ((n[0] & (T.DISPLAY_LIST | T.FONT)) !== 0) throw new y(`resource ${t} is not an image`);
    if (n[0] & T.RLE) throw new y(`resource ${t} is run-length coded, which Glyph does not send`);
    const i = (n[0] & T.LARGE) !== 0, s = new N(n, 1), r = i ? s.u16() : s.u8(), o = i ? s.u16() : s.u8(), c = r + 1 >> 1;
    if (!r || !o || s.remaining < c * o) throw new y(`resource ${t} is short`);
    const h = new Uint8Array(r * o);
    for (let g = 0; g < o; g++)
      for (let l = 0; l < r; l++) {
        const p = n[s.at + g * c + (l >> 1)];
        h[g * r + l] = l & 1 ? p & 15 : p >> 4;
      }
    const f = { width: r, height: o, pixels: h };
    return this.images.set(t, f), f;
  }
  drawImage(t, e, n) {
    const i = this.image(t.u16()), s = this.value(t, n) + e.shift, r = this.value(t, n), o = t.u8();
    if (t.remaining) throw new y("image");
    const c = o & 15, h = (o & 16) !== 0, f = (o & 32) !== 0, g = Array.from({ length: 16 }, (p, u) => Math.floor((f ? 15 - u : u) * c / 15)), l = this.bounds(e);
    for (let p = 0; p < i.height; p++) {
      const u = r + p;
      if (!(u < l.y0 || u >= l.y1))
        for (let w = 0; w < i.width; w++) {
          const E = s + w, x = i.pixels[p * i.width + w];
          h && x === 0 || E < l.x0 || E >= l.x1 || (e.pixels[u * e.width + E] = g[x]);
        }
    }
  }
  copy(t, e, n) {
    const i = t.u16();
    let s = this.value(t, n), r = this.value(t, n), o = t.u16(), c = t.u16(), h = this.value(t, n), f = this.value(t, n);
    if (t.remaining || s < 0 || r < 0) throw new y("copy");
    const g = i === L ? { pixels: this.screen, width: this.width, height: this.height } : i === at ? e : (() => {
      const u = this.image(i);
      return { pixels: u.pixels, width: u.width, height: u.height, shift: 0, clip: null };
    })();
    if (!o || !c || s > g.width || o > g.width - s || r > g.height || c > g.height - r)
      throw new y("a copy from outside its source");
    if (h < -65536 || h > 65536) return;
    h += e.shift;
    const l = this.bounds(e);
    if (l.x0 >= l.x1 || l.y0 >= l.y1 || h >= l.x1 || f >= l.y1 || h <= l.x0 - o || f <= l.y0 - c) return;
    h < l.x0 && (s += l.x0 - h, o -= l.x0 - h, h = l.x0), f < l.y0 && (r += l.y0 - f, c -= l.y0 - f, f = l.y0), o = Math.min(o, l.x1 - h), c = Math.min(c, l.y1 - f);
    const p = [];
    for (let u = 0; u < c; u++) p.push(g.pixels.slice((r + u) * g.width + s, (r + u) * g.width + s + o));
    for (let u = 0; u < c; u++) e.pixels.set(p[u], (f + u) * e.width + h);
  }
}
function tt(a, t, e, n) {
  const i = Math.min(a, t - 1 - a), s = 2 * e - (2 * i + 1);
  if (s <= 0) return 0;
  const r = 4 * e * e - s * s;
  let o = 2 * (e - n) - 1;
  for (; o > 0 && o * o > r; )
    n++, o -= 2;
  for (; n > 0 && (o + 2) * (o + 2) <= r; )
    n--, o += 2;
  return n;
}
const k = { UPLOAD: 21, EVICT: 22, DRAW: 26, ROOT: 27, PRESENT: 28 }, z = 3e3;
class Tt extends it {
  constructor() {
    super(), this.copy(L, 0, 0, m.width, m.height, 0, 0);
  }
}
class Rt {
  constructor(t = null, e = () => performance.now()) {
    this.transport = t, this.clock = e;
  }
  transport;
  clock;
  /** What the glasses would show: every message is applied here as it is sent. */
  glasses = new gt();
  sent = [];
  held = /* @__PURE__ */ new Map();
  nextId = 1;
  flip = !1;
  /** The moment of the last present, on the session's clock. */
  presentedAt = -1 / 0;
  post(t) {
    return this.sent.push({ type: t[0], bytes: t.length, at: this.clock() }), this.transport ? this.transport.send(t) : Promise.resolve();
  }
  /** The id of a resource kept under `key`, uploading it first if the glasses do not hold these bytes. */
  resource(t, e) {
    const n = this.held.get(t);
    if (n && wt(n.bytes, e)) return n.id;
    const i = n?.id ?? this.nextId++;
    if (i >= m.resources) throw new RangeError("Glyph CFW: more resources than the glasses keep");
    for (let s = 0; s < e.length || s === 0; s += z) {
      const r = e.subarray(s, s + z), o = new b().u8(k.UPLOAD).u16(1).u16(i).u32(e.length).u16(s).u16(r.length).bytes(r).done();
      if (this.post(o), s + z >= e.length) break;
    }
    return this.glasses.upload(i, e), this.held.set(t, { id: i, bytes: e }), i;
  }
  /** An image of gray levels, kept as a resource. */
  image(t, e, n, i) {
    return this.resource(t, ct(e, n, i));
  }
  /** A list, kept as a resource. */
  list(t, e) {
    return this.resource(t, e.toResource());
  }
  /** Forget a resource, on the glasses too. */
  evict(t) {
    const e = this.held.get(t);
    e && (this.post(new b().u8(k.EVICT).u16(1).u16(e.id).done()), this.glasses.evict(e.id), this.held.delete(t));
  }
  /**
   * Put pixels in the screen buffer: the picture a root list draws over. They
   * go as images of at most 64 KB — bands of the picture — each laid into the
   * buffer by a draw message and then forgotten, so they take no room in the
   * glasses' cache. Only the rows that changed since the last call are sent.
   */
  screen(t, e = m.width, n = m.height, i = 0, s = 0) {
    const r = Math.max(1, Math.floor((m.resourceBytes - 5) / (e + 1 >> 1)));
    for (let o = 0; o < n; ) {
      let c = o;
      for (; c < n && this.rowSame(t, e, i, s, c); ) c++;
      if (c >= n) break;
      const h = Math.min(n, c + r), f = new Uint8Array(e * (h - c));
      for (let u = c; u < h; u++) f.set(Array.from({ length: e }, (w, E) => t[u * e + E] & 15), (u - c) * e);
      const g = "glyph:screen:band", l = this.image(g, f, e, h - c), p = new it().image(l, i, s + c);
      this.post(new b().u8(k.DRAW).bytes(p.encode()).done());
      for (let u = c; u < h; u++)
        for (let w = 0; w < e; w++) {
          const E = i + w, x = s + u;
          E >= 0 && x >= 0 && E < m.width && x < m.height && (this.glasses.screen[x * m.width + E] = f[(u - c) * e + w]);
        }
      this.evict(g), o = h;
    }
  }
  rowSame(t, e, n, i, s) {
    const r = i + s;
    if (r < 0 || r >= m.height) return !0;
    for (let o = 0; o < e; o++) {
      const c = n + o;
      if (c >= 0 && c < m.width && this.glasses.screen[r * m.width + c] !== (t[s * e + o] & 15)) return !1;
    }
    return !0;
  }
  /**
   * Make `list` the root and present it: from this moment the glasses draw it,
   * and every `time()` in it counts from here.
   */
  present(t) {
    this.flip = !this.flip;
    const e = this.list(this.flip ? "glyph:root:a" : "glyph:root:b", t);
    this.post(new b().u8(k.ROOT).u16(e).done()), this.post(Uint8Array.of(k.PRESENT)), this.glasses.setRoot(e), this.presentedAt = this.clock();
  }
  /** What the glasses show now, by the session's clock. */
  frame() {
    return this.glasses.frame(Math.max(0, this.clock() - this.presentedAt));
  }
  /** Bytes sent since `since`, on the session's clock. */
  bytesSince(t) {
    return this.sent.filter((e) => e.at >= t).reduce((e, n) => e + n.bytes, 0);
  }
}
function wt(a, t) {
  if (a.length !== t.length) return !1;
  for (let e = 0; e < a.length; e++) if (a[e] !== t[e]) return !1;
  return !0;
}
const H = {
  service: "00002760-08c2-11e1-9073-0e8ac72e5450",
  write: "00002760-08c2-11e1-9073-0e8ac72e5401",
  notify: "00002760-08c2-11e1-9073-0e8ac72e5402"
}, R = { DASHBOARD: 1, SETTINGS: 9, EVENHUB: 224, AUTH: 128, PRIVATE: 240 }, q = 32, Z = { BOTH: 3, RESET_CONTEXT: 8 }, et = { RESET: 128, END: 64 }, pt = 101, K = { ACQUIRE: 5, RELEASE: 6 }, st = { CLEANUP: 11, SESSION_START: 34 }, mt = 100;
function G(a, t = 0, e = a.length) {
  let n = 65535;
  for (let i = t; i < e; i++) {
    n ^= (a[i] & 255) << 8;
    for (let s = 0; s < 8; s++) n = (n << 1 ^ (n & 32768 ? 4129 : 0)) & 65535;
  }
  return n;
}
const X = (a) => {
  const t = [];
  let e = a >>> 0;
  for (; e >= 128; )
    t.push(e & 127 | 128), e >>>= 7;
  return t.push(e), t;
}, M = (a, t) => [...X(a << 3), ...X(t)], W = (a, t) => [...X(a << 3 | 2), ...X(t.length), ...Array.from(t)];
function P(a) {
  const t = /* @__PURE__ */ new Map();
  let e = 0;
  const n = () => {
    let i = 0, s = 0;
    for (; ; ) {
      if (e >= a.length || s > 35) throw new RangeError("varint");
      const r = a[e++];
      if (i += (r & 127) * 2 ** s, r < 128) return i;
      s += 7;
    }
  };
  try {
    for (; e < a.length; ) {
      const i = n(), s = Math.floor(i / 8), r = i & 7;
      if (r === 0) t.set(s, n());
      else if (r === 2) {
        const o = n();
        t.set(s, a.subarray(e, e + o)), e += o;
      } else if (r === 5)
        t.set(s, a.subarray(e, e + 4)), e += 4;
      else if (r === 1)
        t.set(s, a.subarray(e, e + 8)), e += 8;
      else break;
    }
  } catch {
  }
  return t;
}
function Et(a, t, e, n, i = 240) {
  const s = Math.min(232, i - 8), r = G(a), o = [...Array.from(a), r & 255, r >> 8], c = Math.max(1, Math.ceil(o.length / s)), h = [];
  for (let f = 0; f < c; f++) {
    const g = o.slice(f * s, (f + 1) * s);
    h.push(Uint8Array.from([170, 33, n & 255, g.length, c, f + 1, t, e, ...g]));
  }
  return h;
}
function yt(a, t, e = 247, n = Z.BOTH) {
  if (a.length > 65535) throw new RangeError("Glyph CFW: a message of more than 64 KB");
  const i = G(a), s = new Uint8Array(a.length + 5);
  s.set([n | Z.RESET_CONTEXT, a.length & 255, a.length >> 8, i & 255, i >> 8]), s.set(a, 5);
  const r = Math.min(252, e - 14), o = [];
  for (let c = 0; c < s.length; c += r) {
    const h = Math.min(r, s.length - c), f = new Uint8Array(h + 11);
    f.set([170, 33, t + o.length & 255, h + 3, 1, 1, R.PRIVATE, 0]), f[8] = n | (c === 0 ? et.RESET : 0) | (c + h === s.length ? et.END : 0), f.set(s.subarray(c, c + h), 9);
    const g = G(f, 8, 9 + h);
    f[f.length - 2] = g & 255, f[f.length - 1] = g >> 8, o.push(f);
  }
  return o;
}
function It(a) {
  const t = a.length;
  if (t < 19 || t > 40 || (t - 19) % 7 !== 0 || a[0] !== 170 || a[1] !== 18 || a[3] !== t - 8 || a[4] !== 1 || a[5] !== 1 || a[6] !== R.PRIVATE || a[7] !== 0 || a[8] !== 1 && a[8] !== 3 || a[12] !== 1 && a[12] !== 2 || a[8] === 3 && t !== 19 || G(a, 8, t - 2) !== (a[t - 2] | a[t - 1] << 8)) return null;
  const e = (i) => a[i] | a[i + 1] << 8, n = [{ nack: a[8] === 3, stream: a[9], message: e(10), lens: a[12], size: e(13), crc: e(15) }];
  for (let i = 1; i < 1 + (t - 19) / 7; i++) {
    const s = 17 + (i - 1) * 7;
    n.push({ nack: !1, stream: a[s], message: e(s + 1), lens: a[12], size: e(s + 3), crc: e(s + 5) });
  }
  return n;
}
function At(a) {
  const t = [];
  let e = 0;
  for (; e + 8 <= a.length && a[e] === 170 && (a[e + 1] === 33 || a[e + 1] === 18); ) {
    const n = a[e + 3], i = Math.min(a.length, e + 8 + n);
    t.push({ sid: a[e + 6], flag: a[e + 7], pb: a.subarray(e + 8, i) }), e = i;
  }
  return t;
}
function Mt(a) {
  if (a.sid !== R.EVENHUB) return null;
  const e = P(a.pb.length > 2 ? a.pb.subarray(0, a.pb.length - 2) : a.pb).get(13);
  if (!(e instanceof Uint8Array)) return null;
  const n = P(e);
  let i;
  for (const [s, r] of [[1, 5], [2, 3], [3, 1]]) {
    const o = n.get(s);
    if (o instanceof Uint8Array) {
      const c = P(o).get(r);
      i = typeof c == "number" ? c : 0;
      break;
    }
  }
  return i === void 0 ? null : { 0: "tap", 1: "scroll-up", 2: "scroll-down", 3: "double-tap" }[i] ?? null;
}
function St(a) {
  const t = P(a.length > 2 ? a.subarray(0, a.length - 2) : a), e = (n, i) => {
    const s = n.get(mt);
    if (s instanceof Uint8Array) {
      const r = new TextDecoder().decode(s);
      if (/^[A-Za-z]+\/\d+/.test(r)) return r;
    }
    if (i > 2) return null;
    for (const r of n.values())
      if (r instanceof Uint8Array && r.length > 2) {
        const o = e(P(r), i + 1);
        if (o) return o;
      }
    return null;
  };
  return e(t, 0);
}
const V = {
  /** The per-arm security authentication (sid 0x80, flag 0). */
  auth: (a) => [...M(1, 4), ...M(2, a), ...W(3, [...M(1, 1), ...M(2, 4)])],
  /** A settings read: the reply carries the firmware's versions, and a custom firmware's revision. */
  settings: (a) => [...M(1, 2), ...M(2, a), ...W(4, M(1, 1))],
  /** The framebuffer lease, which the custom firmware wants on both arms while an app draws. */
  lease: (a) => [...M(1, 1), ...M(2, 0), ...W(pt, [70, 67, 1, a, 0, 0])],
  /** The EvenHub keep-alive. */
  heartbeat: (a) => [...M(1, 12), ...M(2, a), ...W(14, M(1, 0))]
};
async function Ct(a = 247) {
  const t = navigator.bluetooth;
  if (!t) throw new Error("Glyph CFW: this browser has no Web Bluetooth. Use Chrome on Android or a computer, or Bluefy on iPhone.");
  const e = async (s) => {
    const r = await t.requestDevice({ filters: [{ namePrefix: "Even G2" }], optionalServices: [H.service] }), o = s === "left" ? "_L_" : "_R_";
    if (r.name && !r.name.includes(o)) throw new Error(`Glyph CFW: "${r.name}" is not the ${s} arm (its name has ${o})`);
    const h = await (await r.gatt.connect()).getPrimaryService(H.service), f = await h.getCharacteristic(H.write), g = await h.getCharacteristic(H.notify), l = [];
    return g.addEventListener("characteristicvaluechanged", (p) => {
      const u = p.target.value, w = new Uint8Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength));
      for (const E of l) E(w);
    }), await g.startNotifications(), {
      side: s,
      mtu: a,
      write: (p) => f.writeValueWithoutResponse(Uint8Array.from(p)),
      onNotify: (p) => {
        l.push(p);
      },
      close: async () => {
        r.gatt?.disconnect();
      }
    };
  }, n = await e("left"), i = await e("right");
  return { left: n, right: i };
}
class _t {
  constructor(t, e = {}) {
    this.arms = t, this.options = e;
    for (const n of [t.left, t.right]) n.onNotify((i) => this.notified(n, i));
  }
  arms;
  options;
  seq = 64;
  magic = 100;
  stream = 1;
  queue = Promise.resolve();
  pendingAck = null;
  replies = [];
  timers = [];
  gestureListeners = [];
  /** The custom firmware's revision, once `start()` has read it. */
  revision = null;
  log(t) {
    this.options.log?.(t);
  }
  /** Touches on the temples (or the ring), as the EvenHub page reports them. */
  onGesture(t) {
    this.gestureListeners.push(t);
  }
  notified(t, e) {
    if (e.length >= 7 && e[6] === R.PRIVATE) {
      const n = It(e), i = this.pendingAck;
      if (!n || !i || t.side !== "left") return;
      for (const s of n)
        if (!(s.stream !== i.stream || s.message !== 0)) {
          if (s.nack) {
            i.refused();
            return;
          }
          s.size === i.size && s.crc === i.crc && (i.lenses |= s.lens);
        }
      i.lenses === Z.BOTH && i.done();
      return;
    }
    for (const n of At(e)) {
      const i = Mt(n);
      if (i) {
        for (const c of this.gestureListeners) c(i);
        continue;
      }
      const r = P(n.pb.length > 2 ? n.pb.subarray(0, n.pb.length - 2) : n.pb).get(2), o = this.replies.findIndex((c) => c.sid === n.sid && c.magic === r);
      o >= 0 && this.replies.splice(o, 1)[0].resolve(n.pb);
    }
  }
  nextMagic() {
    return this.magic = this.magic >= 255 ? 100 : this.magic + 1, this.magic;
  }
  async stock(t, e, n, i, s, r = 2e3) {
    const o = s === null ? null : new Promise((c) => {
      const h = { sid: n, magic: s, resolve: c };
      this.replies.push(h), setTimeout(() => {
        const f = this.replies.indexOf(h);
        f >= 0 && (this.replies.splice(f, 1), c(null));
      }, r);
    });
    for (const c of Et(e, n, i, this.seq++, t.mtu - 3)) await t.write(c);
    return o;
  }
  /**
   * Authenticate with both arms, check the firmware, start a session and take
   * the framebuffer lease. Throws if the glasses are not on a custom firmware
   * this code knows.
   */
  async start() {
    const { left: t, right: e } = this.arms;
    await Promise.all([e, t].map((r) => {
      const o = this.nextMagic();
      return this.stock(r, V.auth(o), R.AUTH, 0, o, 4e3);
    }));
    const n = this.nextMagic(), i = await this.stock(e, V.settings(n), R.SETTINGS, q, n, 3e3);
    this.revision = i ? St(i) : null;
    const s = this.options.accept ?? ((r) => /^Faceclaw\/(\d+)/.test(r) && Number(/\/(\d+)/.exec(r)[1]) >= 45);
    if (!this.revision || !s(this.revision))
      throw new Error(`Glyph CFW: these glasses report ${this.revision ? `"${this.revision}"` : "no custom firmware"}; flash g2flash first (docs/CFW.md)`);
    this.log(`custom firmware ${this.revision}`), await this.send(Uint8Array.of(st.SESSION_START)), await this.lease(K.ACQUIRE), this.timers.push(setInterval(() => {
      this.lease(K.ACQUIRE);
    }, 45e3)), this.timers.push(setInterval(() => {
      const r = this.nextMagic();
      this.stock(e, V.heartbeat(r), R.EVENHUB, q, r);
    }, 4e3));
  }
  async lease(t) {
    for (const e of [this.arms.right, this.arms.left]) await this.stock(e, V.lease(t), R.SETTINGS, q, null);
  }
  /** Send one draw-protocol message; resolves when both lenses have applied it. Messages go in order. */
  send(t) {
    const e = this.queue.then(() => this.deliver(t));
    return this.queue = e.catch(() => {
    }), e;
  }
  async deliver(t, e = 0) {
    const n = this.arms.left, i = yt(t, this.stream, n.mtu), s = this.stream;
    this.stream = this.stream + i.length & 255 || 1;
    const r = new Promise((c) => {
      const h = setTimeout(() => c(!1), this.options.ackTimeoutMs ?? 1500);
      this.pendingAck = {
        stream: s,
        size: t.length,
        crc: G(t),
        lenses: 0,
        done: () => {
          clearTimeout(h), c(!0);
        },
        refused: () => {
          clearTimeout(h), c(!1);
        }
      };
    });
    for (const c of i) await n.write(c);
    const o = await r;
    if (this.pendingAck = null, !o) {
      if (e >= 3) throw new Error(`Glyph CFW: message ${t[0]} was not acknowledged after ${e + 1} tries`);
      return this.log(`message ${t[0]} not acknowledged; again`), this.deliver(t, e + 1);
    }
  }
  /** Give the display back: clean up the custom session and release the lease. */
  async stop() {
    for (const t of this.timers) clearInterval(t);
    this.timers = [];
    try {
      await this.send(Uint8Array.of(st.CLEANUP));
    } catch {
    }
    await this.lease(K.RELEASE), await Promise.all([this.arms.left.close(), this.arms.right.close()]);
  }
}
export {
  b as Bytes,
  at as CURRENT,
  gt as CfwGlasses,
  Rt as CfwSession,
  S as DRAW,
  it as DisplayList,
  O as E,
  Q as EXPRESSION_MAX_BYTES,
  ot as EXPRESSION_MAX_STACK,
  A as Expr,
  U as FLAG,
  dt as FRAME_MS,
  _t as G2CfwLink,
  V as G2_MESSAGES,
  H as G2_UUID,
  m as LIMITS,
  k as MESSAGE,
  d as OP,
  T as RESOURCE,
  N as Reader,
  L as SCREEN,
  R as SID,
  Tt as SessionList,
  z as UPLOAD_CHUNK,
  G as crc16,
  Mt as decodeGesture,
  nt as evaluate,
  ut as firmwareCurve,
  St as firmwareRevision,
  ct as imageResource,
  bt as motionExpr,
  It as parseAcks,
  P as pbFields,
  yt as privatePackets,
  Et as stockFrames,
  At as stockFramesIn,
  rt as track,
  Ut as tweenExpr,
  Ct as webBluetoothArms
};
