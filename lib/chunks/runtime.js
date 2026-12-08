const Zt = 16, Jt = 17;
function A(o) {
  return o < 0 ? 0 : o > 15 ? 15 : Math.round(o);
}
function wt(o) {
  return Math.round(A(o) * 17);
}
function te(o) {
  return A(o / 17);
}
function L(o) {
  const t = wt(o);
  return `rgb(${t},${t},${t})`;
}
function ee(o, t, e) {
  const s = e < 0 ? 0 : e > 1 ? 1 : e;
  return o + (t - o) * s;
}
function se(o, t) {
  const e = t < 0 ? 0 : t > 1 ? 1 : t;
  return A(o * e);
}
const yt = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
].map((o) => o.map((t) => (t + 0.5) / 16));
function z(o, t, e) {
  const s = e < 0 ? 0 : e > 15 ? 15 : e, i = Math.floor(s), r = s - i, n = yt[t & 3][o & 3];
  return A(r > n ? i + 1 : i);
}
function xt(o) {
  let t = 2166136261;
  for (let e = 0; e < o.length; e++)
    t ^= o[e], t = Math.imul(t, 16777619);
  return t >>> 0;
}
function ie(o, t, e) {
  if (t % 2 !== 0) throw new Error("Glyph: Gray4 packing requires an even tile width.");
  const s = new Uint8Array(t * e >> 1);
  let i = 0;
  for (let r = 0; r < e; r++) {
    const n = r * t;
    for (let a = 0; a < t; a += 2)
      s[i++] = (o[n + a] & 15) << 4 | o[n + a + 1] & 15;
  }
  return s;
}
function ne(o, t, e) {
  const s = new Uint8Array(t * e);
  for (let i = 0; i < s.length; i++) {
    const r = o[i >> 1];
    s[i] = (i & 1) === 0 ? r >> 4 & 15 : r & 15;
  }
  return s;
}
const bt = Uint8Array.from({ length: 16 }, (o, t) => t * 17);
function Mt(o) {
  const t = new Uint8ClampedArray(o.length * 4);
  for (let e = 0; e < o.length; e++) {
    const s = bt[o[e] & 15], i = e * 4;
    t[i] = s, t[i + 1] = s, t[i + 2] = s, t[i + 3] = 255;
  }
  return t;
}
function R(o) {
  const t = o.size ?? 16, e = o.weight ?? 500, s = o.font ?? "Inter, Helvetica, Arial, sans-serif";
  return `${o.italic ? "italic " : ""}${e} ${t}px ${s}`;
}
function vt(o) {
  return o.leading ?? Math.round((o.size ?? 16) * 1.25);
}
function U(o, t) {
  return t.uppercase ? o.toUpperCase() : o;
}
function Tt(o) {
  return `${R(o)}|${o.tracking ?? 0}|${o.uppercase ? 1 : 0}`;
}
function X(o, t = 4096) {
  const e = /* @__PURE__ */ new Map();
  return (s, i) => {
    const r = `${Tt(i)}\0${s}`, n = e.get(r);
    if (n !== void 0) return n;
    const a = o(s, i);
    return e.size >= t && e.clear(), e.set(r, a), a;
  };
}
function kt(o, t, e, s) {
  const i = U(t, e), r = [];
  for (const n of i.split(`
`)) {
    if (n === "") {
      r.push("");
      continue;
    }
    let a = "";
    for (const h of n.split(/\s+/)) {
      const c = a ? `${a} ${h}` : h;
      if (o(c, e) <= s) {
        a = c;
        continue;
      }
      if (a && (r.push(a), a = ""), o(h, e) <= s) {
        a = h;
        continue;
      }
      let d = "";
      for (const l of h)
        d && o(d + l, e) > s ? (r.push(d), d = l) : d += l;
      a = d;
    }
    r.push(a);
  }
  return r;
}
function $t(o, t, e, s, i = "…") {
  const r = U(t, e);
  if (o(r, e) <= s) return r;
  const n = o(i, e);
  let a = "";
  for (const h of r) {
    if (o(a + h, e) + n > s) break;
    a += h;
  }
  return a.trimEnd() + i;
}
function St(o, t, e, s, i) {
  const r = kt(o, t, e, s);
  if (r.length <= i) return r;
  const n = r.slice(0, i), a = n[i - 1], h = o("…", e);
  let c = "";
  for (const d of a) {
    if (o(c + d, e) + h > s) break;
    c += d;
  }
  return n[i - 1] = c.trimEnd() + "…", n;
}
function re(o, t, e, s, i = 1 / 0, r = 9) {
  const n = e.size ?? 16, a = Math.min(n, i), h = (u) => {
    const f = a - u;
    return e.leading === void 0 || f === n ? { ...e, size: f } : { ...e, size: f, leading: Math.max(1, Math.round(e.leading * f / n)) };
  };
  if (o(t, h(0)) <= s) return h(0);
  const c = Math.max(0, Math.ceil(a - r));
  if (o(t, h(c)) > s) return h(c);
  let d = 0, l = c;
  for (; l - d > 1; ) {
    const u = d + l >> 1;
    o(t, h(u)) <= s ? l = u : d = u;
  }
  return h(l);
}
function he(o, t, e, s) {
  for (const i of e)
    if (o(t, i) <= s) return i;
  return e[e.length - 1] ?? {};
}
const At = { width: 1, cap: "round", join: "round", alpha: 1 };
function it(o) {
  return typeof o == "number" ? [o, o, o, o] : o;
}
const F = (o) => Number.isFinite(o) ? o < 0 ? 0 : o > 1 ? 1 : o : 0, Et = (() => {
  let o = [[0]];
  for (let t = 1; t < 8; t *= 2) {
    const e = Array.from({ length: t * 2 }, () => new Array(t * 2).fill(0));
    for (let s = 0; s < t; s++)
      for (let i = 0; i < t; i++) {
        const r = o[s][i] * 4;
        e[s][i] = r, e[s][i + t] = r + 2, e[s + t][i] = r + 3, e[s + t][i + t] = r + 1;
      }
    o = e;
  }
  return o.flat();
})();
class H {
  width;
  height;
  scale;
  ctx;
  /**
   * How panels and tracks draw themselves. Lives here rather than in a module
   * global, so a layer, a screenshot pass and the live app can disagree — and
   * so two tests running at once cannot corrupt each other's setting.
   */
  surface;
  /** Global output scale, 0..1, applied once at resolve. */
  brightness;
  /** Text rasterization policy. See `FontMode`. */
  fontMode = "auto";
  /** A compositing layer: see-through wherever nothing has been drawn. */
  transparent;
  canvas;
  makeCanvas;
  scratch = null;
  // Shared between a raster and the same-sized layers made from it, so a
  // screen, its two transition layers and the groups inside them all draw on
  // the same few offscreen canvases rather than each keeping its own.
  pool = null;
  ownsPool = !0;
  ditherTiles = /* @__PURE__ */ new Map();
  fontSet = null;
  lintMinDelta = 0;
  lintRecords = null;
  styleObserver = null;
  /**
   * Uncached measurement. Kept separate so `useFont` can rebuild the cache
   * around it without every caller having to re-read `g.measure`.
   */
  rawMeasure = (t, e) => {
    this.styleObserver?.(e);
    const s = U(t, e), i = this.faceFor(e);
    if (i) return i.measure(s, e.tracking ?? 0);
    this.ctx.save(), this.ctx.font = R(e);
    let r;
    if (e.tracking) {
      r = 0;
      let n = 0;
      for (const a of s)
        r += this.ctx.measureText(a).width, n++;
      n > 1 && (r += e.tracking * (n - 1));
    } else
      r = this.ctx.measureText(s).width;
    return this.ctx.restore(), r;
  };
  /**
   * Width of a string in logical pixels. Memoized — wrapping, truncation and
   * `fitStyle` all re-measure the same unchanged labels on every paint.
   */
  measure = X(this.rawMeasure);
  constructor(t = {}) {
    this.width = t.width ?? 576, this.height = t.height ?? 288, this.scale = t.supersample ?? 2, this.surface = t.surface ?? "outline", this.brightness = t.brightness ?? 1, this.transparent = t.transparent ?? !1, this.makeCanvas = t.createCanvas ?? ((s, i) => {
      const r = document.createElement("canvas");
      return r.width = s, r.height = i, r;
    }), this.canvas = this.makeCanvas(this.width * this.scale, this.height * this.scale), this.canvas.width = this.width * this.scale, this.canvas.height = this.height * this.scale;
    const e = this.canvas.getContext("2d", { alpha: this.transparent, willReadFrequently: !0 });
    if (!e) throw new Error("Glyph: Canvas 2D is unavailable.");
    this.ctx = e, this.ctx.scale(this.scale, this.scale), t.lint && this.enableContrastLint(typeof t.lint == "object" ? t.lint.minDelta : void 0), this.transparent && t.background === void 0 ? this.erase() : this.clear(t.background ?? 0);
  }
  // ── fonts ────────────────────────────────────────────────────────────────
  /**
   * Install a bitmap font set. Metrics and coverage then come from the atlas
   * rather than from the host, which is what makes a committed snapshot mean
   * anything on a machine other than the one that made it.
   */
  useFont(t, e = t ? "auto" : "canvas") {
    return this.fontSet = t, this.fontMode = e, this.measure = X(this.rawMeasure), this;
  }
  get font() {
    return this.fontSet;
  }
  /**
   * Report every text style this raster is asked to draw or measure.
   *
   * The atlas builder uses this to discover which faces an app actually needs,
   * rather than making you keep a list in sync by hand — screens use one-off
   * sizes (`{ ...T.numeral, size: 13 }`) constantly, and a face that is missing
   * from the atlas is a face that silently falls back to the host.
   */
  observeStyles(t) {
    return this.styleObserver = t, this.measure = X(this.rawMeasure), this;
  }
  faceFor(t) {
    if (this.fontMode === "canvas") return null;
    const e = this.fontSet?.find(t) ?? null;
    if (!e && this.fontMode === "bitmap")
      throw new Error(
        `Glyph: no bitmap face for ${R(t)} and fontMode is "bitmap". Add the size to tools/build-font.mjs and re-run \`npm run font\`.`
      );
    return e;
  }
  // ── contrast lint ────────────────────────────────────────────────────────
  /**
   * Record any glyph drawn within `minDelta` levels of its background.
   *
   * Ink says how much of the world the UI is hiding. Contrast says whether what
   * it hides it with can be read. Neither shows up in a screenshot on a bright
   * monitor, which is exactly why both are assertions rather than eyeballing.
   */
  enableContrastLint(t = 4) {
    return this.lintMinDelta = t, this.lintRecords = [], this.lintRecords;
  }
  get contrastWarnings() {
    return this.lintRecords ?? [];
  }
  clearContrastWarnings() {
    this.lintRecords && (this.lintRecords.length = 0);
  }
  /** Level currently on the surface at a logical point. */
  sample(t, e) {
    const s = Math.max(0, Math.min(this.canvas.width - 1, Math.round(t * this.scale))), i = Math.max(0, Math.min(this.canvas.height - 1, Math.round(e * this.scale)));
    return A(this.ctx.getImageData(s, i, 1, 1).data[0] / 17);
  }
  /**
   * The darkest level in a small neighbourhood — the backdrop a glyph will
   * actually sit against.
   *
   * A single sample is not enough: land it on a stroke of text drawn a moment
   * ago and the lint reports a clash with something the eye reads as a separate
   * word. The minimum over a span finds the surface showing through the gaps,
   * which is the thing the new glyph has to be distinguishable from.
   */
  backdrop(t, e, s = 4) {
    let i = 15;
    for (let r = -1; r <= 1; r++)
      for (let n = -s; n <= s; n += s) {
        const a = this.sample(t + n, e + r * s);
        a < i && (i = a);
      }
    return i;
  }
  lintText(t, e, s, i) {
    if (!this.lintRecords) return;
    const r = this.backdrop(e, s), n = Math.abs(i - r);
    n < this.lintMinDelta && this.lintRecords.push({ text: t, gray: i, background: r, delta: n, x: e, y: s });
  }
  // ── state ────────────────────────────────────────────────────────────────
  save() {
    return this.ctx.save(), this;
  }
  restore() {
    return this.ctx.restore(), this;
  }
  /** Run `fn` inside a save/restore pair. Clips and transforms cannot leak out. */
  scoped(t) {
    this.ctx.save();
    try {
      t(this);
    } finally {
      this.ctx.restore();
    }
    return this;
  }
  translate(t, e) {
    return this.ctx.translate(t, e), this;
  }
  rotate(t) {
    return this.ctx.rotate(t), this;
  }
  scaleBy(t, e = t) {
    return this.ctx.scale(t, e), this;
  }
  /** Rotate about an arbitrary point. */
  rotateAbout(t, e, s) {
    return this.ctx.translate(t, e), this.ctx.rotate(s), this.ctx.translate(-t, -e), this;
  }
  clipRect(t) {
    return this.ctx.beginPath(), this.ctx.rect(t.x, t.y, t.width, t.height), this.ctx.clip(), this;
  }
  clipRound(t, e) {
    return this.ctx.beginPath(), this.ctx.roundRect(t.x, t.y, t.width, t.height, it(e)), this.ctx.clip(), this;
  }
  clipCircle(t, e, s) {
    return this.ctx.beginPath(), this.ctx.arc(t, e, s, 0, Math.PI * 2), this.ctx.clip(), this;
  }
  clipPath(t, e = 0, s = 0, i = 1) {
    return t.apply(this.ctx, e, s, i), this.ctx.clip(), this;
  }
  // ── painting helpers ─────────────────────────────────────────────────────
  paint(t, e) {
    const s = { ...At, ...t };
    return s.fill === void 0 && s.stroke === void 0 && e !== void 0 && (s.fill = e), s;
  }
  stroke(t) {
    t.stroke !== void 0 && (this.ctx.strokeStyle = L(t.stroke), this.ctx.lineWidth = t.width ?? 1, this.ctx.lineCap = t.cap ?? "round", this.ctx.lineJoin = t.join ?? "round", this.ctx.setLineDash(t.dash ?? []), this.ctx.lineDashOffset = t.dashOffset ?? 0, this.ctx.stroke(), this.ctx.setLineDash([]));
  }
  fillAndStroke(t) {
    this.ctx.globalAlpha = t.alpha ?? 1, t.fill !== void 0 && (this.ctx.fillStyle = L(t.fill), this.ctx.fill()), this.stroke(t), this.ctx.globalAlpha = 1;
  }
  // ── primitives ───────────────────────────────────────────────────────────
  clear(t = 0) {
    return this.scoped(() => {
      this.ctx.globalAlpha = 1, this.ctx.fillStyle = L(t), this.ctx.fillRect(0, 0, this.width, this.height);
    });
  }
  /**
   * Make the surface, or one area of it, see-through again.
   *
   * On an ordinary raster that is level 0, the display's own "off". On a
   * transparent layer it removes what was drawn, so the layer covers nothing
   * there when it is laid over something else — which is different from
   * drawing level 0, and is the difference between a hole and a black patch.
   */
  erase(t) {
    return this.scoped(() => {
      this.ctx.globalAlpha = 1, t || this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      const e = t ?? { x: 0, y: 0, width: this.width, height: this.height };
      this.transparent ? this.ctx.clearRect(e.x, e.y, e.width, e.height) : (this.ctx.fillStyle = L(0), this.ctx.fillRect(e.x, e.y, e.width, e.height));
    });
  }
  /** Set a single logical pixel. */
  pixel(t, e, s) {
    return this.scoped(() => {
      this.ctx.fillStyle = L(s), this.ctx.fillRect(Math.floor(t), Math.floor(e), 1, 1);
    });
  }
  rect(t, e) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.rect(t.x, t.y, t.width, t.height), this.fillAndStroke(this.paint(e, 15));
    });
  }
  roundRect(t, e = 8, s) {
    const i = Math.min(t.width, t.height) / 2, r = it(e).map((n) => Math.max(0, Math.min(n, i)));
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.roundRect(t.x, t.y, t.width, t.height, r), this.fillAndStroke(this.paint(s, 15));
    });
  }
  circle(t, e, s, i) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.arc(t, e, Math.max(0, s), 0, Math.PI * 2), this.fillAndStroke(this.paint(i, 15));
    });
  }
  ellipse(t, e, s, i, r = 0, n) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.ellipse(t, e, Math.max(0, s), Math.max(0, i), r, 0, Math.PI * 2), this.fillAndStroke(this.paint(n, 15));
    });
  }
  line(t, e, s, i, r) {
    return this.scoped(() => {
      const n = this.paint(r);
      this.ctx.globalAlpha = n.alpha ?? 1, this.ctx.beginPath(), this.ctx.moveTo(t, e), this.ctx.lineTo(s, i), this.stroke({ ...n, stroke: n.stroke ?? n.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  /** A line with an arrowhead at its far end. `head` is the head's length in logical pixels. */
  arrow(t, e, s, i, r, n = 6) {
    const a = this.paint(r), h = a.stroke ?? a.fill ?? 15, c = Math.hypot(s - t, i - e);
    if (!(c > 0)) return this;
    const d = (s - t) / c, l = (i - e) / c, u = Math.min(n, c), f = s - d * u, p = i - l * u, g = u * 0.5;
    return this.line(t, e, f, p, { ...r, stroke: h, fill: void 0, cap: r?.cap ?? "butt" }), this.polygon(
      [{ x: s, y: i }, { x: f - l * g, y: p + d * g }, { x: f + l * g, y: p - d * g }],
      { fill: h, alpha: a.alpha }
    );
  }
  /** Crisp single-pixel horizontal rule. Snapped so it never lands between pixels. */
  hline(t, e, s, i = 15, r = 1) {
    return this.rect({ x: Math.min(t, e), y: Math.round(s), width: Math.abs(e - t), height: r }, { fill: i });
  }
  /** Crisp single-pixel vertical rule. */
  vline(t, e, s, i = 15, r = 1) {
    return this.rect({ x: Math.round(t), y: Math.min(e, s), width: r, height: Math.abs(s - e) }, { fill: i });
  }
  polyline(t, e) {
    return t.length < 2 ? this : this.scoped(() => {
      const s = this.paint(e);
      this.ctx.globalAlpha = s.alpha ?? 1, this.ctx.beginPath(), this.ctx.moveTo(t[0].x, t[0].y);
      for (let i = 1; i < t.length; i++) this.ctx.lineTo(t[i].x, t[i].y);
      this.stroke({ ...s, stroke: s.stroke ?? s.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  polygon(t, e) {
    return t.length < 2 ? this : this.scoped(() => {
      this.ctx.beginPath(), this.ctx.moveTo(t[0].x, t[0].y);
      for (let s = 1; s < t.length; s++) this.ctx.lineTo(t[s].x, t[s].y);
      this.ctx.closePath(), this.fillAndStroke(this.paint(e, 15));
    });
  }
  /** Regular n-gon. `rotation` 0 puts a vertex at the top. */
  regularPolygon(t, e, s, i, r = 0, n) {
    const a = [];
    for (let h = 0; h < i; h++) {
      const c = r - Math.PI / 2 + h * Math.PI * 2 / i;
      a.push({ x: t + Math.cos(c) * s, y: e + Math.sin(c) * s });
    }
    return this.polygon(a, n);
  }
  star(t, e, s, i, r = 5, n = 0, a) {
    const h = [];
    for (let c = 0; c < r * 2; c++) {
      const d = c % 2 === 0 ? s : i, l = n - Math.PI / 2 + c * Math.PI / r;
      h.push({ x: t + Math.cos(l) * d, y: e + Math.sin(l) * d });
    }
    return this.polygon(h, a);
  }
  /** Stroked arc. Angles in radians, 0 = east. */
  arc(t, e, s, i, r, n) {
    return this.scoped(() => {
      const a = this.paint(n);
      this.ctx.globalAlpha = a.alpha ?? 1, this.ctx.beginPath(), this.ctx.arc(t, e, Math.max(0, s), i, r), this.stroke({ ...a, stroke: a.stroke ?? a.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  /** Filled pie slice. */
  sector(t, e, s, i, r, n) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.moveTo(t, e), this.ctx.arc(t, e, Math.max(0, s), i, r), this.ctx.closePath(), this.fillAndStroke(this.paint(n, 15));
    });
  }
  /** Filled annulus segment — a donut slice. */
  ring(t, e, s, i, r = 0, n = Math.PI * 2, a) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.arc(t, e, Math.max(0, s), r, n), this.ctx.arc(t, e, Math.max(0, Math.min(i, s)), n, r, !0), this.ctx.closePath(), this.fillAndStroke(this.paint(a, 15));
    });
  }
  quad(t, e, s, i, r, n, a) {
    return this.scoped(() => {
      const h = this.paint(a);
      this.ctx.globalAlpha = h.alpha ?? 1, this.ctx.beginPath(), this.ctx.moveTo(t, e), this.ctx.quadraticCurveTo(s, i, r, n), this.stroke({ ...h, stroke: h.stroke ?? h.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  bezier(t, e, s, i, r, n, a, h, c) {
    return this.scoped(() => {
      const d = this.paint(c);
      this.ctx.globalAlpha = d.alpha ?? 1, this.ctx.beginPath(), this.ctx.moveTo(t, e), this.ctx.bezierCurveTo(s, i, r, n, a, h), this.stroke({ ...d, stroke: d.stroke ?? d.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  /** Draw a path, optionally translated and scaled. */
  path(t, e = 0, s = 0, i = 1, r) {
    return this.scoped(() => {
      t.apply(this.ctx, e, s, i), this.fillAndStroke(this.paint(r, 15));
    });
  }
  /** Smooth curve through a set of points (Catmull-Rom converted to beziers). */
  spline(t, e, s = 0.5) {
    return t.length < 3 ? this.polyline(t, e) : this.scoped(() => {
      const i = this.paint(e);
      this.ctx.globalAlpha = i.alpha ?? 1, this.ctx.beginPath(), this.ctx.moveTo(t[0].x, t[0].y);
      for (let r = 0; r < t.length - 1; r++) {
        const n = t[r - 1] ?? t[r], a = t[r], h = t[r + 1], c = t[r + 2] ?? h;
        this.ctx.bezierCurveTo(
          a.x + (h.x - n.x) / 6 * s * 2,
          a.y + (h.y - n.y) / 6 * s * 2,
          h.x - (c.x - a.x) / 6 * s * 2,
          h.y - (c.y - a.y) / 6 * s * 2,
          h.x,
          h.y
        );
      }
      this.stroke({ ...i, stroke: i.stroke ?? i.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  // ── tone: gradients, dither, patterns ────────────────────────────────────
  /**
   * Dithered linear gradient. Canvas gradients band badly once you quantize to
   * 16 levels, so this computes the ramp per logical pixel and applies an
   * ordered dither. It is the difference between a ramp and a staircase.
   */
  gradient(t, e, s, i = Math.PI / 2) {
    if (!(t.width > 0) || !(t.height > 0)) return this;
    const r = Math.max(1, Math.ceil(t.width)), n = Math.max(1, Math.ceil(t.height)), a = new Uint8Array(r * n), h = Math.cos(i), c = Math.sin(i), d = Math.abs(h) * r + Math.abs(c) * n || 1, l = h < 0 ? r : 0, u = c < 0 ? n : 0;
    for (let f = 0; f < n; f++)
      for (let p = 0; p < r; p++) {
        const g = ((p - l) * h + (f - u) * c) / d;
        a[f * r + p] = z(p, f, e + (s - e) * Math.abs(g));
      }
    return this.blit(a, r, n, t.x, t.y);
  }
  /** Dithered radial gradient, bright at the centre by default. */
  radialGradient(t, e, s, i, r) {
    const n = Math.ceil(s * 2);
    if (!(n > 0)) return this;
    const a = new Uint8Array(n * n);
    for (let h = 0; h < n; h++)
      for (let c = 0; c < n; c++) {
        const d = Math.hypot(c - s, h - s) / s;
        a[h * n + c] = z(c, h, i + (r - i) * Math.min(1, d));
      }
    return this.blit(a, n, n, t - s, e - s);
  }
  /** Fill an area with a fractional gray level using ordered dithering. */
  ditherRect(t, e) {
    if (!(t.width > 0) || !(t.height > 0)) return this;
    const s = Math.max(1, Math.ceil(t.width)), i = Math.max(1, Math.ceil(t.height)), r = new Uint8Array(s * i);
    for (let n = 0; n < i; n++)
      for (let a = 0; a < s; a++) r[n * s + a] = z(a, n, e);
    return this.blit(r, s, i, t.x, t.y);
  }
  /** Diagonal hatching. `angle` in radians, `spacing` in logical pixels. */
  hatch(t, e = 4, s = 6, i = Math.PI / 4, r = 1) {
    return e > 0 ? this.scoped((n) => {
      n.clipRect(t);
      const a = Math.hypot(t.width, t.height), h = Math.cos(i) * a, c = Math.sin(i) * a, d = -Math.sin(i), l = Math.cos(i), u = t.x + t.width / 2, f = t.y + t.height / 2, p = Math.ceil(a / e);
      for (let g = -p; g <= p; g++) {
        const y = u + d * g * e, m = f + l * g * e;
        n.line(y - h / 2, m - c / 2, y + h / 2, m + c / 2, { stroke: s, width: r, cap: "butt" });
      }
    }) : this;
  }
  /** Regular dot field. Good for backgrounds that need texture without weight. */
  dots(t, e = 6, s = 4, i = 0.6) {
    return e > 0 ? this.scoped((r) => {
      r.clipRect(t);
      for (let n = t.y + e / 2; n < t.y + t.height; n += e)
        for (let a = t.x + e / 2; a < t.x + t.width; a += e)
          r.circle(a, n, i, { fill: s });
    }) : this;
  }
  /** Grid lines. Useful as a chart backdrop or a design overlay. */
  gridLines(t, e, s = e, i = 3) {
    return !(e > 0) || !(s > 0) ? this : this.scoped((r) => {
      r.clipRect(t);
      for (let n = t.x; n <= t.x + t.width; n += e) r.vline(n, t.y, t.y + t.height, i);
      for (let n = t.y; n <= t.y + t.height; n += s) r.hline(t.x, t.x + t.width, n, i);
    });
  }
  /** Copy a level buffer straight onto the surface, nearest-neighbour. */
  blit(t, e, s, i, r) {
    if (!(e > 0) || !(s > 0)) return this;
    if (t.length < e * s)
      throw new Error(`Glyph: blit needs ${e * s} pixels for ${e}×${s}, got ${t.length}.`);
    const n = this.getScratch(e, s), a = n.getContext("2d"), h = a.createImageData(e, s);
    return h.data.set(Mt(t)), a.putImageData(h, 0, 0), this.scoped(() => {
      this.ctx.imageSmoothingEnabled = !1, this.ctx.drawImage(n, Math.round(i), Math.round(r), e, s);
    });
  }
  /**
   * Draw a photograph, map tile, album cover — anything with more tones than
   * the display has — reduced to 16 levels with dithering.
   *
   * The source must be readable: an image from another origin needs CORS
   * headers and `crossOrigin = "anonymous"`, or the browser will refuse to hand
   * its pixels back.
   */
  image(t, e, s = {}) {
    const i = Math.round(e.width), r = Math.round(e.height);
    if (!(i > 0) || !(r > 0)) return this;
    const n = t, a = (x) => typeof x == "number" ? x : 0, h = a(n.naturalWidth) || a(n.videoWidth) || a(n.displayWidth) || a(n.width), c = a(n.naturalHeight) || a(n.videoHeight) || a(n.displayHeight) || a(n.height);
    if (!(h > 0) || !(c > 0)) return this;
    const l = this.getScratch(i, r).getContext("2d", { willReadFrequently: !0 });
    if (!l) throw new Error("Glyph: Canvas 2D unavailable for image conversion.");
    l.fillStyle = "#000", l.fillRect(0, 0, i, r), l.imageSmoothingEnabled = !0, l.imageSmoothingQuality = "high";
    const u = s.fit ?? "cover";
    if (u === "fill")
      l.drawImage(t, 0, 0, i, r);
    else {
      const x = u === "cover" ? Math.max(i / h, r / c) : Math.min(i / h, r / c), b = h * x, w = c * x;
      l.drawImage(t, (i - b) / 2, (r - w) / 2, b, w);
    }
    let f;
    try {
      f = l.getImageData(0, 0, i, r).data;
    } catch (x) {
      throw new Error(
        `Glyph: the image's pixels cannot be read — it was loaded from another origin without CORS. Set crossOrigin = "anonymous" and serve it with Access-Control-Allow-Origin. (${x instanceof Error ? x.message : x})`
      );
    }
    const p = Number.isFinite(s.brightness) ? s.brightness : 1, g = Number.isFinite(s.contrast) ? s.contrast : 1, y = s.gamma !== void 0 && s.gamma > 0 ? s.gamma : 1, m = A(s.maxLevel ?? 15), v = s.dither ?? "ordered", T = new Float32Array(i * r);
    for (let x = 0, b = 0; x < T.length; x++, b += 4) {
      let w = (0.2126 * f[b] + 0.7152 * f[b + 1] + 0.0722 * f[b + 2]) / 255;
      w = (w - 0.5) * g + 0.5, w *= p, w = w <= 0 ? 0 : w >= 1 ? 1 : y === 1 ? w : Math.pow(w, 1 / y), T[x] = (s.invert ? 1 - w : w) * m;
    }
    const $ = new Uint8Array(i * r);
    if (v === "diffusion")
      for (let x = 0; x < r; x++) {
        const b = (x & 1) === 0;
        for (let w = 0; w < i; w++) {
          const k = b ? w : i - 1 - w, M = x * i + k, E = T[M], G = E <= 0 ? 0 : E >= m ? m : Math.round(E);
          $[M] = G;
          const I = E - G, O = b ? 1 : -1, D = k + O;
          if (D >= 0 && D < i && (T[M + O] += I * (7 / 16)), x + 1 < r) {
            const W = M + i, st = k - O;
            st >= 0 && st < i && (T[W - O] += I * (3 / 16)), T[W] += I * (5 / 16), D >= 0 && D < i && (T[W + O] += I * (1 / 16));
          }
        }
      }
    else if (v === "none")
      for (let x = 0; x < $.length; x++) $[x] = A(T[x]);
    else
      for (let x = 0; x < r; x++)
        for (let b = 0; b < i; b++) $[x * i + b] = Math.min(m, z(b, x, T[x * i + b]));
    return s.radius === void 0 ? this.blit($, i, r, e.x, e.y) : this.scoped((x) => {
      x.clipRound({ x: Math.round(e.x), y: Math.round(e.y), width: i, height: r }, s.radius), x.blit($, i, r, e.x, e.y);
    });
  }
  /** Compose another raster onto this one. */
  drawRaster(t, e = 0, s = 0, i = 1, r = "over") {
    return this.scoped(() => {
      this.ctx.globalAlpha = F(i), this.ctx.globalCompositeOperation = r === "add" ? "lighter" : "source-over", this.ctx.imageSmoothingEnabled = !0, this.ctx.drawImage(t.element, e, s, t.width, t.height);
    });
  }
  /**
   * Compose part of another raster onto this one, stretched or shrunk to fit:
   * the `from` rect of `other` lands in the `to` rect here. This is how a
   * picture of something is zoomed, cropped or flown across the screen without
   * drawing the thing again.
   */
  drawRasterRect(t, e, s, i = 1, r = "over") {
    return !(e.width > 0) || !(e.height > 0) || !(s.width > 0) || !(s.height > 0) ? this : this.scoped(() => {
      const n = t.scale;
      this.ctx.globalAlpha = F(i), this.ctx.globalCompositeOperation = r === "add" ? "lighter" : "source-over", this.ctx.imageSmoothingEnabled = !0, this.ctx.imageSmoothingQuality = "high", this.ctx.drawImage(
        t.element,
        e.x * n,
        e.y * n,
        e.width * n,
        e.height * n,
        s.x,
        s.y,
        s.width,
        s.height
      );
    });
  }
  /**
   * Draw several things as one, at reduced strength.
   *
   * Passing `alpha` to each primitive is not the same: where two of them
   * overlap you would see both, and a faded panel would show its own border
   * through its own text. Here everything `draw` does goes onto a spare layer
   * first and the layer is laid over the surface once, so a component fades as
   * a single object — including the area it knocks out underneath itself.
   *
   * Transforms and clips in force when you call this apply to the group. At
   * full strength no layer is used at all and the result is exactly what
   * drawing directly would give, so an animation that ends at 1 ends on the
   * same pixels as a screen that never animated.
   *
   * The contrast lint does not look inside a group: something half-faded is
   * low-contrast on purpose.
   */
  group(t, e, s = "over") {
    const i = F(t);
    if (i <= 0) return this;
    if (i >= 1 && s === "over") return this.scoped((n) => e(n));
    const r = this.borrow();
    try {
      r.erase(), r.ctx.save(), r.ctx.setTransform(this.ctx.getTransform());
      try {
        e(r);
      } finally {
        r.ctx.restore();
      }
      this.ctx.save(), this.ctx.setTransform(1, 0, 0, 1, 0, 0), this.ctx.globalAlpha = i, this.ctx.globalCompositeOperation = s === "add" ? "lighter" : "source-over", this.ctx.imageSmoothingEnabled = !1, this.ctx.drawImage(r.canvas, 0, 0), this.ctx.restore();
    } finally {
      this.pool.free.push(r);
    }
    return this;
  }
  /**
   * Draw onto a spare layer, then do something with the picture — for when a
   * group needs more than opacity: stretching it, cropping it, laying it down
   * twice. `draw` works in this raster's own logical coordinates, without any
   * transform or clip currently in force; `use` gets the finished layer. The
   * layer goes back to the pool when `use` returns, so do not keep it.
   */
  withLayer(t, e) {
    const s = this.borrow();
    try {
      s.erase(), s.scoped((i) => t(i)), e(s);
    } finally {
      this.pool.free.push(s);
    }
    return this;
  }
  /**
   * Lay another raster over this one through a dither screen: `amount` of its
   * pixels, 0..1, picked by an ordered pattern, the rest left as they are.
   *
   * A dissolve made the way this display makes everything else. No pixel is
   * ever a blend of the two pictures, so nothing goes soft on the way across.
   * `cell` is the size of one dot of the screen in logical pixels.
   */
  drawRasterDithered(t, e, s = 2) {
    const i = F(e);
    if (i <= 0) return this;
    if (i >= 1) return this.drawRaster(t);
    const r = Math.max(1, Math.round(s)) * this.scale, n = Math.max(1, Math.round(i * 64)), a = this.ditherTile(r, n), h = this.borrow();
    try {
      const c = h.ctx;
      c.save(), c.setTransform(1, 0, 0, 1, 0, 0), c.globalAlpha = 1, c.globalCompositeOperation = "copy", c.fillStyle = c.createPattern(a, "repeat") ?? "#fff", c.fillRect(0, 0, h.canvas.width, h.canvas.height), c.globalCompositeOperation = "source-in", c.imageSmoothingEnabled = !1, c.drawImage(t.canvas, 0, 0, h.canvas.width, h.canvas.height), c.restore(), this.ctx.save(), this.ctx.setTransform(1, 0, 0, 1, 0, 0), this.ctx.globalAlpha = 1, this.ctx.globalCompositeOperation = "source-over", this.ctx.imageSmoothingEnabled = !1, this.ctx.drawImage(h.canvas, 0, 0), this.ctx.restore();
    } finally {
      this.pool.free.push(h);
    }
    return this;
  }
  /** One repeat of an 8×8 ordered screen with `step` of its 64 dots set. */
  ditherTile(t, e) {
    const s = `${t}:${e}`, i = this.ditherTiles.get(s);
    if (i) return i;
    const r = this.makeCanvas(t * 8, t * 8);
    r.width = t * 8, r.height = t * 8;
    const n = r.getContext("2d");
    if (!n) throw new Error("Glyph: Canvas 2D unavailable for a dither screen.");
    n.fillStyle = "#fff";
    for (let a = 0; a < 8; a++)
      for (let h = 0; h < 8; h++)
        Et[a * 8 + h] < e && n.fillRect(h * t, a * t, t, t);
    return this.ditherTiles.set(s, r), r;
  }
  /**
   * Take a spare transparent layer the size of this raster. It draws the way
   * this raster does at the moment it is borrowed, whatever it was used for
   * last: same surface style, same font, same style observer.
   */
  borrow() {
    const t = this.pool ??= { free: [], all: [] };
    let e = t.free.pop();
    return e || (e = new H({
      width: this.width,
      height: this.height,
      supersample: this.scale,
      createCanvas: this.makeCanvas,
      transparent: !0
    }), e.pool = t, e.ownsPool = !1, t.all.push(e)), e.surface = this.surface, e.brightness = this.brightness, (e.fontSet !== this.fontSet || e.fontMode !== this.fontMode) && e.useFont(this.fontSet, this.fontMode), e.styleObserver = this.styleObserver, e;
  }
  /**
   * An offscreen raster with the same supersampling — for layers and masks.
   * Inherits surface style, brightness and the installed font, so a layer draws
   * the same way the surface that produced it does.
   */
  layer(t = this.width, e = this.height, s = {}) {
    const i = new H({
      width: t,
      height: e,
      supersample: this.scale,
      background: s.transparent ? void 0 : 0,
      transparent: s.transparent,
      createCanvas: this.makeCanvas,
      surface: this.surface,
      brightness: this.brightness
    });
    return this.fontSet && i.useFont(this.fontSet, this.fontMode), t === this.width && e === this.height && (i.pool = this.pool ??= { free: [], all: [] }, i.ownsPool = !1), i;
  }
  getScratch(t, e) {
    return this.scratch || (this.scratch = this.makeCanvas(t, e)), (this.scratch.width !== t || this.scratch.height !== e) && (this.scratch.width = t, this.scratch.height = e), this.scratch;
  }
  get element() {
    return this.canvas;
  }
  /** Release cached canvases. The raster is unusable afterwards. */
  dispose() {
    if (this.pool && this.ownsPool) {
      for (const t of this.pool.all) t.dispose();
      this.pool.all.length = 0, this.pool.free.length = 0;
    }
    this.pool = null;
    for (const t of this.ditherTiles.values())
      t.width = 0, t.height = 0;
    this.ditherTiles.clear(), this.scratch && (this.scratch.width = 0, this.scratch.height = 0), this.scratch = null, this.fontSet = null, this.canvas.width = 0, this.canvas.height = 0;
  }
  // ── text ─────────────────────────────────────────────────────────────────
  /** Cap height of the style, useful for optical vertical centring. */
  capHeight(t = {}) {
    this.styleObserver?.(t);
    const e = this.faceFor(t);
    if (e) return e.capHeight;
    this.ctx.save(), this.ctx.font = R(t);
    const s = this.ctx.measureText("H");
    return this.ctx.restore(), s.actualBoundingBoxAscent || (t.size ?? 16) * 0.72;
  }
  /**
   * How far below the `y` you pass to `text()` the baseline falls, for a given
   * vertical alignment.
   *
   * Together with `capHeight` this says exactly where the ink of a line of
   * capitals or digits will land — which the style's `leading` does not. A
   * tight leading shifts the letters within their line box, so "middle" is the
   * middle of that box and not of the glyphs. Anything that has to clip text
   * closely, or centre it by eye, wants this number.
   */
  baselineOffset(t = {}, e = "top") {
    this.styleObserver?.(t);
    const s = this.faceFor(t);
    if (s) {
      const n = t.leading ?? s.lineHeight;
      return s.ascent - (e === "top" ? 0 : e === "bottom" ? n : n / 2);
    }
    this.ctx.save(), this.ctx.font = R(t), this.ctx.textBaseline = "alphabetic";
    const i = this.ctx.measureText("H").actualBoundingBoxAscent || (t.size ?? 16) * 0.72;
    this.ctx.textBaseline = e === "top" ? "top" : e === "bottom" ? "bottom" : "middle";
    const r = this.ctx.measureText("H").actualBoundingBoxAscent;
    return this.ctx.restore(), i - r;
  }
  /**
   * Draw a single line of text.
   * `x` is interpreted according to `hAlign`, `y` according to `vAlign`.
   */
  text(t, e, s, i = {}, r = 15, n = "left", a = "top") {
    this.styleObserver?.(i);
    const h = U(t, i);
    if (h === "") return this;
    this.lintRecords && this.lintText(h, e, s, r);
    const c = this.faceFor(i);
    return c ? this.drawBitmapText(c, h, e, s, i, r, n, a) : this.scoped(() => {
      if (this.ctx.fillStyle = L(r), this.ctx.font = R(i), this.ctx.textBaseline = a === "top" ? "top" : a === "bottom" ? "bottom" : "middle", i.tracking) {
        const d = this.measure(h, i);
        let l = n === "left" ? e : n === "right" ? e - d : e - d / 2;
        this.ctx.textAlign = "left";
        for (const u of h)
          this.ctx.fillText(u, l, s), l += this.ctx.measureText(u).width + i.tracking;
      } else
        this.ctx.textAlign = n === "center" ? "center" : n === "right" ? "right" : "left", this.ctx.fillText(h, e, s);
    });
  }
  /**
   * Bitmap text.
   *
   * Glyphs are blitted from a pre-tinted atlas at whole logical pixels, so the
   * coverage committed to the repository is the coverage on the glasses — no
   * host font stack, no subpixel positioning, no drift between machines.
   */
  drawBitmapText(t, e, s, i, r, n, a, h) {
    const c = r.tracking ?? 0, d = t.measure(e, c), l = r.leading ?? t.lineHeight, u = a === "left" ? s : a === "right" ? s - d : s - d / 2, p = (h === "top" ? i : h === "bottom" ? i - l : i - l / 2) + t.ascent, g = t.tintedAtlas(A(n), this.makeCanvas);
    return this.scoped(() => {
      this.ctx.imageSmoothingEnabled = !1;
      let y = u;
      for (const m of e) {
        const v = t.face.glyphs[m];
        if (!v) {
          y += t.face.fallbackAdvance + c;
          continue;
        }
        const [T, $, x, b, w, k, M] = v;
        x > 0 && b > 0 && this.ctx.drawImage(
          g,
          T,
          $,
          x,
          b,
          Math.round(y + w),
          Math.round(p - k),
          x,
          b
        ), y += M + c;
      }
    });
  }
  /**
   * Draw text into a box, with wrapping, alignment and ellipsis.
   * Returns the height actually consumed, so callers can flow content.
   */
  textBox(t, e, s = {}, i = 15, r = {}) {
    const n = r.hAlign ?? "left", a = r.vAlign ?? "top", h = vt(s), c = r.maxLines ?? Math.max(1, Math.floor(e.height / h)), d = r.wrap === !1 ? [$t(this.measure, t, s, e.width)] : St(this.measure, t, s, e.width, c), l = d.length * h, u = a === "top" ? e.y : a === "bottom" ? e.y + e.height - l : e.y + (e.height - l) / 2, f = n === "left" ? e.x : n === "right" ? e.x + e.width : e.x + e.width / 2;
    return d.forEach((p, g) => {
      this.text(p, f, u + g * h + h / 2, s, i, n, "middle");
    }), l;
  }
  // ── resolve ──────────────────────────────────────────────────────────────
  /**
   * Resolve the supersampled canvas to one byte per pixel at 16 levels.
   * This is the only place the device pixel grid exists.
   *
   * The average is a straight mean of the encoded bytes, deliberately. Every
   * value on this canvas is `level * 17` — a linear encoding of a level, not an
   * sRGB colour — and the panel's output is linear in level, so the arithmetic
   * mean *is* the physically correct one. "Fixing" this with a gamma curve is a
   * plausible-sounding way to make every antialiased edge slightly wrong.
   *
   * Only the red channel is read: everything drawn here is gray by construction.
   */
  toLevels(t) {
    const e = this.scale, s = this.ctx.getImageData(0, 0, this.width * e, this.height * e).data, i = t && t.length === this.width * this.height ? t : new Uint8Array(this.width * this.height), r = e * e, n = this.width * e * 4, a = this.brightness / (r * 17);
    if (this.transparent) {
      for (let h = 0; h < this.height; h++) {
        const c = h * this.width;
        for (let d = 0; d < this.width; d++) {
          let l = 0;
          for (let u = 0; u < e; u++) {
            let f = (h * e + u) * n + d * e * 4;
            for (let p = 0; p < e; p++, f += 4) l += s[f] * s[f + 3] / 255;
          }
          i[c + d] = A(l * a);
        }
      }
      return i;
    }
    for (let h = 0; h < this.height; h++) {
      const c = h * this.width;
      for (let d = 0; d < this.width; d++) {
        let l = 0;
        for (let u = 0; u < e; u++) {
          let f = (h * e + u) * n + d * e * 4;
          for (let p = 0; p < e; p++, f += 4) l += s[f];
        }
        i[c + d] = A(l * a);
      }
    }
    return i;
  }
}
const V = 4, Q = 12, It = 5, Pt = 65536 + Q - 1, nt = 6, Ct = new Uint16Array(8192), Lt = new Int32Array(4096);
function N(o, t) {
  return o[t] | o[t + 1] << 8 | o[t + 2] << 16 | o[t + 3] << 24;
}
function mt(o, t) {
  const e = o.length;
  let s = 0, i = 0;
  const r = (h) => {
    let c = h - 15;
    for (; c >= 255; )
      t && (t[s] = 255), s++, c -= 255;
    t && (t[s] = c), s++;
  };
  if (e > Q) {
    const h = e < Pt, c = h ? Ct : Lt, d = h ? 19 : 20;
    c.fill(0);
    const l = (m) => Math.imul(N(o, m), -1640531535) >>> d, u = (m, v) => !h && m + 65535 < v, f = e - Q + 1, p = e - It;
    c[l(0)] = 0;
    let g = 1, y = l(g);
    t: for (; ; ) {
      let m = 0, v = g, T = 1, $ = 1 << nt;
      for (; ; ) {
        const k = y, M = c[k];
        if (g = v, v += T, T = $++ >> nt, v > f) break t;
        if (y = l(v), c[k] = g, !u(M, g) && N(o, M) === N(o, g)) {
          m = M;
          break;
        }
      }
      for (; g > i && m > 0 && o[g - 1] === o[m - 1]; )
        g--, m--;
      const x = g - i;
      let b = s++, w = Math.min(x, 15) << 4;
      for (x >= 15 && r(x), t && t.set(o.subarray(i, g), s), s += x; ; ) {
        const k = g - m;
        t && (t[s] = k & 255, t[s + 1] = k >>> 8), s += 2;
        let M = V;
        for (; g + M < p && o[m + M] === o[g + M]; ) M++;
        g += M;
        const E = M - V;
        if (w |= Math.min(E, 15), t && (t[b] = w), E >= 15 && r(E), i = g, g >= f) break t;
        c[l(g - 2)] = g - 2;
        const G = l(g), I = c[G];
        if (c[G] = g, u(I, g) || N(o, I) !== N(o, g)) break;
        m = I, b = s++, w = 0;
      }
      y = l(++g);
    }
  }
  const n = e - i, a = s++;
  return t && (t[a] = Math.min(n, 15) << 4), n >= 15 && r(n), t && t.set(o.subarray(i), s), s + n;
}
function oe(o) {
  const t = new Uint8Array(o.length + (o.length / 255 | 0) + 16);
  return t.subarray(0, mt(o, t));
}
function Z(o) {
  return mt(o, null);
}
function ae(o, t) {
  const e = new Uint8Array(t);
  let s = 0, i = 0;
  for (; s < o.length; ) {
    const r = o[s++];
    let n = r >> 4;
    if (n === 15) {
      let c;
      do
        c = o[s++], n += c;
      while (c === 255);
    }
    if (e.set(o.subarray(s, s + n), i), s += n, i += n, s >= o.length) break;
    const a = o[s] | o[s + 1] << 8;
    s += 2;
    let h = (r & 15) + V;
    if ((r & 15) === 15) {
      let c;
      do
        c = o[s++], h += c;
      while (c === 255);
    }
    if (a === 0 || a > i) throw new Error("Glyph: corrupt LZ4 block.");
    for (let c = i - a, d = i + h; i < d; ) e[i++] = e[c++];
  }
  return e;
}
let q = new Uint8Array(0);
function Bt(o, t, e) {
  const s = t >> 1, i = s * e;
  q.length < i && (q = new Uint8Array(i));
  const r = q;
  r.set(o.subarray(0, i));
  const n = (h, c) => {
    let d = -1, l = 1, u = 0;
    for (; u < s; ) {
      if (r[h + u] !== r[c + u]) {
        u++;
        continue;
      }
      const f = u;
      for (; u < s && r[h + u] === r[c + u]; ) u++;
      if (u - f < 12) continue;
      let p = -1, g = 0, y = f > 0 ? r[h + f - 1] & 15 : -1;
      for (let m = f * 2; m < u * 2; m++) {
        const v = (m & 1) === 0 ? r[h + (m >> 1)] >> 4 : r[h + (m >> 1)] & 15;
        v !== y && v !== 0 && y !== -1 && (p < 0 && (p = m), g++), y = v;
      }
      g > l && (l = g, d = p);
    }
    return d < 0 ? 0 : l * 65536 + d;
  };
  let a = 0;
  for (let h = 0; h < e; h++) {
    const c = h * s, d = h > 0 ? n(c, c - s) : 0, l = h + 1 < e ? n(c, c + s) : 0, u = Math.max(d, l);
    if (u > 0) {
      const f = u & 65535, p = c + (f >> 1), g = (f & 1) === 0 ? r[p] >> 4 : r[p] & 15, y = g >= 2 ? g - 1 : g + 1;
      o[p] = (f & 1) === 0 ? o[p] & 15 | y << 4 : o[p] & 240 | y, a++;
    }
  }
  return a;
}
const J = {
  g2: {
    name: "g2",
    note: "G2 as measured: 150 ms an update, plus compressed pixels at 7 KB/s",
    imageMs: 150,
    pixelMs: 7e-4,
    bytesPerSecond: 7e3,
    textMs: 60,
    textPixelMs: 4e-4,
    rebuildMs: 120,
    inputMs: 30,
    wire: "lz4"
  },
  slow: {
    name: "slow",
    note: "A bad day: phone in a bag, a crowded band — 240 ms an update, 4.5 KB/s",
    imageMs: 240,
    pixelMs: 1e-3,
    bytesPerSecond: 4500,
    textMs: 105,
    textPixelMs: 6e-4,
    rebuildMs: 200,
    inputMs: 45,
    wire: "lz4"
  },
  fast: {
    name: "fast",
    note: "What a quicker pipeline would give: the 100 ms floor, 16 KB/s",
    imageMs: 100,
    pixelMs: 4e-4,
    bytesPerSecond: 16e3,
    textMs: 40,
    textPixelMs: 25e-5,
    rebuildMs: 80,
    inputMs: 20,
    wire: "lz4"
  },
  none: {
    name: "none",
    note: "No link at all: the browser preview, the Even Hub simulator",
    imageMs: 0,
    pixelMs: 0,
    bytesPerSecond: 1 / 0,
    textMs: 0,
    textPixelMs: 0,
    rebuildMs: 0,
    inputMs: 0,
    wire: "lz4"
  }
};
function Rt(o, t) {
  return o.wire === "raw" ? t.length : Z(t);
}
function Gt(o, t, e) {
  const s = Number.isFinite(o.bytesPerSecond) && o.bytesPerSecond > 0 ? t / o.bytesPerSecond * 1e3 : 0;
  return o.imageMs + e * o.pixelMs + s;
}
function ce(o) {
  let t = 0;
  for (const e of o) {
    const s = e.codePointAt(0) ?? 0;
    t += s < 128 ? 1 : s < 2048 ? 2 : s < 65536 ? 3 : 4;
  }
  return t;
}
function Ot(o, t) {
  return o.textMs + Math.max(0, t) * o.textPixelMs;
}
function le(o) {
  return o.rebuildMs;
}
function de(o, t) {
  return Gt(o, Rt(o, t.pixels), t.rect.width * t.rect.height);
}
class Nt {
  prior;
  decay;
  // Recent updates, weighted towards the newest.
  sw = 0;
  sx = 0;
  sy = 0;
  sxx = 0;
  sxy = 0;
  // Measured time against time expected from the current shape.
  took = 0;
  expected = 0;
  /** The shape being scaled: a fixed cost and a cost per byte. */
  shapeFixed = 0;
  shapePerByte = 0;
  fixed = 0;
  /** Milliseconds per byte. */
  perByte = 0;
  count = 0;
  constructor(t = J.g2, e = {}) {
    this.prior = t, this.decay = 1 - 1 / Math.max(2, e.memory ?? 12), this.reset();
  }
  /** Forget everything measured and go back to the prior. */
  reset() {
    this.sw = this.sx = this.sy = this.sxx = this.sxy = 0, this.count = 0, this.fixed = this.shapeFixed = this.prior.imageMs + this.prior.pixelMs * 2e4, this.perByte = this.shapePerByte = Number.isFinite(this.prior.bytesPerSecond) && this.prior.bytesPerSecond > 0 ? 1e3 / this.prior.bytesPerSecond : 0, this.took = this.expected = (this.shapeFixed + this.shapePerByte * 500) / 2;
  }
  /** How many real updates have been observed. */
  get samples() {
    return this.count;
  }
  /** One finished image update: its size on the wire and how long it took. */
  observe(t, e) {
    if (!(e >= 0) || !(t >= 0)) return;
    const s = Math.min(e, Math.max(1, this.predict(t)) * 4), i = this.decay;
    this.sw = this.sw * i + 1, this.sx = this.sx * i + t, this.sy = this.sy * i + s, this.sxx = this.sxx * i + t * t, this.sxy = this.sxy * i + t * s, this.took = this.took * i + s, this.expected = this.expected * i + this.shapeFixed + this.shapePerByte * t, this.count++;
    const r = this.sw * this.sxx - this.sx * this.sx;
    if (this.count >= 6 && r > this.sw * this.sw * 300 * 300) {
      const a = (this.sw * this.sxy - this.sx * this.sy) / r, h = (this.sy - a * this.sx) / this.sw;
      if (a >= 0 && h >= 0) {
        this.fixed = this.shapeFixed = Math.min(5e3, h), this.perByte = this.shapePerByte = Math.min(2, a), this.took = this.expected = this.sw * (this.fixed + this.perByte * (this.sx / this.sw));
        return;
      }
    }
    const n = this.expected > 0 ? this.took / this.expected : 1;
    this.fixed = Math.min(5e3, this.shapeFixed * n), this.perByte = Math.min(2, this.shapePerByte * n);
  }
  /** Expected milliseconds for an update of this many bytes on the wire. */
  predict(t) {
    return this.fixed + t * this.perByte;
  }
  /** The link as currently understood, in the same shape as the prior. */
  get profile() {
    return {
      ...this.prior,
      name: this.count > 0 ? "measured" : this.prior.name,
      note: this.count > 0 ? `Measured over ${this.count} updates` : this.prior.note,
      imageMs: this.fixed,
      pixelMs: 0,
      bytesPerSecond: this.perByte > 0 ? 1e3 / this.perByte : 1 / 0
    };
  }
}
const ue = {
  linear: [0, 17, 34, 51, 68, 85, 102, 119, 136, 153, 170, 187, 204, 221, 238, 255],
  simulator: [0, 96, 131, 157, 179, 197, 214, 230, 244, 255, 255, 255, 255, 255, 255, 255]
}, tt = 4, rt = 288, ht = 144, B = 20, ot = 7, at = 20, ct = 64, lt = 40;
function C(o, t, e, s, i = {}) {
  return { x: o, y: t, width: e, height: s, ...i };
}
function j(o, t, e) {
  const s = t.map((n, a) => ({
    id: 10 + a,
    name: n.name ?? `t${a}`,
    x: n.x,
    y: n.y,
    width: n.width,
    height: n.height,
    zOrder: a + 1,
    ...n.live ? { live: !0 } : {}
  })), i = { name: o, ...e ? { note: e } : {}, tiles: s }, r = _(i);
  if (r.length > 0) throw new Error(`Glyph: invalid layout "${o}":
  ${r.join(`
  `)}`);
  return i;
}
function fe(o, t, e) {
  if ((!t || t.length === 0) && !e) {
    if ((!o.texts || o.texts.length === 0) && !o.list) return o;
    const { texts: h, list: c, ...d } = o;
    return d;
  }
  const { texts: s, list: i, ...r } = o, n = { ...r, ...t && t.length > 0 ? { texts: [...t] } : {}, ...e ? { list: e } : {} }, a = _(n);
  if (a.length > 0) throw new Error(`Glyph: invalid layout "${o.name}":
  ${a.join(`
  `)}`);
  return n;
}
const et = j("quadrants", [
  C(0, 0, 288, 144),
  C(288, 0, 288, 144),
  C(0, 144, 288, 144),
  C(288, 144, 288, 144)
], "288×144 ×4 — the whole screen. Shows anything; a full repaint is four updates."), _t = j("band", [
  C(0, 72, 288, 144),
  C(288, 72, 288, 144)
], "288×144 ×2 — a full-width strip, rows 72 to 216. A full repaint is two updates."), Dt = j("card", [
  C(144, 72, 288, 144, { live: !0 })
], "288×144 ×1 — one card in the centre. Every change is one update."), zt = j("none", [], "no image containers — a page made only of text slots."), ge = {
  quadrants: et,
  band: _t,
  card: Dt,
  none: zt
};
function _(o, t = 576, e = 288) {
  const s = [];
  o.tiles.length > tt && s.push(`${o.tiles.length} tiles exceeds the ${tt}-container limit (the simulator will accept it; the glasses will not).`);
  const i = { id: /* @__PURE__ */ new Set(), name: /* @__PURE__ */ new Set(), z: /* @__PURE__ */ new Set() };
  for (const h of o.tiles) {
    const c = `tile "${h.name}" (${h.x},${h.y} ${h.width}×${h.height})`;
    [h.x, h.y, h.width, h.height].every(Number.isInteger) || s.push(`${c} is not on whole pixels.`), h.width % 2 !== 0 && s.push(`${c} has an odd width; Gray4 packs two pixels per byte.`), (h.x < 0 || h.y < 0 || h.x + h.width > t || h.y + h.height > e) && s.push(`${c} falls outside the ${t}×${e} surface.`), (h.width > rt || h.height > ht) && s.push(`${c} is larger than ${rt}×${ht}, the largest image container the glasses accept.`), (h.width < B || h.height < B) && s.push(`${c} is smaller than ${B}×${B}, the smallest image container the glasses accept.`), (h.name.length === 0 || h.name.length > 16) && s.push(`${c} needs a name of 1 to 16 characters.`), i.id.has(h.id) && s.push(`${c} reuses container id ${h.id}.`), i.name.has(h.name) && s.push(`${c} reuses the name "${h.name}".`), i.z.has(h.zOrder) && s.push(`${c} reuses stacking order ${h.zOrder}.`), i.id.add(h.id), i.name.add(h.name), i.z.add(h.zOrder);
  }
  const r = o.texts ?? [];
  r.length > ot && s.push(`${r.length} text slots exceeds the ${ot} a page has room for.`);
  for (const h of r) {
    const c = `text slot "${h.name}" (${h.x},${h.y} ${h.width}×${h.height})`;
    [h.x, h.y, h.width, h.height].every(Number.isInteger) || s.push(`${c} is not on whole pixels.`), (h.x < 0 || h.y < 0 || h.x + h.width > t || h.y + h.height > e) && s.push(`${c} falls outside the ${t}×${e} surface.`);
    const d = h.border ?? 0, l = h.padding ?? 0;
    (!Number.isInteger(d) || d < 0 || d > 5) && s.push(`${c} has a border of ${d}; the glasses draw 0 to 5.`), (!Number.isInteger(l) || l < 0 || l > 32) && s.push(`${c} has padding of ${l}; the glasses allow 0 to 32.`), h.radius !== void 0 && (h.radius < 0 || h.radius > 10) && s.push(`${c} has a corner radius of ${h.radius}; the glasses draw 0 to 10.`), h.borderColor !== void 0 && (h.borderColor < 0 || h.borderColor > 15) && s.push(`${c} has a border level of ${h.borderColor}; there are 0 to 15.`);
    const u = h.height - 2 * (d + l);
    (h.width - 2 * (d + l) < B || u < 27) && s.push(`${c} is too small to hold a line of text, which is 27 px tall${d + l > 0 ? " — and its box and padding come out of that" : ""}.`), (h.name.length === 0 || h.name.length > 16) && s.push(`${c} needs a name of 1 to 16 characters.`), h.name === "events" && s.push(`${c} uses the name Glyph keeps for the input layer.`), i.name.has(h.name) && s.push(`${c} reuses the name "${h.name}".`), i.name.add(h.name);
  }
  const n = r.filter((h) => h.scroll);
  n.length > 1 && s.push(`${n.length} text slots are set to scroll; the glasses scroll one, the one that takes the page's input.`);
  const a = o.list;
  if (a) {
    const h = `list "${a.name}" (${a.x},${a.y} ${a.width}×${a.height})`;
    n.length > 0 && s.push(`${h} and the scrolling text slot "${n[0].name}" both need the page's input, and only one container gets it.`), [a.x, a.y, a.width, a.height].every(Number.isInteger) || s.push(`${h} is not on whole pixels.`), (a.x < 0 || a.y < 0 || a.x + a.width > t || a.y + a.height > e) && s.push(`${h} falls outside the ${t}×${e} surface.`);
    const c = a.border ?? 0, d = a.padding ?? 0;
    (!Number.isInteger(c) || c < 0 || c > 5) && s.push(`${h} has a border of ${c}; the glasses draw 0 to 5.`), (!Number.isInteger(d) || d < 0 || d > 32) && s.push(`${h} has padding of ${d}; the glasses allow 0 to 32.`), a.radius !== void 0 && (a.radius < 0 || a.radius > 10) && s.push(`${h} has a corner radius of ${a.radius}; the glasses draw 0 to 10.`), a.borderColor !== void 0 && (a.borderColor < 0 || a.borderColor > 15) && s.push(`${h} has a border level of ${a.borderColor}; there are 0 to 15.`);
    const l = { width: a.width - 2 * (c + d), height: a.height - 2 * (c + d) };
    (l.width < B || l.height < lt) && s.push(`${h} is too small to hold a row, which is ${lt} px tall.`), (a.items.length < 1 || a.items.length > at) && s.push(`${h} has ${a.items.length} rows; a list holds 1 to ${at}.`), a.items.forEach((f, p) => {
      (f.length === 0 || f.length > ct) && s.push(`${h}: row ${p} is ${f.length} characters; a row holds 1 to ${ct}.`);
    });
    const u = a.itemWidth;
    u !== void 0 && (!Number.isInteger(u) || u < 0 || u > l.width) && s.push(`${h} has rows ${u} px wide; there is room for 0 (fitted to the words) to ${l.width}.`), (a.name.length === 0 || a.name.length > 16) && s.push(`${h} needs a name of 1 to 16 characters.`), a.name === "events" && s.push(`${h} uses the name Glyph keeps for the input layer.`), i.name.has(a.name) && s.push(`${h} reuses the name "${a.name}".`);
  }
  return s;
}
function S(o, t) {
  if (o === t) return !0;
  if (o.tiles.length !== t.tiles.length) return !1;
  const e = o.texts ?? [], s = t.texts ?? [];
  return e.length !== s.length || !Ft(o.list, t.list) ? !1 : o.tiles.every((i, r) => {
    const n = t.tiles[r];
    return i.id === n.id && i.name === n.name && i.x === n.x && i.y === n.y && i.width === n.width && i.height === n.height && i.zOrder === n.zOrder;
  }) && e.every((i, r) => {
    const n = s[r];
    return i.name === n.name && i.x === n.x && i.y === n.y && i.width === n.width && i.height === n.height && (i.border ?? 0) === (n.border ?? 0) && (i.borderColor ?? 15) === (n.borderColor ?? 15) && (i.radius ?? 0) === (n.radius ?? 0) && (i.padding ?? 0) === (n.padding ?? 0) && (i.scroll ?? !1) === (n.scroll ?? !1);
  });
}
function Ft(o, t) {
  return o === t ? !0 : !o || !t ? !1 : o.name === t.name && o.x === t.x && o.y === t.y && o.width === t.width && o.height === t.height && (o.border ?? 0) === (t.border ?? 0) && (o.borderColor ?? 15) === (t.borderColor ?? 15) && (o.radius ?? 0) === (t.radius ?? 0) && (o.padding ?? 0) === (t.padding ?? 0) && o.itemWidth === t.itemWidth && (o.focusBox ?? !0) === (t.focusBox ?? !0) && o.items.length === t.items.length && o.items.every((e, s) => e === t.items[s]);
}
const dt = /* @__PURE__ */ new Map();
function Ut(o) {
  let t = dt.get(o);
  return t === void 0 && (t = xt(new Uint8Array(o)), dt.set(o, t)), t;
}
class pe {
  hashes = /* @__PURE__ */ new Map();
  /** Tiles whose contents differ from the last call. Records them as seen. */
  changed(t) {
    const e = [];
    for (const s of t)
      this.hashes.get(s.id) !== s.hash && (e.push(s), this.hashes.set(s.id, s.hash));
    return e;
  }
  /** Peek without recording — for a transport that may fail to deliver. */
  peek(t) {
    return t.filter((e) => this.differs(e));
  }
  /** Does this one tile differ from what was last accepted? Records nothing. */
  differs(t) {
    return this.hashes.get(t.id) !== t.hash;
  }
  accept(t) {
    this.hashes.set(t.id, t.hash);
  }
  reject(t) {
    this.hashes.delete(t.id);
  }
  /** Forget everything, so the next comparison reports a full repaint. */
  reset() {
    this.hashes.clear();
  }
}
class xe {
  raster;
  layout;
  levels;
  /** One packed Gray4 buffer per tile, reused between frames. */
  packed = [];
  /** Per tile: 1 where the pixel is visible, or null if nothing is in front of it. */
  masks = [];
  /** 1 where some tile covers the pixel. Built on first use. */
  covered = null;
  /**
   * Whether tiles are marked for the compressor as they are cut (`hintGray4`).
   * On by default. It changes a pixel here and there by one level, in the
   * tiles only: `Frame.pixels` is the picture as it was drawn.
   */
  hints;
  constructor(t = {}) {
    this.hints = t.hints ?? !0, this.raster = new H(t), this.levels = new Uint8Array(this.raster.width * this.raster.height), this.setLayout(t.tileLayout ?? et);
  }
  get width() {
    return this.raster.width;
  }
  get height() {
    return this.raster.height;
  }
  /** The tiling in use. Change it with `setLayout`. */
  get tileLayout() {
    return this.layout;
  }
  /**
   * Tile the surface differently from here on. The glasses have to be told as
   * well — the runtime rebuilds its page when it is handed a frame whose
   * layout is not the one it has.
   */
  setLayout(t) {
    if (t === this.layout) return;
    const e = _(t, this.raster.width, this.raster.height);
    if (e.length > 0)
      throw new Error(`Glyph: invalid tile layout "${t.name}":
  ${e.join(`
  `)}`);
    this.layout = t, this.packed = t.tiles.map((s) => new Uint8Array(s.width * s.height >> 1)), this.covered = null, this.masks = t.tiles.map((s) => {
      const i = t.tiles.filter((n) => n.zOrder > s.zOrder && n.x < s.x + s.width && n.x + n.width > s.x && n.y < s.y + s.height && n.y + n.height > s.y);
      if (i.length === 0) return null;
      const r = new Uint8Array(s.width * s.height).fill(1);
      for (const n of i) {
        const a = Math.max(n.x, s.x) - s.x, h = Math.min(n.x + n.width, s.x + s.width) - s.x, c = Math.max(n.y, s.y) - s.y, d = Math.min(n.y + n.height, s.y + s.height) - s.y;
        for (let l = c; l < d; l++) r.fill(0, l * s.width + a, l * s.width + h);
      }
      return r;
    });
  }
  /** How panels and tracks draw themselves on this frame's surface. */
  get surface() {
    return this.raster.surface;
  }
  set surface(t) {
    this.raster.surface = t;
  }
  /** Release the underlying canvases. */
  dispose() {
    this.raster.dispose();
  }
  /** Paint into the framebuffer. */
  draw(t) {
    return t(this.raster), this;
  }
  /** Resolve to levels only — for the browser preview, which needs no tiling. */
  toLevels() {
    return this.raster.toLevels(this.levels);
  }
  /**
   * Resolve, slice and pack. Pass levels from `toLevels()` to avoid resolving
   * twice. Tiles are packed straight out of the level buffer into reused
   * storage — see the note on buffer lifetime above.
   */
  toFrame(t = this.toLevels()) {
    const e = this.raster.width, s = this.layout.tiles.map((i, r) => {
      const n = this.packed[r], a = this.masks[r], { x: h, y: c, width: d, height: l } = i;
      let u = 0;
      if (a) {
        let f = 0;
        for (let p = 0; p < l; p++) {
          let g = (c + p) * e + h;
          for (let y = 0; y < d; y += 2, g += 2, f += 2)
            n[u++] = (a[f] ? (t[g] & 15) << 4 : 0) | (a[f + 1] ? t[g + 1] & 15 : 0);
        }
      } else
        for (let f = 0; f < l; f++) {
          let p = (c + f) * e + h;
          for (let g = 0; g < d; g += 2, p += 2)
            n[u++] = (t[p] & 15) << 4 | t[p + 1] & 15;
        }
      return this.hints && Bt(n, d, l), {
        id: i.id,
        name: i.name,
        rect: { x: h, y: c, width: d, height: l },
        pixels: n,
        hash: xt(n),
        z: i.zOrder,
        ...i.live ? { live: !0 } : {}
      };
    });
    return { width: e, height: this.raster.height, pixels: t, tiles: s, layout: this.layout };
  }
  /**
   * How many lit pixels fall outside every tile — drawn, but never sent. Zero
   * for a layout that covers the surface. Anything else is content the wearer
   * will not see, which is worth a test.
   */
  strayInk(t = this.toLevels()) {
    const e = this.coverage();
    let s = 0;
    for (let i = 0; i < t.length; i++) t[i] !== 0 && e[i] === 0 && s++;
    return s;
  }
  /** One byte per pixel: 1 where a tile covers it. */
  coverage() {
    if (this.covered) return this.covered;
    const t = this.raster.width, e = new Uint8Array(t * this.raster.height);
    for (const s of this.layout.tiles)
      for (let i = 0; i < s.height; i++) e.fill(1, (s.y + i) * t + s.x, (s.y + i) * t + s.x + s.width);
    return this.covered = e, e;
  }
}
const P = {
  click: 0,
  scrollUp: 1,
  scrollDown: 2,
  doubleTap: 3,
  foregroundEnter: 4,
  foregroundExit: 5,
  longPress: 9
};
function Ht(o) {
  switch (o) {
    case void 0:
    case null:
    case P.click:
      return { type: "tap" };
    case P.scrollUp:
      return { type: "scroll-up" };
    case P.scrollDown:
      return { type: "scroll-down" };
    case P.doubleTap:
      return { type: "double-tap" };
    case P.longPress:
      return { type: "long-press" };
    case P.foregroundEnter:
      return { type: "foreground-enter" };
    case P.foregroundExit:
      return { type: "foreground-exit" };
    default:
      return null;
  }
}
const jt = 0, Wt = ["success", "invalid", "oversize", "outOfMemory"], Xt = "success", qt = 2, ut = 30, Yt = " ", Kt = 1e3, ft = 2e3, Y = (o) => Math.min(4, Math.max(0, Math.round(o ?? 4))), K = (o, t) => {
  const e = o === void 0 || o === "" ? Yt : o;
  return e.length > t ? e.slice(0, t) : e;
};
function Vt(o, t, e) {
  return new Promise((s, i) => {
    const r = setTimeout(() => i(new Error(e)), t);
    o.then(
      (n) => {
        clearTimeout(r), s(n);
      },
      (n) => {
        clearTimeout(r), i(n);
      }
    );
  });
}
function gt(o, t) {
  if (o.length === 0) return 0;
  const e = Math.min(o.length - 1, Math.floor((o.length - 1) * t));
  return o[e];
}
const pt = (o) => ({ ...o, pixels: Uint8Array.from(o.pixels) });
class me {
  bridge = null;
  suppliedBridge;
  started = !1;
  starting = null;
  listener = null;
  onState;
  debug;
  timeoutMs;
  diffing;
  makeCanvas;
  imageFormat;
  clock;
  /** The layout the glasses should have, and the one they do. */
  wanted;
  page = null;
  /** Per container: the hash of what the glasses show. */
  shown = /* @__PURE__ */ new Map();
  /** The image update on the link right now. */
  flying = null;
  /** Per text slot: what the glasses show, and what is on its way to them. */
  shownText = /* @__PURE__ */ new Map();
  flyingText = null;
  /** What the text slots should say when the page is next built. */
  pageTexts;
  typicalText;
  /** What the last update of each text slot took. */
  textTook = /* @__PURE__ */ new Map();
  /** When each text slot's words last changed on the glasses. */
  textLandedAt = /* @__PURE__ */ new Map();
  /** Everything in flight, chained: image updates and rebuilds take turns. */
  working = null;
  encoding = null;
  pending = null;
  draining = null;
  /** Bumped by stop(), so work from a previous session cannot keep writing. */
  session = 0;
  encoders = /* @__PURE__ */ new Map();
  estimator;
  typical;
  durations = [];
  sampleStart = 0;
  counters = { sent: 0, dropped: 0, failed: 0, rebuilds: 0, texts: 0, bytes: 0, wireBytes: 0, encodedBytes: 0 };
  failedAt = -1 / 0;
  /** Tiles sent on the most recent flush — useful for a stats readout. */
  lastTilesSent = 0;
  /**
   * Called each time the link falls idle: the update in flight has landed and
   * nothing else is waiting. This is the moment to paint the next one.
   */
  onIdle;
  constructor(t = {}) {
    this.wanted = t.tileLayout ?? et;
    const e = _(this.wanted);
    if (e.length > 0)
      throw new Error(`Glyph: invalid tile layout "${this.wanted.name}":
  ${e.join(`
  `)}`);
    this.debug = t.debug ?? !1, this.timeoutMs = t.timeoutMs ?? 12e3, this.diffing = !t.disableDiffing, this.suppliedBridge = t.bridge ?? null, this.imageFormat = t.imageFormat ?? "png", this.clock = t.clock ?? Qt, this.estimator = new Nt(t.link ?? J.g2), this.typical = this.estimator.predict(400), this.typicalText = (t.link ?? J.g2).textMs, this.pageTexts = t.texts ?? [], this.makeCanvas = t.createCanvas ?? ((s, i) => {
      const r = document.createElement("canvas");
      return r.width = s, r.height = i, r;
    });
  }
  get isConnected() {
    return this.started;
  }
  /** The layout the glasses have been asked for. */
  get tileLayout() {
    return this.wanted;
  }
  /** Is something on the link — an image update, or a page rebuild? */
  get busy() {
    return this.working !== null;
  }
  /**
   * Has an update failed in the last quarter of a second? Whoever is driving
   * the link should hold off rather than retry at once: a refused update is
   * usually refused again, and a tight loop of them helps nobody.
   */
  get cooling() {
    return this.clock() - this.failedAt < 250;
  }
  /** What an image update has been taking lately, in ms. A guess to paint ahead by before the tile is known. */
  get typicalMs() {
    return this.typical;
  }
  /** What a text update has been taking lately, in ms. */
  get typicalTextMs() {
    return this.typicalText;
  }
  /**
   * How long a text update of this slot is likely to take: what its last one
   * took, or, before there has been one, what the link's model says for a
   * container of its size. The glasses redraw the whole of a slot whatever
   * changed in it, so a large one — a page of reading — takes half as long
   * again as a line.
   */
  predictText(t) {
    const e = this.page?.texts?.find((i) => i.name === t.name), s = Ot(this.estimator.profile, e ? e.width * e.height : 0);
    return this.textTook.get(t.name) ?? Math.max(this.typicalText, s);
  }
  /** The link as measured so far. */
  get link() {
    return this.estimator.profile;
  }
  /** What a text slot is showing on the glasses now — not counting an update still on its way. Undefined if that is not known. */
  showing(t) {
    return this.shownText.get(t)?.content;
  }
  /** Milliseconds since a text slot's words last changed on the glasses: an update landed, or the page was built. */
  sinceText(t) {
    return this.clock() - (this.textLandedAt.get(t) ?? -1 / 0);
  }
  setOnStateChange(t) {
    this.onState = t;
  }
  emit(t) {
    this.onState?.(t);
  }
  /** Connect and create the page. Safe to call twice: the second call joins the first. */
  start() {
    if (this.started) return Promise.resolve();
    if (!this.starting) {
      const t = this.connect().finally(() => {
        this.starting === t && (this.starting = null);
      });
      this.starting = t;
    }
    return this.starting;
  }
  /**
   * The containers of a page: one text container at the back to receive
   * input, then the tiles in their stacking order. Even's guidance for an app
   * that draws everything itself is exactly this — a full-screen text
   * container holding a single space, behind the images.
   *
   * Exactly one container on a page takes its input. Where the page has
   * something the glasses move themselves — a list, a text slot that scrolls
   * — that container takes it, because that is how the glasses know what to
   * move, and the layer at the back is left out.
   */
  pageSpec(t, e) {
    const s = [...t.tiles].sort((l, u) => l.zOrder - u.zOrder), i = t.tiles.map((l) => ({
      xPosition: l.x,
      yPosition: l.y,
      width: l.width,
      height: l.height,
      containerID: l.id,
      containerName: l.name,
      zOrderIndex: 2 + s.indexOf(l)
    })), r = {
      xPosition: 0,
      yPosition: 0,
      width: 576,
      height: 288,
      borderWidth: 0,
      paddingLength: 0,
      containerID: 1,
      containerName: "events",
      content: " ",
      isEventCapture: 1,
      zOrderIndex: 1
    }, n = t.list, a = n ? void 0 : (t.texts ?? []).find((l) => l.scroll), h = n ? [{
      xPosition: n.x,
      yPosition: n.y,
      width: n.width,
      height: n.height,
      borderWidth: n.border ?? 0,
      borderColor: n.borderColor ?? 15,
      borderRadius: n.radius ?? 0,
      paddingLength: n.padding ?? 0,
      containerID: qt,
      containerName: n.name,
      isEventCapture: 1,
      zOrderIndex: 2 + i.length,
      itemContainer: {
        itemCount: n.items.length,
        itemWidth: n.itemWidth ?? n.width - 2 * ((n.border ?? 0) + (n.padding ?? 0)),
        isItemSelectBorderEn: n.focusBox ?? !0 ? 1 : 0,
        itemName: [...n.items]
      }
    }] : [], c = (t.texts ?? []).map((l, u) => {
      const f = e.find((p) => p.name === l.name);
      return {
        xPosition: l.x,
        yPosition: l.y,
        width: l.width,
        height: l.height,
        borderWidth: l.border ?? 0,
        borderColor: l.borderColor ?? 15,
        borderRadius: l.radius ?? 0,
        paddingLength: l.padding ?? 0,
        containerID: ut + u,
        containerName: l.name,
        content: K(f?.content, Kt),
        textColor: Y(f?.brightness),
        isEventCapture: l === a ? 1 : 0,
        zOrderIndex: 2 + i.length + h.length + u
      };
    }), d = n || a ? c : [r, ...c];
    return {
      containerTotalNum: i.length + d.length + h.length,
      textObject: d,
      imageObject: i,
      ...h.length > 0 ? { listObject: h } : {}
    };
  }
  async connect() {
    const t = this.session;
    this.emit({ connected: !1, message: "Waiting for Even Hub bridge…" });
    let e;
    try {
      e = this.suppliedBridge ?? await Vt(
        import("@evenrealities/even_hub_sdk").then((n) => n.waitForEvenAppBridge()),
        this.timeoutMs,
        "Bridge timeout"
      );
    } catch (n) {
      const a = `No G2 bridge available (${n instanceof Error ? n.message : n})`;
      throw this.emit({ connected: !1, message: a }), new Error(a);
    }
    if (t !== this.session) throw new Error("Glyph: runtime stopped while connecting.");
    const s = this.wanted, i = this.pageSpec(s, this.pageTexts), r = await e.createStartUpPageContainer(i);
    if (t !== this.session) throw new Error("Glyph: runtime stopped while connecting.");
    if (r !== jt) {
      let n = !1;
      try {
        n = await e.rebuildPageContainer(i) === !0;
      } catch {
      }
      if (t !== this.session) throw new Error("Glyph: runtime stopped while connecting.");
      if (!n) {
        const a = `createStartUpPageContainer failed: ${Wt[r] ?? String(r)}. Sent ${s.tiles.length} image containers (the limit is ${tt}, each at most 288×144), ${s.texts?.length ?? 0} text containers and one input layer.`;
        throw this.emit({ connected: !1, message: a }), new Error(a);
      }
    }
    this.bridge = e, this.started = !0, this.adopt(s, i), this.resetStats(), this.emit({ connected: !0, message: `Connected · ${s.tiles.length} ${s.tiles.length === 1 ? "tile" : "tiles"}` }), S(this.wanted, s) || this.rebuild();
  }
  /** The glasses now have this page: every image container empty, every text slot saying what the page said. */
  adopt(t, e) {
    this.page = t, this.shown.clear();
    for (const s of t.tiles) this.shown.set(s.id, Ut(s.width * s.height >> 1));
    this.flying = null, this.shownText.clear();
    for (const s of e.textObject)
      s.containerID !== 1 && (this.shownText.set(String(s.containerName), { content: String(s.content), brightness: Number(s.textColor) }), this.textLandedAt.set(String(s.containerName), this.clock()));
    this.flyingText = null;
  }
  /**
   * Put the glasses on a different layout. The page is rebuilt — one call, and
   * every image container starts empty again — as soon as the link is free.
   * Nothing can be sent in between, so `busy` is true until it is done.
   *
   * `texts` is what the new page's text slots should say. It travels with the
   * rebuild, so the words of a new screen are there the moment the page is.
   */
  setLayout(t, e) {
    if (e && (this.pageTexts = [...e]), !S(t, this.wanted)) {
      const s = _(t);
      if (s.length > 0)
        throw new Error(`Glyph: invalid tile layout "${t.name}":
  ${s.join(`
  `)}`);
    }
    return this.wanted = t, !this.started || this.page && S(this.page, t) ? Promise.resolve() : this.rebuild();
  }
  rebuild() {
    const t = this.session;
    return this.exclusive(async () => {
      const e = this.bridge, s = this.wanted;
      if (!e || t !== this.session || this.page && S(this.page, s)) return;
      this.pending && (this.counters.dropped += this.pending.length, this.pending = null);
      let i = !1;
      const r = this.pageSpec(s, this.pageTexts);
      try {
        i = await e.rebuildPageContainer(r);
      } catch (n) {
        this.debug && console.warn("Glyph: rebuildPageContainer threw", n);
      }
      t === this.session && (i ? (this.adopt(s, r), this.counters.rebuilds++, this.emit({ connected: !0, message: `Connected · ${s.name} · ${s.tiles.length} ${s.tiles.length === 1 ? "tile" : "tiles"}` })) : (this.failedAt = this.clock(), this.counters.failed++, this.page && (this.wanted = this.page), this.emit({ connected: !0, message: `Layout "${s.name}" was refused; staying on "${this.page?.name ?? "none"}"` })));
    });
  }
  /** Run one bridge job after whatever is in flight, and say when the link is free. */
  exclusive(t) {
    const e = (this.working ?? Promise.resolve()).then(t), s = e.catch(() => {
    }).finally(() => {
      this.working === s && (this.working = null, this.started && this.onIdle?.());
    });
    return this.working = s, e;
  }
  /** Forget what was sent, so the next frame is a full repaint. */
  invalidate() {
    this.shown.clear(), this.shownText.clear();
  }
  // ── pulling ────────────────────────────────────────────────────────────────
  differs(t) {
    return this.diffing ? (this.flying?.id === t.id ? this.flying.hash : this.shown.get(t.id)) !== t.hash : !0;
  }
  /**
   * The tiles of this frame the glasses are not showing — nor will be, once
   * the update in flight has landed. Empty while a layout change is pending,
   * because nothing cut to the new layout can be sent until the page exists.
   */
  dirty(t) {
    return this.started ? t.layout && !S(t.layout, this.wanted) ? [] : !this.page || !S(this.page, this.wanted) ? [] : t.tiles.filter((e) => this.differs(e)) : [];
  }
  /** How long this tile would take to send, in ms, on the link as measured so far. */
  predict(t) {
    return this.estimator.predict(Z(t.pixels));
  }
  /**
   * Put one tile on the link. Resolves true once the glasses have accepted it.
   * The pixels are copied, so the frame they came from can be repainted at
   * once. If something is already in flight the tile waits its turn — but the
   * point of `busy` is not to get into that position.
   */
  send(t) {
    if (!this.started || !this.bridge) return Promise.resolve(!1);
    const e = pt(t);
    this.flying || (this.flying = { id: e.id, hash: e.hash });
    const s = this.session;
    let i = !1;
    return this.exclusive(async () => {
      const r = this.bridge, n = this.page?.tiles.find((c) => c.id === e.id);
      if (!r || s !== this.session || !n || n.width !== e.rect.width || n.height !== e.rect.height || n.x !== e.rect.x || n.y !== e.rect.y) {
        this.flying?.id === e.id && (this.flying = null);
        return;
      }
      this.flying = { id: e.id, hash: e.hash };
      const a = this.clock(), h = Z(e.pixels);
      try {
        let c = e.pixels;
        if (this.imageFormat === "png") {
          const l = this.encodeTile(e.pixels, e.rect.width, e.rect.height);
          this.encoding = l;
          try {
            c = await l;
          } finally {
            this.encoding === l && (this.encoding = null);
          }
          if (s !== this.session) return;
        }
        const d = await r.updateImageRawData(
          { containerID: e.id, containerName: e.name, imageData: c }
        );
        if (s !== this.session) return;
        if (d === Xt) {
          i = !0, this.page?.tiles.includes(n) && this.shown.set(e.id, e.hash), this.counters.sent++, this.counters.bytes += e.pixels.length, this.counters.wireBytes += h, this.counters.encodedBytes += c.length;
          const l = this.clock() - a;
          this.estimator.observe(h, l), this.typical = this.typical * 0.6 + l * 0.4;
        } else
          this.shown.delete(e.id), this.counters.failed++, this.failedAt = this.clock(), this.debug && console.warn(`Glyph: tile ${e.name} update failed (${String(d)})`);
      } catch (c) {
        if (s !== this.session) return;
        this.shown.delete(e.id), this.counters.failed++, this.failedAt = this.clock(), this.debug && console.warn(`Glyph: tile ${e.name} threw`, c);
      } finally {
        s === this.session && (this.flying?.id === e.id && this.flying.hash === e.hash && (this.flying = null), this.record(this.clock() - a));
      }
    }).then(() => i, () => !1);
  }
  // ── text ───────────────────────────────────────────────────────────────────
  /**
   * The text slots that are not saying what this frame wants them to — nor
   * will be, once the update in flight has landed. A slot the frame does not
   * mention should be blank.
   */
  dirtyTexts(t) {
    if (!this.started || !this.page || !S(this.page, this.wanted)) return [];
    if (t.layout && !S(t.layout, this.wanted)) return [];
    const e = [];
    for (const s of this.page.texts ?? []) {
      const i = t.texts?.find((h) => h.name === s.name), r = K(i?.content, ft), n = Y(i?.brightness), a = this.flyingText?.name === s.name ? this.flyingText : this.shownText.get(s.name);
      (!a || a.content !== r || a.brightness !== n) && e.push({ name: s.name, content: r, brightness: n });
    }
    return e;
  }
  /**
   * Change what one text slot says. About 60 ms on a G2 and the redrawing of
   * the slot, whatever it says — a third of the cheapest image update.
   * Resolves true once accepted.
   */
  sendText(t) {
    if (!this.started || !this.bridge) return Promise.resolve(!1);
    const e = K(t.content, ft), s = Y(t.brightness);
    this.flyingText || (this.flyingText = { name: t.name, content: e, brightness: s });
    const i = this.session;
    let r = !1;
    return this.exclusive(async () => {
      const n = this.bridge, a = this.page?.texts?.findIndex((c) => c.name === t.name) ?? -1;
      if (!n || i !== this.session || a < 0) {
        this.flyingText?.name === t.name && (this.flyingText = null);
        return;
      }
      this.flyingText = { name: t.name, content: e, brightness: s };
      const h = this.clock();
      try {
        const c = await n.textContainerUpgrade({
          containerID: ut + a,
          containerName: t.name,
          content: e,
          textColor: s
        });
        if (i !== this.session) return;
        if (c) {
          r = !0, this.shownText.set(t.name, { content: e, brightness: s }), this.textLandedAt.set(t.name, this.clock()), this.counters.texts++;
          const d = this.clock() - h;
          this.textTook.set(t.name, d), this.typicalText = this.typicalText * 0.6 + d * 0.4;
        } else
          this.shownText.delete(t.name), this.counters.failed++, this.failedAt = this.clock(), this.debug && console.warn(`Glyph: text slot "${t.name}" update was refused`);
      } catch (c) {
        if (i !== this.session) return;
        this.shownText.delete(t.name), this.counters.failed++, this.failedAt = this.clock(), this.debug && console.warn(`Glyph: text slot "${t.name}" threw`, c);
      } finally {
        i === this.session && this.flyingText?.name === t.name && (this.flyingText = null);
      }
    }).then(() => r, () => !1);
  }
  /**
   * Resolves once the runtime is not in the middle of encoding a tile. For
   * stepping time by hand: after this, an update in flight has reached the
   * bridge, and its landing is the bridge's to decide.
   */
  async whenQuiet() {
    for (; this.encoding; )
      try {
        await this.encoding;
      } catch {
      }
  }
  // ── pushing ────────────────────────────────────────────────────────────────
  /**
   * Queue a frame. Resolves once the transport has drained past it — but the
   * frame itself may have been superseded and never sent, which is the point.
   */
  async render(t) {
    if (!this.bridge || !this.started || (t.layout && !S(t.layout, this.wanted) && this.setLayout(t.layout, t.texts), this.pending && (this.counters.dropped += this.pending.length, this.pending = null), !this.page || !S(this.page, this.wanted))) return;
    for (const s of this.dirtyTexts(t)) this.sendText(s);
    const e = t.tiles.filter((s) => this.differs(s));
    if (e.length === 0) {
      this.draining || (this.lastTilesSent = 0);
      return;
    }
    if (this.pending = e.map(pt), !this.draining) {
      const s = this.drain(this.session);
      this.draining = s, s.catch(() => {
      }).finally(() => {
        this.draining === s && (this.draining = null);
      });
    }
    await this.draining;
  }
  async drain(t) {
    const e = () => t === this.session && this.started && this.bridge !== null;
    for (; this.pending && e(); ) {
      const s = this.pending;
      this.pending = null;
      let i = 0;
      for (let r = 0; r < s.length; r++) {
        if (!e()) return;
        if (this.pending) {
          this.counters.dropped += s.length - r;
          break;
        }
        const n = s[r];
        this.diffing && this.shown.get(n.id) === n.hash || await this.send(n) && i++;
      }
      this.lastTilesSent = i;
    }
  }
  // ── stats ────────────────────────────────────────────────────────────────
  record(t) {
    this.durations.push(t), this.durations.length > 256 && this.durations.shift();
  }
  resetStats() {
    this.durations = [], this.counters = { sent: 0, dropped: 0, failed: 0, rebuilds: 0, texts: 0, bytes: 0, wireBytes: 0, encodedBytes: 0 }, this.sampleStart = this.clock();
  }
  get stats() {
    const t = [...this.durations].sort((s, i) => s - i), e = Math.max(1, this.clock() - this.sampleStart) / 1e3;
    return {
      ...this.counters,
      p50: gt(t, 0.5),
      p95: gt(t, 0.95),
      last: this.durations[this.durations.length - 1] ?? 0,
      rate: this.counters.sent / e,
      link: { ...this.estimator.profile, textMs: this.typicalText }
    };
  }
  // ── input ────────────────────────────────────────────────────────────────
  /**
   * Subscribe to input. Taps, double taps, long presses and scrolls arrive as
   * they happen; `foreground-enter` also forgets what was sent, because a page
   * that was away may not be showing what it showed when it left.
   *
   * On a page with something the glasses move themselves, they keep the
   * swipes that move it. A text slot that scrolls passes on only the swipe
   * that finds it already at its top (`scroll-up`) or its end (`scroll-down`);
   * a list passes on none, and a tap on it arrives as `select`.
   */
  onInput(t) {
    if (!this.bridge) throw new Error("Glyph: call start() before onInput().");
    this.listener?.();
    const e = this.bridge.onEvenHubEvent((s) => {
      const i = this.page?.list?.items.length ?? 0, r = s.listEvent;
      if (r && i > 0 && (r.eventType === void 0 || r.eventType === null || r.eventType === P.click)) {
        const h = Number(r.currentSelectItemIndex ?? 0);
        t({ type: "select", index: Number.isFinite(h) ? Math.min(i - 1, Math.max(0, Math.round(h))) : 0 });
        return;
      }
      const n = s.sysEvent ?? s.textEvent ?? s.listEvent;
      if (!n) return;
      const a = Ht(n.eventType);
      a && (a.type === "foreground-enter" && this.invalidate(), t(a));
    });
    return this.listener = e, e;
  }
  async stop() {
    this.session++, this.listener?.(), this.listener = null, this.bridge = null, this.started = !1, this.starting = null, this.pending = null, this.draining = null, this.working = null, this.encoding = null, this.flying = null, this.flyingText = null, this.page = null, this.shown.clear(), this.shownText.clear();
    for (const { canvas: t } of this.encoders.values())
      t.width = 0, t.height = 0;
    this.encoders.clear(), this.emit({ connected: !1, message: "Disconnected" });
  }
  /**
   * The host accepts an encoded image, and PNG is the one every G2 app sends.
   * It converts it to 4-bit gray and compresses that for the link itself, so
   * the size of the PNG decides nothing — which is why the fast, barely
   * compressing encoder a canvas gives you is the right one.
   *
   * The encoding canvas and its ImageData are cached per tile size. Allocating
   * them per tile per frame is four canvases several times a second, which the
   * garbage collector notices even if you do not.
   */
  async encodeTile(t, e, s) {
    const { canvas: i, ctx: r, image: n } = this.encoderFor(e, s), a = n.data, h = e * s;
    for (let d = 0, l = 0; d < h; d++, l += 4) {
      const u = t[d >> 1], f = ((d & 1) === 0 ? u >> 4 : u & 15) * 17;
      a[l] = f, a[l + 1] = f, a[l + 2] = f, a[l + 3] = 255;
    }
    r.putImageData(n, 0, 0);
    const c = await new Promise((d) => i.toBlob(d, "image/png"));
    if (!c) throw new Error("Glyph: PNG encoding failed.");
    return new Uint8Array(await c.arrayBuffer());
  }
  encoderFor(t, e) {
    const s = `${t}x${e}`, i = this.encoders.get(s);
    if (i) return i;
    const r = this.makeCanvas(t, e);
    r.width = t, r.height = e;
    const n = r.getContext("2d", { alpha: !1 });
    if (!n) throw new Error("Glyph: Canvas 2D unavailable for tile encoding.");
    const a = { canvas: r, ctx: n, image: n.createImageData(t, e) };
    return this.encoders.set(s, a), a;
  }
}
function Qt() {
  return typeof performance < "u" ? performance.now() : Date.now();
}
export {
  Z as $,
  tt as A,
  yt as B,
  at as C,
  ue as D,
  ct as E,
  ot as F,
  H as G,
  _t as H,
  Dt as I,
  ge as J,
  zt as K,
  J as L,
  rt as M,
  Ut as N,
  te as O,
  X as P,
  z as Q,
  R,
  wt as S,
  pe as T,
  L as U,
  Mt as V,
  xt as W,
  Bt as X,
  Ht as Y,
  oe as Z,
  ae as _,
  he as a,
  ee as a0,
  ie as a1,
  C as a2,
  Tt as a3,
  de as a4,
  _ as a5,
  St as a6,
  ce as b,
  A as c,
  le as d,
  Ot as e,
  re as f,
  ht as g,
  B as h,
  Gt as i,
  se as j,
  et as k,
  xe as l,
  me as m,
  fe as n,
  vt as o,
  U as p,
  kt as q,
  j as r,
  S as s,
  $t as t,
  ne as u,
  Zt as v,
  Rt as w,
  Jt as x,
  lt as y,
  Nt as z
};
