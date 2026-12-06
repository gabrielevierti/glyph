import { u as ye, p as re, a as Rt, t as E, f as ce, c as we, M as Ut, v as ge, b as Mt, T as Le, G as He, d as be, l as xt, w as Ot } from "./chunks/frame.js";
import { B as Vo, e as po, L as Co, g as ko, h as vo, i as Ro, j as Oo, k as Zo, m as So, n as Eo, o as Io, q as To, r as Ao, s as Fo, x as Po, y as No, z as zo, A as $o, C as Bo, D as Wo, E as Go } from "./chunks/frame.js";
function Ve(e) {
  if (typeof atob == "function") {
    const i = atob(e), n = new Uint8Array(i.length);
    for (let o = 0; o < i.length; o++) n[o] = i.charCodeAt(o);
    return n;
  }
  const t = globalThis.Buffer;
  if (!t) throw new Error("Glyph: no base64 decoder available.");
  return t.from(e, "base64");
}
function pe(e) {
  return ((e.font ?? "Inter").split(",")[0] ?? "").trim().replace(/^["']|["']$/g, "").toLowerCase();
}
function Qt(e, t, i, n) {
  return `${e}|${t}|${i}|${n ? 1 : 0}`;
}
class Ce {
  face;
  /** One byte of coverage (0..15) per pixel of the atlas. */
  coverage;
  tinted = /* @__PURE__ */ new Map();
  constructor(t) {
    this.face = t, this.coverage = ye(Ve(t.data), t.width, t.height);
  }
  get lineHeight() {
    return this.face.lineHeight;
  }
  get ascent() {
    return this.face.ascent;
  }
  get capHeight() {
    return this.face.capHeight;
  }
  advanceOf(t) {
    return this.face.glyphs[t]?.[6] ?? this.face.fallbackAdvance;
  }
  /** Width of a string, tracking included. Integer arithmetic, so exactly reproducible. */
  measure(t, i = 0) {
    let n = 0, o = 0;
    for (const s of t)
      n += this.advanceOf(s), o++;
    return n + (o > 1 ? i * (o - 1) : 0);
  }
  /**
   * An atlas tinted to one gray level, with coverage as alpha.
   *
   * Built once per level per face and cached: drawing text becomes a series of
   * `drawImage` calls out of a canvas the browser already has in VRAM, which is
   * both faster and more deterministic than re-rasterizing outlines.
   */
  tintedAtlas(t, i) {
    const n = this.tinted.get(t);
    if (n) return n;
    const { width: o, height: s } = this.face, a = i(o, s);
    a.width = o, a.height = s;
    const r = a.getContext("2d", { alpha: !0 });
    if (!r) throw new Error("Glyph: Canvas 2D unavailable for font tinting.");
    const h = r.createImageData(o, s), l = Math.round(Math.max(0, Math.min(15, t)) * 17);
    for (let d = 0; d < this.coverage.length; d++) {
      const u = d * 4;
      h.data[u] = l, h.data[u + 1] = l, h.data[u + 2] = l, h.data[u + 3] = this.coverage[d] * 17;
    }
    return r.putImageData(h, 0, 0), this.tinted.set(t, a), a;
  }
  dispose() {
    this.tinted.clear();
  }
}
class ke {
  faces = /* @__PURE__ */ new Map();
  constructor(t) {
    for (const i of t.faces)
      this.faces.set(Qt(i.family, i.weight, i.size, i.italic ?? !1), new Ce(i));
  }
  /** The face for a style, or null if this set was not built for that style. */
  find(t) {
    const i = Number(t.weight ?? 500), n = Math.round(t.size ?? 16);
    return this.faces.get(Qt(pe(t), i, n, t.italic ?? !1)) ?? null;
  }
  has(t) {
    return this.find(t) !== null;
  }
  /** Every (family, weight, size) this set covers. Used by the diagnostics screen. */
  keys() {
    return [...this.faces.keys()].sort();
  }
  dispose() {
    for (const t of this.faces.values()) t.dispose();
    this.faces.clear();
  }
}
async function Vi(e) {
  const t = await fetch(e);
  if (!t.ok) throw new Error(`Glyph: could not load font atlas ${e} (${t.status}).`);
  const i = await t.json();
  if (i.version !== 1) throw new Error(`Glyph: unsupported font atlas version ${i.version}.`);
  return new ke(i);
}
function pi(e, t, i) {
  return {
    width: e.measure(re(i, t), t.tracking ?? 0),
    height: t.leading ?? e.lineHeight
  };
}
function Ci(e, t, i, n) {
  return { x: e, y: t, width: i, height: n };
}
function ki(e, t = e, i = e, n = t) {
  return { top: e, right: t, bottom: i, left: n };
}
const vi = (e) => e.x, p = (e) => e.x + e.width, Ri = (e) => e.y, C = (e) => e.y + e.height, B = (e) => e.x + e.width / 2, T = (e) => e.y + e.height / 2, Oi = (e) => ({ x: B(e), y: T(e) });
function ct(e, t) {
  const i = typeof t == "number" ? { top: t, right: t, bottom: t, left: t } : { top: 0, right: 0, bottom: 0, left: 0, ...t };
  return {
    x: e.x + i.left,
    y: e.y + i.top,
    width: Math.max(0, e.width - i.left - i.right),
    height: Math.max(0, e.height - i.top - i.bottom)
  };
}
function Zi(e, t) {
  return ct(e, -t);
}
function Si(e, t, i) {
  return { x: e.x + t, y: e.y + i, width: e.width, height: e.height };
}
function Ei(e, t) {
  return t.x >= e.x && t.x <= p(e) && t.y >= e.y && t.y <= C(e);
}
function Ii(e, t) {
  return !(p(e) <= t.x || p(t) <= e.x || C(e) <= t.y || C(t) <= e.y);
}
function Ti(e, t) {
  const i = Math.max(e.x, t.x), n = Math.max(e.y, t.y);
  return {
    x: i,
    y: n,
    width: Math.max(0, Math.min(p(e), p(t)) - i),
    height: Math.max(0, Math.min(C(e), C(t)) - n)
  };
}
function Ai(e, t) {
  const i = Math.min(e.x, t.x), n = Math.min(e.y, t.y);
  return { x: i, y: n, width: Math.max(p(e), p(t)) - i, height: Math.max(C(e), C(t)) - n };
}
function ve(e, t, i = "center", n = "middle") {
  const o = i === "left" ? e.x : i === "right" ? p(e) - t.width : e.x + (e.width - t.width) / 2, s = n === "top" ? e.y : n === "bottom" ? C(e) - t.height : e.y + (e.height - t.height) / 2;
  return { x: o, y: s, width: t.width, height: t.height };
}
function Fi(e, t) {
  const i = Math.min(e.width, e.height * t), n = i / t;
  return ve(e, { width: i, height: n });
}
function Pi(e, t, i = 0) {
  const n = t.reduce((r, h) => r + h, 0) || 1, o = e.width - i * (t.length - 1), s = [];
  let a = e.x;
  for (const r of t) {
    const h = o * r / n;
    s.push({ x: a, y: e.y, width: h, height: e.height }), a += h + i;
  }
  return s;
}
function Ni(e, t, i = 0) {
  const n = t.reduce((r, h) => r + h, 0) || 1, o = e.height - i * (t.length - 1), s = [];
  let a = e.y;
  for (const r of t) {
    const h = o * r / n;
    s.push({ x: e.x, y: a, width: e.width, height: h }), a += h + i;
  }
  return s;
}
function zi(e, t, i, n = 0, o = n) {
  const s = (e.width - n * (t - 1)) / t, a = (e.height - o * (i - 1)) / i, r = [];
  for (let h = 0; h < i; h++)
    for (let l = 0; l < t; l++)
      r.push({ x: e.x + l * (s + n), y: e.y + h * (a + o), width: s, height: a });
  return r;
}
function Re(e) {
  const t = Math.round(e.x), i = Math.round(e.y);
  return { x: t, y: i, width: Math.round(e.x + e.width) - t, height: Math.round(e.y + e.height) - i };
}
function z(e, t, i, n) {
  return { x: e + Math.cos(n) * i, y: t + Math.sin(n) * i };
}
function et(e) {
  return (e - 90) * Math.PI / 180;
}
const $i = (e) => e * 180 / Math.PI, Bi = (e) => e * Math.PI / 180;
function A(e, t, i) {
  return e < t ? t : e > i ? i : e;
}
function Wi(e, t, i) {
  return e + (t - e) * i;
}
function Gi(e, t, i) {
  return { x: e.x + (t.x - e.x) * i, y: e.y + (t.y - e.y) * i };
}
function he(e, t, i) {
  return {
    x: e.x + (t.x - e.x) * i,
    y: e.y + (t.y - e.y) * i,
    width: e.width + (t.width - e.width) * i,
    height: e.height + (t.height - e.height) * i
  };
}
function Oe(e, t, i) {
  const n = typeof e == "number" ? [e, e, e, e] : e, o = typeof t == "number" ? [t, t, t, t] : t;
  return [0, 1, 2, 3].map((s) => n[s] + (o[s] - n[s]) * i);
}
function it(e, t, i, n, o) {
  return i === t ? n : A(n + (e - t) / (i - t) * (o - n), Math.min(n, o), Math.max(n, o));
}
class Zt {
  commands = [];
  moveTo(t, i) {
    return this.commands.push({ op: "M", x: t, y: i }), this;
  }
  lineTo(t, i) {
    return this.commands.push({ op: "L", x: t, y: i }), this;
  }
  quadTo(t, i, n, o) {
    return this.commands.push({ op: "Q", cx: t, cy: i, x: n, y: o }), this;
  }
  curveTo(t, i, n, o, s, a) {
    return this.commands.push({ op: "C", c1x: t, c1y: i, c2x: n, c2y: o, x: s, y: a }), this;
  }
  arc(t, i, n, o, s, a = !1) {
    return this.commands.push({ op: "A", cx: t, cy: i, r: n, start: o, end: s, ccw: a }), this;
  }
  close() {
    return this.commands.push({ op: "Z" }), this;
  }
  /** Append a run of points as a polyline. */
  polyline(t) {
    return t.forEach((i, n) => n === 0 ? this.moveTo(i.x, i.y) : this.lineTo(i.x, i.y)), this;
  }
  /** Replay into a 2D context, optionally translated and scaled. */
  apply(t, i = 0, n = 0, o = 1) {
    t.beginPath();
    for (const s of this.commands)
      switch (s.op) {
        case "M":
          t.moveTo(i + s.x * o, n + s.y * o);
          break;
        case "L":
          t.lineTo(i + s.x * o, n + s.y * o);
          break;
        case "Q":
          t.quadraticCurveTo(i + s.cx * o, n + s.cy * o, i + s.x * o, n + s.y * o);
          break;
        case "C":
          t.bezierCurveTo(
            i + s.c1x * o,
            n + s.c1y * o,
            i + s.c2x * o,
            n + s.c2y * o,
            i + s.x * o,
            n + s.y * o
          );
          break;
        case "A":
          t.arc(i + s.cx * o, n + s.cy * o, s.r * o, s.start, s.end, s.ccw);
          break;
        case "Z":
          t.closePath();
          break;
      }
  }
  /** Axis-aligned bounds of the control points. Approximate for curves. */
  bounds() {
    let t = 1 / 0, i = 1 / 0, n = -1 / 0, o = -1 / 0;
    const s = (a, r) => {
      a < t && (t = a), a > n && (n = a), r < i && (i = r), r > o && (o = r);
    };
    for (const a of this.commands)
      if (a.op !== "Z") {
        if (a.op === "A") {
          s(a.cx - a.r, a.cy - a.r), s(a.cx + a.r, a.cy + a.r);
          continue;
        }
        a.op === "C" && (s(a.c1x, a.c1y), s(a.c2x, a.c2y)), a.op === "Q" && s(a.cx, a.cy), s(a.x, a.y);
      }
    return t === 1 / 0 ? { x: 0, y: 0, width: 0, height: 0 } : { x: t, y: i, width: n - t, height: o - i };
  }
}
function Ze(e) {
  const t = new Zt(), i = e.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  let n = 0, o = 0, s = 0;
  const a = () => Number(i[n++]);
  for (; n < i.length; )
    switch (i[n++]) {
      case "M":
        o = a(), s = a(), t.moveTo(o, s);
        break;
      case "L":
        o = a(), s = a(), t.lineTo(o, s);
        break;
      case "H":
        o = a(), t.lineTo(o, s);
        break;
      case "V":
        s = a(), t.lineTo(o, s);
        break;
      case "Q": {
        const h = a(), l = a();
        o = a(), s = a(), t.quadTo(h, l, o, s);
        break;
      }
      case "C": {
        const h = a(), l = a(), d = a(), u = a();
        o = a(), s = a(), t.curveTo(h, l, d, u, o, s);
        break;
      }
      case "O": {
        const h = a(), l = a(), d = a();
        t.moveTo(h + d, l), t.arc(h, l, d, 0, Math.PI * 2);
        break;
      }
      case "Z":
        t.close();
        break;
    }
  return t;
}
const nt = Math.PI * 2, j = (e, t) => Math.hypot(t.x - e.x, t.y - e.y), Kt = /* @__PURE__ */ new WeakMap();
function wt(e, t = 0.75) {
  const i = Kt.get(e);
  if (i && i.commands === e.commands.length && i.step === t) return i.contours;
  const n = t > 0 ? t : 0.75, o = [];
  let s = [], a = !1;
  const r = { at: null, start: null }, h = () => {
    if (s.length >= 2) {
      !a && s.length > 2 && j(s[0], s[s.length - 1]) < 1e-6 && (s.pop(), a = !0);
      let f = 0;
      for (let m = 1; m < s.length; m++) f += j(s[m - 1], s[m]);
      a && (f += j(s[s.length - 1], s[0])), o.push({ points: s, closed: a, length: f });
    }
    s = [], a = !1;
  }, l = (f) => {
    h(), s = [f], r.start = f, r.at = f;
  }, d = (f) => {
    if (!r.at) {
      l(f);
      return;
    }
    s.length === 0 && (s = [r.at]), s.push(f), r.at = f;
  }, u = (f, m) => Math.max(m, Math.min(256, Math.ceil(f / n)));
  for (const f of e.commands)
    switch (f.op) {
      case "M":
        l({ x: f.x, y: f.y });
        break;
      case "L":
        d({ x: f.x, y: f.y });
        break;
      case "Q": {
        const m = r.at ?? { x: f.cx, y: f.cy };
        r.at || l(m);
        const M = u(j(m, { x: f.cx, y: f.cy }) + j({ x: f.cx, y: f.cy }, f), 4);
        for (let w = 1; w <= M; w++) {
          const x = w / M, y = 1 - x;
          d({ x: y * y * m.x + 2 * y * x * f.cx + x * x * f.x, y: y * y * m.y + 2 * y * x * f.cy + x * x * f.y });
        }
        break;
      }
      case "C": {
        const m = r.at ?? { x: f.c1x, y: f.c1y };
        r.at || l(m);
        const M = u(
          j(m, { x: f.c1x, y: f.c1y }) + Math.hypot(f.c2x - f.c1x, f.c2y - f.c1y) + Math.hypot(f.x - f.c2x, f.y - f.c2y),
          4
        );
        for (let w = 1; w <= M; w++) {
          const x = w / M, y = 1 - x;
          d({
            x: y * y * y * m.x + 3 * y * y * x * f.c1x + 3 * y * x * x * f.c2x + x * x * x * f.x,
            y: y * y * y * m.y + 3 * y * y * x * f.c1y + 3 * y * x * x * f.c2y + x * x * x * f.y
          });
        }
        break;
      }
      case "A": {
        let m = f.end - f.start;
        f.ccw ? m = m <= -nt ? -nt : -((-m % nt + nt) % nt) : m = m >= nt ? nt : (m % nt + nt) % nt;
        const M = Math.max(0, f.r), w = { x: f.cx + Math.cos(f.start) * M, y: f.cy + Math.sin(f.start) * M };
        r.at ? j(r.at, w) > 1e-6 && d(w) : l(w);
        const x = u(Math.abs(m) * M, 8);
        for (let y = 1; y <= x; y++) {
          const L = f.start + m * y / x;
          d({ x: f.cx + Math.cos(L) * M, y: f.cy + Math.sin(L) * M });
        }
        break;
      }
      case "Z": {
        s.length >= 2 && (a = !0), h(), r.at = r.start;
        break;
      }
    }
  return h(), Kt.set(e, { commands: e.commands.length, step: t, contours: o }), o;
}
function ji(e, t) {
  return wt(e, t).reduce((i, n) => i + n.length, 0);
}
function ht(e) {
  return e.closed ? [...e.points, e.points[0]] : e.points;
}
function Se(e, t, i) {
  const n = [];
  let o = 0;
  for (let s = 1; s < e.length; s++) {
    const a = e[s - 1], r = e[s], h = j(a, r), l = o + h;
    if (l >= t && o <= i) {
      const d = h > 0 ? Math.max(0, (t - o) / h) : 0, u = h > 0 ? Math.min(1, (i - o) / h) : 1;
      n.length === 0 && n.push({ x: a.x + (r.x - a.x) * d, y: a.y + (r.y - a.y) * d }), n.push({ x: a.x + (r.x - a.x) * u, y: a.y + (r.y - a.y) * u });
    }
    if (o = l, o > i) break;
  }
  return n;
}
function Ee(e, t, i, n = {}) {
  const o = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0, s = Number.isFinite(i) ? Math.max(0, Math.min(1, i)) : 0;
  if (o <= 0 && s >= 1) return e;
  const a = new Zt();
  if (s <= o) return a;
  const r = wt(e, n.step), h = n.mode === "together", l = r.reduce((u, f) => u + f.length, 0);
  let d = 0;
  for (const u of r) {
    const f = h ? o * u.length : o * l - d, m = h ? s * u.length : s * l - d;
    if (d += u.length, u.length > 0 ? m <= 0 || f >= u.length : f > 0 || m < 0) continue;
    const M = Se(ht(u), Math.max(0, f), Math.min(u.length, m));
    M.length >= 2 && a.polyline(M);
  }
  return a;
}
function Di(e, t, i) {
  const n = wt(e, i), o = n.reduce((r, h) => r + h.length, 0);
  let s = (Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0) * o, a = { x: 0, y: 0, angle: 0 };
  for (const r of n) {
    const h = ht(r);
    for (let l = 1; l < h.length; l++) {
      const d = h[l - 1], u = h[l], f = j(d, u), m = f > 0 ? Math.atan2(u.y - d.y, u.x - d.x) : a.angle;
      if (s <= f) {
        const M = f > 0 ? s / f : 0;
        return { x: d.x + (u.x - d.x) * M, y: d.y + (u.y - d.y) * M, angle: m };
      }
      s -= f, a = { x: u.x, y: u.y, angle: m };
    }
  }
  return a;
}
function ut(e, t) {
  const i = new Float64Array(t * 2);
  let n = 0;
  for (let r = 1; r < e.length; r++) n += j(e[r - 1], e[r]);
  if (!(n > 0) || t < 2) {
    for (let r = 0; r < t; r++)
      i[r * 2] = e[0].x, i[r * 2 + 1] = e[0].y;
    return i;
  }
  let o = 1, s = 0, a = j(e[0], e[1]);
  for (let r = 0; r < t; r++) {
    const h = n * r / (t - 1);
    for (; o < e.length - 1 && s + a < h; )
      s += a, o++, a = j(e[o - 1], e[o]);
    const l = a > 0 ? Math.min(1, (h - s) / a) : 0, d = e[o - 1], u = e[o];
    i[r * 2] = d.x + (u.x - d.x) * l, i[r * 2 + 1] = d.y + (u.y - d.y) * l;
  }
  return i;
}
function Vt(e) {
  const t = ht(e);
  let i = 0, n = 0, o = 0;
  for (let s = 1; s < t.length; s++) {
    const a = j(t[s - 1], t[s]);
    i += (t[s - 1].x + t[s].x) / 2 * a, n += (t[s - 1].y + t[s].y) / 2 * a, o += a;
  }
  return o > 0 ? { x: i / o, y: n / o } : { ...e.points[0] };
}
function Ie(e, t) {
  const i = ht(e);
  let n = 1 / 0, o = i[0];
  for (let s = 1; s < i.length; s++) {
    const a = i[s - 1], r = i[s], h = r.x - a.x, l = r.y - a.y, d = h * h + l * l, u = d > 0 ? Math.max(0, Math.min(1, ((t.x - a.x) * h + (t.y - a.y) * l) / d)) : 0, f = { x: a.x + h * u, y: a.y + l * u }, m = j(t, f);
    m < n && (n = m, o = f);
  }
  return o;
}
function Jt(e, t, i, n) {
  let o = 1 / 0, s = 0, a = !1;
  for (const l of [!1, !0])
    for (let d = 0; d < i; d++) {
      let u = 0;
      const f = n ? i + 1 : i;
      for (let m = 0; m < f && u < o; m++) {
        const M = (((l ? -m : m) + d) % i + i) % i, w = e[M * 2] - t[m * 2], x = e[M * 2 + 1] - t[m * 2 + 1];
        u += w * w + x * x;
      }
      u < o && (o = u, s = d, a = l);
    }
  const r = n ? i + 1 : i, h = new Float64Array(r * 2);
  for (let l = 0; l < r; l++) {
    const d = (((a ? -l : l) + s) % i + i) % i;
    h[l * 2] = e[d * 2], h[l * 2 + 1] = e[d * 2 + 1];
  }
  return h;
}
function Te(e) {
  const t = e.length / 2, i = new Float64Array(e.length);
  for (let n = 0; n < t; n++)
    i[n * 2] = e[(t - 1 - n) * 2], i[n * 2 + 1] = e[(t - 1 - n) * 2 + 1];
  return i;
}
function te(e, t) {
  let i = 0;
  for (let n = 0; n < e.length; n++) {
    const o = e[n] - t[n];
    i += o * o;
  }
  return i;
}
class Ae {
  from;
  to;
  pairs = [];
  constructor(t, i, n = {}) {
    this.from = t, this.to = i;
    const o = n.step !== void 0 && n.step > 0 ? n.step : 0.75, s = wt(t, o), a = wt(i, o);
    if (s.length === 0 && a.length === 0) return;
    if (s.length === 0 || a.length === 0) {
      const M = s.length === 0 ? a : s;
      for (const w of M) {
        const x = { points: [Vt(w), Vt(w)], closed: !1, length: 0 };
        this.pairs.push(s.length === 0 ? this.pair(x, w, o) : this.pair(w, x, o));
      }
      return;
    }
    const r = s.length <= a.length ? s : a, h = r === s ? a : s, l = r.map(Vt), d = h.map(Vt), u = new Array(h.length).fill(-1), f = new Array(r.length).fill(!1);
    for (let M = 0; M < r.length; M++) {
      let w = 1 / 0, x = -1, y = -1;
      for (let L = 0; L < h.length; L++)
        if (!(u[L] >= 0))
          for (let H = 0; H < r.length; H++) {
            if (f[H]) continue;
            const V = j(d[L], l[H]);
            V < w && (w = V, x = L, y = H);
          }
      if (x < 0) break;
      u[x] = y, f[y] = !0;
    }
    const m = new Array(h.length).fill(!1);
    for (let M = 0; M < h.length; M++) {
      if (u[M] >= 0) continue;
      m[M] = !0;
      let w = 1 / 0;
      for (let x = 0; x < r.length; x++) {
        const y = j(d[M], l[x]);
        y < w && (w = y, u[M] = x);
      }
    }
    for (let M = 0; M < h.length; M++) {
      let w = r[u[M]];
      if (m[M] && h[M].length < w.length * 0.25) {
        const x = Ie(w, d[M]);
        w = { points: [x, { ...x }], closed: !1, length: 0 };
      }
      this.pairs.push(h === a ? this.pair(w, h[M], o) : this.pair(h[M], w, o));
    }
  }
  pair(t, i, n) {
    const o = Math.max(8, Math.min(192, Math.max(
      t.points.length,
      i.points.length,
      Math.ceil(Math.max(t.length, i.length) / n)
    )));
    if (t.closed && i.closed) {
      const h = ut(ht(t), o + 1).subarray(0, o * 2), l = ut(ht(i), o + 1).subarray(0, o * 2);
      return { a: Float64Array.from(h), b: Jt(l, h, o, !1), closed: !0 };
    }
    if (t.closed || i.closed) {
      const h = t.closed ? t : i, l = t.closed ? i : t, d = ut(l.points, o + 1), u = ut(ht(h), o + 1).subarray(0, o * 2), f = Jt(u, d, o, !0);
      return t.closed ? { a: f, b: d, closed: !1 } : { a: d, b: f, closed: !1 };
    }
    const s = ut(t.points, o), a = ut(i.points, o), r = Te(a);
    return { a: s, b: te(s, r) < te(s, a) ? r : a, closed: !1 };
  }
  /** The shape at `t`: 0 is `from`, 1 is `to`. */
  at(t) {
    if (!(t > 0)) return this.from;
    if (t >= 1) return this.to;
    const i = new Zt();
    for (const { a: n, b: o, closed: s } of this.pairs) {
      for (let a = 0; a < n.length; a += 2) {
        const r = n[a] + (o[a] - n[a]) * t, h = n[a + 1] + (o[a + 1] - n[a + 1]) * t;
        a === 0 ? i.moveTo(r, h) : i.lineTo(r, h);
      }
      s && i.close();
    }
    return i;
  }
}
const ee = /* @__PURE__ */ new WeakMap();
function Fe(e, t, i) {
  if (!(i > 0)) return e;
  if (i >= 1) return t;
  let n = ee.get(e);
  n || (n = /* @__PURE__ */ new WeakMap(), ee.set(e, n));
  let o = n.get(t);
  return o || (o = new Ae(e, t), n.set(t, o)), o.at(i);
}
const c = {
  off: 0,
  // background — the display is genuinely off here
  sunken: 1,
  // recessed wells
  surface: 2,
  // card and panel fills
  raised: 3,
  // hover / selected fills
  hairline: 4,
  // faint separators
  border: 5,
  // visible borders
  disabled: 6,
  // inactive glyphs
  tertiary: 7,
  // captions, units
  secondary: 9,
  // labels, supporting text
  primary: 11,
  // body text
  strong: 13,
  // emphasis, icons
  max: 15
  // headline numerals, focus
}, ot = "Inter, Helvetica Neue, Helvetica, Arial, sans-serif", It = "SF Mono, ui-monospace, Menlo, Consolas, monospace", g = {
  hero: { font: ot, size: 64, weight: 800, leading: 62 },
  display: { font: ot, size: 46, weight: 800, leading: 46 },
  displaySm: { font: ot, size: 34, weight: 800, leading: 34 },
  headline: { font: ot, size: 22, weight: 700, leading: 26 },
  title: { font: ot, size: 17, weight: 700, leading: 21 },
  body: { font: ot, size: 14, weight: 500, leading: 18 },
  bodyStrong: { font: ot, size: 14, weight: 700, leading: 18 },
  caption: { font: ot, size: 11, weight: 500, leading: 14 },
  label: { font: ot, size: 10, weight: 700, tracking: 1.1, uppercase: !0, leading: 13 },
  micro: { font: ot, size: 9, weight: 700, tracking: 0.8, uppercase: !0, leading: 11 },
  numeral: { font: It, size: 15, weight: 600, leading: 18 },
  numeralLg: { font: It, size: 24, weight: 700, leading: 28 },
  numeralXl: { font: It, size: 40, weight: 700, leading: 42 }
}, G = { none: 0, xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 }, P = { none: 0, xs: 3, sm: 5, md: 8, lg: 12, xl: 18, pill: 999 }, Ct = { width: 576, height: 288 }, le = { x: 14, y: 12, width: 548, height: 264 };
function Z(e) {
  return e.surface === "outline";
}
const Pe = 0.18, Ne = 4, qi = { gray: c, type: g, space: G, radius: P, screen: Ct, safe: le, inkBudget: Pe, minContrast: Ne };
function ze(e, t, i) {
  const n = e.intrinsic;
  if (typeof n == "number") return n;
  if (typeof n == "function") return n(t);
  throw new Error(
    `Glyph: flex item ${i} has size "auto" but no \`intrinsic\`. Give it a number, or a (crossSize) => number, so it can report its own size.`
  );
}
function Tt(e, t) {
  let i = e;
  return t.min !== void 0 && (i = Math.max(i, t.min)), t.max !== void 0 && (i = Math.min(i, t.max)), Math.max(0, i);
}
function de(e, t, i, n) {
  const o = i.padding !== void 0 ? ct(e, i.padding) : e, s = i.gap ?? 0, a = n ? o.width : o.height, r = n ? o.height : o.width, h = s * Math.max(0, t.length - 1);
  let l = 0, d = 0;
  const u = t.map((H, V) => {
    const k = H.size ?? { grow: 1 };
    if (typeof k == "number") {
      const R = Tt(k, H);
      return l += R, R;
    }
    if (k === "auto") {
      const R = Tt(ze(H, r, V), H);
      return l += R, R;
    }
    return d += k.grow, null;
  }), f = Math.max(0, a - l - h), m = u.map((H, V) => {
    if (H !== null) return H;
    const k = t[V].size;
    return Tt(d > 0 ? f * k.grow / d : 0, t[V]);
  }), M = m.reduce((H, V) => H + V, 0) + h, w = Math.max(0, a - M), x = i.justify ?? "start";
  let y = (n ? o.x : o.y) + (x === "center" ? w / 2 : x === "end" ? w : 0);
  const L = x === "between" && t.length > 1 ? w / (t.length - 1) : x === "around" && t.length > 0 ? w / t.length : 0;
  return x === "around" && (y += L / 2), t.map((H, V) => {
    const k = m[V], R = H.cross ?? r, v = H.align ?? i.align ?? "stretch", S = v === "stretch" && H.cross === void 0 ? r : R, O = v === "center" ? (r - S) / 2 : v === "end" ? r - S : 0, $ = n ? { x: y, y: o.y + O, width: k, height: S } : { x: o.x + O, y, width: S, height: k };
    return y += k + s + L, $;
  });
}
function $e(e, t, i = {}) {
  return de(e, t, i, !0);
}
function Be(e, t, i = {}) {
  return de(e, t, i, !1);
}
function Yi(e, t, i = {}) {
  return $e(e, t.map((n) => ({ size: n })), i);
}
function Xi(e, t, i = {}) {
  return Be(e, t.map((n) => ({ size: n })), i);
}
const _i = (e = 1) => ({ grow: e }), Ui = (e, t = {}) => ({ size: "auto", intrinsic: e, ...t });
function Qi(e, t = 0) {
  return ct(e, t);
}
let lt = null;
function We(e, t = !1) {
  const i = lt, n = { busy: !1, instant: t || i?.instant === !0 };
  lt = n;
  try {
    e();
  } finally {
    lt = i;
  }
  return i && n.busy && (i.busy = !0), n.busy;
}
function Wt() {
  lt && (lt.busy = !0);
}
function gt() {
  return lt !== null && lt.instant;
}
function pt(e, t, i, n) {
  const o = 3 * e - 3 * i + 1, s = -6 * e + 3 * i, a = 3 * e, r = 3 * t - 3 * n + 1, h = -6 * t + 3 * n, l = 3 * t, d = (m) => ((o * m + s) * m + a) * m, u = (m) => ((r * m + h) * m + l) * m, f = (m) => (3 * o * m + 2 * s) * m + a;
  return (m) => {
    if (!(m > 0)) return 0;
    if (m >= 1) return 1;
    let M = m;
    for (let y = 0; y < 8; y++) {
      const L = d(M) - m;
      if (Math.abs(L) < 1e-6) return u(M);
      const H = f(M);
      if (Math.abs(H) < 1e-6) break;
      M -= L / H;
    }
    let w = 0, x = 1;
    M = m;
    for (let y = 0; y < 24; y++) {
      const L = d(M);
      if (Math.abs(L - m) < 1e-6) break;
      L < m ? w = M : x = M, M = (w + x) / 2;
    }
    return u(M);
  };
}
function Ki(e, t = (i) => i) {
  const i = Math.max(1, Math.floor(Number.isFinite(e) ? e : 1));
  return (n) => n > 0 ? n >= 1 ? 1 : t(Math.min(i, Math.floor(n * i) + 1) / i) : 0;
}
const U = {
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
  enter: pt(0, 0, 0.2, 1),
  /** Something leaving: slow to start, gone quickly. */
  exit: pt(0.4, 0, 1, 1),
  /** Something moving from one place on screen to another. */
  move: pt(0.4, 0, 0.2, 1),
  /** A larger change of shape: a long, soft landing. */
  emphasized: pt(0.2, 0, 0, 1)
};
class St {
  startValue;
  targetValue;
  // Minus infinity is "long ago": a tween that has never been sent anywhere is
  // at rest, and says so, whatever the clock reads.
  startedAt = -1 / 0;
  duration;
  easing;
  constructor(t, i = 300, n = U.outCubic) {
    this.startValue = t, this.targetValue = t, this.duration = i, this.easing = n;
  }
  /**
   * Animate toward a new target from wherever the value currently is. The
   * third argument is a duration in milliseconds, or `{ duration, easing,
   * delay }`. A duration or easing given here is kept for later calls.
   */
  to(t, i, n) {
    if (t === this.targetValue) return this;
    const o = typeof n == "number" ? { duration: n } : n ?? {};
    return this.startValue = this.sample(i), this.targetValue = t, this.startedAt = i + Math.max(0, o.delay ?? 0), o.duration !== void 0 && (this.duration = o.duration), o.easing && (this.easing = o.easing), this;
  }
  /** Jump immediately, with no animation. */
  set(t) {
    return this.startValue = t, this.targetValue = t, this.startedAt = -1 / 0, this;
  }
  sample(t) {
    if (this.duration <= 0) return t >= this.startedAt ? this.targetValue : this.startValue;
    const i = (t - this.startedAt) / this.duration;
    return i >= 1 ? this.targetValue : i <= 0 ? this.startValue : this.startValue + (this.targetValue - this.startValue) * this.easing(i);
  }
  valueAt(t) {
    return gt() ? this.targetValue : (this.isSettled(t) || Wt(), this.sample(t));
  }
  /** How far through the current run it is, 0..1, before easing. */
  progress(t) {
    if (this.isSettled(t)) return 1;
    const i = (t - this.startedAt) / this.duration;
    return i <= 0 ? 0 : i;
  }
  isSettled(t) {
    return gt() || this.startValue === this.targetValue ? !0 : t - this.startedAt >= Math.max(0, this.duration);
  }
  get target() {
    return this.targetValue;
  }
}
class Ji extends St {
  toBearing(t, i, n) {
    const o = ((t - this.target) % 360 + 540) % 360 - 180;
    return this.to(this.target + o, i, n);
  }
}
const tn = {
  /** No overshoot, unhurried. Panels and sheets. */
  gentle: { response: 460, damping: 1 },
  /** No overshoot, quick. The default feel for focus and selection. */
  smooth: { response: 300, damping: 1 },
  /** A hint of overshoot. Things that answer a gesture. */
  snappy: { response: 260, damping: 0.8 },
  /** Visible bounce. Use it once per screen, on the thing you want noticed. */
  bouncy: { response: 380, damping: 0.55 }
};
class en {
  from;
  velocity = 0;
  targetValue;
  startedAt = -1 / 0;
  omega;
  zeta;
  precision;
  constructor(t, i = {}) {
    this.from = t, this.targetValue = t, this.omega = 0, this.zeta = 1, this.precision = 0.01, this.configure(i);
  }
  /** Change the spring's character. Takes effect from the next `to`. */
  configure(t) {
    const i = t.response !== void 0 && t.response > 0 ? t.response : 300;
    return this.omega = 2 * Math.PI * 1e3 / i, this.zeta = t.damping !== void 0 && t.damping > 0 ? t.damping : 0.85, t.precision !== void 0 && t.precision > 0 && (this.precision = t.precision), this;
  }
  /** Displacement from the target, and velocity in units per second. */
  sample(t) {
    const i = this.from - this.targetValue, n = this.velocity, o = (t - this.startedAt) / 1e3;
    if (!(o > 0)) return [i, n];
    if (!Number.isFinite(o)) return [0, 0];
    const s = this.omega, a = this.zeta;
    if (a < 0.9999) {
      const M = s * Math.sqrt(1 - a * a), w = Math.exp(-a * s * o), x = Math.cos(M * o), y = Math.sin(M * o), L = (n + a * s * i) / M;
      return [w * (i * x + L * y), w * ((L * M - a * s * i) * x - (i * M + a * s * L) * y)];
    }
    if (a <= 1.0001) {
      const M = Math.exp(-s * o), w = n + s * i;
      return [M * (i + w * o), M * (n - s * w * o)];
    }
    const r = Math.sqrt(a * a - 1), h = -s * (a - r), l = -s * (a + r), d = (n - l * i) / (h - l), u = i - d, f = Math.exp(h * o), m = Math.exp(l * o);
    return [d * f + u * m, d * h * f + u * l * m];
  }
  /** Head for a new target, keeping whatever speed it has now. */
  to(t, i) {
    if (t === this.targetValue) return this;
    const [n, o] = this.sample(i);
    return this.from = this.targetValue + n, this.velocity = o, this.targetValue = t, this.startedAt = i, this;
  }
  /** Jump immediately, at rest. */
  set(t) {
    return this.from = t, this.targetValue = t, this.velocity = 0, this.startedAt = -1 / 0, this;
  }
  /** Give it a shove without changing where it is going, in units per second. */
  nudge(t, i) {
    const [n, o] = this.sample(i);
    return this.from = this.targetValue + n, this.velocity = o + t, this.startedAt = i, this;
  }
  valueAt(t) {
    if (gt()) return this.targetValue;
    const [i, n] = this.sample(t);
    return Math.abs(i) < this.precision && Math.abs(n) / this.omega < this.precision ? this.targetValue : (Wt(), this.targetValue + i);
  }
  /** Units per second. Useful for stretching or tilting something by how fast it is going. */
  velocityAt(t) {
    return this.isSettled(t) ? 0 : this.sample(t)[1];
  }
  isSettled(t) {
    if (gt()) return !0;
    const [i, n] = this.sample(t);
    return Math.abs(i) < this.precision && Math.abs(n) / this.omega < this.precision;
  }
  get target() {
    return this.targetValue;
  }
}
class nn {
  fromState;
  toState;
  mix;
  duration;
  constructor(t, i = 320, n = U.move) {
    this.fromState = t, this.toState = t, this.duration = i, this.mix = new St(1, i, n).set(1);
  }
  /**
   * Start changing to `next`. Asking for the state already being entered does
   * nothing. Asking to go back to the one being left retraces the change from
   * where it has got to; anything else starts from the state being entered.
   */
  go(t, i, n) {
    if (Object.is(t, this.toState)) return this;
    const o = typeof n == "number" ? { duration: n } : n ?? {}, s = o.duration ?? this.duration, a = this.mix.isSettled(i) ? 1 : this.mix.valueAt(i);
    return a < 1 && Object.is(t, this.fromState) ? (this.fromState = this.toState, this.toState = t, this.mix.set(1 - a).to(1, i, { ...o, duration: Math.max(1, s * a) }), this) : (this.fromState = this.toState, this.toState = t, this.mix.set(0).to(1, i, { ...o, duration: s }), this);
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
    const i = this.mix.valueAt(t);
    return i >= 1 ? { from: this.toState, to: this.toState, t: 1 } : { from: this.fromState, to: this.toState, t: i };
  }
  isSettled(t) {
    return this.mix.isSettled(t);
  }
}
class on {
  tween;
  inMs;
  outMs;
  target;
  constructor(t = !1, i = {}) {
    this.inMs = i.in ?? 260, this.outMs = i.out ?? 180, this.target = t, this.tween = new St(t ? 1 : 0, this.inMs, i.easing ?? U.move).set(t ? 1 : 0);
  }
  show(t, i = 0) {
    return this.target = !0, this.tween.to(1, t, { duration: this.inMs, delay: i }), this;
  }
  hide(t, i = 0) {
    return this.target = !1, this.tween.to(0, t, { duration: this.outMs, delay: i }), this;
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
function sn(e, t, i = {}) {
  if (gt() || !Number.isFinite(t)) return 1;
  const n = i.each ?? 45, o = Math.max(1, i.duration ?? 260), s = i.count ?? 0, a = i.from === "end" ? Math.max(0, s - 1 - e) : i.from === "center" ? Math.abs(e - (s - 1) / 2) : e, r = (t - (i.delay ?? 0) - a * n) / o;
  return r >= 1 ? 1 : (Wt(), r <= 0 ? 0 : (i.easing ?? U.enter)(r));
}
function q(e, t, i, n = U.linear) {
  if (!(i > t)) return e >= i ? 1 : 0;
  const o = (e - t) / (i - t);
  return o <= 0 ? 0 : o >= 1 ? 1 : n(o);
}
function an(e) {
  const t = [...e].sort((i, n) => i[0] - n[0]);
  return (i) => {
    if (t.length === 0) return 0;
    if (!(i > t[0][0])) return t[0][1];
    for (let n = 1; n < t.length; n++) {
      const [o, s, a] = t[n];
      if (i <= o) {
        const [r, h] = t[n - 1], l = o === r ? 1 : (i - r) / (o - r);
        return h + (s - h) * (a ?? U.linear)(l);
      }
    }
    return t[t.length - 1][1];
  };
}
function rn(e, t, i) {
  const n = i <= 0 ? 0 : i >= 1 ? 1 : i;
  if (n === 0) return [...e];
  if (n === 1) return [...t];
  const o = Math.max(e.length, t.length), s = (r, h) => {
    if (r.length === 0) return 0;
    if (r.length === o || o === 1) return r[Math.min(h, r.length - 1)];
    const l = h / (o - 1) * (r.length - 1), d = Math.floor(l), u = Math.min(r.length - 1, d + 1);
    return r[d] + (r[u] - r[d]) * (l - d);
  }, a = new Array(o);
  for (let r = 0; r < o; r++) {
    const h = s(e, r), l = s(t, r);
    a[r] = h + (l - h) * n;
  }
  return a;
}
function cn(e, t = 1e3) {
  const i = e % t / t;
  return i < 0.5 ? i * 2 : 2 - i * 2;
}
function Ge(e, t = 1e3) {
  return !(t > 0) || !Number.isFinite(e) ? 0 : (e % t + t) % t / t;
}
function hn(e, t = 1e3) {
  return 0.5 - 0.5 * Math.cos(Ge(e, t) * Math.PI * 2);
}
const Et = {
  // arrows & direction
  "arrow-up": "M12 20V4 M5 11L12 4L19 11",
  "arrow-down": "M12 4V20 M5 13L12 20L19 13",
  "arrow-left": "M20 12H4 M11 5L4 12L11 19",
  "arrow-right": "M4 12H20 M13 5L20 12L13 19",
  "arrow-up-right": "M7 17L17 7 M8 7H17V16",
  "arrow-up-left": "M17 17L7 7 M16 7H7V16",
  "chevron-up": "M5 15L12 8L19 15",
  "chevron-down": "M5 9L12 16L19 9",
  "chevron-left": "M15 5L8 12L15 19",
  "chevron-right": "M9 5L16 12L9 19",
  "chevrons-right": "M6 5L13 12L6 19 M13 5L20 12L13 19",
  "chevrons-left": "M18 5L11 12L18 19 M11 5L4 12L11 19",
  "caret-up": "M6 15L12 9L18 15Z",
  "caret-down": "M6 9L12 15L18 9Z",
  "corner-left": "M20 6H10C7 6 6 8 6 10V19 M11 14L6 19L1 14",
  "corner-right": "M4 6H14C17 6 18 8 18 10V19 M23 14L18 19L13 14",
  "u-turn": "M8 20V10C8 6 11 4 14 4C17 4 20 6 20 10V14 M15 9L20 14L25 9",
  // status & feedback
  plus: "M12 5V19 M5 12H19",
  minus: "M5 12H19",
  x: "M6 6L18 18 M18 6L6 18",
  check: "M4 13L9 18L20 6",
  "check-circle": "O12 12 9 M8 12L11 15L16 9",
  "x-circle": "O12 12 9 M9 9L15 15 M15 9L9 15",
  "alert-triangle": "M12 4L22 20H2Z M12 10V15 M12 17.5V18.5",
  "alert-circle": "O12 12 9 M12 7V13 M12 16V17",
  info: "O12 12 9 M12 11V17 M12 7V8",
  help: "O12 12 9 M9 9.5C9 7.5 10.5 6.5 12 6.5C13.8 6.5 15 7.7 15 9.2C15 11.5 12 11.5 12 14 M12 17V18",
  square: "M5 5H19V19H5Z",
  "check-square": "M19 11V19H5V5H15 M9 11L12 14L20 5",
  circle: "O12 12 8",
  dot: "O12 12 3",
  target: "O12 12 9 O12 12 4.5 O12 12 1",
  shield: "M12 3L20 6V12C20 17 16 20 12 21C8 20 4 17 4 12V6Z",
  zap: "M13 2L4 14H11L10 22L20 10H13Z",
  star: "M12 3L15 9.5L22 10.4L17 15.2L18.2 22L12 18.8L5.8 22L7 15.2L2 10.4L9 9.5Z",
  bookmark: "M6 3H18V21L12 16L6 21Z",
  flag: "M5 21V4 M5 5H18L15 9.5L18 14H5",
  // time
  clock: "O12 12 9 M12 7V12L15.5 14",
  alarm: "O12 13 8 M12 9V13L15 15 M5 4L2 7 M19 4L22 7",
  timer: "M9 2H15 M12 6V13 M12 13L16 16 O12 13 8",
  hourglass: "M7 3H17 M7 21H17 M7 3C7 8 12 10 12 12C12 14 7 16 7 21 M17 3C17 8 12 10 12 12C12 14 17 16 17 21",
  calendar: "M4 6H20V21H4Z M4 11H20 M8 3V7 M16 3V7",
  history: "M4 12C4 7.5 7.5 4 12 4C16.5 4 20 7.5 20 12C20 16.5 16.5 20 12 20C9 20 6.5 18.5 5 16 M12 8V12L15 14 M5 12H1 M3 9L1 12L5 12",
  // power & connectivity
  battery: "M2 8H18V16H2Z M20 11V13",
  "battery-half": "M2 8H18V16H2Z M20 11V13 M4 10H10V14H4Z",
  "battery-low": "M2 8H18V16H2Z M20 11V13 M4 10H7V14H4Z",
  "battery-charging": "M2 8H18V16H2Z M20 11V13 M11 7L7 13H11L9 17",
  bluetooth: "M7 8L17 16L12 20V4L17 8L7 16",
  wifi: "M2 9C7.5 4 16.5 4 22 9 M5.5 12.5C9 9.2 15 9.2 18.5 12.5 M9 16C10.7 14.4 13.3 14.4 15 16 M11.7 19.2L12.3 19.2",
  "wifi-off": "M2 9C4 7.2 6.4 6 9 5.4 M15.5 6.3C17.9 7 20.1 8.2 22 10 M9 16C10.7 14.4 13.3 14.4 15 16 M12 19.2V19.3 M3 3L21 21",
  signal: "M3 20V17 M9 20V13 M15 20V9 M21 20V4",
  "signal-low": "M3 20V17 M9 20V13 M15 20V16 M21 20V16",
  power: "M12 3V12 M18 6.5C19.9 8.3 21 10.8 21 13.5C21 18.2 17 22 12 22C7 22 3 18.2 3 13.5C3 10.8 4.1 8.3 6 6.5",
  plug: "M9 2V8 M15 2V8 M6 8H18V12C18 15.3 15.3 18 12 18C8.7 18 6 15.3 6 12Z M12 18V22",
  // weather
  sun: "O12 12 5 M12 1V4 M12 20V23 M4.2 4.2L6.4 6.4 M17.6 17.6L19.8 19.8 M1 12H4 M20 12H23 M4.2 19.8L6.4 17.6 M17.6 6.4L19.8 4.2",
  moon: "M20 14.5C18.9 15.5 17.3 16 15.7 16C11.7 16 8.5 12.8 8.5 8.8C8.5 6.9 9.2 5.2 10.4 4C6.2 4.8 3 8.5 3 13C3 18 7 22 12 22C15.8 22 19.1 19 20 14.5Z",
  cloud: "M6.5 19C4 19 2 17 2 14.5C2 12.2 3.7 10.3 6 10.1C6.6 6.6 9.5 4 13 4C16.9 4 20 7.1 20 11C21.7 11.6 23 13.2 23 15C23 17.2 21.2 19 19 19Z",
  "cloud-rain": "M6.5 16C4 16 2 14 2 11.5C2 9.3 3.6 7.4 5.8 7.1C6.5 4.2 9 2 12 2C15.6 2 18.5 4.9 18.5 8.5C20.4 8.9 22 10.6 22 12.7C22 14.5 20.5 16 18.7 16 M8 18L7 22 M13 18L12 22 M18 18L17 22",
  "cloud-snow": "M6.5 16C4 16 2 14 2 11.5C2 9.3 3.6 7.4 5.8 7.1C6.5 4.2 9 2 12 2C15.6 2 18.5 4.9 18.5 8.5C20.4 8.9 22 10.6 22 12.7C22 14.5 20.5 16 18.7 16 M8 19V20 M13 19V20 M18 19V20 M10.5 21.5V22.5 M15.5 21.5V22.5",
  wind: "M3 8H13C15 8 16.5 6.7 16.5 5C16.5 3.3 15.3 2 13.7 2C12.3 2 11.2 2.9 11 4 M2 13H17C19 13 20.5 14.3 20.5 16C20.5 17.7 19.3 19 17.7 19C16.3 19 15.2 18.1 15 17 M3 18H9",
  droplet: "M12 3C12 3 5 11 5 15C5 18.9 8.1 22 12 22C15.9 22 19 18.9 19 15C19 11 12 3 12 3Z",
  thermometer: "M14 14.5V4.5C14 3.1 13 2 11.5 2C10 2 9 3.1 9 4.5V14.5C7.8 15.4 7 16.8 7 18.5C7 20.9 9 23 11.5 23C14 23 16 20.9 16 18.5C16 16.8 15.2 15.4 14 14.5Z M11.5 18.5V7",
  umbrella: "M12 12V19C12 20.6 13.3 22 15 22C16.7 22 18 20.6 18 19 M2 12C2 6.5 6.5 2 12 2C17.5 2 22 6.5 22 12Z",
  sunrise: "M12 3V9 M8 6L12 2L16 6 M2 18H22 M5 14L7 15.5 M19 14L17 15.5 O12 17 4",
  sunset: "M12 9V3 M8 6L12 10L16 6 M2 18H22 O12 17 4",
  // marine & navigation
  compass: "O12 12 9.5 M15.5 8.5L13.5 13.5L8.5 15.5L10.5 10.5Z",
  navigation: "M12 2L21 21L12 17L3 21Z",
  "map-pin": "M12 22C12 22 20 15.5 20 9.5C20 5.4 16.4 2 12 2C7.6 2 4 5.4 4 9.5C4 15.5 12 22 12 22Z O12 9.5 3",
  map: "M2 6L9 3L15 6L22 3V18L15 21L9 18L2 21Z M9 3V18 M15 6V21",
  route: "O5 19 3 O19 5 3 M8 19H14C16.8 19 19 16.8 19 14V8",
  anchor: "M12 8V22 O12 5 3 M4 14C4 18.4 7.6 22 12 22C16.4 22 20 18.4 20 14 M2 14H6 M18 14H22",
  boat: "M3 18L12 21L21 18 M4 14H20L18 18H6Z M12 14V4L18 10",
  waves: "M2 8C4 5.5 6 5.5 8 8C10 10.5 12 10.5 14 8C16 5.5 18 5.5 20 8 M2 14C4 11.5 6 11.5 8 14C10 16.5 12 16.5 14 14C16 11.5 18 11.5 20 14 M2 20C4 17.5 6 17.5 8 20C10 22.5 12 22.5 14 20C16 17.5 18 17.5 20 20",
  depth: "M12 2V16 M7 11L12 16L17 11 M2 20H22",
  buoy: "O12 12 9.5 M12 2.5V21.5 M2.5 12H21.5 M5.5 5.5L18.5 18.5 M18.5 5.5L5.5 18.5",
  helm: "O12 12 4 O12 12 9.5 M12 2.5V7.5 M12 16.5V21.5 M2.5 12H7.5 M16.5 12H21.5",
  // movement
  car: "M5 17H19 M4 17V11L6.5 5H17.5L20 11V17 M4 11H20 M7 17V20H4V17 M17 17V20H20V17 O7.5 14 1 O16.5 14 1",
  bike: "O5.5 17.5 4.5 O18.5 17.5 4.5 M5.5 17.5L9 8H14 M9 8L14.5 17.5 M14.5 17.5L18.5 17.5 M12 8H16",
  walk: "O13 4 2 M11 21L12 15L9 12L10 8L14 9L16 12L19 13 M9 12L7 15 M12 15L15 21",
  run: "O15 4 2 M8 21L12 16L9.5 12L10.5 8L15 9.5L17 13L21 13 M9.5 12L6 13 M12 16L16 20",
  train: "M6 3H18V15H6Z M6 15L4 21 M18 15L20 21 M6 9H18 O9 12.5 1 O15 12.5 1",
  bus: "M4 4H20V16H4Z M4 16V20H7V16 M17 16V20H20V16 M4 10H20 O7.5 13.5 1 O16.5 13.5 1",
  plane: "M2 13L22 4L18 22L13 16L9 20V15Z",
  fuel: "M4 21V4H13V21 M3 21H14 M13 10H17V17C17 18.5 18 19 19 19C20 19 21 18.5 21 17V8L18 5 M7 8H10",
  gauge: "M4 18C2.7 16.3 2 14.2 2 12C2 6.5 6.5 2 12 2C17.5 2 22 6.5 22 12C22 14.2 21.3 16.3 20 18 M12 12L17 8 O12 12 1.5",
  // body & activity
  heart: "M12 21C12 21 3 15 3 8.8C3 5.6 5.4 3 8.5 3C10.3 3 11.5 4 12 5C12.5 4 13.7 3 15.5 3C18.6 3 21 5.6 21 8.8C21 15 12 21 12 21Z",
  "heart-pulse": "M2 12H7L9 8L12 16L14.5 12H22",
  footprints: "M6 3C7.7 3 9 4.5 9 7C9 9.5 8 12 6 12C4 12 3 9.5 3 7C3 4.5 4.3 3 6 3Z M18 9C19.7 9 21 10.5 21 13C21 15.5 20 18 18 18C16 18 15 15.5 15 13C15 10.5 16.3 9 18 9Z M3.5 15H8.5V19H3.5Z M15.5 21H20.5",
  flame: "M12 22C16 22 19 19 19 15C19 10 13 7 14 2C11 4 9 7 9 9C9 11 10 12 10 12C10 12 8 11 7 9C6 11 5 13 5 15C5 19 8 22 12 22Z",
  activity: "M2 12H6L9 4L15 20L18 12H22",
  "moon-sleep": "M4 8H12L4 16H12 M14 3H20L14 9H20",
  // media
  music: "M9 18V4L20 2V16 O6 18 3 O17 16 3",
  play: "M7 4L20 12L7 20Z",
  pause: "M8 4V20 M16 4V20",
  stop: "M6 6H18V18H6Z",
  "skip-forward": "M5 4L15 12L5 20Z M19 4V20",
  "skip-back": "M19 4L9 12L19 20Z M5 4V20",
  volume: "M3 9H7L12 4V20L7 15H3Z M16 9C17.2 10 17.8 11 17.8 12C17.8 13 17.2 14 16 15 M19 6C21 8 21.8 10 21.8 12C21.8 14 21 16 19 18",
  "volume-x": "M3 9H7L12 4V20L7 15H3Z M17 9L22 15 M22 9L17 15",
  mic: "M12 2C10.3 2 9 3.3 9 5V12C9 13.7 10.3 15 12 15C13.7 15 15 13.7 15 12V5C15 3.3 13.7 2 12 2Z M5 11C5 15 8 18 12 18C16 18 19 15 19 11 M12 18V22 M8 22H16",
  headphones: "M4 16V12C4 7.6 7.6 4 12 4C16.4 4 20 7.6 20 12V16 M4 14H7V21H4Z M17 14H20V21H17Z",
  // comms
  bell: "M12 3C8.7 3 6 5.7 6 9V14L4 17H20L18 14V9C18 5.7 15.3 3 12 3Z M10 20C10.5 21 11.2 21.5 12 21.5C12.8 21.5 13.5 21 14 20",
  "bell-off": "M9 4.5C9.9 3.6 11 3 12 3C15.3 3 18 5.7 18 9V14L20 17H8 M6 9V14L4 17 M10 20C10.5 21 11.2 21.5 12 21.5C12.8 21.5 13.5 21 14 20 M3 3L21 21",
  message: "M4 4H20V16H12L7 20V16H4Z",
  mail: "M2 5H22V19H2Z M2 6L12 13L22 6",
  phone: "M6 3H10L12 8L9.5 10C10.5 12.5 12 14 14 15L16 12.5L21 14.5V18.5C21 20 20 21 18.5 21C10 20 4 14 3 5.5C3 4 4 3 5.5 3Z",
  user: "O12 8 4.5 M4 21C4 16.5 7.5 14 12 14C16.5 14 20 16.5 20 21",
  users: "O9 8 4 M2 21C2 16.8 5 14 9 14C13 14 16 16.8 16 21 M16 4.5C18 5 19.5 6.6 19.5 8.5C19.5 10.4 18 12 16 12.5 M18 14.5C20.8 15.5 22 18 22 21",
  // ui
  settings: "O12 12 3.2 M12 2.5V5 M12 19V21.5 M4.5 7.2L6.7 8.5 M17.3 15.5L19.5 16.8 M4.5 16.8L6.7 15.5 M17.3 8.5L19.5 7.2",
  sliders: "M4 6H14 M18 6H20 M4 12H8 M12 12H20 M4 18H16 M20 18H20.5 O16 6 2 O10 12 2 O18 18 2",
  search: "O10.5 10.5 7.5 M16 16L21 21",
  filter: "M3 4H21L14 12V20L10 18V12Z",
  home: "M3 11L12 3L21 11 M5 9.5V20H19V9.5 M10 20V14H14V20",
  menu: "M3 6H21 M3 12H21 M3 18H21",
  "more-horizontal": "O5 12 1.5 O12 12 1.5 O19 12 1.5",
  "more-vertical": "O12 5 1.5 O12 12 1.5 O12 19 1.5",
  grid: "M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z",
  list: "M8 6H21 M8 12H21 M8 18H21 M3 6H4 M3 12H4 M3 18H4",
  layers: "M12 2L22 7.5L12 13L2 7.5Z M2 12.5L12 18L22 12.5 M2 17L12 22.5L22 17",
  columns: "M3 4H21V20H3Z M9 4V20 M15 4V20",
  maximize: "M3 9V3H9 M15 3H21V9 M21 15V21H15 M9 21H3V15",
  minimize: "M9 3V9H3 M21 9H15V3 M15 21V15H21 M3 15H9V21",
  lock: "M6 11H18V21H6Z M8 11V7C8 4.8 9.8 3 12 3C14.2 3 16 4.8 16 7V11 M12 15V17",
  unlock: "M6 11H18V21H6Z M8 11V7C8 4.8 9.8 3 12 3C14.2 3 16 4.8 16 7 M12 15V17",
  key: "O7 15 4.5 M10.2 11.8L20 2 M17 5L20 8 M14 8L17 11",
  eye: "M2 12C4.5 7.5 8 5.5 12 5.5C16 5.5 19.5 7.5 22 12C19.5 16.5 16 18.5 12 18.5C8 18.5 4.5 16.5 2 12Z O12 12 3.2",
  "eye-off": "M4 6C2.8 7.5 2 9.5 2 12C4.5 16.5 8 18.5 12 18.5C13.6 18.5 15.1 18.2 16.5 17.5 M9 5.9C9.9 5.6 11 5.5 12 5.5C16 5.5 19.5 7.5 22 12C21.2 13.6 20.2 14.9 19 16 M3 3L21 21 M9.5 9.5C9 10.2 8.8 11 8.8 12C8.8 13.8 10.2 15.2 12 15.2C13 15.2 13.8 14.9 14.5 14.3",
  trash: "M4 6H20 M9 6V4H15V6 M6 6L7 21H17L18 6 M10 10V17 M14 10V17",
  download: "M12 3V15 M6 10L12 16L18 10 M4 20H20",
  upload: "M12 16V4 M6 9L12 3L18 9 M4 20H20",
  refresh: "M20 12C20 16.4 16.4 20 12 20C8.6 20 5.7 17.9 4.6 15 M4 12C4 7.6 7.6 4 12 4C15.4 4 18.3 6.1 19.4 9 M19.4 4V9H14.4 M4.6 20V15H9.6",
  link: "M10 14C11.5 15.5 13.5 15.5 15 14L19 10C20.5 8.5 20.5 6 19 4.5C17.5 3 15 3 13.5 4.5L12 6 M14 10C12.5 8.5 10.5 8.5 9 10L5 14C3.5 15.5 3.5 18 5 19.5C6.5 21 9 21 10.5 19.5L12 18",
  camera: "M3 7H7L9 4H15L17 7H21V20H3Z O12 13 4.5",
  image: "M3 4H21V20H3Z O8 9 2 M3 17L9 12L14 16L18 13L21 15.5",
  file: "M6 2H14L19 7V22H6Z M14 2V7H19",
  folder: "M3 5H9L11 8H21V20H3Z",
  tag: "M2 2H11L22 13L13 22L2 11Z O6.5 6.5 1.5",
  "shopping-bag": "M4 7H20L19 21H5Z M8 7V5C8 3 9.8 2 12 2C14.2 2 16 3 16 5V7",
  coffee: "M3 8H17V15C17 18 15 20 12 20H8C5 20 3 18 3 15Z M17 10H19C20.7 10 22 11.3 22 13C22 14.7 20.7 16 19 16H17 M7 2V5 M11 2V5",
  glasses: "O6.5 15 4.5 O17.5 15 4.5 M11 15C11 13.5 13 13.5 13 15 M2 15C2 10 3.5 7 6 6 M22 15C22 10 20.5 7 18 6",
  // more direction
  "arrow-down-left": "M17 7L7 17 M16 17H7V8",
  "arrow-down-right": "M7 7L17 17 M8 17H17V8",
  "arrows-vertical": "M12 3V21 M7 8L12 3L17 8 M7 16L12 21L17 16",
  "arrows-horizontal": "M3 12H21 M8 7L3 12L8 17 M16 7L21 12L16 17",
  "rotate-cw": "M20 12C20 16.4 16.4 20 12 20C7.6 20 4 16.4 4 12C4 7.6 7.6 4 12 4C14.5 4 16.7 5.1 18.2 6.9 M19 3V7.5H14.5",
  "rotate-ccw": "M4 12C4 16.4 7.6 20 12 20C16.4 20 20 16.4 20 12C20 7.6 16.4 4 12 4C9.5 4 7.3 5.1 5.8 6.9 M5 3V7.5H9.5",
  undo: "M9 14L4 9L9 4 M4 9H14C17.3 9 20 11.7 20 15C20 18.3 17.3 21 14 21H11",
  redo: "M15 14L20 9L15 4 M20 9H10C6.7 9 4 11.7 4 15C4 18.3 6.7 21 10 21H13",
  repeat: "M17 2L21 6L17 10 M3 11V9C3 7.3 4.3 6 6 6H21 M7 22L3 18L7 14 M21 13V15C21 16.7 19.7 18 18 18H3",
  shuffle: "M16 3H21V8 M4 20L21 3 M21 16V21H16 M15 15L21 21 M4 4L9 9",
  "trending-up": "M3 17L9 11L13 15L21 7 M15 7H21V13",
  "trending-down": "M3 7L9 13L13 9L21 17 M15 17H21V11",
  merge: "M6 3C6 8 12 7 12 12V21 M18 3C18 8 12 7 12 12",
  fork: "M12 21V12C12 7 6 8 6 3 M12 12C12 7 18 8 18 3 M3 6L6 3L9 6 M15 6L18 3L21 6",
  roundabout: "O12 14 5 M12 9V3 M9 6L12 3L15 6 M12 19V22",
  "keep-left": "M13 21V14L6 6 M6 12V6H12 M18 21V11",
  "keep-right": "M11 21V14L18 6 M18 12V6H12 M6 21V11",
  exit: "M10 4H5V20H10 M10 12H21 M17 8L21 12L17 16",
  enter: "M14 4H19V20H14 M3 12H14 M10 8L14 12L10 16",
  "external-link": "M10 5H5V19H19V14 M14 4H20V10 M20 4L11 13",
  // more status
  ban: "O12 12 9 M5.6 5.6L18.4 18.4",
  "alert-octagon": "M8.3 3H15.7L21 8.3V15.7L15.7 21H8.3L3 15.7V8.3Z M12 8V13 M12 16V16.5",
  loader: "M12 3V7 M12 17V21 M3 12H7 M17 12H21 M5.6 5.6L8.5 8.5 M15.5 15.5L18.4 18.4 M5.6 18.4L8.5 15.5 M15.5 8.5L18.4 5.6",
  "thumbs-up": "M7 11V20H4V11Z M7 11L11 3C12.5 3 13.5 4 13.5 5.5V9H19C20.2 9 21 10 20.8 11.2L19.5 18.3C19.3 19.3 18.5 20 17.5 20H7",
  smile: "O12 12 9 M8.5 14C9.5 15.8 10.6 16.5 12 16.5C13.4 16.5 14.5 15.8 15.5 14 M9 9.5V9.6 M15 9.5V9.6",
  sparkles: "M10 3L11.8 8.2L17 10L11.8 11.8L10 17L8.2 11.8L3 10L8.2 8.2Z M18 14L18.9 16.1L21 17L18.9 17.9L18 20L17.1 17.9L15 17L17.1 16.1Z",
  "bell-ring": "M12 4C9.2 4 7 6.2 7 9V14L5.5 17H18.5L17 14V9C17 6.2 14.8 4 12 4Z M10.5 20C11 20.8 11.4 21 12 21C12.6 21 13 20.8 13.5 20 M3.5 5.5C2.5 7 2 8.5 2 10 M20.5 5.5C21.5 7 22 8.5 22 10",
  "mic-off": "M12 2C10.3 2 9 3.3 9 5V12C9 13.7 10.3 15 12 15C13.7 15 15 13.7 15 12V5C15 3.3 13.7 2 12 2Z M5 11C5 15 8 18 12 18C16 18 19 15 19 11 M12 18V22 M8 22H16 M3 3L21 21",
  "volume-low": "M3 9H7L12 4V20L7 15H3Z M16 9C17.2 10 17.8 11 17.8 12C17.8 13 17.2 14 16 15",
  brightness: "O12 12 4 M12 3.5V3.6 M12 20.5V20.4 M3.5 12H3.6 M20.5 12H20.4 M6 6V6.1 M18 6V6.1 M6 18V17.9 M18 18V17.9",
  contrast: "O12 12 9 M12 3V21 M12 7.5H19.8 M12 12H21 M12 16.5H19.8",
  // more weather
  "cloud-off": "M6.5 19C4 19 2 17 2 14.5C2 12.2 3.7 10.3 6 10.1C6.3 8.6 7 7.3 8 6.3 M11 4.3C11.6 4.1 12.3 4 13 4C16.9 4 20 7.1 20 11C21.7 11.6 23 13.2 23 15C23 16 22.6 17 22 17.7 M19 19H6.5 M3 3L21 21",
  "cloud-sun": "M8 20C5.8 20 4 18.2 4 16C4 14 5.4 12.4 7.3 12.1C8 9.7 10.2 8 12.8 8C15.9 8 18.5 10.5 18.5 13.6C20 14 21 15.3 21 16.8C21 18.6 19.6 20 17.8 20Z M17 3V4.5 M21.5 7.5H20 M20.2 4.3L19.2 5.3 M14.6 6.2C15.3 5.5 16.2 5 17.2 5C19 5 20.5 6.5 20.5 8.3C20.5 8.9 20.3 9.5 20 10",
  "cloud-lightning": "M6.5 16C4 16 2 14 2 11.5C2 9.3 3.6 7.4 5.8 7.1C6.5 4.2 9 2 12 2C15.6 2 18.5 4.9 18.5 8.5C20.4 8.9 22 10.6 22 12.7C22 14.5 20.5 16 18.7 16 M13 12L9.5 17.5H13.5L11 22.5",
  fog: "M3 8H17 M7 12H21 M3 16H15 M9 20H21",
  snowflake: "M12 3V21 M4.2 7.5L19.8 16.5 M19.8 7.5L4.2 16.5 M9.5 4.5L12 7L14.5 4.5 M9.5 19.5L12 17L14.5 19.5",
  // more time
  stopwatch: "O12 14 7 M12 14V10 M10 3H14 M12 3V7 M18.5 7.5L20 6",
  "calendar-check": "M4 6H20V21H4Z M4 11H20 M8 3V7 M16 3V7 M9 16L11.5 18.5L16 13.5",
  // more places and travel
  crosshair: "O12 12 7 M12 2V7 M12 17V22 M2 12H7 M17 12H22",
  locate: "O12 12 3 O12 12 8 M12 2V4 M12 20V22 M2 12H4 M20 12H22",
  radar: "O12 12 9 O12 12 4.5 M12 12L18.4 5.6 M12 12V12.1",
  signpost: "M12 3V21 M12 6H19L21 8.5L19 11H12 M12 13H6L4 15.5L6 18H12",
  mountain: "M2 20L9 7L13 14L16 10L22 20Z",
  altitude: "M2 20L8.5 9L12.5 15L15 11.5L20 20Z M19 3V10 M16.5 5.5L19 3L21.5 5.5",
  tree: "M12 22V16 M12 3L6 11H9L5 16H19L15 11H18Z",
  tent: "M3 20L12 4L21 20Z M9.5 20L12 14L14.5 20",
  building: "M5 21V4H15V21 M15 9H19V21 M3 21H21 M8.5 8H11.5 M8.5 12H11.5 M8.5 16H11.5",
  lighthouse: "M9 21L10.5 9H13.5L15 21 M7 21H17 M10 9V6H14V9 M12 6V3.5 M4 5.5L8 7 M20 5.5L16 7 M10 14H14",
  parking: "M5 4H19V20H5Z M10 17V8H13C14.7 8 16 9.3 16 11C16 12.7 14.7 14 13 14H10",
  "traffic-light": "M8 3H16V21H8Z O12 7.5 1.6 O12 12 1.6 O12 16.5 1.6",
  stairs: "M3 20H8V15H13V10H18V5H21",
  ticket: "M3 7H21V10.5C20 10.5 19.5 11.2 19.5 12C19.5 12.8 20 13.5 21 13.5V17H3V13.5C4 13.5 4.5 12.8 4.5 12C4.5 11.2 4 10.5 3 10.5Z M14 7V17",
  truck: "M2 6H14V17H2Z M14 10H18.5L22 13.5V17H14 O6.5 18 2 O17.5 18 2",
  tram: "M6 5H18V17H6Z M6 11H18 M9 21L10.5 17 M15 21L13.5 17 M9 2H15 M12 2V5 M9 14V14.1 M15 14V14.1",
  metro: "O12 12 9 M8 16V8L12 13L16 8V16",
  helicopter: "M4 5H20 M12 5V8 M19 11C19 9.5 18 8 15.5 8H11C8 8 6 10.5 6 13C6 15 7.5 16.5 9.5 16.5H15C17.5 16.5 19 14 19 11Z M6 12H2 M2 10V14 M9.5 16.5V19.5 M15 16.5V19.5 M7 19.5H18",
  rocket: "M12 2C15.5 5 17 9 17 13L15 17H9L7 13C7 9 8.5 5 12 2Z O12 9.5 1.8 M9 17L7.5 21 M15 17L16.5 21 M12 17V22",
  parachute: "M3 11C3 6 7 3 12 3C17 3 21 6 21 11C19.5 10 18 10 16.5 11C15 10 13.5 10 12 11C10.5 10 9 10 7.5 11C6 10 4.5 10 3 11Z M3 11L12 21L21 11 M7.5 11L12 21L16.5 11",
  drone: "O6 6 2.5 O18 6 2.5 O6 18 2.5 O18 18 2.5 M8 8L16 16 M16 8L8 16 M10 10H14V14H10Z",
  antenna: "M12 9V21 M8 21L12 9L16 21 M9.3 17H14.7 O12 6.5 1.5 M7.5 3C6 4.8 6 8.2 7.5 10 M16.5 3C18 4.8 18 8.2 16.5 10",
  fish: "M3 12C6 7 12 6 16 9L21 6V18L16 15C12 18 6 17 3 12Z M7.5 11V11.1",
  lifebuoy: "O12 12 9 O12 12 4 M5.6 5.6L9.2 9.2 M14.8 14.8L18.4 18.4 M18.4 5.6L14.8 9.2 M9.2 14.8L5.6 18.4",
  // more health
  pill: "M5.5 12.5L12.5 5.5C14.4 3.6 17.6 3.6 19.5 5.5C21.4 7.4 21.4 10.6 19.5 12.5L12.5 19.5C10.6 21.4 7.4 21.4 5.5 19.5C3.6 17.6 3.6 14.4 5.5 12.5Z M9 9L16 16",
  dumbbell: "M6.5 7V17 M3.5 9.5V14.5 M17.5 7V17 M20.5 9.5V14.5 M6.5 12H17.5",
  bed: "M3 6V19 M3 15H21V19 M21 15V12C21 10.3 19.7 9 18 9H10V15 O6.5 11.5 1.8",
  scale: "M4 4H20V20H4Z M8 9.5C9 8 10.4 7.5 12 7.5C13.6 7.5 15 8 16 9.5 M12 10.5L13.6 8",
  cup: "M6 3H18L16.5 21H7.5Z M6.6 10H17.4",
  apple: "M12 7C10 5 5 6 5 12C5 17 8 21 10 21C11 21 11.3 20.5 12 20.5C12.7 20.5 13 21 14 21C16 21 19 17 19 12C19 6 14 5 12 7Z M12 7C12 5 13 3.5 15 3",
  "fork-knife": "M7 3V21 M4.5 3V7.5C4.5 9 5.5 10 7 10C8.5 10 9.5 9 9.5 7.5V3 M17 21V3C15 5 14.5 9 14.5 13H17",
  // more media
  "fast-forward": "M3 6L11 12L3 18Z M13 6L21 12L13 18Z",
  rewind: "M21 6L13 12L21 18Z M11 6L3 12L11 18Z",
  record: "O12 12 8 O12 12 3",
  playlist: "M4 6H16 M4 11H16 M4 16H10 M17 18.5V10L21 11.5 O15 18.5 2",
  radio: "M3 9H21V20H3Z M6 9L17 4 O8.5 14.5 2.5 M14 13H18 M14 16.5H18",
  speaker: "M6 3H18V21H6Z O12 14.5 3 M12 7V7.1",
  video: "M3 6H15V18H3Z M15 10.5L21 7V17L15 13.5",
  cast: "M3 8V5H21V19H14 M3 12C6.9 12 10 15.1 10 19 M3 15.5C4.9 15.5 6.5 17.1 6.5 19 M3 19V19.1",
  captions: "M3 5H21V19H3Z M10 10.5C8.5 9.2 6.5 10 6.5 12C6.5 14 8.5 14.8 10 13.5 M17 10.5C15.5 9.2 13.5 10 13.5 12C13.5 14 15.5 14.8 17 13.5",
  translate: "M3 5H13 M8 3V5 M5 5C5 9 8 12 12 13 M11 5C11 9 8 12 4 13 M13 21L17 11L21 21 M14.5 17.5H19.5",
  // more communication
  send: "M21 3L3 10.5L10 13.5L13 21Z M10 13.5L21 3",
  reply: "M9 6L3 12L9 18 M3 12H14C17.9 12 21 15.1 21 19",
  share: "O18 5 2.5 O6 12 2.5 O18 19 2.5 M8.2 10.8L15.8 6.2 M8.2 13.2L15.8 17.8",
  "at-sign": "O12 12 4 M16 8V13.5C16 15 17 16 18.5 16C20 16 21 14.5 21 12C21 7 17 3 12 3C7 3 3 7 3 12C3 17 7 21 12 21C14 21 15.8 20.4 17.3 19.3",
  inbox: "M3 13L6 5H18L21 13V19H3Z M3 13H8.5L10 16H14L15.5 13H21",
  "chat-dots": "M4 5H20V16H10L5 20V16H4Z M8.5 10.5V10.6 M12 10.5V10.6 M15.5 10.5V10.6",
  voicemail: "O6.5 12 3.5 O17.5 12 3.5 M6.5 15.5H17.5",
  globe: "O12 12 9 M3 12H21 M12 3C9 6 9 18 12 21 M12 3C15 6 15 18 12 21",
  // devices
  smartphone: "M7 2H17V22H7Z M11 18.5H13",
  watch: "M8 7H16V17H8Z M9 7L10 3H14L15 7 M9 17L10 21H14L15 17 M12 10V12.5L13.5 13.5",
  ring: "O12 14 6.5 M9.5 5L12 3L14.5 5L12 7.5Z",
  laptop: "M5 5H19V16H5Z M2 19H22",
  monitor: "M3 4H21V16H3Z M8 20H16 M12 16V20",
  cpu: "M7 7H17V17H7Z M10 10H14V14H10Z M10 3V7 M14 3V7 M10 17V21 M14 17V21 M3 10H7 M3 14H7 M17 10H21 M17 14H21",
  database: "M4 6C4 4.3 7.6 3 12 3C16.4 3 20 4.3 20 6C20 7.7 16.4 9 12 9C7.6 9 4 7.7 4 6Z M4 6V18C4 19.7 7.6 21 12 21C16.4 21 20 19.7 20 18V6 M4 12C4 13.7 7.6 15 12 15C16.4 15 20 13.7 20 12",
  terminal: "M3 4H21V20H3Z M7 9L10.5 12L7 15 M12.5 15H17",
  code: "M8 7L3 12L8 17 M16 7L21 12L16 17 M13.5 5L10.5 19",
  bug: "M8 10C8 7.8 9.8 6 12 6C14.2 6 16 7.8 16 10V15C16 17.2 14.2 19 12 19C9.8 19 8 17.2 8 15Z M12 10V19 M4 13H8 M16 13H20 M5 7L8.5 9.5 M19 7L15.5 9.5 M5 19L8.3 16.5 M19 19L15.7 16.5 M9.5 3.5L10.5 6.2 M14.5 3.5L13.5 6.2",
  bot: "M5 9H19V19H5Z M12 9V5 O12 4 1 M9 13.5V13.6 M15 13.5V13.6 M9.5 16.5H14.5 M2.5 12.5V15.5 M21.5 12.5V15.5",
  qr: "M4 4H10V10H4Z M14 4H20V10H14Z M4 14H10V20H4Z M14 14H16.5V16.5H14Z M19.5 14V14.1 M14 20V19.9 M17.5 19H20V20",
  scan: "M4 8V4H8 M16 4H20V8 M20 16V20H16 M8 20H4V16 M4 12H20",
  contactless: "M6 8C8 10.5 8 13.5 6 16 M10 5.5C13 9.5 13 14.5 10 18.5 M14 3C18.5 8.5 18.5 15.5 14 21",
  // objects
  lightbulb: "M9 18H15 M10 21H14 M8.5 15C6.8 13.8 6 12 6 10C6 6.7 8.7 4 12 4C15.3 4 18 6.7 18 10C18 12 17.2 13.8 15.5 15V18H8.5Z",
  wallet: "M3 6H18V9H21V20H3Z M3 9H18 M16.5 14.5H17.5",
  "credit-card": "M3 6H21V18H3Z M3 10H21 M6.5 14.5H10",
  "currency-euro": "M18 6.5C16.8 5 15 4 13 4C9.1 4 6.5 7.6 6.5 12C6.5 16.4 9.1 20 13 20C15 20 16.8 19 18 17.5 M4 10H14 M4 14H14",
  "currency-dollar": "M12 2V22 M17 6.5C16 5 14.3 4.5 12 4.5C9 4.5 7 6 7 8.2C7 13 17 10.5 17 15.5C17 18 15 19.5 12 19.5C9.5 19.5 7.7 18.8 6.5 17.3",
  gift: "M4 10H20V21H4Z M3 7H21V10H3Z M12 7V21 M12 7C10 3 6 4 7.5 7 M12 7C14 3 18 4 16.5 7",
  cart: "M3 4H5.5L8 15H18.5L20.5 7H6.5 O9 19 1.5 O17.5 19 1.5",
  package: "M12 3L21 7.5V16.5L12 21L3 16.5V7.5Z M3 7.5L12 12L21 7.5 M12 12V21",
  briefcase: "M3 8H21V20H3Z M9 8V5H15V8 M3 13H21",
  "book-open": "M12 6C10 4.5 7 4 3 4.5V19C7 18.5 10 19 12 20.5C14 19 17 18.5 21 19V4.5C17 4 14 4.5 12 6Z M12 6V20.5",
  clipboard: "M6 5H18V21H6Z M9 3H15V7H9Z M9 12H15 M9 16H13",
  pencil: "M4 20L5 15.5L16 4.5L19.5 8L8.5 19Z M14 6.5L17.5 10",
  paperclip: "M19 11.5L11.5 19C9.6 20.9 6.6 20.9 4.8 19C3 17.2 3 14.2 4.8 12.3L12.8 4.3C14 3.1 16 3.1 17.2 4.3C18.4 5.5 18.4 7.5 17.2 8.7L9.5 16.4C8.9 17 7.9 17 7.3 16.4C6.7 15.8 6.7 14.8 7.3 14.2L14 7.5",
  calculator: "M5 3H19V21H5Z M8 6.5H16V10H8Z M8.5 14V14.1 M12 14V14.1 M15.5 14V14.1 M8.5 17.5V17.6 M12 17.5V17.6 M15.5 17.5V17.6",
  ruler: "M3 15L15 3L21 9L9 21Z M7.5 13.5L9 15 M10.5 10.5L12.5 12.5 M13.5 7.5L15 9",
  printer: "M7 8V3H17V8 M5 8H19C20.1 8 21 8.9 21 10V17H17 M7 17H3V10C3 8.9 3.9 8 5 8 M7 14H17V21H7Z",
  archive: "M3 4H21V8H3Z M5 8V20H19V8 M10 12H14",
  "id-card": "M3 5H21V19H3Z O8.5 11 2 M5.5 16C6 14.5 7 14 8.5 14C10 14 11 14.5 11.5 16 M14 10H18 M14 14H17",
  trophy: "M8 4H16V10C16 12.2 14.2 14 12 14C9.8 14 8 12.2 8 10Z M8 6H4.5C4.5 9 6 10.5 8 10.5 M16 6H19.5C19.5 9 18 10.5 16 10.5 M12 14V18 M8.5 21H15.5 M9.5 18H14.5",
  crown: "M3 8L7.5 12L12 5L16.5 12L21 8L19 19H5Z",
  dice: "M4 4H20V20H4Z M8.5 8.5V8.6 M15.5 8.5V8.6 M12 12V12.1 M8.5 15.5V15.6 M15.5 15.5V15.6",
  gamepad: "M7 8H17C19.8 8 21 10.5 21.5 14C22 17.5 20 19 18.5 17.5L16 15H8L5.5 17.5C4 19 2 17.5 2.5 14C3 10.5 4.2 8 7 8Z M7 10.5V13 M5.75 11.75H8.25 M16 11V11.1 M18 13V13.1",
  paw: "O12 15.5 3.2 O6.5 11 1.6 O10 7 1.6 O14 7 1.6 O17.5 11 1.6",
  leaf: "M5 19C5 10 10 4 20 4C20 14 14 19 5 19Z M5 19L13 11",
  // interface
  copy: "M8 8H20V20H8Z M16 8V4H4V16H8",
  save: "M4 4H16L20 8V20H4Z M8 4V9H15V4 M8 20V14H16V20",
  pin: "M9 3H15L14 10L17.5 14H6.5L10 10Z M12 14V21",
  "zoom-in": "O10.5 10.5 6.5 M15.5 15.5L21 21 M10.5 7.5V13.5 M7.5 10.5H13.5",
  "zoom-out": "O10.5 10.5 6.5 M15.5 15.5L21 21 M7.5 10.5H13.5",
  sort: "M7 4V20 M3.5 16.5L7 20L10.5 16.5 M17 20V4 M13.5 7.5L17 4L20.5 7.5",
  sidebar: "M3 4H21V20H3Z M9 4V20",
  table: "M3 5H21V19H3Z M3 10H21 M3 14.5H21 M9 5V19 M15 5V19",
  "chart-bar": "M4 20H20 M7 20V12 M12 20V5 M17 20V9",
  "chart-line": "M4 4V20H20 M7 15L11 10L14 13L19 6",
  "chart-pie": "O12 12 9 M12 12V3 M12 12L19 17.5",
  hash: "M9 3L7 21 M17 3L15 21 M4 9H20 M3.5 15H19.5",
  percent: "M19 5L5 19 O7 7 2.5 O17 17 2.5",
  "text-size": "M3 7V5H15V7 M9 5V19 M7 19H11 M15 13V12H21V13 M18 12V19 M16.5 19H19.5"
}, Pt = /* @__PURE__ */ new Map();
function Gt(e) {
  const t = Pt.get(e);
  if (t) return t;
  const i = Et[e];
  if (!i) return null;
  const n = Ze(i);
  return Pt.set(e, n), n;
}
function Nt(e) {
  return Gt(e);
}
function ln(e, t) {
  Et[e] = t, Pt.delete(e);
}
function dn(e) {
  return e in Et;
}
function fn() {
  return Object.keys(Et).sort();
}
function I(e, t, i, n, o = 24, s = 15, a = {}) {
  const r = Gt(t);
  if (!r) return;
  const h = o / 24, l = a.width ?? Math.max(1, Math.min(2.6, o / 11));
  e.path(r, i - o / 2, n - o / 2, h, {
    stroke: s,
    width: l,
    cap: "round",
    join: "round",
    fill: void 0,
    ...a
  });
}
function je(e, t, i, n, o = 24, s = 15) {
  const a = Gt(t);
  if (!a) return;
  const r = o / 24;
  e.path(a, i - o / 2, n - o / 2, r, { fill: s });
}
function b(e, t = 0) {
  return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function F(e) {
  const t = b(e);
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
function Y(e, t) {
  const i = b(e, t);
  return i > 0 ? i : t;
}
function N(e, t, i, n) {
  const o = Math.round(b(e, t));
  return o < i ? i : o > n ? n : o;
}
function At(e) {
  return (e % 360 + 360) % 360;
}
function ie(e, t) {
  if (!(t > 0)) return !1;
  const i = e / t;
  return Math.abs(i - Math.round(i)) < 1e-6;
}
function J(e) {
  let t = 1 / 0, i = -1 / 0;
  for (const n of e)
    Number.isFinite(n) && (n < t && (t = n), n > i && (i = n));
  return t <= i ? [t, i] : null;
}
function De(e, t) {
  const i = J(e.flatMap((s) => s.values)), n = t.min ?? i?.[0] ?? 0, o = t.max ?? i?.[1] ?? 1;
  return o === n ? [n - 1, o + 1] : [n, o];
}
function jt(e, t, i, n) {
  return e.length === 0 ? [] : e.length === 1 ? [{ x: t.x + t.width / 2, y: it(e[0], i, n, C(t), t.y) }] : e.map((o, s) => ({
    x: t.x + s / (e.length - 1) * t.width,
    y: it(o, i, n, C(t), t.y)
  }));
}
function Ht(e, t, i, n, o = {}) {
  const s = o.gutter ?? 0, a = o.labels?.length ? 12 : 0, r = {
    x: t.x + s,
    y: t.y,
    width: t.width - s,
    height: t.height - a
  }, h = o.gridLines ?? 0;
  for (let l = 0; l < h; l++) {
    const d = h === 1 ? 0.5 : l / (h - 1), u = Math.round(C(r) - d * r.height);
    e.hline(r.x, p(r), u, o.gridGray ?? c.hairline), s > 0 && o.format && e.text(o.format(i + (n - i) * d), t.x + s - 5, u, g.micro, o.labelGray ?? c.tertiary, "right", "middle");
  }
  return o.baseline !== !1 && e.hline(r.x, p(r), C(r), c.border), o.labels?.length && o.labels.forEach((l, d) => {
    const u = o.labels.length === 1 ? 0.5 : d / (o.labels.length - 1);
    e.text(
      l,
      r.x + u * r.width,
      C(r) + 4,
      g.micro,
      o.labelGray ?? c.tertiary,
      d === 0 ? "left" : d === o.labels.length - 1 ? "right" : "center",
      "top"
    );
  }), r;
}
function un(e, t, i, n = {}) {
  const [o, s] = De(i, n), a = Ht(e, t, o, s, n);
  for (const r of i) {
    const h = jt(r.values, a, o, s).filter((d) => Number.isFinite(d.y));
    if (h.length < 2) continue;
    r.fill !== void 0 && e.scoped((d) => {
      d.clipRect(a);
      const u = [{ x: h[0].x, y: C(a) }, ...h, { x: h[h.length - 1].x, y: C(a) }];
      Z(e) ? d.scoped((f) => {
        f.ctx.beginPath(), u.forEach((m, M) => M === 0 ? f.ctx.moveTo(m.x, m.y) : f.ctx.lineTo(m.x, m.y)), f.ctx.closePath(), f.ctx.clip(), f.hatch(a, 6, c.hairline, Math.PI / 4, 1);
      }) : d.polygon(u, { fill: r.fill });
    });
    const l = { stroke: r.gray ?? c.max, width: r.width ?? 1.5, dash: r.dash };
    if (r.smooth ? e.spline(h, l) : e.polyline(h, l), r.markers) for (const d of h) e.circle(d.x, d.y, 1.6, { fill: r.gray ?? c.max });
  }
}
function mn(e, t, i, n = {}) {
  if (i = i.filter(Number.isFinite), i.length < 2) return;
  const o = J(i), s = n.min ?? o[0], a = n.max ?? o[1], r = jt(i, t, s, a === s ? s + 1 : a);
  n.fill !== void 0 && !Z(e) && e.polygon([{ x: r[0].x, y: C(t) }, ...r, { x: r[r.length - 1].x, y: C(t) }], { fill: n.fill });
  const h = { stroke: n.gray ?? c.strong, width: n.width ?? 1.5 };
  if (n.smooth ? e.spline(r, h) : e.polyline(r, h), n.dot !== !1) {
    const l = r[r.length - 1];
    e.circle(l.x, l.y, 2.2, { fill: c.off }), e.circle(l.x, l.y, 2.2, { stroke: n.gray ?? c.max, width: 1.2 });
  }
}
function Mn(e, t, i, n = {}) {
  if (i.length === 0) return;
  const o = J(i) ?? [0, 0], s = n.min ?? Math.min(0, o[0]), a = n.max ?? Math.max(o[1], 0), r = a === s ? s + 1 : a, h = Ht(e, t, s, r, { ...n, baseline: n.baseline ?? !1 }), l = n.gap ?? 2, d = (h.width - l * (i.length - 1)) / i.length, u = it(0, s, r, C(h), h.y);
  i.forEach((f, m) => {
    if (!Number.isFinite(f)) return;
    const M = it(f, s, r, C(h), h.y), w = h.x + m * (d + l), x = Math.abs(M - u), y = { x: w, y: Math.min(M, u), width: d, height: Math.max(1, x) }, L = n.radius ?? Math.min(2, d / 3), H = m === n.highlight;
    Z(e) && !H ? e.roundRect(y, L, { stroke: n.gray ?? c.border, width: 1 }) : e.roundRect(y, L, { fill: H ? n.highlightGray ?? c.max : n.gray ?? c.secondary });
  }), s < 0 && e.hline(h.x, p(h), u, c.border);
}
function xn(e, t, i, n = {}) {
  if (i.length === 0) return;
  const o = n.max ?? Math.max(J(i.map((h) => h.value))?.[1] ?? 1, 1), s = n.labelWidth ?? 60, a = n.gap ?? 4, r = (t.height - a * (i.length - 1)) / i.length;
  i.forEach((h, l) => {
    const d = t.y + l * (r + a);
    e.text(h.label, t.x, d + r / 2, g.caption, c.secondary, "left", "middle");
    const u = { x: t.x + s, y: d + r / 2 - 3, width: t.width - s - 34, height: 6 };
    Z(e) ? e.roundRect(u, 3, { stroke: c.hairline, width: 1 }) : e.roundRect(u, 3, { fill: c.sunken }), e.roundRect({ ...u, width: Math.max(2, u.width * A(h.value, 0, o) / o) }, 3, { fill: h.gray ?? c.strong }), e.text(n.format ? n.format(h.value) : String(h.value), p(t), d + r / 2, g.numeral, c.primary, "right", "middle");
  });
}
function yn(e, t, i, n = {}) {
  i = i.filter((u) => Number.isFinite(u.x) && Number.isFinite(u.y));
  const o = J(i.map((u) => u.y)) ?? [0, 1], s = J(i.map((u) => u.x)) ?? [0, 1], a = n.min ?? o[0], r = n.max ?? o[1], h = Ht(e, t, a, r, n), l = n.xMin ?? s[0], d = n.xMax ?? s[1];
  for (const u of i)
    e.circle(
      it(u.x, l, d, h.x, p(h)),
      it(u.y, a, r, C(h), h.y),
      n.radius ?? 2,
      { fill: n.gray ?? c.strong }
    );
}
function qe(e, t, i, n, o, s = {}) {
  const a = s.width ?? 6, r = s.startAngle ?? -Math.PI / 2, h = Number.isFinite(o) ? A(o, 0, 1) : 0;
  e.arc(t, i, n, 0, Math.PI * 2, { stroke: s.trackGray ?? (Z(e) ? c.hairline : c.sunken), width: Z(e) ? 1 : a, cap: "butt" }), h > 1e-3 && e.arc(t, i, n, r, r + Math.PI * 2 * h, { stroke: s.gray ?? c.max, width: a, cap: "round" });
  const l = n - a / 2 - 4;
  if (s.value) {
    const d = ce(e.measure, s.value, g.numeralLg, l * 1.9, l * 1.3);
    e.text(s.value, t, i - (s.label ? 5 : 0), d, c.max, "center", "middle");
  }
  s.label && e.text(E(e.measure, s.label, g.micro, l * 1.9), t, i + 11, { ...g.micro, size: 8 }, c.tertiary, "center", "middle");
}
function wn(e, t, i, n, o, s = {}) {
  const a = s.min ?? 0, r = s.max ?? 100, h = Math.PI * 0.75, l = Math.PI * 1.5, d = r - a, u = (M) => h + (d > 0 && Number.isFinite(M) ? (A(M, a, r) - a) / d : 0) * l;
  for (const M of s.zones ?? [])
    e.arc(t, i, n, u(M.from), u(M.to), { stroke: M.gray, width: 5, cap: "butt" });
  e.arc(t, i, n, h, h + l, { stroke: c.border, width: 1.5, cap: "round" });
  const f = Math.min(180, Math.max(0, Math.floor(s.ticks ?? 5)));
  for (let M = 0; M < f; M++) {
    const w = h + (f === 1 ? 0.5 : M / (f - 1)) * l, x = n - 6;
    e.line(
      t + Math.cos(w) * x,
      i + Math.sin(w) * x,
      t + Math.cos(w) * (n - 1),
      i + Math.sin(w) * (n - 1),
      { stroke: c.disabled, width: 1.5, cap: "butt" }
    );
  }
  const m = u(o);
  e.line(t, i, t + Math.cos(m) * (n - 9), i + Math.sin(m) * (n - 9), { stroke: s.gray ?? c.max, width: 2.5 }), e.circle(t, i, 3, { fill: c.max }), s.format && e.text(s.format(o), t, i + n * 0.52, g.numeralLg, c.max, "center", "top"), s.label && e.text(s.label, t, i + n * 0.52 + 22, { ...g.micro, size: 8 }, c.tertiary, "center", "top");
}
function gn(e, t, i, n = {}) {
  if (i.length === 0) return;
  const o = J(i) ?? [0, 1], s = n.min ?? o[0], a = n.max ?? o[1], r = n.gap ?? 1, h = (t.width - r * (i.length - 1)) / i.length;
  i.forEach((l, d) => {
    if (!Number.isFinite(l)) return;
    const u = it(l, s, a, n.low ?? c.sunken, n.high ?? c.max);
    e.rect({ x: t.x + d * (h + r), y: t.y, width: h, height: t.height }, { fill: Math.round(u) });
  });
}
function Ln(e, t, i, n, o = {}) {
  const s = Math.max(o.max ?? Math.max(i, n) * 1.15, Number.EPSILON);
  Z(e) ? e.roundRect(t, t.height / 2, { stroke: c.hairline, width: 1 }) : e.roundRect(t, t.height / 2, { fill: c.sunken }), e.roundRect({ ...t, width: Math.max(2, t.width * A(i, 0, s) / s) }, t.height / 2, { fill: o.gray ?? c.strong });
  const a = t.x + t.width * A(n, 0, s) / s;
  e.vline(a, t.y - 2, C(t) + 2, c.max, 2);
}
const kt = [15, 11, 8, 5], Ye = { ...g.numeral, size: 12, leading: 14 }, ne = { ...g.micro, size: 8 };
function Hn(e, t, i, n, o, s = {}) {
  const a = Math.max(1, b(s.width, 8)), r = Math.max(0, b(n) - a / 2), h = o.map((u) => Math.max(0, b(u.value))), l = h.reduce((u, f) => u + f, 0);
  if (!(l > 0))
    e.arc(t, i, r, 0, Math.PI * 2, { stroke: c.hairline, width: 1 });
  else {
    const f = h.filter((M) => M > 0).length > 1 ? Math.max(0, b(s.gap, 0.07)) : 0;
    let m = s.startAngle ?? -Math.PI / 2;
    h.forEach((M, w) => {
      if (M <= 0) return;
      const x = M / l * Math.PI * 2, y = m + f / 2, L = m + x - f / 2;
      L > y && e.arc(t, i, r, y, L, { stroke: o[w].gray ?? kt[w % kt.length], width: a, cap: "butt" }), m += x;
    });
  }
  const d = Math.max(0, (b(n) - a - 4) * 1.9);
  s.value && e.text(s.value, t, i - (s.label ? 5 : 0), Rt(e.measure, s.value, [g.numeralLg, g.numeral, Ye], d), c.max, "center", "middle"), s.label && e.text(E(e.measure, s.label, ne, d), t, i + 11, ne, c.tertiary, "center", "middle");
}
function bn(e, t, i, n = {}) {
  const o = i.map((d) => Math.max(0, b(d.value))), s = o.reduce((d, u) => d + u, 0);
  if (!(s > 0)) {
    e.roundRect(t, Math.min(2, t.height / 2), { stroke: c.hairline, width: 1 });
    return;
  }
  const a = o.filter((d) => d > 0).length, r = Math.max(0, b(n.gap, 2)), h = Math.max(0, t.width - r * (a - 1));
  let l = t.x;
  o.forEach((d, u) => {
    if (d <= 0) return;
    const f = { x: l, y: t.y, width: h * d / s, height: t.height }, m = i[u].gray ?? kt[u % kt.length];
    i[u].pattern === "hatch" ? (e.rect(f, { stroke: m, width: 1 }), e.hatch(f, 4, m, Math.PI / 4, 1)) : e.roundRect(f, Math.min(2, t.height / 2), { fill: m }), l += f.width + r;
  });
}
function Vn(e, t, i, n, o = {}) {
  const s = N(n, 0, 0, 400);
  if (s === 0 || !(t.width > 0) || !(t.height > 0)) return;
  const a = N(i, 0, 0, s), r = N(o.columns, Math.ceil(Math.sqrt(s * t.width / t.height)), 1, s), h = Math.ceil(s / r), l = Math.min(t.width / r, t.height / h), d = Math.max(0.8, l * 0.32);
  for (let u = 0; u < s; u++) {
    const f = t.x + (u % r + 0.5) * l, m = t.y + (Math.floor(u / r) + 0.5) * l;
    u < a ? e.circle(f, m, d, { fill: o.gray ?? c.max }) : e.circle(f, m, Math.max(0.6, d - 0.5), { stroke: c.border, width: 1 });
  }
}
function pn(e, t, i, n, o, s = {}) {
  const a = Math.max(1, b(s.width, 5)), r = Math.max(0, b(s.gap, 3)), h = s.grays?.length ? s.grays : [15, 12, 9, 7];
  o.forEach((l, d) => {
    const u = b(n) - a / 2 - d * (a + r);
    if (u <= a / 2) return;
    e.arc(t, i, u, 0, Math.PI * 2, { stroke: Z(e) ? c.hairline : c.sunken, width: Z(e) ? 1 : a, cap: "butt" });
    const f = F(l);
    f > 1e-3 && e.arc(t, i, u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f, { stroke: h[d % h.length], width: a, cap: "round" });
  });
}
function Cn(e, t, i, n = {}) {
  const o = i.filter((x) => Number.isFinite(x)), s = N(n.bins, 12, 1, 200), a = J(o), r = n.min ?? a?.[0] ?? 0;
  let h = n.max ?? a?.[1] ?? 1;
  h > r || (h = r + 1);
  const l = (x) => Math.min(s - 1, Math.max(0, Math.floor((x - r) / (h - r) * s))), d = new Array(s).fill(0);
  for (const x of o) x >= r && x <= h && d[l(x)]++;
  let u = 1;
  for (const x of d) x > u && (u = x);
  const f = n.highlight !== void 0 && Number.isFinite(n.highlight) ? l(n.highlight) : -1, m = 1, M = (t.width - m * (s - 1)) / s, w = C(t);
  d.forEach((x, y) => {
    if (x === 0) return;
    const L = Math.max(1, x / u * (t.height - 1)), H = { x: t.x + y * (M + m), y: w - L, width: M, height: L };
    y === f ? e.rect(H, { fill: c.max }) : Z(e) && M >= 4 ? e.rect(H, { stroke: n.gray ?? c.secondary, width: 1 }) : e.rect(H, { fill: n.gray ?? c.secondary });
  }), e.hline(t.x, p(t), w, c.border);
}
function kn(e, t, i, n, o = {}) {
  const s = Math.min(i.length, n.length);
  if (s < 2) return;
  const a = J([...i.slice(0, s), ...n.slice(0, s), ...o.mid ?? []]);
  if (!a) return;
  let r = o.min ?? a[0], h = o.max ?? a[1];
  h === r && (r -= 1, h += 1);
  const l = Ht(e, t, r, h, o), d = [], u = [];
  for (let f = 0; f < s; f++) {
    if (!Number.isFinite(i[f]) || !Number.isFinite(n[f])) continue;
    const m = l.x + f / (s - 1) * l.width;
    d.push({ x: m, y: it(n[f], r, h, C(l), l.y) }), u.push({ x: m, y: it(i[f], r, h, C(l), l.y) });
  }
  if (d.length >= 2) {
    const f = [...d, ...[...u].reverse()];
    e.scoped((m) => {
      m.clipRect(l), Z(e) ? (m.scoped((M) => {
        M.ctx.beginPath(), f.forEach((w, x) => x === 0 ? M.ctx.moveTo(w.x, w.y) : M.ctx.lineTo(w.x, w.y)), M.ctx.closePath(), M.ctx.clip(), M.hatch(l, 5, c.hairline, Math.PI / 4, 1);
      }), m.polyline(d, { stroke: c.secondary, width: 1 }), m.polyline(u, { stroke: c.secondary, width: 1 })) : m.polygon(f, { fill: c.raised });
    });
  }
  if (o.mid) {
    const f = jt([...o.mid], l, r, h).filter((m) => Number.isFinite(m.y));
    f.length >= 2 && e.polyline(f, { stroke: o.gray ?? c.max, width: 1.5 });
  }
}
function vn(e, t, i, n = {}) {
  const o = i.filter((f) => [f.open, f.high, f.low, f.close].every((m) => Number.isFinite(m)));
  if (o.length === 0) return;
  const s = J(o.flatMap((f) => [f.high, f.low, f.open, f.close]));
  let a = n.min ?? s[0], r = n.max ?? s[1];
  r === a && (a -= 1, r += 1);
  const h = Ht(e, t, a, r, { ...n, baseline: n.baseline ?? !1 }), l = h.width / o.length, d = Math.max(1, l - Math.max(1, b(n.gap, l * 0.35))), u = (f) => it(f, a, r, C(h), h.y);
  o.forEach((f, m) => {
    const M = Math.round(h.x + (m + 0.5) * l) + 0.5, w = f.close >= f.open, x = u(Math.max(f.open, f.close)), y = { x: M - d / 2, y: x, width: d, height: Math.max(1, u(Math.min(f.open, f.close)) - x) };
    e.line(M, u(f.high), M, u(f.low), { stroke: w ? c.strong : c.secondary, width: 1, cap: "butt" }), w ? (e.rect(y, { fill: c.off }), e.rect(y, { stroke: c.max, width: 1 })) : e.rect(y, { fill: c.secondary });
  });
}
function Rn(e, t, i, n = {}) {
  const o = i.length, s = J([...i]);
  if (o === 0 || !s) return;
  const a = n.min ?? Math.min(0, s[0]);
  let r = n.max ?? s[1];
  r > a || (r = a + 1);
  const h = Math.max(0, b(n.gap, 1)), l = Math.max(1, (t.width - h * (o - 1)) / o);
  i.forEach((d, u) => {
    if (!Number.isFinite(d)) return;
    const f = Math.max(1, it(d, a, r, 0, t.height)), m = u === o - 1 && n.highlightLast !== !1;
    e.rect({ x: t.x + u * (l + h), y: C(t) - f, width: l, height: f }, { fill: m ? c.max : n.gray ?? c.tertiary });
  });
}
function On(e, t, i, n, o, s, a = {}) {
  const r = o.length, h = b(n);
  if (r < 3 || !(h > 0)) return;
  const l = N(a.rings, 3, 1, 6), d = (f) => -Math.PI / 2 + f * Math.PI * 2 / r, u = (f, m) => z(t, i, h * m, d(f));
  for (let f = 1; f <= l; f++)
    e.polygon(o.map((m, M) => u(M, f / l)), { stroke: f === l ? c.border : c.hairline, width: 1, join: "miter" });
  o.forEach((f, m) => {
    const M = u(m, 1);
    e.line(t, i, M.x, M.y, { stroke: c.hairline, width: 1, cap: "butt" });
  });
  for (const f of s) {
    const m = o.map((w, x) => u(x, F(f.values[x]))), M = f.gray ?? c.max;
    if (e.polygon(m, { stroke: M, width: 1.5, dash: f.dash }), !f.dash) for (const w of m) e.circle(w.x, w.y, 1.8, { fill: M });
  }
  a.labels !== !1 && o.forEach((f, m) => {
    const M = d(m), w = Math.cos(M), x = Math.abs(w) < 0.3 ? "center" : w > 0 ? "left" : "right";
    e.text(f, t + w * (h + 6), i + Math.sin(M) * (h + 8), g.micro, c.tertiary, x, "middle");
  });
}
function Zn(e, t, i, n, o, s = {}) {
  const a = o.length, r = b(n);
  if (a === 0 || !(r > 0)) return;
  const h = J([...o]), l = Math.max(s.max ?? h?.[1] ?? 1, Number.EPSILON), d = N(s.rings, 2, 1, 6);
  for (let M = 1; M <= d; M++)
    e.circle(t, i, r * M / d, { stroke: M === d ? c.border : c.hairline, width: 1, dash: M === d ? void 0 : [2, 3] });
  let u = -1;
  o.forEach((M, w) => {
    Number.isFinite(M) && (u < 0 || M > o[u]) && (u = w);
  });
  const f = Math.PI * 2 / a;
  o.forEach((M, w) => {
    if (!Number.isFinite(M) || M <= 0) return;
    const x = r * A(M / l, 0, 1), y = -Math.PI / 2 + w * f, L = y - f * 0.42, H = y + f * 0.42;
    w === u ? e.sector(t, i, x, L, H, { fill: s.gray ?? c.max }) : Z(e) ? e.sector(t, i, x, L, H, { stroke: c.secondary, width: 1, join: "miter" }) : e.sector(t, i, x, L, H, { fill: c.disabled });
  });
  const m = s.labels ?? [];
  m.forEach((M, w) => {
    const x = -Math.PI / 2 + w * Math.PI * 2 / m.length;
    e.text(M, t + Math.cos(x) * (r + 8), i + Math.sin(x) * (r + 8), g.micro, c.tertiary, "center", "middle");
  });
}
function Dt(e, t, i = {}) {
  const n = i.radius ?? P.lg, o = Z(e), s = i.fill ?? (o ? void 0 : c.surface), a = i.stroke ?? (o ? c.border : void 0);
  return s !== void 0 && e.roundRect(t, n, { fill: s }), i.texture && !o && e.scoped((r) => {
    r.clipRound(t, n), r.dots(t, 5, c.sunken, 0.5);
  }), a !== void 0 && e.roundRect(t, n, { stroke: a, width: i.strokeWidth ?? 1 }), ct(t, G.md);
}
function Sn(e, t, i, n = {}) {
  Dt(e, t, { fill: n.fill, stroke: n.stroke, radius: n.radius ?? P.lg, texture: n.texture });
  const o = t.y + 13;
  let s = t.x + G.md;
  n.icon && (I(e, n.icon, s + 5, o, 12, c.tertiary), s += 17);
  const a = n.accessory ? e.measure(n.accessory, g.micro) + G.sm : 0, r = p(t) - G.md - a - s;
  return e.text(E(e.measure, i, g.label, r), s, o, g.label, c.secondary, "left", "middle"), n.accessory && e.text(n.accessory, p(t) - G.md, o, g.micro, c.tertiary, "right", "middle"), e.hline(t.x + G.md, p(t) - G.md, t.y + 24, c.hairline), ct({ x: t.x, y: t.y + 26, width: t.width, height: t.height - 26 }, { left: G.md, right: G.md, bottom: G.md });
}
function En(e, t, i, n = c.hairline) {
  const o = T(t);
  if (!i) {
    e.hline(t.x, p(t), o, n);
    return;
  }
  const s = e.measure(i, g.micro), a = 6;
  e.hline(t.x, B(t) - s / 2 - a, o, n), e.hline(B(t) + s / 2 + a, p(t), o, n), e.text(i, B(t), o, g.micro, c.tertiary, "center", "middle");
}
function In(e, t, i, n = {}) {
  const o = n.align ?? "left", s = n.valueStyle ?? g.numeralLg, a = o === "left" ? t.x : o === "right" ? p(t) : B(t), r = C(t) - 5, h = !!n.label, l = h ? C(t) - 18 : T(t);
  let d = a;
  n.icon && o === "left" && (I(e, n.icon, t.x + 7, t.y + 8, 14, c.tertiary), d = t.x + 18);
  const u = n.unit ? e.measure(n.unit, g.caption) + 6 : 0, f = ce(
    e.measure,
    i,
    s,
    Math.max(24, p(t) - d - u),
    h ? t.height - 24 : t.height
  ), m = e.measure(i, f);
  if (e.text(i, d, l, f, n.gray ?? c.max, o, "bottom"), n.unit) {
    const M = o === "right" ? d - m - 3 : o === "center" ? d + m / 2 + 3 : d + m + 3;
    e.text(n.unit, M, l - 1, g.caption, c.tertiary, o === "right" ? "right" : "left", "bottom");
  }
  if (n.label && e.text(n.label, a, r, g.label, c.secondary, o, "bottom"), n.delta !== void 0 && n.delta !== 0) {
    const M = n.delta > 0;
    I(e, M ? "caret-up" : "caret-down", p(t) - 8, t.y + 9, 12, c.strong), n.deltaText && e.text(n.deltaText, p(t) - 17, t.y + 9, g.micro, c.secondary, "right", "middle");
  }
}
function Xe(e, t, i, n, o = {}) {
  const s = o.align ?? "left", a = s === "left" ? t.x : s === "right" ? p(t) : B(t);
  e.text(i, a, t.y, g.micro, c.tertiary, s, "top"), e.text(n, a, t.y + 12, o.style ?? g.numeral, o.gray ?? c.primary, s, "top");
}
function Tn(e, t, i, n, o = {}) {
  const s = T(t);
  if (e.text(i, t.x, s, g.caption, c.secondary, "left", "middle"), e.text(n, p(t), s, g.numeral, o.gray ?? c.primary, "right", "middle"), o.leader) {
    const a = e.measure(i, g.caption), r = e.measure(n, g.numeral), h = t.x + a + 5, l = p(t) - r - 5;
    l > h && e.line(h, s + 2, l, s + 2, { stroke: c.hairline, width: 1, dash: [1, 3], cap: "butt" });
  }
}
function An(e, t, i) {
  i.selected && (Z(e) ? (e.roundRect({ x: t.x, y: t.y + 2, width: 2.5, height: t.height - 4 }, 1.5, { fill: c.max }), e.roundRect(t, P.md, { stroke: c.hairline, width: 1 })) : e.roundRect(t, P.md, { fill: c.raised }));
  const n = T(t);
  let o = t.x + G.md;
  i.checked !== void 0 && (I(e, i.checked ? "check-square" : "square", o + 7, n, 15, i.checked ? c.max : c.disabled), o += 24), i.icon && (I(e, i.icon, o + 8, n, 16, i.selected ? c.max : c.strong), o += 26);
  const s = p(t) - G.md - (i.chevron ? 14 : 0), a = i.value ? e.measure(i.value, g.numeral) + 10 : 0, r = s - o - a;
  i.subtitle ? (e.textBox(i.title, { x: o, y: n - 15, width: r, height: 16 }, g.bodyStrong, i.selected ? c.max : c.primary, { wrap: !1, vAlign: "middle" }), e.textBox(i.subtitle, { x: o, y: n + 1, width: r, height: 14 }, g.caption, c.tertiary, { wrap: !1, vAlign: "middle" })) : e.textBox(i.title, { x: o, y: t.y, width: r, height: t.height }, g.body, i.selected ? c.max : c.primary, { wrap: !1, vAlign: "middle" }), i.value && e.text(i.value, s, n, g.numeral, i.selected ? c.max : c.secondary, "right", "middle"), i.chevron && I(e, "chevron-right", p(t) - G.md, n, 12, c.disabled);
}
function _e(e, t, i, n = {}) {
  const o = Number.isFinite(i) ? A(i, 0, 1) : 0, s = n.radius ?? t.height / 2;
  n.track !== void 0 ? e.roundRect(t, s, { fill: n.track }) : Z(e) ? e.roundRect(t, s, { stroke: c.hairline, width: 1 }) : e.roundRect(t, s, { fill: c.sunken }), o > 5e-3 && e.roundRect({ ...t, width: Math.min(t.width, Math.max(t.height, t.width * o)) }, s, { fill: n.fill ?? c.max });
  const a = n.ticks && Number.isFinite(n.ticks) ? Math.min(64, Math.floor(n.ticks)) : 0, r = Z(e) && n.track === void 0, h = o > 5e-3 ? t.x + Math.min(t.width, Math.max(t.height, t.width * o)) : t.x;
  for (let l = 1; l < a; l++) {
    const d = t.x + t.width * l / a;
    d < h - 1 || !r ? e.vline(d, t.y + (r ? 1 : 0), C(t) - (r ? 1 : 0), c.off) : e.vline(d, t.y + 2, C(t) - 2, c.hairline);
  }
}
function Fn(e, t, i, n, o = {}) {
  if (!Number.isFinite(i) || i <= 0) return;
  i = Math.min(128, Math.floor(i)), n = Number.isFinite(n) ? Math.max(0, Math.min(i, n)) : 0;
  const s = o.gap ?? 3, a = Math.max(0, (t.width - s * (i - 1)) / i);
  for (let r = 0; r < i; r++) {
    const h = { x: t.x + r * (a + s), y: t.y, width: a, height: t.height }, l = Math.min(2, t.height / 2);
    r < n ? e.roundRect(h, l, { fill: o.fill ?? c.max }) : Z(e) && o.track === void 0 ? e.roundRect(h, l, { stroke: c.hairline, width: 1 }) : e.roundRect(h, l, { fill: o.track ?? c.sunken });
  }
}
function Ue(e, t, i, n, o = {}) {
  const s = o.width ?? 22, a = o.height ?? 11, r = Number.isFinite(n) ? A(n, 0, 1) : 0;
  e.roundRect({ x: t, y: i - a / 2, width: s, height: a }, 2.5, { stroke: o.gray ?? c.secondary, width: 1 }), e.roundRect({ x: t + s + 1, y: i - 2.5, width: 2, height: 5 }, 1, { fill: o.gray ?? c.secondary });
  const h = s - 4;
  r > 0.02 && e.roundRect({ x: t + 2, y: i - a / 2 + 2, width: Math.max(1.5, h * r), height: a - 4 }, 1, { fill: r < 0.15 ? c.strong : c.max });
}
function Qe(e, t, i, n, o = 4, s = {}) {
  const a = s.height ?? 11;
  for (let r = 0; r < o; r++) {
    const h = (r + 1) / o * a;
    e.rect({ x: t + r * 4, y: i + a / 2 - h, width: 2.5, height: h }, { fill: r < n ? c.max : c.hairline });
  }
}
function Pn(e, t, i = {}) {
  const n = T(t);
  i.title && e.text(i.title, t.x, n, g.label, c.secondary, "left", "middle");
  let o = p(t);
  i.battery !== void 0 && (Ue(e, o - 24, n, i.battery), o -= 34), i.signal !== void 0 && (Qe(e, o - 14, n, i.signal), o -= 24);
  for (const s of i.icons ?? [])
    I(e, s, o - 7, n, 13, c.secondary), o -= 18;
  i.time && e.text(i.time, o - 4, n, g.numeral, c.primary, "right", "middle");
}
function mt(e, t, i) {
  return we(e + (t - e) * i);
}
function Nn(e, t, i, n, o) {
  const a = t - (n - 1) * 9 / 2;
  for (let r = 0; r < n; r++) {
    const h = F(1 - Math.abs(o - r));
    e.circle(a + r * 9, i, 2.2 + 0.4 * h, { fill: mt(c.border, c.max, h) });
  }
}
function zn(e, t, i, n) {
  if (i.length === 0) return;
  const o = t.width / i.length, s = b(n, -1);
  i.forEach((a, r) => {
    const h = t.x + r * o + o / 2;
    e.text(a, h, T(t) - 2, g.micro, mt(c.disabled, c.max, F(1 - Math.abs(s - r))), "center", "middle");
  }), s >= 0 && s <= i.length - 1 && e.roundRect({ x: t.x + s * o + o / 2 - 12, y: C(t) - 4, width: 24, height: 2 }, 1, { fill: c.max });
}
function Ke(e, t, i, n, o) {
  if (!(o > 0) || o <= n) return;
  Z(e) || e.roundRect(t, t.width / 2, { fill: c.sunken });
  const s = Math.max(10, n / o * t.height), a = t.y + i / o * t.height;
  e.roundRect({ x: t.x, y: Math.min(a, C(t) - s), width: t.width, height: s }, t.width / 2, { fill: c.border });
}
function $n(e, t, i, n, o = {}) {
  const s = o.style ?? g.micro, a = o.height ?? 17, r = o.icon ? 14 : 0, h = e.measure(n, s) + 16 + r, l = { x: t, y: i - a / 2, width: h, height: a };
  return o.fill !== void 0 ? e.roundRect(l, a / 2, { fill: o.fill }) : Z(e) ? e.roundRect(l, a / 2, { stroke: c.border, width: 1 }) : e.roundRect(l, a / 2, { fill: c.raised }), o.icon && I(e, o.icon, t + 12, i, 11, o.gray ?? c.secondary), e.text(n, t + 8 + r, i, s, o.gray ?? c.primary, "left", "middle"), h;
}
function Bn(e, t, i, n, o = {}) {
  const s = o.height ?? 16, a = e.measure(n, g.micro) + 14;
  return e.roundRect({ x: t, y: i - s / 2, width: a, height: s }, P.xs, { stroke: o.gray ?? c.border, width: 1 }), e.text(n, t + a / 2, i, g.micro, o.gray ?? c.secondary, "center", "middle"), a;
}
function Wn(e, t, i, n) {
  if (n === void 0) {
    e.circle(t, i, 3, { fill: c.max });
    return;
  }
  const o = n > 99 ? "99+" : String(n), s = Math.max(15, e.measure(o, g.micro) + 9);
  e.roundRect({ x: t - s / 2, y: i - 7.5, width: s, height: 15 }, 7.5, { fill: c.max }), e.text(o, t, i, { ...g.micro, size: 9 }, c.off, "center", "middle");
}
function Je(e, t, i, n = {}) {
  const o = Z(e), s = o ? void 0 : n.primary ? c.max : c.raised, a = o ? n.primary ? c.max : c.secondary : n.primary ? c.off : c.primary;
  s !== void 0 && e.roundRect(t, P.md, { fill: s }), o && e.roundRect(t, P.md, { stroke: n.primary ? c.max : c.border, width: n.primary ? 1.5 : 1 }), n.focused && e.roundRect(ct(t, -2.5), P.md + 2, { stroke: c.max, width: 1.5 });
  const r = n.icon ? 18 : 0, h = e.measure(i, g.bodyStrong), l = B(t) - (h + r) / 2;
  n.icon && I(e, n.icon, l + 7, T(t), 14, a), e.text(i, l + r, T(t), g.bodyStrong, a, "left", "middle");
}
function ti(e, t, i, n, o = 32) {
  const s = typeof n == "number" ? F(n) : n ? 1 : 0, a = o * 0.56, r = t + a / 2 + (o - a) * s;
  Z(e) ? (e.roundRect({ x: t, y: i - a / 2, width: o, height: a }, a / 2, { stroke: mt(c.border, c.max, s), width: 1 }), e.circle(r, i, a / 2 - 3, { fill: mt(c.disabled, c.max, s) })) : (e.roundRect({ x: t, y: i - a / 2, width: o, height: a }, a / 2, { fill: mt(c.border, c.max, s) }), e.circle(r, i, a / 2 - 2.5, { fill: mt(c.surface, c.off, s) }));
}
function Gn(e, t, i, n = {}) {
  e.scoped((o) => {
    Z(e) || o.roundRect(t, P.pill, { fill: c.raised, alpha: n.alpha ?? 1 }), o.roundRect(t, P.pill, { stroke: c.border, width: 1, alpha: n.alpha ?? 1 });
    let s = t.x + 16;
    n.icon && (I(o, n.icon, s + 7, T(t), 14, c.max), s += 24), o.text(i, s, T(t), g.body, c.primary, "left", "middle");
  });
}
function jn(e, t, i, n, o) {
  const s = T(t) - (o ? 10 : 4);
  I(e, i, B(t), s - 18, 30, c.disabled), e.text(n, B(t), s + 10, g.title, c.secondary, "center", "middle"), o && e.textBox(o, { x: t.x + 40, y: s + 22, width: t.width - 80, height: 32 }, g.caption, c.tertiary, { hAlign: "center" });
}
function Dn(e, t, i = 0.5) {
  e.rect(t, { fill: c.off, alpha: i });
}
function qn(e, t, i, n, o, s = {}) {
  if (e.circle(t, i, n, { stroke: c.border, width: 1 }), s.ticks !== !1)
    for (let r = 0; r < 360; r += 15) {
      const h = et(r - o), l = r % 45 === 0, d = z(t, i, n - (l ? 7 : 4), h), u = z(t, i, n - 1, h);
      e.line(d.x, d.y, u.x, u.y, { stroke: l ? c.secondary : c.hairline, width: l ? 1.5 : 1, cap: "butt" });
    }
  const a = [["N", 0], ["E", 90], ["S", 180], ["W", 270]];
  for (const [r, h] of a) {
    const l = z(t, i, n - 16, et(h - o));
    e.text(r, l.x, l.y, r === "N" ? g.bodyStrong : g.caption, r === "N" ? c.max : c.secondary, "center", "middle");
  }
  if (s.pointer !== void 0) {
    const r = et(s.pointer - o), h = z(t, i, n - 22, r), l = z(t, i, n - 33, r - 0.16), d = z(t, i, n - 33, r + 0.16);
    if (e.polygon([h, l, d], { fill: c.strong }), s.pointerLabel) {
      const u = z(t, i, n - 40, r);
      e.text(s.pointerLabel, u.x, u.y, g.micro, c.tertiary, "center", "middle");
    }
  }
  e.polygon(
    [{ x: t, y: i - n + 2 }, { x: t - 5, y: i - n - 7 }, { x: t + 5, y: i - n - 7 }],
    { fill: c.max }
  ), s.showValue !== !1 && e.text(`${Math.round(o).toString().padStart(3, "0")}°`, t, i, g.numeralLg, c.max, "center", "middle");
}
function Yn(e, t, i, n, o, s) {
  e.scoped((a) => {
    a.clipCircle(t, i, n), a.rotateAbout(t, i, -s * Math.PI / 180);
    const r = i + o * 2, h = { x: t - n * 2, y: r, width: n * 4, height: n * 2 };
    Z(e) || a.rect(h, { fill: c.sunken }), a.hatch(h, 5, Z(e) ? c.hairline : c.border), a.hline(t - n * 1.4, t + n * 1.4, r, c.max, 1.5);
    for (const l of [-20, -10, 10, 20]) {
      const d = r - l * 2, u = l % 20 === 0 ? 16 : 9;
      a.hline(t - u, t + u, d, c.disabled);
    }
  }), e.line(t - n * 0.5, i, t - n * 0.15, i, { stroke: c.max, width: 2 }), e.line(t + n * 0.15, i, t + n * 0.5, i, { stroke: c.max, width: 2 }), e.circle(t, i, 2, { fill: c.max }), e.circle(t, i, n, { stroke: c.border, width: 1.5 });
}
function Xn(e, t, i, n, o, s, a = "kn") {
  e.circle(t, i, n, { stroke: c.hairline, width: 1, dash: [2, 3] });
  const r = et(o + 180), h = z(t, i, n, r), l = z(t, i, -n * 0.75, r);
  e.line(l.x, l.y, h.x, h.y, { stroke: c.strong, width: 2 });
  const d = z(h.x, h.y, n * 0.35, r + 2.5), u = z(h.x, h.y, n * 0.35, r - 2.5);
  e.polygon([h, d, u], { fill: c.max }), e.circle(t, i, n * 0.46, { fill: c.off }), e.text(String(s), t, i - 3, g.numeral, c.max, "center", "middle"), e.text(a, t, i + 8, { ...g.micro, size: 8 }, c.tertiary, "center", "middle");
}
function _n(e, t, i, n, o, s = !1) {
  s && e.circle(t, i, n + 4, { stroke: c.strong, width: 1.5, dash: [3, 4] }), Z(e) ? e.circle(t, i, n - 1.75, { stroke: c.max, width: 3.5 }) : (e.circle(t, i, n, { fill: c.max }), e.circle(t, i, n - 3.5, { fill: c.off })), e.text(String(o), t, i + 1, { ...g.numeralLg, size: n * 1.05 }, c.max, "center", "middle");
}
function Un(e, t, i, n, o) {
  I(e, o === "left" ? "corner-left" : o === "right" ? "corner-right" : o === "uturn" ? "u-turn" : o === "slight-left" ? "arrow-up-left" : o === "slight-right" ? "arrow-up-right" : "arrow-up", t, i, n, c.max, { width: Math.max(2, n / 12) });
}
class Qn {
  width;
  height;
  cell;
  cols;
  rows;
  previous = null;
  /** One (cols+1)x(rows+1) integral image per observed transition. */
  integrals = [];
  constructor(t = {}) {
    if (this.width = t.width ?? 576, this.height = t.height ?? 288, this.cell = t.cell ?? 8, this.width % this.cell || this.height % this.cell)
      throw new Error(`Glyph: change-map cell ${this.cell} does not divide ${this.width}x${this.height}.`);
    this.cols = this.width / this.cell, this.rows = this.height / this.cell;
  }
  get transitions() {
    return this.integrals.length;
  }
  /** Feed one resolved frame. The first call only establishes a baseline. */
  observe(t) {
    if (t.length !== this.width * this.height)
      throw new Error("Glyph: change map received a frame of the wrong size.");
    if (!this.previous) {
      this.previous = Uint8Array.from(t);
      return;
    }
    const { cols: i, rows: n, cell: o, width: s } = this, a = new Uint8Array(i * n), r = this.previous;
    for (let l = 0; l < this.height; l++) {
      const d = l * s, u = (l / o | 0) * i;
      for (let f = 0; f < s; f++)
        r[d + f] !== t[d + f] && (a[u + (f / o | 0)] = 1);
    }
    const h = new Int32Array((i + 1) * (n + 1));
    for (let l = 0; l < n; l++) {
      let d = 0;
      for (let u = 0; u < i; u++)
        d += a[l * i + u], h[(l + 1) * (i + 1) + (u + 1)] = h[l * (i + 1) + (u + 1)] + d;
    }
    this.integrals.push(h), this.previous.set(t);
  }
  reset() {
    this.previous = null, this.integrals = [];
  }
  /** How many recorded transitions touched this rectangle. */
  dirtyCount(t) {
    const i = Math.max(0, Math.floor(t.x / this.cell)), n = Math.max(0, Math.floor(t.y / this.cell)), o = Math.min(this.cols, Math.ceil((t.x + t.width) / this.cell)), s = Math.min(this.rows, Math.ceil((t.y + t.height) / this.cell));
    if (o <= i || s <= n) return 0;
    const a = this.cols + 1;
    let r = 0;
    for (const h of this.integrals)
      h[s * a + o] - h[n * a + o] - h[s * a + i] + h[n * a + i] > 0 && r++;
    return r;
  }
  /** Cost of one candidate tiling, in Gray4 bytes across every transition. */
  cost(t) {
    let i = 0, n = 0;
    for (const o of t.tiles) {
      const s = this.dirtyCount(o);
      n += s, i += s * (o.width * o.height >> 1);
    }
    return {
      layout: t,
      bytes: i,
      tilesPerFrame: this.transitions ? n / this.transitions : 0
    };
  }
  /**
   * Search every guillotine tiling on the step grid and return the cheapest.
   *
   * Guillotine tilings are the ones you can describe as "cut the rectangle, then
   * cut the pieces" — which is every tiling the four-container model can express
   * and, conveniently, exactly the ones a person would think to draw.
   */
  suggest(t = {}) {
    if (this.transitions === 0)
      throw new Error("Glyph: nothing recorded — call observe() with at least two frames.");
    const i = t.step ?? 16, n = t.minTile ?? 32, o = Math.min(t.tiles ?? Ut, Ut);
    if (i % 2 !== 0) throw new Error("Glyph: search step must be even — Gray4 needs even tile widths.");
    const s = /* @__PURE__ */ new Map(), a = this.width + 1, r = this.height + 1, h = (y) => {
      const L = ((y.x * r + y.y) * a + y.w) * r + y.h, H = s.get(L);
      if (H !== void 0) return H;
      const V = this.dirtyCount({ x: y.x, y: y.y, width: y.w, height: y.h }) * (y.w * y.h >> 1);
      return s.set(L, V), V;
    }, l = { cost: 1 / 0, boxes: null }, d = [], u = (y, L, H) => {
      if (!(H >= l.cost)) {
        if (L === 1) {
          const V = H + h(y);
          V < l.cost && (l.cost = V, l.boxes = [...d, y]);
          return;
        }
        for (let V = i; V <= y.w - i; V += i) {
          if (V < n || y.w - V < n) continue;
          const k = { x: y.x, y: y.y, w: V, h: y.h }, R = { x: y.x + V, y: y.y, w: y.w - V, h: y.h };
          for (let v = 1; v < L; v++) f(k, v, R, L - v, H);
        }
        for (let V = i; V <= y.h - i; V += i) {
          if (V < n || y.h - V < n) continue;
          const k = { x: y.x, y: y.y, w: y.w, h: V }, R = { x: y.x, y: y.y + V, w: y.w, h: y.h - V };
          for (let v = 1; v < L; v++) f(k, v, R, L - v, H);
        }
      }
    }, f = (y, L, H, V, k) => {
      if (L === 1) {
        const R = k + h(y);
        if (R >= l.cost) return;
        d.push(y), u(H, V, R), d.pop();
        return;
      }
      m(y, L, k, (R, v) => {
        if (v >= l.cost) return;
        const S = d.length;
        d.push(...R), u(H, V, v), d.length = S;
      });
    }, m = (y, L, H, V) => {
      if (L === 1) {
        V([y], H + h(y));
        return;
      }
      for (let k = i; k <= y.w - i; k += i) {
        if (k < n || y.w - k < n) continue;
        const R = { x: y.x, y: y.y, w: k, h: y.h }, v = { x: y.x + k, y: y.y, w: y.w - k, h: y.h };
        for (let S = 1; S < L; S++)
          m(R, S, H, (O, $) => m(v, L - S, $, (D, Q) => V([...O, ...D], Q)));
      }
      for (let k = i; k <= y.h - i; k += i) {
        if (k < n || y.h - k < n) continue;
        const R = { x: y.x, y: y.y, w: y.w, h: k }, v = { x: y.x, y: y.y + k, w: y.w, h: y.h - k };
        for (let S = 1; S < L; S++)
          m(R, S, H, (O, $) => m(v, L - S, $, (D, Q) => V([...O, ...D], Q)));
      }
    };
    u({ x: 0, y: 0, w: this.width, h: this.height }, o, 0);
    const M = l.boxes;
    if (!M) throw new Error("Glyph: no valid tiling found — try a smaller step or a smaller minTile.");
    const w = ei(M, t.name ?? "measured"), x = ge(w, this.width, this.height);
    if (x.length) throw new Error(`Glyph: search produced an invalid layout:
  ${x.join(`
  `)}`);
    return this.cost(w);
  }
}
function ei(e, t) {
  const i = [...e].sort((s, a) => s.y - a.y || s.x - a.x), n = i.map((s, a) => ({
    id: 10 + a,
    name: `t${a}`,
    x: s.x,
    y: s.y,
    width: s.w,
    height: s.h,
    zOrder: a + 1
  })), o = i.map((s) => `${s.w}×${s.h}`).join(" + ");
  return { name: t, note: `measured — ${o}`, tiles: n };
}
function Kn(e, t = "TILE_MEASURED") {
  const i = e.tiles.map((n) => `    { id: ${n.id}, name: "${n.name}", x: ${n.x}, y: ${n.y}, width: ${n.width}, height: ${n.height}, zOrder: ${n.zOrder} }`).join(`,
`);
  return `export const ${t}: TileLayout = {
  name: "${e.name}",
  note: ${JSON.stringify(e.note ?? "")},
  tiles: [
${i}
  ]
};
`;
}
function oe(e, t, i, n, o) {
  if (n <= 0) return;
  const s = t.fit ?? "reflow";
  if (s === "scale") {
    e.withLayer((r) => t.draw(r, t.rect), (r) => e.drawRasterRect(r, t.rect, i, n, o));
    return;
  }
  const a = s === "reflow" ? i : {
    // Whole pixels: content that slides by fractions goes soft.
    x: Math.round(i.x + (i.width - t.rect.width) * (t.anchor?.x ?? 0)),
    y: Math.round(i.y + (i.height - t.rect.height) * (t.anchor?.y ?? 0)),
    width: t.rect.width,
    height: t.rect.height
  };
  e.group(n, (r) => t.draw(r, a), o);
}
function Jn(e, t, i, n, o = {}) {
  const s = F(t), a = (d, u) => {
    o.container && Dt(e, d, { ...o.container === !0 ? {} : o.container, radius: u });
  };
  if (s <= 0 || s >= 1) {
    const d = s <= 0 ? i : n;
    return o.knockout === !0 && e.roundRect(d.rect, d.radius ?? 0, { fill: c.off }), a(d.rect, d.radius ?? 0), e.scoped((u) => d.draw(u, d.rect)), d.rect;
  }
  const r = Re(he(i.rect, n.rect, s)), h = Oe(i.radius ?? 0, n.radius ?? 0, s).map((d) => Math.max(0, b(d)));
  o.knockout !== !1 && e.roundRect(r, h, { fill: c.off }), a(r, h);
  const l = q(s, o.fade?.[0] ?? 0.15, o.fade?.[1] ?? 0.6);
  return e.scoped((d) => {
    d.clipRound(r, h), oe(d, i, r, 1 - l, "over"), oe(d, n, r, l, l >= 1 ? "over" : "add");
  }), r;
}
function t1(e, t, i, n, o = {}) {
  const s = F(i);
  if (s <= 0) return;
  if (s >= 1) {
    e.scoped((l) => n(l));
    return;
  }
  const a = o.effect ?? "rise", r = Math.round((1 - s) * b(o.distance, 10)), h = 4;
  switch (a) {
    case "fade":
      e.group(s, n);
      return;
    case "rise":
    case "drop":
    case "left":
    case "right": {
      const l = a === "left" ? -r : a === "right" ? r : 0, d = a === "rise" ? r : a === "drop" ? -r : 0;
      e.group(s, (u) => {
        u.translate(l, d), n(u);
      });
      return;
    }
    case "scale": {
      const l = { x: t.x - h, y: t.y - h, width: t.width + h * 2, height: t.height + h * 2 }, d = 0.86 + 0.14 * s, u = {
        x: l.x + l.width * (1 - d) / 2,
        y: l.y + l.height * (1 - d) / 2,
        width: l.width * d,
        height: l.height * d
      };
      e.withLayer(n, (f) => e.drawRasterRect(f, l, u, s));
      return;
    }
    case "wipe": {
      const l = o.from ?? "left", d = (t.width + h * 2) * s, u = (t.height + h * 2) * s, f = l === "left" ? { x: t.x - h, y: t.y - h, width: d, height: t.height + h * 2 } : l === "right" ? { x: t.x + t.width + h - d, y: t.y - h, width: d, height: t.height + h * 2 } : l === "top" ? { x: t.x - h, y: t.y - h, width: t.width + h * 2, height: u } : { x: t.x - h, y: t.y + t.height + h - u, width: t.width + h * 2, height: u };
      e.scoped((m) => {
        m.clipRect(f), n(m);
      });
      return;
    }
    case "iris":
      e.scoped((l) => {
        l.clipCircle(t.x + t.width / 2, t.y + t.height / 2, (Math.hypot(t.width, t.height) / 2 + h) * s), n(l);
      });
      return;
    case "unfold": {
      const l = (t.height + h * 2) * s;
      e.scoped((d) => {
        d.clipRect({ x: t.x - h, y: t.y + t.height / 2 - l / 2, width: t.width + h * 2, height: l }), n(d);
      });
      return;
    }
  }
}
function e1(e, t, i, n, o, s = {}) {
  const a = F(i);
  if (a <= 0) {
    e.scoped((f) => n(f, t));
    return;
  }
  if (a >= 1) {
    e.scoped((f) => o(f, t));
    return;
  }
  if (s.effect === "fade") {
    e.group(1 - q(a, 0, 0.5), (f) => n(f, t)), e.group(q(a, 0.5, 1), (f) => o(f, t));
    return;
  }
  const r = b(s.direction, 1) < 0 ? -1 : 1, h = s.axis === "y", l = h ? t.height : t.width, d = Math.round(l * a), u = (f) => h ? { ...t, y: t.y + f } : { ...t, x: t.x + f };
  e.scoped((f) => {
    f.clipRect(t), n(f, u(-r * d)), o(f, u(r * (l - d)));
  });
}
function fe(e, t, i, n = 0, o = 0, s = 1, a = {}, r = {}) {
  const h = F(i);
  h <= 0 || e.path(Ee(t, 0, h, r), n, o, s, {
    stroke: 15,
    width: 1.5,
    cap: "round",
    join: "round",
    fill: void 0,
    ...a
  });
}
function i1(e, t, i, n, o, s = 24, a = 15, r = {}) {
  const h = Nt(t);
  if (!h) return;
  const l = b(s, 24);
  fe(e, h, i, n - l / 2, o - l / 2, l / 24, {
    stroke: a,
    width: Math.max(1, Math.min(2.6, l / 11)),
    ...r
  });
}
function n1(e, t, i, n, o, s, a = 24, r = 15, h = {}) {
  const l = Nt(t), d = Nt(i), u = l && d ? Fe(l, d, F(n)) : F(n) < 0.5 ? l : d;
  if (!u) return;
  const f = b(a, 24);
  e.path(u, o - f / 2, s - f / 2, f / 24, {
    stroke: r,
    width: Math.max(1, Math.min(2.6, f / 11)),
    cap: "round",
    join: "round",
    fill: void 0,
    ...h
  });
}
function o1(e, t, i, n, o, s = {}) {
  const a = F(o);
  if (a <= 0 || a >= 1) return;
  const r = N(s.rings, 2, 1, 6), h = r > 1 ? 0.3 / (r - 1) : 0;
  for (let l = 0; l < r; l++) {
    const d = q(a, l * h, l * h + 0.7);
    if (d <= 0) continue;
    const u = Mt(s.gray ?? c.max, 1 - d);
    u <= 0 || e.circle(t, i, Math.max(0, b(n)) * U.outCubic(d), { stroke: u, width: s.width ?? 1.5 });
  }
}
const ii = new Zt().moveTo(-0.26, 0.02).lineTo(-0.07, 0.21).lineTo(0.28, -0.19);
function s1(e, t, i, n, o, s = {}) {
  const a = F(o), r = Math.max(0, b(n));
  if (a <= 0 || r <= 0) return;
  const h = s.gray ?? c.max, l = s.width ?? Math.max(1.5, r / 14), d = q(a, 0, 0.6, U.move);
  e.arc(t, i, Math.max(0, r / 2 - l / 2), -Math.PI / 2, -Math.PI / 2 + d * Math.PI * 2, {
    stroke: h,
    width: l,
    cap: "round"
  }), fe(e, ii, q(a, 0.45, 1, U.outCubic), t, i, r, { stroke: h, width: l });
}
function a1(e, t, i, n, o, s, a = {}, r = 15, h = "left", l = "top", d = {}) {
  const u = F(n);
  if (u <= 0) {
    e.text(t, o, s, a, r, h, l);
    return;
  }
  if (u >= 1) {
    e.text(i, o, s, a, r, h, l);
    return;
  }
  const f = a.tracking ?? 0, m = (W) => {
    const X = [...re(W, a)], K = X.map((at) => e.measure(at, a)), tt = K.reduce((at, ft) => at + ft, 0) + f * Math.max(0, X.length - 1), st = h === "left" ? o : h === "right" ? o - tt : o - tt / 2;
    let dt = st;
    const bt = K.map((at) => {
      const ft = dt;
      return dt += at + f, ft;
    });
    return { chars: X, xs: bt, start: st, end: st + tt };
  }, M = m(t), w = m(i), x = Math.max(M.chars.length, w.chars.length), y = h === "right", L = (W, X) => {
    const K = y ? X - (x - W.chars.length) : X;
    return K < 0 ? { ch: void 0, x: W.start } : K >= W.chars.length ? { ch: void 0, x: W.end } : { ch: W.chars[K], x: W.xs[K] };
  }, H = e.capHeight(a), V = s + e.baselineOffset(a, l), k = b(d.roll, H), R = d.direction === -1 ? -1 : 1, v = F(d.stagger ?? 0.35);
  let S = 0;
  for (let W = 0; W < x; W++) L(M, W).ch !== L(w, W).ch && S++;
  const O = S > 1 ? v / (S - 1) : 0, $ = V - H * 1.4, D = Math.min(M.start, w.start) - 2, Q = Math.max(M.end, w.end) + 2;
  e.scoped((W) => {
    W.clipRect({ x: D, y: $, width: Q - D, height: H * 1.9 });
    let X = 0;
    for (let K = 0; K < x; K++) {
      const tt = L(M, K), st = L(w, K), dt = Math.round(tt.x + (st.x - tt.x) * u);
      if (tt.ch === st.ch) {
        tt.ch !== void 0 && W.text(tt.ch, dt, s, a, r, "left", l);
        continue;
      }
      const bt = q(u, X * O, X * O + (1 - v));
      X++;
      const at = q(bt, 0, 0.55, U.inCubic), ft = q(bt, 0.45, 1, U.outCubic), Xt = Mt(r, 1 - at), _t = Mt(r, ft);
      tt.ch !== void 0 && Xt > 0 && W.text(tt.ch, dt, s - R * Math.round(k * at), a, Xt, "left", l), st.ch !== void 0 && _t > 0 && W.text(st.ch, dt, s + R * Math.round(k * (1 - ft)), a, _t, "left", l);
    }
  });
}
function r1(e, t, i, n = {}) {
  const o = n.style ?? g.numeralLg, s = n.gray ?? c.max, a = N(n.decimals, 0, 0, 6), r = N(n.digits, 1, 1, 12), h = b(i), l = Math.min(Math.abs(h) * 10 ** a, 1e15), d = Math.floor(l + 1e-9), u = Math.max(0, Math.min(1, l - d));
  let f = 0;
  for (const O of "0123456789") f = Math.max(f, e.measure(O, o));
  const m = a > 0 ? e.measure(".", o) : 0, M = h < 0 ? e.measure("-", o) : 0, w = Math.max(r, String(Math.floor(d / 10 ** a)).length), x = [];
  for (let O = w + a; O >= 0; O--) {
    const $ = 10 ** O, D = Math.floor(d / $) % 10, Q = O === 0 || d % $ === $ - 1 ? u : 0, X = !(O < a + r) && Math.floor(d / $) === 0;
    X && Q <= 0 || x.push({ digit: D, carry: Q, blank: X, width: X ? f * Q : f, place: O });
  }
  const y = M + m + x.reduce((O, $) => O + $.width, 0), L = n.align ?? "left";
  let H = L === "left" ? t.x : L === "right" ? t.x + t.width - y : t.x + (t.width - y) / 2;
  const V = e.capHeight(o), k = Math.round(t.y + t.height / 2 + V / 2), R = k - e.baselineOffset(o, "top"), v = Math.round(V * 1.6), S = { y: k - V - (v - V) / 2, height: v };
  M > 0 && (e.text("-", H, R, o, s, "left", "top"), H += M);
  for (const O of x) {
    if (O.width > 0) {
      const $ = H;
      e.scoped((D) => {
        D.clipRect({ x: $, y: S.y, width: O.width, height: S.height });
        const Q = $ + O.width / 2, W = Math.round(O.carry * v);
        O.blank || D.text(String(O.digit), Q, R - W, o, Mt(s, 1 - O.carry * 0.6), "center", "top"), O.carry > 0 && D.text(String((O.digit + 1) % 10), Q, R - W + v, o, Mt(s, 0.4 + O.carry * 0.6), "center", "top");
      }), H += O.width;
    }
    O.place === a && a > 0 && (e.text(".", H, R, o, s, "left", "top"), H += m);
  }
  return y;
}
function se(e, t, i, n, o, s) {
  const a = { x: 0, y: 0, width: e.width, height: e.height }, r = he(o, a, n), h = Math.max(0, s * (1 - n));
  e.drawRaster(t, 0, 0, 1 - q(n, 0.1, 0.8)), e.roundRect(r, h, { fill: c.off }), e.scoped((d) => {
    d.clipRound(r, h), d.drawRasterRect(t, o, r, 1 - q(n, 0, 0.45), "add"), d.drawRasterRect(i, a, r, q(n, 0.15, 0.8), "add");
  });
  const l = Mt(c.secondary, 1 - q(n, 0.55, 1));
  l > 0 && e.roundRect(r, h, { stroke: l, width: 1 });
}
function ni(e, t, i, n, o = "slide", s = 1) {
  const a = typeof o == "string" ? { kind: o } : o, r = F(n);
  if (e.clear(0), r <= 0) {
    e.drawRaster(t);
    return;
  }
  if (r >= 1 || a.kind === "none") {
    e.drawRaster(i);
    return;
  }
  const h = e.width, l = e.height, d = b(a.direction, s) < 0 ? -1 : 1, u = a.axis === "y", f = u ? l : h, m = (x) => Math.round(x * e.scale) / e.scale, M = (x, y) => {
    u ? e.drawRaster(x, 0, m(y)) : e.drawRaster(x, m(y), 0);
  }, w = a.origin ?? { x: h * 0.3, y: l * 0.3, width: h * 0.4, height: l * 0.4 };
  switch (a.kind) {
    case "slide":
      M(t, -d * f * r), M(i, d * f * (1 - r));
      return;
    case "cover": {
      e.drawRaster(t);
      const x = m(d * f * (1 - r));
      M(i, x);
      const y = d > 0 ? x : x + f;
      u ? e.hline(0, h, y, c.border) : e.vline(y, 0, l, c.border);
      return;
    }
    case "reveal": {
      e.drawRaster(i);
      const x = m(-d * f * r);
      M(t, x);
      const y = d > 0 ? x + f : x;
      u ? e.hline(0, h, y, c.border) : e.vline(y, 0, l, c.border);
      return;
    }
    case "fade":
      e.drawRaster(t, 0, 0, 1 - r), e.drawRaster(i, 0, 0, r, "add");
      return;
    case "zoom": {
      const x = { x: 0, y: 0, width: h, height: l }, y = (L) => ({ x: h * (1 - L) / 2, y: l * (1 - L) / 2, width: h * L, height: l * L });
      e.drawRasterRect(t, x, y(1 + 0.16 * r * d), 1 - q(r, 0, 0.7)), e.drawRasterRect(i, x, y(1 - 0.16 * (1 - r) * d), q(r, 0.3, 1), "add");
      return;
    }
    case "wipe": {
      const x = m(d > 0 ? f * (1 - r) : f * r), y = d > 0 ? { from: x, to: f } : { from: 0, to: x };
      e.drawRaster(t), e.scoped((L) => {
        L.clipRect(u ? { x: 0, y: y.from, width: h, height: y.to - y.from } : { x: y.from, y: 0, width: y.to - y.from, height: l }), L.drawRaster(i);
      }), u ? e.hline(0, h, x, c.strong) : e.vline(x, 0, l, c.strong);
      return;
    }
    case "iris": {
      const x = w.x + w.width / 2, y = w.y + w.height / 2, L = Math.max(Math.hypot(x, y), Math.hypot(h - x, y), Math.hypot(x, l - y), Math.hypot(h - x, l - y));
      e.drawRaster(t), e.scoped((H) => {
        H.clipCircle(x, y, L * r), H.drawRaster(i);
      }), e.circle(x, y, L * r, { stroke: c.strong, width: 1.5 });
      return;
    }
    case "dissolve":
      e.drawRaster(t), e.drawRasterDithered(i, r);
      return;
    case "expand":
      se(e, t, i, r, w, b(a.radius, 12));
      return;
    case "collapse":
      se(e, i, t, 1 - r, w, b(a.radius, 12));
      return;
    default:
      e.drawRaster(i);
  }
}
const ae = {
  none: 0,
  slide: 1,
  cover: 1,
  reveal: 1,
  fade: 1,
  zoom: 1.25,
  wipe: 1.1,
  iris: 1.4,
  dissolve: 1.6,
  expand: 2,
  collapse: 1.7
};
function oi(e, t) {
  const i = typeof e == "string" ? { kind: e } : e, n = i.kind in ae ? i.kind : "slide", o = i.duration ?? t * ae[n];
  return {
    ...i,
    kind: n,
    duration: Number.isFinite(o) ? Math.max(0, o) : 0,
    easing: i.easing ?? (n === "slide" || n === "fade" || n === "dissolve" ? U.inOutCubic : U.move)
  };
}
function si(e) {
  const t = e.kind === "expand" ? "collapse" : e.kind === "collapse" ? "expand" : e.kind === "cover" ? "reveal" : e.kind === "reveal" ? "cover" : e.kind, i = { ...e, kind: t };
  return e.direction !== void 0 && (i.direction = -e.direction), i;
}
class c1 {
  frame;
  screens;
  index = 0;
  runtime = null;
  started = 0;
  dirty = !0;
  running = !1;
  lastPaint = 0;
  interval;
  transitionMs;
  defaultTransition;
  clock;
  enteredAt = 0;
  /** Did the last paint read anything that had not settled? */
  moving = !1;
  history = [];
  onPaint;
  onSlowFrame;
  frameHandle = null;
  timerHandle = null;
  // Transition state. The two layers are allocated once and reused: a full
  // 576x288 raster at 2x supersampling is a 1152x576 canvas, and churning two
  // of those on every screen change is a lot of garbage for an animation the
  // wearer sees for a fifth of a second.
  fromLayer = null;
  toLayer = null;
  transition = null;
  /**
   * `off` makes all motion instant: values read during a paint report where
   * they are going, and screens change with a cut. Can be changed at any time.
   */
  motion;
  /** Painted frames per second, averaged. Shown in the dev preview. */
  fps = 0;
  /**
   * How many tiles changed on the last paint. Tracked whether or not glasses
   * are attached, so you can see the transport cost of a design decision while
   * you are still making it.
   */
  lastDirtyTiles = 0;
  diff = new Le();
  constructor(t) {
    if (t.screens.length === 0) throw new Error("Glyph: an app needs at least one screen.");
    this.screens = t.screens, this.frame = new He({
      width: Ct.width,
      height: Ct.height,
      supersample: t.supersample ?? 2,
      tileLayout: t.tileLayout ?? be,
      createCanvas: t.createCanvas,
      surface: t.surface,
      brightness: t.brightness
    }), t.font && this.frame.raster.useFont(t.font, t.fontMode ?? "auto"), this.interval = 1e3 / (t.fps ?? 20), this.transitionMs = t.transitionMs ?? 220, this.defaultTransition = t.transition ?? "slide", this.motion = t.motion ?? "full", this.clock = t.clock ?? (() => performance.now()), this.onPaint = t.onPaint, this.onSlowFrame = t.onSlowFrame;
  }
  get screen() {
    return this.screens[this.index];
  }
  get screenIndex() {
    return this.index;
  }
  get now() {
    return this.clock() - this.started;
  }
  /** Is one screen still giving way to another? */
  get isTransitioning() {
    return this.transition !== null;
  }
  /** How panels and tracks draw themselves. Changing it forces a repaint. */
  get surface() {
    return this.frame.raster.surface;
  }
  set surface(t) {
    this.frame.raster.surface = t, this.fromLayer && (this.fromLayer.surface = t), this.toLayer && (this.toLayer.surface = t), this.runtime?.invalidate(), this.diff.reset(), this.dirty = !0;
  }
  /** Global output scale, 0..1, applied at resolve. */
  get brightness() {
    return this.frame.raster.brightness;
  }
  set brightness(t) {
    this.frame.raster.brightness = t, this.runtime?.invalidate(), this.diff.reset(), this.dirty = !0;
  }
  /** Install a bitmap font set on this app's surface and its transition layers. */
  useFont(t, i = t ? "auto" : "canvas") {
    this.frame.raster.useFont(t, i), this.fromLayer?.useFont(t, i), this.toLayer?.useFont(t, i), this.runtime?.invalidate(), this.diff.reset(), this.dirty = !0;
  }
  /** Request a repaint on the next tick. */
  invalidate() {
    this.dirty = !0;
  }
  attachRuntime(t) {
    this.runtime = t, t?.invalidate(), this.dirty = !0;
  }
  /** What the transport is costing right now, if any is attached. */
  get transportStats() {
    return this.runtime?.isConnected ? this.runtime.stats : null;
  }
  /**
   * Show another screen, by position or by name. The second argument is a
   * direction (1 forwards, -1 back) or `{ direction, transition }`.
   */
  goto(t, i) {
    const n = typeof t == "number" ? (t % this.screens.length + this.screens.length) % this.screens.length : this.screens.findIndex((r) => r.name === t);
    if (n < 0 || n === this.index) return;
    const o = typeof i == "number" ? { direction: i } : i ?? {}, s = o.direction ?? (n > this.index ? 1 : -1), a = oi(
      o.transition ?? this.screens[n].transition ?? this.defaultTransition,
      this.transitionMs
    );
    if (a.kind !== "none" && a.duration > 0 && this.motion !== "off") {
      const r = this.ensureLayer("from");
      r.clear(0), r.drawRaster(this.frame.raster), this.ensureLayer("to"), this.transition = {
        tween: new St(0, a.duration, a.easing).to(1, this.now),
        direction: s,
        spec: a
      };
    } else
      this.transition = null;
    this.screen.onExit?.(this), this.index = n, this.enteredAt = this.now, this.screen.onEnter?.(this), this.dirty = !0;
  }
  /**
   * Go to a screen and remember where from, so `pop()` can come back. For
   * anything with depth — a list and the thing a row opens — rather than a
   * ring of pages.
   */
  push(t, i = {}) {
    const n = this.index;
    this.goto(t, { direction: 1, ...i }), this.index !== n && this.history.push({
      index: n,
      transition: i.transition ?? this.screen.transition ?? this.defaultTransition,
      direction: i.direction ?? 1
    });
  }
  /**
   * Go back to where the last `push()` came from, undoing its transition: a
   * screen that expanded out of a card collapses back into it. Returns false
   * if there is nowhere to go back to.
   */
  pop(t = {}) {
    const i = this.history.pop();
    if (!i) return !1;
    const n = typeof i.transition == "string" ? { kind: i.transition } : i.transition;
    return this.goto(i.index, { direction: -i.direction, transition: si(n), ...t }), !0;
  }
  /** How many `push()`es deep the app is. */
  get depth() {
    return this.history.length;
  }
  ensureLayer(t) {
    const i = t === "from" ? this.fromLayer : this.toLayer;
    if (i) return i;
    const n = this.frame.raster.layer();
    return t === "from" ? this.fromLayer = n : this.toLayer = n, n;
  }
  next() {
    this.goto(this.index + 1, 1);
  }
  previous() {
    this.goto(this.index - 1, -1);
  }
  handleInput(t) {
    if (t.type === "foreground-enter" && (this.runtime?.invalidate(), this.diff.reset()), this.screen.onInput?.(t, this) === !0) {
      this.dirty = !0;
      return;
    }
    t.type === "tap" || t.type === "scroll-down" ? this.next() : t.type === "scroll-up" ? this.previous() : t.type === "double-tap" && this.pop(), this.dirty = !0;
  }
  /** Paint one frame now, regardless of the dirty flag. */
  paint() {
    const t = performance.now(), i = this.now, n = (r) => ({
      g: r,
      now: i,
      age: i - this.enteredAt,
      screen: { x: 0, y: 0, ...Ct },
      safe: le,
      app: this
    });
    this.moving = We(() => {
      if (this.transition && this.fromLayer && this.toLayer) {
        const r = A(this.transition.tween.valueAt(i), 0, 1);
        this.toLayer.clear(0), this.screen.render(n(this.toLayer)), ni(this.frame.raster, this.fromLayer, this.toLayer, r, this.transition.spec, this.transition.direction), r >= 1 && (this.transition = null);
      } else
        this.frame.raster.clear(0), this.screen.render(n(this.frame.raster));
    }, this.motion === "off");
    const o = this.frame.toLevels(), s = this.frame.toFrame(o);
    this.lastDirtyTiles = this.diff.changed(s.tiles).length, this.onPaint?.(o, this), this.runtime?.isConnected && this.runtime.render(s).catch(() => {
    });
    const a = performance.now() - t;
    return this.onSlowFrame && a > this.interval && this.onSlowFrame({ screen: this.screen.name, ms: a, budgetMs: this.interval }, this), o;
  }
  /**
   * Arm the next tick.
   *
   * `requestAnimationFrame` is the right clock while the page is visible, and
   * no clock at all once it is not: browsers stop it for hidden pages. An Even
   * Hub app lives in a WebView on a phone that spends most of its life locked
   * in a pocket while the glasses are very much still being looked at, so a
   * hidden page falls back to a timer. Timers are throttled in the background
   * too — typically to about one a second — but a slow display beats a frozen
   * one.
   */
  schedule() {
    if (!this.running) return;
    typeof document < "u" && document.visibilityState === "hidden" || typeof requestAnimationFrame != "function" ? this.timerHandle = setTimeout(this.tick, this.interval) : this.frameHandle = requestAnimationFrame(this.tick);
  }
  cancelScheduled() {
    this.frameHandle !== null && cancelAnimationFrame(this.frameHandle), this.timerHandle !== null && clearTimeout(this.timerHandle), this.frameHandle = null, this.timerHandle = null;
  }
  /** The page was hidden or shown: move to the clock that works there. */
  onVisibility = () => {
    this.running && (this.cancelScheduled(), this.schedule());
  };
  tick = () => {
    if (this.frameHandle = null, this.timerHandle = null, !this.running) return;
    this.schedule();
    const t = performance.now();
    if (t - this.lastPaint < this.interval - 1) return;
    const i = this.screen.animated === !0 || this.transition !== null || this.moving;
    if (!this.dirty && !i) return;
    const n = t - this.lastPaint;
    this.lastPaint = t, this.fps = this.fps === 0 ? 1e3 / n : this.fps * 0.9 + 1e3 / n * 0.1, this.dirty = !1, this.paint();
  };
  start() {
    this.running || (this.running = !0, this.started = this.clock(), this.enteredAt = 0, this.lastPaint = performance.now() - this.interval, this.screen.onEnter?.(this), typeof document < "u" && document.addEventListener("visibilitychange", this.onVisibility), this.schedule());
  }
  stop() {
    this.running = !1, this.cancelScheduled(), typeof document < "u" && document.removeEventListener("visibilitychange", this.onVisibility);
  }
  /** Stop and release every canvas this app owns. */
  dispose() {
    this.stop(), this.fromLayer?.dispose(), this.toLayer?.dispose(), this.fromLayer = null, this.toLayer = null, this.transition = null, this.frame.dispose();
  }
}
class h1 {
  constructor(t, i) {
    this.total = t, this.visible = i;
  }
  total;
  visible;
  index = 0;
  offset = 0;
  move(t) {
    this.index = A(this.index + t, 0, Math.max(0, this.total - 1)), this.index < this.offset && (this.offset = this.index), this.index >= this.offset + this.visible && (this.offset = this.index - this.visible + 1);
  }
  setTotal(t) {
    this.total = t, this.index = A(this.index, 0, Math.max(0, t - 1)), this.offset = A(this.offset, 0, Math.max(0, t - this.visible));
  }
  /** Indices currently on screen. */
  window() {
    const t = [];
    for (let i = this.offset; i < Math.min(this.total, this.offset + this.visible); i++) t.push(i);
    return t;
  }
}
const Lt = (e, t, i) => Number.isFinite(e) ? Math.max(t, Math.min(i, e)) : t, rt = (e) => e.y + e.height / 2;
function ai(e, t, i, n = {}) {
  const o = n.gray ?? (n.selected ? c.max : c.secondary);
  e.roundRect(t, Math.min(t.height / 2, 8), Z(e) ? { stroke: o, width: 1 } : { fill: n.selected ? c.raised : c.surface, stroke: o, width: 1 }), e.textBox(i, { x: t.x + 5, y: t.y, width: Math.max(0, t.width - 10), height: t.height }, g.caption, o, { wrap: !1, hAlign: "center", vAlign: "middle" });
}
function l1(e, t, i, n = {}) {
  const o = typeof i == "number" ? i > 0 ? Math.min(1, i) : 0 : i ? 1 : 0, s = Math.min(t.height, t.width / 1.8), a = rt(t) - s / 2, r = n.disabled ? c.disabled : Math.round(c.secondary + (c.max - c.secondary) * o);
  e.roundRect({ x: t.x, y: a, width: t.width, height: s }, s / 2, { stroke: r, width: 1 });
  const h = Math.max(2, s - 6);
  e.circle(t.x + s / 2 + (t.width - s) * o, rt(t), h / 2, { fill: r });
}
function ri(e, t, i, n = {}) {
  const o = Math.min(t.width, t.height, 18), s = t.x + (t.width - o) / 2, a = rt(t) - o / 2, r = n.disabled ? c.disabled : i ? c.max : c.secondary;
  e.roundRect({ x: s, y: a, width: o, height: o }, 3, { stroke: r, width: 1 }), i && (e.line(s + o * 0.23, a + o * 0.52, s + o * 0.43, a + o * 0.73, { stroke: r, width: 2 }), e.line(s + o * 0.43, a + o * 0.73, s + o * 0.8, a + o * 0.28, { stroke: r, width: 2 }));
}
function ci(e, t, i) {
  const n = Math.max(2, Math.min(t.width, t.height) / 2 - 2);
  e.circle(t.x + t.width / 2, rt(t), n, { stroke: i ? c.max : c.secondary, width: 1 }), i && e.circle(t.x + t.width / 2, rt(t), Math.max(1, n * 0.48), { fill: c.max });
}
function hi(e, t, i, n = {}) {
  const o = Lt(i, 0, 1), s = rt(t);
  if (e.hline(t.x, t.x + t.width, s, c.border), n.steps && n.steps > 1 && n.steps <= 100)
    for (let a = 0; a < n.steps; a++) {
      const r = t.x + a * t.width / (n.steps - 1);
      e.vline(r, s - 3, s + 3, c.tertiary);
    }
  e.hline(t.x, t.x + t.width * o, s, c.max), e.circle(t.x + t.width * o, s, 4, { fill: c.max });
}
function d1(e, t, i, n) {
  const o = Math.min(32, Math.max(0, Math.floor(i)));
  if (!o) return;
  const s = Math.floor(Lt(n, 0, o - 1)), a = o === 1 ? 0 : (t.width - 12) / (o - 1), r = rt(t);
  o > 1 && e.hline(t.x + 6, t.x + t.width - 6, r, c.border);
  for (let h = 0; h < o; h++) {
    const l = t.x + 6 + a * h;
    e.circle(l, r, 5, h <= s ? { fill: c.max } : { fill: c.off, stroke: c.secondary, width: 1 });
  }
}
function f1(e, t, i, n) {
  if (!i.length) return;
  const o = t.width / i.length, s = Number.isFinite(n) ? n : -1;
  for (let a = 0; a < i.length; a++) {
    const r = t.x + a * o, h = Math.max(0, 1 - Math.abs(s - a));
    e.textBox(i[a], { x: r + 3, y: t.y, width: Math.max(0, o - 6), height: Math.max(0, t.height - 3) }, g.caption, Math.round(c.tertiary + (c.max - c.tertiary) * h), { wrap: !1, hAlign: "center", vAlign: "middle" });
  }
  s >= 0 && s <= i.length - 1 && e.hline(t.x + s * o + 4, t.x + s * o + o - 4, t.y + t.height - 1, c.max);
}
function u1(e, t, i, n) {
  e.roundRect(t, 7, { stroke: c.border, width: 1, ...Z(e) ? {} : { fill: c.surface } });
  const o = 9;
  n ? (e.textBox(i, { x: t.x + o, y: t.y + 3, width: Math.max(0, t.width - 2 * o), height: Math.max(0, t.height / 2) }, g.bodyStrong, c.max, { wrap: !1, vAlign: "middle" }), e.textBox(n, { x: t.x + o, y: t.y + t.height / 2, width: Math.max(0, t.width - 2 * o), height: Math.max(0, t.height / 2 - 3) }, g.caption, c.secondary, { wrap: !1, vAlign: "middle" })) : e.textBox(i, { x: t.x + o, y: t.y, width: Math.max(0, t.width - 2 * o), height: t.height }, g.bodyStrong, c.max, { wrap: !1, vAlign: "middle" });
}
function li(e, t, i, n = 8) {
  const o = Math.floor(Lt(n, 3, 24)), s = t.x + t.width / 2, a = rt(t), r = Math.max(2, Math.min(t.width, t.height) / 2 - 3), h = Math.floor(Lt(i, 0, 1) * o) % o;
  for (let l = 0; l < o; l++) {
    const d = l * 2 * Math.PI / o - Math.PI / 2, u = 4 + Math.round(11 * (1 - (h - l + o) % o / o));
    e.line(s + Math.cos(d) * r * 0.55, a + Math.sin(d) * r * 0.55, s + Math.cos(d) * r, a + Math.sin(d) * r, { stroke: u, width: 2 });
  }
}
function m1(e, t, i = 3) {
  const n = Math.floor(Lt(i, 1, 12)), o = 5, s = Math.max(1, Math.min(5, (t.height - o * (n - 1)) / n));
  for (let a = 0; a < n; a++) {
    const r = t.y + a * (s + o), h = a === n - 1 ? t.width * 0.65 : t.width;
    e.roundRect({ x: t.x, y: r, width: h, height: s }, s / 2, { fill: c.border });
  }
}
function M1(e, t, i) {
  const n = i > 99 ? "99+" : String(Math.max(0, Math.floor(i)));
  e.roundRect(t, t.height / 2, { stroke: c.max, width: 1 }), e.textBox(n, { x: t.x + 3, y: t.y, width: Math.max(0, t.width - 6), height: t.height }, g.caption, c.max, { hAlign: "center", vAlign: "middle", wrap: !1 });
}
const yt = { ...g.micro, tracking: 0, uppercase: !1 }, ue = { ...g.label, tracking: 0 }, zt = { ...g.numeral, size: 12, leading: 14 }, di = { 0: "N", 90: "E", 180: "S", 270: "W" };
function x1(e, t, i, n = {}) {
  const o = A(b(n.span, 90), 10, 360), s = Y(n.minorEvery, 5), a = Math.max(s, Y(n.labelEvery, 30)), r = At(b(i)), h = t.width / o, l = B(t), d = Math.round(C(t) - 7), u = d - 15, f = n.showValue !== !1;
  if (e.scoped((m) => {
    m.clipRect(t), m.hline(t.x, p(t), d, c.border);
    const M = Math.ceil((r - o / 2) / s), w = Math.floor((r + o / 2) / s);
    for (let x = M; x <= w && x - M < 720; x++) {
      const y = x * s, L = l + (y - r) * h, H = At(y), V = ie(H, a), k = ie(H, 10);
      if (m.vline(L, d - (V ? 8 : k ? 5 : 3), d, V ? c.secondary : c.disabled), V) {
        const R = di[Math.round(H)];
        m.text(
          R ?? String(Math.round(H)),
          L,
          u,
          R ? ue : yt,
          R ? c.max : c.secondary,
          "center",
          "middle"
        );
      }
    }
    if (n.bug !== void 0 && Number.isFinite(n.bug)) {
      const x = At(n.bug - r + 180) - 180, y = l + x * h;
      if (y > t.x + 6 && y < p(t) - 6)
        m.polygon(
          [
            { x: y - 5, y: d },
            { x: y - 5, y: d - 6 },
            { x: y - 2, y: d - 6 },
            { x: y, y: d - 3 },
            { x: y + 2, y: d - 6 },
            { x: y + 5, y: d - 6 },
            { x: y + 5, y: d }
          ],
          { fill: c.off, stroke: c.max, width: 1.2, join: "miter" }
        );
      else {
        const L = y <= t.x + 6 ? t.x + 1 : p(t) - 1, H = y <= t.x + 6 ? 1 : -1;
        m.polygon(
          [{ x: L, y: u }, { x: L + H * 6, y: u - 4 }, { x: L + H * 6, y: u + 4 }],
          { fill: c.strong }
        );
      }
    }
  }), e.polygon([{ x: l, y: d + 1 }, { x: l - 5, y: d + 7 }, { x: l + 5, y: d + 7 }], { fill: c.max }), f) {
    const m = { x: l - 24, y: t.height >= 42 ? t.y + 0.5 : u - 9, width: 48, height: 18 };
    e.roundRect(m, 3, { fill: c.off }), e.roundRect(m, 3, { stroke: c.max, width: 1 }), e.text(`${String(Math.round(r) % 360).padStart(3, "0")}°`, l, T(m), g.numeral, c.max, "center", "middle");
  }
}
function y1(e, t, i, n = {}) {
  const o = Y(n.step, 1), s = N(n.labelEvery, 5, 1, 1e3), a = A(b(n.visible, 20), 2, 200), r = t.height / a / o, h = b(i), l = T(t), d = (n.edge ?? "right") === "right", u = d ? Math.round(p(t)) - 1 : Math.round(t.x), f = d ? -1 : 1, m = n.format ?? ((V) => String(Math.round(V))), M = n.min ?? -1 / 0, w = n.max ?? 1 / 0;
  e.scoped((V) => {
    V.clipRect(t), V.vline(u, t.y, C(t), c.border);
    const k = Math.ceil((h - a / 2 * o) / o), R = Math.floor((h + a / 2 * o) / o);
    for (let v = k; v <= R && v - k < 400; v++) {
      const S = v * o;
      if (S < M || S > w) continue;
      const O = l - (S - h) * r, $ = (v % s + s) % s === 0;
      V.hline(u, u + f * ($ ? 8 : 4), O, $ ? c.secondary : c.disabled), $ && V.text(m(S), u + f * 12, O, zt, c.secondary, d ? "right" : "left", "middle");
    }
    if (n.bug !== void 0 && Number.isFinite(n.bug)) {
      const v = A(l - (n.bug - h) * r, t.y + 5, C(t) - 5);
      V.rect({ x: d ? u - 2 : u, y: v - 5, width: 3, height: 10 }, { fill: c.max });
    }
  });
  const x = { x: (d ? t.x : t.x + 7) + 0.5, y: l - 10, width: Math.max(0, t.width - 8), height: 20 };
  e.roundRect(x, 3, { fill: c.off }), e.roundRect(x, 3, { stroke: c.max, width: 1 });
  const y = d ? p(x) : x.x;
  e.polygon([{ x: y, y: l - 4 }, { x: y - f * 5, y: l }, { x: y, y: l + 4 }], { fill: c.max });
  const L = m(h), H = e.measure(L, g.numeral) <= x.width - 6 ? g.numeral : zt;
  e.text(L, B(x), l, H, c.max, "center", "middle");
}
function w1(e, t, i, n, o = {}) {
  const s = Y(o.step, 10), a = Y(o.pxPerDeg, t.height / 50), r = A(b(i), -90, 90), h = B(t), l = T(t), d = -b(n) * Math.PI / 180, u = Math.cos(d), f = Math.sin(d), m = (M, w) => ({ x: h + M * u - w * f, y: l + M * f + w * u });
  e.scoped((M) => {
    M.clipRect(t);
    const w = Math.hypot(t.width, t.height) / 2 / a, x = Math.ceil((r - w) / s), y = Math.floor((r + w) / s);
    for (let L = x; L <= y && L - x < 200; L++) {
      const H = L * s;
      if (Math.abs(H) > 90) continue;
      const V = (r - H) * a;
      if (H === 0) {
        const v = m(-t.width, V), S = m(t.width, V);
        M.line(v.x, v.y, S.x, S.y, { stroke: c.max, width: 1.5, cap: "butt" });
        continue;
      }
      const k = 16, R = 42;
      for (const v of [-1, 1]) {
        const S = m(v * k, V), O = m(v * R, V);
        M.line(S.x, S.y, O.x, O.y, { stroke: c.strong, width: 1.2, cap: "butt", dash: H < 0 ? [4, 3] : void 0 });
        const $ = m(v * R, V + (H > 0 ? 5 : -5));
        M.line(O.x, O.y, $.x, $.y, { stroke: c.strong, width: 1.2, cap: "butt" });
        const D = m(v * (R + 11), V);
        M.text(String(Math.abs(H)), D.x, D.y, yt, c.secondary, "center", "middle");
      }
    }
  }), e.polyline(
    [{ x: h - 22, y: l }, { x: h - 8, y: l }, { x: h, y: l + 6 }, { x: h + 8, y: l }, { x: h + 22, y: l }],
    { stroke: c.max, width: 2, join: "miter" }
  ), e.circle(h, l, 1.4, { fill: c.max });
}
function g1(e, t, i, n = 24, o = {}) {
  const s = Math.max(2, b(n, 24) / 2), a = o.gray ?? c.max, r = o.width ?? 1.5, h = o.style ?? "cross";
  if (h === "dot") {
    e.circle(t, i, s, { stroke: c.border, width: 1 }), e.circle(t, i, 1.6, { fill: a });
    return;
  }
  const l = s * 0.6, d = h === "circle" ? l : A(o.gap ?? s * 0.35, 0, s);
  h === "circle" && e.circle(t, i, l, { stroke: a, width: r });
  for (const [u, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
    e.line(t + u * d, i + f * d, t + u * s, i + f * s, { stroke: a, width: r, cap: "butt" });
  e.circle(t, i, 1.2, { fill: a });
}
function L1(e, t, i = {}) {
  const n = Math.max(2, Math.min(b(i.corner, 8), t.width / 2, t.height / 2)), s = { stroke: i.gray ?? (i.locked ? c.max : c.strong), width: i.locked ? 2 : 1.2, join: "miter", cap: "butt" }, a = t.x, r = t.y, h = p(t), l = C(t);
  if (e.polyline([{ x: a, y: r + n }, { x: a, y: r }, { x: a + n, y: r }], s), e.polyline([{ x: h - n, y: r }, { x: h, y: r }, { x: h, y: r + n }], s), e.polyline([{ x: h, y: l - n }, { x: h, y: l }, { x: h - n, y: l }], s), e.polyline([{ x: a + n, y: l }, { x: a, y: l }, { x: a, y: l - n }], s), i.locked) {
    const d = B(t), u = T(t), f = Math.min(5, t.width / 4, t.height / 4);
    e.line(d, r, d, r + f, s), e.line(d, l, d, l - f, s), e.line(a, u, a + f, u, s), e.line(h, u, h - f, u, s);
  }
  if (i.label) {
    const d = r >= 16;
    e.text(i.label, a, d ? r - 4 : l + 4, g.micro, i.locked ? c.max : c.secondary, "left", d ? "bottom" : "top");
  }
  i.detail && e.text(i.detail, h, l + 4, zt, c.tertiary, "right", "top");
}
function H1(e, t, i, n = {}) {
  const o = N(n.dots, 2, 1, 5), s = b(i), a = B(t), r = T(t), h = Math.max(0, t.width / 2 - 7);
  for (let f = 1; f <= o; f++)
    for (const m of [-1, 1]) e.circle(a + m * h * f / o, r, 2.2, { stroke: c.secondary, width: 1 });
  e.vline(a, t.y, C(t), c.secondary);
  const l = a + A(s, -1, 1) * h, d = Math.max(3, Math.min(t.height / 2, 7)), u = [{ x: l, y: r - d }, { x: l + d * 0.7, y: r }, { x: l, y: r + d }, { x: l - d * 0.7, y: r }];
  Math.abs(s) > 1 ? e.polygon(u, { fill: c.off, stroke: n.gray ?? c.max, width: 1.5 }) : e.polygon(u, { fill: n.gray ?? c.max });
}
function b1(e, t, i, n, o = {}) {
  const s = Math.max(0, b(n));
  if (!(s > 0)) return;
  const a = N(o.rings, 3, 1, 8), r = b(o.heading);
  for (let l = 1; l <= a; l++) {
    const d = l === a;
    e.circle(t, i, s * l / a, { stroke: d ? c.border : c.hairline, width: 1, dash: d ? void 0 : [2, 3] });
  }
  for (let l = 0; l < 360; l += 30) {
    const d = et(l - r), u = z(t, i, s - (l % 90 === 0 ? 5 : 3), d), f = z(t, i, s, d);
    e.line(u.x, u.y, f.x, f.y, { stroke: l % 90 === 0 ? c.secondary : c.border, width: 1, cap: "butt" });
  }
  const h = z(t, i, s - 12, et(-r));
  if (e.text("N", h.x, h.y, ue, c.secondary, "center", "middle"), o.sweep !== void 0 && Number.isFinite(o.sweep)) {
    const l = [15, 12, 10, 8, 6, 5, 4];
    for (let d = l.length - 1; d >= 0; d--) {
      const u = et(o.sweep - r - d * 4), f = z(t, i, s * 0.1, u), m = z(t, i, s - 1, u);
      e.line(f.x, f.y, m.x, m.y, { stroke: l[d], width: d === 0 ? 1.5 : 1, cap: "butt" });
    }
  }
  for (const l of o.blips ?? []) {
    if (!Number.isFinite(l.bearing) || !Number.isFinite(l.range)) continue;
    const d = z(t, i, s * F(l.range), et(l.bearing - r)), u = l.gray ?? c.max, f = l.kind ?? "dot";
    if (f === "square") e.rect({ x: d.x - 2.5, y: d.y - 2.5, width: 5, height: 5 }, { stroke: u, width: 1.2 });
    else if (f === "diamond")
      e.polygon([{ x: d.x, y: d.y - 4 }, { x: d.x + 3.5, y: d.y }, { x: d.x, y: d.y + 4 }, { x: d.x - 3.5, y: d.y }], { stroke: u, width: 1.2 });
    else if (f === "triangle") {
      const m = et(b(l.course) - r), M = z(d.x, d.y, 5, m), w = z(d.x, d.y, 4, m + 2.5), x = z(d.x, d.y, 4, m - 2.5);
      e.polygon([M, w, x], { fill: u });
    } else e.circle(d.x, d.y, 2.2, { fill: u });
    if (l.label) {
      const m = d.x > t + s * 0.45;
      e.text(l.label, d.x + (m ? -7 : 7), d.y - 6, g.micro, c.tertiary, m ? "right" : "left", "middle");
    }
  }
  e.polygon([{ x: t, y: i - 5 }, { x: t - 4, y: i + 4 }, { x: t + 4, y: i + 4 }], { fill: c.off, stroke: c.max, width: 1.2 }), o.rangeLabel && e.text(o.rangeLabel, t, i + s + 9, g.micro, c.tertiary, "center", "middle");
}
function V1(e, t, i, n, o, s = {}) {
  const a = Math.max(0, b(n));
  if (!(a > 0)) return;
  const r = o instanceof Date ? { hours: o.getHours(), minutes: o.getMinutes(), seconds: o.getSeconds() + o.getMilliseconds() / 1e3 } : o, h = b(r.hours) % 12, l = b(r.minutes), d = r.seconds === void 0 ? void 0 : b(r.seconds);
  e.circle(t, i, a, { stroke: c.border, width: 1 });
  const u = s.numerals === !0 && a >= 28;
  for (let m = 0; m < 12; m++) {
    const M = m % 3 === 0, w = et(m * 30);
    if (M && u) {
      const L = z(t, i, a - 9, w);
      e.text(String(m === 0 ? 12 : m), L.x, L.y, yt, c.secondary, "center", "middle");
      continue;
    }
    const x = z(t, i, a - (M ? 6 : 3), w), y = z(t, i, a - 1.5, w);
    e.line(x.x, x.y, y.x, y.y, { stroke: M ? c.secondary : c.disabled, width: M ? 1.5 : 1, cap: "butt" });
  }
  const f = (m, M, w, x, y = 0) => {
    const L = et(m), H = z(t, i, -a * y, L), V = z(t, i, a * M, L);
    e.line(H.x, H.y, V.x, V.y, { stroke: x, width: w });
  };
  f((h + l / 60) * 30, 0.5, 3, c.strong), f((l + (d ?? 0) / 60) * 6, 0.78, 2, c.max), d !== void 0 && s.seconds !== !1 && f(d * 6, 0.86, 1, c.secondary, 0.16), e.circle(t, i, 2.5, { fill: c.max }), e.circle(t, i, 1, { fill: c.off });
}
function p1(e, t, i, n = {}) {
  const o = N(n.segments, 12, 1, 64), s = F(i), a = F(n.hot ?? 0.8), r = n.vertical ?? t.height > t.width, h = Math.max(0, b(n.gap, 2)), d = ((r ? t.height : t.width) - h * (o - 1)) / o;
  if (!(d > 0)) return;
  const u = Math.round(s * o), f = n.peak === void 0 ? -1 : Math.ceil(F(n.peak) * o) - 1, m = Math.min(1.5, d / 2);
  for (let M = 0; M < o; M++) {
    const w = r ? { x: t.x, y: C(t) - (M + 1) * d - M * h, width: t.width, height: d } : { x: t.x + M * (d + h), y: t.y, width: d, height: t.height };
    M < u ? e.roundRect(w, m, { fill: (M + 1) / o > a ? c.max : c.primary }) : M === f ? e.roundRect(w, m, { fill: c.strong }) : Z(e) ? e.roundRect(w, m, { stroke: c.hairline, width: 1 }) : e.roundRect(w, m, { fill: c.sunken });
  }
}
function C1(e, t, i, n = {}) {
  const o = b(n.min, 0), s = b(n.max, 100), a = s - o > 0 ? s - o : 1, r = t.x + 5, h = p(t) - 5, l = Math.round(t.y + 10), d = (M) => r + (A(b(M, o), o, o + a) - o) / a * (h - r);
  for (const M of n.zones ?? []) {
    const w = d(M.from), x = d(M.to);
    e.rect({ x: Math.min(w, x), y: l - 1, width: Math.abs(x - w), height: 3 }, { fill: M.gray });
  }
  e.hline(r, h, l, c.border);
  const u = N(n.ticks, 5, 2, 50), f = N(n.minor, 4, 0, 20);
  for (let M = 0; M < u; M++) {
    const w = r + M / (u - 1) * (h - r);
    if (e.vline(w, l, l + 6, c.secondary), M < u - 1) {
      const x = r + (M + 1) / (u - 1) * (h - r);
      for (let y = 1; y < f; y++) e.vline(w + (x - w) * y / f, l, l + 3, c.disabled);
    }
    if (n.format) {
      const x = M === 0, y = M === u - 1;
      e.text(
        n.format(o + a * M / (u - 1)),
        x ? t.x : y ? p(t) : w,
        l + 9,
        yt,
        c.tertiary,
        x ? "left" : y ? "right" : "center",
        "top"
      );
    }
  }
  n.target !== void 0 && Number.isFinite(n.target) && e.rect({ x: d(n.target) - 1, y: l - 6, width: 2, height: 6 }, { fill: c.strong });
  const m = d(i);
  e.polygon([{ x: m, y: l - 1 }, { x: m - 4.5, y: l - 9 }, { x: m + 4.5, y: l - 9 }], { fill: c.max });
}
function k1(e, t, i, n = {}) {
  const o = b(n.min, 0), s = b(n.max, 100), a = s - o > 0 ? s - o : 1, r = Math.max(4, Math.min(12, t.width * 0.4)), h = { x: t.x, y: t.y, width: r, height: t.height }, l = { x: h.x + 2.5, y: h.y + 2.5, width: r - 5, height: Math.max(0, h.height - 5) }, d = (M) => C(l) - (A(b(M, o), o, o + a) - o) / a * l.height;
  Z(e) ? e.roundRect(h, r / 2, { stroke: c.border, width: 1 }) : e.roundRect(h, r / 2, { fill: c.sunken });
  const u = d(i), f = C(l) - u;
  f > 0.5 && e.roundRect({ x: l.x, y: u, width: l.width, height: f }, l.width / 2, { fill: c.max });
  const m = N(n.ticks, 5, 0, 30);
  for (let M = 0; M < m; M++) {
    const w = m === 1 ? 0.5 : M / (m - 1), x = C(l) - w * l.height;
    e.hline(p(h) + 3, p(h) + 7, x, c.disabled), n.format && e.text(n.format(o + a * w), p(h) + 10, x, yt, c.tertiary, "left", "middle");
  }
  if (n.target !== void 0 && Number.isFinite(n.target)) {
    const M = d(n.target);
    e.polygon([{ x: p(h) + 1, y: M }, { x: p(h) + 7, y: M - 4 }, { x: p(h) + 7, y: M + 4 }], { fill: c.strong });
  }
}
function v1(e, t, i, n, o, s = c.secondary) {
  const a = Math.max(0, b(n));
  e.hline(t, t + a, i, s), e.vline(t, i - 4, i + 1, s), e.vline(t + a - 1, i - 4, i + 1, s), e.text(o, t + a / 2, i - 5, yt, c.tertiary, "center", "bottom");
}
function me(e, t, i, n, o = 1) {
  e.roundRect(t, i, { fill: Z(e) ? c.off : c.surface }), e.roundRect(t, i, { stroke: n, width: o });
}
function fi(e, t) {
  Z(e) ? (e.roundRect({ x: t.x, y: t.y + 2, width: 2.5, height: Math.max(0, t.height - 4) }, 1.5, { fill: c.max }), e.roundRect(t, P.md, { stroke: c.hairline, width: 1 })) : e.roundRect(t, P.md, { fill: c.raised });
}
function ui(e, t, i, n = {}) {
  if (i.length === 0) return;
  const o = Math.max(0, b(n.gap, 8)), s = (t.width - o * (i.length - 1)) / i.length, a = n.primary ?? i.length - 1;
  i.forEach((r, h) => {
    Je(e, { x: t.x + h * (s + o), y: t.y, width: s, height: t.height }, r, {
      primary: h === a,
      focused: h === n.focused
    });
  });
}
function R1(e, t, i) {
  me(e, t, P.lg, c.secondary, 1.5);
  const n = 14, o = i.actions?.length ? 26 : 0;
  let s = t.x + n, a = t.y + n;
  if (i.icon && (I(e, i.icon, s + 9, a + 9, 18, c.max), s += 26), e.text(E(e.measure, i.title, g.title, p(t) - n - s), s, a + 9, g.title, c.max, "left", "middle"), a += 24, i.message) {
    const r = C(t) - n - (o ? o + 8 : 0) - a;
    r >= xt(g.body) && e.textBox(i.message, { x: t.x + n, y: a, width: t.width - n * 2, height: r }, g.body, c.secondary);
  }
  i.actions?.length && ui(
    e,
    { x: t.x + n, y: C(t) - n - o, width: t.width - n * 2, height: o },
    i.actions,
    { focused: i.focused, primary: i.primary }
  );
}
function O1(e, t, i = {}) {
  const n = A(b(i.height, t.height / 2), 24, t.height), o = { x: t.x + 0.5, y: C(t) - n, width: Math.max(0, t.width - 1), height: n + P.lg + 2 };
  e.scoped((a) => {
    a.clipRect(t), a.roundRect(o, P.lg, { fill: Z(e) ? c.off : c.surface }), a.roundRect(o, P.lg, { stroke: c.secondary, width: 1 });
  });
  let s = o.y + 6;
  return i.handle !== !1 && (e.roundRect({ x: B(t) - 14, y: s, width: 28, height: 3 }, 1.5, { fill: c.disabled }), s += 9), i.title && (e.text(i.title, t.x + 14, s + 7, g.label, c.secondary, "left", "middle"), e.hline(t.x + 14, p(t) - 14, s + 17, c.hairline), s += 22), { x: t.x + 14, y: s, width: Math.max(0, t.width - 28), height: Math.max(0, C(t) - 8 - s) };
}
function Z1(e, t, i, n = {}) {
  const o = Math.max(14, b(n.rowHeight, 26)), s = Math.max(1, Math.floor(t.height / o)), a = n.cursor ? n.cursor.index : n.selected ?? -1, r = Math.max(0, i.length - s), h = A(
    Math.round(b(n.cursor ? n.cursor.offset : n.offset, a - Math.floor(s / 2))),
    0,
    r
  ), l = i.length > s, d = t.width - (l ? 8 : 0), u = b(a, -1) - h;
  u > -0.5 && u < Math.min(s, i.length - h) - 0.5 && fi(e, { x: t.x, y: t.y + u * o, width: d, height: o - 2 });
  const f = Math.round(b(a, -1));
  for (let m = 0; m < s; m++) {
    const M = i[h + m];
    if (!M) break;
    const w = { x: t.x, y: t.y + m * o, width: d, height: o - 2 }, x = h + m === f, y = T(w), L = M.disabled ? c.disabled : x ? c.max : c.primary;
    let H = w.x + 10;
    M.icon && (I(e, M.icon, H + 7, y, 14, M.disabled ? c.disabled : x ? c.max : c.strong), H += 22);
    let V = p(w) - 10;
    M.chevron && (I(e, "chevron-right", V - 4, y, 11, c.disabled), V -= 14), M.checked && (I(e, "check", V - 6, y, 13, c.max), V -= 18), M.value && (e.text(M.value, V, y, g.caption, x ? c.primary : c.tertiary, "right", "middle"), V -= e.measure(M.value, g.caption) + 8), e.text(E(e.measure, M.label, g.body, V - H), H, y, g.body, L, "left", "middle");
  }
  return l && Ke(e, { x: p(t) - 3, y: t.y, width: 3, height: s * o - 2 }, h, s, i.length), s;
}
function S1(e, t, i, n = {}) {
  const o = n.pointer ?? "bottom", s = F(n.at ?? 0.5), a = 6, r = Math.min(P.md, t.width / 2, t.height / 2), h = n.gray ?? c.secondary, l = Z(e) ? c.off : c.surface;
  if (e.roundRect(t, r, { fill: l }), e.roundRect(t, r, { stroke: h, width: 1 }), o !== "none") {
    const u = (y, L) => L + A(y * s, r + a, Math.max(r + a, y - r - a));
    let f, m, M, w, x;
    if (o === "top" || o === "bottom") {
      const y = u(t.width, t.x), L = o === "top" ? t.y : C(t), H = o === "top" ? -1 : 1;
      f = { x: y - a, y: L }, m = { x: y + a, y: L }, M = { x: y, y: L + H * a }, w = { x: f.x, y: L - H * 1.5 }, x = { x: m.x, y: L - H * 1.5 };
    } else {
      const y = u(t.height, t.y), L = o === "left" ? t.x : p(t), H = o === "left" ? -1 : 1;
      f = { x: L, y: y - a }, m = { x: L, y: y + a }, M = { x: L + H * a, y }, w = { x: L - H * 1.5, y: f.y }, x = { x: L - H * 1.5, y: m.y };
    }
    e.polygon([w, f, M, m, x], { fill: l }), e.polyline([f, M, m], { stroke: h, width: 1, join: "miter" });
  }
  const d = { x: t.x + 9, y: t.y + 4, width: Math.max(0, t.width - 18), height: Math.max(0, t.height - 8) };
  n.title ? (e.text(E(e.measure, n.title, g.bodyStrong, d.width), d.x, d.y + 9, g.bodyStrong, c.max, "left", "middle"), e.textBox(i, { ...d, y: d.y + 19, height: Math.max(0, d.height - 19) }, g.caption, c.secondary)) : e.textBox(i, d, g.caption, c.primary, { vAlign: "middle" });
}
const mi = {
  info: { icon: "info", stroke: c.border, accent: c.secondary, width: 1 },
  success: { icon: "check-circle", stroke: c.border, accent: c.strong, width: 1 },
  warning: { icon: "alert-triangle", stroke: c.secondary, accent: c.max, width: 1 },
  error: { icon: "x-circle", stroke: c.max, accent: c.max, width: 1.5 }
};
function E1(e, t, i, n = {}) {
  const o = mi[n.kind ?? "info"];
  Z(e) || e.roundRect(t, P.sm, { fill: c.surface }), e.roundRect(t, P.sm, { stroke: o.stroke, width: o.width }), e.roundRect({ x: t.x + 3, y: t.y + 3, width: 2.5, height: Math.max(0, t.height - 6) }, 1.2, { fill: o.accent });
  const s = T(t);
  I(e, n.icon ?? o.icon, t.x + 19, s, 15, o.accent);
  const a = t.x + 33, r = p(t) - 10 - a;
  if (n.detail && t.height >= 34) {
    e.text(E(e.measure, i, g.bodyStrong, r), a, s - 8, g.bodyStrong, c.max, "left", "middle"), e.text(E(e.measure, n.detail, g.caption, r), a, s + 8, g.caption, c.secondary, "left", "middle");
    return;
  }
  const h = n.detail ? e.measure(n.detail, g.caption) + 10 : 0, l = !!n.detail && h < r * 0.5;
  e.text(E(e.measure, i, g.bodyStrong, r - (l ? h : 0)), a, s, g.bodyStrong, c.max, "left", "middle"), l && e.text(n.detail, p(t) - 10, s, g.caption, c.tertiary, "right", "middle");
}
function I1(e, t, i) {
  me(e, t, P.lg, c.secondary);
  const n = 12, o = t.x + n, s = Math.max(0, t.width - n * 2);
  let a = t.y + 9;
  if (i.app || i.icon || i.time) {
    let h = o;
    i.icon && (I(e, i.icon, h + 6, a + 6, 13, c.secondary), h += 18), i.app && e.text(i.app, h, a + 6, g.label, c.secondary, "left", "middle"), i.time && e.text(i.time, p(t) - n, a + 6, g.micro, c.tertiary, "right", "middle"), a += 17;
  }
  e.text(E(e.measure, i.title, g.bodyStrong, s), o, a + 9, g.bodyStrong, c.max, "left", "middle"), a += 20;
  const r = C(t) - 8 - a;
  i.body && r >= xt(g.caption) && e.textBox(i.body, { x: o, y: a, width: s, height: r }, g.caption, c.secondary);
}
function Mi(e, t, i, n, o = c.secondary, s = 12) {
  const a = s / 2;
  if (n === "tap" || n === "double-tap") {
    e.circle(t, i, a - 1, { stroke: o, width: 1 }), n === "tap" ? e.circle(t, i, 1.6, { fill: o }) : (e.circle(t - 2.2, i, 1.3, { fill: o }), e.circle(t + 2.2, i, 1.3, { fill: o }));
    return;
  }
  const r = n === "scroll-up" ? -1 : 1, h = i + r * (a - 1);
  e.line(t, i - r * (a - 1), t, h, { stroke: o, width: 1.4 }), e.polyline(
    [{ x: t - 3.5, y: h - r * 3.5 }, { x: t, y: h }, { x: t + 3.5, y: h - r * 3.5 }],
    { stroke: o, width: 1.4 }
  );
}
function T1(e, t, i, n = {}) {
  if (i.length === 0) return;
  const o = Math.max(0, b(n.gap, 14)), s = i.map((d) => 17 + e.measure(d.label, g.micro)), a = s.reduce((d, u) => d + u, 0) + o * (i.length - 1), r = n.align ?? "left";
  let h = r === "left" ? t.x : r === "right" ? p(t) - a : B(t) - a / 2;
  const l = T(t);
  i.forEach((d, u) => {
    Mi(e, h + 6, l, d.gesture, c.secondary), e.text(d.label, h + 17, l, g.micro, n.gray ?? c.tertiary, "left", "middle"), h += s[u] + o;
  });
}
const Ft = (e) => e.replace(/\s+/g, "").length;
function xi(e, t) {
  if (t <= 0) return 0;
  let i = 0;
  for (let n = 0; n < e.length; n++)
    if (/\s/.test(e[n]) || i++, i >= t) return n + 1;
  return e.length;
}
function A1(e, t, i, n = {}) {
  const o = n.style ?? g.title, s = xt(o), a = n.speaker ? 15 : 0, r = Math.max(1, Math.min(N(n.maxLines, 99, 1, 99), Math.floor((t.height - a) / s))), h = n.align ?? "left", l = i.trim(), d = n.interim ? `${l} ${n.interim}`.trim() : l;
  if (d === "") return;
  const u = Ot(e.measure, d, o, t.width), f = u.slice(-r), m = Ft(l);
  let M = Ft(u.slice(0, u.length - f.length).join(""));
  const w = C(t) - f.length * s;
  n.speaker && e.text(n.speaker, h === "center" ? B(t) : t.x, w - 4, g.label, c.secondary, h, "bottom"), f.forEach((x, y) => {
    const L = f.length - 1 - y, H = L === 0 ? c.max : L === 1 ? c.primary : c.secondary, V = Ft(x), k = A(m - M, 0, V);
    M += V;
    const R = h === "center" ? B(t) - e.measure(x, o) / 2 : t.x, v = w + y * s + s / 2;
    if (k >= V) {
      e.text(x, R, v, o, H, "left", "middle");
      return;
    }
    const S = xi(x, k), O = x.slice(0, S);
    O && e.text(O, R, v, o, H, "left", "middle"), e.text(x.slice(S), R + e.measure(O, o), v, o, c.tertiary, "left", "middle");
  });
}
function F1(e, t, i, n, o = {}) {
  const s = o.style ?? g.title, a = xt(s), r = Ot(e.measure, i, s, t.width), h = A(b(n), 0, Math.max(0, r.length - 1)), l = Math.round(h), d = t.y + t.height * F(o.anchor ?? 0.4), u = o.align ?? "left";
  return e.scoped((f) => {
    f.clipRect(t), r.forEach((m, M) => {
      const w = d + (M - h) * a;
      if (w < t.y - a || w > C(t) + a) return;
      const x = M === l ? c.max : M < l ? c.disabled : M - l === 1 ? c.primary : c.secondary;
      f.text(m, u === "center" ? B(t) : t.x, w, s, x, u, "middle");
    });
  }), r.length;
}
function P1(e, t, i, n, o = {}) {
  const s = B(t), a = T(t) - (o.detail ? 16 : 9), r = (b(n) / 900 % 1 + 1) % 1;
  li(e, { x: s - 13, y: a - 13, width: 26, height: 26 }, r), e.text(E(e.measure, i, g.bodyStrong, t.width), s, a + 27, g.bodyStrong, c.primary, "center", "middle"), o.detail && e.text(E(e.measure, o.detail, g.caption, t.width), s, a + 44, g.caption, c.tertiary, "center", "middle");
}
function N1(e, t, i, n = {}) {
  const o = t.height / 2;
  Z(e) ? e.roundRect(t, o, { stroke: c.hairline, width: 1 }) : e.roundRect(t, o, { fill: c.sunken });
  const s = Y(n.period, 1400), a = (b(i) % s + s) % s / s, r = t.width * 0.3;
  e.scoped((h) => {
    h.clipRound(t, o), h.roundRect({ x: t.x - r + (t.width + r) * a, y: t.y, width: r, height: t.height }, o, { fill: n.gray ?? c.max });
  });
}
function z1(e, t, i, n, o, s, a = {}) {
  const r = Math.max(8, b(n, 20)), h = a.state ?? "listening", l = r * 0.5, d = b(s);
  if (h === "listening") {
    const u = F(o);
    for (let f = 0; f < 3; f++) {
      const m = ((d / 1300 + f / 3) % 1 + 1) % 1, M = Math.round((10 - 7 * m) * (0.45 + 0.55 * u));
      M >= 3 && e.circle(t, i, l + (r - l) * m, { stroke: M, width: 1 });
    }
  } else if (h === "processing") {
    const u = d / 500 % (Math.PI * 2);
    e.arc(t, i, r * 0.78, u, u + 1.7, { stroke: c.strong, width: 1.5 });
  }
  e.circle(t, i, l, { fill: c.off }), e.circle(t, i, l, { stroke: h === "idle" ? c.border : c.max, width: 1.5 }), I(e, "mic", t, i, l * 1.25, h === "idle" ? c.disabled : c.max);
}
const _ = { ...g.numeral, size: 12, leading: 14 }, vt = { ...g.micro, size: 8 }, $t = { ...g.micro, tracking: 0 };
function $1(e, t, i, n = {}) {
  const o = t.y + Math.min(t.height, 22) / 2;
  let s = t.x;
  n.back && (I(e, "chevron-left", s + 5, o, 13, c.secondary), s += 16), n.icon && (I(e, n.icon, s + 8, o, 15, c.strong), s += 22);
  const a = n.accessory ? e.measure(n.accessory, g.micro) + 10 : 0, r = p(t) - a - s, h = E(e.measure, i, g.title, r);
  if (e.text(h, s, o, g.title, c.max, "left", "middle"), n.subtitle) {
    const l = s + e.measure(h, g.title) + 9;
    p(t) - a - l > 24 && e.text(E(e.measure, n.subtitle, g.caption, p(t) - a - l), l, o + 2, g.caption, c.tertiary, "left", "middle");
  }
  n.accessory && e.text(n.accessory, p(t), o, g.micro, c.secondary, "right", "middle"), e.hline(t.x, p(t), C(t) - 1, c.hairline);
}
function B1(e, t, i = {}) {
  Dt(e, t, i.selected ? { stroke: c.max, strokeWidth: 1.5 } : {});
  let n = t.y + G.md;
  if (i.title || i.icon || i.accessory) {
    let o = t.x + G.md;
    const s = n + 8;
    i.icon && (I(e, i.icon, o + 8, s + (i.subtitle ? 7 : 0), 16, i.selected ? c.max : c.strong), o += 24);
    const a = i.accessory ? e.measure(i.accessory, g.micro) + 8 : 0;
    i.title && e.text(E(e.measure, i.title, g.bodyStrong, p(t) - G.md - a - o), o, s, g.bodyStrong, c.max, "left", "middle"), i.accessory && e.text(i.accessory, p(t) - G.md, s, g.micro, c.tertiary, "right", "middle"), i.subtitle && (e.text(E(e.measure, i.subtitle, g.caption, p(t) - G.md - o), o, s + 15, g.caption, c.tertiary, "left", "middle"), n += 15), n += 22;
  }
  return { x: t.x + G.md, y: n, width: Math.max(0, t.width - G.md * 2), height: Math.max(0, C(t) - G.md - n) };
}
function W1(e, t, i, n = {}) {
  if (i.length === 0) return;
  const o = N(n.columns, 2, 1, 6), s = Math.ceil(i.length / o), a = t.width / o, r = t.height / s;
  i.forEach((h, l) => {
    const d = l % o, u = Math.floor(l / o), f = t.x + d * a, m = t.y + u * r;
    d > 0 && e.vline(f, m + 3, m + r - 3, c.hairline), u > 0 && d === 0 && e.hline(t.x, p(t), m, c.hairline);
    const M = d > 0 ? 10 : 0;
    Xe(e, { x: f + M, y: m + Math.max(3, (r - 28) / 2), width: a - M - 4 }, h.label, h.value);
  });
}
function yi(e, t, i, n, o = 3.5) {
  const s = Math.max(1.5, b(o, 3.5));
  n === "online" ? e.circle(t, i, s, { fill: c.max }) : n === "busy" ? (e.circle(t, i, s, { fill: c.max }), e.rect({ x: t - s + 1.3, y: i - 0.75, width: Math.max(0, s * 2 - 2.6), height: 1.5 }, { fill: c.off })) : e.circle(t, i, s - 0.6, { stroke: n === "away" ? c.strong : c.disabled, width: 1.3 });
}
function wi(e, t, i, n, o = {}) {
  const s = Math.max(4, b(n, 12));
  if (Z(e) || e.circle(t, i, s, { fill: c.raised }), e.circle(t, i, s, { stroke: o.selected ? c.max : c.border, width: o.selected ? 1.5 : 1 }), o.icon) I(e, o.icon, t, i, s * 1.1, c.strong);
  else {
    const a = (o.initials ?? "?").trim().slice(0, 2).toUpperCase(), r = s >= 13 ? g.bodyStrong : s >= 9 ? { ...g.label, tracking: 0 } : { ...vt, tracking: 0 };
    e.text(a, t, i + 0.5, r, o.selected ? c.max : c.primary, "center", "middle");
  }
  if (o.presence) {
    const a = t + s * 0.71, r = i + s * 0.71;
    e.circle(a, r, 5, { fill: c.off }), yi(e, a, r, o.presence, 3.2);
  }
}
function G1(e, t, i, n, o, s = {}) {
  const a = N(s.max, 3, 1, 12), r = Math.max(4, b(n, 10)), h = o.slice(0, a), l = o.length - h.length, d = l > 0 ? [...h, `+${l}`] : h, u = r * 1.7 + 1;
  return d.forEach((f, m) => {
    const M = t + r + m * u;
    e.circle(M, i, r + 1.5, { fill: c.off }), wi(e, M, i, r, { initials: f });
  }), d.length ? (d.length - 1) * u + r * 2 : 0;
}
function j1(e, t, i, n = {}) {
  const o = n.from === "me", s = n.style ?? g.caption, a = xt(s), r = 9, h = 5, l = Math.max(40, t.width * 0.84), d = Ot(e.measure, i, s, l - r * 2), u = d.reduce((L, H) => Math.max(L, e.measure(H, s)), 0), f = Math.min(l, Math.max(28, u + r * 2)), m = d.length * a + h * 2;
  let M = t.y;
  n.name && (e.text(n.name, o ? p(t) : t.x, M + 5, g.micro, c.tertiary, o ? "right" : "left", "middle"), M += 12);
  const w = o ? p(t) - f : t.x, x = o ? [9, 9, 2, 9] : [9, 9, 9, 2], y = { x: w, y: M, width: f, height: m };
  return Z(e) ? e.roundRect(y, x, { stroke: o ? c.strong : c.border, width: 1 }) : e.roundRect(y, x, { fill: o ? c.raised : c.surface }), d.forEach((L, H) => {
    e.text(L, w + r, M + h + H * a + a / 2, s, o ? c.max : c.primary, "left", "middle");
  }), n.time && e.text(n.time, o ? w - 6 : w + f + 6, M + m - 7, vt, c.tertiary, o ? "right" : "left", "middle"), M + m - t.y;
}
function D1(e, t, i, n, o = {}) {
  if (i.length === 0) return 0;
  const s = Math.max(12, b(o.rowHeight, 20)), a = o.header === !1 ? 0 : 18, r = 6, h = i.reduce((x, y) => x + (y.width !== void 0 ? Math.max(0, b(y.width)) : 0), 0), l = i.reduce((x, y) => x + (y.width === void 0 ? Y(y.weight, 1) : 0), 0), d = Math.max(0, t.width - h), u = i.map((x) => x.width !== void 0 ? Math.max(0, b(x.width)) : d * Y(x.weight, 1) / (l || 1)), f = [];
  u.reduce((x, y) => (f.push(x), x + y), t.x);
  const m = (x) => {
    const y = i[x].align ?? (i[x].numeric ? "right" : "left");
    return { x: y === "left" ? f[x] + r : y === "right" ? f[x] + u[x] - r : f[x] + u[x] / 2, align: y };
  };
  a && (i.forEach((x, y) => {
    const { x: L, align: H } = m(y);
    e.text(E(e.measure, x.label, g.micro, u[y] - r * 2), L, t.y + 7, g.micro, c.tertiary, H, "middle");
  }), e.hline(t.x, p(t), t.y + a - 3, c.hairline));
  const M = Math.max(0, Math.floor((t.height - a) / s)), w = N(o.offset, 0, 0, Math.max(0, n.length - M));
  for (let x = 0; x < M; x++) {
    const y = n[w + x];
    if (!y) break;
    const L = t.y + a + x * s, H = w + x === o.selected;
    H ? Z(e) ? e.roundRect({ x: t.x, y: L + 3, width: 2.5, height: Math.max(0, s - 6) }, 1.2, { fill: c.max }) : e.roundRect({ x: t.x, y: L, width: t.width, height: s }, P.xs, { fill: c.raised }) : o.dividers && x > 0 && e.hline(t.x, p(t), L, c.hairline), i.forEach((V, k) => {
      const { x: R, align: v } = m(k), S = V.numeric ? _ : g.caption, O = H ? c.max : k === 0 ? c.primary : c.secondary;
      e.text(E(e.measure, y[k] ?? "", S, u[k] - r * 2), R, L + s / 2, S, O, v, "middle");
    });
  }
  return M;
}
function q1(e, t, i, n = {}) {
  if (i.length === 0) return 0;
  const o = i.some((d) => d.detail), s = Math.max(16, b(n.rowHeight, o ? 32 : 22)), a = i.reduce((d, u) => Math.max(d, u.time ? e.measure(u.time, _) : 0), 0), r = Math.round(t.x + (a ? a + 10 : 5)) + 0.5, h = r + 12, l = Math.min(i.length, Math.max(1, Math.floor(t.height / s)));
  for (let d = 0; d < l; d++) {
    const u = i[d], f = u.state ?? "upcoming", m = t.y + d * s + 9;
    if (d < l - 1) {
      const x = f === "done";
      e.line(r, m + 6, r, m + s - 6, {
        stroke: x ? c.secondary : c.border,
        width: 1,
        cap: "butt",
        dash: x ? void 0 : [2, 3]
      });
    }
    f === "done" ? e.circle(r, m, 3, { fill: c.strong }) : f === "current" ? (e.circle(r, m, 5, { stroke: c.max, width: 1.5 }), e.circle(r, m, 2, { fill: c.max })) : e.circle(r, m, 3, { stroke: c.tertiary, width: 1 }), u.time && e.text(u.time, r - 9, m, _, f === "current" ? c.max : c.tertiary, "right", "middle");
    const M = f === "current" ? g.bodyStrong : g.body, w = f === "current" ? c.max : f === "done" ? c.tertiary : c.primary;
    e.text(E(e.measure, u.title, M, p(t) - h), h, m, M, w, "left", "middle"), u.detail && s >= 28 && e.text(E(e.measure, u.detail, g.caption, p(t) - h), h, m + 14, g.caption, c.tertiary, "left", "middle");
  }
  return l;
}
function Y1(e, t, i, n, o = {}) {
  const s = Math.round(b(i, 2e3)), a = N(n, 1, 1, 12), r = o.weekStart ?? 1, h = o.weekdays ?? (r === 1 ? ["M", "T", "W", "T", "F", "S", "S"] : ["S", "M", "T", "W", "T", "F", "S"]), l = (new Date(s, a - 1, 1).getDay() - r + 7) % 7, d = new Date(s, a, 0).getDate(), u = Math.ceil((l + d) / 7);
  let f = t.y;
  o.title && (e.text(o.title, t.x, f + 6, g.label, c.secondary, "left", "middle"), f += 17);
  const m = 12, M = t.width / 7, w = (C(t) - f - m) / u;
  if (!(w > 0)) return;
  h.slice(0, 7).forEach((H, V) => {
    e.text(H, t.x + (V + 0.5) * M, f + 5, $t, c.tertiary, "center", "middle");
  });
  const x = new Set(o.marked ?? []), y = Math.min(M - 2, 20), L = Math.min(w - 1, 15);
  for (let H = 1; H <= d; H++) {
    const V = l + H - 1, k = V % 7, R = t.x + (k + 0.5) * M, v = f + m + (Math.floor(V / 7) + 0.5) * w, S = (k + r) % 7, O = S === 0 || S === 6, $ = { x: R - y / 2, y: v - L / 2, width: y, height: L };
    if (H === o.today) {
      e.roundRect($, 4, { fill: c.max }), e.text(String(H), R, v, _, c.off, "center", "middle");
      continue;
    }
    H === o.selected && e.roundRect($, 4, { stroke: c.max, width: 1 }), e.text(String(H), R, v, _, H === o.selected ? c.max : O ? c.tertiary : c.primary, "center", "middle"), x.has(H) && e.circle(R, v + L / 2 - 0.5, 1.1, { fill: c.strong });
  }
}
function X1(e, t, i, n = {}) {
  const o = i.length;
  if (o === 0) return;
  const s = t.x + 6, a = p(t) - 6, r = Math.round(t.y + 11) + 0.5, h = A(b(n.current), 0, o - 1), l = (x) => o === 1 ? (s + a) / 2 : s + x / (o - 1) * (a - s), d = Math.abs(h - Math.round(h)) < 1e-3;
  if (e.line(s, r, a, r, { stroke: c.border, width: 1, dash: [2, 3], cap: "butt" }), h > 0 && e.line(s, r, l(h), r, { stroke: c.strong, width: 2, cap: "butt" }), i.forEach((x, y) => {
    const L = l(y);
    d && y === Math.round(h) ? (e.circle(L, r, 5.5, { fill: c.off }), e.circle(L, r, 5, { stroke: c.max, width: 1.5 }), e.circle(L, r, 2, { fill: c.max })) : y < h ? e.circle(L, r, 3, { fill: c.strong }) : (e.circle(L, r, 3, { fill: c.off }), e.circle(L, r, 3, { stroke: c.secondary, width: 1 }));
  }), !d) {
    const x = l(h);
    e.polygon([{ x, y: r - 3 }, { x: x - 4.5, y: r - 10 }, { x: x + 4.5, y: r - 10 }], { fill: c.max });
  }
  const u = Math.min(o - 1, Math.ceil(h - 1e-3)), f = (x) => x === u ? c.max : x < h ? c.tertiary : c.secondary, m = (x, y, L, H) => {
    e.text(H, y, r + 12, g.caption, f(x), L, "top");
    const V = i[x].time;
    V && e.text(V, y, r + 26, _, x === u ? c.primary : c.tertiary, L, "top");
  };
  if (n.labels === "all") {
    const x = o > 1 ? (a - s) / (o - 1) - 4 : t.width;
    i.forEach((y, L) => {
      const H = E(e.measure, y.name, g.caption, x);
      L === 0 ? m(L, t.x, "left", H) : L === o - 1 ? m(L, p(t), "right", H) : m(L, l(L), "center", H);
    });
    return;
  }
  const M = E(e.measure, i[0].name, g.caption, t.width * 0.4);
  m(0, t.x, "left", M);
  const w = o > 1 ? E(e.measure, i[o - 1].name, g.caption, t.width * 0.4) : "";
  if (o > 1 && m(o - 1, p(t), "right", w), u > 0 && u < o - 1) {
    const x = t.x + e.measure(M, g.caption) + 10, y = p(t) - e.measure(w, g.caption) - 10;
    if (y - x > 24) {
      const L = E(e.measure, i[u].name, g.caption, y - x), H = e.measure(L, g.caption) / 2;
      m(u, A(l(u), x + H, y - H), "center", L);
    }
  }
}
function _1(e, t, i, n, o = {}) {
  const s = N(o.max, 5, 1, 10), a = Y(o.size, 12), r = Math.max(0, b(o.gap, 3)), h = A(b(n), 0, s);
  for (let l = 0; l < s; l++) {
    const d = t + a / 2 + l * (a + r), u = i + a * 0.04, f = A(h - l, 0, 1);
    f > 0 && e.scoped((m) => {
      m.clipRect({ x: d - a / 2, y: i - a / 2 - 1, width: a * f, height: a + 2 }), m.star(d, u, a / 2, a * 0.21, 5, 0, { fill: c.max });
    }), e.star(d, u, a / 2, a * 0.21, 5, 0, { stroke: f >= 1 ? c.max : c.secondary, width: 1, join: "miter" });
  }
  return s * a + (s - 1) * r;
}
function U1(e, t, i) {
  if (i.length === 0) return;
  const n = g.caption, o = 14, s = T(t), a = i.map((u) => e.measure(u, n)), r = e.measure("…", n) + o;
  let h = i.length - 1, l = a[h];
  for (; h > 0; ) {
    const u = l + o + a[h - 1];
    if (u + (h - 1 > 0 ? r : 0) > t.width) break;
    l = u, h--;
  }
  let d = t.x;
  h > 0 && (e.text("…", d, s, n, c.tertiary, "left", "middle"), d += e.measure("…", n), I(e, "chevron-right", d + o / 2, s, 9, c.disabled), d += o);
  for (let u = h; u < i.length; u++) {
    const f = u === i.length - 1, m = f ? E(e.measure, i[u], n, Math.max(0, p(t) - d)) : i[u];
    e.text(m, d, s, n, f ? c.max : c.tertiary, "left", "middle"), d += a[u], f || (I(e, "chevron-right", d + o / 2, s, 9, c.disabled), d += o);
  }
}
function Q1(e, t, i, n) {
  const o = N(n, 1, 1, 99999), s = N(i, 1, 1, o), a = B(t), r = T(t), h = `${s} / ${o}`, l = e.measure(h, g.numeral);
  e.text(h, a, r, g.numeral, c.primary, "center", "middle"), I(e, "chevron-left", a - l / 2 - 12, r, 12, s > 1 ? c.strong : c.border), I(e, "chevron-right", a + l / 2 + 12, r, 12, s < o ? c.strong : c.border);
}
function K1(e, t, i, n = {}) {
  if (i.length === 0) return 0;
  const o = Y(n.height, 20), s = Math.max(0, b(n.gap, 6)), a = new Set(typeof n.selected == "number" ? [n.selected] : n.selected ?? []);
  let r = t.x, h = t.y, l = 0;
  return i.forEach((d, u) => {
    const f = Math.min(t.width, e.measure(d, g.caption) + 18);
    r > t.x && r + f > p(t) + 0.5 && (r = t.x, h += o + s), !(h + o > C(t) + 0.5) && (ai(e, { x: r, y: h, width: f, height: o }, d, { selected: a.has(u) }), l = h + o - t.y, r += f + s);
  }), l;
}
function J1(e, t, i, n = {}) {
  const o = n.direction === "column", s = Math.max(0, b(n.gap, o ? 13 : 12));
  let a = t.x, r = o ? t.y + 5 : T(t);
  for (const h of i) {
    const l = h.gray ?? c.max, d = h.marker ?? "line";
    d === "dot" ? e.circle(a + 5, r, 2.5, { fill: l }) : d === "square" ? e.rect({ x: a + 1.5, y: r - 3.5, width: 7, height: 7 }, { fill: l }) : e.line(a, r, a + 10, r, { stroke: l, width: 1.5, dash: h.dash, cap: "butt" }), e.text(h.label, a + 15, r, g.micro, c.tertiary, "left", "middle"), o ? r += s : a += 15 + e.measure(h.label, g.micro) + s;
  }
}
function to(e, t, i, n, o = {}) {
  const s = b(n), a = o.text ?? (o.format ? o.format(s) : `${Math.abs(s).toFixed(1)}%`), r = s > 0 ? c.max : s < 0 ? c.secondary : c.tertiary;
  return s !== 0 ? je(e, s > 0 ? "caret-up" : "caret-down", t + 5, i, 12, r) : e.rect({ x: t + 2, y: i - 0.75, width: 6, height: 1.5 }, { fill: r }), e.text(a, t + 13, i, _, r, "left", "middle"), 13 + e.measure(a, _);
}
function eo(e, t, i, n, o = {}) {
  const s = Y(o.height, 16), a = Math.max(s, e.measure(n, $t) + 10), r = { x: t, y: i - s / 2, width: a, height: s };
  return Z(e) || e.roundRect(r, 3, { fill: c.surface }), e.roundRect(r, 3, { stroke: c.border, width: 1 }), e.hline(t + 2, t + a - 2, i + s / 2 + 1, c.hairline), e.text(n, t + a / 2, i, $t, c.secondary, "center", "middle"), a;
}
function Bt(e) {
  const t = Math.max(0, Math.floor(b(e))), i = Math.floor(t / 3600), n = Math.floor(t % 3600 / 60), o = String(t % 60).padStart(2, "0");
  return i > 0 ? `${i}:${String(n).padStart(2, "0")}:${o}` : `${n}:${o}`;
}
function io(e, t, i) {
  let n = t.y;
  e.text(E(e.measure, i.title, g.bodyStrong, t.width), t.x, n + 8, g.bodyStrong, c.max, "left", "middle"), n += 17, i.artist && (e.text(E(e.measure, i.artist, g.caption, t.width), t.x, n + 6, g.caption, c.tertiary, "left", "middle"), n += 15);
  const o = Math.max(0, b(i.duration)), s = A(b(i.position), 0, o), a = Bt(s), r = o > 0 ? `-${Bt(o - s)}` : "--:--", h = n + 9, l = e.measure(a, _), d = e.measure(r, _);
  e.text(a, t.x, h, _, c.secondary, "left", "middle"), e.text(r, p(t), h, _, c.tertiary, "right", "middle");
  const u = t.width - l - d - 16;
  if (u > 8 && _e(e, { x: t.x + l + 8, y: h - 2, width: u, height: 4 }, o > 0 ? s / o : 0), C(t) - h >= 34) {
    const f = B(t), m = h + 24;
    I(e, "skip-back", f - 36, m, 14, c.secondary), e.circle(f, m, 13, { stroke: c.border, width: 1 }), I(e, i.playing ? "pause" : "play", f + (i.playing ? 0 : 1), m, 14, c.max), I(e, "skip-forward", f + 36, m, 14, c.secondary);
  }
}
function no(e, t, i, n = {}) {
  if (i.length === 0) return;
  const o = Y(n.barWidth, 2), s = Math.max(0, b(n.gap, 1)), a = Math.max(1, Math.floor((t.width + s) / (o + s))), r = n.progress === void 0 ? a : Math.round(F(n.progress) * a), h = n.mirrored !== !1;
  for (let l = 0; l < a; l++) {
    const d = Math.floor(l * i.length / a), u = Math.max(d + 1, Math.floor((l + 1) * i.length / a));
    let f = 0;
    for (let M = d; M < u && M < i.length; M++) f = Math.max(f, F(Math.abs(i[M])));
    const m = Math.max(1, f * t.height);
    e.rect(
      { x: t.x + l * (o + s), y: h ? T(t) - m / 2 : C(t) - m, width: o, height: m },
      { fill: l < r ? c.max : c.disabled }
    );
  }
}
function oo(e, t, i, n = {}) {
  const o = i.length;
  if (o === 0) return;
  const s = N(n.segments, 8, 1, 32), a = Math.max(0, b(n.gap, 2)), r = (t.width - a * (o - 1)) / o, h = (t.height - (s - 1)) / s;
  !(r > 0) || !(h > 0) || i.forEach((l, d) => {
    const u = t.x + d * (r + a), f = Math.round(F(l) * s);
    for (let M = 0; M < s; M++) {
      const w = C(t) - (M + 1) * h - M;
      M < f ? e.rect({ x: u, y: w, width: r, height: h }, { fill: M === f - 1 ? c.max : c.secondary }) : Z(e) || e.rect({ x: u, y: w, width: r, height: h }, { fill: c.sunken });
    }
    f === 0 && e.rect({ x: u, y: C(t) - 1, width: r, height: 1 }, { fill: c.border });
    const m = n.peaks?.[d];
    m !== void 0 && Number.isFinite(m) && e.rect({ x: u, y: C(t) - F(m) * t.height, width: r, height: 1 }, { fill: c.strong });
  });
}
function so(e, t, i, n, o, s, a = {}) {
  const r = Math.max(0, b(s)), h = A(b(o), 0, r), l = Y(a.width, 5);
  qe(e, t, i, n, r > 0 ? h / r : 0, { width: l });
  const d = Math.max(0, (n - l / 2 - 4) * 1.9), u = Bt(h);
  e.text(u, t, i - (a.label ? 5 : 0), Rt(e.measure, u, [g.numeralLg, g.numeral, _], d), c.max, "center", "middle"), a.label && e.text(E(e.measure, a.label, vt, d), t, i + 11, vt, c.tertiary, "center", "middle");
}
function ao(e, t, i, n, o = {}) {
  const s = o.style ?? g.body, a = o.gray ?? c.primary, r = T(t), h = e.measure(i, s);
  if (h <= t.width)
    return e.text(i, t.x, r, s, a, "left", "middle"), !1;
  const l = Y(o.speed, 40), d = Math.max(8, b(o.gap, 32)), u = Math.max(0, b(o.pauseMs, 1200)), f = h + d, m = u + f / l * 1e3, M = (b(n) % m + m) % m, w = M < u ? 0 : (M - u) * l / 1e3;
  return e.scoped((x) => {
    x.clipRect(t), x.text(i, t.x - w, r, s, a, "left", "middle"), x.text(i, t.x - w + f, r, s, a, "left", "middle");
  }), !0;
}
function ro(e, t, i, n, o = {}) {
  const s = o.style ?? g.body, a = o.gray ?? c.primary, r = xt(s), h = Ot(e.measure, i, s, t.width).slice(0, Math.max(1, Math.floor(t.height / r))), l = h.reduce((m, M) => m + M.length, 0);
  let d = Math.round(F(n) * l), u = t.x, f = t.y + r / 2;
  for (let m = 0; m < h.length; m++) {
    const M = t.y + m * r + r / 2, w = h[m].slice(0, d);
    if (d -= w.length, w && e.text(w, t.x, M, s, a, "left", "middle"), u = t.x + e.measure(w, s), f = M, w.length < h[m].length || d <= 0) break;
  }
  if (o.caret !== !1) {
    const m = s.size ?? 16;
    e.rect({ x: u + 1, y: f - m * 0.45, width: Math.max(2, m * 0.45), height: m * 0.9 }, { fill: c.max });
  }
}
const qt = { ...g.numeral, size: 12, leading: 14 }, gi = { ...g.micro, size: 8 }, Li = { ...g.label, tracking: 0 };
function Me(e, t, i = P.md, n = 2.5) {
  e.roundRect(ct(t, -n), i + n, { stroke: c.max, width: 1.5 });
}
function Yt(e, t) {
  Z(e) ? (e.roundRect({ x: t.x, y: t.y + 2, width: 2.5, height: Math.max(0, t.height - 4) }, 1.5, { fill: c.max }), e.roundRect(t, P.md, { stroke: c.hairline, width: 1 })) : e.roundRect(t, P.md, { fill: c.raised });
}
function co(e, t, i, n, o = {}) {
  if (i.length === 0) return;
  const s = Z(e), a = Math.min(P.md, t.height / 2), r = t.width / i.length, h = b(n, -2);
  s || e.roundRect(t, a, { fill: c.sunken }), e.roundRect(t, a, { stroke: c.border, width: 1 });
  for (let l = 1; l < i.length; l++)
    Math.abs(h - (l - 0.5)) >= 1 && e.vline(t.x + l * r, t.y + 5, C(t) - 5, c.hairline);
  if (h > -1 && h < i.length) {
    const l = ct({ x: t.x + h * r, y: t.y, width: r, height: t.height }, 2.5);
    s ? e.roundRect(l, Math.max(0, a - 2), { stroke: c.max, width: 1.2 }) : e.roundRect(l, Math.max(0, a - 2), { fill: c.max });
  }
  i.forEach((l, d) => {
    const u = { x: t.x + d * r, y: t.y, width: r, height: t.height }, f = F(1 - Math.abs(h - d)), m = s ? Math.round(c.tertiary + (c.max - c.tertiary) * f) : f > 0.5 ? c.off : c.tertiary;
    e.text(E(e.measure, l, g.label, r - 10), B(u), T(u), g.label, m, "center", "middle");
  }), o.focused && Me(e, t, a);
}
function ho(e, t, i, n, o = {}) {
  if (i.length === 0) return;
  let s = N(o.visible, 5, 1, 9);
  s % 2 === 0 && (s += 1);
  const a = t.height / s, r = A(b(n), 0, i.length - 1), h = T(t), l = o.focused ? c.max : c.border;
  e.hline(t.x + 4, p(t) - 4, h - a / 2, l), e.hline(t.x + 4, p(t) - 4, h + a / 2, l), e.scoped((d) => {
    d.clipRect(t);
    const u = Math.max(0, Math.floor(r - s / 2 - 1)), f = Math.min(i.length - 1, Math.ceil(r + s / 2 + 1));
    for (let m = u; m <= f; m++) {
      const M = Math.abs(m - r), w = M < 0.5, x = w ? g.bodyStrong : g.body;
      d.text(
        E(e.measure, i[m], x, t.width - 12),
        B(t),
        h + (m - r) * a,
        x,
        w ? c.max : M < 1.5 ? c.secondary : c.disabled,
        "center",
        "middle"
      );
    }
  });
}
function xe(e, t, i, n, o, s) {
  const a = Math.max(16, b(s.rowHeight, 22)), r = Math.min(i.length, Math.max(1, Math.floor(t.height / a)));
  for (let h = 0; h < r; h++) {
    const l = { x: t.x, y: t.y + h * a, width: t.width, height: a - 2 }, d = T(l), u = n(h);
    h === s.focused && Yt(e, l);
    const f = { x: t.x + 8, y: d - 8, width: 16, height: 16 };
    o === "radio" ? ci(e, f, u) : ri(e, f, u), e.text(E(e.measure, i[h], g.body, t.width - 40), t.x + 32, d, g.body, u ? c.max : c.secondary, "left", "middle");
  }
}
function lo(e, t, i, n, o = {}) {
  xe(e, t, i, (s) => s === n, "radio", o);
}
function fo(e, t, i, n, o = {}) {
  xe(e, t, i, (s) => n[s] === !0, "check", o);
}
function uo(e, t, i, n = {}) {
  const o = Math.min(P.md, t.height / 2), s = Math.min(t.height + 4, t.width / 3), a = T(t);
  Z(e) || e.roundRect(t, o, { fill: c.sunken }), e.roundRect(t, o, { stroke: c.border, width: 1 }), e.vline(t.x + s, t.y + 4, C(t) - 4, c.hairline), e.vline(p(t) - s, t.y + 4, C(t) - 4, c.hairline), I(e, "minus", t.x + s / 2, a, 12, n.canDecrement === !1 ? c.border : c.strong), I(e, "plus", p(t) - s / 2, a, 12, n.canIncrement === !1 ? c.border : c.strong);
  const r = Rt(e.measure, i, [g.numeral, qt], t.width - s * 2 - 8);
  e.text(i, B(t), a, r, c.max, "center", "middle"), n.focused && Me(e, t, o);
}
function mo(e, t, i, n, o = {}) {
  let s = F(i), a = F(n);
  s > a && ([s, a] = [a, s]);
  const r = Math.round(T(t)), h = t.x + 5, l = Math.max(0, t.width - 10);
  e.hline(h, h + l, r, c.border);
  const d = N(o.steps, 0, 0, 100);
  for (let u = 0; u < d && d > 1; u++) e.vline(h + u * l / (d - 1), r - 3, r + 4, c.tertiary);
  e.rect({ x: h + l * s, y: r - 1, width: l * (a - s), height: 3 }, { fill: c.max });
  for (const u of [s, a])
    e.circle(h + l * u, r + 0.5, 5, { fill: c.off }), e.circle(h + l * u, r + 0.5, 4, { fill: c.max });
}
function Mo(e, t, i, n, o, s = {}) {
  const a = Math.max(6, b(n, 20)), r = F(o), h = Math.PI * 0.75, l = Math.PI * 1.5, d = h + r * l;
  e.arc(t, i, a, h, h + l, {
    stroke: s.focused ? c.secondary : Z(e) ? c.border : c.sunken,
    width: Z(e) ? 1 : 3,
    cap: "round"
  }), r > 3e-3 && e.arc(t, i, a, h, d, { stroke: c.max, width: 3, cap: "round" });
  const u = N(s.ticks, 0, 0, 60);
  for (let m = 0; m < u; m++) {
    const M = h + (u === 1 ? 0.5 : m / (u - 1)) * l, w = z(t, i, a + 6, M), x = z(t, i, a + 9, M);
    e.line(w.x, w.y, x.x, x.y, { stroke: c.disabled, width: 1, cap: "butt" });
  }
  const f = z(t, i, a, d);
  if (e.circle(f.x, f.y, 5, { fill: c.off }), e.circle(f.x, f.y, 3.5, { fill: c.max }), s.valueText) {
    const m = Rt(e.measure, s.valueText, [g.numeral, qt], a * 1.4);
    e.text(s.valueText, t, i, m, c.max, "center", "middle");
  }
  s.label && e.text(s.label, t, i + a * 0.82, gi, c.tertiary, "center", "middle");
}
function xo(e, t, i, n = {}) {
  let o = t;
  n.label && t.height >= 36 && (e.text(n.label, t.x, t.y + 5, g.micro, c.tertiary, "left", "middle"), o = { x: t.x, y: t.y + 13, width: t.width, height: t.height - 13 }), o = { ...o, height: Math.min(o.height, 28) }, Z(e) || e.roundRect(o, P.sm, { fill: c.sunken }), e.roundRect(o, P.sm, { stroke: n.focused ? c.max : c.border, width: n.focused ? 1.5 : 1 });
  const s = T(o);
  let a = o.x + 9;
  n.icon && (I(e, n.icon, a + 6, s, 13, c.tertiary), a += 19);
  const r = Math.max(0, p(o) - 9 - a - (n.caret ? 5 : 0));
  let h = a;
  if (i === "")
    n.placeholder && e.text(E(e.measure, n.placeholder, g.body, r), a, s, g.body, c.tertiary, "left", "middle");
  else if (n.secure) {
    const l = Math.min([...i].length, Math.max(0, Math.floor(r / 9)));
    for (let d = 0; d < l; d++) e.circle(a + 3 + d * 9, s, 2.5, { fill: c.primary });
    h = a + l * 9;
  } else {
    let l = i;
    if (e.measure(l, g.body) > r) {
      const d = [...i];
      let u = "";
      for (let f = d.length - 1; f >= 0; f--) {
        const m = d[f] + u;
        if (e.measure(`…${m}`, g.body) > r) break;
        u = m;
      }
      l = `…${u}`;
    }
    e.text(l, a, s, g.body, c.primary, "left", "middle"), h = a + e.measure(l, g.body);
  }
  n.caret && e.vline(h + 2, s - 7, s + 7, c.max, 1.5);
}
function yo(e, t, i, n, o, s = {}) {
  const a = N(n, 4, 1, 16), r = Y(s.radius, 4), h = Math.max(0, b(s.gap, 10)), l = r * 2 + h, d = t - (a - 1) * l / 2, u = N(o, 0, 0, a);
  for (let f = 0; f < a; f++)
    f < u ? e.circle(d + f * l, i, r, { fill: c.max }) : e.circle(d + f * l, i, r - 0.5, { stroke: c.secondary, width: 1 });
}
const Hi = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], ["←", "0", "OK"]];
function wo(e, t, i = {}) {
  const n = i.keys ?? Hi, o = n.length, s = n.reduce((u, f) => Math.max(u, f.length), 0);
  if (o === 0 || s === 0) return;
  const a = Math.max(0, b(i.gap, 4)), r = (t.width - a * (s - 1)) / s, h = (t.height - a * (o - 1)) / o;
  if (!(r > 0) || !(h > 0)) return;
  const l = Math.min(P.sm, h / 2);
  let d = 0;
  n.forEach((u, f) => {
    u.forEach((m, M) => {
      const w = { x: t.x + M * (r + a), y: t.y + f * (h + a), width: r, height: h }, x = d === i.pressed, y = d === i.focused;
      d++, x ? e.roundRect(w, l, { fill: c.max }) : (Z(e) || e.roundRect(w, l, { fill: c.surface }), e.roundRect(w, l, { stroke: y ? c.max : c.border, width: y ? 1.5 : 1 })), e.text(
        m,
        B(w),
        T(w),
        [...m].length > 1 ? Li : g.numeral,
        x ? c.off : y ? c.max : c.primary,
        "center",
        "middle"
      );
    });
  });
}
function go(e, t, i, n, o = {}) {
  o.focused && Yt(e, t);
  const s = T(t);
  let a = t.x + 10;
  o.icon && (I(e, o.icon, a + 7, s, 14, o.disabled ? c.disabled : c.strong), a += 22);
  const r = 28, h = p(t) - 10 - r - 8 - a, l = o.disabled ? c.disabled : o.focused ? c.max : c.primary;
  o.detail && t.height >= 30 ? (e.text(E(e.measure, i, g.body, h), a, s - 7, g.body, l, "left", "middle"), e.text(E(e.measure, o.detail, g.caption, h), a, s + 8, g.caption, c.tertiary, "left", "middle")) : e.text(E(e.measure, i, g.body, h), a, s, g.body, l, "left", "middle"), ti(e, p(t) - 10 - r, s, n, r);
}
function Lo(e, t, i, n, o = {}) {
  o.focused && Yt(e, t);
  const s = t.x + 10, a = Math.max(0, t.width - 20);
  e.text(i, s, t.y + 9, g.caption, o.focused ? c.max : c.secondary, "left", "middle"), o.valueText && e.text(o.valueText, s + a, t.y + 9, qt, c.primary, "right", "middle"), hi(e, { x: s + 4, y: t.y + 17, width: Math.max(0, a - 8), height: Math.max(10, t.height - 20) }, n, { steps: o.steps });
}
export {
  Ji as AngleTween,
  Vo as BAYER4,
  Qn as ChangeRecorder,
  h1 as Cursor,
  c1 as GlyphApp,
  Ce as GlyphFont,
  ke as GlyphFontSet,
  He as GlyphFrame,
  Zt as GlyphPath,
  po as GlyphRaster,
  Co as LEVELS,
  ko as LEVEL_STEP,
  Ut as MAX_IMAGE_CONTAINERS,
  Ae as PathMorph,
  en as Spring,
  nn as StateTransition,
  vo as TILE_BANDS,
  Ro as TILE_CHROME,
  Oo as TILE_COLUMNS,
  Zo as TILE_HERO,
  So as TILE_LAYOUTS,
  be as TILE_QUADRANTS,
  Le as TileDiff,
  St as Tween,
  on as Visibility,
  pn as activityRings,
  ve as align,
  t1 as appear,
  Fi as aspectFit,
  Yn as attitudeIndicator,
  Ui as auto,
  wi as avatar,
  G1 as avatarGroup,
  Wn as badge,
  E1 as banner,
  Mn as barChart,
  k1 as barGauge,
  Ue as battery,
  et as bearingToAngle,
  C as bottom,
  O1 as bottomSheet,
  U1 as breadcrumb,
  Ln as bulletChart,
  Je as button,
  ui as buttonRow,
  Eo as byteToGray,
  Io as cachedMeasurer,
  Y1 as calendarMonth,
  S1 as callout,
  vn as candlestickChart,
  A1 as captions,
  B1 as card,
  Oi as center,
  B as centerX,
  T as centerY,
  Ht as chartFrame,
  j1 as chatBubble,
  ri as checkBox,
  fo as checkGroup,
  ai as chip,
  K1 as chipRow,
  A as clamp,
  we as clampGray,
  V1 as clockFace,
  Be as column,
  Xi as columnOf,
  f1 as compactTabs,
  l1 as compactToggle,
  qn as compassRose,
  Ei as contains,
  wt as contours,
  M1 as countBadge,
  so as countdownRing,
  pt as cubicBezier,
  $i as deg,
  H1 as deviationBar,
  Mo as dial,
  R1 as dialog,
  To as ditherGray,
  En as divider,
  Hn as donutChart,
  Vn as dotMatrix,
  fe as drawOn,
  U as ease,
  jn as emptyState,
  oo as equalizer,
  Mt as fadeGray,
  pe as familyOf,
  ce as fitStyle,
  Me as focusRing,
  pi as fontMetrics,
  Ao as fontString,
  Bt as formatDuration,
  wn as gaugeChart,
  Mi as gestureGlyph,
  c as gray,
  Fo as grayToByte,
  Po as grayToCss,
  No as grayToRgba,
  zi as grid,
  _i as grow,
  dn as hasIcon,
  zo as hashBytes,
  x1 as headingTape,
  gn as heatStrip,
  T1 as hintBar,
  Cn as histogram,
  I as icon,
  i1 as iconDrawOn,
  je as iconFilled,
  n1 as iconMorph,
  fn as iconNames,
  Nt as iconPath,
  Et as iconPaths,
  N1 as indeterminateBar,
  Pe as inkBudget,
  ct as inset,
  ki as insets,
  Ti as intersection,
  Ii as intersects,
  q as interval,
  Z as isOutline,
  Tn as keyValue,
  eo as keycap,
  an as keyframes,
  wo as keypad,
  Kn as layoutToSource,
  xt as leadingOf,
  vi as left,
  J1 as legend,
  Wi as lerp,
  Oe as lerpCorners,
  Gi as lerpPoint,
  he as lerpRect,
  rn as lerpValues,
  p1 as levelMeter,
  un as lineChart,
  C1 as linearGauge,
  An as listRow,
  z1 as listeningIndicator,
  Vi as loadFontSet,
  P1 as loadingState,
  Ge as loop,
  Un as maneuverArrow,
  ao as marquee,
  io as mediaTransport,
  Z1 as menu,
  In as metric,
  Ne as minContrast,
  $o as mixGray,
  Jn as morph,
  Fe as morphPath,
  a1 as morphText,
  gt as motionIsOff,
  I1 as notificationCard,
  u1 as notificationToast,
  uo as numberStepper,
  r1 as odometer,
  Si as offset,
  Zi as outset,
  Bo as packGray4,
  Nn as pageDots,
  Q1 as pagination,
  Dt as panel,
  Ze as parsePath,
  ji as pathLength,
  Rt as pickStyle,
  ho as pickerWheel,
  $n as pill,
  yo as pinDots,
  w1 as pitchLadder,
  Di as pointAt,
  z as polar,
  Zn as polarChart,
  re as prepare,
  _e as progressBar,
  cn as pulse,
  Bi as rad,
  On as radarChart,
  b1 as radarScope,
  ci as radioButton,
  lo as radioGroup,
  P as radius,
  kn as rangeChart,
  mo as rangeSlider,
  xn as rankChart,
  _1 as rating,
  Ci as rect,
  ln as registerIcon,
  it as remap,
  Wt as requestFrame,
  g1 as reticle,
  p as right,
  qe as ringChart,
  o1 as ripple,
  $e as row,
  Yi as rowOf,
  le as safe,
  v1 as scaleBar,
  yn as scatterChart,
  Ct as screen,
  $1 as screenHeader,
  Dn as scrim,
  Ke as scrollbar,
  Sn as section,
  Fn as segmentedBar,
  co as segmentedControl,
  Qe as signalBars,
  m1 as skeleton,
  Lo as sliderRow,
  hi as sliderTrack,
  Re as snap,
  G as space,
  Rn as sparkBars,
  mn as sparkline,
  _n as speedLimit,
  li as spinner,
  Pi as splitH,
  Ni as splitV,
  tn as springs,
  Qi as stack,
  bn as stackedBar,
  sn as stagger,
  Xe as stat,
  W1 as statGrid,
  Pn as statusBar,
  yi as statusDot,
  d1 as stepper,
  Ki as steps,
  X1 as stopLine,
  Wo as styleKey,
  s1 as successMark,
  e1 as swap,
  go as switchRow,
  zn as tabBar,
  D1 as table,
  Bn as tag,
  L1 as targetBox,
  F1 as teleprompter,
  xo as textField,
  qi as theme,
  q1 as timeline,
  Gn as toast,
  ti as toggle,
  Ri as top,
  We as trackMotion,
  ni as transitionFrame,
  to as trendBadge,
  Ee as trimPath,
  E as truncate,
  g as type,
  ro as typewriter,
  Ai as union,
  ye as unpackGray4,
  ge as validateLayout,
  y1 as valueTape,
  hn as wave,
  no as waveform,
  Xn as windIndicator,
  Ot as wrap,
  Go as wrapClamped
};
