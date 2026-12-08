import { u as bn, p as Ge, a as Yt, t as X, f as je, c as Ln, G as kn, L as qt, b as ke, d as Cn, w as Hn, i as vn, e as Vn, r as Ce, M as He, g as ve, h as Ve, j as Rt, T as Tn, k as te, l as An, m as Sn, n as In, s as ee, o as Ot, q as Dt } from "./chunks/runtime.js";
import { B as hr, D as lr, v as dr, x as fr, y as ur, z as mr, A as xr, C as Mr, E as yr, F as gr, H as wr, I as pr, J as br, K as Lr, N as kr, O as Cr, P as Hr, Q as vr, R as Vr, S as Tr, U as Ar, V as Sr, W as Ir, X as Zr, Y as Rr, Z as Or, _ as $r, $ as Er, a0 as Pr, a1 as Fr, a2 as zr, a3 as Xr, a4 as Nr, a5 as Wr, a6 as _r } from "./chunks/runtime.js";
import { r as Zn, i as lt, e as At, m as St, T as Rn } from "./chunks/animate.js";
import { A as Gr, S as jr, a as Yr, V as qr, c as Dr, k as Kr, l as Jr, b as Ur, d as Qr, p as t1, f as e1, s as n1, g as i1, h as s1, j as o1, t as a1, w as r1 } from "./chunks/animate.js";
function On(e) {
  if (typeof atob == "function") {
    const n = atob(e), i = new Uint8Array(n.length);
    for (let s = 0; s < n.length; s++) i[s] = n.charCodeAt(s);
    return i;
  }
  const t = globalThis.Buffer;
  if (!t) throw new Error("Glyph: no base64 decoder available.");
  return t.from(e, "base64");
}
function $n(e) {
  return ((e.font ?? "Inter").split(",")[0] ?? "").trim().replace(/^["']|["']$/g, "").toLowerCase();
}
function Te(e, t, n, i) {
  return `${e}|${t}|${n}|${i ? 1 : 0}`;
}
class En {
  face;
  /** One byte of coverage (0..15) per pixel of the atlas. */
  coverage;
  tinted = /* @__PURE__ */ new Map();
  constructor(t) {
    this.face = t, this.coverage = bn(On(t.data), t.width, t.height);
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
  measure(t, n = 0) {
    let i = 0, s = 0;
    for (const o of t)
      i += this.advanceOf(o), s++;
    return i + (s > 1 ? n * (s - 1) : 0);
  }
  /**
   * An atlas tinted to one gray level, with coverage as alpha.
   *
   * Built once per level per face and cached: drawing text becomes a series of
   * `drawImage` calls out of a canvas the browser already has in VRAM, which is
   * both faster and more deterministic than re-rasterizing outlines.
   */
  tintedAtlas(t, n) {
    const i = this.tinted.get(t);
    if (i) return i;
    const { width: s, height: o } = this.face, r = n(s, o);
    r.width = s, r.height = o;
    const a = r.getContext("2d", { alpha: !0 });
    if (!a) throw new Error("Glyph: Canvas 2D unavailable for font tinting.");
    const c = a.createImageData(s, o), h = Math.round(Math.max(0, Math.min(15, t)) * 17);
    for (let d = 0; d < this.coverage.length; d++) {
      const f = d * 4;
      c.data[f] = h, c.data[f + 1] = h, c.data[f + 2] = h, c.data[f + 3] = this.coverage[d] * 17;
    }
    return a.putImageData(c, 0, 0), this.tinted.set(t, r), r;
  }
  dispose() {
    this.tinted.clear();
  }
}
class Pn {
  faces = /* @__PURE__ */ new Map();
  constructor(t) {
    this.add(t);
  }
  /** Add the faces of another atlas to this set. A face already present is replaced. */
  add(t) {
    for (const n of t.faces) {
      const i = Te(n.family, n.weight, n.size, n.italic ?? !1);
      this.faces.get(i)?.dispose(), this.faces.set(i, new En(n));
    }
    return this;
  }
  /** The face for a style, or null if this set was not built for that style. */
  find(t) {
    const n = Number(t.weight ?? 500), i = Math.round(t.size ?? 16);
    return this.faces.get(Te($n(t), n, i, t.italic ?? !1)) ?? null;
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
async function Ae(e) {
  const t = await fetch(e);
  if (!t.ok) throw new Error(`Glyph: could not load font atlas ${e} (${t.status}).`);
  const n = await t.json();
  if (n.version !== 1) throw new Error(`Glyph: unsupported font atlas version ${n.version}.`);
  return n;
}
async function Fn(e, ...t) {
  const n = new Pn(await Ae(e));
  for (const i of t)
    try {
      n.add(await Ae(i));
    } catch {
    }
  return n;
}
function ss(e, t, n) {
  return {
    width: e.measure(Ge(n, t), t.tracking ?? 0),
    height: t.leading ?? e.lineHeight
  };
}
function os(e, t, n, i) {
  return { x: e, y: t, width: n, height: i };
}
function as(e, t = e, n = e, i = t) {
  return { top: e, right: t, bottom: n, left: i };
}
const rs = (e) => e.x, C = (e) => e.x + e.width, cs = (e) => e.y, V = (e) => e.y + e.height, K = (e) => e.x + e.width / 2, W = (e) => e.y + e.height / 2, hs = (e) => ({ x: K(e), y: W(e) });
function vt(e, t) {
  const n = typeof t == "number" ? { top: t, right: t, bottom: t, left: t } : { top: 0, right: 0, bottom: 0, left: 0, ...t };
  return {
    x: e.x + n.left,
    y: e.y + n.top,
    width: Math.max(0, e.width - n.left - n.right),
    height: Math.max(0, e.height - n.top - n.bottom)
  };
}
function ls(e, t) {
  return vt(e, -t);
}
function ds(e, t, n) {
  return { x: e.x + t, y: e.y + n, width: e.width, height: e.height };
}
function fs(e, t) {
  return t.x >= e.x && t.x <= C(e) && t.y >= e.y && t.y <= V(e);
}
function zn(e, t) {
  return !(C(e) <= t.x || C(t) <= e.x || V(e) <= t.y || V(t) <= e.y);
}
function us(e, t) {
  const n = Math.max(e.x, t.x), i = Math.max(e.y, t.y);
  return {
    x: n,
    y: i,
    width: Math.max(0, Math.min(C(e), C(t)) - n),
    height: Math.max(0, Math.min(V(e), V(t)) - i)
  };
}
function ms(e, t) {
  const n = Math.min(e.x, t.x), i = Math.min(e.y, t.y);
  return { x: n, y: i, width: Math.max(C(e), C(t)) - n, height: Math.max(V(e), V(t)) - i };
}
function Xn(e, t, n = "center", i = "middle") {
  const s = n === "left" ? e.x : n === "right" ? C(e) - t.width : e.x + (e.width - t.width) / 2, o = i === "top" ? e.y : i === "bottom" ? V(e) - t.height : e.y + (e.height - t.height) / 2;
  return { x: s, y: o, width: t.width, height: t.height };
}
function xs(e, t) {
  const n = Math.min(e.width, e.height * t), i = n / t;
  return Xn(e, { width: n, height: i });
}
function Ms(e, t, n = 0) {
  const i = t.reduce((a, c) => a + c, 0) || 1, s = e.width - n * (t.length - 1), o = [];
  let r = e.x;
  for (const a of t) {
    const c = s * a / i;
    o.push({ x: r, y: e.y, width: c, height: e.height }), r += c + n;
  }
  return o;
}
function ys(e, t, n = 0) {
  const i = t.reduce((a, c) => a + c, 0) || 1, s = e.height - n * (t.length - 1), o = [];
  let r = e.y;
  for (const a of t) {
    const c = s * a / i;
    o.push({ x: e.x, y: r, width: e.width, height: c }), r += c + n;
  }
  return o;
}
function gs(e, t, n, i = 0, s = i) {
  const o = (e.width - i * (t - 1)) / t, r = (e.height - s * (n - 1)) / n, a = [];
  for (let c = 0; c < n; c++)
    for (let h = 0; h < t; h++)
      a.push({ x: e.x + h * (o + i), y: e.y + c * (r + s), width: o, height: r });
  return a;
}
function Nn(e) {
  const t = Math.round(e.x), n = Math.round(e.y);
  return { x: t, y: n, width: Math.round(e.x + e.width) - t, height: Math.round(e.y + e.height) - n };
}
function q(e, t, n, i) {
  return { x: e + Math.cos(i) * n, y: t + Math.sin(i) * n };
}
function yt(e) {
  return (e - 90) * Math.PI / 180;
}
const ws = (e) => e * 180 / Math.PI, ps = (e) => e * Math.PI / 180;
function F(e, t, n) {
  return e < t ? t : e > n ? n : e;
}
function bs(e, t, n) {
  return e + (t - e) * n;
}
function Ls(e, t, n) {
  return { x: e.x + (t.x - e.x) * n, y: e.y + (t.y - e.y) * n };
}
function Ye(e, t, n) {
  return {
    x: e.x + (t.x - e.x) * n,
    y: e.y + (t.y - e.y) * n,
    width: e.width + (t.width - e.width) * n,
    height: e.height + (t.height - e.height) * n
  };
}
function Wn(e, t, n) {
  const i = typeof e == "number" ? [e, e, e, e] : e, s = typeof t == "number" ? [t, t, t, t] : t;
  return [0, 1, 2, 3].map((o) => i[o] + (s[o] - i[o]) * n);
}
function gt(e, t, n, i, s) {
  return n === t ? i : F(i + (e - t) / (n - t) * (s - i), Math.min(i, s), Math.max(i, s));
}
class Kt {
  commands = [];
  moveTo(t, n) {
    return this.commands.push({ op: "M", x: t, y: n }), this;
  }
  lineTo(t, n) {
    return this.commands.push({ op: "L", x: t, y: n }), this;
  }
  quadTo(t, n, i, s) {
    return this.commands.push({ op: "Q", cx: t, cy: n, x: i, y: s }), this;
  }
  curveTo(t, n, i, s, o, r) {
    return this.commands.push({ op: "C", c1x: t, c1y: n, c2x: i, c2y: s, x: o, y: r }), this;
  }
  arc(t, n, i, s, o, r = !1) {
    return this.commands.push({ op: "A", cx: t, cy: n, r: i, start: s, end: o, ccw: r }), this;
  }
  close() {
    return this.commands.push({ op: "Z" }), this;
  }
  /** Append a run of points as a polyline. */
  polyline(t) {
    return t.forEach((n, i) => i === 0 ? this.moveTo(n.x, n.y) : this.lineTo(n.x, n.y)), this;
  }
  /** Replay into a 2D context, optionally translated and scaled. */
  apply(t, n = 0, i = 0, s = 1) {
    t.beginPath();
    for (const o of this.commands)
      switch (o.op) {
        case "M":
          t.moveTo(n + o.x * s, i + o.y * s);
          break;
        case "L":
          t.lineTo(n + o.x * s, i + o.y * s);
          break;
        case "Q":
          t.quadraticCurveTo(n + o.cx * s, i + o.cy * s, n + o.x * s, i + o.y * s);
          break;
        case "C":
          t.bezierCurveTo(
            n + o.c1x * s,
            i + o.c1y * s,
            n + o.c2x * s,
            i + o.c2y * s,
            n + o.x * s,
            i + o.y * s
          );
          break;
        case "A":
          t.arc(n + o.cx * s, i + o.cy * s, o.r * s, o.start, o.end, o.ccw);
          break;
        case "Z":
          t.closePath();
          break;
      }
  }
  /** Axis-aligned bounds of the control points. Approximate for curves. */
  bounds() {
    let t = 1 / 0, n = 1 / 0, i = -1 / 0, s = -1 / 0;
    const o = (r, a) => {
      r < t && (t = r), r > i && (i = r), a < n && (n = a), a > s && (s = a);
    };
    for (const r of this.commands)
      if (r.op !== "Z") {
        if (r.op === "A") {
          o(r.cx - r.r, r.cy - r.r), o(r.cx + r.r, r.cy + r.r);
          continue;
        }
        r.op === "C" && (o(r.c1x, r.c1y), o(r.c2x, r.c2y)), r.op === "Q" && o(r.cx, r.cy), o(r.x, r.y);
      }
    return t === 1 / 0 ? { x: 0, y: 0, width: 0, height: 0 } : { x: t, y: n, width: i - t, height: s - n };
  }
}
function _n(e) {
  const t = new Kt(), n = e.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  let i = 0, s = 0, o = 0;
  const r = () => Number(n[i++]);
  for (; i < n.length; )
    switch (n[i++]) {
      case "M":
        s = r(), o = r(), t.moveTo(s, o);
        break;
      case "L":
        s = r(), o = r(), t.lineTo(s, o);
        break;
      case "H":
        s = r(), t.lineTo(s, o);
        break;
      case "V":
        o = r(), t.lineTo(s, o);
        break;
      case "Q": {
        const c = r(), h = r();
        s = r(), o = r(), t.quadTo(c, h, s, o);
        break;
      }
      case "C": {
        const c = r(), h = r(), d = r(), f = r();
        s = r(), o = r(), t.curveTo(c, h, d, f, s, o);
        break;
      }
      case "O": {
        const c = r(), h = r(), d = r();
        t.moveTo(c + d, h), t.arc(c, h, d, 0, Math.PI * 2);
        break;
      }
      case "Z":
        t.close();
        break;
    }
  return t;
}
const wt = Math.PI * 2, ct = (e, t) => Math.hypot(t.x - e.x, t.y - e.y), Se = /* @__PURE__ */ new WeakMap();
function Et(e, t = 0.75) {
  const n = Se.get(e);
  if (n && n.commands === e.commands.length && n.step === t) return n.contours;
  const i = t > 0 ? t : 0.75, s = [];
  let o = [], r = !1;
  const a = { at: null, start: null }, c = () => {
    if (o.length >= 2) {
      !r && o.length > 2 && ct(o[0], o[o.length - 1]) < 1e-6 && (o.pop(), r = !0);
      let u = 0;
      for (let m = 1; m < o.length; m++) u += ct(o[m - 1], o[m]);
      r && (u += ct(o[o.length - 1], o[0])), s.push({ points: o, closed: r, length: u });
    }
    o = [], r = !1;
  }, h = (u) => {
    c(), o = [u], a.start = u, a.at = u;
  }, d = (u) => {
    if (!a.at) {
      h(u);
      return;
    }
    o.length === 0 && (o = [a.at]), o.push(u), a.at = u;
  }, f = (u, m) => Math.max(m, Math.min(256, Math.ceil(u / i)));
  for (const u of e.commands)
    switch (u.op) {
      case "M":
        h({ x: u.x, y: u.y });
        break;
      case "L":
        d({ x: u.x, y: u.y });
        break;
      case "Q": {
        const m = a.at ?? { x: u.cx, y: u.cy };
        a.at || h(m);
        const x = f(ct(m, { x: u.cx, y: u.cy }) + ct({ x: u.cx, y: u.cy }, u), 4);
        for (let y = 1; y <= x; y++) {
          const M = y / x, g = 1 - M;
          d({ x: g * g * m.x + 2 * g * M * u.cx + M * M * u.x, y: g * g * m.y + 2 * g * M * u.cy + M * M * u.y });
        }
        break;
      }
      case "C": {
        const m = a.at ?? { x: u.c1x, y: u.c1y };
        a.at || h(m);
        const x = f(
          ct(m, { x: u.c1x, y: u.c1y }) + Math.hypot(u.c2x - u.c1x, u.c2y - u.c1y) + Math.hypot(u.x - u.c2x, u.y - u.c2y),
          4
        );
        for (let y = 1; y <= x; y++) {
          const M = y / x, g = 1 - M;
          d({
            x: g * g * g * m.x + 3 * g * g * M * u.c1x + 3 * g * M * M * u.c2x + M * M * M * u.x,
            y: g * g * g * m.y + 3 * g * g * M * u.c1y + 3 * g * M * M * u.c2y + M * M * M * u.y
          });
        }
        break;
      }
      case "A": {
        let m = u.end - u.start;
        u.ccw ? m = m <= -wt ? -wt : -((-m % wt + wt) % wt) : m = m >= wt ? wt : (m % wt + wt) % wt;
        const x = Math.max(0, u.r), y = { x: u.cx + Math.cos(u.start) * x, y: u.cy + Math.sin(u.start) * x };
        a.at ? ct(a.at, y) > 1e-6 && d(y) : h(y);
        const M = f(Math.abs(m) * x, 8);
        for (let g = 1; g <= M; g++) {
          const p = u.start + m * g / M;
          d({ x: u.cx + Math.cos(p) * x, y: u.cy + Math.sin(p) * x });
        }
        break;
      }
      case "Z": {
        o.length >= 2 && (r = !0), c(), a.at = a.start;
        break;
      }
    }
  return c(), Se.set(e, { commands: e.commands.length, step: t, contours: s }), s;
}
function ks(e, t) {
  return Et(e, t).reduce((n, i) => n + i.length, 0);
}
function Vt(e) {
  return e.closed ? [...e.points, e.points[0]] : e.points;
}
function Bn(e, t, n) {
  const i = [];
  let s = 0;
  for (let o = 1; o < e.length; o++) {
    const r = e[o - 1], a = e[o], c = ct(r, a), h = s + c;
    if (h >= t && s <= n) {
      const d = c > 0 ? Math.max(0, (t - s) / c) : 0, f = c > 0 ? Math.min(1, (n - s) / c) : 1;
      i.length === 0 && i.push({ x: r.x + (a.x - r.x) * d, y: r.y + (a.y - r.y) * d }), i.push({ x: r.x + (a.x - r.x) * f, y: r.y + (a.y - r.y) * f });
    }
    if (s = h, s > n) break;
  }
  return i;
}
function Gn(e, t, n, i = {}) {
  const s = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0, o = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
  if (s <= 0 && o >= 1) return e;
  const r = new Kt();
  if (o <= s) return r;
  const a = Et(e, i.step), c = i.mode === "together", h = a.reduce((f, u) => f + u.length, 0);
  let d = 0;
  for (const f of a) {
    const u = c ? s * f.length : s * h - d, m = c ? o * f.length : o * h - d;
    if (d += f.length, f.length > 0 ? m <= 0 || u >= f.length : u > 0 || m < 0) continue;
    const x = Bn(Vt(f), Math.max(0, u), Math.min(f.length, m));
    x.length >= 2 && r.polyline(x);
  }
  return r;
}
function Cs(e, t, n) {
  const i = Et(e, n), s = i.reduce((a, c) => a + c.length, 0);
  let o = (Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0) * s, r = { x: 0, y: 0, angle: 0 };
  for (const a of i) {
    const c = Vt(a);
    for (let h = 1; h < c.length; h++) {
      const d = c[h - 1], f = c[h], u = ct(d, f), m = u > 0 ? Math.atan2(f.y - d.y, f.x - d.x) : r.angle;
      if (o <= u) {
        const x = u > 0 ? o / u : 0;
        return { x: d.x + (f.x - d.x) * x, y: d.y + (f.y - d.y) * x, angle: m };
      }
      o -= u, r = { x: f.x, y: f.y, angle: m };
    }
  }
  return r;
}
function It(e, t) {
  const n = new Float64Array(t * 2);
  let i = 0;
  for (let a = 1; a < e.length; a++) i += ct(e[a - 1], e[a]);
  if (!(i > 0) || t < 2) {
    for (let a = 0; a < t; a++)
      n[a * 2] = e[0].x, n[a * 2 + 1] = e[0].y;
    return n;
  }
  let s = 1, o = 0, r = ct(e[0], e[1]);
  for (let a = 0; a < t; a++) {
    const c = i * a / (t - 1);
    for (; s < e.length - 1 && o + r < c; )
      o += r, s++, r = ct(e[s - 1], e[s]);
    const h = r > 0 ? Math.min(1, (c - o) / r) : 0, d = e[s - 1], f = e[s];
    n[a * 2] = d.x + (f.x - d.x) * h, n[a * 2 + 1] = d.y + (f.y - d.y) * h;
  }
  return n;
}
function Xt(e) {
  const t = Vt(e);
  let n = 0, i = 0, s = 0;
  for (let o = 1; o < t.length; o++) {
    const r = ct(t[o - 1], t[o]);
    n += (t[o - 1].x + t[o].x) / 2 * r, i += (t[o - 1].y + t[o].y) / 2 * r, s += r;
  }
  return s > 0 ? { x: n / s, y: i / s } : { ...e.points[0] };
}
function jn(e, t) {
  const n = Vt(e);
  let i = 1 / 0, s = n[0];
  for (let o = 1; o < n.length; o++) {
    const r = n[o - 1], a = n[o], c = a.x - r.x, h = a.y - r.y, d = c * c + h * h, f = d > 0 ? Math.max(0, Math.min(1, ((t.x - r.x) * c + (t.y - r.y) * h) / d)) : 0, u = { x: r.x + c * f, y: r.y + h * f }, m = ct(t, u);
    m < i && (i = m, s = u);
  }
  return s;
}
function Ie(e, t, n, i) {
  let s = 1 / 0, o = 0, r = !1;
  for (const h of [!1, !0])
    for (let d = 0; d < n; d++) {
      let f = 0;
      const u = i ? n + 1 : n;
      for (let m = 0; m < u && f < s; m++) {
        const x = (((h ? -m : m) + d) % n + n) % n, y = e[x * 2] - t[m * 2], M = e[x * 2 + 1] - t[m * 2 + 1];
        f += y * y + M * M;
      }
      f < s && (s = f, o = d, r = h);
    }
  const a = i ? n + 1 : n, c = new Float64Array(a * 2);
  for (let h = 0; h < a; h++) {
    const d = (((r ? -h : h) + o) % n + n) % n;
    c[h * 2] = e[d * 2], c[h * 2 + 1] = e[d * 2 + 1];
  }
  return c;
}
function Yn(e) {
  const t = e.length / 2, n = new Float64Array(e.length);
  for (let i = 0; i < t; i++)
    n[i * 2] = e[(t - 1 - i) * 2], n[i * 2 + 1] = e[(t - 1 - i) * 2 + 1];
  return n;
}
function Ze(e, t) {
  let n = 0;
  for (let i = 0; i < e.length; i++) {
    const s = e[i] - t[i];
    n += s * s;
  }
  return n;
}
class qn {
  from;
  to;
  pairs = [];
  constructor(t, n, i = {}) {
    this.from = t, this.to = n;
    const s = i.step !== void 0 && i.step > 0 ? i.step : 0.75, o = Et(t, s), r = Et(n, s);
    if (o.length === 0 && r.length === 0) return;
    if (o.length === 0 || r.length === 0) {
      const x = o.length === 0 ? r : o;
      for (const y of x) {
        const M = { points: [Xt(y), Xt(y)], closed: !1, length: 0 };
        this.pairs.push(o.length === 0 ? this.pair(M, y, s) : this.pair(y, M, s));
      }
      return;
    }
    const a = o.length <= r.length ? o : r, c = a === o ? r : o, h = a.map(Xt), d = c.map(Xt), f = new Array(c.length).fill(-1), u = new Array(a.length).fill(!1);
    for (let x = 0; x < a.length; x++) {
      let y = 1 / 0, M = -1, g = -1;
      for (let p = 0; p < c.length; p++)
        if (!(f[p] >= 0))
          for (let b = 0; b < a.length; b++) {
            if (u[b]) continue;
            const v = ct(d[p], h[b]);
            v < y && (y = v, M = p, g = b);
          }
      if (M < 0) break;
      f[M] = g, u[g] = !0;
    }
    const m = new Array(c.length).fill(!1);
    for (let x = 0; x < c.length; x++) {
      if (f[x] >= 0) continue;
      m[x] = !0;
      let y = 1 / 0;
      for (let M = 0; M < a.length; M++) {
        const g = ct(d[x], h[M]);
        g < y && (y = g, f[x] = M);
      }
    }
    for (let x = 0; x < c.length; x++) {
      let y = a[f[x]];
      if (m[x] && c[x].length < y.length * 0.25) {
        const M = jn(y, d[x]);
        y = { points: [M, { ...M }], closed: !1, length: 0 };
      }
      this.pairs.push(c === r ? this.pair(y, c[x], s) : this.pair(c[x], y, s));
    }
  }
  pair(t, n, i) {
    const s = Math.max(8, Math.min(192, Math.max(
      t.points.length,
      n.points.length,
      Math.ceil(Math.max(t.length, n.length) / i)
    )));
    if (t.closed && n.closed) {
      const c = It(Vt(t), s + 1).subarray(0, s * 2), h = It(Vt(n), s + 1).subarray(0, s * 2);
      return { a: Float64Array.from(c), b: Ie(h, c, s, !1), closed: !0 };
    }
    if (t.closed || n.closed) {
      const c = t.closed ? t : n, h = t.closed ? n : t, d = It(h.points, s + 1), f = It(Vt(c), s + 1).subarray(0, s * 2), u = Ie(f, d, s, !0);
      return t.closed ? { a: u, b: d, closed: !1 } : { a: d, b: u, closed: !1 };
    }
    const o = It(t.points, s), r = It(n.points, s), a = Yn(r);
    return { a: o, b: Ze(o, a) < Ze(o, r) ? a : r, closed: !1 };
  }
  /** The shape at `t`: 0 is `from`, 1 is `to`. */
  at(t) {
    if (!(t > 0)) return this.from;
    if (t >= 1) return this.to;
    const n = new Kt();
    for (const { a: i, b: s, closed: o } of this.pairs) {
      for (let r = 0; r < i.length; r += 2) {
        const a = i[r] + (s[r] - i[r]) * t, c = i[r + 1] + (s[r + 1] - i[r + 1]) * t;
        r === 0 ? n.moveTo(a, c) : n.lineTo(a, c);
      }
      o && n.close();
    }
    return n;
  }
}
const Re = /* @__PURE__ */ new WeakMap();
function Dn(e, t, n) {
  if (!(n > 0)) return e;
  if (n >= 1) return t;
  let i = Re.get(e);
  i || (i = /* @__PURE__ */ new WeakMap(), Re.set(e, i));
  let s = i.get(t);
  return s || (s = new qn(e, t), i.set(t, s)), s.at(n);
}
const l = {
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
}, pt = "Inter, Helvetica Neue, Helvetica, Arial, sans-serif", ne = "SF Mono, ui-monospace, Menlo, Consolas, monospace", w = {
  hero: { font: pt, size: 64, weight: 800, leading: 62 },
  display: { font: pt, size: 46, weight: 800, leading: 46 },
  displaySm: { font: pt, size: 34, weight: 800, leading: 34 },
  headline: { font: pt, size: 22, weight: 700, leading: 26 },
  title: { font: pt, size: 17, weight: 700, leading: 21 },
  body: { font: pt, size: 14, weight: 500, leading: 18 },
  bodyStrong: { font: pt, size: 14, weight: 700, leading: 18 },
  caption: { font: pt, size: 11, weight: 500, leading: 14 },
  label: { font: pt, size: 10, weight: 700, tracking: 1.1, uppercase: !0, leading: 13 },
  micro: { font: pt, size: 9, weight: 700, tracking: 0.8, uppercase: !0, leading: 11 },
  numeral: { font: ne, size: 15, weight: 600, leading: 18 },
  numeralLg: { font: ne, size: 24, weight: 700, leading: 28 },
  numeralXl: { font: ne, size: 40, weight: 700, leading: 42 }
}, tt = { none: 0, xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 }, j = { none: 0, xs: 3, sm: 5, md: 8, lg: 12, xl: 18, pill: 999 }, at = { width: 576, height: 288 }, qe = { x: 14, y: 12, width: 548, height: 264 };
function $(e) {
  return e.surface === "outline";
}
const Kn = 0.18, Jn = 4, Hs = { gray: l, type: w, space: tt, radius: j, screen: at, safe: qe, inkBudget: Kn, minContrast: Jn };
function Un(e, t, n) {
  const i = e.intrinsic;
  if (typeof i == "number") return i;
  if (typeof i == "function") return i(t);
  throw new Error(
    `Glyph: flex item ${n} has size "auto" but no \`intrinsic\`. Give it a number, or a (crossSize) => number, so it can report its own size.`
  );
}
function ie(e, t) {
  let n = e;
  return t.min !== void 0 && (n = Math.max(n, t.min)), t.max !== void 0 && (n = Math.min(n, t.max)), Math.max(0, n);
}
function De(e, t, n, i) {
  const s = n.padding !== void 0 ? vt(e, n.padding) : e, o = n.gap ?? 0, r = i ? s.width : s.height, a = i ? s.height : s.width, c = o * Math.max(0, t.length - 1);
  let h = 0, d = 0;
  const f = t.map((b, v) => {
    const R = b.size ?? { grow: 1 };
    if (typeof R == "number") {
      const I = ie(R, b);
      return h += I, I;
    }
    if (R === "auto") {
      const I = ie(Un(b, a, v), b);
      return h += I, I;
    }
    return d += R.grow, null;
  }), u = Math.max(0, r - h - c), m = f.map((b, v) => {
    if (b !== null) return b;
    const R = t[v].size;
    return ie(d > 0 ? u * R.grow / d : 0, t[v]);
  }), x = m.reduce((b, v) => b + v, 0) + c, y = Math.max(0, r - x), M = n.justify ?? "start";
  let g = (i ? s.x : s.y) + (M === "center" ? y / 2 : M === "end" ? y : 0);
  const p = M === "between" && t.length > 1 ? y / (t.length - 1) : M === "around" && t.length > 0 ? y / t.length : 0;
  return M === "around" && (g += p / 2), t.map((b, v) => {
    const R = m[v], I = b.cross ?? a, A = b.align ?? n.align ?? "stretch", S = A === "stretch" && b.cross === void 0 ? a : I, T = A === "center" ? (a - S) / 2 : A === "end" ? a - S : 0, E = i ? { x: g, y: s.y + T, width: R, height: S } : { x: s.x + T, y: g, width: S, height: R };
    return g += R + o + p, E;
  });
}
function Qn(e, t, n = {}) {
  return De(e, t, n, !0);
}
function ti(e, t, n = {}) {
  return De(e, t, n, !1);
}
function vs(e, t, n = {}) {
  return Qn(e, t.map((i) => ({ size: i })), n);
}
function Vs(e, t, n = {}) {
  return ti(e, t.map((i) => ({ size: i })), n);
}
const Ts = (e = 1) => ({ grow: e }), As = (e, t = {}) => ({ size: "auto", intrinsic: e, ...t });
function Ss(e, t = 0) {
  return vt(e, t);
}
const Jt = {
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
}, he = /* @__PURE__ */ new Map();
function xe(e) {
  const t = he.get(e);
  if (t) return t;
  const n = Jt[e];
  if (!n) return null;
  const i = _n(n);
  return he.set(e, i), i;
}
function le(e) {
  return xe(e);
}
function Is(e, t) {
  Jt[e] = t, he.delete(e);
}
function Zs(e) {
  return e in Jt;
}
function Rs() {
  return Object.keys(Jt).sort();
}
function N(e, t, n, i, s = 24, o = 15, r = {}) {
  const a = xe(t);
  if (!a) return;
  const c = s / 24, h = r.width ?? Math.max(1, Math.min(2.6, s / 11));
  e.path(a, n - s / 2, i - s / 2, c, {
    stroke: o,
    width: h,
    cap: "round",
    join: "round",
    fill: void 0,
    ...r
  });
}
function ei(e, t, n, i, s = 24, o = 15) {
  const r = xe(t);
  if (!r) return;
  const a = s / 24;
  e.path(r, n - s / 2, i - s / 2, a, { fill: o });
}
function L(e, t = 0) {
  return typeof e == "number" && Number.isFinite(e) ? e : t;
}
function B(e) {
  const t = L(e);
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
function dt(e, t) {
  const n = L(e, t);
  return n > 0 ? n : t;
}
function Y(e, t, n, i) {
  const s = Math.round(L(e, t));
  return s < n ? n : s > i ? i : s;
}
function se(e) {
  return (e % 360 + 360) % 360;
}
function Oe(e, t) {
  if (!(t > 0)) return !1;
  const n = e / t;
  return Math.abs(n - Math.round(n)) < 1e-6;
}
function Mt(e) {
  let t = 1 / 0, n = -1 / 0;
  for (const i of e)
    Number.isFinite(i) && (i < t && (t = i), i > n && (n = i));
  return t <= n ? [t, n] : null;
}
function ni(e, t) {
  const n = Mt(e.flatMap((o) => o.values)), i = t.min ?? n?.[0] ?? 0, s = t.max ?? n?.[1] ?? 1;
  return s === i ? [i - 1, s + 1] : [i, s];
}
function Me(e, t, n, i) {
  return e.length === 0 ? [] : e.length === 1 ? [{ x: t.x + t.width / 2, y: gt(e[0], n, i, V(t), t.y) }] : e.map((s, o) => ({
    x: t.x + o / (e.length - 1) * t.width,
    y: gt(s, n, i, V(t), t.y)
  }));
}
function Ft(e, t, n, i, s = {}) {
  const o = s.gutter ?? 0, r = s.labels?.length ? 12 : 0, a = {
    x: t.x + o,
    y: t.y,
    width: t.width - o,
    height: t.height - r
  }, c = s.gridLines ?? 0;
  for (let h = 0; h < c; h++) {
    const d = c === 1 ? 0.5 : h / (c - 1), f = Math.round(V(a) - d * a.height);
    e.hline(a.x, C(a), f, s.gridGray ?? l.hairline), o > 0 && s.format && e.text(s.format(n + (i - n) * d), t.x + o - 5, f, w.micro, s.labelGray ?? l.tertiary, "right", "middle");
  }
  return s.baseline !== !1 && e.hline(a.x, C(a), V(a), l.border), s.labels?.length && s.labels.forEach((h, d) => {
    const f = s.labels.length === 1 ? 0.5 : d / (s.labels.length - 1);
    e.text(
      h,
      a.x + f * a.width,
      V(a) + 4,
      w.micro,
      s.labelGray ?? l.tertiary,
      d === 0 ? "left" : d === s.labels.length - 1 ? "right" : "center",
      "top"
    );
  }), a;
}
function Os(e, t, n, i = {}) {
  const [s, o] = ni(n, i), r = Ft(e, t, s, o, i);
  for (const a of n) {
    const c = Me(a.values, r, s, o).filter((d) => Number.isFinite(d.y));
    if (c.length < 2) continue;
    a.fill !== void 0 && e.scoped((d) => {
      d.clipRect(r);
      const f = [{ x: c[0].x, y: V(r) }, ...c, { x: c[c.length - 1].x, y: V(r) }];
      $(e) ? d.scoped((u) => {
        u.ctx.beginPath(), f.forEach((m, x) => x === 0 ? u.ctx.moveTo(m.x, m.y) : u.ctx.lineTo(m.x, m.y)), u.ctx.closePath(), u.ctx.clip(), u.hatch(r, 6, l.hairline, Math.PI / 4, 1);
      }) : d.polygon(f, { fill: a.fill });
    });
    const h = { stroke: a.gray ?? l.max, width: a.width ?? 1.5, dash: a.dash };
    if (a.smooth ? e.spline(c, h) : e.polyline(c, h), a.markers) for (const d of c) e.circle(d.x, d.y, 1.6, { fill: a.gray ?? l.max });
  }
}
function $s(e, t, n, i = {}) {
  if (n = n.filter(Number.isFinite), n.length < 2) return;
  const s = Mt(n), o = i.min ?? s[0], r = i.max ?? s[1], a = Me(n, t, o, r === o ? o + 1 : r);
  i.fill !== void 0 && !$(e) && e.polygon([{ x: a[0].x, y: V(t) }, ...a, { x: a[a.length - 1].x, y: V(t) }], { fill: i.fill });
  const c = { stroke: i.gray ?? l.strong, width: i.width ?? 1.5 };
  if (i.smooth ? e.spline(a, c) : e.polyline(a, c), i.dot !== !1) {
    const h = a[a.length - 1];
    e.circle(h.x, h.y, 2.2, { fill: l.off }), e.circle(h.x, h.y, 2.2, { stroke: i.gray ?? l.max, width: 1.2 });
  }
}
function Es(e, t, n, i = {}) {
  if (n.length === 0) return;
  const s = Mt(n) ?? [0, 0], o = i.min ?? Math.min(0, s[0]), r = i.max ?? Math.max(s[1], 0), a = r === o ? o + 1 : r, c = Ft(e, t, o, a, { ...i, baseline: i.baseline ?? !1 }), h = i.gap ?? 2, d = (c.width - h * (n.length - 1)) / n.length, f = gt(0, o, a, V(c), c.y);
  n.forEach((u, m) => {
    if (!Number.isFinite(u)) return;
    const x = gt(u, o, a, V(c), c.y), y = c.x + m * (d + h), M = Math.abs(x - f), g = { x: y, y: Math.min(x, f), width: d, height: Math.max(1, M) }, p = i.radius ?? Math.min(2, d / 3), b = m === i.highlight;
    $(e) && !b ? e.roundRect(g, p, { stroke: i.gray ?? l.border, width: 1 }) : e.roundRect(g, p, { fill: b ? i.highlightGray ?? l.max : i.gray ?? l.secondary });
  }), o < 0 && e.hline(c.x, C(c), f, l.border);
}
function Ps(e, t, n, i = {}) {
  if (n.length === 0) return;
  const s = i.max ?? Math.max(Mt(n.map((c) => c.value))?.[1] ?? 1, 1), o = i.labelWidth ?? 60, r = i.gap ?? 4, a = (t.height - r * (n.length - 1)) / n.length;
  n.forEach((c, h) => {
    const d = t.y + h * (a + r);
    e.text(c.label, t.x, d + a / 2, w.caption, l.secondary, "left", "middle");
    const f = { x: t.x + o, y: d + a / 2 - 3, width: t.width - o - 34, height: 6 };
    $(e) ? e.roundRect(f, 3, { stroke: l.hairline, width: 1 }) : e.roundRect(f, 3, { fill: l.sunken }), e.roundRect({ ...f, width: Math.max(2, f.width * F(c.value, 0, s) / s) }, 3, { fill: c.gray ?? l.strong }), e.text(i.format ? i.format(c.value) : String(c.value), C(t), d + a / 2, w.numeral, l.primary, "right", "middle");
  });
}
function Fs(e, t, n, i = {}) {
  n = n.filter((f) => Number.isFinite(f.x) && Number.isFinite(f.y));
  const s = Mt(n.map((f) => f.y)) ?? [0, 1], o = Mt(n.map((f) => f.x)) ?? [0, 1], r = i.min ?? s[0], a = i.max ?? s[1], c = Ft(e, t, r, a, i), h = i.xMin ?? o[0], d = i.xMax ?? o[1];
  for (const f of n)
    e.circle(
      gt(f.x, h, d, c.x, C(c)),
      gt(f.y, r, a, V(c), c.y),
      i.radius ?? 2,
      { fill: i.gray ?? l.strong }
    );
}
function ii(e, t, n, i, s, o = {}) {
  const r = o.width ?? 6, a = o.startAngle ?? -Math.PI / 2, c = Number.isFinite(s) ? F(s, 0, 1) : 0;
  e.arc(t, n, i, 0, Math.PI * 2, { stroke: o.trackGray ?? ($(e) ? l.hairline : l.sunken), width: $(e) ? 1 : r, cap: "butt" }), c > 1e-3 && e.arc(t, n, i, a, a + Math.PI * 2 * c, { stroke: o.gray ?? l.max, width: r, cap: "round" });
  const h = i - r / 2 - 4;
  if (o.value) {
    const d = je(e.measure, o.value, w.numeralLg, h * 1.9, h * 1.3);
    e.text(o.value, t, n - (o.label ? 5 : 0), d, l.max, "center", "middle");
  }
  o.label && e.text(X(e.measure, o.label, w.micro, h * 1.9), t, n + 11, { ...w.micro, size: 8 }, l.tertiary, "center", "middle");
}
function zs(e, t, n, i, s, o = {}) {
  const r = o.min ?? 0, a = o.max ?? 100, c = Math.PI * 0.75, h = Math.PI * 1.5, d = a - r, f = (x) => c + (d > 0 && Number.isFinite(x) ? (F(x, r, a) - r) / d : 0) * h;
  for (const x of o.zones ?? [])
    e.arc(t, n, i, f(x.from), f(x.to), { stroke: x.gray, width: 5, cap: "butt" });
  e.arc(t, n, i, c, c + h, { stroke: l.border, width: 1.5, cap: "round" });
  const u = Math.min(180, Math.max(0, Math.floor(o.ticks ?? 5)));
  for (let x = 0; x < u; x++) {
    const y = c + (u === 1 ? 0.5 : x / (u - 1)) * h, M = i - 6;
    e.line(
      t + Math.cos(y) * M,
      n + Math.sin(y) * M,
      t + Math.cos(y) * (i - 1),
      n + Math.sin(y) * (i - 1),
      { stroke: l.disabled, width: 1.5, cap: "butt" }
    );
  }
  const m = f(s);
  e.line(t, n, t + Math.cos(m) * (i - 9), n + Math.sin(m) * (i - 9), { stroke: o.gray ?? l.max, width: 2.5 }), e.circle(t, n, 3, { fill: l.max }), o.format && e.text(o.format(s), t, n + i * 0.52, w.numeralLg, l.max, "center", "top"), o.label && e.text(o.label, t, n + i * 0.52 + 22, { ...w.micro, size: 8 }, l.tertiary, "center", "top");
}
function Xs(e, t, n, i = {}) {
  if (n.length === 0) return;
  const s = Mt(n) ?? [0, 1], o = i.min ?? s[0], r = i.max ?? s[1], a = i.gap ?? 1, c = (t.width - a * (n.length - 1)) / n.length;
  n.forEach((h, d) => {
    if (!Number.isFinite(h)) return;
    const f = gt(h, o, r, i.low ?? l.sunken, i.high ?? l.max);
    e.rect({ x: t.x + d * (c + a), y: t.y, width: c, height: t.height }, { fill: Math.round(f) });
  });
}
function Ns(e, t, n, i, s = {}) {
  const o = Math.max(s.max ?? Math.max(n, i) * 1.15, Number.EPSILON);
  $(e) ? e.roundRect(t, t.height / 2, { stroke: l.hairline, width: 1 }) : e.roundRect(t, t.height / 2, { fill: l.sunken }), e.roundRect({ ...t, width: Math.max(2, t.width * F(n, 0, o) / o) }, t.height / 2, { fill: s.gray ?? l.strong });
  const r = t.x + t.width * F(i, 0, o) / o;
  e.vline(r, t.y - 2, V(t) + 2, l.max, 2);
}
const Wt = [15, 11, 8, 5], si = { ...w.numeral, size: 12, leading: 14 }, $e = { ...w.micro, size: 8 };
function Ws(e, t, n, i, s, o = {}) {
  const r = Math.max(1, L(o.width, 8)), a = Math.max(0, L(i) - r / 2), c = s.map((f) => Math.max(0, L(f.value))), h = c.reduce((f, u) => f + u, 0);
  if (!(h > 0))
    e.arc(t, n, a, 0, Math.PI * 2, { stroke: l.hairline, width: 1 });
  else {
    const u = c.filter((x) => x > 0).length > 1 ? Math.max(0, L(o.gap, 0.07)) : 0;
    let m = o.startAngle ?? -Math.PI / 2;
    c.forEach((x, y) => {
      if (x <= 0) return;
      const M = x / h * Math.PI * 2, g = m + u / 2, p = m + M - u / 2;
      p > g && e.arc(t, n, a, g, p, { stroke: s[y].gray ?? Wt[y % Wt.length], width: r, cap: "butt" }), m += M;
    });
  }
  const d = Math.max(0, (L(i) - r - 4) * 1.9);
  o.value && e.text(o.value, t, n - (o.label ? 5 : 0), Yt(e.measure, o.value, [w.numeralLg, w.numeral, si], d), l.max, "center", "middle"), o.label && e.text(X(e.measure, o.label, $e, d), t, n + 11, $e, l.tertiary, "center", "middle");
}
function _s(e, t, n, i = {}) {
  const s = n.map((d) => Math.max(0, L(d.value))), o = s.reduce((d, f) => d + f, 0);
  if (!(o > 0)) {
    e.roundRect(t, Math.min(2, t.height / 2), { stroke: l.hairline, width: 1 });
    return;
  }
  const r = s.filter((d) => d > 0).length, a = Math.max(0, L(i.gap, 2)), c = Math.max(0, t.width - a * (r - 1));
  let h = t.x;
  s.forEach((d, f) => {
    if (d <= 0) return;
    const u = { x: h, y: t.y, width: c * d / o, height: t.height }, m = n[f].gray ?? Wt[f % Wt.length];
    n[f].pattern === "hatch" ? (e.rect(u, { stroke: m, width: 1 }), e.hatch(u, 4, m, Math.PI / 4, 1)) : e.roundRect(u, Math.min(2, t.height / 2), { fill: m }), h += u.width + a;
  });
}
function Bs(e, t, n, i, s = {}) {
  const o = Y(i, 0, 0, 400);
  if (o === 0 || !(t.width > 0) || !(t.height > 0)) return;
  const r = Y(n, 0, 0, o), a = Y(s.columns, Math.ceil(Math.sqrt(o * t.width / t.height)), 1, o), c = Math.ceil(o / a), h = Math.min(t.width / a, t.height / c), d = Math.max(0.8, h * 0.32);
  for (let f = 0; f < o; f++) {
    const u = t.x + (f % a + 0.5) * h, m = t.y + (Math.floor(f / a) + 0.5) * h;
    f < r ? e.circle(u, m, d, { fill: s.gray ?? l.max }) : e.circle(u, m, Math.max(0.6, d - 0.5), { stroke: l.border, width: 1 });
  }
}
function Gs(e, t, n, i, s, o = {}) {
  const r = Math.max(1, L(o.width, 5)), a = Math.max(0, L(o.gap, 3)), c = o.grays?.length ? o.grays : [15, 12, 9, 7];
  s.forEach((h, d) => {
    const f = L(i) - r / 2 - d * (r + a);
    if (f <= r / 2) return;
    e.arc(t, n, f, 0, Math.PI * 2, { stroke: $(e) ? l.hairline : l.sunken, width: $(e) ? 1 : r, cap: "butt" });
    const u = B(h);
    u > 1e-3 && e.arc(t, n, f, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * u, { stroke: c[d % c.length], width: r, cap: "round" });
  });
}
function js(e, t, n, i = {}) {
  const s = n.filter((M) => Number.isFinite(M)), o = Y(i.bins, 12, 1, 200), r = Mt(s), a = i.min ?? r?.[0] ?? 0;
  let c = i.max ?? r?.[1] ?? 1;
  c > a || (c = a + 1);
  const h = (M) => Math.min(o - 1, Math.max(0, Math.floor((M - a) / (c - a) * o))), d = new Array(o).fill(0);
  for (const M of s) M >= a && M <= c && d[h(M)]++;
  let f = 1;
  for (const M of d) M > f && (f = M);
  const u = i.highlight !== void 0 && Number.isFinite(i.highlight) ? h(i.highlight) : -1, m = 1, x = (t.width - m * (o - 1)) / o, y = V(t);
  d.forEach((M, g) => {
    if (M === 0) return;
    const p = Math.max(1, M / f * (t.height - 1)), b = { x: t.x + g * (x + m), y: y - p, width: x, height: p };
    g === u ? e.rect(b, { fill: l.max }) : $(e) && x >= 4 ? e.rect(b, { stroke: i.gray ?? l.secondary, width: 1 }) : e.rect(b, { fill: i.gray ?? l.secondary });
  }), e.hline(t.x, C(t), y, l.border);
}
function Ys(e, t, n, i, s = {}) {
  const o = Math.min(n.length, i.length);
  if (o < 2) return;
  const r = Mt([...n.slice(0, o), ...i.slice(0, o), ...s.mid ?? []]);
  if (!r) return;
  let a = s.min ?? r[0], c = s.max ?? r[1];
  c === a && (a -= 1, c += 1);
  const h = Ft(e, t, a, c, s), d = [], f = [];
  for (let u = 0; u < o; u++) {
    if (!Number.isFinite(n[u]) || !Number.isFinite(i[u])) continue;
    const m = h.x + u / (o - 1) * h.width;
    d.push({ x: m, y: gt(i[u], a, c, V(h), h.y) }), f.push({ x: m, y: gt(n[u], a, c, V(h), h.y) });
  }
  if (d.length >= 2) {
    const u = [...d, ...[...f].reverse()];
    e.scoped((m) => {
      m.clipRect(h), $(e) ? (m.scoped((x) => {
        x.ctx.beginPath(), u.forEach((y, M) => M === 0 ? x.ctx.moveTo(y.x, y.y) : x.ctx.lineTo(y.x, y.y)), x.ctx.closePath(), x.ctx.clip(), x.hatch(h, 5, l.hairline, Math.PI / 4, 1);
      }), m.polyline(d, { stroke: l.secondary, width: 1 }), m.polyline(f, { stroke: l.secondary, width: 1 })) : m.polygon(u, { fill: l.raised });
    });
  }
  if (s.mid) {
    const u = Me([...s.mid], h, a, c).filter((m) => Number.isFinite(m.y));
    u.length >= 2 && e.polyline(u, { stroke: s.gray ?? l.max, width: 1.5 });
  }
}
function qs(e, t, n, i = {}) {
  const s = n.filter((u) => [u.open, u.high, u.low, u.close].every((m) => Number.isFinite(m)));
  if (s.length === 0) return;
  const o = Mt(s.flatMap((u) => [u.high, u.low, u.open, u.close]));
  let r = i.min ?? o[0], a = i.max ?? o[1];
  a === r && (r -= 1, a += 1);
  const c = Ft(e, t, r, a, { ...i, baseline: i.baseline ?? !1 }), h = c.width / s.length, d = Math.max(1, h - Math.max(1, L(i.gap, h * 0.35))), f = (u) => gt(u, r, a, V(c), c.y);
  s.forEach((u, m) => {
    const x = Math.round(c.x + (m + 0.5) * h) + 0.5, y = u.close >= u.open, M = f(Math.max(u.open, u.close)), g = { x: x - d / 2, y: M, width: d, height: Math.max(1, f(Math.min(u.open, u.close)) - M) };
    e.line(x, f(u.high), x, f(u.low), { stroke: y ? l.strong : l.secondary, width: 1, cap: "butt" }), y ? (e.rect(g, { fill: l.off }), e.rect(g, { stroke: l.max, width: 1 })) : e.rect(g, { fill: l.secondary });
  });
}
function Ds(e, t, n, i = {}) {
  const s = n.length, o = Mt([...n]);
  if (s === 0 || !o) return;
  const r = i.min ?? Math.min(0, o[0]);
  let a = i.max ?? o[1];
  a > r || (a = r + 1);
  const c = Math.max(0, L(i.gap, 1)), h = Math.max(1, (t.width - c * (s - 1)) / s);
  n.forEach((d, f) => {
    if (!Number.isFinite(d)) return;
    const u = Math.max(1, gt(d, r, a, 0, t.height)), m = f === s - 1 && i.highlightLast !== !1;
    e.rect({ x: t.x + f * (h + c), y: V(t) - u, width: h, height: u }, { fill: m ? l.max : i.gray ?? l.tertiary });
  });
}
function Ks(e, t, n, i, s, o, r = {}) {
  const a = s.length, c = L(i);
  if (a < 3 || !(c > 0)) return;
  const h = Y(r.rings, 3, 1, 6), d = (u) => -Math.PI / 2 + u * Math.PI * 2 / a, f = (u, m) => q(t, n, c * m, d(u));
  for (let u = 1; u <= h; u++)
    e.polygon(s.map((m, x) => f(x, u / h)), { stroke: u === h ? l.border : l.hairline, width: 1, join: "miter" });
  s.forEach((u, m) => {
    const x = f(m, 1);
    e.line(t, n, x.x, x.y, { stroke: l.hairline, width: 1, cap: "butt" });
  });
  for (const u of o) {
    const m = s.map((y, M) => f(M, B(u.values[M]))), x = u.gray ?? l.max;
    if (e.polygon(m, { stroke: x, width: 1.5, dash: u.dash }), !u.dash) for (const y of m) e.circle(y.x, y.y, 1.8, { fill: x });
  }
  r.labels !== !1 && s.forEach((u, m) => {
    const x = d(m), y = Math.cos(x), M = Math.abs(y) < 0.3 ? "center" : y > 0 ? "left" : "right";
    e.text(u, t + y * (c + 6), n + Math.sin(x) * (c + 8), w.micro, l.tertiary, M, "middle");
  });
}
function Js(e, t, n, i, s, o = {}) {
  const r = s.length, a = L(i);
  if (r === 0 || !(a > 0)) return;
  const c = Mt([...s]), h = Math.max(o.max ?? c?.[1] ?? 1, Number.EPSILON), d = Y(o.rings, 2, 1, 6);
  for (let x = 1; x <= d; x++)
    e.circle(t, n, a * x / d, { stroke: x === d ? l.border : l.hairline, width: 1, dash: x === d ? void 0 : [2, 3] });
  let f = -1;
  s.forEach((x, y) => {
    Number.isFinite(x) && (f < 0 || x > s[f]) && (f = y);
  });
  const u = Math.PI * 2 / r;
  s.forEach((x, y) => {
    if (!Number.isFinite(x) || x <= 0) return;
    const M = a * F(x / h, 0, 1), g = -Math.PI / 2 + y * u, p = g - u * 0.42, b = g + u * 0.42;
    y === f ? e.sector(t, n, M, p, b, { fill: o.gray ?? l.max }) : $(e) ? e.sector(t, n, M, p, b, { stroke: l.secondary, width: 1, join: "miter" }) : e.sector(t, n, M, p, b, { fill: l.disabled });
  });
  const m = o.labels ?? [];
  m.forEach((x, y) => {
    const M = -Math.PI / 2 + y * Math.PI * 2 / m.length;
    e.text(x, t + Math.cos(M) * (a + 8), n + Math.sin(M) * (a + 8), w.micro, l.tertiary, "center", "middle");
  });
}
function ye(e, t, n = {}) {
  const i = n.radius ?? j.lg, s = $(e), o = n.fill ?? (s ? void 0 : l.surface), r = n.stroke ?? (s ? l.border : void 0);
  return o !== void 0 && e.roundRect(t, i, { fill: o }), n.texture && !s && e.scoped((a) => {
    a.clipRound(t, i), a.dots(t, 5, l.sunken, 0.5);
  }), r !== void 0 && e.roundRect(t, i, { stroke: r, width: n.strokeWidth ?? 1 }), vt(t, tt.md);
}
function Us(e, t, n, i = {}) {
  ye(e, t, { fill: i.fill, stroke: i.stroke, radius: i.radius ?? j.lg, texture: i.texture });
  const s = t.y + 13;
  let o = t.x + tt.md;
  i.icon && (N(e, i.icon, o + 5, s, 12, l.tertiary), o += 17);
  const r = i.accessory ? e.measure(i.accessory, w.micro) + tt.sm : 0, a = C(t) - tt.md - r - o;
  return e.text(X(e.measure, n, w.label, a), o, s, w.label, l.secondary, "left", "middle"), i.accessory && e.text(i.accessory, C(t) - tt.md, s, w.micro, l.tertiary, "right", "middle"), e.hline(t.x + tt.md, C(t) - tt.md, t.y + 24, l.hairline), vt({ x: t.x, y: t.y + 26, width: t.width, height: t.height - 26 }, { left: tt.md, right: tt.md, bottom: tt.md });
}
function Qs(e, t, n, i = l.hairline) {
  const s = W(t);
  if (!n) {
    e.hline(t.x, C(t), s, i);
    return;
  }
  const o = e.measure(n, w.micro), r = 6;
  e.hline(t.x, K(t) - o / 2 - r, s, i), e.hline(K(t) + o / 2 + r, C(t), s, i), e.text(n, K(t), s, w.micro, l.tertiary, "center", "middle");
}
function to(e, t, n, i = {}) {
  const s = i.align ?? "left", o = i.valueStyle ?? w.numeralLg, r = s === "left" ? t.x : s === "right" ? C(t) : K(t), a = V(t) - 5, c = !!i.label, h = c ? V(t) - 18 : W(t);
  let d = r;
  i.icon && s === "left" && (N(e, i.icon, t.x + 7, t.y + 8, 14, l.tertiary), d = t.x + 18);
  const f = i.unit ? e.measure(i.unit, w.caption) + 6 : 0, u = je(
    e.measure,
    n,
    o,
    Math.max(24, C(t) - d - f),
    c ? t.height - 24 : t.height
  ), m = e.measure(n, u);
  if (e.text(n, d, h, u, i.gray ?? l.max, s, "bottom"), i.unit) {
    const x = s === "right" ? d - m - 3 : s === "center" ? d + m / 2 + 3 : d + m + 3;
    e.text(i.unit, x, h - 1, w.caption, l.tertiary, s === "right" ? "right" : "left", "bottom");
  }
  if (i.label && e.text(i.label, r, a, w.label, l.secondary, s, "bottom"), i.delta !== void 0 && i.delta !== 0) {
    const x = i.delta > 0;
    N(e, x ? "caret-up" : "caret-down", C(t) - 8, t.y + 9, 12, l.strong), i.deltaText && e.text(i.deltaText, C(t) - 17, t.y + 9, w.micro, l.secondary, "right", "middle");
  }
}
function oi(e, t, n, i, s = {}) {
  const o = s.align ?? "left", r = o === "left" ? t.x : o === "right" ? C(t) : K(t);
  e.text(n, r, t.y, w.micro, l.tertiary, o, "top"), e.text(i, r, t.y + 12, s.style ?? w.numeral, s.gray ?? l.primary, o, "top");
}
function eo(e, t, n, i, s = {}) {
  const o = W(t);
  if (e.text(n, t.x, o, w.caption, l.secondary, "left", "middle"), e.text(i, C(t), o, w.numeral, s.gray ?? l.primary, "right", "middle"), s.leader) {
    const r = e.measure(n, w.caption), a = e.measure(i, w.numeral), c = t.x + r + 5, h = C(t) - a - 5;
    h > c && e.line(c, o + 2, h, o + 2, { stroke: l.hairline, width: 1, dash: [1, 3], cap: "butt" });
  }
}
function no(e, t, n) {
  n.selected && ($(e) ? (e.roundRect({ x: t.x, y: t.y + 2, width: 2.5, height: t.height - 4 }, 1.5, { fill: l.max }), e.roundRect(t, j.md, { stroke: l.hairline, width: 1 })) : e.roundRect(t, j.md, { fill: l.raised }));
  const i = W(t);
  let s = t.x + tt.md;
  n.checked !== void 0 && (N(e, n.checked ? "check-square" : "square", s + 7, i, 15, n.checked ? l.max : l.disabled), s += 24), n.icon && (N(e, n.icon, s + 8, i, 16, n.selected ? l.max : l.strong), s += 26);
  const o = C(t) - tt.md - (n.chevron ? 14 : 0), r = n.value ? e.measure(n.value, w.numeral) + 10 : 0, a = o - s - r;
  n.subtitle ? (e.textBox(n.title, { x: s, y: i - 15, width: a, height: 16 }, w.bodyStrong, n.selected ? l.max : l.primary, { wrap: !1, vAlign: "middle" }), e.textBox(n.subtitle, { x: s, y: i + 1, width: a, height: 14 }, w.caption, l.tertiary, { wrap: !1, vAlign: "middle" })) : e.textBox(n.title, { x: s, y: t.y, width: a, height: t.height }, w.body, n.selected ? l.max : l.primary, { wrap: !1, vAlign: "middle" }), n.value && e.text(n.value, o, i, w.numeral, n.selected ? l.max : l.secondary, "right", "middle"), n.chevron && N(e, "chevron-right", C(t) - tt.md, i, 12, l.disabled);
}
function ai(e, t, n, i = {}) {
  const s = Number.isFinite(n) ? F(n, 0, 1) : 0, o = i.radius ?? t.height / 2;
  i.track !== void 0 ? e.roundRect(t, o, { fill: i.track }) : $(e) ? e.roundRect(t, o, { stroke: l.hairline, width: 1 }) : e.roundRect(t, o, { fill: l.sunken }), s > 5e-3 && e.roundRect({ ...t, width: Math.min(t.width, Math.max(t.height, t.width * s)) }, o, { fill: i.fill ?? l.max });
  const r = i.ticks && Number.isFinite(i.ticks) ? Math.min(64, Math.floor(i.ticks)) : 0, a = $(e) && i.track === void 0, c = s > 5e-3 ? t.x + Math.min(t.width, Math.max(t.height, t.width * s)) : t.x;
  for (let h = 1; h < r; h++) {
    const d = t.x + t.width * h / r;
    d < c - 1 || !a ? e.vline(d, t.y + (a ? 1 : 0), V(t) - (a ? 1 : 0), l.off) : e.vline(d, t.y + 2, V(t) - 2, l.hairline);
  }
}
function io(e, t, n, i, s = {}) {
  if (!Number.isFinite(n) || n <= 0) return;
  n = Math.min(128, Math.floor(n)), i = Number.isFinite(i) ? Math.max(0, Math.min(n, i)) : 0;
  const o = s.gap ?? 3, r = Math.max(0, (t.width - o * (n - 1)) / n);
  for (let a = 0; a < n; a++) {
    const c = { x: t.x + a * (r + o), y: t.y, width: r, height: t.height }, h = Math.min(2, t.height / 2);
    a < i ? e.roundRect(c, h, { fill: s.fill ?? l.max }) : $(e) && s.track === void 0 ? e.roundRect(c, h, { stroke: l.hairline, width: 1 }) : e.roundRect(c, h, { fill: s.track ?? l.sunken });
  }
}
function ri(e, t, n, i, s = {}) {
  const o = s.width ?? 22, r = s.height ?? 11, a = Number.isFinite(i) ? F(i, 0, 1) : 0;
  e.roundRect({ x: t, y: n - r / 2, width: o, height: r }, 2.5, { stroke: s.gray ?? l.secondary, width: 1 }), e.roundRect({ x: t + o + 1, y: n - 2.5, width: 2, height: 5 }, 1, { fill: s.gray ?? l.secondary });
  const c = o - 4;
  a > 0.02 && e.roundRect({ x: t + 2, y: n - r / 2 + 2, width: Math.max(1.5, c * a), height: r - 4 }, 1, { fill: a < 0.15 ? l.strong : l.max });
}
function ci(e, t, n, i, s = 4, o = {}) {
  const r = o.height ?? 11;
  for (let a = 0; a < s; a++) {
    const c = (a + 1) / s * r;
    e.rect({ x: t + a * 4, y: n + r / 2 - c, width: 2.5, height: c }, { fill: a < i ? l.max : l.hairline });
  }
}
function so(e, t, n = {}) {
  const i = W(t);
  n.title && e.text(n.title, t.x, i, w.label, l.secondary, "left", "middle");
  let s = C(t);
  n.battery !== void 0 && (ri(e, s - 24, i, n.battery), s -= 34), n.signal !== void 0 && (ci(e, s - 14, i, n.signal), s -= 24);
  for (const o of n.icons ?? [])
    N(e, o, s - 7, i, 13, l.secondary), s -= 18;
  n.time && e.text(n.time, s - 4, i, w.numeral, l.primary, "right", "middle");
}
function Zt(e, t, n) {
  return Ln(e + (t - e) * n);
}
function oo(e, t, n, i, s) {
  const r = t - (i - 1) * 9 / 2;
  for (let a = 0; a < i; a++) {
    const c = B(1 - Math.abs(s - a));
    e.circle(r + a * 9, n, 2.2 + 0.4 * c, { fill: Zt(l.border, l.max, c) });
  }
}
function ao(e, t, n, i) {
  if (n.length === 0) return;
  const s = t.width / n.length, o = L(i, -1);
  n.forEach((r, a) => {
    const c = t.x + a * s + s / 2;
    e.text(r, c, W(t) - 2, w.micro, Zt(l.disabled, l.max, B(1 - Math.abs(o - a))), "center", "middle");
  }), o >= 0 && o <= n.length - 1 && e.roundRect({ x: t.x + o * s + s / 2 - 12, y: V(t) - 4, width: 24, height: 2 }, 1, { fill: l.max });
}
function hi(e, t, n, i, s) {
  if (!(s > 0) || s <= i) return;
  $(e) || e.roundRect(t, t.width / 2, { fill: l.sunken });
  const o = Math.max(10, i / s * t.height), r = t.y + n / s * t.height;
  e.roundRect({ x: t.x, y: Math.min(r, V(t) - o), width: t.width, height: o }, t.width / 2, { fill: l.border });
}
function ro(e, t, n, i, s = {}) {
  const o = s.style ?? w.micro, r = s.height ?? 17, a = s.icon ? 14 : 0, c = e.measure(i, o) + 16 + a, h = { x: t, y: n - r / 2, width: c, height: r };
  return s.fill !== void 0 ? e.roundRect(h, r / 2, { fill: s.fill }) : $(e) ? e.roundRect(h, r / 2, { stroke: l.border, width: 1 }) : e.roundRect(h, r / 2, { fill: l.raised }), s.icon && N(e, s.icon, t + 12, n, 11, s.gray ?? l.secondary), e.text(i, t + 8 + a, n, o, s.gray ?? l.primary, "left", "middle"), c;
}
function co(e, t, n, i, s = {}) {
  const o = s.height ?? 16, r = e.measure(i, w.micro) + 14;
  return e.roundRect({ x: t, y: n - o / 2, width: r, height: o }, j.xs, { stroke: s.gray ?? l.border, width: 1 }), e.text(i, t + r / 2, n, w.micro, s.gray ?? l.secondary, "center", "middle"), r;
}
function ho(e, t, n, i) {
  if (i === void 0) {
    e.circle(t, n, 3, { fill: l.max });
    return;
  }
  const s = i > 99 ? "99+" : String(i), o = Math.max(15, e.measure(s, w.micro) + 9);
  e.roundRect({ x: t - o / 2, y: n - 7.5, width: o, height: 15 }, 7.5, { fill: l.max }), e.text(s, t, n, { ...w.micro, size: 9 }, l.off, "center", "middle");
}
function li(e, t, n, i = {}) {
  const s = $(e), o = s ? void 0 : i.primary ? l.max : l.raised, r = s ? i.primary ? l.max : l.secondary : i.primary ? l.off : l.primary;
  o !== void 0 && e.roundRect(t, j.md, { fill: o }), s && e.roundRect(t, j.md, { stroke: i.primary ? l.max : l.border, width: i.primary ? 1.5 : 1 }), i.focused && e.roundRect(vt(t, -2.5), j.md + 2, { stroke: l.max, width: 1.5 });
  const a = i.icon ? 18 : 0, c = e.measure(n, w.bodyStrong), h = K(t) - (c + a) / 2;
  i.icon && N(e, i.icon, h + 7, W(t), 14, r), e.text(n, h + a, W(t), w.bodyStrong, r, "left", "middle");
}
function di(e, t, n, i, s = 32) {
  const o = typeof i == "number" ? B(i) : i ? 1 : 0, r = s * 0.56, a = t + r / 2 + (s - r) * o;
  $(e) ? (e.roundRect({ x: t, y: n - r / 2, width: s, height: r }, r / 2, { stroke: Zt(l.border, l.max, o), width: 1 }), e.circle(a, n, r / 2 - 3, { fill: Zt(l.disabled, l.max, o) })) : (e.roundRect({ x: t, y: n - r / 2, width: s, height: r }, r / 2, { fill: Zt(l.border, l.max, o) }), e.circle(a, n, r / 2 - 2.5, { fill: Zt(l.surface, l.off, o) }));
}
function lo(e, t, n, i = {}) {
  e.scoped((s) => {
    $(e) || s.roundRect(t, j.pill, { fill: l.raised, alpha: i.alpha ?? 1 }), s.roundRect(t, j.pill, { stroke: l.border, width: 1, alpha: i.alpha ?? 1 });
    let o = t.x + 16;
    i.icon && (N(s, i.icon, o + 7, W(t), 14, l.max), o += 24), s.text(n, o, W(t), w.body, l.primary, "left", "middle");
  });
}
function fo(e, t, n, i, s) {
  const o = W(t) - (s ? 10 : 4);
  N(e, n, K(t), o - 18, 30, l.disabled), e.text(i, K(t), o + 10, w.title, l.secondary, "center", "middle"), s && e.textBox(s, { x: t.x + 40, y: o + 22, width: t.width - 80, height: 32 }, w.caption, l.tertiary, { hAlign: "center" });
}
function uo(e, t, n = 0.5) {
  e.rect(t, { fill: l.off, alpha: n });
}
function mo(e, t, n, i, s, o = {}) {
  if (e.circle(t, n, i, { stroke: l.border, width: 1 }), o.ticks !== !1)
    for (let a = 0; a < 360; a += 15) {
      const c = yt(a - s), h = a % 45 === 0, d = q(t, n, i - (h ? 7 : 4), c), f = q(t, n, i - 1, c);
      e.line(d.x, d.y, f.x, f.y, { stroke: h ? l.secondary : l.hairline, width: h ? 1.5 : 1, cap: "butt" });
    }
  const r = [["N", 0], ["E", 90], ["S", 180], ["W", 270]];
  for (const [a, c] of r) {
    const h = q(t, n, i - 16, yt(c - s));
    e.text(a, h.x, h.y, a === "N" ? w.bodyStrong : w.caption, a === "N" ? l.max : l.secondary, "center", "middle");
  }
  if (o.pointer !== void 0) {
    const a = yt(o.pointer - s), c = q(t, n, i - 22, a), h = q(t, n, i - 33, a - 0.16), d = q(t, n, i - 33, a + 0.16);
    if (e.polygon([c, h, d], { fill: l.strong }), o.pointerLabel) {
      const f = q(t, n, i - 40, a);
      e.text(o.pointerLabel, f.x, f.y, w.micro, l.tertiary, "center", "middle");
    }
  }
  e.polygon(
    [{ x: t, y: n - i + 2 }, { x: t - 5, y: n - i - 7 }, { x: t + 5, y: n - i - 7 }],
    { fill: l.max }
  ), o.showValue !== !1 && e.text(`${Math.round(s).toString().padStart(3, "0")}°`, t, n, w.numeralLg, l.max, "center", "middle");
}
function xo(e, t, n, i, s, o) {
  e.scoped((r) => {
    r.clipCircle(t, n, i), r.rotateAbout(t, n, -o * Math.PI / 180);
    const a = n + s * 2, c = { x: t - i * 2, y: a, width: i * 4, height: i * 2 };
    $(e) || r.rect(c, { fill: l.sunken }), r.hatch(c, 5, $(e) ? l.hairline : l.border), r.hline(t - i * 1.4, t + i * 1.4, a, l.max, 1.5);
    for (const h of [-20, -10, 10, 20]) {
      const d = a - h * 2, f = h % 20 === 0 ? 16 : 9;
      r.hline(t - f, t + f, d, l.disabled);
    }
  }), e.line(t - i * 0.5, n, t - i * 0.15, n, { stroke: l.max, width: 2 }), e.line(t + i * 0.15, n, t + i * 0.5, n, { stroke: l.max, width: 2 }), e.circle(t, n, 2, { fill: l.max }), e.circle(t, n, i, { stroke: l.border, width: 1.5 });
}
function Mo(e, t, n, i, s, o, r = "kn") {
  e.circle(t, n, i, { stroke: l.hairline, width: 1, dash: [2, 3] });
  const a = yt(s + 180), c = q(t, n, i, a), h = q(t, n, -i * 0.75, a);
  e.line(h.x, h.y, c.x, c.y, { stroke: l.strong, width: 2 });
  const d = q(c.x, c.y, i * 0.35, a + 2.5), f = q(c.x, c.y, i * 0.35, a - 2.5);
  e.polygon([c, d, f], { fill: l.max }), e.circle(t, n, i * 0.46, { fill: l.off }), e.text(String(o), t, n - 3, w.numeral, l.max, "center", "middle"), e.text(r, t, n + 8, { ...w.micro, size: 8 }, l.tertiary, "center", "middle");
}
function yo(e, t, n, i, s, o = !1) {
  o && e.circle(t, n, i + 4, { stroke: l.strong, width: 1.5, dash: [3, 4] }), $(e) ? e.circle(t, n, i - 1.75, { stroke: l.max, width: 3.5 }) : (e.circle(t, n, i, { fill: l.max }), e.circle(t, n, i - 3.5, { fill: l.off })), e.text(String(s), t, n + 1, { ...w.numeralLg, size: i * 1.05 }, l.max, "center", "middle");
}
function go(e, t, n, i, s) {
  N(e, s === "left" ? "corner-left" : s === "right" ? "corner-right" : s === "uturn" ? "u-turn" : s === "slight-left" ? "arrow-up-left" : s === "slight-right" ? "arrow-up-right" : "arrow-up", t, n, i, l.max, { width: Math.max(2, i / 12) });
}
const xt = {
  /** From one line to the next. */
  lineHeight: 27,
  /** Capitals run from here… */
  capTop: 6,
  /** …for this many rows. */
  capHeight: 16,
  /** Where letters sit. Descenders go five rows below. */
  baseline: 22,
  /** The gray level each brightness, 0 to 4, is drawn at. */
  levels: [2, 4, 5, 7, 15],
  /** The most a text container may hold when it is updated; a page may carry 1000 per container. */
  maxLength: 2e3
}, fi = { font: "Arial, Helvetica, sans-serif", size: 18, weight: 300 }, Ee = { font: "G2 Native", size: 20, weight: 400, leading: xt.lineHeight }, Ke = [
  [4, "!':`ijl|Ι"],
  [5, ",.;¡¦·ÌÍìíĮįİıĺļȷ;·ІіїỉỊị‘’‚′"],
  [6, '"It¹ľłţťŧțίιј₁'],
  [7, " ()/1[\\]r­°ÎÏîïĨĩĪīŀŕŗřǐΪϊЇỈ"],
  [8, "*Jfzª²³ºĳƒΐ“”″‹›⁄⁰⁴⁵⁶⁷⁸⁹₀₂₃₄₅₆₇₈₉ℓ"],
  [9, "L_ks{}ķĹĻĽĿŁźżžΊτгѓґ„•√"],
  [10, "+-<=>EFT^acvxy±ÈÉÊË×çèéêëòóôõö÷ćċčĒēĖėĘęĚěōőśşšŢŤŦơǒșȚΓΕΤέγδεζκνξοςόЃЈГкќџẸẹẺẻẼẽẾếỀềỂểỄễỆệọỏốồổỗộớờởỡợ…∏−∫≠､"],
  [
    11,
    "47Cbdeghnopqu¤§ÇßàáâãäåñøùúûüýþÿāăąĆĊČđğġģĲńņňŋŚŞŠũūůűųŷǎǔǖǘǚǜȘΞΣάήΰαβημπρσυφχϋύϏезопстухэяёєѕўҐạảấầẩẫậắằẳẵặụủỳỵỷỹ∑≤≥"
  ],
  [
    12,
    "0235689?ABDGHKNOPQRSUVY¢¥«¬»¿ÐÑÒÓÔÕÖÙÚÛÜÞðĎďĐĞĠĢħĶŃŅŇŊŌŐŔŖŘŨŪŮŰŲŹŻŽƠưΒΖΗΚΝΠΡθλϗЁЅЕЗТЧабвдийлнрцчьђћỌỎỐỒỔỖỘỚỜỞỠỢỤỦứừửữự†‡∂≈◊"
  ],
  [13, "#$Z£®ÀÁÂÃÄÅØÝĀĂĄŶŸƯΆΈΑΔΘΛΟΥΧΫψωώЄЌЎАБВКНПРСУХЦЬЭЯжфъẞẠẢẤẦẨẪẬẮẰẲẴẶỨỪỬỮỰỲỴỶỸ₿↖↗↘↙"],
  [14, "%XwĦΦΨЏИЙЛОмшыю™↑↓↕"],
  [15, "&¶¼½æœŵΉΌΏΩДщẁẃẅ–—€⅛⅞"],
  [16, "MWm~¾ŴΎΜЂЋМФШЪЫẀẂẄ⅜⅝"],
  [17, "@ŒЖЩЮ‰←→∞"],
  [18, "©Æљњ₩"],
  [19, "№↔"],
  [
    20,
    "Њ‐―‖‥‵※℃℅℉℡ΩÅⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩⅪⅫⅰⅱⅲⅳⅴⅵⅶⅷⅸⅹ⇒⇔∀∃∇∈∋∝∟∠∣∥∧∨∩∪∬∮∴∵∶∷∽≌≒≡≦≧≪≫≮≯⊂⊃⊆⊇⊙⊥⊿⌒①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑴⑵⑶⑷⑸⑹⑺⑻⑼⑽⑾⑿⒀⒁⒂⒃⒄⒅⒆⒇⒈⒉⒊⒋⒌⒍⒎⒏⒐⒑⒒⒓⒔⒕⒖⒗⒘⒙⒚⒛⒜⒝⒞⒟⒠⒡⒢⒣⒤⒥⒦⒧⒨⒩⒪⒫⒬⒭⒮⒯⒰⒱⒲⒳⒴⒵ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ─━│┃┌┍┎┏┐┑┒┓└┕┖┗┘┙┚┛├┝┞┟┠┡┢┣┤┥┦┧┨┩┪┫┬┭┮┯┰┱┲┳┴┵┶┷┸┹┺┻┼┽┾┿╀╁╂╃╄╅╆╇╈╉╊╋═╞╡╪╭╮╯╰╱╲╳▁▂▃▄▅▆▇█▉▊▋▌▍▎▏▒▔▕■□▣▤▥▦▧▨▩▲△▶▷▼▽◀◁◆◇◈○◌◎●◐◑◢◣◤◥◯★☆☉☎☏☜☞♀♁♂♠♡♣♤♥♧♨♩♪♬♭♯✅、。〃々〆〇〈〉《》「」『』【】〒〓〔〕〖〗〜〝〞〡〢〣〤〥〦〧〨〩ぁあぃいぅうぇえぉおかがきぎくぐけげこごさざしじすずせぜそぞただちぢっつづてでとどなにぬねのはばぱひびぴふぶぷへべぺほぼぽまみむめもゃやゅゆょよらりるれろゎわゐゑをんゔ゛゜ゝゞァアィイゥウェエォオカガキギクグケゲコゴサザシジスズセゼソゾタダチヂッツヅテデトドナニヌネノハバパヒビピフブプヘベペホボポマミムメモャヤュユョヨラリルレロヮワヰヱヲンヴヵヶヷヸヹヺ・ーヽヾ！＂＃＄％＆＇（）＊＋，－．／０１２３４５６７８９：；＜＝＞？＠ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ［＼］＾＿｀ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ｛｜｝～￠￡￢￣￥￦"
  ],
  [21, "Љ"],
  [24, "☺✨❤"],
  // The ideographic space: a blank exactly as wide as a block character.
  [20, "　"]
], ui = [
  [
    -2,
    `   \\( (<(?/ /&///4/@/A/J/c/d/e/g/o/q@Y@\\A\\F I K K<K?L"L'L*L+L-L<L=L?L\\L^L{L~P4PJTJX X<X?Y#Y&Y@YcYdYeYoYqZ Z<Z?[ [<[?\\\\bYb\\eYe\\fJg\\h\\mYm\\n\\oYo\\pYp\\q\\r { {<{?`
  ],
  [
    -1,
    ` ! " $ % & ' ) * + , - . 1 2 7 : ; < = > ? @ I J S T V X Y Z ] ^ _ \` c d e f g i m n o q r s u v w { } ~! !?!\\" ")"2"?"J"X"Z"]"}# #T#\\$ $$$&$)$2$@$\\$]$}% %)%2%?%J%X%Z%\\%]%}& &T&\\' ')'2'?'J'X'Z']'}("(%(&('((()(*(+(-(0(2(3(4(5(6(8(9(=(>(@(C(G(I(J(O(Q(S(U(W(X(Z(\\(](^(c(d(e(f(g(m(n(o(p(q(r(s(t(u(v(w(y({(}(~) )))2);)I)T)X)Z)\\)])}* *)*2*?*J*X*Z*\\*]*}+ +)+2+?+J+X+Z+\\+]+}, ,?,\\- -)-2-?-J-X-Z-\\-]-}. .?.\\/!/#/%/(/)/*/+/,/-/./0/2/3/5/6/8/9/:/;/</=/>/?/C/G/I/O/Q/S/U/W/X/Z/\\/]/^/_/a/f/i/m/n/p/r/s/t/u/v/w/x/y/z/{/}/~0 0)020;0I0T0X0Z0\\0]0}2 2"2%2&2'2)2*2+2-222<2=2>2?2@2I2J2S2T2X2Z2\\2]2^2c2d2e2g2o2q2{2}2~3 3)323;3I3T3X3Z3\\3]3}4 4W4\\5 5)525X5Z5\\5]5}6 6)626;6I6T6X6Z6\\6]6}7 7&7/747@7A7J7c7d7e7g7o7q8 8)828;8I8T8X8Z8\\8]8}9 9)929;9I9T9X9Z9\\9]9}: :\\; ;?;\\< <)<2<?<J<X<Z<\\<]<}= =)=2=?=J=X=Z=\\=]=}> >)>2>?>J>X>Z>\\>]>}? ?!?"?%?'?)?*?+?,?-?.?/?2?4?;?=?>?A?J?T?X?Z?\\?]?^?_?g?}?~@ @)@1@2@7@?@I@S@T@V@W@X@Z@]@_@g@}A1A7A?ATAVAWAYB B)B2BIBSBTBXBZB\\B]B}D D)D2D;DIDTDXDZD\\D]D}E F%F&F*F+F,F-F.F/F4F:F;F<F=F>F@FAFJF^F_FaFcFdFeFgFmFnFoFqFrFuF{F~G G)G2G?GIGTGWGXGZG\\G]G}I&I(I)I0I2I3I6I8I9I@ICIGIIIOIQISIXIZI\\I]IcIdIeIfIgIoIqI}J J)J2JXJZJ\\J]J}K"K%K&K'K(K)K*K+K-K0K2K3K4K5K6K8K9K=K>K@KCKGKIKJKOKQKSKUKWKXKYKZK\\K]K^KcKdKeKfKgKmKnKoKpKqKrKsKtKuKvKwKyK{K}K~L L%L(L0L1L3L6L7L8L9LCLGLOLQLSLTLVLWLYLfLuLvLwLyO O)O2O;OIOTOXOZO\\O]O}P P!P"P#P%P&P'P(P)P*P+P,P-P.P/P0P2P3P6P8P9P:P;P<P=P>P?P@PAPCPGPIPOPQPSPTPXPZP\\P]P_PaPcPdPePgPiPmPnPoPpPqPrPuP{P}P~Q Q)Q2Q;QIQTQXQZQ\\Q]Q}R R"R%R&R'R)R*R+R-R2R<R=R>R?R@RIRJRSRTRXRZR\\R]R^RcRdReRgRoRqR{R}R~S S&S)S2S@SISSSTSWSXSZS\\S]ScSdSeSoSqS}T T#T&T(T/T0T2T3T4T6T8T9T?T@TATCTGTOTQTSTaTcTdTeTgTmTnToTpTqTrTsTuTvTwTxTyTzU U)U2UXUZU\\U]U}V V&V/V4V@VAVJVcVdVeVgVoVqW W&W)W/W2W4W@WAWJWSWXWZW\\W]WcWdWeWgWoWpWqW}X"X%X&X'X(X)X*X+X-X0X2X3X4X5X6X8X9X=X>X@XCXGXIXJXOXQXSXUXWXXXZX\\X]X^XcXdXeXfXgXmXnXoXpXqXrXsXtXuXvXwXyX{X}X~Y Y/Y4Y<YAYJYaYgYmYnYpYrYsYuZ"Z%Z&Z'Z(Z)Z*Z+Z-Z0Z2Z3Z4Z5Z6Z8Z9Z=Z>Z@ZCZGZIZJZOZQZSZUZWZXZZZ\\Z]Z^ZcZdZeZfZgZmZnZoZpZqZrZsZtZuZvZwZyZ{Z}Z~["[%[&['[([)[*[+[-[0[2[3[4[5[6[8[9[=[>[@[C[G[I[J[O[Q[S[U[W[X[Z[\\[][^[c[d[e[f[g[m[n[o[p[q[r[s[t[u[v[w[y[{[}[~\\1\\7\\?\\T\\V\\W\\Y^ ^)^2^?^J^X^Z^\\^]^}_ _?_\\\` a a1a3a?aSaTaYa\\b b)b1b2b7b?bIbSbTbVbWbXbZb]b_bcbdbebgbobqb}cYc\\e e&e)e1e2e7e?e@eIeSeTeVeWeXeZe]ecedeeegeoeqe}f f&f,f.f/f4f:f;f?f@fAf_fafcfdfefffgfmfnfofpfqfrfsfug g)g1g2g7g?gIgTgVgXgZg]g}h h)h1h2h7h?hShThVhXhYhZh]hchdhehohqh}i i\\j j\\k kTk\\m m)m1m2m7m?mSmTmVmXmZm]mcmdmemomqm}n n)n1n2n7n?nSnTnVnXnYnZn]ncndnenonqn}o o)o1o2o7o?oIoSoToVoWoXoZo]o_ocodoeogoooqo}p p)p1p2p7p?pIpSpTpVpWpXpZp]p_pcpdpepgpopqp}q q1q7q?qIqTqVr)r,r.r/r2r4r;r@rArIrJrTrXrYrZr\\r]r_rcrdrergrorqr}s1sTsYs\\t t\\u uTuYu\\v)vJvTvXvZv\\v]v}w)wJwTwXwZw\\w]w}x xTx\\y)yJyTyXyZy\\y]y}z zTz\\{"{%{&{'{({){*{+{-{0{2{3{4{5{6{8{9{={>{@{C{G{I{J{O{Q{S{U{W{X{Z{\\{]{^{c{d{e{f{g{m{n{o{p{q{r{s{t{u{v{w{y{{{}{~} })}2}?}J}X}Z}\\}]}}~ ~)~2~?~J~X~Z~\\~]~}`
  ],
  [
    1,
    " j!#!/!4!A!J!a!j!s!x!z\"4\"7\"V\"a\"f\"t#!###$#,#.#/#4#:#;#A#_#`#a#f#i#j#s#t#v#w#x#y#z$A$J$T$V$Y$a$f$s$t$v$w$x$y$z%4%a%f%t&!&#&$&,&.&/&4&:&;&A&_&`&a&f&i&j&s&v&w&x&y&z'4'7'V'a'f't*4*a*f*t+4+a+f+t,#,/,4,A,J,a,j,s,x,z-4-a-f-t.#./.4.A.J.a.j.s.x.z4!4#4$4,4.4/444:4;4?4A4J4_4`4a4i4j4s4t4u4v4w4x4y4z7\"7$7'71777T7V7Y7`7j:#:/:4:A:J:a:j:s:x:z;#;/;4;A;J;a;j;s;x;z<4<a<f<t=4=a=f=t>4>a>f>t?j?s?t?yA!A#A$A,A.A/A:A;AAAJA_A`AaAjAsAxAzC!C#C$C,C.C/C1C4C7C:C;CACJCVCYC_C`CaCfCjCsCtCvCwCxCyCzE!E#E$E,E.E/E7EAETEVEYE_E`EiEjEsExEzF$F1F7FTFVFYF`L!L#L$L,L.L/L:L;LAL_L`LjLxLzSjT$T7TVTYT`TjV\"V$V'V1V7VTVVVYV`VjY$Y7YTYVYYY`\\!\\#\\$\\,\\.\\/\\:\\;\\A\\J\\_\\`\\a\\j\\s\\x\\z^4^a^f^t_#_/_4_A_J_a_j_s_x_z`#`/`1`4`7`A`J`T`V`Y`a`f`s`t`v`w`x`y`za!a#a$a,a.a/a4a:a;aAa_a`aaasaxazc!c\"c#c$c%c'c*c+c,c-c.c/c4c5c:c;c<c=c>cAcJcUc^c_c`cacjcsctcvcwcxcyczc{c~f$f7fTfVfYf`hji#i4iiijisixizj#j4jijjjsjxjzk!k#k$k,k.k/k4k:k;kAk_k`kakfkikjksktkvkwkxkzmjnjr#r$r`rxrzs!s#s$s,s.s/s4s:s;sAsJs_s`sasisjssstsvswsxsyszt!t#t$t,t.t/t4t;tAtJt_t`tftjtstvtwtxtytzu!u#u$u,u.u/u4u:u;uAu_u`uaujusuxuzv$v1v`vfvsvtvvvwvxvyvzw$w1w`wfwswtwvwwwxwywzx!x#x$x,x.x/x4x:x;xAxJx_x`xaxfxixjxsxtxvxwxxxyxzy$y1y`yfysytyvywyxyyyzz!z#z$z,z.z/z4z:z;zAz_z`zazfzizjzsztzvzwzxzyzz}4}a}f}t~4~a~f~t"
  ],
  [
    2,
    "gjqj"
  ],
  [
    3,
    "$j`j"
  ]
], mi = [
  [[-2, 1, 1, 0], "¥©®°±²³¼½¾¿×÷Ω…‰′″№™←↑→↓↔↕≈≠≤≥─━│┌┐└┘├┤┬┴┼═╭╮╯╰▁▂▃▄▅▆▇█▉▊▋▌▍▎▏▒■□▲△▶▷▼▽◀◁◆◇○●◐◑◯★☆☎♠♣♥♪"],
  [[-2, 0, -1, 0], "«·»–—‘’“”•"],
  [[-1, -1, -1, 0], "ÒÖÙÜß"],
  [[-1, 0, 0, 1], "èéòóö"],
  [[-2, 2, 2, 0], "£π↙∑"],
  [[-1, 2, 2, 1], "§↗↘∞"],
  [[-2, 0, 0, -1], "Ìàáä"],
  [[-2, 0, 0, 0], "ùúü"],
  [[-1, 0, 0, -1], "ÀÄ"],
  [[-1, -1, 0, 0], "ÈÉ"],
  [[-1, 2, 2, 0], "€↖"],
  [[-3, -2, -2, -1], "¡"],
  [[-2, 2, 2, -1], "¶"],
  [[-1, 0, 0, 0], "ç"],
  [[-3, -2, -2, 0], "ì"],
  [[-2, -2, -2, 0], "í"],
  [[-2, -1, -1, 0], "ñ"],
  [[1, 5, 5, 2], "√"]
], ge = /* @__PURE__ */ new Map();
for (const [e, t] of Ke) for (const n of t) ge.set(n, e);
const Je = /* @__PURE__ */ new Map();
for (const [e, t] of ui) {
  const n = [...t];
  for (let i = 0; i + 1 < n.length; i += 2) Je.set(n[i] + n[i + 1], e);
}
const Ue = /* @__PURE__ */ new Map();
for (const [e, t] of mi) for (const n of t) Ue.set(n, e);
function xi(e) {
  return e === " " ? 0 : e >= "a" && e <= "z" ? 1 : e >= "A" && e <= "Z" ? 2 : e >= "0" && e <= "9" ? 3 : -1;
}
const Mi = 4, yi = " ,.;:-_", wo = Ke.map(([, e]) => e).join(""), gi = [
  [19968, 40959, 20],
  [44032, 55203, 18]
];
function Qe(e) {
  const t = e.codePointAt(0) ?? 0;
  if (!(t < 19968)) {
    for (const [n, i, s] of gi) if (t >= n && t <= i) return s;
  }
}
function tn(e) {
  return ge.has(e) || Qe(e) !== void 0;
}
function wi(e) {
  let t = "";
  for (const n of e) n !== `
` && !tn(n) && !t.includes(n) && (t += n);
  return t;
}
function Ut(e, t = "") {
  const n = ge.get(e) ?? Qe(e) ?? Mi;
  if (t === "") return n;
  const i = Je.get(e + t);
  if (i !== void 0) return n + i;
  const s = xi(t);
  return n + (s < 0 ? 0 : Ue.get(e)?.[s] ?? 0);
}
function Tt(e) {
  const t = [...e];
  let n = 0;
  for (let i = 0; i < t.length; i++) n += Ut(t[i], t[i + 1]);
  return n;
}
function Qt(e, t) {
  const n = [];
  for (const i of e.split(`
`)) {
    const s = [...i];
    let o = 0;
    for (s.length === 0 && n.push(""); o < s.length; ) {
      let r = 0, a = o, c = -1;
      for (; a < s.length; ) {
        const h = Ut(s[a], s[a + 1]);
        if (r + h > t && a > o) break;
        r += h, a++, yi.includes(s[a - 1]) && (c = a);
      }
      a < s.length && c > o && (a = c), n.push(s.slice(o, a).join("").replace(/ +$/, "")), o = a;
    }
  }
  return n;
}
function pi(e, t, n) {
  if (n === "left" || e === "") return e;
  const i = t - Tt(e), s = n === "center" ? i / 2 : i;
  let o = e;
  for (; Tt(" " + o) - Tt(e) <= s; ) o = " " + o;
  return o;
}
function kt(e) {
  return (e.border ?? 0) + (e.padding ?? 0);
}
function zt(e) {
  const t = kt(e);
  return { x: e.x + t, y: e.y + t, width: e.width - 2 * t, height: e.height - 2 * t };
}
function po(e, t, n, i, s = 1, o = {}) {
  const r = kt(o);
  return { name: e, x: t, y: n, width: i, height: Math.max(1, s) * xt.lineHeight + 2 * r, ...o };
}
const mt = {
  /** From one row to the next. */
  row: 40,
  /** Where a row's words start: this far in, on a line this far down. */
  textInset: 12,
  textTop: 7,
  /** What a box fitted to its words (`itemWidth: 0`) adds to their width. */
  fitted: 26,
  /** The corner radius of the box round the row in focus; it is one pixel wide, at full brightness. */
  radius: 6,
  /** Text brightness, 0 to 4: the row in focus, and the others. */
  focus: 4,
  rest: 0
}, Lt = {
  /** A swipe moves the text one line. */
  step: xt.lineHeight,
  /** The mark: this far in from the container's right edge, this wide, this far from its top and bottom, at this gray level. */
  inset: 10,
  width: 4,
  margin: 6,
  level: 3
};
function bo(e, t, n, i, s, o, r = {}) {
  const a = kt(r);
  return { name: e, x: t, y: n, width: i, height: Math.max(1, s) * mt.row + 2 * a, items: [...o], ...r };
}
function _t(e, t) {
  const i = Qt(e, zt(t).width).length * xt.lineHeight + 2 * (t.padding ?? 0);
  return Math.max(0, i - (t.height - 2 * (t.border ?? 0)));
}
function Bt(e, t, n = 0) {
  const i = mt.row, s = e.height - 2 * kt(e), o = Math.max(0, e.items.length * i - s), r = Math.max(0, t - 1) * i, a = (Math.min(e.items.length - 1, t + 1) + 1) * i;
  let c = n;
  return a - c > s && (c = Math.ceil((a - s) / i) * i), r < c && (c = r), Math.min(o, Math.max(0, c));
}
function bi(e, t) {
  const n = Lt.inset + 4 - kt(t);
  if (n <= 0) return e;
  const i = zt(t).width - n;
  return e.split(`
`).map(
    (s) => Qt(s, i).map((o, r) => r > 0 ? o.replace(/^ +/, "") : o).join(`
`)
  ).join(`
`);
}
function Li(e, t) {
  const n = [], i = wi(e);
  i && n.push(`the glasses' font has no ${[...i].map((a) => `"${a}"`).join(", ")}`);
  const s = zt(t), o = Qt(e, s.width).length, r = Math.floor(s.height / xt.lineHeight);
  return o > r && !t.scroll && n.push(`${o} lines in room for ${r}`), e.length > xt.maxLength && n.push(`${e.length} characters; a container holds ${xt.maxLength}`), n;
}
const ki = "▏▎▍▌▋▊▉█", Ci = "▁▂▃▄▅▆▇█", en = 20;
function Lo(e, t, n = {}) {
  const i = Math.max(1, Math.floor(t)), s = n.track ?? "─", o = Math.round(Math.min(1, Math.max(0, Number.isFinite(e) ? e : 0)) * i * 8), r = Math.floor(o / 8), a = o % 8;
  let c = "█".repeat(r);
  a > 0 && (c += ki[a - 1]);
  const h = i - r - (a > 0 ? 1 : 0);
  return s === "" ? c : c + s.repeat(Math.max(0, h));
}
function ko(e, t = {}) {
  const n = t.min ?? 0, i = t.max ?? Math.max(n + 1e-9, ...e);
  let s = "";
  for (const o of e) {
    const r = Math.min(1, Math.max(0, (o - n) / (i - n || 1)));
    s += Ci[Math.min(7, Math.max(0, Math.round(r * 8) - 1))];
  }
  return s;
}
function Co(e, t, n = {}) {
  const i = n.on ?? "●", s = n.off ?? "○", o = Math.min(t, Math.max(0, Math.round(e)));
  return i.repeat(o) + s.repeat(Math.max(0, t - o));
}
function Ho(e, t) {
  let n = e;
  for (; Tt(n + " ") <= t + 3; ) n += " ";
  return n;
}
function vo(e) {
  let t = "";
  for (const [n, i] of e) {
    for (; Tt(t + " ") <= n + 3; ) t += " ";
    t += i;
  }
  return t;
}
const nn = "　", Vo = 5, Nt = {
  0: ["###", "# #", "# #", "# #", "###"],
  1: [" # ", "## ", " # ", " # ", "###"],
  2: ["###", "  #", "###", "#  ", "###"],
  3: ["###", "  #", "###", "  #", "###"],
  4: ["# #", "# #", "###", "  #", "  #"],
  5: ["###", "#  ", "###", "  #", "###"],
  6: ["###", "#  ", "###", "# #", "###"],
  7: ["###", "  #", "  #", "  #", "  #"],
  8: ["###", "# #", "###", "# #", "###"],
  9: ["###", "# #", "###", "  #", "###"],
  ":": [" ", "#", " ", "#", " "],
  ".": [" ", " ", " ", " ", "#"],
  ",": [" ", " ", " ", " ", "#"],
  "'": ["#", "#", " ", " ", " "],
  "!": ["#", "#", "#", " ", "#"],
  " ": [" ", " ", " ", " ", " "],
  "-": ["  ", "  ", "##", "  ", "  "],
  "+": ["   ", " # ", "###", " # ", "   "],
  "=": ["   ", "###", "   ", "###", "   "],
  "/": ["  #", "  #", " # ", "#  ", "#  "],
  "%": ["# #", "  #", " # ", "#  ", "# #"],
  "°": ["###", "# #", "###", "   ", "   "],
  "?": ["###", "  #", " ##", "   ", " # "],
  A: ["###", "# #", "###", "# #", "# #"],
  B: ["## ", "# #", "## ", "# #", "## "],
  C: ["###", "#  ", "#  ", "#  ", "###"],
  D: ["## ", "# #", "# #", "# #", "## "],
  E: ["###", "#  ", "## ", "#  ", "###"],
  F: ["###", "#  ", "## ", "#  ", "#  "],
  G: ["###", "#  ", "# #", "# #", "###"],
  H: ["# #", "# #", "###", "# #", "# #"],
  I: ["###", " # ", " # ", " # ", "###"],
  J: ["  #", "  #", "  #", "# #", "###"],
  K: ["# #", "# #", "## ", "# #", "# #"],
  L: ["#  ", "#  ", "#  ", "#  ", "###"],
  M: ["#   #", "## ##", "# # #", "#   #", "#   #"],
  N: ["#  #", "## #", "# ##", "#  #", "#  #"],
  O: ["###", "# #", "# #", "# #", "###"],
  P: ["###", "# #", "###", "#  ", "#  "],
  Q: ["###", "# #", "# #", "###", "  #"],
  R: ["###", "# #", "## ", "# #", "# #"],
  S: ["###", "#  ", "###", "  #", "###"],
  T: ["###", " # ", " # ", " # ", " # "],
  U: ["# #", "# #", "# #", "# #", "###"],
  V: ["# #", "# #", "# #", "# #", " # "],
  W: ["#   #", "#   #", "# # #", "## ##", "#   #"],
  X: ["# #", "# #", " # ", "# #", "# #"],
  Y: ["# #", "# #", "###", " # ", " # "],
  Z: ["###", "  #", " # ", "#  ", "###"]
}, To = Object.keys(Nt).join(""), Gt = (e) => Nt[e] ?? Nt[e.toUpperCase()] ?? Nt["?"], we = (e) => Math.max(0, Math.round(e.gap ?? 1)), sn = (e) => e.dot !== void 0 && [...e.dot].length === 1 && Ut(e.dot) === en ? e.dot : "█";
function on(e, t) {
  const n = " ".repeat(t);
  return [0, 1, 2, 3, 4].map((i) => e.map((s) => s[i]).join(n));
}
const an = (e, t) => e.map((n) => n.replace(/#/g, t).replace(/ /g, nn)).join(`
`);
function oe(e, t = {}) {
  return an(on([...e].map(Gt), we(t)), sn(t));
}
function Ao(e, t = {}) {
  const n = [...e].map(Gt);
  return (n.reduce((s, o) => s + o[0].length, 0) + Math.max(0, n.length - 1) * we(t)) * en;
}
function So(e, t, n = 4) {
  const i = Math.min(4, Math.max(0, Math.round(n))), s = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1;
  return s <= 0 ? ["", i] : [e, Math.min(i, Math.max(0, Math.ceil(s * (i + 1)) - 1))];
}
function Io(e, t) {
  const n = [...e], i = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1;
  return n.slice(0, Math.round(i * n.length)).join("").replace(/\s+$/, "");
}
function Zo(e, t, n = 60) {
  const s = (1 - (Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 1)) * Math.max(0, n);
  if (s < 3 || e === "") return e;
  let o = " ";
  for (; Tt(o + " ") <= s + 2; ) o += " ";
  return e.split(`
`).map((r) => r === "" ? r : o + r).join(`
`);
}
function Ro(e, t, n, i = 0) {
  const s = Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1;
  return (e + (t - e) * s).toFixed(Math.max(0, i));
}
function Oo(e, t, n, i = {}) {
  const s = Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 1;
  if (s >= 1 || e === t) return oe(t, i);
  if (s <= 0) return oe(e, i);
  const o = [...e].map(Gt), r = [...t].map(Gt);
  if (o.length !== r.length || o.some((h, d) => h[0].length !== r[d][0].length)) return oe(s < 0.5 ? e : t, i);
  const a = Math.min(6, Math.max(0, Math.round(s * 6))), c = o.map((h, d) => {
    if (h === r[d]) return h;
    const f = " ".repeat(h[0].length), u = i.down ? [...r[d], f, ...h] : [...h, f, ...r[d]], m = i.down ? 6 - a : a;
    return u.slice(m, m + 5);
  });
  return an(on(c, we(i)), sn(i));
}
const Hi = {
  corner: "◢◣◤◥",
  dot: "○◎●◎",
  level: "▁▃▅▇▅▃",
  half: "◐◑"
};
function $o(e, t = Hi.corner, n = 160) {
  const i = [...t];
  if (i.length === 0) return "";
  const s = Math.max(1, n), o = Math.floor((Number.isFinite(e) ? Math.max(0, e) : 0) / s);
  return Zn((o + 1) * s), i[o % i.length];
}
function rn(e, t, n, i = 4, s = 0, o = n) {
  const r = xt.levels[Math.min(4, Math.max(0, Math.round(i)))], a = Qt(t, n.width), c = e.font?.find(Ee)?.face.glyphs ?? null;
  e.scoped(() => {
    e.clipRect(o), a.forEach((h, d) => {
      const f = n.y + d * xt.lineHeight - s;
      if (f >= o.y + o.height || f + xt.lineHeight <= o.y) return;
      const u = [...h];
      let m = n.x;
      u.forEach((x, y) => {
        x !== " " && x !== nn && tn(x) && (c?.[x] ? e.text(x, m, f, Ee, r, "left", "top") : e.text(x, m, f + xt.baseline - 15, fi, r, "left", "top")), m += Ut(x, u[y + 1]);
      });
    });
  });
}
function cn(e, t) {
  const n = Math.min(5, Math.max(0, t.border ?? 0));
  if (n <= 0) return;
  const i = n / 2;
  e.roundRect(
    { x: t.x + i, y: t.y + i, width: t.width - n, height: t.height - n },
    Math.max(0, Math.min(10, t.radius ?? 0) - i),
    { stroke: Math.min(15, Math.max(0, t.borderColor ?? 15)), width: n }
  );
}
function hn(e, t, n, i = 4, s = 0) {
  if (cn(e, t), n.trim() === "") return;
  const o = Math.min(5, Math.max(0, t.border ?? 0)), r = { x: t.x + o, y: t.y + o, width: t.width - 2 * o, height: t.height - 2 * o }, a = _t(n, t), c = Math.min(a, Math.max(0, s));
  if (rn(e, n, zt(t), i, c, r), a > 0) {
    const h = t.height - 2 * Lt.margin, d = Math.max(Lt.width, h * r.height / (r.height + a));
    e.roundRect(
      { x: t.x + t.width - Lt.inset, y: t.y + Lt.margin + (h - d) * c / a, width: Lt.width, height: d },
      1,
      { fill: Lt.level }
    );
  }
}
function ln(e, t, n = 0, i) {
  cn(e, t);
  const s = Math.min(5, Math.max(0, t.border ?? 0)), o = { x: t.x + kt(t), y: t.y + kt(t), width: t.width - 2 * kt(t), height: t.height - 2 * kt(t) }, r = Math.min(t.items.length - 1, Math.max(0, Math.round(n))), a = i ?? Bt(t, r);
  e.scoped(() => {
    e.clipRect({ x: t.x + s, y: t.y + s, width: t.width - 2 * s, height: t.height - 2 * s }), t.items.forEach((c, h) => {
      const d = o.y + h * mt.row - a;
      if (d >= t.y + t.height || d + mt.row <= t.y) return;
      const f = Math.min(o.width, Tt(c) + mt.fitted), u = t.itemWidth === 0 ? f : Math.min(o.width, t.itemWidth ?? o.width);
      h === r && (t.focusBox ?? !0) && e.roundRect({ x: o.x + 0.5, y: d + 0.5, width: u - 1, height: mt.row - 1 }, mt.radius, { stroke: 15, width: 1 });
      const m = { x: o.x + mt.textInset, y: d + mt.textTop, width: 4096, height: xt.lineHeight }, x = { x: o.x, y: d, width: o.width, height: mt.row };
      rn(e, c.replace(/\n/g, " "), m, h === r ? mt.focus : mt.rest, 0, x);
    });
  });
}
function dn(e = null, t = 2) {
  const n = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  return (s) => {
    const { content: o, brightness: r, width: a, height: c } = s, h = `${s.border ?? 0}/${s.borderColor ?? 15}/${s.radius ?? 0}/${s.padding ?? 0}`, d = s.list ? `${a}x${c}:${h}:list:${s.list.itemWidth ?? "-"}:${s.list.focusBox ?? !0}:${s.list.focus}:${s.scroll ?? "-"}:${s.list.items.join("\0")}` : `${a}x${c}:${h}:${r}:${s.scroll ?? 0}:${o}`, f = n.get(d);
    if (f) return f;
    let u = i.get(`${a}x${c}`);
    u || (u = new kn({ width: a, height: c, supersample: t }), e && u.useFont(e, "auto"), i.set(`${a}x${c}`, u)), u.clear(0);
    const m = { name: "", x: 0, y: 0, width: a, height: c, border: s.border, borderColor: s.borderColor, radius: s.radius, padding: s.padding };
    s.list ? ln(u, { ...m, items: s.list.items, itemWidth: s.list.itemWidth, focusBox: s.list.focusBox }, s.list.focus, s.scroll) : hn(u, m, o, r, s.scroll ?? 0);
    const x = Uint8Array.from(u.toLevels());
    return n.size > 256 && n.clear(), n.set(d, x), x;
  };
}
const ae = {
  width: 576,
  height: 288,
  images: 4,
  others: 8,
  image: { minWidth: 20, maxWidth: 288, minHeight: 20, maxHeight: 144 }
}, vi = [137, 80, 78, 71];
async function Vi(e) {
  if (typeof createImageBitmap != "function") throw new Error("no image decoder");
  const t = await createImageBitmap(new Blob([e])), { width: n, height: i } = t, o = (typeof OffscreenCanvas < "u" ? new OffscreenCanvas(n, i) : Object.assign(document.createElement("canvas"), { width: n, height: i })).getContext("2d", { willReadFrequently: !0 });
  if (!o) throw new Error("no 2d context");
  o.drawImage(t, 0, 0), t.close?.();
  const r = o.getImageData(0, 0, n, i).data, a = new Uint8Array(n * i);
  for (let c = 0, h = 0; c < a.length; c++, h += 4)
    a[c] = Math.round(r[h] * 0.299 + r[h + 1] * 0.587 + r[h + 2] * 0.114);
  return { width: n, height: i, gray: a };
}
function bt(e, ...t) {
  if (!e || typeof e != "object") return;
  const n = e;
  for (const i of t) if (n[i] !== void 0 && n[i] !== null) return n[i];
}
const nt = (e, ...t) => {
  const n = bt(e, ...t);
  return n === void 0 ? void 0 : Number(n);
};
class fn {
  width = ae.width;
  height = ae.height;
  /** The link being simulated. Assign a different profile to change it mid-run. */
  link;
  /** What is lit now, one level (0..15) per pixel. Updated in place. */
  levels;
  /** Goes up by one every time the picture changes. */
  version = 0;
  /** Everything that has crossed the link, oldest first. */
  log = [];
  /** Calls that broke a rule of the platform. Should stay empty. */
  violations = [];
  /** Called after the picture changes. */
  onChange;
  clock;
  manual;
  strict;
  decode;
  paintText;
  page = null;
  queue = [];
  freeAt = -1 / 0;
  imageInFlight = !1;
  handlers = /* @__PURE__ */ new Set();
  decoding = /* @__PURE__ */ new Set();
  timer = null;
  constructor(t = {}) {
    this.link = t.link ?? qt.g2, this.clock = t.clock ?? (() => performance.now()), this.manual = t.manual ?? !1, this.strict = t.strict ?? !0, this.decode = t.decode ?? Vi, this.paintText = t.paintText, this.levels = new Uint8Array(this.width * this.height);
  }
  /** The containers of the current page, back to front. Empty before a page exists. */
  get containers() {
    return this.page ?? [];
  }
  /** Is something crossing the link right now? */
  get busy() {
    return this.queue.length > 0;
  }
  /** When the link will next be free, on the simulation's clock. */
  get idleAt() {
    return Math.max(this.freeAt, this.clock());
  }
  /**
   * When the next thing lands, or Infinity if nothing is on its way. With a
   * manual clock, this is the next moment worth advancing to.
   */
  get nextAt() {
    return this.queue.length > 0 ? this.queue[0].landAt : 1 / 0;
  }
  /** Resolves once no image handed over is still being decoded. Only encoded images take any time. */
  async settle() {
    for (; this.decoding.size > 0; ) await Promise.allSettled([...this.decoding]);
  }
  /** Forget the page and everything in flight, as if the app had just been opened. */
  reset() {
    this.page = null, this.queue = [], this.freeAt = -1 / 0, this.imageInFlight = !1, this.log.length = 0, this.violations.length = 0, this.levels.fill(0), this.version++, this.timer !== null && (clearTimeout(this.timer), this.timer = null), this.onChange?.(this);
  }
  // ── time ───────────────────────────────────────────────────────────────────
  /**
   * Land everything that is due. With a manual clock this is how time passes;
   * otherwise it is called for you.
   */
  advance(t = this.clock()) {
    for (; this.queue.length > 0 && this.queue[0].landAt <= t; )
      this.queue.shift().run();
    this.arm();
  }
  arm() {
    if (this.manual || (this.timer !== null && (clearTimeout(this.timer), this.timer = null), this.queue.length === 0)) return;
    const t = Math.max(0, this.queue[0].landAt - this.clock());
    this.timer = setTimeout(() => {
      this.timer = null, this.advance();
    }, t);
  }
  /** What is crossing the link at this moment, or null if it is idle. */
  get crossing() {
    const t = this.clock();
    for (const n of this.queue)
      if (n.crossing && n.crossing.startedAt <= t) return n.crossing;
    return null;
  }
  /** Put an operation on the link. It starts when the link is free and lands `ms` later. */
  cross(t, n, i, s) {
    const o = Math.max(n, this.freeAt), r = o + Math.max(0, t);
    this.freeAt = r, this.schedule(r, () => s(r), { ...i, startedAt: o, landAt: r });
  }
  schedule(t, n, i) {
    const s = { landAt: t, run: n, crossing: i };
    let o = this.queue.length;
    for (; o > 0 && this.queue[o - 1].landAt > t; ) o--;
    this.queue.splice(o, 0, s), this.arm();
  }
  // ── the bridge ─────────────────────────────────────────────────────────────
  /** Hand this to `GlyphRuntime` as its `bridge`. */
  get bridge() {
    return {
      createStartUpPageContainer: (t) => this.createPage(t, !0),
      rebuildPageContainer: async (t) => await this.createPage(t, !1) === 0,
      updateImageRawData: (t) => this.updateImage(t),
      textContainerUpgrade: (t) => this.updateText(t),
      onEvenHubEvent: (t) => (this.handlers.add(t), () => {
        this.handlers.delete(t);
      })
    };
  }
  parsePage(t) {
    const n = [], i = (a, c) => {
      if (Array.isArray(a)) {
        for (const h of a)
          if (n.push({
            kind: c,
            id: nt(h, "containerID", "Container_ID") ?? -1,
            name: String(bt(h, "containerName", "Container_Name") ?? ""),
            x: nt(h, "xPosition", "X_Position") ?? 0,
            y: nt(h, "yPosition", "Y_Position") ?? 0,
            width: nt(h, "width", "Width") ?? 0,
            height: nt(h, "height", "Height") ?? 0,
            z: nt(h, "zOrderIndex", "z_order_index") ?? NaN,
            capture: nt(h, "isEventCapture", "Is_event_capture") === 1,
            levels: null,
            content: String(bt(h, "content", "Content") ?? ""),
            brightness: nt(h, "textColor", "Text_Color") ?? 4,
            border: nt(h, "borderWidth", "Border_Width") ?? 0,
            borderColor: nt(h, "borderColor", "Border_Color") ?? 15,
            radius: nt(h, "borderRadius", "Border_Rdaius") ?? 0,
            padding: nt(h, "paddingLength", "Padding_Length") ?? 0,
            items: [],
            focusBox: !0,
            scroll: 0,
            focus: 0
          }), c === "list") {
            const d = n[n.length - 1], f = bt(h, "itemContainer", "Item_Container"), u = bt(f, "itemName", "Item_Name");
            d.items = Array.isArray(u) ? u.map(String) : [], d.itemWidth = nt(f, "itemWidth", "Item_Width"), d.focusBox = nt(f, "isItemSelectBorderEn", "Is_Item_Select_Border_En") !== 0;
            const m = nt(f, "itemCount", "Item_Count");
            if (m !== void 0 && m !== d.items.length) return `list "${d.name}" says it has ${m} rows and names ${d.items.length}`;
          }
      }
    };
    for (const [a, ...c] of [["list", "listObject", "List_Object"], ["text", "textObject", "Text_Object"], ["image", "imageObject", "Image_Object"]]) {
      const h = i(bt(t, ...c), a);
      if (h) return h;
    }
    if (n.length === 0) return "a page needs at least one container";
    const s = n.filter((a) => a.kind === "image"), o = ae;
    if (this.strict) {
      if (s.length > o.images) return `${s.length} image containers; the glasses take ${o.images}`;
      if (n.length - s.length > o.others) return `${n.length - s.length} text and list containers; the glasses take ${o.others}`;
      if (n.filter((a) => a.capture).length !== 1) return "exactly one text or list container must capture input";
      if (s.some((a) => a.capture)) return "an image container cannot capture input";
    }
    for (const a of n) {
      if (a.x < 0 || a.y < 0 || a.x + a.width > o.width || a.y + a.height > o.height)
        return `container "${a.name}" (${a.x},${a.y} ${a.width}×${a.height}) leaves the ${o.width}×${o.height} display`;
      if (a.kind === "image") {
        const { minWidth: c, maxWidth: h, minHeight: d, maxHeight: f } = o.image;
        if (a.width > h || a.height > f) return `image "${a.name}" is ${a.width}×${a.height}; the largest allowed is ${h}×${f}`;
        if (this.strict && (a.width < c || a.height < d)) return `image "${a.name}" is ${a.width}×${a.height}; the smallest allowed is ${c}×${d}`;
      }
    }
    const r = n.filter((a) => Number.isFinite(a.z)).length;
    if (r !== 0 && r !== n.length) return "zOrderIndex must be set on every container or on none";
    if (this.strict) {
      for (const a of n)
        if (a.kind !== "image") {
          if (a.border < 0 || a.border > 5) return `text container "${a.name}" has a border of ${a.border}; the glasses draw 0 to 5`;
          if (a.radius < 0 || a.radius > 10) return `text container "${a.name}" has a corner radius of ${a.radius}; the glasses draw 0 to 10`;
          if (a.padding < 0 || a.padding > 32) return `text container "${a.name}" has padding of ${a.padding}; the glasses allow 0 to 32`;
          if (a.borderColor < 0 || a.borderColor > 15) return `text container "${a.name}" has a border level of ${a.borderColor}; there are 0 to 15`;
          if (a.content.length > 1e3) return `text container "${a.name}" starts with ${a.content.length} characters; a page carries 1000 per container`;
          if (a.kind === "list") {
            if (a.items.length < 1 || a.items.length > 20) return `list "${a.name}" has ${a.items.length} rows; a list holds 1 to 20`;
            const c = a.items.find((h) => h.length > 64);
            if (c !== void 0) return `list "${a.name}" has a row of ${c.length} characters; a row holds 64`;
          }
        }
    }
    if (r === 0) n.forEach((a, c) => {
      a.z = c;
    });
    else if (new Set(n.map((a) => a.z)).size !== n.length) return "zOrderIndex values must be unique";
    return new Set(n.map((a) => a.id)).size !== n.length ? "container ids must be unique" : (n.sort((a, c) => a.z - c.z), n);
  }
  async createPage(t, n) {
    const i = this.clock(), s = this.parsePage(t), o = (a) => (this.violations.push(`${n ? "create" : "rebuild"}: ${a}`), 1);
    if (typeof s == "string") return o(s);
    if (n && this.page) return o("the start-up page already exists; use rebuildPageContainer");
    if (!n && !this.page) return o("no page to rebuild; call createStartUpPageContainer first");
    const r = s.reduce((a, c) => a + (c.kind === "text" ? ke(c.content) : 0), 0);
    return new Promise((a) => {
      this.cross(Cn(this.link), i, { kind: "page", name: n ? "create" : "rebuild", wireBytes: r }, (c) => {
        this.page = s, this.log.push({ kind: "page", id: 0, name: n ? "create" : "rebuild", sentAt: i, landedAt: c, bytes: r, wireBytes: r }), this.composite(), a(0);
      });
    });
  }
  async updateImage(t) {
    const n = this.clock(), i = nt(t, "containerID", "Container_ID"), s = String(bt(t, "containerName", "Container_Name") ?? ""), o = this.page?.find((f) => f.kind === "image" && f.id === i && f.name === s);
    if (!o)
      return this.violations.push(`image update for "${s}" (${i}), which is not an image container on this page`), "sendFailed";
    if (this.imageInFlight)
      return this.violations.push(`image update for "${s}" while another image update was still crossing`), "sendFailed";
    this.imageInFlight = !0;
    let r;
    const a = this.toLevels(bt(t, "imageData", "Image_Data"), o.width, o.height);
    this.decoding.add(a);
    try {
      r = await a;
    } catch (f) {
      return this.imageInFlight = !1, f instanceof Pe ? "imageSizeInvalid" : "imageException";
    } finally {
      this.decoding.delete(a);
    }
    if (!this.page?.includes(o))
      return this.imageInFlight = !1, "sendFailed";
    const c = Ti(r), h = Hn(this.link, c), d = vn(this.link, h, o.width * o.height);
    return new Promise((f) => {
      this.cross(d, n, { kind: "image", name: o.name, wireBytes: h }, (u) => {
        if (this.imageInFlight = !1, !this.page?.includes(o)) {
          f("sendFailed");
          return;
        }
        o.levels = r, this.log.push({ kind: "image", id: o.id, name: o.name, sentAt: n, landedAt: u, bytes: c.length, wireBytes: h }), this.composite(), f("success");
      });
    });
  }
  async toLevels(t, n, i) {
    let s;
    if (t instanceof Uint8Array) s = t;
    else if (t instanceof ArrayBuffer) s = new Uint8Array(t);
    else if (Array.isArray(t)) s = Uint8Array.from(t);
    else if (typeof t == "string") s = Uint8Array.from(atob(t), (h) => h.charCodeAt(0));
    else throw new Error("no image data");
    const o = n * i, r = new Uint8Array(o), a = s.length >= 4 && vi.every((h, d) => s[d] === h);
    if (!a && s.length === o >> 1 && o % 2 === 0) {
      for (let h = 0; h < o; h += 2) {
        const d = s[h >> 1];
        r[h] = d >> 4, r[h + 1] = d & 15;
      }
      return r;
    }
    let c;
    if (!a && s.length === o) c = s;
    else {
      const h = await this.decode(s);
      if (h.width !== n || h.height !== i) throw new Pe();
      c = h.gray;
    }
    for (let h = 0; h < o; h++) r[h] = Math.min(15, Math.round(c[h] / 17));
    return r;
  }
  async updateText(t) {
    const n = this.clock(), i = nt(t, "containerID", "Container_ID"), s = String(bt(t, "containerName", "Container_Name") ?? ""), o = this.page?.find((f) => f.kind === "text" && f.id === i && f.name === s);
    if (!o) return !1;
    const r = String(bt(t, "content", "Content") ?? ""), a = nt(t, "contentOffset", "ContentOffset"), c = nt(t, "contentLength", "ContentLength"), h = nt(t, "textColor", "Text_Color"), d = ke(r);
    return new Promise((f) => {
      this.cross(Vn(this.link, o.width * o.height), n, { kind: "text", name: o.name, wireBytes: d }, (u) => {
        if (!this.page?.includes(o)) {
          f(!1);
          return;
        }
        o.content = a !== void 0 && c !== void 0 ? o.content.slice(0, a) + r + o.content.slice(a + c) : r, h !== void 0 && (o.brightness = h), o.scroll = 0, this.log.push({ kind: "text", id: o.id, name: o.name, sentAt: n, landedAt: u, bytes: d, wireBytes: d }), this.composite(), f(!0);
      });
    });
  }
  // ── input ──────────────────────────────────────────────────────────────────
  /**
   * A touch on the temple. It reaches the app after the link's input delay,
   * in the shape the real bridge reports it — including a tap arriving with no
   * event type at all, which is what a protobuf default looks like on the wire.
   *
   * Unless the glasses keep it. A swipe on a text that has further to scroll
   * moves the text a line, and a swipe on a list moves its focus; both happen
   * on the glasses, at once, and the app is not told. Returns whether the app
   * will hear of the touch.
   */
  input(t) {
    const n = this.page?.find((c) => c.capture);
    if (!n) return !1;
    const i = t === "scroll-up" ? -1 : t === "scroll-down" ? 1 : 0, s = this.clock(), o = () => (this.log.push({ kind: "native", id: n.id, name: n.name, sentAt: s, landedAt: s, bytes: 0, wireBytes: 0 }), this.composite(), !1);
    if (i !== 0 && n.kind === "list") {
      const c = Math.min(n.items.length - 1, Math.max(0, n.focus + i));
      return c === n.focus ? !1 : (n.focus = c, n.scroll = Bt({
        name: n.name,
        x: n.x,
        y: n.y,
        width: n.width,
        height: n.height,
        border: n.border,
        padding: n.padding,
        items: n.items
      }, c, n.scroll), o());
    }
    if (i !== 0 && n.kind === "text") {
      const c = _t(n.content, {
        name: n.name,
        x: n.x,
        y: n.y,
        width: n.width,
        height: n.height,
        border: n.border,
        padding: n.padding
      }), h = Math.min(c, Math.max(0, n.scroll + i * Lt.step));
      if (h !== n.scroll)
        return n.scroll = h, o();
    }
    const r = { tap: void 0, "scroll-up": 1, "scroll-down": 2, "double-tap": 3, "long-press": 9 }[t], a = n.kind === "list" && t === "tap" ? { listEvent: { containerID: n.id, containerName: n.name, ...n.focus > 0 ? { currentSelectItemIndex: n.focus } : {} } } : i !== 0 ? { textEvent: { containerID: n.id, containerName: n.name, eventType: r } } : { sysEvent: { eventType: r, eventSource: 1 } };
    return this.schedule(s + this.link.inputMs, () => {
      for (const c of [...this.handlers]) c(a);
    }), !0;
  }
  /**
   * Where the glasses have got to by themselves: how far the text or the list
   * that takes input has been scrolled, in pixels, and which row of a list is
   * in focus. The app cannot know either; a tool showing the two side by side
   * can pass this to `app.mirrorNative()`.
   */
  get native() {
    const t = this.page?.find((n) => n.capture);
    return { scroll: t?.scroll ?? 0, focus: t?.kind === "list" ? t.focus : 0 };
  }
  // ── the picture ────────────────────────────────────────────────────────────
  /**
   * Redraw `levels` from the containers, back to front. An image container
   * covers what is behind it across its whole rectangle, lit or not; a text
   * container, or a list, covers only where it is lit. (All as the official
   * simulator draws them.)
   */
  composite() {
    const t = this.levels;
    t.fill(0);
    for (const n of this.page ?? [])
      if (n.kind === "image" && n.levels)
        for (let i = 0; i < n.height; i++)
          t.set(n.levels.subarray(i * n.width, (i + 1) * n.width), (n.y + i) * this.width + n.x);
      else if (n.kind !== "image" && this.paintText && (n.kind === "list" || n.content.trim() !== "" || n.border > 0)) {
        const i = this.paintText({
          content: n.content,
          brightness: n.brightness,
          width: n.width,
          height: n.height,
          border: n.border,
          borderColor: n.borderColor,
          radius: n.radius,
          padding: n.padding,
          scroll: n.scroll,
          ...n.kind === "list" ? { list: { items: n.items, itemWidth: n.itemWidth, focusBox: n.focusBox, focus: n.focus } } : {}
        });
        if (!i) continue;
        for (let s = 0; s < n.height; s++) {
          const o = s * n.width, r = (n.y + s) * this.width + n.x;
          for (let a = 0; a < n.width; a++) i[o + a] !== 0 && (t[r + a] = i[o + a]);
        }
      }
    this.version++, this.onChange?.(this);
  }
}
class Pe extends Error {
}
function Ti(e) {
  const t = new Uint8Array(e.length + 1 >> 1);
  for (let n = 0; n < e.length; n += 2) t[n >> 1] = e[n] << 4 | (e[n + 1] ?? 0);
  return t;
}
const it = 8;
class un {
  width;
  height;
  cols;
  rows;
  cells;
  marked = 0;
  constructor(t = 576, n = 288) {
    if (t % it || n % it) throw new Error(`Glyph: an ink map needs a surface in multiples of ${it} px.`);
    this.width = t, this.height = n, this.cols = t / it, this.rows = n / it, this.cells = new Uint8Array(this.cols * this.rows);
  }
  /** Has nothing been drawn yet? */
  get empty() {
    return this.marked === 0;
  }
  /** Note every lit pixel of a resolved frame. Returns true if that marked anywhere new. */
  add(t) {
    if (t.length !== this.width * this.height) throw new Error("Glyph: ink map received a frame of the wrong size.");
    const n = this.marked, { cols: i, width: s, cells: o } = this;
    for (let r = 0; r < this.height; r++) {
      const a = r * s, c = (r / it | 0) * i;
      for (let h = 0; h < s; h++)
        if (t[a + h] !== 0) {
          const d = c + (h / it | 0);
          o[d] === 0 && (o[d] = 1, this.marked++), h |= it - 1;
        }
    }
    return this.marked !== n;
  }
  /** Mark a rectangle as somewhere ink will be — room kept for something that has not appeared yet. */
  reserve(t) {
    const n = Math.max(0, Math.floor(t.x / it)), i = Math.min(this.cols, Math.ceil((t.x + t.width) / it)), s = Math.max(0, Math.floor(t.y / it)), o = Math.min(this.rows, Math.ceil((t.y + t.height) / it));
    for (let r = s; r < o; r++)
      for (let a = n; a < i; a++)
        this.cells[r * this.cols + a] === 0 && (this.cells[r * this.cols + a] = 1, this.marked++);
  }
  clear() {
    this.cells.fill(0), this.marked = 0;
  }
  /** The smallest rectangle holding all the ink inside `within`, in pixels, or null if there is none. */
  bounds(t = { x: 0, y: 0, width: this.width, height: this.height }) {
    const n = Math.max(0, Math.floor(t.x / it)), i = Math.min(this.cols, Math.ceil((t.x + t.width) / it)), s = Math.max(0, Math.floor(t.y / it)), o = Math.min(this.rows, Math.ceil((t.y + t.height) / it));
    let r = 1 / 0, a = 1 / 0, c = -1, h = -1;
    for (let d = s; d < o; d++)
      for (let f = n; f < i; f++)
        this.cells[d * this.cols + f] !== 0 && (f < r && (r = f), f > c && (c = f), d < a && (a = d), d > h && (h = d));
    return c < 0 ? null : { x: r * it, y: a * it, width: (c - r + 1) * it, height: (h - a + 1) * it };
  }
}
const Ai = (e, t) => {
  const n = Math.min(e.x, t.x), i = Math.min(e.y, t.y);
  return { x: n, y: i, width: Math.max(e.x + e.width, t.x + t.width) - n, height: Math.max(e.y + e.height, t.y + t.height) - i };
};
function mn(e, t = {}) {
  const n = t.name ?? "fit", i = Math.max(0, t.margin ?? 8), s = e.width, o = e.height, r = s / 2, a = o / 2;
  let c = [];
  for (const f of [
    { x: 0, y: 0, width: r, height: a },
    { x: r, y: 0, width: r, height: a },
    { x: 0, y: a, width: r, height: a },
    { x: r, y: a, width: r, height: a }
  ]) {
    const u = e.bounds(f);
    u && c.push(u);
  }
  if (c.length === 0)
    return Ce(n, [{ x: r - 16, y: a - 16, width: 32, height: 32 }], "nothing drawn — one placeholder container");
  for (; ; ) {
    let f = null;
    for (let y = 0; y < c.length; y++)
      for (let M = y + 1; M < c.length; M++) {
        const g = Ai(c[y], c[M]);
        if (g.width > He || g.height > ve) continue;
        const p = g.width * g.height;
        (!f || p < f.area) && (f = { i: y, j: M, joined: g, area: p });
      }
    if (!f) break;
    const { i: u, j: m, joined: x } = f;
    c = c.filter((y, M) => M !== u && M !== m), c.push(x);
  }
  const h = c.map((f) => {
    let u = Math.max(0, f.x - i), m = Math.max(0, f.y - i), x = Math.min(s, f.x + f.width + i), y = Math.min(o, f.y + f.height + i);
    const M = (g, p, b, v, R) => {
      if (p - g > v) {
        const I = p - g - v;
        g += Math.floor(I / 2), p = g + v;
      }
      if (p - g < b) {
        const I = b - (p - g);
        g = Math.max(0, g - Math.ceil(I / 2)), p = Math.min(R, g + b), g = p - b;
      }
      return [g, p];
    };
    return [u, x] = M(u, x, Ve, He, s), [m, y] = M(m, y, Ve, ve, o), (x - u) % 2 !== 0 && (x < s ? x++ : u--), { x: u, y: m, width: x - u, height: y - m };
  });
  h.sort((f, u) => f.y - u.y || f.x - u.x);
  const d = h.map((f) => `${f.width}×${f.height}`).join(" + ");
  return Ce(n, h, `fitted — ${d}`);
}
class Eo {
  width;
  height;
  cell;
  cols;
  rows;
  previous = null;
  /** One (cols+1)x(rows+1) integral image per observed change. */
  integrals = [];
  /** Everywhere ink has been, for `fit()`. */
  ink;
  constructor(t = {}) {
    if (this.width = t.width ?? 576, this.height = t.height ?? 288, this.cell = t.cell ?? 8, this.width % this.cell || this.height % this.cell)
      throw new Error(`Glyph: change-map cell ${this.cell} does not divide ${this.width}x${this.height}.`);
    this.cols = this.width / this.cell, this.rows = this.height / this.cell, this.ink = new un(this.width, this.height);
  }
  /** How many frames differed from the one before. */
  get transitions() {
    return this.integrals.length;
  }
  /** Feed one resolved frame. The first call only establishes a baseline. */
  observe(t) {
    if (t.length !== this.width * this.height)
      throw new Error("Glyph: change map received a frame of the wrong size.");
    if (this.ink.add(t), !this.previous) {
      this.previous = Uint8Array.from(t);
      return;
    }
    const { cols: n, rows: i, cell: s, width: o } = this, r = new Uint8Array(n * i), a = this.previous;
    let c = !1;
    for (let d = 0; d < this.height; d++) {
      const f = d * o, u = (d / s | 0) * n;
      for (let m = 0; m < o; m++)
        a[f + m] !== t[f + m] && (r[u + (m / s | 0)] = 1, c = !0);
    }
    if (!c) return;
    const h = new Int32Array((n + 1) * (i + 1));
    for (let d = 0; d < i; d++) {
      let f = 0;
      for (let u = 0; u < n; u++)
        f += r[d * n + u], h[(d + 1) * (n + 1) + (u + 1)] = h[d * (n + 1) + (u + 1)] + f;
    }
    this.integrals.push(h), this.previous.set(t);
  }
  reset() {
    this.previous = null, this.integrals = [], this.ink.clear();
  }
  /** How many recorded changes touched this rectangle. */
  dirtyCount(t) {
    const n = Math.max(0, Math.floor(t.x / this.cell)), i = Math.max(0, Math.floor(t.y / this.cell)), s = Math.min(this.cols, Math.ceil((t.x + t.width) / this.cell)), o = Math.min(this.rows, Math.ceil((t.y + t.height) / this.cell));
    if (s <= n || o <= i) return 0;
    const r = this.cols + 1;
    let a = 0;
    for (const c of this.integrals)
      c[o * r + s] - c[i * r + s] - c[o * r + n] + c[i * r + n] > 0 && a++;
    return a;
  }
  /**
   * What this layout would have cost over the recorded changes. A change under
   * a tile that sits in front counts against the front tile only; the part of
   * a tile hidden behind another is never sent.
   */
  cost(t) {
    let n = 0, i = 0;
    const s = [...t.tiles].sort((o, r) => r.zOrder - o.zOrder);
    for (const o of this.integrals) {
      const r = this.cols + 1, a = (h, d, f, u) => o[u * r + f] - o[d * r + f] - o[u * r + h] + o[d * r + h], c = new Uint8Array(this.cols * this.rows);
      for (const h of s) {
        const d = Math.max(0, Math.floor(h.x / this.cell)), f = Math.min(this.cols, Math.ceil((h.x + h.width) / this.cell)), u = Math.max(0, Math.floor(h.y / this.cell)), m = Math.min(this.rows, Math.ceil((h.y + h.height) / this.cell));
        if (f <= d || m <= u || a(d, u, f, m) === 0) continue;
        let x = !1;
        for (let y = u; y < m; y++)
          for (let M = d; M < f; M++)
            c[y * this.cols + M] || (a(M, y, M + 1, y + 1) > 0 && (x = !0), c[y * this.cols + M] = 1);
        x && (i++, n += h.width * h.height >> 1);
      }
    }
    return { layout: t, updates: i, bytes: n, tilesPerFrame: this.transitions ? i / this.transitions : 0 };
  }
  /** The layout wrapped around everything these frames drew. */
  fit(t = {}) {
    return this.cost(mn(this.ink, t));
  }
}
function Po(e, t = "LAYOUT") {
  const n = [...e.tiles].sort((i, s) => i.zOrder - s.zOrder).map((i) => `  region(${i.x}, ${i.y}, ${i.width}, ${i.height}${i.live ? ", { live: true }" : ""})`).join(`,
`);
  return `export const ${t} = regions(${JSON.stringify(e.name)}, [
${n}
]);
`;
}
function Fe(e, t, n, i, s) {
  if (i <= 0) return;
  const o = t.fit ?? "reflow";
  if (o === "scale") {
    e.withLayer((a) => t.draw(a, t.rect), (a) => e.drawRasterRect(a, t.rect, n, i, s));
    return;
  }
  const r = o === "reflow" ? n : {
    // Whole pixels: content that slides by fractions goes soft.
    x: Math.round(n.x + (n.width - t.rect.width) * (t.anchor?.x ?? 0)),
    y: Math.round(n.y + (n.height - t.rect.height) * (t.anchor?.y ?? 0)),
    width: t.rect.width,
    height: t.rect.height
  };
  e.group(i, (a) => t.draw(a, r), s);
}
function Fo(e, t, n, i, s = {}) {
  const o = B(t), r = (d, f) => {
    s.container && ye(e, d, { ...s.container === !0 ? {} : s.container, radius: f });
  };
  if (o <= 0 || o >= 1) {
    const d = o <= 0 ? n : i;
    return s.knockout === !0 && e.roundRect(d.rect, d.radius ?? 0, { fill: l.off }), r(d.rect, d.radius ?? 0), e.scoped((f) => d.draw(f, d.rect)), d.rect;
  }
  const a = Nn(Ye(n.rect, i.rect, o)), c = Wn(n.radius ?? 0, i.radius ?? 0, o).map((d) => Math.max(0, L(d)));
  s.knockout !== !1 && e.roundRect(a, c, { fill: l.off }), r(a, c);
  const h = lt(o, s.fade?.[0] ?? 0.15, s.fade?.[1] ?? 0.6);
  return e.scoped((d) => {
    d.clipRound(a, c), Fe(d, n, a, 1 - h, "over"), Fe(d, i, a, h, h >= 1 ? "over" : "add");
  }), a;
}
function zo(e, t, n, i, s = {}) {
  const o = B(n);
  if (o <= 0) return;
  if (o >= 1) {
    e.scoped((h) => i(h));
    return;
  }
  const r = s.effect ?? "rise", a = Math.round((1 - o) * L(s.distance, 10)), c = 4;
  switch (r) {
    case "fade":
      e.group(o, i);
      return;
    case "rise":
    case "drop":
    case "left":
    case "right": {
      const h = r === "left" ? -a : r === "right" ? a : 0, d = r === "rise" ? a : r === "drop" ? -a : 0;
      e.group(o, (f) => {
        f.translate(h, d), i(f);
      });
      return;
    }
    case "scale": {
      const h = { x: t.x - c, y: t.y - c, width: t.width + c * 2, height: t.height + c * 2 }, d = 0.86 + 0.14 * o, f = {
        x: h.x + h.width * (1 - d) / 2,
        y: h.y + h.height * (1 - d) / 2,
        width: h.width * d,
        height: h.height * d
      };
      e.withLayer(i, (u) => e.drawRasterRect(u, h, f, o));
      return;
    }
    case "wipe": {
      const h = s.from ?? "left", d = (t.width + c * 2) * o, f = (t.height + c * 2) * o, u = h === "left" ? { x: t.x - c, y: t.y - c, width: d, height: t.height + c * 2 } : h === "right" ? { x: t.x + t.width + c - d, y: t.y - c, width: d, height: t.height + c * 2 } : h === "top" ? { x: t.x - c, y: t.y - c, width: t.width + c * 2, height: f } : { x: t.x - c, y: t.y + t.height + c - f, width: t.width + c * 2, height: f };
      e.scoped((m) => {
        m.clipRect(u), i(m);
      });
      return;
    }
    case "iris":
      e.scoped((h) => {
        h.clipCircle(t.x + t.width / 2, t.y + t.height / 2, (Math.hypot(t.width, t.height) / 2 + c) * o), i(h);
      });
      return;
    case "unfold": {
      const h = (t.height + c * 2) * o;
      e.scoped((d) => {
        d.clipRect({ x: t.x - c, y: t.y + t.height / 2 - h / 2, width: t.width + c * 2, height: h }), i(d);
      });
      return;
    }
  }
}
function Xo(e, t, n, i, s, o = {}) {
  const r = B(n);
  if (r <= 0) {
    e.scoped((u) => i(u, t));
    return;
  }
  if (r >= 1) {
    e.scoped((u) => s(u, t));
    return;
  }
  if (o.effect === "fade") {
    e.group(1 - lt(r, 0, 0.5), (u) => i(u, t)), e.group(lt(r, 0.5, 1), (u) => s(u, t));
    return;
  }
  const a = L(o.direction, 1) < 0 ? -1 : 1, c = o.axis === "y", h = c ? t.height : t.width, d = Math.round(h * r), f = (u) => c ? { ...t, y: t.y + u } : { ...t, x: t.x + u };
  e.scoped((u) => {
    u.clipRect(t), i(u, f(-a * d)), s(u, f(a * (h - d)));
  });
}
function xn(e, t, n, i = 0, s = 0, o = 1, r = {}, a = {}) {
  const c = B(n);
  c <= 0 || e.path(Gn(t, 0, c, a), i, s, o, {
    stroke: 15,
    width: 1.5,
    cap: "round",
    join: "round",
    fill: void 0,
    ...r
  });
}
function No(e, t, n, i, s, o = 24, r = 15, a = {}) {
  const c = le(t);
  if (!c) return;
  const h = L(o, 24);
  xn(e, c, n, i - h / 2, s - h / 2, h / 24, {
    stroke: r,
    width: Math.max(1, Math.min(2.6, h / 11)),
    ...a
  });
}
function Wo(e, t, n, i, s, o, r = 24, a = 15, c = {}) {
  const h = le(t), d = le(n), f = h && d ? Dn(h, d, B(i)) : B(i) < 0.5 ? h : d;
  if (!f) return;
  const u = L(r, 24);
  e.path(f, s - u / 2, o - u / 2, u / 24, {
    stroke: a,
    width: Math.max(1, Math.min(2.6, u / 11)),
    cap: "round",
    join: "round",
    fill: void 0,
    ...c
  });
}
function _o(e, t, n, i, s, o = {}) {
  const r = B(s);
  if (r <= 0 || r >= 1) return;
  const a = Y(o.rings, 2, 1, 6), c = a > 1 ? 0.3 / (a - 1) : 0;
  for (let h = 0; h < a; h++) {
    const d = lt(r, h * c, h * c + 0.7);
    if (d <= 0) continue;
    const f = Rt(o.gray ?? l.max, 1 - d);
    f <= 0 || e.circle(t, n, Math.max(0, L(i)) * At.outCubic(d), { stroke: f, width: o.width ?? 1.5 });
  }
}
const Si = new Kt().moveTo(-0.26, 0.02).lineTo(-0.07, 0.21).lineTo(0.28, -0.19);
function Bo(e, t, n, i, s, o = {}) {
  const r = B(s), a = Math.max(0, L(i));
  if (r <= 0 || a <= 0) return;
  const c = o.gray ?? l.max, h = o.width ?? Math.max(1.5, a / 14), d = lt(r, 0, 0.6, At.move);
  e.arc(t, n, Math.max(0, a / 2 - h / 2), -Math.PI / 2, -Math.PI / 2 + d * Math.PI * 2, {
    stroke: c,
    width: h,
    cap: "round"
  }), xn(e, Si, lt(r, 0.45, 1, At.outCubic), t, n, a, { stroke: c, width: h });
}
function Go(e, t, n, i, s, o, r = {}, a = 15, c = "left", h = "top", d = {}) {
  const f = B(i);
  if (f <= 0) {
    e.text(t, s, o, r, a, c, h);
    return;
  }
  if (f >= 1) {
    e.text(n, s, o, r, a, c, h);
    return;
  }
  const u = r.tracking ?? 0, m = (_) => {
    const U = [...Ge(_, r)], D = U.map((H) => e.measure(H, r)), ot = D.reduce((H, O) => H + O, 0) + u * Math.max(0, U.length - 1), ht = c === "left" ? s : c === "right" ? s - ot : s - ot / 2;
    let J = ht;
    const Z = D.map((H) => {
      const O = J;
      return J += H + u, O;
    });
    return { chars: U, xs: Z, start: ht, end: ht + ot };
  }, x = m(t), y = m(n), M = Math.max(x.chars.length, y.chars.length), g = c === "right", p = (_, U) => {
    const D = g ? U - (M - _.chars.length) : U;
    return D < 0 ? { ch: void 0, x: _.start } : D >= _.chars.length ? { ch: void 0, x: _.end } : { ch: _.chars[D], x: _.xs[D] };
  }, b = e.capHeight(r), v = o + e.baselineOffset(r, h), R = L(d.roll, b), I = d.direction === -1 ? -1 : 1, A = B(d.stagger ?? 0.35);
  let S = 0;
  for (let _ = 0; _ < M; _++) p(x, _).ch !== p(y, _).ch && S++;
  const T = S > 1 ? A / (S - 1) : 0, E = v - b * 1.4, G = Math.min(x.start, y.start) - 2, et = Math.max(x.end, y.end) + 2;
  e.scoped((_) => {
    _.clipRect({ x: G, y: E, width: et - G, height: b * 1.9 });
    let U = 0;
    for (let D = 0; D < M; D++) {
      const ot = p(x, D), ht = p(y, D), J = Math.round(ot.x + (ht.x - ot.x) * f);
      if (ot.ch === ht.ch) {
        ot.ch !== void 0 && _.text(ot.ch, J, o, r, a, "left", h);
        continue;
      }
      const Z = lt(f, U * T, U * T + (1 - A));
      U++;
      const H = lt(Z, 0, 0.55, At.inCubic), O = lt(Z, 0.45, 1, At.outCubic), k = Rt(a, 1 - H), P = Rt(a, O);
      ot.ch !== void 0 && k > 0 && _.text(ot.ch, J, o - I * Math.round(R * H), r, k, "left", h), ht.ch !== void 0 && P > 0 && _.text(ht.ch, J, o + I * Math.round(R * (1 - O)), r, P, "left", h);
    }
  });
}
function jo(e, t, n, i = {}) {
  const s = i.style ?? w.numeralLg, o = i.gray ?? l.max, r = Y(i.decimals, 0, 0, 6), a = Y(i.digits, 1, 1, 12), c = L(n), h = Math.min(Math.abs(c) * 10 ** r, 1e15), d = Math.floor(h + 1e-9), f = Math.max(0, Math.min(1, h - d));
  let u = 0;
  for (const T of "0123456789") u = Math.max(u, e.measure(T, s));
  const m = r > 0 ? e.measure(".", s) : 0, x = c < 0 ? e.measure("-", s) : 0, y = Math.max(a, String(Math.floor(d / 10 ** r)).length), M = [];
  for (let T = y + r; T >= 0; T--) {
    const E = 10 ** T, G = Math.floor(d / E) % 10, et = T === 0 || d % E === E - 1 ? f : 0, U = !(T < r + a) && Math.floor(d / E) === 0;
    U && et <= 0 || M.push({ digit: G, carry: et, blank: U, width: U ? u * et : u, place: T });
  }
  const g = x + m + M.reduce((T, E) => T + E.width, 0), p = i.align ?? "left";
  let b = p === "left" ? t.x : p === "right" ? t.x + t.width - g : t.x + (t.width - g) / 2;
  const v = e.capHeight(s), R = Math.round(t.y + t.height / 2 + v / 2), I = R - e.baselineOffset(s, "top"), A = Math.round(v * 1.6), S = { y: R - v - (A - v) / 2, height: A };
  x > 0 && (e.text("-", b, I, s, o, "left", "top"), b += x);
  for (const T of M) {
    if (T.width > 0) {
      const E = b;
      e.scoped((G) => {
        G.clipRect({ x: E, y: S.y, width: T.width, height: S.height });
        const et = E + T.width / 2, _ = Math.round(T.carry * A);
        T.blank || G.text(String(T.digit), et, I - _, s, Rt(o, 1 - T.carry * 0.6), "center", "top"), T.carry > 0 && G.text(String((T.digit + 1) % 10), et, I - _ + A, s, Rt(o, 0.4 + T.carry * 0.6), "center", "top");
      }), b += T.width;
    }
    T.place === r && r > 0 && (e.text(".", b, I, s, o, "left", "top"), b += m);
  }
  return g;
}
function ze(e, t, n, i, s, o) {
  const r = { x: 0, y: 0, width: e.width, height: e.height }, a = Ye(s, r, i), c = Math.max(0, o * (1 - i));
  e.drawRaster(t, 0, 0, 1 - lt(i, 0.1, 0.8)), e.roundRect(a, c, { fill: l.off }), e.scoped((d) => {
    d.clipRound(a, c), d.drawRasterRect(t, s, a, 1 - lt(i, 0, 0.45), "add"), d.drawRasterRect(n, r, a, lt(i, 0.15, 0.8), "add");
  });
  const h = Rt(l.secondary, 1 - lt(i, 0.55, 1));
  h > 0 && e.roundRect(a, c, { stroke: h, width: 1 });
}
function Xe(e, t, n, i, s = "slide", o = 1) {
  const r = typeof s == "string" ? { kind: s } : s, a = B(i);
  if (e.clear(0), a <= 0) {
    e.drawRaster(t);
    return;
  }
  if (a >= 1 || r.kind === "none") {
    e.drawRaster(n);
    return;
  }
  const c = e.width, h = e.height, d = L(r.direction, o) < 0 ? -1 : 1, f = r.axis === "y", u = f ? h : c, m = (M) => Math.round(M * e.scale) / e.scale, x = (M, g) => {
    f ? e.drawRaster(M, 0, m(g)) : e.drawRaster(M, m(g), 0);
  }, y = r.origin ?? { x: c * 0.3, y: h * 0.3, width: c * 0.4, height: h * 0.4 };
  switch (r.kind) {
    case "slide":
      x(t, -d * u * a), x(n, d * u * (1 - a));
      return;
    case "cover": {
      e.drawRaster(t);
      const M = m(d * u * (1 - a));
      x(n, M);
      const g = d > 0 ? M : M + u;
      f ? e.hline(0, c, g, l.border) : e.vline(g, 0, h, l.border);
      return;
    }
    case "reveal": {
      e.drawRaster(n);
      const M = m(-d * u * a);
      x(t, M);
      const g = d > 0 ? M + u : M;
      f ? e.hline(0, c, g, l.border) : e.vline(g, 0, h, l.border);
      return;
    }
    case "fade":
      e.drawRaster(t, 0, 0, 1 - a), e.drawRaster(n, 0, 0, a, "add");
      return;
    case "zoom": {
      const M = { x: 0, y: 0, width: c, height: h }, g = (p) => ({ x: c * (1 - p) / 2, y: h * (1 - p) / 2, width: c * p, height: h * p });
      e.drawRasterRect(t, M, g(1 + 0.16 * a * d), 1 - lt(a, 0, 0.7)), e.drawRasterRect(n, M, g(1 - 0.16 * (1 - a) * d), lt(a, 0.3, 1), "add");
      return;
    }
    case "wipe": {
      const M = m(d > 0 ? u * (1 - a) : u * a), g = d > 0 ? { from: M, to: u } : { from: 0, to: M };
      e.drawRaster(t), e.scoped((p) => {
        p.clipRect(f ? { x: 0, y: g.from, width: c, height: g.to - g.from } : { x: g.from, y: 0, width: g.to - g.from, height: h }), p.drawRaster(n);
      }), f ? e.hline(0, c, M, l.strong) : e.vline(M, 0, h, l.strong);
      return;
    }
    case "iris": {
      const M = y.x + y.width / 2, g = y.y + y.height / 2, p = Math.max(Math.hypot(M, g), Math.hypot(c - M, g), Math.hypot(M, h - g), Math.hypot(c - M, h - g));
      e.drawRaster(t), e.scoped((b) => {
        b.clipCircle(M, g, p * a), b.drawRaster(n);
      }), e.circle(M, g, p * a, { stroke: l.strong, width: 1.5 });
      return;
    }
    case "dissolve":
      e.drawRaster(t), e.drawRasterDithered(n, a);
      return;
    case "expand":
      ze(e, t, n, a, y, L(r.radius, 12));
      return;
    case "collapse":
      ze(e, n, t, 1 - a, y, L(r.radius, 12));
      return;
    default:
      e.drawRaster(n);
  }
}
const Ne = {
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
function Ii(e, t) {
  const n = typeof e == "string" ? { kind: e } : e, i = n.kind in Ne ? n.kind : "slide", s = n.duration ?? t * Ne[i];
  return {
    ...n,
    kind: i,
    duration: Number.isFinite(s) ? Math.max(0, s) : 0,
    easing: n.easing ?? (i === "slide" || i === "fade" || i === "dissolve" ? At.inOutCubic : At.move)
  };
}
function Zi(e) {
  const t = e.kind === "expand" ? "collapse" : e.kind === "collapse" ? "expand" : e.kind === "cover" ? "reveal" : e.kind === "reveal" ? "cover" : e.kind, n = { ...e, kind: t };
  return e.direction !== void 0 && (n.direction = -e.direction), n;
}
class de {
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
  baseLayout;
  // For screens laid out automatically: where each has put ink, the layout
  // that came out of it, and how often this visit has had to refit.
  inkMaps = /* @__PURE__ */ new Map();
  fits = /* @__PURE__ */ new Map();
  refits = 0;
  scratch = null;
  /** Layouts with a screen's text slots added, so the same pair is not built twice. */
  composed = /* @__PURE__ */ new Map();
  /** What `say()` has been told during the paint in progress. */
  said = null;
  checkedText = /* @__PURE__ */ new Map();
  /**
   * Things said in text slots that the glasses would not show as written — a
   * character their font lacks, more lines than the slot holds — keyed by
   * `screen/slot`. Empty is what you want; `rehearse()` reports it.
   */
  textProblems = /* @__PURE__ */ new Map();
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
  // Link state: what the glasses still need, as opposed to what the preview does.
  pace;
  snap;
  ambientGap;
  ambientTextGap;
  /** Something changed that the link has not been painted for yet. */
  linkDirty = !0;
  /** How many times a repaint has been asked for. A paint that is asked for one while it is painting has not answered it. */
  asks = 0;
  /** The last link paint read something on its way to rest. */
  linkSettling = !1;
  /** The last link paint read motion with no end to it. */
  linkAmbient = !1;
  /** Updates still to send after the last one. */
  linkOutstanding = 0;
  /** Some of those are owed — asked for, or the last of something settling — rather than ambient. */
  linkOwing = !1;
  /** Expect every tile to need sending: a new screen, a new page. */
  linkFull = !0;
  /** Until then, what was asked for is still on its way and nothing is rationed. */
  owedUntil = -1 / 0;
  /** When ambient motion may next send a picture, and words. */
  ambientAfter = -1 / 0;
  ambientTextAfter = -1 / 0;
  /** Updates the rationed frame in progress may still send. */
  tileCredit = 0;
  textCredit = 0;
  /** What has had its turn on the link in the round in progress: tile and slot names. */
  sentRound = /* @__PURE__ */ new Set();
  /** Text updates sent since the last picture. */
  wordsRunning = 0;
  /** The text slot in the middle of moving, and since when it has had the link to itself. */
  flowing = null;
  /** When the screen said it will next change (`requestFrameAt`): for the preview, and for the link. */
  wakeAt = 1 / 0;
  linkWakeAt = 1 / 0;
  /** How long the update such a change leads to has been taking; 0 until one has been sent. */
  wakeLead = 0;
  /** When rationed motion last got a text update, and a picture, onto the link. */
  ambientTextSentAt = -1 / 0;
  ambientTileSentAt = -1 / 0;
  /** What is owed now is owed to an announced change, not to a touch or to something settling. */
  owedByWake = !1;
  /** The current screen's text slots, as the page was laid out with them, and its list. */
  slots = [];
  list = void 0;
  /**
   * Where the glasses are believed to have got to by themselves: how far the
   * scrolling slot — or the list — has been scrolled, in pixels, and which row
   * of the list is in focus. With no glasses attached the app plays their part and this is
   * exact; with them, it is only what they have let on — see `mirrorNative`.
   */
  native = { scroll: 0, focus: 0 };
  /** What the scrolling slot was last told to say. */
  scrolled = null;
  attention = null;
  waitingSince = /* @__PURE__ */ new Map();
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
  diff = new Tn();
  /** The last frame painted for the link, or null if none has been. */
  lastLinkFrame = null;
  constructor(t) {
    if (t.screens.length === 0) throw new Error("Glyph: an app needs at least one screen.");
    this.screens = t.screens, this.baseLayout = t.tileLayout ?? te, this.frame = new An({
      width: at.width,
      height: at.height,
      supersample: t.supersample ?? 2,
      // An automatic layout needs the screen to have drawn something; until
      // `start()`, the whole surface stands in.
      tileLayout: [this.screens[0].layout, this.baseLayout].find((n) => typeof n == "object") ?? te,
      createCanvas: t.createCanvas,
      surface: t.surface,
      brightness: t.brightness,
      hints: t.link?.hints
    }), t.font && this.frame.raster.useFont(t.font, t.fontMode ?? "auto"), this.interval = 1e3 / (t.fps ?? 20), this.transitionMs = t.transitionMs ?? 220, this.defaultTransition = t.transition ?? "slide", this.motion = t.motion ?? "full", this.clock = t.clock ?? (() => performance.now()), this.onPaint = t.onPaint, this.onSlowFrame = t.onSlowFrame, this.pace = t.link?.pace ?? "auto", this.snap = F(t.link?.snap ?? 0.5, 0, 1), this.ambientGap = 1e3 / Math.max(0.1, t.link?.ambientFps ?? 2), this.ambientTextGap = 1e3 / Math.max(0.1, t.link?.ambientTextFps ?? 12);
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
  /** Are glasses attached, with the app painting for the link? */
  get isLinked() {
    return this.pace === "auto" && this.runtime?.isConnected === !0;
  }
  /** Has the preview nothing left to paint: nothing changed, nothing moving, no screen change under way? */
  get isIdle() {
    return !this.dirty && !this.moving && this.transition === null && this.screen.animated !== !0;
  }
  /**
   * Have the glasses been sent everything that was asked for? True when no
   * change is waiting to be painted for the link, nothing owed is outstanding
   * and nothing the last link frame read was still on its way to rest. Motion
   * with no end to it — an `animated` screen, `requestFrame("ambient")` — does
   * not count: it is never finished. An update may still be in flight; ask
   * the runtime's `busy` for that.
   */
  get isLinkSettled() {
    return this.linkDirty || this.linkOwing || this.linkSettling ? !1 : this.transition === null || this.runtime !== null && this.cutsOnLink(this.runtime);
  }
  /** How panels and tracks draw themselves. Changing it forces a repaint. */
  get surface() {
    return this.frame.raster.surface;
  }
  set surface(t) {
    this.frame.raster.surface = t, this.fromLayer && (this.fromLayer.surface = t), this.toLayer && (this.toLayer.surface = t), this.diff.reset(), this.invalidate();
  }
  /** Global output scale, 0..1, applied at resolve. */
  get brightness() {
    return this.frame.raster.brightness;
  }
  set brightness(t) {
    this.frame.raster.brightness = t, this.diff.reset(), this.invalidate();
  }
  /** Install a bitmap font set on this app's surface and its transition layers. */
  useFont(t, n = t ? "auto" : "canvas") {
    this.frame.raster.useFont(t, n), this.fromLayer?.useFont(t, n), this.toLayer?.useFont(t, n), this.diff.reset(), this.invalidate();
  }
  /** Request a repaint: on the next tick for the preview, and as soon as the link is free for the glasses. */
  invalidate() {
    this.dirty = !0, this.linkDirty = !0, this.asks++;
  }
  /**
   * Attach the transport. From here on the app paints for the link — see
   * `LinkOptions` — and the runtime tells it each time the link falls idle.
   */
  attachRuntime(t) {
    this.runtime && this.runtime !== t && (this.runtime.onIdle = void 0), this.runtime = t, t && this.pace === "auto" && (t.onIdle = () => this.pump()), this.linkFull = !0, this.linkOutstanding = 0, this.waitingSince.clear(), this.invalidate();
  }
  /**
   * Go live on the glasses: find the Even Hub bridge, create the page with
   * this app's layout, route touches to `handleInput`, and start painting for
   * the link. Resolves with the runtime once connected; rejects if there is no
   * bridge to find — which, in a plain browser, there is not.
   *
   *   const app = new GlyphApp({ screens });
   *   app.start();
   *   await app.connect();
   *
   * Pass `{ bridge }` to use one you already hold, or `SimulatedGlasses.bridge`
   * to run against glasses that are not there.
   */
  async connect(t = {}) {
    const n = (t.link ?? qt.g2).rebuildMs, i = new Sn({ tileLayout: this.frame.tileLayout, texts: this.sayAt(n), ...t });
    return await i.start(), i.onInput((s) => this.handleInput(s)), this.attachRuntime(i), this.pump(), i;
  }
  /** What the transport is costing right now, if any is attached. */
  get transportStats() {
    return this.runtime?.isConnected ? this.runtime.stats : null;
  }
  /**
   * Say where the wearer is looking. When several tiles need sending, the one
   * nearest this point goes first — so moving a selection lights the new row
   * before it clears the old one, and a screen that opens out of a card fills
   * in from that card outwards. Screen changes set it for you; pass null to
   * go back to sending in layout order.
   */
  attend(t) {
    this.attention = t;
  }
  get layoutIsAuto() {
    return (this.screen.layout ?? this.baseLayout) === "auto";
  }
  /**
   * Fit a layout to the current screen: draw it at rest on a spare layer, add
   * what it drew to everything it has drawn before, and wrap containers round
   * the lot.
   */
  fitScreen(t) {
    const n = this.screen;
    let i = this.inkMaps.get(n);
    i || (i = new un(this.frame.width, this.frame.height), this.inkMaps.set(n, i));
    for (const o of n.reserve ?? []) i.reserve(o);
    if (t)
      i.add(t);
    else {
      const o = this.ensureLayer("to");
      o.clear(0);
      const r = this.said;
      this.said = /* @__PURE__ */ new Map(), St(() => n.render(this.context(o, this.now)), { instant: !0 }), this.said = r, this.scratch ??= new Uint8Array(this.frame.width * this.frame.height), i.add(o.toLevels(this.scratch));
    }
    const s = this.refits > 2 ? te : mn(i, { name: `auto:${n.name}`.slice(0, 40) });
    return this.fits.set(n, s), s;
  }
  /** What the current screen's text slots were told during the paint just made, set as each slot sets it. */
  takeSaid() {
    const t = this.said;
    this.said = null;
    const n = this.slots;
    if (!t) return [];
    for (const s of t.keys())
      if (!n.some((o) => o.name === s))
        throw new Error(`Glyph: screen "${this.screen.name}" said something in a text slot called "${s}", which it does not have.`);
    const i = [];
    for (const s of n) {
      const o = t.get(s.name);
      if (!o || o.content === "") continue;
      const r = s.scroll ? bi(o.content, s) : s.align && s.align !== "left" ? o.content.split(`
`).map((c) => pi(c, zt(s).width, s.align ?? "left")).join(`
`) : o.content;
      s.scroll && !this.list && (this.scrolled = { name: s.name, content: r });
      const a = `${this.screen.name}/${s.name}`;
      if (this.checkedText.get(a) !== r) {
        this.checkedText.set(a, r);
        const c = Li(r, s);
        c.length > 0 && this.textProblems.set(a, `"${r.slice(0, 40)}${r.length > 40 ? "…" : ""}": ${c.join("; ")}`);
      }
      i.push({ ...o, content: r });
    }
    return i;
  }
  /** Draw the stand-in for the current screen's text slots: their boxes, and what the paint in progress said. */
  drawSaid(t, n = this.takeSaid()) {
    this.list && ln(t, this.list, this.native.focus, this.native.scroll);
    const i = this.scrollSlot;
    for (const s of this.slots) {
      const o = n.find((a) => a.name === s.name), r = o?.content ?? "";
      s === i && this.drawnScroll !== r && (this.drawnScroll !== null && (this.native.scroll = 0), this.drawnScroll = r), hn(t, s, r, o?.brightness ?? 4, s === i ? this.native.scroll : 0);
    }
  }
  /** What the scrolling slot said when the preview last drew it. */
  drawnScroll = null;
  /** The slot the glasses scroll, if this screen has one. */
  get scrollSlot() {
    return this.list ? void 0 : this.slots.find((t) => t.scroll);
  }
  /**
   * Where the glasses are believed to be in what they move themselves: the
   * scrolling slot's offset in pixels, the list's row in focus.
   */
  get nativeState() {
    return { ...this.native };
  }
  /**
   * Tell the app where the glasses have really got to, for the preview's
   * stand-in drawing of them. Real glasses never say; `SimulatedGlasses` does
   * (`glasses.native`), and a tool showing the two side by side passes it on
   * here. It changes nothing that is sent.
   */
  mirrorNative(t) {
    const n = t.scroll ?? this.native.scroll, i = t.focus ?? this.native.focus;
    n === this.native.scroll && i === this.native.focus || (this.native = { scroll: n, focus: i }, this.dirty = !0);
  }
  /**
   * With no glasses attached, play their part: a swipe on a list moves its
   * focus and a swipe on a text that can scroll moves the text, and neither is
   * anything the screen hears about. Returns what the screen should hear —
   * a tap on a list as the `select` it would be — or null for nothing.
   */
  actNatively(t) {
    const n = t.type === "scroll-down" ? 1 : t.type === "scroll-up" ? -1 : 0, i = this.list;
    if (i) {
      if (n !== 0) {
        const o = F(this.native.focus + n, 0, i.items.length - 1);
        return this.native = { focus: o, scroll: Bt(i, o, this.native.scroll) }, null;
      }
      return t.type === "tap" ? { type: "select", index: this.native.focus } : t;
    }
    const s = this.scrollSlot;
    if (s && n !== 0) {
      const o = this.scrolled?.name === s.name ? _t(this.scrolled.content, s) : 0, r = F(this.native.scroll + n * Lt.step, 0, o);
      if (r !== this.native.scroll)
        return this.native.scroll = r, null;
    }
    return t;
  }
  /**
   * A swipe from a scrolling slot means its text had nowhere further to go.
   * If new words for that slot are still on their way, the text in question
   * was the old one — a second swipe past the end of a chapter, made before
   * the next has landed — and it says nothing about the new. It is dropped;
   * and so is one that arrives in the moment after they land, because it was
   * made before they did.
   */
  swipedOnOldWords(t, n) {
    if (t.type !== "scroll-up" && t.type !== "scroll-down") return !1;
    const i = this.scrollSlot;
    if (!i || this.scrolled?.name !== i.name) return !1;
    const s = n.showing(i.name);
    return s !== void 0 && s !== this.scrolled.content.slice(0, 2e3) || n.sinceText(i.name) < 150;
  }
  /** With glasses attached, what an event lets on about where they have got to. */
  learnNative(t) {
    t.type === "select" && this.list && t.index !== this.native.focus && (this.native = { focus: t.index, scroll: Bt(this.list, t.index, this.native.scroll) });
    const n = this.scrollSlot;
    !n || this.scrolled?.name !== n.name || (t.type === "scroll-up" ? this.native.scroll = 0 : t.type === "scroll-down" && (this.native.scroll = _t(this.scrolled.content, n)));
  }
  /**
   * Lay the current screen out again: read its `layout` and its `text` slots
   * afresh and, if they are not what the page was built with, have the page
   * rebuilt. Call it after changing what a screen's `text` returns — a message
   * arrived and wants a bubble of its own, a panel opened. The rebuild is one
   * call; every word is in place when it lands, and the tiles follow.
   */
  relayout() {
    this.applyLayout() && (this.transition = null), this.invalidate();
  }
  /**
   * What the text slots will be saying `ahead` milliseconds from now, found
   * without painting anywhere that shows. For the first page, which carries
   * its words with it: they should be the words for the moment it lands, so
   * that the updates which follow carry on from them.
   */
  sayAt(t) {
    const n = this.ensureLayer("to");
    return n.clear(0), this.said = /* @__PURE__ */ new Map(), St(() => this.screen.render(this.context(n, this.now + t)), {
      instant: this.motion === "off",
      snap: t * this.snap
    }), this.takeSaid();
  }
  /** Tile the surface the way the current screen wants. Returns true if that changed anything. */
  applyLayout(t) {
    const n = this.screen.layout ?? this.baseLayout, i = n !== "auto" ? n : t ? this.fitScreen(t) : this.fits.get(this.screen) ?? this.fitScreen();
    let s = i;
    const o = this.screen.text ?? [], r = this.screen.list;
    if (this.slots = o, this.list = r, o.length > 0 || r) {
      const a = this.composed.get(this.screen);
      a && a.tiles === i && a.slots === o && a.list === r ? s = a.full : (s = In(i, o, r), this.composed.set(this.screen, { tiles: i, slots: o, list: r, full: s }));
    }
    return ee(s, this.frame.tileLayout) ? !1 : (this.native = { scroll: 0, focus: 0 }, this.scrolled = null, this.drawnScroll = null, this.frame.setLayout(s), this.diff.reset(), this.waitingSince.clear(), this.linkFull = !0, !0);
  }
  /**
   * Show another screen, by position or by name. The second argument is a
   * direction (1 forwards, -1 back) or `{ direction, transition }`.
   */
  goto(t, n) {
    const i = typeof t == "number" ? (t % this.screens.length + this.screens.length) % this.screens.length : this.screens.findIndex((f) => f.name === t);
    if (i < 0 || i === this.index) return;
    const s = typeof n == "number" ? { direction: n } : n ?? {}, o = s.direction ?? (i > this.index ? 1 : -1), r = Ii(
      s.transition ?? this.screens[i].transition ?? this.defaultTransition,
      this.transitionMs
    ), a = (f) => (f.text?.length ?? 0) > 0 || f.list !== void 0, c = a(this.screen) || a(this.screens[i]), h = c && this.pace === "push" && this.runtime?.isConnected === !0;
    if (r.kind !== "none" && r.duration > 0 && this.motion !== "off" && !h) {
      const f = this.ensureLayer("from");
      f.clear(0), this.transition ? f.drawRaster(this.frame.raster) : (this.said = /* @__PURE__ */ new Map(), St(() => this.screen.render(this.context(f, this.now))), this.drawSaid(f)), this.ensureLayer("to"), this.transition = {
        tween: new Rn(0, r.duration, r.easing).to(1, this.now),
        direction: o,
        spec: r,
        endsAt: this.now + r.duration,
        relayout: !1,
        textual: c
      };
    } else
      this.transition = null;
    this.screen.onExit?.(this), this.index = i, this.enteredAt = this.now, this.refits = 0, this.screen.onEnter?.(this);
    const d = this.applyLayout();
    this.transition && (this.transition.relayout = d), this.attention = r.origin ? { x: r.origin.x + r.origin.width / 2, y: r.origin.y + r.origin.height / 2 } : { x: o >= 0 ? 0 : at.width, y: at.height / 2 }, this.linkFull = !0, this.invalidate();
  }
  /**
   * Go to a screen and remember where from, so `pop()` can come back. For
   * anything with depth — a list and the thing a row opens — rather than a
   * ring of pages.
   */
  push(t, n = {}) {
    const i = this.index;
    this.goto(t, { direction: 1, ...n }), this.index !== i && this.history.push({
      index: i,
      transition: n.transition ?? this.screen.transition ?? this.defaultTransition,
      direction: n.direction ?? 1
    });
  }
  /**
   * Go back to where the last `push()` came from, undoing its transition: a
   * screen that expanded out of a card collapses back into it. Returns false
   * if there is nowhere to go back to.
   */
  pop(t = {}) {
    const n = this.history.pop();
    if (!n) return !1;
    const i = typeof n.transition == "string" ? { kind: n.transition } : n.transition;
    return this.goto(n.index, { direction: -n.direction, transition: Zi(i), ...t }), !0;
  }
  /** How many `push()`es deep the app is. */
  get depth() {
    return this.history.length;
  }
  ensureLayer(t) {
    const n = t === "from" ? this.fromLayer : this.toLayer;
    if (n) return n;
    const i = this.frame.raster.layer();
    return t === "from" ? this.fromLayer = i : this.toLayer = i, i;
  }
  next() {
    this.goto(this.index + 1, 1);
  }
  previous() {
    this.goto(this.index - 1, -1);
  }
  handleInput(t) {
    t.type === "foreground-enter" && (this.runtime?.invalidate(), this.diff.reset(), this.linkFull = !0);
    let n = t;
    if (this.runtime?.isConnected !== !0) n = this.actNatively(t);
    else {
      if (this.swipedOnOldWords(t, this.runtime)) return;
      this.learnNative(t);
    }
    if (n === null) {
      this.dirty = !0;
      return;
    }
    this.screen.onInput?.(n, this) !== !0 && (n.type === "tap" || n.type === "scroll-down" ? this.next() : n.type === "scroll-up" ? this.previous() : n.type === "double-tap" && this.pop()), this.invalidate(), this.pump();
  }
  context(t, n) {
    return {
      g: t,
      now: n,
      age: n - this.enteredAt,
      screen: { x: 0, y: 0, ...at },
      safe: qe,
      app: this,
      say: (i, s, o = 4) => {
        this.said?.set(i, { name: i, content: String(s), brightness: o });
      }
    };
  }
  /** Paint one frame now, regardless of the dirty flag. */
  paint() {
    const t = performance.now(), n = this.now, i = this.pace === "push" && this.runtime?.isConnected === !0;
    let s = !1;
    this.said = /* @__PURE__ */ new Map();
    const o = St(() => {
      if (this.transition && this.fromLayer && this.toLayer) {
        const h = F(this.transition.tween.valueAt(n), 0, 1);
        this.toLayer.clear(0), this.screen.render(this.context(this.toLayer, n)), this.drawSaid(this.toLayer), Xe(this.frame.raster, this.fromLayer, this.toLayer, h, this.transition.spec, this.transition.direction), h >= 1 && (this.transition = null);
      } else {
        this.frame.raster.clear(0), this.screen.render(this.context(this.frame.raster, n));
        const h = this.takeSaid();
        if (i && this.slots.length > 0) {
          const d = this.frame.toFrame(this.frame.toLevels());
          d.texts = h, this.runtime?.render(d).catch(() => {
          }), s = !0;
        }
        this.drawSaid(this.frame.raster, h);
      }
    }, { instant: this.motion === "off" });
    this.moving = o.moving, this.wakeAt = o.wakeAt > n ? o.wakeAt : o.wakeAt === 1 / 0 ? 1 / 0 : n + 1;
    const r = this.frame.toLevels(), a = this.frame.toFrame(r);
    this.lastDirtyTiles = this.diff.changed(a.tiles).length, this.onPaint?.(r, this), i && !s && this.runtime?.render(a).catch(() => {
    });
    const c = performance.now() - t;
    return this.onSlowFrame && c > this.interval && this.onSlowFrame({ screen: this.screen.name, ms: c, budgetMs: this.interval }, this), r;
  }
  // ── painting for the link ─────────────────────────────────────────────────
  /**
   * Is a screen change in progress shown on the glasses as a cut? It is when
   * the page has to be rebuilt, and whenever the link could not carry a
   * handful of full repaints in the time the transition takes — which, at 150
   * ms a tile, is any transition a person would call a transition.
   */
  /**
   * The frame the glasses should be showing once everything owed to them has
   * landed: the current screen, with anything on its way to rest drawn at
   * rest, cut into tiles as they would be sent, with what its text slots say
   * — and without the stand-in drawing of that text, which is the preview's.
   * For tools and tests; `rehearse()` checks the simulated glasses against it.
   * The frame's buffers are reused by the next paint, so take what you need
   * from it first.
   */
  linkFrame() {
    this.said = /* @__PURE__ */ new Map(), St(() => {
      this.frame.raster.clear(0), this.screen.render(this.context(this.frame.raster, this.now));
    }, { instant: this.motion === "off", snap: 1 / 0 });
    const t = this.frame.toFrame(this.frame.toLevels());
    return t.texts = this.takeSaid(), this.dirty = !0, t;
  }
  cutsOnLink(t) {
    const n = this.transition;
    if (!n) return !1;
    if (n.relayout || n.textual) return !0;
    const i = t.typicalMs * this.frame.tileLayout.tiles.length;
    return (n.spec.duration ?? 0) < 3 * i;
  }
  /** Paint the picture as it will be at `at`, treating anything that settles within `horizon` as settled. */
  linkPaint(t, n, i) {
    const s = this.cutsOnLink(t);
    this.said = /* @__PURE__ */ new Map();
    const o = St(() => {
      if (this.transition && !s && this.fromLayer && this.toLayer) {
        const a = F(this.transition.tween.valueAt(n), 0, 1);
        this.toLayer.clear(0), this.screen.render(this.context(this.toLayer, n)), Xe(this.frame.raster, this.fromLayer, this.toLayer, a, this.transition.spec, this.transition.direction);
      } else
        this.frame.raster.clear(0), this.screen.render(this.context(this.frame.raster, n));
    }, { instant: this.motion === "off", snap: i }), r = this.frame.toFrame(this.frame.toLevels());
    return r.texts = this.takeSaid(), { frame: r, ...o };
  }
  /** Which tile goes first. */
  choose(t, n) {
    for (const r of [...this.waitingSince.keys()])
      t.some((a) => a.id === r) || this.waitingSince.delete(r);
    for (const r of t) this.waitingSince.has(r.id) || this.waitingSince.set(r.id, n);
    if (t.length === 1) return t[0];
    const i = this.attention;
    let s = t[0], o = -1 / 0;
    return t.forEach((r, a) => {
      const c = n - (this.waitingSince.get(r.id) ?? n), h = r.rect, d = i ? Math.hypot(Math.max(h.x - i.x, 0, i.x - (h.x + h.width)), Math.max(h.y - i.y, 0, i.y - (h.y + h.height))) : 0, f = (c > 1e3 ? 1e6 + c : 0) - d + (r.live ? 200 : 0) - a * 1e-3;
      f > o && (o = f, s = r);
    }), s;
  }
  /**
   * Give the link a tile, if it is free and the glasses are owed one.
   *
   * The loop calls this on every tick, the runtime calls it each time an
   * update lands, and a touch calls it at once. Call it yourself only when you
   * are stepping the clock by hand.
   *
   * The frame it paints is not the frame for *now*. A tile takes a fifth of a
   * second or so to arrive, so it is painted for when it will arrive; and if
   * several tiles are owed, anything that will have settled before they have
   * all been delivered is painted settled, so that each is sent once and the
   * picture they add up to is one picture. What that leaves — motion inside a
   * single tile, long enough to outlast an update — is shown one pose per
   * update, each where the motion really is at the moment it lands.
   */
  pump() {
    const t = this.runtime;
    if (!t || !this.isLinked || t.busy || t.cooling) return;
    const n = this.now;
    this.transition && n >= this.transition.endsAt && !this.onPaint && (this.transition = null);
    const i = this.wakeLead > 0 ? this.wakeLead : t.typicalTextMs, s = n >= this.linkWakeAt - i, o = this.linkDirty || !ee(t.tileLayout, this.frame.tileLayout), r = o || s, a = this.linkSettling || this.transition !== null && !this.cutsOnLink(t);
    o || a ? this.owedByWake = !1 : s && (this.owedByWake = !0);
    const c = this.linkAmbient || this.screen.animated === !0;
    if (!r && !a && !c && this.linkOutstanding === 0) return;
    const h = !r && !a && n >= this.owedUntil;
    if (r && (this.sentRound.clear(), this.wordsRunning = 0), !h)
      this.tileCredit = 0, this.textCredit = 0;
    else if (this.tileCredit <= 0 && this.textCredit <= 0 && n < this.ambientAfter && n < this.ambientTextAfter) return;
    const d = (Z, H) => (h ? Math.max(Z, H) : Z) * this.snap, f = this.asks, u = t.typicalTextMs, m = d(u, this.ambientTextGap), x = s ? Math.max(n + u, this.linkWakeAt) : n + u;
    let y = this.linkPaint(t, x, m);
    if (this.linkWakeAt = y.wakeAt > x ? y.wakeAt : y.wakeAt === 1 / 0 ? 1 / 0 : x + 1, this.layoutIsAuto && this.frame.strayInk(y.frame.pixels) > 0 && (this.refits++, this.applyLayout(y.frame.pixels))) {
      this.linkDirty = !0, this.pump();
      return;
    }
    if (!ee(t.tileLayout, this.frame.tileLayout)) {
      this.linkFull = !0, this.linkDirty = !0, this.flowing = null, t.setLayout(this.frame.tileLayout, y.frame.texts).catch(() => {
      });
      return;
    }
    const M = this.frame.tileLayout, g = t.dirtyTexts(y.frame);
    let p = t.dirty(y.frame), b = y.settling, v = y.ambient;
    if (r || a) {
      let Z = g.length * u;
      for (const H of p) Z += t.predict(H);
      this.owedUntil = n + Z + 60;
    } else h && (this.textCredit <= 0 && n >= this.ambientTextAfter && g.length > 0 && (this.textCredit = g.length, this.ambientTextAfter = n + g.length * this.ambientTextGap), this.tileCredit <= 0 && n >= this.ambientAfter && (this.tileCredit = -1));
    const R = this.linkWakeAt - i, I = (Z, H) => n - Z > 3 * H, A = !h || this.textCredit > 0 && (n + u <= R || I(this.ambientTextSentAt, this.ambientTextGap)), S = h ? this.tileCredit !== 0 && (n + t.typicalMs <= R || I(this.ambientTileSentAt, this.ambientGap)) : !this.owedByWake || n >= this.ambientAfter, T = (Z) => Z.filter((H) => !this.sentRound.has(H.name));
    (S ? T(p).length : 0) + (A ? T(g).length : 0) === 0 && this.sentRound.clear();
    const E = (Z) => {
      this.linkDirty = this.asks !== f, this.linkSettling = b, this.linkAmbient = v, this.linkOutstanding = Math.max(0, p.length + g.length - (Z ? 1 : 0)), this.linkOwing = !h && this.linkOutstanding > 0;
    }, G = (Z) => M.texts?.find((H) => H.name === Z), et = (Z, H) => {
      const O = G(Z.name);
      return O ? T(H).filter((k) => zn(k.rect, O)) : [];
    }, _ = T(g).filter((Z) => Z.content.trim() === "" || et(Z, p).length === 0);
    _.sort((Z, H) => +(H.content.trim() === "") - +(Z.content.trim() === ""));
    const U = /* @__PURE__ */ new Set(), D = this.flowing !== null && !h && n - this.flowing.since < 500 ? this.flowing.name : null;
    if (y.settling && (g.length > 0 || D !== null)) {
      const Z = D === null ? void 0 : y.frame.texts?.find((O) => O.name === D), H = this.linkPaint(t, x, 1 / 0).frame.texts ?? [];
      for (const O of g) {
        const k = H.find((P) => P.name === O.name);
        ((k?.content ?? "") !== O.content || (k?.brightness ?? O.brightness) !== O.brightness) && U.add(O.name);
      }
      if (D !== null && !g.some((O) => O.name === D)) {
        const O = H.find((k) => k.name === D);
        if ((O?.content ?? "") !== (Z?.content ?? "") || (O?.brightness ?? 4) !== (Z?.brightness ?? 4)) {
          E(!1);
          return;
        }
      }
    }
    const ot = this.flowing !== null && !h && n - this.flowing.since < 500 ? g.find((Z) => Z.name === this.flowing?.name && et(Z, p).length === 0) : void 0;
    ot || (this.flowing = null);
    const ht = this.wordsRunning >= 2 && S && T(p).length > 0, J = ot ?? _.find((Z) => Z.content.trim() === "" || !ht || U.has(Z.name));
    if (J && A) {
      E(!0);
      const Z = t.predictText(J);
      let H = J;
      s ? this.wakeLead = Z : y.moving && Math.abs(Z - u) > 12 && (H = this.linkPaint(t, n + Z, m).frame.texts?.find((O) => O.name === J.name) ?? J), this.sentRound.add(J.name), this.flowing?.name !== J.name && this.wordsRunning++, this.flowing = U.has(J.name) && !h ? { name: J.name, since: this.flowing?.name === J.name ? this.flowing.since : n } : null, h && (this.textCredit--, this.ambientTextSentAt = n), this.lastLinkFrame = {
        tile: J.name,
        text: !0,
        ahead: u,
        horizon: m,
        outstanding: this.linkOutstanding,
        moving: y.moving,
        snapped: y.snapped
      }, this.scrollSlot?.name === H.name && (this.native.scroll = 0, this.drawnScroll = H.content), t.sendText(H);
      return;
    }
    if (M.tiles.length > 0 && S) {
      const Z = t.typicalMs, H = Math.max(1, this.linkFull ? M.tiles.length : p.length), O = Z * (H - 1) + d(Z, this.ambientGap);
      y = this.linkPaint(t, n + Z, O), b ||= y.settling, v ||= y.ambient, p = t.dirty(y.frame);
      const k = T(p), P = T(g).filter((rt) => !_.includes(rt)).flatMap((rt) => et(rt, p));
      let z = k.length > 0 ? this.choose(P.length > 0 ? P : k, n) : null, st = Z, Q = O;
      if (z && (y.moving || y.snapped)) {
        st = t.predict(z), Q = d(st, this.ambientGap);
        for (const rt of p) rt !== z && (Q += t.predict(rt));
        if (Math.abs(st - Z) > 25 || Math.abs(Q - O) > 25) {
          const rt = z.id;
          y = this.linkPaint(t, n + st, Q), p = t.dirty(y.frame), z = p.find((Ct) => Ct.id === rt) ?? null;
        }
      }
      if (this.linkFull = !1, h && this.tileCredit < 0 && (this.tileCredit = p.length, p.length > 0 && (this.ambientAfter = n + p.length * this.ambientGap)), z) {
        E(!0), this.sentRound.add(z.name), this.wordsRunning = 0, this.flowing = null, this.waitingSince.delete(z.id), h ? (this.tileCredit--, this.ambientTileSentAt = n) : this.owedByWake && (this.ambientAfter = n + this.ambientGap, this.ambientTileSentAt = n), this.lastLinkFrame = {
          tile: z.name,
          text: !1,
          ahead: st,
          horizon: Q,
          outstanding: this.linkOutstanding,
          moving: y.moving,
          snapped: y.snapped
        }, t.send(z);
        return;
      }
      p.length === 0 && this.waitingSince.clear();
    } else h && this.tileCredit < 0 && (this.tileCredit = 0);
    E(!1);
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
    const t = this.isLinked;
    (!t || this.onPaint) && this.previewTick(), t && this.pump();
  };
  previewTick() {
    const t = performance.now();
    if (t - this.lastPaint < this.interval - 1) return;
    const n = this.screen.animated === !0 || this.transition !== null || this.moving || this.now >= this.wakeAt;
    if (!this.dirty && !n) return;
    const i = t - this.lastPaint;
    this.lastPaint = t, this.fps = this.fps === 0 ? 1e3 / i : this.fps * 0.9 + 1e3 / i * 0.1, this.dirty = !1, this.paint();
  }
  start() {
    this.running || (this.running = !0, this.started = this.clock(), this.enteredAt = 0, this.lastPaint = performance.now() - this.interval, this.screen.onEnter?.(this), this.applyLayout(), typeof document < "u" && document.addEventListener("visibilitychange", this.onVisibility), this.schedule());
  }
  stop() {
    this.running = !1, this.cancelScheduled(), typeof document < "u" && document.removeEventListener("visibilitychange", this.onVisibility);
  }
  /** Stop and release every canvas this app owns. */
  dispose() {
    this.stop(), this.runtime && (this.runtime.onIdle = void 0), this.fromLayer?.dispose(), this.toLayer?.dispose(), this.fromLayer = null, this.toLayer = null, this.transition = null, this.frame.dispose();
  }
}
class Yo {
  constructor(t, n) {
    this.total = t, this.visible = n;
  }
  total;
  visible;
  index = 0;
  offset = 0;
  move(t) {
    this.index = F(this.index + t, 0, Math.max(0, this.total - 1)), this.index < this.offset && (this.offset = this.index), this.index >= this.offset + this.visible && (this.offset = this.index - this.visible + 1);
  }
  setTotal(t) {
    this.total = t, this.index = F(this.index, 0, Math.max(0, t - 1)), this.offset = F(this.offset, 0, Math.max(0, t - this.visible));
  }
  /** Indices currently on screen. */
  window() {
    const t = [];
    for (let n = this.offset; n < Math.min(this.total, this.offset + this.visible); n++) t.push(n);
    return t;
  }
}
const Ri = typeof MessageChannel < "u" ? () => new Promise((e) => {
  const t = new MessageChannel();
  t.port1.onmessage = () => {
    t.port1.close(), e();
  }, t.port2.postMessage(0);
}) : () => new Promise((e) => setTimeout(e, 0));
async function qo(e) {
  const t = e.link ?? qt.g2, n = e.fps ?? 30, i = [...e.script ?? []].sort((k, P) => k.at - P.at), s = e.length ?? (i.length > 0 ? i[i.length - 1].at + 3e3 : 3e3);
  let o = 0;
  const r = new fn({
    link: t,
    clock: () => o,
    manual: !0,
    paintText: dn(e.app?.font ?? null)
  }), a = new de({ fps: n, ...e.app, screens: e.screens, clock: () => o });
  a.start(), a.stop();
  let c = null;
  const h = async () => {
    for (let k = 0; k < 3; k++)
      await Ri(), await c?.whenQuiet(), await r.settle();
  };
  let d = null, f = 0, u = null;
  const m = () => {
    a.lastLinkFrame !== u && (u = a.lastLinkFrame, f = Math.max(f, a.frame.strayInk(a.frame.toLevels())));
    const k = a.isLinked ? a.isLinkSettled : a.isIdle;
    d === null && y === 0 && c?.isConnected && !c.busy && k && (d = o);
  }, x = () => {
    d = null;
  };
  let y = 0;
  const M = async (k) => {
    for (; r.nextAt <= k; )
      o = Math.max(o, r.nextAt), r.advance(o), await h(), m();
    o = Math.max(o, k);
  };
  let g = !1;
  const p = a.connect({
    imageFormat: "gray4",
    link: t,
    ...e.runtime,
    bridge: r.bridge,
    clock: () => o
  }).then((k) => {
    c = k, k.onInput((P) => {
      y = Math.max(0, y - 1), x(), a.handleInput(P);
    }), g = !0;
  });
  await h();
  const b = [{ at: 0, input: null, settledAt: null }];
  let v = 0, R = "";
  const I = 1e3 / n, A = Math.round(s / I);
  for (let k = 0; k <= A; k++) {
    const P = k * I;
    await M(P);
    const z = [];
    for (; v < i.length && i[v].at <= P; ) {
      const st = i[v++];
      if (st.caption !== void 0 && (R = st.caption), st.input) {
        b[b.length - 1].settledAt = d, b.push({ at: P, input: st.input, settledAt: null }), x();
        const Q = r.input(st.input);
        g && Q && y++, z.push(st.input);
      }
    }
    a.mirrorNative(r.native), g && (a.isLinked ? a.pump() : a.paint()), await h(), m(), e.onTick && await e.onTick({ time: P, glasses: r, app: a, runtime: c, inputs: z, caption: R });
  }
  b[b.length - 1].settledAt = d, await p;
  const S = a.linkFrame(), T = S.width, E = new Uint8Array(S.pixels.length);
  for (const k of [...S.tiles].sort((P, z) => (P.z ?? 0) - (z.z ?? 0))) {
    const { x: P, y: z, width: st, height: Q } = k.rect;
    for (let rt = 0, Ct = 0; rt < Q; rt++) {
      let ut = (z + rt) * T + P;
      for (let Le = 0; Le < st; Le += 2, Ct++)
        E[ut++] = k.pixels[Ct] >> 4, E[ut++] = k.pixels[Ct] & 15;
    }
  }
  f = Math.max(f, a.frame.strayInk(S.pixels)), a.mirrorNative(r.native);
  const G = a.paint(), et = new Uint8Array(E.length), _ = a.frame.tileLayout;
  for (const k of [..._.texts ?? [], ..._.list ? [_.list] : []])
    for (let P = 0; P < k.height; P++)
      et.fill(1, (k.y + P) * T + k.x, (k.y + P) * T + k.x + k.width);
  let U = 0;
  for (let k = 0; k < E.length; k++)
    (et[k] ? Math.abs(G[k] - r.levels[k]) > 1 : E[k] !== r.levels[k]) && U++;
  const D = [...r.log], ot = (k, P) => {
    const z = D.filter((Q) => Q.sentAt >= k && Q.sentAt < P), st = z.filter((Q) => Q.kind === "image");
    return {
      firstChange: z.length > 0 ? z[0].landedAt - k : null,
      updates: st.length,
      texts: z.filter((Q) => Q.kind === "text").length,
      wireBytes: st.reduce((Q, rt) => Q + rt.wireBytes, 0),
      rebuilds: z.filter((Q) => Q.kind === "page").length
    };
  }, ht = b.map((k, P) => {
    const z = P + 1 < b.length ? b[P + 1].at : 1 / 0;
    return {
      at: k.at,
      input: k.input,
      ...ot(k.at, z),
      settled: k.settledAt === null ? null : k.settledAt - k.at
    };
  }), J = D.filter((k) => k.kind === "image");
  await c?.stop(), a.dispose();
  const { at: Z, input: H, ...O } = ht[0];
  return {
    link: t,
    length: s,
    launch: O,
    touches: ht.slice(1).map((k) => ({ ...k, input: k.input })),
    textProblems: [...a.textProblems].map(([k, P]) => `${k}: ${P}`),
    updates: J.length,
    texts: D.filter((k) => k.kind === "text").length,
    wireBytes: J.reduce((k, P) => k + P.wireBytes, 0),
    rebuilds: D.filter((k) => k.kind === "page").length - 1,
    strayInk: f,
    violations: [...r.violations],
    mismatch: U,
    log: D
  };
}
const Oi = `
.glyph-launch{font:13px/1.45 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;color:#9fb8ad;background:#070a09;
  min-height:100vh;margin:0;padding:20px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;gap:14px}
.glyph-launch *{box-sizing:border-box}
.glyph-launch header,.glyph-launch figure,.glyph-launch footer,.glyph-launch .glyph-keys{width:var(--glyph-width,100%);max-width:100%}
.glyph-launch header{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.glyph-launch header b{color:#d7efe4;font-size:15px;letter-spacing:.02em}
.glyph-launch figure{margin:0}
.glyph-launch figcaption{display:flex;justify-content:space-between;gap:12px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 6px}
.glyph-launch figcaption i{font-style:normal;color:#5f786d;text-transform:none;letter-spacing:0}
.glyph-launch canvas{display:block;width:100%;aspect-ratio:2;background:#000;border:1px solid #18221e;border-radius:6px;image-rendering:pixelated;cursor:pointer}
.glyph-launch footer{display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px 16px;font-variant-numeric:tabular-nums}
.glyph-launch .glyph-touch{color:#8fe3b8}
.glyph-launch .glyph-touch.slow{color:#e3c98f}
.glyph-launch .glyph-keys{color:#5f786d;font-size:12px;margin:0}
.glyph-launch .glyph-problem{color:#e3a08f}
`, $i = (e) => e >= 1e3 ? `${(e / 1024).toFixed(1)} KB` : `${e} B`, We = [5, 8, 7], Ei = [143, 224, 180], re = Uint8ClampedArray.from({ length: 48 }, (e, t) => {
  const n = Math.floor(t / 3) / 15, i = t % 3;
  return We[i] + (Ei[i] - We[i]) * n;
});
function _e(e, t) {
  const n = t.data;
  for (let i = 0, s = 0; i < e.length; i++, s += 4) {
    const o = (e[i] & 15) * 3;
    n[s] = re[o], n[s + 1] = re[o + 1], n[s + 2] = re[o + 2], n[s + 3] = 255;
  }
}
function Pi(e) {
  if (e !== "auto") return e;
  if (typeof window > "u") return "simulated";
  const t = typeof location < "u" ? new URLSearchParams(location.search).get("glasses") : null;
  return t === "real" ? "real" : t === "sim" || t === "simulated" ? "simulated" : "flutter_inappwebview" in window ? "real" : "simulated";
}
async function Do(e) {
  const { title: t, fonts: n, mount: i, glasses: s = "auto", simulate: o = qt.g2, runtime: r, ...a } = e;
  let c = a.font ?? null;
  if (!c && n && n.length > 0)
    try {
      c = await Fn(n[0], ...n.slice(1));
    } catch (H) {
      console.warn("Glyph: could not load the font atlases; using the browser's fonts", H);
    }
  if (Pi(s) === "real") {
    const H = new de({ ...a, font: c });
    H.start();
    try {
      const O = await H.connect({ timeoutMs: 8e3, ...r });
      return {
        app: H,
        runtime: O,
        glasses: null,
        real: !0,
        input: (k) => H.handleInput({ type: k }),
        dispose: () => {
          O.stop(), H.dispose();
        }
      };
    } catch (O) {
      console.warn("Glyph: no glasses answered; showing the preview instead", O), H.dispose();
    }
  }
  if (typeof document > "u") throw new Error("Glyph: launch() needs either glasses or a page to show the preview on.");
  const h = (typeof i == "string" ? document.querySelector(i) : i) ?? document.body, d = document.createElement("div");
  d.className = "glyph-launch";
  const f = document.createElement("style");
  f.textContent = Oi;
  const u = o.name === "none" ? "simulated · a link that costs nothing" : `simulated · ${o.imageMs} ms an image + ${(o.bytesPerSecond / 1e3).toFixed(1)} KB/s · ${o.textMs} ms a text`;
  d.innerHTML = `
    <header><b></b><span>Glyph preview</span></header>
    <figure><figcaption>What the app draws <i>every frame, the moment it is painted</i></figcaption><canvas width="${at.width}" height="${at.height}"></canvas></figure>
    <figure><figcaption>On the glasses <i>${u}</i></figcaption><canvas width="${at.width}" height="${at.height}"></canvas></figure>
    <footer><span class="glyph-touch">touch something</span><span class="glyph-totals"></span></footer>
    <p class="glyph-keys">Enter or click: tap · Backspace or right-click: double tap · ↑ ↓ or the wheel: scroll</p>`, d.prepend(f), d.querySelector("b").textContent = t ?? (typeof document.title == "string" && document.title !== "" ? document.title : "Glyph"), h.appendChild(d);
  const [m, x] = Array.from(d.querySelectorAll("canvas")), y = () => {
    const H = d.clientWidth - 40, O = H >= at.width * 2 ? 2 : H >= at.width ? 1 : Math.max(0.3, H / at.width);
    d.style.setProperty("--glyph-width", `${Math.round(at.width * O)}px`);
    for (const k of [m, x]) k.style.imageRendering = O >= 1 ? "pixelated" : "auto";
  };
  y();
  const M = typeof ResizeObserver == "function" ? new ResizeObserver(y) : null;
  M?.observe(d);
  const g = m.getContext("2d"), p = x.getContext("2d"), b = g.createImageData(at.width, at.height), v = p.createImageData(at.width, at.height), R = d.querySelector(".glyph-touch"), I = d.querySelector(".glyph-totals"), A = new de({
    ...a,
    font: c,
    onPaint: (H, O) => {
      _e(H, b), g.putImageData(b, 0, 0), a.onPaint?.(H, O);
    }
  });
  A.start();
  const S = new fn({ link: o, paintText: dn(c, a.supersample ?? 2) }), T = () => {
    _e(S.levels, v), p.putImageData(v, 0, 0);
  };
  S.onChange = () => {
    A.mirrorNative(S.native), T();
  }, T();
  let E = null;
  try {
    E = await A.connect({ bridge: S.bridge, link: o, imageFormat: "gray4", ...r });
  } catch (H) {
    console.warn("Glyph: the simulated glasses refused the page", H), R.textContent = "the simulated glasses refused this page — see the console", R.classList.add("glyph-problem");
  }
  let G = null;
  const et = (H) => {
    E ? (G = { at: performance.now(), from: S.log.length, first: null, done: null }, S.input(H)) : A.handleInput({ type: H });
  }, _ = (H) => {
    const O = H.target;
    if (O instanceof HTMLInputElement || O instanceof HTMLTextAreaElement || O instanceof HTMLSelectElement) return;
    const k = H.key === "Enter" || H.key === " " ? "tap" : H.key === "Backspace" || H.key === "Escape" ? "double-tap" : H.key === "ArrowDown" ? "scroll-down" : H.key === "ArrowUp" ? "scroll-up" : null;
    k && (H.preventDefault(), et(k));
  };
  let U = 0;
  const D = (H) => {
    H.preventDefault(), !(performance.now() - U < 160 || H.deltaY === 0) && (U = performance.now(), et(H.deltaY > 0 ? "scroll-down" : "scroll-up"));
  }, ot = () => et("tap"), ht = (H) => {
    H.preventDefault(), et("double-tap");
  };
  window.addEventListener("keydown", _);
  for (const H of [m, x])
    H.addEventListener("click", ot), H.addEventListener("contextmenu", ht), H.addEventListener("wheel", D, { passive: !1 });
  let J = 0;
  const Z = () => {
    if (J = requestAnimationFrame(Z), !E) return;
    if (G) {
      const P = G.at, z = S.log.slice(G.from).filter((ut) => ut.landedAt >= P);
      G.first === null && z.length > 0 && (G.first = z[0].landedAt - P);
      const st = A.isLinkSettled && !E.busy && performance.now() - P > o.inputMs + 50;
      G.done === null && st && (G.done = z.length > 0 ? z[z.length - 1].landedAt - P : 0);
      const Q = z.filter((ut) => ut.kind === "image").length, rt = z.filter((ut) => ut.kind === "text").length, Ct = z.filter((ut) => ut.kind === "page").length;
      R.textContent = z.length > 0 && z.every((ut) => ut.kind === "native") ? "touch → moved by the glasses themselves: 0 ms, nothing sent" : G.first === null ? G.done === null ? "touch → …" : "touch → nothing to send" : `touch → glasses ${Math.round(G.first)} ms` + (G.done !== null ? ` · complete ${Math.round(G.done)} ms` : " · …") + ` · ${Q} image${Q === 1 ? "" : "s"}, ${rt} text${rt === 1 ? "" : "s"}${Ct ? `, ${Ct} page` : ""}`, R.classList.toggle("slow", (G.first ?? 0) > 400 || (G.done ?? 0) > 1200);
    }
    const H = E.stats, O = [`${H.sent} images`, `${H.texts} texts`, $i(H.wireBytes)], k = S.violations[0] ?? [...A.textProblems.values()][0];
    I.textContent = k ? `${O.join(" · ")} · ${k}` : O.join(" · "), I.classList.toggle("glyph-problem", k !== void 0);
  };
  return J = requestAnimationFrame(Z), {
    app: A,
    runtime: E,
    glasses: S,
    real: !1,
    input: et,
    dispose: () => {
      cancelAnimationFrame(J), M?.disconnect(), window.removeEventListener("keydown", _), E?.stop(), A.dispose(), d.remove();
    }
  };
}
const Pt = (e, t, n) => Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t, Ht = (e) => e.y + e.height / 2;
function Fi(e, t, n, i = {}) {
  const s = i.gray ?? (i.selected ? l.max : l.secondary);
  e.roundRect(t, Math.min(t.height / 2, 8), $(e) ? { stroke: s, width: 1 } : { fill: i.selected ? l.raised : l.surface, stroke: s, width: 1 }), e.textBox(n, { x: t.x + 5, y: t.y, width: Math.max(0, t.width - 10), height: t.height }, w.caption, s, { wrap: !1, hAlign: "center", vAlign: "middle" });
}
function Ko(e, t, n, i = {}) {
  const s = typeof n == "number" ? n > 0 ? Math.min(1, n) : 0 : n ? 1 : 0, o = Math.min(t.height, t.width / 1.8), r = Ht(t) - o / 2, a = i.disabled ? l.disabled : Math.round(l.secondary + (l.max - l.secondary) * s);
  e.roundRect({ x: t.x, y: r, width: t.width, height: o }, o / 2, { stroke: a, width: 1 });
  const c = Math.max(2, o - 6);
  e.circle(t.x + o / 2 + (t.width - o) * s, Ht(t), c / 2, { fill: a });
}
function zi(e, t, n, i = {}) {
  const s = Math.min(t.width, t.height, 18), o = t.x + (t.width - s) / 2, r = Ht(t) - s / 2, a = i.disabled ? l.disabled : n ? l.max : l.secondary;
  e.roundRect({ x: o, y: r, width: s, height: s }, 3, { stroke: a, width: 1 }), n && (e.line(o + s * 0.23, r + s * 0.52, o + s * 0.43, r + s * 0.73, { stroke: a, width: 2 }), e.line(o + s * 0.43, r + s * 0.73, o + s * 0.8, r + s * 0.28, { stroke: a, width: 2 }));
}
function Xi(e, t, n) {
  const i = Math.max(2, Math.min(t.width, t.height) / 2 - 2);
  e.circle(t.x + t.width / 2, Ht(t), i, { stroke: n ? l.max : l.secondary, width: 1 }), n && e.circle(t.x + t.width / 2, Ht(t), Math.max(1, i * 0.48), { fill: l.max });
}
function Ni(e, t, n, i = {}) {
  const s = Pt(n, 0, 1), o = Ht(t);
  if (e.hline(t.x, t.x + t.width, o, l.border), i.steps && i.steps > 1 && i.steps <= 100)
    for (let r = 0; r < i.steps; r++) {
      const a = t.x + r * t.width / (i.steps - 1);
      e.vline(a, o - 3, o + 3, l.tertiary);
    }
  e.hline(t.x, t.x + t.width * s, o, l.max), e.circle(t.x + t.width * s, o, 4, { fill: l.max });
}
function Jo(e, t, n, i) {
  const s = Math.min(32, Math.max(0, Math.floor(n)));
  if (!s) return;
  const o = Math.floor(Pt(i, 0, s - 1)), r = s === 1 ? 0 : (t.width - 12) / (s - 1), a = Ht(t);
  s > 1 && e.hline(t.x + 6, t.x + t.width - 6, a, l.border);
  for (let c = 0; c < s; c++) {
    const h = t.x + 6 + r * c;
    e.circle(h, a, 5, c <= o ? { fill: l.max } : { fill: l.off, stroke: l.secondary, width: 1 });
  }
}
function Uo(e, t, n, i) {
  if (!n.length) return;
  const s = t.width / n.length, o = Number.isFinite(i) ? i : -1;
  for (let r = 0; r < n.length; r++) {
    const a = t.x + r * s, c = Math.max(0, 1 - Math.abs(o - r));
    e.textBox(n[r], { x: a + 3, y: t.y, width: Math.max(0, s - 6), height: Math.max(0, t.height - 3) }, w.caption, Math.round(l.tertiary + (l.max - l.tertiary) * c), { wrap: !1, hAlign: "center", vAlign: "middle" });
  }
  o >= 0 && o <= n.length - 1 && e.hline(t.x + o * s + 4, t.x + o * s + s - 4, t.y + t.height - 1, l.max);
}
function Qo(e, t, n, i) {
  e.roundRect(t, 7, { stroke: l.border, width: 1, ...$(e) ? {} : { fill: l.surface } });
  const s = 9;
  i ? (e.textBox(n, { x: t.x + s, y: t.y + 3, width: Math.max(0, t.width - 2 * s), height: Math.max(0, t.height / 2) }, w.bodyStrong, l.max, { wrap: !1, vAlign: "middle" }), e.textBox(i, { x: t.x + s, y: t.y + t.height / 2, width: Math.max(0, t.width - 2 * s), height: Math.max(0, t.height / 2 - 3) }, w.caption, l.secondary, { wrap: !1, vAlign: "middle" })) : e.textBox(n, { x: t.x + s, y: t.y, width: Math.max(0, t.width - 2 * s), height: t.height }, w.bodyStrong, l.max, { wrap: !1, vAlign: "middle" });
}
function Wi(e, t, n, i = 8) {
  const s = Math.floor(Pt(i, 3, 24)), o = t.x + t.width / 2, r = Ht(t), a = Math.max(2, Math.min(t.width, t.height) / 2 - 3), c = Math.floor(Pt(n, 0, 1) * s) % s;
  for (let h = 0; h < s; h++) {
    const d = h * 2 * Math.PI / s - Math.PI / 2, f = 4 + Math.round(11 * (1 - (c - h + s) % s / s));
    e.line(o + Math.cos(d) * a * 0.55, r + Math.sin(d) * a * 0.55, o + Math.cos(d) * a, r + Math.sin(d) * a, { stroke: f, width: 2 });
  }
}
function ta(e, t, n = 3) {
  const i = Math.floor(Pt(n, 1, 12)), s = 5, o = Math.max(1, Math.min(5, (t.height - s * (i - 1)) / i));
  for (let r = 0; r < i; r++) {
    const a = t.y + r * (o + s), c = r === i - 1 ? t.width * 0.65 : t.width;
    e.roundRect({ x: t.x, y: a, width: c, height: o }, o / 2, { fill: l.border });
  }
}
function ea(e, t, n) {
  const i = n > 99 ? "99+" : String(Math.max(0, Math.floor(n)));
  e.roundRect(t, t.height / 2, { stroke: l.max, width: 1 }), e.textBox(i, { x: t.x + 3, y: t.y, width: Math.max(0, t.width - 6), height: t.height }, w.caption, l.max, { hAlign: "center", vAlign: "middle", wrap: !1 });
}
const $t = { ...w.micro, tracking: 0, uppercase: !1 }, Mn = { ...w.label, tracking: 0 }, fe = { ...w.numeral, size: 12, leading: 14 }, _i = { 0: "N", 90: "E", 180: "S", 270: "W" };
function na(e, t, n, i = {}) {
  const s = F(L(i.span, 90), 10, 360), o = dt(i.minorEvery, 5), r = Math.max(o, dt(i.labelEvery, 30)), a = se(L(n)), c = t.width / s, h = K(t), d = Math.round(V(t) - 7), f = d - 15, u = i.showValue !== !1;
  if (e.scoped((m) => {
    m.clipRect(t), m.hline(t.x, C(t), d, l.border);
    const x = Math.ceil((a - s / 2) / o), y = Math.floor((a + s / 2) / o);
    for (let M = x; M <= y && M - x < 720; M++) {
      const g = M * o, p = h + (g - a) * c, b = se(g), v = Oe(b, r), R = Oe(b, 10);
      if (m.vline(p, d - (v ? 8 : R ? 5 : 3), d, v ? l.secondary : l.disabled), v) {
        const I = _i[Math.round(b)];
        m.text(
          I ?? String(Math.round(b)),
          p,
          f,
          I ? Mn : $t,
          I ? l.max : l.secondary,
          "center",
          "middle"
        );
      }
    }
    if (i.bug !== void 0 && Number.isFinite(i.bug)) {
      const M = se(i.bug - a + 180) - 180, g = h + M * c;
      if (g > t.x + 6 && g < C(t) - 6)
        m.polygon(
          [
            { x: g - 5, y: d },
            { x: g - 5, y: d - 6 },
            { x: g - 2, y: d - 6 },
            { x: g, y: d - 3 },
            { x: g + 2, y: d - 6 },
            { x: g + 5, y: d - 6 },
            { x: g + 5, y: d }
          ],
          { fill: l.off, stroke: l.max, width: 1.2, join: "miter" }
        );
      else {
        const p = g <= t.x + 6 ? t.x + 1 : C(t) - 1, b = g <= t.x + 6 ? 1 : -1;
        m.polygon(
          [{ x: p, y: f }, { x: p + b * 6, y: f - 4 }, { x: p + b * 6, y: f + 4 }],
          { fill: l.strong }
        );
      }
    }
  }), e.polygon([{ x: h, y: d + 1 }, { x: h - 5, y: d + 7 }, { x: h + 5, y: d + 7 }], { fill: l.max }), u) {
    const m = { x: h - 24, y: t.height >= 42 ? t.y + 0.5 : f - 9, width: 48, height: 18 };
    e.roundRect(m, 3, { fill: l.off }), e.roundRect(m, 3, { stroke: l.max, width: 1 }), e.text(`${String(Math.round(a) % 360).padStart(3, "0")}°`, h, W(m), w.numeral, l.max, "center", "middle");
  }
}
function ia(e, t, n, i = {}) {
  const s = dt(i.step, 1), o = Y(i.labelEvery, 5, 1, 1e3), r = F(L(i.visible, 20), 2, 200), a = t.height / r / s, c = L(n), h = W(t), d = (i.edge ?? "right") === "right", f = d ? Math.round(C(t)) - 1 : Math.round(t.x), u = d ? -1 : 1, m = i.format ?? ((v) => String(Math.round(v))), x = i.min ?? -1 / 0, y = i.max ?? 1 / 0;
  e.scoped((v) => {
    v.clipRect(t), v.vline(f, t.y, V(t), l.border);
    const R = Math.ceil((c - r / 2 * s) / s), I = Math.floor((c + r / 2 * s) / s);
    for (let A = R; A <= I && A - R < 400; A++) {
      const S = A * s;
      if (S < x || S > y) continue;
      const T = h - (S - c) * a, E = (A % o + o) % o === 0;
      v.hline(f, f + u * (E ? 8 : 4), T, E ? l.secondary : l.disabled), E && v.text(m(S), f + u * 12, T, fe, l.secondary, d ? "right" : "left", "middle");
    }
    if (i.bug !== void 0 && Number.isFinite(i.bug)) {
      const A = F(h - (i.bug - c) * a, t.y + 5, V(t) - 5);
      v.rect({ x: d ? f - 2 : f, y: A - 5, width: 3, height: 10 }, { fill: l.max });
    }
  });
  const M = { x: (d ? t.x : t.x + 7) + 0.5, y: h - 10, width: Math.max(0, t.width - 8), height: 20 };
  e.roundRect(M, 3, { fill: l.off }), e.roundRect(M, 3, { stroke: l.max, width: 1 });
  const g = d ? C(M) : M.x;
  e.polygon([{ x: g, y: h - 4 }, { x: g - u * 5, y: h }, { x: g, y: h + 4 }], { fill: l.max });
  const p = m(c), b = e.measure(p, w.numeral) <= M.width - 6 ? w.numeral : fe;
  e.text(p, K(M), h, b, l.max, "center", "middle");
}
function sa(e, t, n, i, s = {}) {
  const o = dt(s.step, 10), r = dt(s.pxPerDeg, t.height / 50), a = F(L(n), -90, 90), c = K(t), h = W(t), d = -L(i) * Math.PI / 180, f = Math.cos(d), u = Math.sin(d), m = (x, y) => ({ x: c + x * f - y * u, y: h + x * u + y * f });
  e.scoped((x) => {
    x.clipRect(t);
    const y = Math.hypot(t.width, t.height) / 2 / r, M = Math.ceil((a - y) / o), g = Math.floor((a + y) / o);
    for (let p = M; p <= g && p - M < 200; p++) {
      const b = p * o;
      if (Math.abs(b) > 90) continue;
      const v = (a - b) * r;
      if (b === 0) {
        const A = m(-t.width, v), S = m(t.width, v);
        x.line(A.x, A.y, S.x, S.y, { stroke: l.max, width: 1.5, cap: "butt" });
        continue;
      }
      const R = 16, I = 42;
      for (const A of [-1, 1]) {
        const S = m(A * R, v), T = m(A * I, v);
        x.line(S.x, S.y, T.x, T.y, { stroke: l.strong, width: 1.2, cap: "butt", dash: b < 0 ? [4, 3] : void 0 });
        const E = m(A * I, v + (b > 0 ? 5 : -5));
        x.line(T.x, T.y, E.x, E.y, { stroke: l.strong, width: 1.2, cap: "butt" });
        const G = m(A * (I + 11), v);
        x.text(String(Math.abs(b)), G.x, G.y, $t, l.secondary, "center", "middle");
      }
    }
  }), e.polyline(
    [{ x: c - 22, y: h }, { x: c - 8, y: h }, { x: c, y: h + 6 }, { x: c + 8, y: h }, { x: c + 22, y: h }],
    { stroke: l.max, width: 2, join: "miter" }
  ), e.circle(c, h, 1.4, { fill: l.max });
}
function oa(e, t, n, i = 24, s = {}) {
  const o = Math.max(2, L(i, 24) / 2), r = s.gray ?? l.max, a = s.width ?? 1.5, c = s.style ?? "cross";
  if (c === "dot") {
    e.circle(t, n, o, { stroke: l.border, width: 1 }), e.circle(t, n, 1.6, { fill: r });
    return;
  }
  const h = o * 0.6, d = c === "circle" ? h : F(s.gap ?? o * 0.35, 0, o);
  c === "circle" && e.circle(t, n, h, { stroke: r, width: a });
  for (const [f, u] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
    e.line(t + f * d, n + u * d, t + f * o, n + u * o, { stroke: r, width: a, cap: "butt" });
  e.circle(t, n, 1.2, { fill: r });
}
function aa(e, t, n = {}) {
  const i = Math.max(2, Math.min(L(n.corner, 8), t.width / 2, t.height / 2)), o = { stroke: n.gray ?? (n.locked ? l.max : l.strong), width: n.locked ? 2 : 1.2, join: "miter", cap: "butt" }, r = t.x, a = t.y, c = C(t), h = V(t);
  if (e.polyline([{ x: r, y: a + i }, { x: r, y: a }, { x: r + i, y: a }], o), e.polyline([{ x: c - i, y: a }, { x: c, y: a }, { x: c, y: a + i }], o), e.polyline([{ x: c, y: h - i }, { x: c, y: h }, { x: c - i, y: h }], o), e.polyline([{ x: r + i, y: h }, { x: r, y: h }, { x: r, y: h - i }], o), n.locked) {
    const d = K(t), f = W(t), u = Math.min(5, t.width / 4, t.height / 4);
    e.line(d, a, d, a + u, o), e.line(d, h, d, h - u, o), e.line(r, f, r + u, f, o), e.line(c, f, c - u, f, o);
  }
  if (n.label) {
    const d = a >= 16;
    e.text(n.label, r, d ? a - 4 : h + 4, w.micro, n.locked ? l.max : l.secondary, "left", d ? "bottom" : "top");
  }
  n.detail && e.text(n.detail, c, h + 4, fe, l.tertiary, "right", "top");
}
function ra(e, t, n, i = {}) {
  const s = Y(i.dots, 2, 1, 5), o = L(n), r = K(t), a = W(t), c = Math.max(0, t.width / 2 - 7);
  for (let u = 1; u <= s; u++)
    for (const m of [-1, 1]) e.circle(r + m * c * u / s, a, 2.2, { stroke: l.secondary, width: 1 });
  e.vline(r, t.y, V(t), l.secondary);
  const h = r + F(o, -1, 1) * c, d = Math.max(3, Math.min(t.height / 2, 7)), f = [{ x: h, y: a - d }, { x: h + d * 0.7, y: a }, { x: h, y: a + d }, { x: h - d * 0.7, y: a }];
  Math.abs(o) > 1 ? e.polygon(f, { fill: l.off, stroke: i.gray ?? l.max, width: 1.5 }) : e.polygon(f, { fill: i.gray ?? l.max });
}
function ca(e, t, n, i, s = {}) {
  const o = Math.max(0, L(i));
  if (!(o > 0)) return;
  const r = Y(s.rings, 3, 1, 8), a = L(s.heading);
  for (let h = 1; h <= r; h++) {
    const d = h === r;
    e.circle(t, n, o * h / r, { stroke: d ? l.border : l.hairline, width: 1, dash: d ? void 0 : [2, 3] });
  }
  for (let h = 0; h < 360; h += 30) {
    const d = yt(h - a), f = q(t, n, o - (h % 90 === 0 ? 5 : 3), d), u = q(t, n, o, d);
    e.line(f.x, f.y, u.x, u.y, { stroke: h % 90 === 0 ? l.secondary : l.border, width: 1, cap: "butt" });
  }
  const c = q(t, n, o - 12, yt(-a));
  if (e.text("N", c.x, c.y, Mn, l.secondary, "center", "middle"), s.sweep !== void 0 && Number.isFinite(s.sweep)) {
    const h = [15, 12, 10, 8, 6, 5, 4];
    for (let d = h.length - 1; d >= 0; d--) {
      const f = yt(s.sweep - a - d * 4), u = q(t, n, o * 0.1, f), m = q(t, n, o - 1, f);
      e.line(u.x, u.y, m.x, m.y, { stroke: h[d], width: d === 0 ? 1.5 : 1, cap: "butt" });
    }
  }
  for (const h of s.blips ?? []) {
    if (!Number.isFinite(h.bearing) || !Number.isFinite(h.range)) continue;
    const d = q(t, n, o * B(h.range), yt(h.bearing - a)), f = h.gray ?? l.max, u = h.kind ?? "dot";
    if (u === "square") e.rect({ x: d.x - 2.5, y: d.y - 2.5, width: 5, height: 5 }, { stroke: f, width: 1.2 });
    else if (u === "diamond")
      e.polygon([{ x: d.x, y: d.y - 4 }, { x: d.x + 3.5, y: d.y }, { x: d.x, y: d.y + 4 }, { x: d.x - 3.5, y: d.y }], { stroke: f, width: 1.2 });
    else if (u === "triangle") {
      const m = yt(L(h.course) - a), x = q(d.x, d.y, 5, m), y = q(d.x, d.y, 4, m + 2.5), M = q(d.x, d.y, 4, m - 2.5);
      e.polygon([x, y, M], { fill: f });
    } else e.circle(d.x, d.y, 2.2, { fill: f });
    if (h.label) {
      const m = d.x > t + o * 0.45;
      e.text(h.label, d.x + (m ? -7 : 7), d.y - 6, w.micro, l.tertiary, m ? "right" : "left", "middle");
    }
  }
  e.polygon([{ x: t, y: n - 5 }, { x: t - 4, y: n + 4 }, { x: t + 4, y: n + 4 }], { fill: l.off, stroke: l.max, width: 1.2 }), s.rangeLabel && e.text(s.rangeLabel, t, n + o + 9, w.micro, l.tertiary, "center", "middle");
}
function ha(e, t, n, i, s, o = {}) {
  const r = Math.max(0, L(i));
  if (!(r > 0)) return;
  const a = s instanceof Date ? { hours: s.getHours(), minutes: s.getMinutes(), seconds: s.getSeconds() + s.getMilliseconds() / 1e3 } : s, c = L(a.hours) % 12, h = L(a.minutes), d = a.seconds === void 0 ? void 0 : L(a.seconds);
  e.circle(t, n, r, { stroke: l.border, width: 1 });
  const f = o.numerals === !0 && r >= 28;
  for (let m = 0; m < 12; m++) {
    const x = m % 3 === 0, y = yt(m * 30);
    if (x && f) {
      const p = q(t, n, r - 9, y);
      e.text(String(m === 0 ? 12 : m), p.x, p.y, $t, l.secondary, "center", "middle");
      continue;
    }
    const M = q(t, n, r - (x ? 6 : 3), y), g = q(t, n, r - 1.5, y);
    e.line(M.x, M.y, g.x, g.y, { stroke: x ? l.secondary : l.disabled, width: x ? 1.5 : 1, cap: "butt" });
  }
  const u = (m, x, y, M, g = 0) => {
    const p = yt(m), b = q(t, n, -r * g, p), v = q(t, n, r * x, p);
    e.line(b.x, b.y, v.x, v.y, { stroke: M, width: y });
  };
  u((c + h / 60) * 30, 0.5, 3, l.strong), u((h + (d ?? 0) / 60) * 6, 0.78, 2, l.max), d !== void 0 && o.seconds !== !1 && u(d * 6, 0.86, 1, l.secondary, 0.16), e.circle(t, n, 2.5, { fill: l.max }), e.circle(t, n, 1, { fill: l.off });
}
function la(e, t, n, i = {}) {
  const s = Y(i.segments, 12, 1, 64), o = B(n), r = B(i.hot ?? 0.8), a = i.vertical ?? t.height > t.width, c = Math.max(0, L(i.gap, 2)), d = ((a ? t.height : t.width) - c * (s - 1)) / s;
  if (!(d > 0)) return;
  const f = Math.round(o * s), u = i.peak === void 0 ? -1 : Math.ceil(B(i.peak) * s) - 1, m = Math.min(1.5, d / 2);
  for (let x = 0; x < s; x++) {
    const y = a ? { x: t.x, y: V(t) - (x + 1) * d - x * c, width: t.width, height: d } : { x: t.x + x * (d + c), y: t.y, width: d, height: t.height };
    x < f ? e.roundRect(y, m, { fill: (x + 1) / s > r ? l.max : l.primary }) : x === u ? e.roundRect(y, m, { fill: l.strong }) : $(e) ? e.roundRect(y, m, { stroke: l.hairline, width: 1 }) : e.roundRect(y, m, { fill: l.sunken });
  }
}
function da(e, t, n, i = {}) {
  const s = L(i.min, 0), o = L(i.max, 100), r = o - s > 0 ? o - s : 1, a = t.x + 5, c = C(t) - 5, h = Math.round(t.y + 10), d = (x) => a + (F(L(x, s), s, s + r) - s) / r * (c - a);
  for (const x of i.zones ?? []) {
    const y = d(x.from), M = d(x.to);
    e.rect({ x: Math.min(y, M), y: h - 1, width: Math.abs(M - y), height: 3 }, { fill: x.gray });
  }
  e.hline(a, c, h, l.border);
  const f = Y(i.ticks, 5, 2, 50), u = Y(i.minor, 4, 0, 20);
  for (let x = 0; x < f; x++) {
    const y = a + x / (f - 1) * (c - a);
    if (e.vline(y, h, h + 6, l.secondary), x < f - 1) {
      const M = a + (x + 1) / (f - 1) * (c - a);
      for (let g = 1; g < u; g++) e.vline(y + (M - y) * g / u, h, h + 3, l.disabled);
    }
    if (i.format) {
      const M = x === 0, g = x === f - 1;
      e.text(
        i.format(s + r * x / (f - 1)),
        M ? t.x : g ? C(t) : y,
        h + 9,
        $t,
        l.tertiary,
        M ? "left" : g ? "right" : "center",
        "top"
      );
    }
  }
  i.target !== void 0 && Number.isFinite(i.target) && e.rect({ x: d(i.target) - 1, y: h - 6, width: 2, height: 6 }, { fill: l.strong });
  const m = d(n);
  e.polygon([{ x: m, y: h - 1 }, { x: m - 4.5, y: h - 9 }, { x: m + 4.5, y: h - 9 }], { fill: l.max });
}
function fa(e, t, n, i = {}) {
  const s = L(i.min, 0), o = L(i.max, 100), r = o - s > 0 ? o - s : 1, a = Math.max(4, Math.min(12, t.width * 0.4)), c = { x: t.x, y: t.y, width: a, height: t.height }, h = { x: c.x + 2.5, y: c.y + 2.5, width: a - 5, height: Math.max(0, c.height - 5) }, d = (x) => V(h) - (F(L(x, s), s, s + r) - s) / r * h.height;
  $(e) ? e.roundRect(c, a / 2, { stroke: l.border, width: 1 }) : e.roundRect(c, a / 2, { fill: l.sunken });
  const f = d(n), u = V(h) - f;
  u > 0.5 && e.roundRect({ x: h.x, y: f, width: h.width, height: u }, h.width / 2, { fill: l.max });
  const m = Y(i.ticks, 5, 0, 30);
  for (let x = 0; x < m; x++) {
    const y = m === 1 ? 0.5 : x / (m - 1), M = V(h) - y * h.height;
    e.hline(C(c) + 3, C(c) + 7, M, l.disabled), i.format && e.text(i.format(s + r * y), C(c) + 10, M, $t, l.tertiary, "left", "middle");
  }
  if (i.target !== void 0 && Number.isFinite(i.target)) {
    const x = d(i.target);
    e.polygon([{ x: C(c) + 1, y: x }, { x: C(c) + 7, y: x - 4 }, { x: C(c) + 7, y: x + 4 }], { fill: l.strong });
  }
}
function ua(e, t, n, i, s, o = l.secondary) {
  const r = Math.max(0, L(i));
  e.hline(t, t + r, n, o), e.vline(t, n - 4, n + 1, o), e.vline(t + r - 1, n - 4, n + 1, o), e.text(s, t + r / 2, n - 5, $t, l.tertiary, "center", "bottom");
}
const Bi = {
  0: [14, 17, 17, 17, 17, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 30, 1, 1, 17, 14],
  6: [6, 8, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12],
  "-": [0, 0, 0, 31, 0, 0, 0],
  "+": [0, 4, 4, 31, 4, 4, 0],
  "/": [1, 1, 2, 4, 8, 16, 16],
  "%": [25, 25, 2, 4, 8, 19, 19]
}, Be = {
  ":": [1, [0, 0, 1, 0, 1, 0, 0]],
  ".": [1, [0, 0, 0, 0, 0, 0, 1]],
  "°": [3, [7, 5, 7, 0, 0, 0, 0]],
  " ": [2, [0, 0, 0, 0, 0, 0, 0]]
};
function yn(e) {
  const t = Be[e];
  return t ? { columns: t[0], rows: t[1] } : { columns: 5, rows: Bi[e] ?? Be[" "][1] };
}
function Gi(e, t = 6) {
  let n = 0;
  for (const i of e) n += yn(i).columns + 1;
  return Math.max(0, n - 1) * t;
}
function ma(e, t, n, i, s = {}) {
  const o = Math.max(1, Math.round(L(s.cell ?? 6, 6))), r = Math.max(1, Math.min(o, Math.round(L(s.dot ?? o, o)))), a = s.gray ?? l.max, c = Gi(t, o);
  let h = Math.round(s.align === "center" ? n - c / 2 : s.align === "right" ? n - c : n);
  const d = Math.round(i);
  for (const f of t) {
    const { columns: u, rows: m } = yn(f);
    for (let x = 0; x < m.length; x++) {
      let y = -1;
      for (let M = 0; M <= u; M++) {
        const g = M < u && (m[x] >> u - 1 - M & 1) === 1;
        g && r < o ? e.rect({ x: h + M * o, y: d + x * o, width: r, height: r }, { fill: a }) : g && y < 0 ? y = M : !g && y >= 0 && (e.rect({ x: h + y * o, y: d + x * o, width: (M - y) * o, height: o }, { fill: a }), y = -1);
      }
    }
    h += (u + 1) * o;
  }
}
function gn(e, t, n, i, s = 1) {
  e.roundRect(t, n, { fill: $(e) ? l.off : l.surface }), e.roundRect(t, n, { stroke: i, width: s });
}
function ji(e, t) {
  $(e) ? (e.roundRect({ x: t.x, y: t.y + 2, width: 2.5, height: Math.max(0, t.height - 4) }, 1.5, { fill: l.max }), e.roundRect(t, j.md, { stroke: l.hairline, width: 1 })) : e.roundRect(t, j.md, { fill: l.raised });
}
function Yi(e, t, n, i = {}) {
  if (n.length === 0) return;
  const s = Math.max(0, L(i.gap, 8)), o = (t.width - s * (n.length - 1)) / n.length, r = i.primary ?? n.length - 1;
  n.forEach((a, c) => {
    li(e, { x: t.x + c * (o + s), y: t.y, width: o, height: t.height }, a, {
      primary: c === r,
      focused: c === i.focused
    });
  });
}
function xa(e, t, n) {
  gn(e, t, j.lg, l.secondary, 1.5);
  const i = 14, s = n.actions?.length ? 26 : 0;
  let o = t.x + i, r = t.y + i;
  if (n.icon && (N(e, n.icon, o + 9, r + 9, 18, l.max), o += 26), e.text(X(e.measure, n.title, w.title, C(t) - i - o), o, r + 9, w.title, l.max, "left", "middle"), r += 24, n.message) {
    const a = V(t) - i - (s ? s + 8 : 0) - r;
    a >= Ot(w.body) && e.textBox(n.message, { x: t.x + i, y: r, width: t.width - i * 2, height: a }, w.body, l.secondary);
  }
  n.actions?.length && Yi(
    e,
    { x: t.x + i, y: V(t) - i - s, width: t.width - i * 2, height: s },
    n.actions,
    { focused: n.focused, primary: n.primary }
  );
}
function Ma(e, t, n = {}) {
  const i = F(L(n.height, t.height / 2), 24, t.height), s = { x: t.x + 0.5, y: V(t) - i, width: Math.max(0, t.width - 1), height: i + j.lg + 2 };
  e.scoped((r) => {
    r.clipRect(t), r.roundRect(s, j.lg, { fill: $(e) ? l.off : l.surface }), r.roundRect(s, j.lg, { stroke: l.secondary, width: 1 });
  });
  let o = s.y + 6;
  return n.handle !== !1 && (e.roundRect({ x: K(t) - 14, y: o, width: 28, height: 3 }, 1.5, { fill: l.disabled }), o += 9), n.title && (e.text(n.title, t.x + 14, o + 7, w.label, l.secondary, "left", "middle"), e.hline(t.x + 14, C(t) - 14, o + 17, l.hairline), o += 22), { x: t.x + 14, y: o, width: Math.max(0, t.width - 28), height: Math.max(0, V(t) - 8 - o) };
}
function ya(e, t, n, i = {}) {
  const s = Math.max(14, L(i.rowHeight, 26)), o = Math.max(1, Math.floor(t.height / s)), r = i.cursor ? i.cursor.index : i.selected ?? -1, a = Math.max(0, n.length - o), c = F(
    Math.round(L(i.cursor ? i.cursor.offset : i.offset, r - Math.floor(o / 2))),
    0,
    a
  ), h = n.length > o, d = t.width - (h ? 8 : 0), f = L(r, -1) - c;
  f > -0.5 && f < Math.min(o, n.length - c) - 0.5 && ji(e, { x: t.x, y: t.y + f * s, width: d, height: s - 2 });
  const u = Math.round(L(r, -1));
  for (let m = 0; m < o; m++) {
    const x = n[c + m];
    if (!x) break;
    const y = { x: t.x, y: t.y + m * s, width: d, height: s - 2 }, M = c + m === u, g = W(y), p = x.disabled ? l.disabled : M ? l.max : l.primary;
    let b = y.x + 10;
    x.icon && (N(e, x.icon, b + 7, g, 14, x.disabled ? l.disabled : M ? l.max : l.strong), b += 22);
    let v = C(y) - 10;
    x.chevron && (N(e, "chevron-right", v - 4, g, 11, l.disabled), v -= 14), x.checked && (N(e, "check", v - 6, g, 13, l.max), v -= 18), x.value && (e.text(x.value, v, g, w.caption, M ? l.primary : l.tertiary, "right", "middle"), v -= e.measure(x.value, w.caption) + 8), e.text(X(e.measure, x.label, w.body, v - b), b, g, w.body, p, "left", "middle");
  }
  return h && hi(e, { x: C(t) - 3, y: t.y, width: 3, height: o * s - 2 }, c, o, n.length), o;
}
function ga(e, t, n, i = {}) {
  const s = i.pointer ?? "bottom", o = B(i.at ?? 0.5), r = 6, a = Math.min(j.md, t.width / 2, t.height / 2), c = i.gray ?? l.secondary, h = $(e) ? l.off : l.surface;
  if (e.roundRect(t, a, { fill: h }), e.roundRect(t, a, { stroke: c, width: 1 }), s !== "none") {
    const f = (g, p) => p + F(g * o, a + r, Math.max(a + r, g - a - r));
    let u, m, x, y, M;
    if (s === "top" || s === "bottom") {
      const g = f(t.width, t.x), p = s === "top" ? t.y : V(t), b = s === "top" ? -1 : 1;
      u = { x: g - r, y: p }, m = { x: g + r, y: p }, x = { x: g, y: p + b * r }, y = { x: u.x, y: p - b * 1.5 }, M = { x: m.x, y: p - b * 1.5 };
    } else {
      const g = f(t.height, t.y), p = s === "left" ? t.x : C(t), b = s === "left" ? -1 : 1;
      u = { x: p, y: g - r }, m = { x: p, y: g + r }, x = { x: p + b * r, y: g }, y = { x: p - b * 1.5, y: u.y }, M = { x: p - b * 1.5, y: m.y };
    }
    e.polygon([y, u, x, m, M], { fill: h }), e.polyline([u, x, m], { stroke: c, width: 1, join: "miter" });
  }
  const d = { x: t.x + 9, y: t.y + 4, width: Math.max(0, t.width - 18), height: Math.max(0, t.height - 8) };
  i.title ? (e.text(X(e.measure, i.title, w.bodyStrong, d.width), d.x, d.y + 9, w.bodyStrong, l.max, "left", "middle"), e.textBox(n, { ...d, y: d.y + 19, height: Math.max(0, d.height - 19) }, w.caption, l.secondary)) : e.textBox(n, d, w.caption, l.primary, { vAlign: "middle" });
}
const qi = {
  info: { icon: "info", stroke: l.border, accent: l.secondary, width: 1 },
  success: { icon: "check-circle", stroke: l.border, accent: l.strong, width: 1 },
  warning: { icon: "alert-triangle", stroke: l.secondary, accent: l.max, width: 1 },
  error: { icon: "x-circle", stroke: l.max, accent: l.max, width: 1.5 }
};
function wa(e, t, n, i = {}) {
  const s = qi[i.kind ?? "info"];
  $(e) || e.roundRect(t, j.sm, { fill: l.surface }), e.roundRect(t, j.sm, { stroke: s.stroke, width: s.width }), e.roundRect({ x: t.x + 3, y: t.y + 3, width: 2.5, height: Math.max(0, t.height - 6) }, 1.2, { fill: s.accent });
  const o = W(t);
  N(e, i.icon ?? s.icon, t.x + 19, o, 15, s.accent);
  const r = t.x + 33, a = C(t) - 10 - r;
  if (i.detail && t.height >= 34) {
    e.text(X(e.measure, n, w.bodyStrong, a), r, o - 8, w.bodyStrong, l.max, "left", "middle"), e.text(X(e.measure, i.detail, w.caption, a), r, o + 8, w.caption, l.secondary, "left", "middle");
    return;
  }
  const c = i.detail ? e.measure(i.detail, w.caption) + 10 : 0, h = !!i.detail && c < a * 0.5;
  e.text(X(e.measure, n, w.bodyStrong, a - (h ? c : 0)), r, o, w.bodyStrong, l.max, "left", "middle"), h && e.text(i.detail, C(t) - 10, o, w.caption, l.tertiary, "right", "middle");
}
function pa(e, t, n) {
  gn(e, t, j.lg, l.secondary);
  const i = 12, s = t.x + i, o = Math.max(0, t.width - i * 2);
  let r = t.y + 9;
  if (n.app || n.icon || n.time) {
    let c = s;
    n.icon && (N(e, n.icon, c + 6, r + 6, 13, l.secondary), c += 18), n.app && e.text(n.app, c, r + 6, w.label, l.secondary, "left", "middle"), n.time && e.text(n.time, C(t) - i, r + 6, w.micro, l.tertiary, "right", "middle"), r += 17;
  }
  e.text(X(e.measure, n.title, w.bodyStrong, o), s, r + 9, w.bodyStrong, l.max, "left", "middle"), r += 20;
  const a = V(t) - 8 - r;
  n.body && a >= Ot(w.caption) && e.textBox(n.body, { x: s, y: r, width: o, height: a }, w.caption, l.secondary);
}
function Di(e, t, n, i, s = l.secondary, o = 12) {
  const r = o / 2;
  if (i === "tap" || i === "double-tap") {
    e.circle(t, n, r - 1, { stroke: s, width: 1 }), i === "tap" ? e.circle(t, n, 1.6, { fill: s }) : (e.circle(t - 2.2, n, 1.3, { fill: s }), e.circle(t + 2.2, n, 1.3, { fill: s }));
    return;
  }
  const a = i === "scroll-up" ? -1 : 1, c = n + a * (r - 1);
  e.line(t, n - a * (r - 1), t, c, { stroke: s, width: 1.4 }), e.polyline(
    [{ x: t - 3.5, y: c - a * 3.5 }, { x: t, y: c }, { x: t + 3.5, y: c - a * 3.5 }],
    { stroke: s, width: 1.4 }
  );
}
function ba(e, t, n, i = {}) {
  if (n.length === 0) return;
  const s = Math.max(0, L(i.gap, 14)), o = n.map((d) => 17 + e.measure(d.label, w.micro)), r = o.reduce((d, f) => d + f, 0) + s * (n.length - 1), a = i.align ?? "left";
  let c = a === "left" ? t.x : a === "right" ? C(t) - r : K(t) - r / 2;
  const h = W(t);
  n.forEach((d, f) => {
    Di(e, c + 6, h, d.gesture, l.secondary), e.text(d.label, c + 17, h, w.micro, i.gray ?? l.tertiary, "left", "middle"), c += o[f] + s;
  });
}
const ce = (e) => e.replace(/\s+/g, "").length;
function Ki(e, t) {
  if (t <= 0) return 0;
  let n = 0;
  for (let i = 0; i < e.length; i++)
    if (/\s/.test(e[i]) || n++, n >= t) return i + 1;
  return e.length;
}
function La(e, t, n, i = {}) {
  const s = i.style ?? w.title, o = Ot(s), r = i.speaker ? 15 : 0, a = Math.max(1, Math.min(Y(i.maxLines, 99, 1, 99), Math.floor((t.height - r) / o))), c = i.align ?? "left", h = n.trim(), d = i.interim ? `${h} ${i.interim}`.trim() : h;
  if (d === "") return;
  const f = Dt(e.measure, d, s, t.width), u = f.slice(-a), m = ce(h);
  let x = ce(f.slice(0, f.length - u.length).join(""));
  const y = V(t) - u.length * o;
  i.speaker && e.text(i.speaker, c === "center" ? K(t) : t.x, y - 4, w.label, l.secondary, c, "bottom"), u.forEach((M, g) => {
    const p = u.length - 1 - g, b = p === 0 ? l.max : p === 1 ? l.primary : l.secondary, v = ce(M), R = F(m - x, 0, v);
    x += v;
    const I = c === "center" ? K(t) - e.measure(M, s) / 2 : t.x, A = y + g * o + o / 2;
    if (R >= v) {
      e.text(M, I, A, s, b, "left", "middle");
      return;
    }
    const S = Ki(M, R), T = M.slice(0, S);
    T && e.text(T, I, A, s, b, "left", "middle"), e.text(M.slice(S), I + e.measure(T, s), A, s, l.tertiary, "left", "middle");
  });
}
function ka(e, t, n, i, s = {}) {
  const o = s.style ?? w.title, r = Ot(o), a = Dt(e.measure, n, o, t.width), c = F(L(i), 0, Math.max(0, a.length - 1)), h = Math.round(c), d = t.y + t.height * B(s.anchor ?? 0.4), f = s.align ?? "left";
  return e.scoped((u) => {
    u.clipRect(t), a.forEach((m, x) => {
      const y = d + (x - c) * r;
      if (y < t.y - r || y > V(t) + r) return;
      const M = x === h ? l.max : x < h ? l.disabled : x - h === 1 ? l.primary : l.secondary;
      u.text(m, f === "center" ? K(t) : t.x, y, o, M, f, "middle");
    });
  }), a.length;
}
function Ca(e, t, n, i, s = {}) {
  const o = K(t), r = W(t) - (s.detail ? 16 : 9), a = (L(i) / 900 % 1 + 1) % 1;
  Wi(e, { x: o - 13, y: r - 13, width: 26, height: 26 }, a), e.text(X(e.measure, n, w.bodyStrong, t.width), o, r + 27, w.bodyStrong, l.primary, "center", "middle"), s.detail && e.text(X(e.measure, s.detail, w.caption, t.width), o, r + 44, w.caption, l.tertiary, "center", "middle");
}
function Ha(e, t, n, i = {}) {
  const s = t.height / 2;
  $(e) ? e.roundRect(t, s, { stroke: l.hairline, width: 1 }) : e.roundRect(t, s, { fill: l.sunken });
  const o = dt(i.period, 1400), r = (L(n) % o + o) % o / o, a = t.width * 0.3;
  e.scoped((c) => {
    c.clipRound(t, s), c.roundRect({ x: t.x - a + (t.width + a) * r, y: t.y, width: a, height: t.height }, s, { fill: i.gray ?? l.max });
  });
}
function va(e, t, n, i, s, o, r = {}) {
  const a = Math.max(8, L(i, 20)), c = r.state ?? "listening", h = a * 0.5, d = L(o);
  if (c === "listening") {
    const f = B(s);
    for (let u = 0; u < 3; u++) {
      const m = ((d / 1300 + u / 3) % 1 + 1) % 1, x = Math.round((10 - 7 * m) * (0.45 + 0.55 * f));
      x >= 3 && e.circle(t, n, h + (a - h) * m, { stroke: x, width: 1 });
    }
  } else if (c === "processing") {
    const f = d / 500 % (Math.PI * 2);
    e.arc(t, n, a * 0.78, f, f + 1.7, { stroke: l.strong, width: 1.5 });
  }
  e.circle(t, n, h, { fill: l.off }), e.circle(t, n, h, { stroke: c === "idle" ? l.border : l.max, width: 1.5 }), N(e, "mic", t, n, h * 1.25, c === "idle" ? l.disabled : l.max);
}
const ft = { ...w.numeral, size: 12, leading: 14 }, jt = { ...w.micro, size: 8 }, ue = { ...w.micro, tracking: 0 };
function Va(e, t, n, i = {}) {
  const s = t.y + Math.min(t.height, 22) / 2;
  let o = t.x;
  i.back && (N(e, "chevron-left", o + 5, s, 13, l.secondary), o += 16), i.icon && (N(e, i.icon, o + 8, s, 15, l.strong), o += 22);
  const r = i.accessory ? e.measure(i.accessory, w.micro) + 10 : 0, a = C(t) - r - o, c = X(e.measure, n, w.title, a);
  if (e.text(c, o, s, w.title, l.max, "left", "middle"), i.subtitle) {
    const h = o + e.measure(c, w.title) + 9;
    C(t) - r - h > 24 && e.text(X(e.measure, i.subtitle, w.caption, C(t) - r - h), h, s + 2, w.caption, l.tertiary, "left", "middle");
  }
  i.accessory && e.text(i.accessory, C(t), s, w.micro, l.secondary, "right", "middle"), e.hline(t.x, C(t), V(t) - 1, l.hairline);
}
function Ta(e, t, n = {}) {
  ye(e, t, n.selected ? { stroke: l.max, strokeWidth: 1.5 } : {});
  let i = t.y + tt.md;
  if (n.title || n.icon || n.accessory) {
    let s = t.x + tt.md;
    const o = i + 8;
    n.icon && (N(e, n.icon, s + 8, o + (n.subtitle ? 7 : 0), 16, n.selected ? l.max : l.strong), s += 24);
    const r = n.accessory ? e.measure(n.accessory, w.micro) + 8 : 0;
    n.title && e.text(X(e.measure, n.title, w.bodyStrong, C(t) - tt.md - r - s), s, o, w.bodyStrong, l.max, "left", "middle"), n.accessory && e.text(n.accessory, C(t) - tt.md, o, w.micro, l.tertiary, "right", "middle"), n.subtitle && (e.text(X(e.measure, n.subtitle, w.caption, C(t) - tt.md - s), s, o + 15, w.caption, l.tertiary, "left", "middle"), i += 15), i += 22;
  }
  return { x: t.x + tt.md, y: i, width: Math.max(0, t.width - tt.md * 2), height: Math.max(0, V(t) - tt.md - i) };
}
function Aa(e, t, n, i = {}) {
  if (n.length === 0) return;
  const s = Y(i.columns, 2, 1, 6), o = Math.ceil(n.length / s), r = t.width / s, a = t.height / o;
  n.forEach((c, h) => {
    const d = h % s, f = Math.floor(h / s), u = t.x + d * r, m = t.y + f * a;
    d > 0 && e.vline(u, m + 3, m + a - 3, l.hairline), f > 0 && d === 0 && e.hline(t.x, C(t), m, l.hairline);
    const x = d > 0 ? 10 : 0;
    oi(e, { x: u + x, y: m + Math.max(3, (a - 28) / 2), width: r - x - 4 }, c.label, c.value);
  });
}
function Ji(e, t, n, i, s = 3.5) {
  const o = Math.max(1.5, L(s, 3.5));
  i === "online" ? e.circle(t, n, o, { fill: l.max }) : i === "busy" ? (e.circle(t, n, o, { fill: l.max }), e.rect({ x: t - o + 1.3, y: n - 0.75, width: Math.max(0, o * 2 - 2.6), height: 1.5 }, { fill: l.off })) : e.circle(t, n, o - 0.6, { stroke: i === "away" ? l.strong : l.disabled, width: 1.3 });
}
function Ui(e, t, n, i, s = {}) {
  const o = Math.max(4, L(i, 12));
  if ($(e) || e.circle(t, n, o, { fill: l.raised }), e.circle(t, n, o, { stroke: s.selected ? l.max : l.border, width: s.selected ? 1.5 : 1 }), s.icon) N(e, s.icon, t, n, o * 1.1, l.strong);
  else {
    const r = (s.initials ?? "?").trim().slice(0, 2).toUpperCase(), a = o >= 13 ? w.bodyStrong : o >= 9 ? { ...w.label, tracking: 0 } : { ...jt, tracking: 0 };
    e.text(r, t, n + 0.5, a, s.selected ? l.max : l.primary, "center", "middle");
  }
  if (s.presence) {
    const r = t + o * 0.71, a = n + o * 0.71;
    e.circle(r, a, 5, { fill: l.off }), Ji(e, r, a, s.presence, 3.2);
  }
}
function Sa(e, t, n, i, s, o = {}) {
  const r = Y(o.max, 3, 1, 12), a = Math.max(4, L(i, 10)), c = s.slice(0, r), h = s.length - c.length, d = h > 0 ? [...c, `+${h}`] : c, f = a * 1.7 + 1;
  return d.forEach((u, m) => {
    const x = t + a + m * f;
    e.circle(x, n, a + 1.5, { fill: l.off }), Ui(e, x, n, a, { initials: u });
  }), d.length ? (d.length - 1) * f + a * 2 : 0;
}
function Ia(e, t, n, i = {}) {
  const s = i.from === "me", o = i.style ?? w.caption, r = Ot(o), a = 9, c = 5, h = Math.max(40, t.width * 0.84), d = Dt(e.measure, n, o, h - a * 2), f = d.reduce((p, b) => Math.max(p, e.measure(b, o)), 0), u = Math.min(h, Math.max(28, f + a * 2)), m = d.length * r + c * 2;
  let x = t.y;
  i.name && (e.text(i.name, s ? C(t) : t.x, x + 5, w.micro, l.tertiary, s ? "right" : "left", "middle"), x += 12);
  const y = s ? C(t) - u : t.x, M = s ? [9, 9, 2, 9] : [9, 9, 9, 2], g = { x: y, y: x, width: u, height: m };
  return $(e) ? e.roundRect(g, M, { stroke: s ? l.strong : l.border, width: 1 }) : e.roundRect(g, M, { fill: s ? l.raised : l.surface }), d.forEach((p, b) => {
    e.text(p, y + a, x + c + b * r + r / 2, o, s ? l.max : l.primary, "left", "middle");
  }), i.time && e.text(i.time, s ? y - 6 : y + u + 6, x + m - 7, jt, l.tertiary, s ? "right" : "left", "middle"), x + m - t.y;
}
function Za(e, t, n, i, s = {}) {
  if (n.length === 0) return 0;
  const o = Math.max(12, L(s.rowHeight, 20)), r = s.header === !1 ? 0 : 18, a = 6, c = n.reduce((M, g) => M + (g.width !== void 0 ? Math.max(0, L(g.width)) : 0), 0), h = n.reduce((M, g) => M + (g.width === void 0 ? dt(g.weight, 1) : 0), 0), d = Math.max(0, t.width - c), f = n.map((M) => M.width !== void 0 ? Math.max(0, L(M.width)) : d * dt(M.weight, 1) / (h || 1)), u = [];
  f.reduce((M, g) => (u.push(M), M + g), t.x);
  const m = (M) => {
    const g = n[M].align ?? (n[M].numeric ? "right" : "left");
    return { x: g === "left" ? u[M] + a : g === "right" ? u[M] + f[M] - a : u[M] + f[M] / 2, align: g };
  };
  r && (n.forEach((M, g) => {
    const { x: p, align: b } = m(g);
    e.text(X(e.measure, M.label, w.micro, f[g] - a * 2), p, t.y + 7, w.micro, l.tertiary, b, "middle");
  }), e.hline(t.x, C(t), t.y + r - 3, l.hairline));
  const x = Math.max(0, Math.floor((t.height - r) / o)), y = Y(s.offset, 0, 0, Math.max(0, i.length - x));
  for (let M = 0; M < x; M++) {
    const g = i[y + M];
    if (!g) break;
    const p = t.y + r + M * o, b = y + M === s.selected;
    b ? $(e) ? e.roundRect({ x: t.x, y: p + 3, width: 2.5, height: Math.max(0, o - 6) }, 1.2, { fill: l.max }) : e.roundRect({ x: t.x, y: p, width: t.width, height: o }, j.xs, { fill: l.raised }) : s.dividers && M > 0 && e.hline(t.x, C(t), p, l.hairline), n.forEach((v, R) => {
      const { x: I, align: A } = m(R), S = v.numeric ? ft : w.caption, T = b ? l.max : R === 0 ? l.primary : l.secondary;
      e.text(X(e.measure, g[R] ?? "", S, f[R] - a * 2), I, p + o / 2, S, T, A, "middle");
    });
  }
  return x;
}
function Ra(e, t, n, i = {}) {
  if (n.length === 0) return 0;
  const s = n.some((d) => d.detail), o = Math.max(16, L(i.rowHeight, s ? 32 : 22)), r = n.reduce((d, f) => Math.max(d, f.time ? e.measure(f.time, ft) : 0), 0), a = Math.round(t.x + (r ? r + 10 : 5)) + 0.5, c = a + 12, h = Math.min(n.length, Math.max(1, Math.floor(t.height / o)));
  for (let d = 0; d < h; d++) {
    const f = n[d], u = f.state ?? "upcoming", m = t.y + d * o + 9;
    if (d < h - 1) {
      const M = u === "done";
      e.line(a, m + 6, a, m + o - 6, {
        stroke: M ? l.secondary : l.border,
        width: 1,
        cap: "butt",
        dash: M ? void 0 : [2, 3]
      });
    }
    u === "done" ? e.circle(a, m, 3, { fill: l.strong }) : u === "current" ? (e.circle(a, m, 5, { stroke: l.max, width: 1.5 }), e.circle(a, m, 2, { fill: l.max })) : e.circle(a, m, 3, { stroke: l.tertiary, width: 1 }), f.time && e.text(f.time, a - 9, m, ft, u === "current" ? l.max : l.tertiary, "right", "middle");
    const x = u === "current" ? w.bodyStrong : w.body, y = u === "current" ? l.max : u === "done" ? l.tertiary : l.primary;
    e.text(X(e.measure, f.title, x, C(t) - c), c, m, x, y, "left", "middle"), f.detail && o >= 28 && e.text(X(e.measure, f.detail, w.caption, C(t) - c), c, m + 14, w.caption, l.tertiary, "left", "middle");
  }
  return h;
}
function Oa(e, t, n, i, s = {}) {
  const o = Math.round(L(n, 2e3)), r = Y(i, 1, 1, 12), a = s.weekStart ?? 1, c = s.weekdays ?? (a === 1 ? ["M", "T", "W", "T", "F", "S", "S"] : ["S", "M", "T", "W", "T", "F", "S"]), h = (new Date(o, r - 1, 1).getDay() - a + 7) % 7, d = new Date(o, r, 0).getDate(), f = Math.ceil((h + d) / 7);
  let u = t.y;
  s.title && (e.text(s.title, t.x, u + 6, w.label, l.secondary, "left", "middle"), u += 17);
  const m = 12, x = t.width / 7, y = (V(t) - u - m) / f;
  if (!(y > 0)) return;
  c.slice(0, 7).forEach((b, v) => {
    e.text(b, t.x + (v + 0.5) * x, u + 5, ue, l.tertiary, "center", "middle");
  });
  const M = new Set(s.marked ?? []), g = Math.min(x - 2, 20), p = Math.min(y - 1, 15);
  for (let b = 1; b <= d; b++) {
    const v = h + b - 1, R = v % 7, I = t.x + (R + 0.5) * x, A = u + m + (Math.floor(v / 7) + 0.5) * y, S = (R + a) % 7, T = S === 0 || S === 6, E = { x: I - g / 2, y: A - p / 2, width: g, height: p };
    if (b === s.today) {
      e.roundRect(E, 4, { fill: l.max }), e.text(String(b), I, A, ft, l.off, "center", "middle");
      continue;
    }
    b === s.selected && e.roundRect(E, 4, { stroke: l.max, width: 1 }), e.text(String(b), I, A, ft, b === s.selected ? l.max : T ? l.tertiary : l.primary, "center", "middle"), M.has(b) && e.circle(I, A + p / 2 - 0.5, 1.1, { fill: l.strong });
  }
}
function $a(e, t, n, i = {}) {
  const s = n.length;
  if (s === 0) return;
  const o = t.x + 6, r = C(t) - 6, a = Math.round(t.y + 11) + 0.5, c = F(L(i.current), 0, s - 1), h = (M) => s === 1 ? (o + r) / 2 : o + M / (s - 1) * (r - o), d = Math.abs(c - Math.round(c)) < 1e-3;
  if (e.line(o, a, r, a, { stroke: l.border, width: 1, dash: [2, 3], cap: "butt" }), c > 0 && e.line(o, a, h(c), a, { stroke: l.strong, width: 2, cap: "butt" }), n.forEach((M, g) => {
    const p = h(g);
    d && g === Math.round(c) ? (e.circle(p, a, 5.5, { fill: l.off }), e.circle(p, a, 5, { stroke: l.max, width: 1.5 }), e.circle(p, a, 2, { fill: l.max })) : g < c ? e.circle(p, a, 3, { fill: l.strong }) : (e.circle(p, a, 3, { fill: l.off }), e.circle(p, a, 3, { stroke: l.secondary, width: 1 }));
  }), !d) {
    const M = h(c);
    e.polygon([{ x: M, y: a - 3 }, { x: M - 4.5, y: a - 10 }, { x: M + 4.5, y: a - 10 }], { fill: l.max });
  }
  const f = Math.min(s - 1, Math.ceil(c - 1e-3)), u = (M) => M === f ? l.max : M < c ? l.tertiary : l.secondary, m = (M, g, p, b) => {
    e.text(b, g, a + 12, w.caption, u(M), p, "top");
    const v = n[M].time;
    v && e.text(v, g, a + 26, ft, M === f ? l.primary : l.tertiary, p, "top");
  };
  if (i.labels === "all") {
    const M = s > 1 ? (r - o) / (s - 1) - 4 : t.width;
    n.forEach((g, p) => {
      const b = X(e.measure, g.name, w.caption, M);
      p === 0 ? m(p, t.x, "left", b) : p === s - 1 ? m(p, C(t), "right", b) : m(p, h(p), "center", b);
    });
    return;
  }
  const x = X(e.measure, n[0].name, w.caption, t.width * 0.4);
  m(0, t.x, "left", x);
  const y = s > 1 ? X(e.measure, n[s - 1].name, w.caption, t.width * 0.4) : "";
  if (s > 1 && m(s - 1, C(t), "right", y), f > 0 && f < s - 1) {
    const M = t.x + e.measure(x, w.caption) + 10, g = C(t) - e.measure(y, w.caption) - 10;
    if (g - M > 24) {
      const p = X(e.measure, n[f].name, w.caption, g - M), b = e.measure(p, w.caption) / 2;
      m(f, F(h(f), M + b, g - b), "center", p);
    }
  }
}
function Ea(e, t, n, i, s = {}) {
  const o = Y(s.max, 5, 1, 10), r = dt(s.size, 12), a = Math.max(0, L(s.gap, 3)), c = F(L(i), 0, o);
  for (let h = 0; h < o; h++) {
    const d = t + r / 2 + h * (r + a), f = n + r * 0.04, u = F(c - h, 0, 1);
    u > 0 && e.scoped((m) => {
      m.clipRect({ x: d - r / 2, y: n - r / 2 - 1, width: r * u, height: r + 2 }), m.star(d, f, r / 2, r * 0.21, 5, 0, { fill: l.max });
    }), e.star(d, f, r / 2, r * 0.21, 5, 0, { stroke: u >= 1 ? l.max : l.secondary, width: 1, join: "miter" });
  }
  return o * r + (o - 1) * a;
}
function Pa(e, t, n) {
  if (n.length === 0) return;
  const i = w.caption, s = 14, o = W(t), r = n.map((f) => e.measure(f, i)), a = e.measure("…", i) + s;
  let c = n.length - 1, h = r[c];
  for (; c > 0; ) {
    const f = h + s + r[c - 1];
    if (f + (c - 1 > 0 ? a : 0) > t.width) break;
    h = f, c--;
  }
  let d = t.x;
  c > 0 && (e.text("…", d, o, i, l.tertiary, "left", "middle"), d += e.measure("…", i), N(e, "chevron-right", d + s / 2, o, 9, l.disabled), d += s);
  for (let f = c; f < n.length; f++) {
    const u = f === n.length - 1, m = u ? X(e.measure, n[f], i, Math.max(0, C(t) - d)) : n[f];
    e.text(m, d, o, i, u ? l.max : l.tertiary, "left", "middle"), d += r[f], u || (N(e, "chevron-right", d + s / 2, o, 9, l.disabled), d += s);
  }
}
function Fa(e, t, n, i) {
  const s = Y(i, 1, 1, 99999), o = Y(n, 1, 1, s), r = K(t), a = W(t), c = `${o} / ${s}`, h = e.measure(c, w.numeral);
  e.text(c, r, a, w.numeral, l.primary, "center", "middle"), N(e, "chevron-left", r - h / 2 - 12, a, 12, o > 1 ? l.strong : l.border), N(e, "chevron-right", r + h / 2 + 12, a, 12, o < s ? l.strong : l.border);
}
function za(e, t, n, i = {}) {
  if (n.length === 0) return 0;
  const s = dt(i.height, 20), o = Math.max(0, L(i.gap, 6)), r = new Set(typeof i.selected == "number" ? [i.selected] : i.selected ?? []);
  let a = t.x, c = t.y, h = 0;
  return n.forEach((d, f) => {
    const u = Math.min(t.width, e.measure(d, w.caption) + 18);
    a > t.x && a + u > C(t) + 0.5 && (a = t.x, c += s + o), !(c + s > V(t) + 0.5) && (Fi(e, { x: a, y: c, width: u, height: s }, d, { selected: r.has(f) }), h = c + s - t.y, a += u + o);
  }), h;
}
function Xa(e, t, n, i = {}) {
  const s = i.direction === "column", o = Math.max(0, L(i.gap, s ? 13 : 12));
  let r = t.x, a = s ? t.y + 5 : W(t);
  for (const c of n) {
    const h = c.gray ?? l.max, d = c.marker ?? "line";
    d === "dot" ? e.circle(r + 5, a, 2.5, { fill: h }) : d === "square" ? e.rect({ x: r + 1.5, y: a - 3.5, width: 7, height: 7 }, { fill: h }) : e.line(r, a, r + 10, a, { stroke: h, width: 1.5, dash: c.dash, cap: "butt" }), e.text(c.label, r + 15, a, w.micro, l.tertiary, "left", "middle"), s ? a += o : r += 15 + e.measure(c.label, w.micro) + o;
  }
}
function Na(e, t, n, i, s = {}) {
  const o = L(i), r = s.text ?? (s.format ? s.format(o) : `${Math.abs(o).toFixed(1)}%`), a = o > 0 ? l.max : o < 0 ? l.secondary : l.tertiary;
  return o !== 0 ? ei(e, o > 0 ? "caret-up" : "caret-down", t + 5, n, 12, a) : e.rect({ x: t + 2, y: n - 0.75, width: 6, height: 1.5 }, { fill: a }), e.text(r, t + 13, n, ft, a, "left", "middle"), 13 + e.measure(r, ft);
}
function Wa(e, t, n, i, s = {}) {
  const o = dt(s.height, 16), r = Math.max(o, e.measure(i, ue) + 10), a = { x: t, y: n - o / 2, width: r, height: o };
  return $(e) || e.roundRect(a, 3, { fill: l.surface }), e.roundRect(a, 3, { stroke: l.border, width: 1 }), e.hline(t + 2, t + r - 2, n + o / 2 + 1, l.hairline), e.text(i, t + r / 2, n, ue, l.secondary, "center", "middle"), r;
}
function me(e) {
  const t = Math.max(0, Math.floor(L(e))), n = Math.floor(t / 3600), i = Math.floor(t % 3600 / 60), s = String(t % 60).padStart(2, "0");
  return n > 0 ? `${n}:${String(i).padStart(2, "0")}:${s}` : `${i}:${s}`;
}
function _a(e, t, n) {
  let i = t.y;
  e.text(X(e.measure, n.title, w.bodyStrong, t.width), t.x, i + 8, w.bodyStrong, l.max, "left", "middle"), i += 17, n.artist && (e.text(X(e.measure, n.artist, w.caption, t.width), t.x, i + 6, w.caption, l.tertiary, "left", "middle"), i += 15);
  const s = Math.max(0, L(n.duration)), o = F(L(n.position), 0, s), r = me(o), a = s > 0 ? `-${me(s - o)}` : "--:--", c = i + 9, h = e.measure(r, ft), d = e.measure(a, ft);
  e.text(r, t.x, c, ft, l.secondary, "left", "middle"), e.text(a, C(t), c, ft, l.tertiary, "right", "middle");
  const f = t.width - h - d - 16;
  if (f > 8 && ai(e, { x: t.x + h + 8, y: c - 2, width: f, height: 4 }, s > 0 ? o / s : 0), V(t) - c >= 34) {
    const u = K(t), m = c + 24;
    N(e, "skip-back", u - 36, m, 14, l.secondary), e.circle(u, m, 13, { stroke: l.border, width: 1 }), N(e, n.playing ? "pause" : "play", u + (n.playing ? 0 : 1), m, 14, l.max), N(e, "skip-forward", u + 36, m, 14, l.secondary);
  }
}
function Ba(e, t, n, i = {}) {
  if (n.length === 0) return;
  const s = dt(i.barWidth, 2), o = Math.max(0, L(i.gap, 1)), r = Math.max(1, Math.floor((t.width + o) / (s + o))), a = i.progress === void 0 ? r : Math.round(B(i.progress) * r), c = i.mirrored !== !1;
  for (let h = 0; h < r; h++) {
    const d = Math.floor(h * n.length / r), f = Math.max(d + 1, Math.floor((h + 1) * n.length / r));
    let u = 0;
    for (let x = d; x < f && x < n.length; x++) u = Math.max(u, B(Math.abs(n[x])));
    const m = Math.max(1, u * t.height);
    e.rect(
      { x: t.x + h * (s + o), y: c ? W(t) - m / 2 : V(t) - m, width: s, height: m },
      { fill: h < a ? l.max : l.disabled }
    );
  }
}
function Ga(e, t, n, i = {}) {
  const s = n.length;
  if (s === 0) return;
  const o = Y(i.segments, 8, 1, 32), r = Math.max(0, L(i.gap, 2)), a = (t.width - r * (s - 1)) / s, c = (t.height - (o - 1)) / o;
  !(a > 0) || !(c > 0) || n.forEach((h, d) => {
    const f = t.x + d * (a + r), u = Math.round(B(h) * o);
    for (let x = 0; x < o; x++) {
      const y = V(t) - (x + 1) * c - x;
      x < u ? e.rect({ x: f, y, width: a, height: c }, { fill: x === u - 1 ? l.max : l.secondary }) : $(e) || e.rect({ x: f, y, width: a, height: c }, { fill: l.sunken });
    }
    u === 0 && e.rect({ x: f, y: V(t) - 1, width: a, height: 1 }, { fill: l.border });
    const m = i.peaks?.[d];
    m !== void 0 && Number.isFinite(m) && e.rect({ x: f, y: V(t) - B(m) * t.height, width: a, height: 1 }, { fill: l.strong });
  });
}
function ja(e, t, n, i, s, o, r = {}) {
  const a = Math.max(0, L(o)), c = F(L(s), 0, a), h = dt(r.width, 5);
  ii(e, t, n, i, a > 0 ? c / a : 0, { width: h });
  const d = Math.max(0, (i - h / 2 - 4) * 1.9), f = me(c);
  e.text(f, t, n - (r.label ? 5 : 0), Yt(e.measure, f, [w.numeralLg, w.numeral, ft], d), l.max, "center", "middle"), r.label && e.text(X(e.measure, r.label, jt, d), t, n + 11, jt, l.tertiary, "center", "middle");
}
function Ya(e, t, n, i, s = {}) {
  const o = s.style ?? w.body, r = s.gray ?? l.primary, a = W(t), c = e.measure(n, o);
  if (c <= t.width)
    return e.text(n, t.x, a, o, r, "left", "middle"), !1;
  const h = dt(s.speed, 40), d = Math.max(8, L(s.gap, 32)), f = Math.max(0, L(s.pauseMs, 1200)), u = c + d, m = f + u / h * 1e3, x = (L(i) % m + m) % m, y = x < f ? 0 : (x - f) * h / 1e3;
  return e.scoped((M) => {
    M.clipRect(t), M.text(n, t.x - y, a, o, r, "left", "middle"), M.text(n, t.x - y + u, a, o, r, "left", "middle");
  }), !0;
}
function qa(e, t, n, i, s = {}) {
  const o = s.style ?? w.body, r = s.gray ?? l.primary, a = Ot(o), c = Dt(e.measure, n, o, t.width).slice(0, Math.max(1, Math.floor(t.height / a))), h = c.reduce((m, x) => m + x.length, 0);
  let d = Math.round(B(i) * h), f = t.x, u = t.y + a / 2;
  for (let m = 0; m < c.length; m++) {
    const x = t.y + m * a + a / 2, y = c[m].slice(0, d);
    if (d -= y.length, y && e.text(y, t.x, x, o, r, "left", "middle"), f = t.x + e.measure(y, o), u = x, y.length < c[m].length || d <= 0) break;
  }
  if (s.caret !== !1) {
    const m = o.size ?? 16;
    e.rect({ x: f + 1, y: u - m * 0.45, width: Math.max(2, m * 0.45), height: m * 0.9 }, { fill: l.max });
  }
}
const pe = { ...w.numeral, size: 12, leading: 14 }, Qi = { ...w.micro, size: 8 }, ts = { ...w.label, tracking: 0 };
function wn(e, t, n = j.md, i = 2.5) {
  e.roundRect(vt(t, -i), n + i, { stroke: l.max, width: 1.5 });
}
function be(e, t) {
  $(e) ? (e.roundRect({ x: t.x, y: t.y + 2, width: 2.5, height: Math.max(0, t.height - 4) }, 1.5, { fill: l.max }), e.roundRect(t, j.md, { stroke: l.hairline, width: 1 })) : e.roundRect(t, j.md, { fill: l.raised });
}
function Da(e, t, n, i, s = {}) {
  if (n.length === 0) return;
  const o = $(e), r = Math.min(j.md, t.height / 2), a = t.width / n.length, c = L(i, -2);
  o || e.roundRect(t, r, { fill: l.sunken }), e.roundRect(t, r, { stroke: l.border, width: 1 });
  for (let h = 1; h < n.length; h++)
    Math.abs(c - (h - 0.5)) >= 1 && e.vline(t.x + h * a, t.y + 5, V(t) - 5, l.hairline);
  if (c > -1 && c < n.length) {
    const h = vt({ x: t.x + c * a, y: t.y, width: a, height: t.height }, 2.5);
    o ? e.roundRect(h, Math.max(0, r - 2), { stroke: l.max, width: 1.2 }) : e.roundRect(h, Math.max(0, r - 2), { fill: l.max });
  }
  n.forEach((h, d) => {
    const f = { x: t.x + d * a, y: t.y, width: a, height: t.height }, u = B(1 - Math.abs(c - d)), m = o ? Math.round(l.tertiary + (l.max - l.tertiary) * u) : u > 0.5 ? l.off : l.tertiary;
    e.text(X(e.measure, h, w.label, a - 10), K(f), W(f), w.label, m, "center", "middle");
  }), s.focused && wn(e, t, r);
}
function Ka(e, t, n, i, s = {}) {
  if (n.length === 0) return;
  let o = Y(s.visible, 5, 1, 9);
  o % 2 === 0 && (o += 1);
  const r = t.height / o, a = F(L(i), 0, n.length - 1), c = W(t), h = s.focused ? l.max : l.border;
  e.hline(t.x + 4, C(t) - 4, c - r / 2, h), e.hline(t.x + 4, C(t) - 4, c + r / 2, h), e.scoped((d) => {
    d.clipRect(t);
    const f = Math.max(0, Math.floor(a - o / 2 - 1)), u = Math.min(n.length - 1, Math.ceil(a + o / 2 + 1));
    for (let m = f; m <= u; m++) {
      const x = Math.abs(m - a), y = x < 0.5, M = y ? w.bodyStrong : w.body;
      d.text(
        X(e.measure, n[m], M, t.width - 12),
        K(t),
        c + (m - a) * r,
        M,
        y ? l.max : x < 1.5 ? l.secondary : l.disabled,
        "center",
        "middle"
      );
    }
  });
}
function pn(e, t, n, i, s, o) {
  const r = Math.max(16, L(o.rowHeight, 22)), a = Math.min(n.length, Math.max(1, Math.floor(t.height / r)));
  for (let c = 0; c < a; c++) {
    const h = { x: t.x, y: t.y + c * r, width: t.width, height: r - 2 }, d = W(h), f = i(c);
    c === o.focused && be(e, h);
    const u = { x: t.x + 8, y: d - 8, width: 16, height: 16 };
    s === "radio" ? Xi(e, u, f) : zi(e, u, f), e.text(X(e.measure, n[c], w.body, t.width - 40), t.x + 32, d, w.body, f ? l.max : l.secondary, "left", "middle");
  }
}
function Ja(e, t, n, i, s = {}) {
  pn(e, t, n, (o) => o === i, "radio", s);
}
function Ua(e, t, n, i, s = {}) {
  pn(e, t, n, (o) => i[o] === !0, "check", s);
}
function Qa(e, t, n, i = {}) {
  const s = Math.min(j.md, t.height / 2), o = Math.min(t.height + 4, t.width / 3), r = W(t);
  $(e) || e.roundRect(t, s, { fill: l.sunken }), e.roundRect(t, s, { stroke: l.border, width: 1 }), e.vline(t.x + o, t.y + 4, V(t) - 4, l.hairline), e.vline(C(t) - o, t.y + 4, V(t) - 4, l.hairline), N(e, "minus", t.x + o / 2, r, 12, i.canDecrement === !1 ? l.border : l.strong), N(e, "plus", C(t) - o / 2, r, 12, i.canIncrement === !1 ? l.border : l.strong);
  const a = Yt(e.measure, n, [w.numeral, pe], t.width - o * 2 - 8);
  e.text(n, K(t), r, a, l.max, "center", "middle"), i.focused && wn(e, t, s);
}
function tr(e, t, n, i, s = {}) {
  let o = B(n), r = B(i);
  o > r && ([o, r] = [r, o]);
  const a = Math.round(W(t)), c = t.x + 5, h = Math.max(0, t.width - 10);
  e.hline(c, c + h, a, l.border);
  const d = Y(s.steps, 0, 0, 100);
  for (let f = 0; f < d && d > 1; f++) e.vline(c + f * h / (d - 1), a - 3, a + 4, l.tertiary);
  e.rect({ x: c + h * o, y: a - 1, width: h * (r - o), height: 3 }, { fill: l.max });
  for (const f of [o, r])
    e.circle(c + h * f, a + 0.5, 5, { fill: l.off }), e.circle(c + h * f, a + 0.5, 4, { fill: l.max });
}
function er(e, t, n, i, s, o = {}) {
  const r = Math.max(6, L(i, 20)), a = B(s), c = Math.PI * 0.75, h = Math.PI * 1.5, d = c + a * h;
  e.arc(t, n, r, c, c + h, {
    stroke: o.focused ? l.secondary : $(e) ? l.border : l.sunken,
    width: $(e) ? 1 : 3,
    cap: "round"
  }), a > 3e-3 && e.arc(t, n, r, c, d, { stroke: l.max, width: 3, cap: "round" });
  const f = Y(o.ticks, 0, 0, 60);
  for (let m = 0; m < f; m++) {
    const x = c + (f === 1 ? 0.5 : m / (f - 1)) * h, y = q(t, n, r + 6, x), M = q(t, n, r + 9, x);
    e.line(y.x, y.y, M.x, M.y, { stroke: l.disabled, width: 1, cap: "butt" });
  }
  const u = q(t, n, r, d);
  if (e.circle(u.x, u.y, 5, { fill: l.off }), e.circle(u.x, u.y, 3.5, { fill: l.max }), o.valueText) {
    const m = Yt(e.measure, o.valueText, [w.numeral, pe], r * 1.4);
    e.text(o.valueText, t, n, m, l.max, "center", "middle");
  }
  o.label && e.text(o.label, t, n + r * 0.82, Qi, l.tertiary, "center", "middle");
}
function nr(e, t, n, i = {}) {
  let s = t;
  i.label && t.height >= 36 && (e.text(i.label, t.x, t.y + 5, w.micro, l.tertiary, "left", "middle"), s = { x: t.x, y: t.y + 13, width: t.width, height: t.height - 13 }), s = { ...s, height: Math.min(s.height, 28) }, $(e) || e.roundRect(s, j.sm, { fill: l.sunken }), e.roundRect(s, j.sm, { stroke: i.focused ? l.max : l.border, width: i.focused ? 1.5 : 1 });
  const o = W(s);
  let r = s.x + 9;
  i.icon && (N(e, i.icon, r + 6, o, 13, l.tertiary), r += 19);
  const a = Math.max(0, C(s) - 9 - r - (i.caret ? 5 : 0));
  let c = r;
  if (n === "")
    i.placeholder && e.text(X(e.measure, i.placeholder, w.body, a), r, o, w.body, l.tertiary, "left", "middle");
  else if (i.secure) {
    const h = Math.min([...n].length, Math.max(0, Math.floor(a / 9)));
    for (let d = 0; d < h; d++) e.circle(r + 3 + d * 9, o, 2.5, { fill: l.primary });
    c = r + h * 9;
  } else {
    let h = n;
    if (e.measure(h, w.body) > a) {
      const d = [...n];
      let f = "";
      for (let u = d.length - 1; u >= 0; u--) {
        const m = d[u] + f;
        if (e.measure(`…${m}`, w.body) > a) break;
        f = m;
      }
      h = `…${f}`;
    }
    e.text(h, r, o, w.body, l.primary, "left", "middle"), c = r + e.measure(h, w.body);
  }
  i.caret && e.vline(c + 2, o - 7, o + 7, l.max, 1.5);
}
function ir(e, t, n, i, s, o = {}) {
  const r = Y(i, 4, 1, 16), a = dt(o.radius, 4), c = Math.max(0, L(o.gap, 10)), h = a * 2 + c, d = t - (r - 1) * h / 2, f = Y(s, 0, 0, r);
  for (let u = 0; u < r; u++)
    u < f ? e.circle(d + u * h, n, a, { fill: l.max }) : e.circle(d + u * h, n, a - 0.5, { stroke: l.secondary, width: 1 });
}
const es = [["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], ["←", "0", "OK"]];
function sr(e, t, n = {}) {
  const i = n.keys ?? es, s = i.length, o = i.reduce((f, u) => Math.max(f, u.length), 0);
  if (s === 0 || o === 0) return;
  const r = Math.max(0, L(n.gap, 4)), a = (t.width - r * (o - 1)) / o, c = (t.height - r * (s - 1)) / s;
  if (!(a > 0) || !(c > 0)) return;
  const h = Math.min(j.sm, c / 2);
  let d = 0;
  i.forEach((f, u) => {
    f.forEach((m, x) => {
      const y = { x: t.x + x * (a + r), y: t.y + u * (c + r), width: a, height: c }, M = d === n.pressed, g = d === n.focused;
      d++, M ? e.roundRect(y, h, { fill: l.max }) : ($(e) || e.roundRect(y, h, { fill: l.surface }), e.roundRect(y, h, { stroke: g ? l.max : l.border, width: g ? 1.5 : 1 })), e.text(
        m,
        K(y),
        W(y),
        [...m].length > 1 ? ts : w.numeral,
        M ? l.off : g ? l.max : l.primary,
        "center",
        "middle"
      );
    });
  });
}
function or(e, t, n, i, s = {}) {
  s.focused && be(e, t);
  const o = W(t);
  let r = t.x + 10;
  s.icon && (N(e, s.icon, r + 7, o, 14, s.disabled ? l.disabled : l.strong), r += 22);
  const a = 28, c = C(t) - 10 - a - 8 - r, h = s.disabled ? l.disabled : s.focused ? l.max : l.primary;
  s.detail && t.height >= 30 ? (e.text(X(e.measure, n, w.body, c), r, o - 7, w.body, h, "left", "middle"), e.text(X(e.measure, s.detail, w.caption, c), r, o + 8, w.caption, l.tertiary, "left", "middle")) : e.text(X(e.measure, n, w.body, c), r, o, w.body, h, "left", "middle"), di(e, C(t) - 10 - a, o, i, a);
}
function ar(e, t, n, i, s = {}) {
  s.focused && be(e, t);
  const o = t.x + 10, r = Math.max(0, t.width - 20);
  e.text(n, o, t.y + 9, w.caption, s.focused ? l.max : l.secondary, "left", "middle"), s.valueText && e.text(s.valueText, o + r, t.y + 9, pe, l.primary, "right", "middle"), Ni(e, { x: o + 4, y: t.y + 17, width: Math.max(0, r - 8), height: Math.max(10, t.height - 20) }, i, { steps: s.steps });
}
export {
  Gr as AngleTween,
  hr as BAYER4,
  Eo as ChangeRecorder,
  Yo as Cursor,
  lr as DISPLAY_RESPONSE,
  de as GlyphApp,
  En as GlyphFont,
  Pn as GlyphFontSet,
  An as GlyphFrame,
  Kt as GlyphPath,
  kn as GlyphRaster,
  Sn as GlyphRuntime,
  un as InkMap,
  dr as LEVELS,
  fr as LEVEL_STEP,
  qt as LINKS,
  ur as LIST_ROW,
  mr as LinkEstimator,
  xr as MAX_IMAGE_CONTAINERS,
  Mr as MAX_LIST_ITEMS,
  yr as MAX_LIST_ITEM_LENGTH,
  gr as MAX_TEXT_SLOTS,
  ve as MAX_TILE_HEIGHT,
  He as MAX_TILE_WIDTH,
  Ve as MIN_TILE_SIZE,
  To as NATIVE_BIG_CHARSET,
  Vo as NATIVE_BIG_LINES,
  nn as NATIVE_BLANK,
  en as NATIVE_CELL,
  wo as NATIVE_CHARSET,
  mt as NATIVE_LIST,
  Lt as NATIVE_SCROLL,
  Hi as NATIVE_SPINNERS,
  Ee as NATIVE_STYLE,
  xt as NATIVE_TEXT,
  ae as PAGE_LIMITS,
  qn as PathMorph,
  fn as SimulatedGlasses,
  jr as Spring,
  Yr as StateTransition,
  wr as TILE_BAND,
  pr as TILE_CARD,
  br as TILE_LAYOUTS,
  Lr as TILE_NONE,
  te as TILE_QUADRANTS,
  Tn as TileDiff,
  Rn as Tween,
  qr as Visibility,
  Gs as activityRings,
  Xn as align,
  zo as appear,
  xs as aspectFit,
  xo as attitudeIndicator,
  As as auto,
  Ui as avatar,
  Sa as avatarGroup,
  ho as badge,
  wa as banner,
  Es as barChart,
  fa as barGauge,
  ri as battery,
  yt as bearingToAngle,
  kr as blankTileHash,
  V as bottom,
  Ma as bottomSheet,
  Pa as breadcrumb,
  Ns as bulletChart,
  li as button,
  Yi as buttonRow,
  Cr as byteToGray,
  Hr as cachedMeasurer,
  Oa as calendarMonth,
  ga as callout,
  qs as candlestickChart,
  La as captions,
  Ta as card,
  hs as center,
  K as centerX,
  W as centerY,
  Ft as chartFrame,
  Ia as chatBubble,
  zi as checkBox,
  Ua as checkGroup,
  Fi as chip,
  za as chipRow,
  F as clamp,
  Ln as clampGray,
  ha as clockFace,
  ti as column,
  Vs as columnOf,
  Uo as compactTabs,
  Ko as compactToggle,
  mo as compassRose,
  fs as contains,
  Et as contours,
  ea as countBadge,
  ja as countdownRing,
  Dr as cubicBezier,
  ws as deg,
  ra as deviationBar,
  er as dial,
  xa as dialog,
  vr as ditherGray,
  Qs as divider,
  Ws as donutChart,
  Bs as dotMatrix,
  ln as drawNativeList,
  hn as drawNativeSlot,
  rn as drawNativeText,
  xn as drawOn,
  At as ease,
  fo as emptyState,
  Ga as equalizer,
  Rt as fadeGray,
  $n as familyOf,
  mn as fitLayout,
  je as fitStyle,
  wn as focusRing,
  ss as fontMetrics,
  Vr as fontString,
  me as formatDuration,
  zs as gaugeChart,
  Di as gestureGlyph,
  l as gray,
  Tr as grayToByte,
  Ar as grayToCss,
  Sr as grayToRgba,
  gs as grid,
  Ts as grow,
  Zs as hasIcon,
  Ir as hashBytes,
  na as headingTape,
  Xs as heatStrip,
  ba as hintBar,
  Zr as hintGray4,
  js as histogram,
  N as icon,
  No as iconDrawOn,
  ei as iconFilled,
  Wo as iconMorph,
  Rs as iconNames,
  le as iconPath,
  Jt as iconPaths,
  vn as imageCost,
  Ha as indeterminateBar,
  Kn as inkBudget,
  Rr as inputFromEventType,
  vt as inset,
  as as insets,
  us as intersection,
  zn as intersects,
  lt as interval,
  $ as isOutline,
  eo as keyValue,
  Wa as keycap,
  Kr as keyframes,
  sr as keypad,
  Do as launch,
  Po as layoutToSource,
  Ot as leadingOf,
  rs as left,
  Xa as legend,
  bs as lerp,
  Wn as lerpCorners,
  Ls as lerpPoint,
  Ye as lerpRect,
  Jr as lerpValues,
  la as levelMeter,
  Os as lineChart,
  da as linearGauge,
  no as listRow,
  bo as listSlot,
  va as listeningIndicator,
  Fn as loadFontSet,
  Ca as loadingState,
  Ur as loop,
  Or as lz4Compress,
  $r as lz4Decompress,
  Er as lz4Size,
  go as maneuverArrow,
  Ya as marquee,
  ma as matrixText,
  Gi as matrixWidth,
  St as measureMotion,
  _a as mediaTransport,
  ya as menu,
  to as metric,
  Jn as minContrast,
  Pr as mixGray,
  Fo as morph,
  Dn as morphPath,
  Go as morphText,
  Qr as motionIsOff,
  Ut as nativeAdvance,
  pi as nativeAlign,
  Lo as nativeBar,
  oe as nativeBig,
  Oo as nativeBigRoll,
  Ao as nativeBigWidth,
  vo as nativeColumns,
  Ro as nativeCount,
  Co as nativeDots,
  So as nativeFade,
  Bt as nativeListScroll,
  wi as nativeMissing,
  Li as nativeProblems,
  Io as nativeReveal,
  _t as nativeScrollRange,
  bi as nativeScrollText,
  Zo as nativeSlide,
  ko as nativeSpark,
  $o as nativeSpinner,
  tn as nativeSupports,
  Ho as nativeTab,
  dn as nativeTextPainter,
  Tt as nativeWidth,
  Qt as nativeWrap,
  pa as notificationCard,
  Qo as notificationToast,
  Qa as numberStepper,
  jo as odometer,
  ds as offset,
  ls as outset,
  Fr as packGray4,
  Cn as pageCost,
  oo as pageDots,
  Fa as pagination,
  ye as panel,
  _n as parsePath,
  ks as pathLength,
  Yt as pickStyle,
  Ka as pickerWheel,
  ro as pill,
  ir as pinDots,
  sa as pitchLadder,
  Cs as pointAt,
  q as polar,
  Js as polarChart,
  Ge as prepare,
  ai as progressBar,
  t1 as pulse,
  ps as rad,
  Ks as radarChart,
  ca as radarScope,
  Xi as radioButton,
  Ja as radioGroup,
  j as radius,
  Ys as rangeChart,
  tr as rangeSlider,
  Ps as rankChart,
  Ea as rating,
  os as rect,
  zr as region,
  Ce as regions,
  Is as registerIcon,
  qo as rehearse,
  gt as remap,
  e1 as requestFrame,
  Zn as requestFrameAt,
  oa as reticle,
  C as right,
  ii as ringChart,
  _o as ripple,
  Qn as row,
  vs as rowOf,
  qe as safe,
  ee as sameLayout,
  ua as scaleBar,
  Fs as scatterChart,
  at as screen,
  Va as screenHeader,
  uo as scrim,
  hi as scrollbar,
  Us as section,
  io as segmentedBar,
  Da as segmentedControl,
  n1 as settlesSoon,
  ci as signalBars,
  ta as skeleton,
  ar as sliderRow,
  Ni as sliderTrack,
  zt as slotInner,
  kt as slotInset,
  Nn as snap,
  tt as space,
  Ds as sparkBars,
  $s as sparkline,
  yo as speedLimit,
  Wi as spinner,
  Ms as splitH,
  ys as splitV,
  i1 as springs,
  Ss as stack,
  _s as stackedBar,
  s1 as stagger,
  oi as stat,
  Aa as statGrid,
  so as statusBar,
  Ji as statusDot,
  Jo as stepper,
  o1 as steps,
  $a as stopLine,
  Xr as styleKey,
  Bo as successMark,
  Xo as swap,
  or as switchRow,
  ao as tabBar,
  Za as table,
  co as tag,
  aa as targetBox,
  ka as teleprompter,
  Vn as textCost,
  nr as textField,
  po as textSlot,
  Hs as theme,
  Nr as tileCost,
  Ra as timeline,
  lo as toast,
  di as toggle,
  cs as top,
  a1 as trackMotion,
  Xe as transitionFrame,
  Na as trendBadge,
  Gn as trimPath,
  X as truncate,
  w as type,
  qa as typewriter,
  ms as union,
  bn as unpackGray4,
  ke as utf8Length,
  Wr as validateLayout,
  ia as valueTape,
  r1 as wave,
  Ba as waveform,
  Mo as windIndicator,
  Hn as wireBytes,
  In as withText,
  Dt as wrap,
  _r as wrapClamped
};
