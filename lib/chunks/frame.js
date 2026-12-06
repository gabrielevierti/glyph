const ot = 16, ct = 17;
function M(o) {
  return o < 0 ? 0 : o > 15 ? 15 : Math.round(o);
}
function q(o) {
  return Math.round(M(o) * 17);
}
function lt(o) {
  return M(o / 17);
}
function T(o) {
  const t = q(o);
  return `rgb(${t},${t},${t})`;
}
function ft(o, t, e) {
  const s = e < 0 ? 0 : e > 1 ? 1 : e;
  return o + (t - o) * s;
}
function dt(o, t) {
  const e = t < 0 ? 0 : t > 1 ? 1 : t;
  return M(o * e);
}
const Y = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5]
].map((o) => o.map((t) => (t + 0.5) / 16));
function O(o, t, e) {
  const s = e < 0 ? 0 : e > 15 ? 15 : e, i = Math.floor(s), h = s - i, n = Y[t & 3][o & 3];
  return M(h > n ? i + 1 : i);
}
function V(o) {
  let t = 2166136261;
  for (let e = 0; e < o.length; e++)
    t ^= o[e], t = Math.imul(t, 16777619);
  return t >>> 0;
}
function ut(o, t, e) {
  if (t % 2 !== 0) throw new Error("Glyph: Gray4 packing requires an even tile width.");
  const s = new Uint8Array(t * e >> 1);
  let i = 0;
  for (let h = 0; h < e; h++) {
    const n = h * t;
    for (let r = 0; r < t; r += 2)
      s[i++] = (o[n + r] & 15) << 4 | o[n + r + 1] & 15;
  }
  return s;
}
function gt(o, t, e) {
  const s = new Uint8Array(t * e);
  for (let i = 0; i < s.length; i++) {
    const h = o[i >> 1];
    s[i] = (i & 1) === 0 ? h >> 4 & 15 : h & 15;
  }
  return s;
}
const Q = Uint8Array.from({ length: 16 }, (o, t) => t * 17);
function K(o) {
  const t = new Uint8ClampedArray(o.length * 4);
  for (let e = 0; e < o.length; e++) {
    const s = Q[o[e] & 15], i = e * 4;
    t[i] = s, t[i + 1] = s, t[i + 2] = s, t[i + 3] = 255;
  }
  return t;
}
function E(o) {
  const t = o.size ?? 16, e = o.weight ?? 500, s = o.font ?? "Inter, Helvetica, Arial, sans-serif";
  return `${o.italic ? "italic " : ""}${e} ${t}px ${s}`;
}
function X(o) {
  return o.leading ?? Math.round((o.size ?? 16) * 1.25);
}
function B(o, t) {
  return t.uppercase ? o.toUpperCase() : o;
}
function J(o) {
  return `${E(o)}|${o.tracking ?? 0}|${o.uppercase ? 1 : 0}`;
}
function F(o, t = 4096) {
  const e = /* @__PURE__ */ new Map();
  return (s, i) => {
    const h = `${J(i)}\0${s}`, n = e.get(h);
    if (n !== void 0) return n;
    const r = o(s, i);
    return e.size >= t && e.clear(), e.set(h, r), r;
  };
}
function W(o, t, e, s) {
  const i = B(t, e), h = [];
  for (const n of i.split(`
`)) {
    if (n === "") {
      h.push("");
      continue;
    }
    let r = "";
    for (const a of n.split(/\s+/)) {
      const c = r ? `${r} ${a}` : a;
      if (o(c, e) <= s) {
        r = c;
        continue;
      }
      if (r && (h.push(r), r = ""), o(a, e) <= s) {
        r = a;
        continue;
      }
      let l = "";
      for (const f of a)
        l && o(l + f, e) > s ? (h.push(l), l = f) : l += f;
      r = l;
    }
    h.push(r);
  }
  return h;
}
function Z(o, t, e, s, i = "…") {
  const h = B(t, e);
  if (o(h, e) <= s) return h;
  const n = o(i, e);
  let r = "";
  for (const a of h) {
    if (o(r + a, e) + n > s) break;
    r += a;
  }
  return r.trimEnd() + i;
}
function tt(o, t, e, s, i) {
  const h = W(o, t, e, s);
  if (h.length <= i) return h;
  const n = h.slice(0, i), r = n[i - 1], a = o("…", e);
  let c = "";
  for (const l of r) {
    if (o(c + l, e) + a > s) break;
    c += l;
  }
  return n[i - 1] = c.trimEnd() + "…", n;
}
function xt(o, t, e, s, i = 1 / 0, h = 9) {
  const n = e.size ?? 16, r = Math.min(n, i), a = (u) => {
    const g = r - u;
    return e.leading === void 0 || g === n ? { ...e, size: g } : { ...e, size: g, leading: Math.max(1, Math.round(e.leading * g / n)) };
  };
  if (o(t, a(0)) <= s) return a(0);
  const c = Math.max(0, Math.ceil(r - h));
  if (o(t, a(c)) > s) return a(c);
  let l = 0, f = c;
  for (; f - l > 1; ) {
    const u = l + f >> 1;
    o(t, a(u)) <= s ? f = u : l = u;
  }
  return a(f);
}
function pt(o, t, e, s) {
  for (const i of e)
    if (o(t, i) <= s) return i;
  return e[e.length - 1] ?? {};
}
const et = { width: 1, cap: "round", join: "round", alpha: 1 };
function z(o) {
  return typeof o == "number" ? [o, o, o, o] : o;
}
const G = (o) => Number.isFinite(o) ? o < 0 ? 0 : o > 1 ? 1 : o : 0, st = (() => {
  let o = [[0]];
  for (let t = 1; t < 8; t *= 2) {
    const e = Array.from({ length: t * 2 }, () => new Array(t * 2).fill(0));
    for (let s = 0; s < t; s++)
      for (let i = 0; i < t; i++) {
        const h = o[s][i] * 4;
        e[s][i] = h, e[s][i + t] = h + 2, e[s + t][i] = h + 3, e[s + t][i + t] = h + 1;
      }
    o = e;
  }
  return o.flat();
})();
class D {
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
    const s = B(t, e), i = this.faceFor(e);
    if (i) return i.measure(s, e.tracking ?? 0);
    this.ctx.save(), this.ctx.font = E(e);
    let h;
    if (e.tracking) {
      h = 0;
      let n = 0;
      for (const r of s)
        h += this.ctx.measureText(r).width, n++;
      n > 1 && (h += e.tracking * (n - 1));
    } else
      h = this.ctx.measureText(s).width;
    return this.ctx.restore(), h;
  };
  /**
   * Width of a string in logical pixels. Memoized — wrapping, truncation and
   * `fitStyle` all re-measure the same unchanged labels on every paint.
   */
  measure = F(this.rawMeasure);
  constructor(t = {}) {
    this.width = t.width ?? 576, this.height = t.height ?? 288, this.scale = t.supersample ?? 2, this.surface = t.surface ?? "outline", this.brightness = t.brightness ?? 1, this.transparent = t.transparent ?? !1, this.makeCanvas = t.createCanvas ?? ((s, i) => {
      const h = document.createElement("canvas");
      return h.width = s, h.height = i, h;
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
    return this.fontSet = t, this.fontMode = e, this.measure = F(this.rawMeasure), this;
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
    return this.styleObserver = t, this.measure = F(this.rawMeasure), this;
  }
  faceFor(t) {
    if (this.fontMode === "canvas") return null;
    const e = this.fontSet?.find(t) ?? null;
    if (!e && this.fontMode === "bitmap")
      throw new Error(
        `Glyph: no bitmap face for ${E(t)} and fontMode is "bitmap". Add the size to tools/build-font.mjs and re-run \`npm run font\`.`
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
    return M(this.ctx.getImageData(s, i, 1, 1).data[0] / 17);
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
    for (let h = -1; h <= 1; h++)
      for (let n = -s; n <= s; n += s) {
        const r = this.sample(t + n, e + h * s);
        r < i && (i = r);
      }
    return i;
  }
  lintText(t, e, s, i) {
    if (!this.lintRecords) return;
    const h = this.backdrop(e, s), n = Math.abs(i - h);
    n < this.lintMinDelta && this.lintRecords.push({ text: t, gray: i, background: h, delta: n, x: e, y: s });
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
    return this.ctx.beginPath(), this.ctx.roundRect(t.x, t.y, t.width, t.height, z(e)), this.ctx.clip(), this;
  }
  clipCircle(t, e, s) {
    return this.ctx.beginPath(), this.ctx.arc(t, e, s, 0, Math.PI * 2), this.ctx.clip(), this;
  }
  clipPath(t, e = 0, s = 0, i = 1) {
    return t.apply(this.ctx, e, s, i), this.ctx.clip(), this;
  }
  // ── painting helpers ─────────────────────────────────────────────────────
  paint(t, e) {
    const s = { ...et, ...t };
    return s.fill === void 0 && s.stroke === void 0 && e !== void 0 && (s.fill = e), s;
  }
  stroke(t) {
    t.stroke !== void 0 && (this.ctx.strokeStyle = T(t.stroke), this.ctx.lineWidth = t.width ?? 1, this.ctx.lineCap = t.cap ?? "round", this.ctx.lineJoin = t.join ?? "round", this.ctx.setLineDash(t.dash ?? []), this.ctx.lineDashOffset = t.dashOffset ?? 0, this.ctx.stroke(), this.ctx.setLineDash([]));
  }
  fillAndStroke(t) {
    this.ctx.globalAlpha = t.alpha ?? 1, t.fill !== void 0 && (this.ctx.fillStyle = T(t.fill), this.ctx.fill()), this.stroke(t), this.ctx.globalAlpha = 1;
  }
  // ── primitives ───────────────────────────────────────────────────────────
  clear(t = 0) {
    return this.scoped(() => {
      this.ctx.globalAlpha = 1, this.ctx.fillStyle = T(t), this.ctx.fillRect(0, 0, this.width, this.height);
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
      this.transparent ? this.ctx.clearRect(e.x, e.y, e.width, e.height) : (this.ctx.fillStyle = T(0), this.ctx.fillRect(e.x, e.y, e.width, e.height));
    });
  }
  /** Set a single logical pixel. */
  pixel(t, e, s) {
    return this.scoped(() => {
      this.ctx.fillStyle = T(s), this.ctx.fillRect(Math.floor(t), Math.floor(e), 1, 1);
    });
  }
  rect(t, e) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.rect(t.x, t.y, t.width, t.height), this.fillAndStroke(this.paint(e, 15));
    });
  }
  roundRect(t, e = 8, s) {
    const i = Math.min(t.width, t.height) / 2, h = z(e).map((n) => Math.max(0, Math.min(n, i)));
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.roundRect(t.x, t.y, t.width, t.height, h), this.fillAndStroke(this.paint(s, 15));
    });
  }
  circle(t, e, s, i) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.arc(t, e, Math.max(0, s), 0, Math.PI * 2), this.fillAndStroke(this.paint(i, 15));
    });
  }
  ellipse(t, e, s, i, h = 0, n) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.ellipse(t, e, Math.max(0, s), Math.max(0, i), h, 0, Math.PI * 2), this.fillAndStroke(this.paint(n, 15));
    });
  }
  line(t, e, s, i, h) {
    return this.scoped(() => {
      const n = this.paint(h);
      this.ctx.globalAlpha = n.alpha ?? 1, this.ctx.beginPath(), this.ctx.moveTo(t, e), this.ctx.lineTo(s, i), this.stroke({ ...n, stroke: n.stroke ?? n.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  /** A line with an arrowhead at its far end. `head` is the head's length in logical pixels. */
  arrow(t, e, s, i, h, n = 6) {
    const r = this.paint(h), a = r.stroke ?? r.fill ?? 15, c = Math.hypot(s - t, i - e);
    if (!(c > 0)) return this;
    const l = (s - t) / c, f = (i - e) / c, u = Math.min(n, c), g = s - l * u, x = i - f * u, b = u * 0.5;
    return this.line(t, e, g, x, { ...h, stroke: a, fill: void 0, cap: h?.cap ?? "butt" }), this.polygon(
      [{ x: s, y: i }, { x: g - f * b, y: x + l * b }, { x: g + f * b, y: x - l * b }],
      { fill: a, alpha: r.alpha }
    );
  }
  /** Crisp single-pixel horizontal rule. Snapped so it never lands between pixels. */
  hline(t, e, s, i = 15, h = 1) {
    return this.rect({ x: Math.min(t, e), y: Math.round(s), width: Math.abs(e - t), height: h }, { fill: i });
  }
  /** Crisp single-pixel vertical rule. */
  vline(t, e, s, i = 15, h = 1) {
    return this.rect({ x: Math.round(t), y: Math.min(e, s), width: h, height: Math.abs(s - e) }, { fill: i });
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
  regularPolygon(t, e, s, i, h = 0, n) {
    const r = [];
    for (let a = 0; a < i; a++) {
      const c = h - Math.PI / 2 + a * Math.PI * 2 / i;
      r.push({ x: t + Math.cos(c) * s, y: e + Math.sin(c) * s });
    }
    return this.polygon(r, n);
  }
  star(t, e, s, i, h = 5, n = 0, r) {
    const a = [];
    for (let c = 0; c < h * 2; c++) {
      const l = c % 2 === 0 ? s : i, f = n - Math.PI / 2 + c * Math.PI / h;
      a.push({ x: t + Math.cos(f) * l, y: e + Math.sin(f) * l });
    }
    return this.polygon(a, r);
  }
  /** Stroked arc. Angles in radians, 0 = east. */
  arc(t, e, s, i, h, n) {
    return this.scoped(() => {
      const r = this.paint(n);
      this.ctx.globalAlpha = r.alpha ?? 1, this.ctx.beginPath(), this.ctx.arc(t, e, Math.max(0, s), i, h), this.stroke({ ...r, stroke: r.stroke ?? r.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  /** Filled pie slice. */
  sector(t, e, s, i, h, n) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.moveTo(t, e), this.ctx.arc(t, e, Math.max(0, s), i, h), this.ctx.closePath(), this.fillAndStroke(this.paint(n, 15));
    });
  }
  /** Filled annulus segment — a donut slice. */
  ring(t, e, s, i, h = 0, n = Math.PI * 2, r) {
    return this.scoped(() => {
      this.ctx.beginPath(), this.ctx.arc(t, e, Math.max(0, s), h, n), this.ctx.arc(t, e, Math.max(0, Math.min(i, s)), n, h, !0), this.ctx.closePath(), this.fillAndStroke(this.paint(r, 15));
    });
  }
  quad(t, e, s, i, h, n, r) {
    return this.scoped(() => {
      const a = this.paint(r);
      this.ctx.globalAlpha = a.alpha ?? 1, this.ctx.beginPath(), this.ctx.moveTo(t, e), this.ctx.quadraticCurveTo(s, i, h, n), this.stroke({ ...a, stroke: a.stroke ?? a.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  bezier(t, e, s, i, h, n, r, a, c) {
    return this.scoped(() => {
      const l = this.paint(c);
      this.ctx.globalAlpha = l.alpha ?? 1, this.ctx.beginPath(), this.ctx.moveTo(t, e), this.ctx.bezierCurveTo(s, i, h, n, r, a), this.stroke({ ...l, stroke: l.stroke ?? l.fill ?? 15 }), this.ctx.globalAlpha = 1;
    });
  }
  /** Draw a path, optionally translated and scaled. */
  path(t, e = 0, s = 0, i = 1, h) {
    return this.scoped(() => {
      t.apply(this.ctx, e, s, i), this.fillAndStroke(this.paint(h, 15));
    });
  }
  /** Smooth curve through a set of points (Catmull-Rom converted to beziers). */
  spline(t, e, s = 0.5) {
    return t.length < 3 ? this.polyline(t, e) : this.scoped(() => {
      const i = this.paint(e);
      this.ctx.globalAlpha = i.alpha ?? 1, this.ctx.beginPath(), this.ctx.moveTo(t[0].x, t[0].y);
      for (let h = 0; h < t.length - 1; h++) {
        const n = t[h - 1] ?? t[h], r = t[h], a = t[h + 1], c = t[h + 2] ?? a;
        this.ctx.bezierCurveTo(
          r.x + (a.x - n.x) / 6 * s * 2,
          r.y + (a.y - n.y) / 6 * s * 2,
          a.x - (c.x - r.x) / 6 * s * 2,
          a.y - (c.y - r.y) / 6 * s * 2,
          a.x,
          a.y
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
    const h = Math.max(1, Math.ceil(t.width)), n = Math.max(1, Math.ceil(t.height)), r = new Uint8Array(h * n), a = Math.cos(i), c = Math.sin(i), l = Math.abs(a) * h + Math.abs(c) * n || 1, f = a < 0 ? h : 0, u = c < 0 ? n : 0;
    for (let g = 0; g < n; g++)
      for (let x = 0; x < h; x++) {
        const b = ((x - f) * a + (g - u) * c) / l;
        r[g * h + x] = O(x, g, e + (s - e) * Math.abs(b));
      }
    return this.blit(r, h, n, t.x, t.y);
  }
  /** Dithered radial gradient, bright at the centre by default. */
  radialGradient(t, e, s, i, h) {
    const n = Math.ceil(s * 2);
    if (!(n > 0)) return this;
    const r = new Uint8Array(n * n);
    for (let a = 0; a < n; a++)
      for (let c = 0; c < n; c++) {
        const l = Math.hypot(c - s, a - s) / s;
        r[a * n + c] = O(c, a, i + (h - i) * Math.min(1, l));
      }
    return this.blit(r, n, n, t - s, e - s);
  }
  /** Fill an area with a fractional gray level using ordered dithering. */
  ditherRect(t, e) {
    if (!(t.width > 0) || !(t.height > 0)) return this;
    const s = Math.max(1, Math.ceil(t.width)), i = Math.max(1, Math.ceil(t.height)), h = new Uint8Array(s * i);
    for (let n = 0; n < i; n++)
      for (let r = 0; r < s; r++) h[n * s + r] = O(r, n, e);
    return this.blit(h, s, i, t.x, t.y);
  }
  /** Diagonal hatching. `angle` in radians, `spacing` in logical pixels. */
  hatch(t, e = 4, s = 6, i = Math.PI / 4, h = 1) {
    return e > 0 ? this.scoped((n) => {
      n.clipRect(t);
      const r = Math.hypot(t.width, t.height), a = Math.cos(i) * r, c = Math.sin(i) * r, l = -Math.sin(i), f = Math.cos(i), u = t.x + t.width / 2, g = t.y + t.height / 2, x = Math.ceil(r / e);
      for (let b = -x; b <= x; b++) {
        const v = u + l * b * e, k = g + f * b * e;
        n.line(v - a / 2, k - c / 2, v + a / 2, k + c / 2, { stroke: s, width: h, cap: "butt" });
      }
    }) : this;
  }
  /** Regular dot field. Good for backgrounds that need texture without weight. */
  dots(t, e = 6, s = 4, i = 0.6) {
    return e > 0 ? this.scoped((h) => {
      h.clipRect(t);
      for (let n = t.y + e / 2; n < t.y + t.height; n += e)
        for (let r = t.x + e / 2; r < t.x + t.width; r += e)
          h.circle(r, n, i, { fill: s });
    }) : this;
  }
  /** Grid lines. Useful as a chart backdrop or a design overlay. */
  gridLines(t, e, s = e, i = 3) {
    return !(e > 0) || !(s > 0) ? this : this.scoped((h) => {
      h.clipRect(t);
      for (let n = t.x; n <= t.x + t.width; n += e) h.vline(n, t.y, t.y + t.height, i);
      for (let n = t.y; n <= t.y + t.height; n += s) h.hline(t.x, t.x + t.width, n, i);
    });
  }
  /** Copy a level buffer straight onto the surface, nearest-neighbour. */
  blit(t, e, s, i, h) {
    if (!(e > 0) || !(s > 0)) return this;
    if (t.length < e * s)
      throw new Error(`Glyph: blit needs ${e * s} pixels for ${e}×${s}, got ${t.length}.`);
    const n = this.getScratch(e, s), r = n.getContext("2d"), a = r.createImageData(e, s);
    return a.data.set(K(t)), r.putImageData(a, 0, 0), this.scoped(() => {
      this.ctx.imageSmoothingEnabled = !1, this.ctx.drawImage(n, Math.round(i), Math.round(h), e, s);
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
    const i = Math.round(e.width), h = Math.round(e.height);
    if (!(i > 0) || !(h > 0)) return this;
    const n = t, r = (d) => typeof d == "number" ? d : 0, a = r(n.naturalWidth) || r(n.videoWidth) || r(n.displayWidth) || r(n.width), c = r(n.naturalHeight) || r(n.videoHeight) || r(n.displayHeight) || r(n.height);
    if (!(a > 0) || !(c > 0)) return this;
    const f = this.getScratch(i, h).getContext("2d", { willReadFrequently: !0 });
    if (!f) throw new Error("Glyph: Canvas 2D unavailable for image conversion.");
    f.fillStyle = "#000", f.fillRect(0, 0, i, h), f.imageSmoothingEnabled = !0, f.imageSmoothingQuality = "high";
    const u = s.fit ?? "cover";
    if (u === "fill")
      f.drawImage(t, 0, 0, i, h);
    else {
      const d = u === "cover" ? Math.max(i / a, h / c) : Math.min(i / a, h / c), p = a * d, m = c * d;
      f.drawImage(t, (i - p) / 2, (h - m) / 2, p, m);
    }
    let g;
    try {
      g = f.getImageData(0, 0, i, h).data;
    } catch (d) {
      throw new Error(
        `Glyph: the image's pixels cannot be read — it was loaded from another origin without CORS. Set crossOrigin = "anonymous" and serve it with Access-Control-Allow-Origin. (${d instanceof Error ? d.message : d})`
      );
    }
    const x = Number.isFinite(s.brightness) ? s.brightness : 1, b = Number.isFinite(s.contrast) ? s.contrast : 1, v = s.gamma !== void 0 && s.gamma > 0 ? s.gamma : 1, k = M(s.maxLevel ?? 15), R = s.dither ?? "ordered", y = new Float32Array(i * h);
    for (let d = 0, p = 0; d < y.length; d++, p += 4) {
      let m = (0.2126 * g[p] + 0.7152 * g[p + 1] + 0.0722 * g[p + 2]) / 255;
      m = (m - 0.5) * b + 0.5, m *= x, m = m <= 0 ? 0 : m >= 1 ? 1 : v === 1 ? m : Math.pow(m, 1 / v), y[d] = (s.invert ? 1 - m : m) * k;
    }
    const A = new Uint8Array(i * h);
    if (R === "diffusion")
      for (let d = 0; d < h; d++) {
        const p = (d & 1) === 0;
        for (let m = 0; m < i; m++) {
          const C = p ? m : i - 1 - m, S = d * i + C, L = y[S], H = L <= 0 ? 0 : L >= k ? k : Math.round(L);
          A[S] = H;
          const $ = L - H, P = p ? 1 : -1, I = C + P;
          if (I >= 0 && I < i && (y[S + P] += $ * (7 / 16)), d + 1 < h) {
            const U = S + i, _ = C - P;
            _ >= 0 && _ < i && (y[U - P] += $ * (3 / 16)), y[U] += $ * (5 / 16), I >= 0 && I < i && (y[U + P] += $ * (1 / 16));
          }
        }
      }
    else if (R === "none")
      for (let d = 0; d < A.length; d++) A[d] = M(y[d]);
    else
      for (let d = 0; d < h; d++)
        for (let p = 0; p < i; p++) A[d * i + p] = Math.min(k, O(p, d, y[d * i + p]));
    return s.radius === void 0 ? this.blit(A, i, h, e.x, e.y) : this.scoped((d) => {
      d.clipRound({ x: Math.round(e.x), y: Math.round(e.y), width: i, height: h }, s.radius), d.blit(A, i, h, e.x, e.y);
    });
  }
  /** Compose another raster onto this one. */
  drawRaster(t, e = 0, s = 0, i = 1, h = "over") {
    return this.scoped(() => {
      this.ctx.globalAlpha = G(i), this.ctx.globalCompositeOperation = h === "add" ? "lighter" : "source-over", this.ctx.imageSmoothingEnabled = !0, this.ctx.drawImage(t.element, e, s, t.width, t.height);
    });
  }
  /**
   * Compose part of another raster onto this one, stretched or shrunk to fit:
   * the `from` rect of `other` lands in the `to` rect here. This is how a
   * picture of something is zoomed, cropped or flown across the screen without
   * drawing the thing again.
   */
  drawRasterRect(t, e, s, i = 1, h = "over") {
    return !(e.width > 0) || !(e.height > 0) || !(s.width > 0) || !(s.height > 0) ? this : this.scoped(() => {
      const n = t.scale;
      this.ctx.globalAlpha = G(i), this.ctx.globalCompositeOperation = h === "add" ? "lighter" : "source-over", this.ctx.imageSmoothingEnabled = !0, this.ctx.imageSmoothingQuality = "high", this.ctx.drawImage(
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
    const i = G(t);
    if (i <= 0) return this;
    if (i >= 1 && s === "over") return this.scoped((n) => e(n));
    const h = this.borrow();
    try {
      h.erase(), h.ctx.save(), h.ctx.setTransform(this.ctx.getTransform());
      try {
        e(h);
      } finally {
        h.ctx.restore();
      }
      this.ctx.save(), this.ctx.setTransform(1, 0, 0, 1, 0, 0), this.ctx.globalAlpha = i, this.ctx.globalCompositeOperation = s === "add" ? "lighter" : "source-over", this.ctx.imageSmoothingEnabled = !1, this.ctx.drawImage(h.canvas, 0, 0), this.ctx.restore();
    } finally {
      this.pool.free.push(h);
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
    const i = G(e);
    if (i <= 0) return this;
    if (i >= 1) return this.drawRaster(t);
    const h = Math.max(1, Math.round(s)) * this.scale, n = Math.max(1, Math.round(i * 64)), r = this.ditherTile(h, n), a = this.borrow();
    try {
      const c = a.ctx;
      c.save(), c.setTransform(1, 0, 0, 1, 0, 0), c.globalAlpha = 1, c.globalCompositeOperation = "copy", c.fillStyle = c.createPattern(r, "repeat") ?? "#fff", c.fillRect(0, 0, a.canvas.width, a.canvas.height), c.globalCompositeOperation = "source-in", c.imageSmoothingEnabled = !1, c.drawImage(t.canvas, 0, 0, a.canvas.width, a.canvas.height), c.restore(), this.ctx.save(), this.ctx.setTransform(1, 0, 0, 1, 0, 0), this.ctx.globalAlpha = 1, this.ctx.globalCompositeOperation = "source-over", this.ctx.imageSmoothingEnabled = !1, this.ctx.drawImage(a.canvas, 0, 0), this.ctx.restore();
    } finally {
      this.pool.free.push(a);
    }
    return this;
  }
  /** One repeat of an 8×8 ordered screen with `step` of its 64 dots set. */
  ditherTile(t, e) {
    const s = `${t}:${e}`, i = this.ditherTiles.get(s);
    if (i) return i;
    const h = this.makeCanvas(t * 8, t * 8);
    h.width = t * 8, h.height = t * 8;
    const n = h.getContext("2d");
    if (!n) throw new Error("Glyph: Canvas 2D unavailable for a dither screen.");
    n.fillStyle = "#fff";
    for (let r = 0; r < 8; r++)
      for (let a = 0; a < 8; a++)
        st[r * 8 + a] < e && n.fillRect(a * t, r * t, t, t);
    return this.ditherTiles.set(s, h), h;
  }
  /**
   * Take a spare transparent layer the size of this raster. It draws the way
   * this raster does at the moment it is borrowed, whatever it was used for
   * last: same surface style, same font, same style observer.
   */
  borrow() {
    const t = this.pool ??= { free: [], all: [] };
    let e = t.free.pop();
    return e || (e = new D({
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
    const i = new D({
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
    this.ctx.save(), this.ctx.font = E(t);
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
    this.ctx.save(), this.ctx.font = E(t), this.ctx.textBaseline = "alphabetic";
    const i = this.ctx.measureText("H").actualBoundingBoxAscent || (t.size ?? 16) * 0.72;
    this.ctx.textBaseline = e === "top" ? "top" : e === "bottom" ? "bottom" : "middle";
    const h = this.ctx.measureText("H").actualBoundingBoxAscent;
    return this.ctx.restore(), i - h;
  }
  /**
   * Draw a single line of text.
   * `x` is interpreted according to `hAlign`, `y` according to `vAlign`.
   */
  text(t, e, s, i = {}, h = 15, n = "left", r = "top") {
    this.styleObserver?.(i);
    const a = B(t, i);
    if (a === "") return this;
    this.lintRecords && this.lintText(a, e, s, h);
    const c = this.faceFor(i);
    return c ? this.drawBitmapText(c, a, e, s, i, h, n, r) : this.scoped(() => {
      if (this.ctx.fillStyle = T(h), this.ctx.font = E(i), this.ctx.textBaseline = r === "top" ? "top" : r === "bottom" ? "bottom" : "middle", i.tracking) {
        const l = this.measure(a, i);
        let f = n === "left" ? e : n === "right" ? e - l : e - l / 2;
        this.ctx.textAlign = "left";
        for (const u of a)
          this.ctx.fillText(u, f, s), f += this.ctx.measureText(u).width + i.tracking;
      } else
        this.ctx.textAlign = n === "center" ? "center" : n === "right" ? "right" : "left", this.ctx.fillText(a, e, s);
    });
  }
  /**
   * Bitmap text.
   *
   * Glyphs are blitted from a pre-tinted atlas at whole logical pixels, so the
   * coverage committed to the repository is the coverage on the glasses — no
   * host font stack, no subpixel positioning, no drift between machines.
   */
  drawBitmapText(t, e, s, i, h, n, r, a) {
    const c = h.tracking ?? 0, l = t.measure(e, c), f = h.leading ?? t.lineHeight, u = r === "left" ? s : r === "right" ? s - l : s - l / 2, x = (a === "top" ? i : a === "bottom" ? i - f : i - f / 2) + t.ascent, b = t.tintedAtlas(M(n), this.makeCanvas);
    return this.scoped(() => {
      this.ctx.imageSmoothingEnabled = !1;
      let v = u;
      for (const k of e) {
        const R = t.face.glyphs[k];
        if (!R) {
          v += t.face.fallbackAdvance + c;
          continue;
        }
        const [y, A, d, p, m, C, S] = R;
        d > 0 && p > 0 && this.ctx.drawImage(
          b,
          y,
          A,
          d,
          p,
          Math.round(v + m),
          Math.round(x - C),
          d,
          p
        ), v += S + c;
      }
    });
  }
  /**
   * Draw text into a box, with wrapping, alignment and ellipsis.
   * Returns the height actually consumed, so callers can flow content.
   */
  textBox(t, e, s = {}, i = 15, h = {}) {
    const n = h.hAlign ?? "left", r = h.vAlign ?? "top", a = X(s), c = h.maxLines ?? Math.max(1, Math.floor(e.height / a)), l = h.wrap === !1 ? [Z(this.measure, t, s, e.width)] : tt(this.measure, t, s, e.width, c), f = l.length * a, u = r === "top" ? e.y : r === "bottom" ? e.y + e.height - f : e.y + (e.height - f) / 2, g = n === "left" ? e.x : n === "right" ? e.x + e.width : e.x + e.width / 2;
    return l.forEach((x, b) => {
      this.text(x, g, u + b * a + a / 2, s, i, n, "middle");
    }), f;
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
    const e = this.scale, s = this.ctx.getImageData(0, 0, this.width * e, this.height * e).data, i = t && t.length === this.width * this.height ? t : new Uint8Array(this.width * this.height), h = e * e, n = this.width * e * 4, r = this.brightness / (h * 17);
    if (this.transparent) {
      for (let a = 0; a < this.height; a++) {
        const c = a * this.width;
        for (let l = 0; l < this.width; l++) {
          let f = 0;
          for (let u = 0; u < e; u++) {
            let g = (a * e + u) * n + l * e * 4;
            for (let x = 0; x < e; x++, g += 4) f += s[g] * s[g + 3] / 255;
          }
          i[c + l] = M(f * r);
        }
      }
      return i;
    }
    for (let a = 0; a < this.height; a++) {
      const c = a * this.width;
      for (let l = 0; l < this.width; l++) {
        let f = 0;
        for (let u = 0; u < e; u++) {
          let g = (a * e + u) * n + l * e * 4;
          for (let x = 0; x < e; x++, g += 4) f += s[g];
        }
        i[c + l] = M(f * r);
      }
    }
    return i;
  }
}
const j = 4, w = (o, t, e, s, i) => ({ id: o, name: `t${o - 10}`, x: t, y: e, width: s, height: i, zOrder: o - 9 }), N = {
  name: "quadrants",
  note: "288×144 ×4 — the SDK reference layout. Good default.",
  tiles: [w(10, 0, 0, 288, 144), w(11, 288, 0, 288, 144), w(12, 0, 144, 288, 144), w(13, 288, 144, 288, 144)]
}, it = {
  name: "bands",
  note: "576×72 ×4 — for screens that change in horizontal strips (status bar, header, body, footer).",
  tiles: [w(10, 0, 0, 576, 72), w(11, 0, 72, 576, 72), w(12, 0, 144, 576, 72), w(13, 0, 216, 576, 72)]
}, ht = {
  name: "columns",
  note: "144×288 ×4 — for side-by-side panels that update independently.",
  tiles: [w(10, 0, 0, 144, 288), w(11, 144, 0, 144, 288), w(12, 288, 0, 144, 288), w(13, 432, 0, 144, 288)]
}, nt = {
  name: "chrome",
  note: "576×32 status strip + three 192×256 panels — isolates chrome from content.",
  tiles: [w(10, 0, 0, 576, 32), w(11, 0, 32, 192, 256), w(12, 192, 32, 192, 256), w(13, 384, 32, 192, 256)]
}, rt = {
  name: "hero",
  note: "426×288 hero + a 150-wide rail in three stacked tiles.",
  tiles: [w(10, 0, 0, 426, 288), w(11, 426, 0, 150, 96), w(12, 426, 96, 150, 96), w(13, 426, 192, 150, 96)]
}, mt = {
  quadrants: N,
  bands: it,
  columns: ht,
  chrome: nt,
  hero: rt
};
function at(o, t = 576, e = 288) {
  const s = [];
  o.tiles.length > j && s.push(`${o.tiles.length} tiles exceeds the ${j}-container hardware limit (the simulator will accept it; the glasses will not).`);
  const i = new Uint8Array(t * e);
  for (const r of o.tiles) {
    if (r.width % 2 !== 0 && s.push(`tile "${r.name}" has odd width ${r.width}; Gray4 packs two pixels per byte.`), r.x < 0 || r.y < 0 || r.x + r.width > t || r.y + r.height > e) {
      s.push(`tile "${r.name}" (${r.x},${r.y} ${r.width}×${r.height}) falls outside the ${t}×${e} surface.`);
      continue;
    }
    for (let a = 0; a < r.height; a++) {
      const c = (r.y + a) * t + r.x;
      for (let l = 0; l < r.width; l++) i[c + l]++;
    }
  }
  const h = i.reduce((r, a) => r + (a === 0 ? 1 : 0), 0), n = i.reduce((r, a) => r + (a > 1 ? 1 : 0), 0);
  return h && s.push(`${h} pixels are not covered by any tile.`), n && s.push(`${n} pixels are covered by more than one tile.`), s;
}
class wt {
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
class bt {
  raster;
  tileLayout;
  levels;
  /** One packed Gray4 buffer per tile, reused between frames. */
  packed;
  constructor(t = {}) {
    this.raster = new D(t), this.tileLayout = t.tileLayout ?? N;
    const e = at(this.tileLayout, this.raster.width, this.raster.height);
    if (e.length > 0)
      throw new Error(`Glyph: invalid tile layout "${this.tileLayout.name}":
  ${e.join(`
  `)}`);
    this.levels = new Uint8Array(this.raster.width * this.raster.height), this.packed = this.tileLayout.tiles.map((s) => new Uint8Array(s.width * s.height >> 1));
  }
  get width() {
    return this.raster.width;
  }
  get height() {
    return this.raster.height;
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
    const e = this.raster.width, s = this.tileLayout.tiles.map((i, h) => {
      const n = this.packed[h], { x: r, y: a, width: c, height: l } = i;
      let f = 0;
      for (let u = 0; u < l; u++) {
        let g = (a + u) * e + r;
        for (let x = 0; x < c; x += 2, g += 2)
          n[f++] = (t[g] & 15) << 4 | t[g + 1] & 15;
      }
      return {
        id: i.id,
        name: i.name,
        rect: { x: r, y: a, width: c, height: l },
        pixels: n,
        hash: V(n)
      };
    });
    return { width: e, height: this.raster.height, pixels: t, tiles: s };
  }
}
export {
  ft as A,
  Y as B,
  ut as C,
  J as D,
  tt as E,
  bt as G,
  ot as L,
  j as M,
  wt as T,
  pt as a,
  dt as b,
  M as c,
  N as d,
  D as e,
  xt as f,
  ct as g,
  it as h,
  nt as i,
  ht as j,
  rt as k,
  X as l,
  mt as m,
  lt as n,
  F as o,
  B as p,
  O as q,
  E as r,
  q as s,
  Z as t,
  gt as u,
  at as v,
  W as w,
  T as x,
  K as y,
  V as z
};
