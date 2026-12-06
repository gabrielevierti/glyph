/**
 * Shapes in motion: measuring a path, drawing part of one, and turning one
 * into another.
 *
 * A `GlyphPath` is a list of drawing commands, which is the right thing to
 * replay into a canvas and the wrong thing to do arithmetic on — there is no
 * sensible halfway point between a curve command and a line command. So all of
 * this works on *contours*: each unbroken run of a path, reduced to a chain of
 * short straight segments. Chains can be measured, cut and blended point by
 * point, and at the sizes this display draws them nobody can tell.
 *
 * Nothing here draws. Hand what comes back to `raster.path()`.
 */
import { GlyphPath } from "./path.js";
import type { Point } from "./types.js";

/** One unbroken run of a path, as straight segments. */
export interface Contour {
  points: Point[];
  /** The last point joins back to the first. */
  closed: boolean;
  /** Total length in path units, the closing segment included. */
  length: number;
}

const TAU = Math.PI * 2;
const distance = (a: Point, b: Point): number => Math.hypot(b.x - a.x, b.y - a.y);

interface Flattened { commands: number; step: number; contours: Contour[]; }
const flattened = new WeakMap<GlyphPath, Flattened>();

/**
 * Break a path into contours. `step` is the longest segment a curve is cut
 * into, in path units: the default suits icons on their 24-unit grid, and a
 * path drawn in screen pixels is smooth at 2 or 3.
 *
 * The result is cached on the path, so asking again each frame is free.
 */
export function contours(path: GlyphPath, step = 0.75): Contour[] {
  const cached = flattened.get(path);
  if (cached && cached.commands === path.commands.length && cached.step === step) return cached.contours;

  const seg = step > 0 ? step : 0.75;
  const out: Contour[] = [];
  let points: Point[] = [];
  let closed = false;
  // Where the pen is, and where the subpath it is drawing began.
  const pen: { at: Point | null; start: Point | null } = { at: null, start: null };

  const finish = (): void => {
    if (points.length >= 2) {
      // A run that ends where it began is a loop, whether or not it said so.
      if (!closed && points.length > 2 && distance(points[0], points[points.length - 1]) < 1e-6) {
        points.pop();
        closed = true;
      }
      let length = 0;
      for (let i = 1; i < points.length; i++) length += distance(points[i - 1], points[i]);
      if (closed) length += distance(points[points.length - 1], points[0]);
      out.push({ points, closed, length });
    }
    points = [];
    closed = false;
  };
  const begin = (p: Point): void => { finish(); points = [p]; pen.start = p; pen.at = p; };
  const lineTo = (p: Point): void => {
    if (!pen.at) { begin(p); return; }
    if (points.length === 0) points = [pen.at];
    points.push(p);
    pen.at = p;
  };
  const pieces = (length: number, least: number): number =>
    Math.max(least, Math.min(256, Math.ceil(length / seg)));

  for (const c of path.commands) {
    switch (c.op) {
      case "M": begin({ x: c.x, y: c.y }); break;
      case "L": lineTo({ x: c.x, y: c.y }); break;
      case "Q": {
        const p0 = pen.at ?? { x: c.cx, y: c.cy };
        if (!pen.at) begin(p0);
        const n = pieces(distance(p0, { x: c.cx, y: c.cy }) + distance({ x: c.cx, y: c.cy }, c), 4);
        for (let i = 1; i <= n; i++) {
          const t = i / n, u = 1 - t;
          lineTo({ x: u * u * p0.x + 2 * u * t * c.cx + t * t * c.x, y: u * u * p0.y + 2 * u * t * c.cy + t * t * c.y });
        }
        break;
      }
      case "C": {
        const p0 = pen.at ?? { x: c.c1x, y: c.c1y };
        if (!pen.at) begin(p0);
        const n = pieces(
          distance(p0, { x: c.c1x, y: c.c1y }) + Math.hypot(c.c2x - c.c1x, c.c2y - c.c1y) + Math.hypot(c.x - c.c2x, c.y - c.c2y), 4
        );
        for (let i = 1; i <= n; i++) {
          const t = i / n, u = 1 - t;
          lineTo({
            x: u * u * u * p0.x + 3 * u * u * t * c.c1x + 3 * u * t * t * c.c2x + t * t * t * c.x,
            y: u * u * u * p0.y + 3 * u * u * t * c.c1y + 3 * u * t * t * c.c2y + t * t * t * c.y
          });
        }
        break;
      }
      case "A": {
        // The same reading of the angles a canvas gives them.
        let sweep = c.end - c.start;
        if (!c.ccw) sweep = sweep >= TAU ? TAU : ((sweep % TAU) + TAU) % TAU;
        else sweep = sweep <= -TAU ? -TAU : -((((-sweep) % TAU) + TAU) % TAU);
        const r = Math.max(0, c.r);
        const first = { x: c.cx + Math.cos(c.start) * r, y: c.cy + Math.sin(c.start) * r };
        if (!pen.at) begin(first);
        else if (distance(pen.at, first) > 1e-6) lineTo(first);
        const n = pieces(Math.abs(sweep) * r, 8);
        for (let i = 1; i <= n; i++) {
          const a = c.start + (sweep * i) / n;
          lineTo({ x: c.cx + Math.cos(a) * r, y: c.cy + Math.sin(a) * r });
        }
        break;
      }
      case "Z": {
        if (points.length >= 2) closed = true;
        finish();
        pen.at = pen.start;          // a path may carry on from where the loop began
        break;
      }
    }
  }
  finish();
  flattened.set(path, { commands: path.commands.length, step, contours: out });
  return out;
}

/** Length of a path, in its own units: every contour, end to end. */
export function pathLength(path: GlyphPath, step?: number): number {
  return contours(path, step).reduce((sum, c) => sum + c.length, 0);
}

/** The segments of a contour as one open chain, the closing one included. */
function chain(c: Contour): Point[] {
  return c.closed ? [...c.points, c.points[0]] : c.points;
}

/** The stretch of a chain between two distances along it. */
function slice(points: Point[], from: number, to: number): Point[] {
  const out: Point[] = [];
  let travelled = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = distance(a, b);
    const next = travelled + length;
    if (next >= from && travelled <= to) {
      const lo = length > 0 ? Math.max(0, (from - travelled) / length) : 0;
      const hi = length > 0 ? Math.min(1, (to - travelled) / length) : 1;
      if (out.length === 0) out.push({ x: a.x + (b.x - a.x) * lo, y: a.y + (b.y - a.y) * lo });
      out.push({ x: a.x + (b.x - a.x) * hi, y: a.y + (b.y - a.y) * hi });
    }
    travelled = next;
    if (travelled > to) break;
  }
  return out;
}

export interface TrimOptions {
  /**
   * `sequence` treats the whole path as one line, so its contours appear one
   * after another, like handwriting. `together` trims every contour by the
   * same fraction, so they all grow at once. Default `sequence`.
   */
  mode?: "sequence" | "together";
  step?: number;
}

/**
 * The part of a path between two fractions of its length, 0..1. Animate `end`
 * from 0 to 1 and a line draws itself; animate both and a dash travels along
 * it. The whole path (0 to 1) comes back untouched.
 */
export function trimPath(path: GlyphPath, start: number, end: number, options: TrimOptions = {}): GlyphPath {
  const lo = Number.isFinite(start) ? Math.max(0, Math.min(1, start)) : 0;
  const hi = Number.isFinite(end) ? Math.max(0, Math.min(1, end)) : 0;
  if (lo <= 0 && hi >= 1) return path;
  const out = new GlyphPath();
  if (hi <= lo) return out;

  const all = contours(path, options.step);
  const together = options.mode === "together";
  const total = all.reduce((sum, c) => sum + c.length, 0);
  let before = 0;
  for (const c of all) {
    const from = together ? lo * c.length : lo * total - before;
    const to = together ? hi * c.length : hi * total - before;
    before += c.length;
    // A contour with no length — a dot — is there once the trim has reached it.
    if (c.length > 0 ? to <= 0 || from >= c.length : from > 0 || to < 0) continue;
    const part = slice(chain(c), Math.max(0, from), Math.min(c.length, to));
    if (part.length >= 2) out.polyline(part);
  }
  return out;
}

/**
 * Where a path is at a fraction of its length, and which way it is heading
 * there (radians, 0 = east). For running a marker along a route.
 */
export function pointAt(path: GlyphPath, t: number, step?: number): { x: number; y: number; angle: number } {
  const all = contours(path, step);
  const total = all.reduce((sum, c) => sum + c.length, 0);
  let want = (Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0) * total;
  let last: { x: number; y: number; angle: number } = { x: 0, y: 0, angle: 0 };
  for (const c of all) {
    const points = chain(c);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const length = distance(a, b);
      const angle = length > 0 ? Math.atan2(b.y - a.y, b.x - a.x) : last.angle;
      if (want <= length) {
        const k = length > 0 ? want / length : 0;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, angle };
      }
      want -= length;
      last = { x: b.x, y: b.y, angle };
    }
  }
  return last;
}

// ─────────────────────────────────────────────────────────────────────────────
// Morphing
// ─────────────────────────────────────────────────────────────────────────────

/** `count` points spaced evenly along a chain, as x,y pairs. */
function resample(points: Point[], count: number): Float64Array {
  const out = new Float64Array(count * 2);
  let total = 0;
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i]);
  if (!(total > 0) || count < 2) {
    for (let i = 0; i < count; i++) { out[i * 2] = points[0].x; out[i * 2 + 1] = points[0].y; }
    return out;
  }
  let segment = 1;
  let travelled = 0;
  let length = distance(points[0], points[1]);
  for (let i = 0; i < count; i++) {
    const want = (total * i) / (count - 1);
    while (segment < points.length - 1 && travelled + length < want) {
      travelled += length;
      segment++;
      length = distance(points[segment - 1], points[segment]);
    }
    const k = length > 0 ? Math.min(1, (want - travelled) / length) : 0;
    const a = points[segment - 1], b = points[segment];
    out[i * 2] = a.x + (b.x - a.x) * k;
    out[i * 2 + 1] = a.y + (b.y - a.y) * k;
  }
  return out;
}

function centroid(c: Contour): Point {
  const points = chain(c);
  let x = 0, y = 0, weight = 0;
  for (let i = 1; i < points.length; i++) {
    const length = distance(points[i - 1], points[i]);
    x += ((points[i - 1].x + points[i].x) / 2) * length;
    y += ((points[i - 1].y + points[i].y) / 2) * length;
    weight += length;
  }
  return weight > 0 ? { x: x / weight, y: y / weight } : { ...c.points[0] };
}

/** The point on a contour nearest to `p`. */
function nearestOn(c: Contour, p: Point): Point {
  const points = chain(c);
  let best = Infinity;
  let found = points[0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const length2 = dx * dx + dy * dy;
    const k = length2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2)) : 0;
    const q = { x: a.x + dx * k, y: a.y + dy * k };
    const d = distance(p, q);
    if (d < best) { best = d; found = q; }
  }
  return found;
}

/**
 * Line a loop up against another chain: which point it should start from, and
 * which way round it should go, so that every point has the least distance to
 * travel. Without this a circle turning into a square may spin half a turn on
 * the way, or turn itself inside out.
 */
function alignLoop(loop: Float64Array, fixed: Float64Array, count: number, wrapsBack: boolean): Float64Array {
  let best = Infinity, bestShift = 0, bestFlip = false;
  for (const flip of [false, true]) {
    for (let shift = 0; shift < count; shift++) {
      let cost = 0;
      const steps = wrapsBack ? count + 1 : count;
      for (let i = 0; i < steps && cost < best; i++) {
        const j = (((flip ? -i : i) + shift) % count + count) % count;
        const dx = loop[j * 2] - fixed[i * 2], dy = loop[j * 2 + 1] - fixed[i * 2 + 1];
        cost += dx * dx + dy * dy;
      }
      if (cost < best) { best = cost; bestShift = shift; bestFlip = flip; }
    }
  }
  const steps = wrapsBack ? count + 1 : count;
  const out = new Float64Array(steps * 2);
  for (let i = 0; i < steps; i++) {
    const j = (((bestFlip ? -i : i) + bestShift) % count + count) % count;
    out[i * 2] = loop[j * 2];
    out[i * 2 + 1] = loop[j * 2 + 1];
  }
  return out;
}

function reversed(points: Float64Array): Float64Array {
  const n = points.length / 2;
  const out = new Float64Array(points.length);
  for (let i = 0; i < n; i++) {
    out[i * 2] = points[(n - 1 - i) * 2];
    out[i * 2 + 1] = points[(n - 1 - i) * 2 + 1];
  }
  return out;
}

function travel(a: Float64Array, b: Float64Array): number {
  let cost = 0;
  for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; cost += d * d; }
  return cost;
}

interface Pair { a: Float64Array; b: Float64Array; closed: boolean; }

export interface PathMorphOptions {
  /** Longest segment a curve is cut into, in path units. Default 0.75. */
  step?: number;
}

/**
 * One shape turning into another.
 *
 * Both paths are cut into contours and every contour is matched with the
 * nearest one in the other shape. Where the counts differ, the ones left over
 * do not simply appear or vanish. A sizeable one splits off from its nearest
 * neighbour, or merges into it: a play triangle becomes *both* bars of a pause
 * sign. A small one grows out of the nearest point on that neighbour's
 * outline, or retracts into it: a sun's rays draw back into the moon. Matched
 * contours are then sampled at the same number of points, lined up so nothing
 * has to cross itself, and blended point by point.
 *
 * The matching is done once, here; `at()` is a handful of multiplications, so
 * build one of these and keep it. The two ends come back as the original
 * paths, so a morph at rest is pixel-for-pixel the shape it started as.
 */
export class PathMorph {
  readonly from: GlyphPath;
  readonly to: GlyphPath;
  private pairs: Pair[] = [];

  constructor(from: GlyphPath, to: GlyphPath, options: PathMorphOptions = {}) {
    this.from = from;
    this.to = to;
    const step = options.step !== undefined && options.step > 0 ? options.step : 0.75;
    const a = contours(from, step);
    const b = contours(to, step);
    if (a.length === 0 && b.length === 0) return;

    // One empty side: the other grows out of, or shrinks into, its own middle.
    if (a.length === 0 || b.length === 0) {
      const solid = a.length === 0 ? b : a;
      for (const c of solid) {
        const dot: Contour = { points: [centroid(c), centroid(c)], closed: false, length: 0 };
        this.pairs.push(a.length === 0 ? this.pair(dot, c, step) : this.pair(c, dot, step));
      }
      return;
    }

    const fewer = a.length <= b.length ? a : b;
    const more = fewer === a ? b : a;
    const centreFewer = fewer.map(centroid);
    const centreMore = more.map(centroid);
    const partner = new Array<number>(more.length).fill(-1);
    const taken = new Array<boolean>(fewer.length).fill(false);

    // Closest pairs first, each contour of the smaller set used once…
    for (let round = 0; round < fewer.length; round++) {
      let best = Infinity, bi = -1, bj = -1;
      for (let i = 0; i < more.length; i++) {
        if (partner[i] >= 0) continue;
        for (let j = 0; j < fewer.length; j++) {
          if (taken[j]) continue;
          const d = distance(centreMore[i], centreFewer[j]);
          if (d < best) { best = d; bi = i; bj = j; }
        }
      }
      if (bi < 0) break;
      partner[bi] = bj;
      taken[bj] = true;
    }
    // …then whatever is left over goes to the nearest one, which by now is
    // already spoken for. Big enough to be its equal, it shares that contour's
    // whole shape; a fraction of its size, it shares one point on its outline.
    const spare = new Array<boolean>(more.length).fill(false);
    for (let i = 0; i < more.length; i++) {
      if (partner[i] >= 0) continue;
      spare[i] = true;
      let best = Infinity;
      for (let j = 0; j < fewer.length; j++) {
        const d = distance(centreMore[i], centreFewer[j]);
        if (d < best) { best = d; partner[i] = j; }
      }
    }
    for (let i = 0; i < more.length; i++) {
      let other = fewer[partner[i]];
      if (spare[i] && more[i].length < other.length * 0.25) {
        const at = nearestOn(other, centreMore[i]);
        other = { points: [at, { ...at }], closed: false, length: 0 };
      }
      this.pairs.push(more === b ? this.pair(other, more[i], step) : this.pair(more[i], other, step));
    }
  }

  private pair(a: Contour, b: Contour, step: number): Pair {
    const count = Math.max(8, Math.min(192, Math.max(
      a.points.length, b.points.length, Math.ceil(Math.max(a.length, b.length) / step)
    )));

    if (a.closed && b.closed) {
      // `count + 1` samples of the closed chain, less the repeat of the first.
      const pa = resample(chain(a), count + 1).subarray(0, count * 2);
      const pb = resample(chain(b), count + 1).subarray(0, count * 2);
      return { a: Float64Array.from(pa), b: alignLoop(pb, pa, count, false), closed: true };
    }
    if (a.closed || b.closed) {
      // A loop meeting an open line is unrolled from wherever suits the line best.
      const loop = a.closed ? a : b;
      const open = a.closed ? b : a;
      const fixed = resample(open.points, count + 1);
      const ring = resample(chain(loop), count + 1).subarray(0, count * 2);
      const unrolled = alignLoop(ring, fixed, count, true);
      return a.closed ? { a: unrolled, b: fixed, closed: false } : { a: fixed, b: unrolled, closed: false };
    }
    const pa = resample(a.points, count);
    const pb = resample(b.points, count);
    const flipped = reversed(pb);
    return { a: pa, b: travel(pa, flipped) < travel(pa, pb) ? flipped : pb, closed: false };
  }

  /** The shape at `t`: 0 is `from`, 1 is `to`. */
  at(t: number): GlyphPath {
    if (!(t > 0)) return this.from;
    if (t >= 1) return this.to;
    const path = new GlyphPath();
    for (const { a, b, closed } of this.pairs) {
      for (let i = 0; i < a.length; i += 2) {
        const x = a[i] + (b[i] - a[i]) * t;
        const y = a[i + 1] + (b[i + 1] - a[i + 1]) * t;
        if (i === 0) path.moveTo(x, y); else path.lineTo(x, y);
      }
      if (closed) path.close();
    }
    return path;
  }
}

const morphs = new WeakMap<GlyphPath, WeakMap<GlyphPath, PathMorph>>();

/**
 * The shape part-way between two paths. Convenience over `PathMorph`: the
 * matching is cached for the pair, so calling this every frame costs the same
 * as keeping the object yourself.
 */
export function morphPath(from: GlyphPath, to: GlyphPath, t: number): GlyphPath {
  if (!(t > 0)) return from;
  if (t >= 1) return to;
  let inner = morphs.get(from);
  if (!inner) { inner = new WeakMap(); morphs.set(from, inner); }
  let morph = inner.get(to);
  if (!morph) { morph = new PathMorph(from, to); inner.set(to, morph); }
  return morph.at(t);
}
