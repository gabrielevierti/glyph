import { clampGray, ditherGray, grayToCss, grayToRgba } from "./gray.js";
import type { GlyphFont, GlyphFontSet } from "./font.js";
import { GlyphPath } from "./path.js";
import { cachedMeasurer, fontString, leadingOf, prepare, truncate, wrapClamped, type Measurer } from "./text.js";
import type {
  Blend, CanvasFactory, Corners, Gray, HAlign, Paint, Point, Rect, RasterOptions,
  SurfaceStyle, TextStyle, VAlign
} from "./types.js";

const DEFAULT_PAINT: Paint = { width: 1, cap: "round", join: "round", alpha: 1 };

function corners(c: Corners): [number, number, number, number] {
  return typeof c === "number" ? [c, c, c, c] : c;
}

/** One place a glyph was drawn too close in level to what sits behind it. */
export interface ContrastWarning {
  text: string;
  /** Level the text was drawn at. */
  gray: Gray;
  /** Level already on the surface underneath it. */
  background: Gray;
  delta: number;
  x: number;
  y: number;
}

/** How an image is placed in its box. */
export type ImageFit = "cover" | "contain" | "fill";

/**
 * How continuous tone is reduced to 16 levels.
 *
 * `ordered`   — a fixed 4×4 pattern. Stable from frame to frame, so it is the
 *               one to use for anything that animates or sits beside UI.
 * `diffusion` — Floyd–Steinberg. Smoother on photographs, but the pattern
 *               shifts when the image does, which shimmers in motion.
 * `none`      — nearest level. Bands on gradients; fine for flat artwork.
 */
export type DitherMode = "ordered" | "diffusion" | "none";

export interface ImageOptions {
  fit?: ImageFit;
  dither?: DitherMode;
  /** Multiplier on brightness. 1 leaves the image alone. */
  brightness?: number;
  /** Contrast about mid-gray. 1 leaves the image alone. */
  contrast?: number;
  /** Greater than 1 lifts the midtones, which a dim display usually wants. */
  gamma?: number;
  invert?: boolean;
  /** Brightest level the image may use. Lower it to keep a photo from flooding the view. */
  maxLevel?: Gray;
  /** Round the corners of the drawn image. */
  radius?: Corners;
}

/**
 * How text is rasterized.
 *
 * `auto`   — a bitmap face when the installed atlas has one, canvas otherwise.
 * `bitmap` — bitmap only; a missing face throws. Use this in CI, where the
 *            whole point is that the host's fonts cannot influence the output.
 * `canvas` — always the host. Used when generating an atlas.
 */
export type FontMode = "auto" | "bitmap" | "canvas";

/** Offscreen layers a raster lends out for group drawing, and takes back. */
interface LayerPool { free: GlyphRaster[]; all: GlyphRaster[]; }

const unit = (value: number): number => (Number.isFinite(value) ? (value < 0 ? 0 : value > 1 ? 1 : value) : 0);

/**
 * An 8×8 ordered-dither screen: the order, 0..63, in which its dots switch on.
 * Built by the usual recursion, so each quadrant is the previous size's
 * pattern and the dots spread as evenly as 64 of them can.
 */
const BAYER8: number[] = (() => {
  let m = [[0]];
  for (let size = 1; size < 8; size *= 2) {
    const next: number[][] = Array.from({ length: size * 2 }, () => new Array<number>(size * 2).fill(0));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const v = m[y][x] * 4;
        next[y][x] = v;
        next[y][x + size] = v + 2;
        next[y + size][x] = v + 3;
        next[y + size][x + size] = v + 1;
      }
    }
    m = next;
  }
  return m.flat();
})();

/**
 * The drawing surface.
 *
 * Everything is drawn in logical pixels into a supersampled canvas, then
 * resolved down to one byte per pixel at 16 levels. Supersampling is what buys
 * you clean diagonals and curves on a display this small — the averaging step
 * turns coverage into gray levels for free.
 */
export class GlyphRaster {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly ctx: CanvasRenderingContext2D;

  /**
   * How panels and tracks draw themselves. Lives here rather than in a module
   * global, so a layer, a screenshot pass and the live app can disagree — and
   * so two tests running at once cannot corrupt each other's setting.
   */
  surface: SurfaceStyle;

  /** Global output scale, 0..1, applied once at resolve. */
  brightness: number;

  /** Text rasterization policy. See `FontMode`. */
  fontMode: FontMode = "auto";

  /** A compositing layer: see-through wherever nothing has been drawn. */
  readonly transparent: boolean;

  private readonly canvas: HTMLCanvasElement;
  private readonly makeCanvas: CanvasFactory;
  private scratch: HTMLCanvasElement | null = null;
  // Shared between a raster and the same-sized layers made from it, so a
  // screen, its two transition layers and the groups inside them all draw on
  // the same few offscreen canvases rather than each keeping its own.
  private pool: LayerPool | null = null;
  private ownsPool = true;
  private ditherTiles = new Map<string, HTMLCanvasElement>();
  private fontSet: GlyphFontSet | null = null;
  private lintMinDelta = 0;
  private lintRecords: ContrastWarning[] | null = null;
  private styleObserver: ((style: TextStyle) => void) | null = null;

  /**
   * Uncached measurement. Kept separate so `useFont` can rebuild the cache
   * around it without every caller having to re-read `g.measure`.
   */
  private rawMeasure = (text: string, style: TextStyle): number => {
    this.styleObserver?.(style);
    const content = prepare(text, style);
    const font = this.faceFor(style);
    if (font) return font.measure(content, style.tracking ?? 0);

    this.ctx.save();
    this.ctx.font = fontString(style);
    let width: number;
    if (style.tracking) {
      // Measure the way we draw: per character. Measuring the whole string and
      // then drawing it glyph by glyph is how centred tracked labels drift.
      width = 0;
      let count = 0;
      for (const ch of content) { width += this.ctx.measureText(ch).width; count++; }
      if (count > 1) width += style.tracking * (count - 1);
    } else {
      width = this.ctx.measureText(content).width;
    }
    this.ctx.restore();
    return width;
  };

  /**
   * Width of a string in logical pixels. Memoized — wrapping, truncation and
   * `fitStyle` all re-measure the same unchanged labels on every paint.
   */
  measure: Measurer = cachedMeasurer(this.rawMeasure);

  constructor(options: RasterOptions = {}) {
    this.width = options.width ?? 576;
    this.height = options.height ?? 288;
    this.scale = options.supersample ?? 2;
    this.surface = options.surface ?? "outline";
    this.brightness = options.brightness ?? 1;
    this.transparent = options.transparent ?? false;
    this.makeCanvas = options.createCanvas ?? ((w, h) => {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      return c;
    });

    this.canvas = this.makeCanvas(this.width * this.scale, this.height * this.scale);
    this.canvas.width = this.width * this.scale;
    this.canvas.height = this.height * this.scale;

    const ctx = this.canvas.getContext("2d", { alpha: this.transparent, willReadFrequently: true });
    if (!ctx) throw new Error("Glyph: Canvas 2D is unavailable.");
    this.ctx = ctx as CanvasRenderingContext2D;
    this.ctx.scale(this.scale, this.scale);

    if (options.lint) {
      this.enableContrastLint(typeof options.lint === "object" ? options.lint.minDelta : undefined);
    }
    if (this.transparent && options.background === undefined) this.erase();
    else this.clear(options.background ?? 0);
  }

  // ── fonts ────────────────────────────────────────────────────────────────

  /**
   * Install a bitmap font set. Metrics and coverage then come from the atlas
   * rather than from the host, which is what makes a committed snapshot mean
   * anything on a machine other than the one that made it.
   */
  useFont(set: GlyphFontSet | null, mode: FontMode = set ? "auto" : "canvas"): this {
    this.fontSet = set;
    this.fontMode = mode;
    this.measure = cachedMeasurer(this.rawMeasure);
    return this;
  }

  get font(): GlyphFontSet | null { return this.fontSet; }

  /**
   * Report every text style this raster is asked to draw or measure.
   *
   * The atlas builder uses this to discover which faces an app actually needs,
   * rather than making you keep a list in sync by hand — screens use one-off
   * sizes (`{ ...T.numeral, size: 13 }`) constantly, and a face that is missing
   * from the atlas is a face that silently falls back to the host.
   */
  observeStyles(cb: ((style: TextStyle) => void) | null): this {
    this.styleObserver = cb;
    this.measure = cachedMeasurer(this.rawMeasure);
    return this;
  }

  private faceFor(style: TextStyle): GlyphFont | null {
    if (this.fontMode === "canvas") return null;
    const face = this.fontSet?.find(style) ?? null;
    if (!face && this.fontMode === "bitmap") {
      throw new Error(
        `Glyph: no bitmap face for ${fontString(style)} and fontMode is "bitmap". ` +
        "Add the size to tools/build-font.mjs and re-run `npm run font`."
      );
    }
    return face;
  }

  // ── contrast lint ────────────────────────────────────────────────────────

  /**
   * Record any glyph drawn within `minDelta` levels of its background.
   *
   * Ink says how much of the world the UI is hiding. Contrast says whether what
   * it hides it with can be read. Neither shows up in a screenshot on a bright
   * monitor, which is exactly why both are assertions rather than eyeballing.
   */
  enableContrastLint(minDelta = 4): ContrastWarning[] {
    this.lintMinDelta = minDelta;
    this.lintRecords = [];
    return this.lintRecords;
  }

  get contrastWarnings(): ContrastWarning[] { return this.lintRecords ?? []; }

  clearContrastWarnings(): void { if (this.lintRecords) this.lintRecords.length = 0; }

  /** Level currently on the surface at a logical point. */
  sample(x: number, y: number): Gray {
    const dx = Math.max(0, Math.min(this.canvas.width - 1, Math.round(x * this.scale)));
    const dy = Math.max(0, Math.min(this.canvas.height - 1, Math.round(y * this.scale)));
    return clampGray(this.ctx.getImageData(dx, dy, 1, 1).data[0] / 17);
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
  private backdrop(x: number, y: number, spread = 4): Gray {
    let lowest = 15;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -spread; dx <= spread; dx += spread) {
        const level = this.sample(x + dx, y + dy * spread);
        if (level < lowest) lowest = level;
      }
    }
    return lowest;
  }

  private lintText(value: string, x: number, y: number, gray: Gray): void {
    if (!this.lintRecords) return;
    const background = this.backdrop(x, y);
    const delta = Math.abs(gray - background);
    if (delta < this.lintMinDelta) {
      this.lintRecords.push({ text: value, gray, background, delta, x, y });
    }
  }

  // ── state ────────────────────────────────────────────────────────────────

  save(): this { this.ctx.save(); return this; }
  restore(): this { this.ctx.restore(); return this; }

  /** Run `fn` inside a save/restore pair. Clips and transforms cannot leak out. */
  scoped(fn: (g: this) => void): this {
    this.ctx.save();
    try { fn(this); } finally { this.ctx.restore(); }
    return this;
  }

  translate(dx: number, dy: number): this { this.ctx.translate(dx, dy); return this; }
  rotate(radians: number): this { this.ctx.rotate(radians); return this; }
  scaleBy(sx: number, sy = sx): this { this.ctx.scale(sx, sy); return this; }

  /** Rotate about an arbitrary point. */
  rotateAbout(x: number, y: number, radians: number): this {
    this.ctx.translate(x, y);
    this.ctx.rotate(radians);
    this.ctx.translate(-x, -y);
    return this;
  }

  clipRect(r: Rect): this {
    this.ctx.beginPath();
    this.ctx.rect(r.x, r.y, r.width, r.height);
    this.ctx.clip();
    return this;
  }

  clipRound(r: Rect, radius: Corners): this {
    this.ctx.beginPath();
    this.ctx.roundRect(r.x, r.y, r.width, r.height, corners(radius));
    this.ctx.clip();
    return this;
  }

  clipCircle(cx: number, cy: number, radius: number): this {
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    this.ctx.clip();
    return this;
  }

  clipPath(path: GlyphPath, x = 0, y = 0, scale = 1): this {
    path.apply(this.ctx, x, y, scale);
    this.ctx.clip();
    return this;
  }

  // ── painting helpers ─────────────────────────────────────────────────────

  private paint(p: Paint | undefined, defaultFill?: Gray): Paint {
    const merged = { ...DEFAULT_PAINT, ...p };
    if (merged.fill === undefined && merged.stroke === undefined && defaultFill !== undefined) {
      merged.fill = defaultFill;
    }
    return merged;
  }

  private stroke(p: Paint): void {
    if (p.stroke === undefined) return;
    this.ctx.strokeStyle = grayToCss(p.stroke);
    this.ctx.lineWidth = p.width ?? 1;
    this.ctx.lineCap = p.cap ?? "round";
    this.ctx.lineJoin = p.join ?? "round";
    this.ctx.setLineDash(p.dash ?? []);
    this.ctx.lineDashOffset = p.dashOffset ?? 0;
    this.ctx.stroke();
    this.ctx.setLineDash([]);
  }

  private fillAndStroke(p: Paint): void {
    this.ctx.globalAlpha = p.alpha ?? 1;
    if (p.fill !== undefined) {
      this.ctx.fillStyle = grayToCss(p.fill);
      this.ctx.fill();
    }
    this.stroke(p);
    this.ctx.globalAlpha = 1;
  }

  // ── primitives ───────────────────────────────────────────────────────────

  clear(gray: Gray = 0): this {
    return this.scoped(() => {
      this.ctx.globalAlpha = 1;
      this.ctx.fillStyle = grayToCss(gray);
      this.ctx.fillRect(0, 0, this.width, this.height);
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
  erase(r?: Rect): this {
    return this.scoped(() => {
      this.ctx.globalAlpha = 1;
      if (!r) this.ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      const area = r ?? { x: 0, y: 0, width: this.width, height: this.height };
      if (this.transparent) {
        this.ctx.clearRect(area.x, area.y, area.width, area.height);
      } else {
        this.ctx.fillStyle = grayToCss(0);
        this.ctx.fillRect(area.x, area.y, area.width, area.height);
      }
    });
  }

  /** Set a single logical pixel. */
  pixel(x: number, y: number, gray: Gray): this {
    return this.scoped(() => {
      this.ctx.fillStyle = grayToCss(gray);
      this.ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
    });
  }

  rect(r: Rect, p?: Paint): this {
    return this.scoped(() => {
      this.ctx.beginPath();
      this.ctx.rect(r.x, r.y, r.width, r.height);
      this.fillAndStroke(this.paint(p, 15));
    });
  }

  roundRect(r: Rect, radius: Corners = 8, p?: Paint): this {
    const max = Math.min(r.width, r.height) / 2;
    const rr = corners(radius).map((v) => Math.max(0, Math.min(v, max))) as [number, number, number, number];
    return this.scoped(() => {
      this.ctx.beginPath();
      this.ctx.roundRect(r.x, r.y, r.width, r.height, rr);
      this.fillAndStroke(this.paint(p, 15));
    });
  }

  circle(cx: number, cy: number, radius: number, p?: Paint): this {
    return this.scoped(() => {
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, Math.max(0, radius), 0, Math.PI * 2);
      this.fillAndStroke(this.paint(p, 15));
    });
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, rotation = 0, p?: Paint): this {
    return this.scoped(() => {
      this.ctx.beginPath();
      this.ctx.ellipse(cx, cy, Math.max(0, rx), Math.max(0, ry), rotation, 0, Math.PI * 2);
      this.fillAndStroke(this.paint(p, 15));
    });
  }

  line(x1: number, y1: number, x2: number, y2: number, p?: Paint): this {
    return this.scoped(() => {
      const paint = this.paint(p);
      this.ctx.globalAlpha = paint.alpha ?? 1;
      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.lineTo(x2, y2);
      this.stroke({ ...paint, stroke: paint.stroke ?? paint.fill ?? 15 });
      this.ctx.globalAlpha = 1;
    });
  }

  /** A line with an arrowhead at its far end. `head` is the head's length in logical pixels. */
  arrow(x1: number, y1: number, x2: number, y2: number, p?: Paint, head = 6): this {
    const paint = this.paint(p);
    const gray = paint.stroke ?? paint.fill ?? 15;
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (!(length > 0)) return this;
    const ux = (x2 - x1) / length;
    const uy = (y2 - y1) / length;
    const size = Math.min(head, length);
    const bx = x2 - ux * size;
    const by = y2 - uy * size;
    const half = size * 0.5;
    // The shaft stops at the base of the head, so a thick stroke cannot poke
    // out past the point.
    this.line(x1, y1, bx, by, { ...p, stroke: gray, fill: undefined, cap: p?.cap ?? "butt" });
    return this.polygon(
      [{ x: x2, y: y2 }, { x: bx - uy * half, y: by + ux * half }, { x: bx + uy * half, y: by - ux * half }],
      { fill: gray, alpha: paint.alpha }
    );
  }

  /** Crisp single-pixel horizontal rule. Snapped so it never lands between pixels. */
  hline(x1: number, x2: number, y: number, gray: Gray = 15, weight = 1): this {
    return this.rect({ x: Math.min(x1, x2), y: Math.round(y), width: Math.abs(x2 - x1), height: weight }, { fill: gray });
  }

  /** Crisp single-pixel vertical rule. */
  vline(x: number, y1: number, y2: number, gray: Gray = 15, weight = 1): this {
    return this.rect({ x: Math.round(x), y: Math.min(y1, y2), width: weight, height: Math.abs(y2 - y1) }, { fill: gray });
  }

  polyline(points: Point[], p?: Paint): this {
    if (points.length < 2) return this;
    return this.scoped(() => {
      const paint = this.paint(p);
      this.ctx.globalAlpha = paint.alpha ?? 1;
      this.ctx.beginPath();
      this.ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) this.ctx.lineTo(points[i].x, points[i].y);
      this.stroke({ ...paint, stroke: paint.stroke ?? paint.fill ?? 15 });
      this.ctx.globalAlpha = 1;
    });
  }

  polygon(points: Point[], p?: Paint): this {
    if (points.length < 2) return this;
    return this.scoped(() => {
      this.ctx.beginPath();
      this.ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) this.ctx.lineTo(points[i].x, points[i].y);
      this.ctx.closePath();
      this.fillAndStroke(this.paint(p, 15));
    });
  }

  /** Regular n-gon. `rotation` 0 puts a vertex at the top. */
  regularPolygon(cx: number, cy: number, radius: number, sides: number, rotation = 0, p?: Paint): this {
    const pts: Point[] = [];
    for (let i = 0; i < sides; i++) {
      const a = rotation - Math.PI / 2 + (i * Math.PI * 2) / sides;
      pts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius });
    }
    return this.polygon(pts, p);
  }

  star(cx: number, cy: number, outer: number, inner: number, points = 5, rotation = 0, p?: Paint): this {
    const pts: Point[] = [];
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = rotation - Math.PI / 2 + (i * Math.PI) / points;
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    return this.polygon(pts, p);
  }

  /** Stroked arc. Angles in radians, 0 = east. */
  arc(cx: number, cy: number, radius: number, start: number, end: number, p?: Paint): this {
    return this.scoped(() => {
      const paint = this.paint(p);
      this.ctx.globalAlpha = paint.alpha ?? 1;
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, Math.max(0, radius), start, end);
      this.stroke({ ...paint, stroke: paint.stroke ?? paint.fill ?? 15 });
      this.ctx.globalAlpha = 1;
    });
  }

  /** Filled pie slice. */
  sector(cx: number, cy: number, radius: number, start: number, end: number, p?: Paint): this {
    return this.scoped(() => {
      this.ctx.beginPath();
      this.ctx.moveTo(cx, cy);
      this.ctx.arc(cx, cy, Math.max(0, radius), start, end);
      this.ctx.closePath();
      this.fillAndStroke(this.paint(p, 15));
    });
  }

  /** Filled annulus segment — a donut slice. */
  ring(cx: number, cy: number, outer: number, inner: number, start = 0, end = Math.PI * 2, p?: Paint): this {
    return this.scoped(() => {
      this.ctx.beginPath();
      this.ctx.arc(cx, cy, Math.max(0, outer), start, end);
      this.ctx.arc(cx, cy, Math.max(0, Math.min(inner, outer)), end, start, true);
      this.ctx.closePath();
      this.fillAndStroke(this.paint(p, 15));
    });
  }

  quad(x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, p?: Paint): this {
    return this.scoped(() => {
      const paint = this.paint(p);
      this.ctx.globalAlpha = paint.alpha ?? 1;
      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.quadraticCurveTo(cx, cy, x2, y2);
      this.stroke({ ...paint, stroke: paint.stroke ?? paint.fill ?? 15 });
      this.ctx.globalAlpha = 1;
    });
  }

  bezier(
    x1: number, y1: number, c1x: number, c1y: number,
    c2x: number, c2y: number, x2: number, y2: number, p?: Paint
  ): this {
    return this.scoped(() => {
      const paint = this.paint(p);
      this.ctx.globalAlpha = paint.alpha ?? 1;
      this.ctx.beginPath();
      this.ctx.moveTo(x1, y1);
      this.ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x2, y2);
      this.stroke({ ...paint, stroke: paint.stroke ?? paint.fill ?? 15 });
      this.ctx.globalAlpha = 1;
    });
  }

  /** Draw a path, optionally translated and scaled. */
  path(path: GlyphPath, x = 0, y = 0, scale = 1, p?: Paint): this {
    return this.scoped(() => {
      path.apply(this.ctx, x, y, scale);
      this.fillAndStroke(this.paint(p, 15));
    });
  }

  /** Smooth curve through a set of points (Catmull-Rom converted to beziers). */
  spline(points: Point[], p?: Paint, tension = 0.5): this {
    if (points.length < 3) return this.polyline(points, p);
    return this.scoped(() => {
      const paint = this.paint(p);
      this.ctx.globalAlpha = paint.alpha ?? 1;
      this.ctx.beginPath();
      this.ctx.moveTo(points[0].x, points[0].y);
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i - 1] ?? points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2] ?? p2;
        this.ctx.bezierCurveTo(
          p1.x + ((p2.x - p0.x) / 6) * tension * 2,
          p1.y + ((p2.y - p0.y) / 6) * tension * 2,
          p2.x - ((p3.x - p1.x) / 6) * tension * 2,
          p2.y - ((p3.y - p1.y) / 6) * tension * 2,
          p2.x, p2.y
        );
      }
      this.stroke({ ...paint, stroke: paint.stroke ?? paint.fill ?? 15 });
      this.ctx.globalAlpha = 1;
    });
  }

  // ── tone: gradients, dither, patterns ────────────────────────────────────

  /**
   * Dithered linear gradient. Canvas gradients band badly once you quantize to
   * 16 levels, so this computes the ramp per logical pixel and applies an
   * ordered dither. It is the difference between a ramp and a staircase.
   */
  gradient(r: Rect, from: number, to: number, angle = Math.PI / 2): this {
    if (!(r.width > 0) || !(r.height > 0)) return this;
    const w = Math.max(1, Math.ceil(r.width));
    const h = Math.max(1, Math.ceil(r.height));
    const buf = new Uint8Array(w * h);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const span = Math.abs(dx) * w + Math.abs(dy) * h || 1;
    const originX = dx < 0 ? w : 0;
    const originY = dy < 0 ? h : 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const t = ((x - originX) * dx + (y - originY) * dy) / span;
        buf[y * w + x] = ditherGray(x, y, from + (to - from) * Math.abs(t));
      }
    }
    return this.blit(buf, w, h, r.x, r.y);
  }

  /** Dithered radial gradient, bright at the centre by default. */
  radialGradient(cx: number, cy: number, radius: number, from: number, to: number): this {
    const size = Math.ceil(radius * 2);
    if (!(size > 0)) return this;
    const buf = new Uint8Array(size * size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - radius, y - radius) / radius;
        buf[y * size + x] = ditherGray(x, y, from + (to - from) * Math.min(1, d));
      }
    }
    return this.blit(buf, size, size, cx - radius, cy - radius);
  }

  /** Fill an area with a fractional gray level using ordered dithering. */
  ditherRect(r: Rect, level: number): this {
    if (!(r.width > 0) || !(r.height > 0)) return this;
    const w = Math.max(1, Math.ceil(r.width));
    const h = Math.max(1, Math.ceil(r.height));
    const buf = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) buf[y * w + x] = ditherGray(x, y, level);
    }
    return this.blit(buf, w, h, r.x, r.y);
  }

  /** Diagonal hatching. `angle` in radians, `spacing` in logical pixels. */
  hatch(r: Rect, spacing = 4, gray: Gray = 6, angle = Math.PI / 4, width = 1): this {
    if (!(spacing > 0)) return this;   // a zero step would never finish
    return this.scoped((g) => {
      g.clipRect(r);
      const diag = Math.hypot(r.width, r.height);
      const dx = Math.cos(angle) * diag;
      const dy = Math.sin(angle) * diag;
      const nx = -Math.sin(angle);
      const ny = Math.cos(angle);
      const cxp = r.x + r.width / 2;
      const cyp = r.y + r.height / 2;
      const steps = Math.ceil(diag / spacing);
      for (let i = -steps; i <= steps; i++) {
        const ox = cxp + nx * i * spacing;
        const oy = cyp + ny * i * spacing;
        g.line(ox - dx / 2, oy - dy / 2, ox + dx / 2, oy + dy / 2, { stroke: gray, width, cap: "butt" });
      }
    });
  }

  /** Regular dot field. Good for backgrounds that need texture without weight. */
  dots(r: Rect, spacing = 6, gray: Gray = 4, radius = 0.6): this {
    if (!(spacing > 0)) return this;
    return this.scoped((g) => {
      g.clipRect(r);
      for (let y = r.y + spacing / 2; y < r.y + r.height; y += spacing) {
        for (let x = r.x + spacing / 2; x < r.x + r.width; x += spacing) {
          g.circle(x, y, radius, { fill: gray });
        }
      }
    });
  }

  /** Grid lines. Useful as a chart backdrop or a design overlay. */
  gridLines(r: Rect, stepX: number, stepY = stepX, gray: Gray = 3): this {
    if (!(stepX > 0) || !(stepY > 0)) return this;
    return this.scoped((g) => {
      g.clipRect(r);
      for (let x = r.x; x <= r.x + r.width; x += stepX) g.vline(x, r.y, r.y + r.height, gray);
      for (let y = r.y; y <= r.y + r.height; y += stepY) g.hline(r.x, r.x + r.width, y, gray);
    });
  }

  /** Copy a level buffer straight onto the surface, nearest-neighbour. */
  blit(pixels: Uint8Array, width: number, height: number, x: number, y: number): this {
    if (!(width > 0) || !(height > 0)) return this;
    if (pixels.length < width * height) {
      throw new Error(`Glyph: blit needs ${width * height} pixels for ${width}×${height}, got ${pixels.length}.`);
    }
    const scratch = this.getScratch(width, height);
    const sctx = scratch.getContext("2d")!;
    const img = sctx.createImageData(width, height);
    img.data.set(grayToRgba(pixels));
    sctx.putImageData(img, 0, 0);
    return this.scoped(() => {
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.drawImage(scratch, Math.round(x), Math.round(y), width, height);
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
  image(source: CanvasImageSource, r: Rect, opts: ImageOptions = {}): this {
    const w = Math.round(r.width);
    const h = Math.round(r.height);
    if (!(w > 0) || !(h > 0)) return this;

    const size = source as { naturalWidth?: number; videoWidth?: number; displayWidth?: number; width?: number | { baseVal?: { value: number } };
      naturalHeight?: number; videoHeight?: number; displayHeight?: number; height?: number | { baseVal?: { value: number } } };
    const dim = (v: unknown): number => (typeof v === "number" ? v : 0);
    const sw = dim(size.naturalWidth) || dim(size.videoWidth) || dim(size.displayWidth) || dim(size.width);
    const sh = dim(size.naturalHeight) || dim(size.videoHeight) || dim(size.displayHeight) || dim(size.height);
    if (!(sw > 0) || !(sh > 0)) return this;          // not loaded yet: nothing to draw

    const scratch = this.getScratch(w, h);
    const sctx = scratch.getContext("2d", { willReadFrequently: true });
    if (!sctx) throw new Error("Glyph: Canvas 2D unavailable for image conversion.");
    sctx.fillStyle = "#000";
    sctx.fillRect(0, 0, w, h);
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";

    const fit = opts.fit ?? "cover";
    if (fit === "fill") {
      sctx.drawImage(source, 0, 0, w, h);
    } else {
      const scale = fit === "cover" ? Math.max(w / sw, h / sh) : Math.min(w / sw, h / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      sctx.drawImage(source, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }

    let data: Uint8ClampedArray;
    try {
      data = sctx.getImageData(0, 0, w, h).data;
    } catch (error) {
      throw new Error(
        "Glyph: the image's pixels cannot be read — it was loaded from another origin without CORS. " +
        `Set crossOrigin = "anonymous" and serve it with Access-Control-Allow-Origin. (${error instanceof Error ? error.message : error})`
      );
    }

    const brightness = Number.isFinite(opts.brightness) ? opts.brightness! : 1;
    const contrast = Number.isFinite(opts.contrast) ? opts.contrast! : 1;
    const gamma = opts.gamma !== undefined && opts.gamma > 0 ? opts.gamma : 1;
    const top = clampGray(opts.maxLevel ?? 15);
    const mode = opts.dither ?? "ordered";

    // Tone, as fractional levels 0..top.
    const tone = new Float32Array(w * h);
    for (let i = 0, j = 0; i < tone.length; i++, j += 4) {
      let v = (0.2126 * data[j] + 0.7152 * data[j + 1] + 0.0722 * data[j + 2]) / 255;
      v = (v - 0.5) * contrast + 0.5;
      v *= brightness;
      v = v <= 0 ? 0 : v >= 1 ? 1 : gamma === 1 ? v : Math.pow(v, 1 / gamma);
      tone[i] = (opts.invert ? 1 - v : v) * top;
    }

    const levels = new Uint8Array(w * h);
    if (mode === "diffusion") {
      // Floyd–Steinberg, serpentine: alternate rows run the other way so the
      // error does not pile up into diagonal worms.
      for (let y = 0; y < h; y++) {
        const forward = (y & 1) === 0;
        for (let step = 0; step < w; step++) {
          const x = forward ? step : w - 1 - step;
          const i = y * w + x;
          const wanted = tone[i];
          const got = wanted <= 0 ? 0 : wanted >= top ? top : Math.round(wanted);
          levels[i] = got;
          const err = wanted - got;
          const ahead = forward ? 1 : -1;
          const nx = x + ahead;
          if (nx >= 0 && nx < w) tone[i + ahead] += err * (7 / 16);
          if (y + 1 < h) {
            const below = i + w;
            const px = x - ahead;
            if (px >= 0 && px < w) tone[below - ahead] += err * (3 / 16);
            tone[below] += err * (5 / 16);
            if (nx >= 0 && nx < w) tone[below + ahead] += err * (1 / 16);
          }
        }
      }
    } else if (mode === "none") {
      for (let i = 0; i < levels.length; i++) levels[i] = clampGray(tone[i]);
    } else {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) levels[y * w + x] = Math.min(top, ditherGray(x, y, tone[y * w + x]));
      }
    }

    if (opts.radius === undefined) return this.blit(levels, w, h, r.x, r.y);
    return this.scoped((layer) => {
      layer.clipRound({ x: Math.round(r.x), y: Math.round(r.y), width: w, height: h }, opts.radius!);
      layer.blit(levels, w, h, r.x, r.y);
    });
  }

  /** Compose another raster onto this one. */
  drawRaster(other: GlyphRaster, x = 0, y = 0, alpha = 1, blend: Blend = "over"): this {
    return this.scoped(() => {
      this.ctx.globalAlpha = unit(alpha);
      this.ctx.globalCompositeOperation = blend === "add" ? "lighter" : "source-over";
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.drawImage(other.element, x, y, other.width, other.height);
    });
  }

  /**
   * Compose part of another raster onto this one, stretched or shrunk to fit:
   * the `from` rect of `other` lands in the `to` rect here. This is how a
   * picture of something is zoomed, cropped or flown across the screen without
   * drawing the thing again.
   */
  drawRasterRect(other: GlyphRaster, from: Rect, to: Rect, alpha = 1, blend: Blend = "over"): this {
    if (!(from.width > 0) || !(from.height > 0) || !(to.width > 0) || !(to.height > 0)) return this;
    return this.scoped(() => {
      const s = other.scale;
      this.ctx.globalAlpha = unit(alpha);
      this.ctx.globalCompositeOperation = blend === "add" ? "lighter" : "source-over";
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = "high";
      this.ctx.drawImage(
        other.element, from.x * s, from.y * s, from.width * s, from.height * s,
        to.x, to.y, to.width, to.height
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
  group(alpha: number, draw: (g: GlyphRaster) => void, blend: Blend = "over"): this {
    const strength = unit(alpha);
    if (strength <= 0) return this;
    if (strength >= 1 && blend === "over") return this.scoped((g) => draw(g));

    const layer = this.borrow();
    try {
      layer.erase();
      layer.ctx.save();
      layer.ctx.setTransform(this.ctx.getTransform());
      try { draw(layer); } finally { layer.ctx.restore(); }

      this.ctx.save();
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.globalAlpha = strength;
      this.ctx.globalCompositeOperation = blend === "add" ? "lighter" : "source-over";
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.drawImage(layer.canvas, 0, 0);
      this.ctx.restore();
    } finally {
      this.pool!.free.push(layer);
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
  withLayer(draw: (layer: GlyphRaster) => void, use: (layer: GlyphRaster) => void): this {
    const layer = this.borrow();
    try {
      layer.erase();
      layer.scoped((g) => draw(g));
      use(layer);
    } finally {
      this.pool!.free.push(layer);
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
  drawRasterDithered(other: GlyphRaster, amount: number, cell = 2): this {
    const share = unit(amount);
    if (share <= 0) return this;
    if (share >= 1) return this.drawRaster(other);
    const size = Math.max(1, Math.round(cell)) * this.scale;        // device pixels per dot
    const step = Math.max(1, Math.round(share * 64));
    const tile = this.ditherTile(size, step);

    const layer = this.borrow();
    try {
      const lctx = layer.ctx;
      lctx.save();
      lctx.setTransform(1, 0, 0, 1, 0, 0);
      lctx.globalAlpha = 1;
      lctx.globalCompositeOperation = "copy";
      lctx.fillStyle = lctx.createPattern(tile, "repeat") ?? "#fff";
      lctx.fillRect(0, 0, layer.canvas.width, layer.canvas.height);
      // Keep the other picture only where the screen has a dot.
      lctx.globalCompositeOperation = "source-in";
      lctx.imageSmoothingEnabled = false;
      lctx.drawImage(other.canvas, 0, 0, layer.canvas.width, layer.canvas.height);
      lctx.restore();

      this.ctx.save();
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.globalAlpha = 1;
      this.ctx.globalCompositeOperation = "source-over";
      this.ctx.imageSmoothingEnabled = false;
      this.ctx.drawImage(layer.canvas, 0, 0);
      this.ctx.restore();
    } finally {
      this.pool!.free.push(layer);
    }
    return this;
  }

  /** One repeat of an 8×8 ordered screen with `step` of its 64 dots set. */
  private ditherTile(size: number, step: number): HTMLCanvasElement {
    const key = `${size}:${step}`;
    const cached = this.ditherTiles.get(key);
    if (cached) return cached;
    const tile = this.makeCanvas(size * 8, size * 8);
    tile.width = size * 8;
    tile.height = size * 8;
    const tctx = tile.getContext("2d");
    if (!tctx) throw new Error("Glyph: Canvas 2D unavailable for a dither screen.");
    tctx.fillStyle = "#fff";
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (BAYER8[y * 8 + x] < step) tctx.fillRect(x * size, y * size, size, size);
      }
    }
    this.ditherTiles.set(key, tile);
    return tile;
  }

  /**
   * Take a spare transparent layer the size of this raster. It draws the way
   * this raster does at the moment it is borrowed, whatever it was used for
   * last: same surface style, same font, same style observer.
   */
  private borrow(): GlyphRaster {
    const pool = (this.pool ??= { free: [], all: [] });
    let layer = pool.free.pop();
    if (!layer) {
      layer = new GlyphRaster({
        width: this.width, height: this.height, supersample: this.scale,
        createCanvas: this.makeCanvas, transparent: true
      });
      layer.pool = pool;
      layer.ownsPool = false;
      pool.all.push(layer);
    }
    layer.surface = this.surface;
    layer.brightness = this.brightness;
    if (layer.fontSet !== this.fontSet || layer.fontMode !== this.fontMode) layer.useFont(this.fontSet, this.fontMode);
    layer.styleObserver = this.styleObserver;
    return layer;
  }

  /**
   * An offscreen raster with the same supersampling — for layers and masks.
   * Inherits surface style, brightness and the installed font, so a layer draws
   * the same way the surface that produced it does.
   */
  layer(width = this.width, height = this.height, options: { transparent?: boolean } = {}): GlyphRaster {
    const child = new GlyphRaster({
      width, height, supersample: this.scale,
      background: options.transparent ? undefined : 0, transparent: options.transparent,
      createCanvas: this.makeCanvas, surface: this.surface, brightness: this.brightness
    });
    if (this.fontSet) child.useFont(this.fontSet, this.fontMode);
    if (width === this.width && height === this.height) {
      child.pool = (this.pool ??= { free: [], all: [] });
      child.ownsPool = false;
    }
    return child;
  }

  private getScratch(w: number, h: number): HTMLCanvasElement {
    if (!this.scratch) this.scratch = this.makeCanvas(w, h);
    if (this.scratch.width !== w || this.scratch.height !== h) {
      this.scratch.width = w;
      this.scratch.height = h;
    }
    return this.scratch;
  }

  get element(): HTMLCanvasElement { return this.canvas; }

  /** Release cached canvases. The raster is unusable afterwards. */
  dispose(): void {
    if (this.pool && this.ownsPool) {
      for (const layer of this.pool.all) layer.dispose();
      this.pool.all.length = 0;
      this.pool.free.length = 0;
    }
    this.pool = null;
    for (const tile of this.ditherTiles.values()) { tile.width = 0; tile.height = 0; }
    this.ditherTiles.clear();
    if (this.scratch) { this.scratch.width = 0; this.scratch.height = 0; }
    this.scratch = null;
    this.fontSet = null;
    this.canvas.width = 0;
    this.canvas.height = 0;
  }

  // ── text ─────────────────────────────────────────────────────────────────

  /** Cap height of the style, useful for optical vertical centring. */
  capHeight(style: TextStyle = {}): number {
    this.styleObserver?.(style);
    const font = this.faceFor(style);
    if (font) return font.capHeight;
    this.ctx.save();
    this.ctx.font = fontString(style);
    const m = this.ctx.measureText("H");
    this.ctx.restore();
    return m.actualBoundingBoxAscent || (style.size ?? 16) * 0.72;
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
  baselineOffset(style: TextStyle = {}, vAlign: VAlign = "top"): number {
    this.styleObserver?.(style);
    const font = this.faceFor(style);
    if (font) {
      const lineHeight = style.leading ?? font.lineHeight;
      return font.ascent - (vAlign === "top" ? 0 : vAlign === "bottom" ? lineHeight : lineHeight / 2);
    }
    this.ctx.save();
    this.ctx.font = fontString(style);
    this.ctx.textBaseline = "alphabetic";
    const cap = this.ctx.measureText("H").actualBoundingBoxAscent || (style.size ?? 16) * 0.72;
    this.ctx.textBaseline = vAlign === "top" ? "top" : vAlign === "bottom" ? "bottom" : "middle";
    const above = this.ctx.measureText("H").actualBoundingBoxAscent;
    this.ctx.restore();
    return cap - above;
  }

  /**
   * Draw a single line of text.
   * `x` is interpreted according to `hAlign`, `y` according to `vAlign`.
   */
  text(
    value: string, x: number, y: number,
    style: TextStyle = {}, gray: Gray = 15,
    hAlign: HAlign = "left", vAlign: VAlign = "top"
  ): this {
    this.styleObserver?.(style);
    const content = prepare(value, style);
    if (content === "") return this;
    if (this.lintRecords) this.lintText(content, x, y, gray);

    const font = this.faceFor(style);
    if (font) return this.drawBitmapText(font, content, x, y, style, gray, hAlign, vAlign);

    return this.scoped(() => {
      this.ctx.fillStyle = grayToCss(gray);
      this.ctx.font = fontString(style);
      this.ctx.textBaseline =
        vAlign === "top" ? "top" : vAlign === "bottom" ? "bottom" : "middle";
      if (style.tracking) {
        // Manual tracking: canvas letterSpacing is not universally available.
        // `measure` sums per-character advances for exactly this reason, so a
        // tracked string lands where it was measured to land.
        const total = this.measure(content, style);
        let cursor = hAlign === "left" ? x : hAlign === "right" ? x - total : x - total / 2;
        this.ctx.textAlign = "left";
        for (const ch of content) {
          this.ctx.fillText(ch, cursor, y);
          cursor += this.ctx.measureText(ch).width + style.tracking;
        }
      } else {
        this.ctx.textAlign = hAlign === "center" ? "center" : hAlign === "right" ? "right" : "left";
        this.ctx.fillText(content, x, y);
      }
    });
  }

  /**
   * Bitmap text.
   *
   * Glyphs are blitted from a pre-tinted atlas at whole logical pixels, so the
   * coverage committed to the repository is the coverage on the glasses — no
   * host font stack, no subpixel positioning, no drift between machines.
   */
  private drawBitmapText(
    font: GlyphFont, content: string, x: number, y: number,
    style: TextStyle, gray: Gray, hAlign: HAlign, vAlign: VAlign
  ): this {
    const tracking = style.tracking ?? 0;
    const total = font.measure(content, tracking);
    const lineHeight = style.leading ?? font.lineHeight;

    const startX = hAlign === "left" ? x : hAlign === "right" ? x - total : x - total / 2;
    const topY = vAlign === "top" ? y : vAlign === "bottom" ? y - lineHeight : y - lineHeight / 2;
    const baseline = topY + font.ascent;
    const atlas = font.tintedAtlas(clampGray(gray), this.makeCanvas);

    return this.scoped(() => {
      this.ctx.imageSmoothingEnabled = false;
      let cursor = startX;
      for (const ch of content) {
        const box = font.face.glyphs[ch];
        if (!box) { cursor += font.face.fallbackAdvance + tracking; continue; }
        const [sx, sy, w, h, left, top, advance] = box;
        if (w > 0 && h > 0) {
          this.ctx.drawImage(
            atlas, sx, sy, w, h,
            Math.round(cursor + left), Math.round(baseline - top), w, h
          );
        }
        cursor += advance + tracking;
      }
    });
  }

  /**
   * Draw text into a box, with wrapping, alignment and ellipsis.
   * Returns the height actually consumed, so callers can flow content.
   */
  textBox(
    value: string, box: Rect, style: TextStyle = {}, gray: Gray = 15,
    opts: { hAlign?: HAlign; vAlign?: VAlign; maxLines?: number; wrap?: boolean } = {}
  ): number {
    const hAlign = opts.hAlign ?? "left";
    const vAlign = opts.vAlign ?? "top";
    const leading = leadingOf(style);
    const maxLines = opts.maxLines ?? Math.max(1, Math.floor(box.height / leading));
    const lines = opts.wrap === false
      ? [truncate(this.measure, value, style, box.width)]
      : wrapClamped(this.measure, value, style, box.width, maxLines);

    const blockHeight = lines.length * leading;
    const startY = vAlign === "top" ? box.y
      : vAlign === "bottom" ? box.y + box.height - blockHeight
        : box.y + (box.height - blockHeight) / 2;
    const anchorX = hAlign === "left" ? box.x
      : hAlign === "right" ? box.x + box.width
        : box.x + box.width / 2;

    lines.forEach((line, i) => {
      this.text(line, anchorX, startY + i * leading + leading / 2, style, gray, hAlign, "middle");
    });
    return blockHeight;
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
  toLevels(out?: Uint8Array): Uint8Array {
    const s = this.scale;
    const src = this.ctx.getImageData(0, 0, this.width * s, this.height * s).data;
    const dst = out && out.length === this.width * this.height
      ? out
      : new Uint8Array(this.width * this.height);
    const samples = s * s;
    const rowStride = this.width * s * 4;
    const gain = this.brightness / (samples * 17);
    if (this.transparent) {
      // A layer on its own: what it would show over an unlit display. Coverage
      // is in the alpha channel here, so it has to be weighed in.
      for (let y = 0; y < this.height; y++) {
        const dstRow = y * this.width;
        for (let x = 0; x < this.width; x++) {
          let sum = 0;
          for (let sy = 0; sy < s; sy++) {
            let i = (y * s + sy) * rowStride + x * s * 4;
            for (let sx = 0; sx < s; sx++, i += 4) sum += (src[i] * src[i + 3]) / 255;
          }
          dst[dstRow + x] = clampGray(sum * gain);
        }
      }
      return dst;
    }
    for (let y = 0; y < this.height; y++) {
      const dstRow = y * this.width;
      for (let x = 0; x < this.width; x++) {
        let sum = 0;
        for (let sy = 0; sy < s; sy++) {
          let i = (y * s + sy) * rowStride + x * s * 4;
          for (let sx = 0; sx < s; sx++, i += 4) sum += src[i];
        }
        dst[dstRow + x] = clampGray(sum * gain);
      }
    }
    return dst;
  }
}
