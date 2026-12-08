import { MAX_TILE_HEIGHT, MAX_TILE_WIDTH, MIN_TILE_SIZE, regions, type Region } from "./frame.js";
import type { Rect, TileLayout } from "./types.js";

/**
 * Choosing where the image containers go, from what a screen actually draws.
 *
 * A page gets four image containers of at most 288×144, and every update to
 * one costs a fixed 150 ms or so before its pixels cost anything. Two things
 * follow. A container that would be empty should not exist — that is 150 ms
 * saved every time the screen is entered. And a container should be no bigger
 * than what it holds: the same five digits cost three times the bytes in a
 * full tile that they cost in one cut to fit, because the empty rows around
 * them are not free.
 *
 * So: look at where the ink is, and wrap the containers around it.
 *
 * `InkMap` remembers where a screen has ever put a lit pixel. `fitLayout`
 * turns that into a layout. `GlyphApp` does both for a screen whose layout is
 * `"auto"`, and `ChangeRecorder` measures what a layout would have cost over a
 * run of frames, for choosing between them by hand.
 */

const CELL = 8;

/**
 * Where ink has been, on a coarse grid.
 *
 * The grid is 8 px, which is finer than any decision made from it and coarse
 * enough that adding a frame costs nothing worth measuring. Marks are only
 * ever added: a layout made from this covers everything the screen has drawn
 * so far, not only what it is drawing now, so something that comes and goes
 * does not cause the page to be rebuilt every time it comes.
 */
export class InkMap {
  readonly width: number;
  readonly height: number;
  readonly cols: number;
  readonly rows: number;
  private cells: Uint8Array;
  private marked = 0;

  constructor(width = 576, height = 288) {
    if (width % CELL || height % CELL) throw new Error(`Glyph: an ink map needs a surface in multiples of ${CELL} px.`);
    this.width = width;
    this.height = height;
    this.cols = width / CELL;
    this.rows = height / CELL;
    this.cells = new Uint8Array(this.cols * this.rows);
  }

  /** Has nothing been drawn yet? */
  get empty(): boolean { return this.marked === 0; }

  /** Note every lit pixel of a resolved frame. Returns true if that marked anywhere new. */
  add(levels: Uint8Array): boolean {
    if (levels.length !== this.width * this.height) throw new Error("Glyph: ink map received a frame of the wrong size.");
    const before = this.marked;
    const { cols, width, cells } = this;
    for (let y = 0; y < this.height; y++) {
      const row = y * width;
      const cellRow = ((y / CELL) | 0) * cols;
      for (let x = 0; x < width; x++) {
        if (levels[row + x] !== 0) {
          const cell = cellRow + ((x / CELL) | 0);
          if (cells[cell] === 0) { cells[cell] = 1; this.marked++; }
          // Nothing else in this cell can tell us more.
          x |= CELL - 1;
        }
      }
    }
    return this.marked !== before;
  }

  /** Mark a rectangle as somewhere ink will be — room kept for something that has not appeared yet. */
  reserve(r: Rect): void {
    const x0 = Math.max(0, Math.floor(r.x / CELL)), x1 = Math.min(this.cols, Math.ceil((r.x + r.width) / CELL));
    const y0 = Math.max(0, Math.floor(r.y / CELL)), y1 = Math.min(this.rows, Math.ceil((r.y + r.height) / CELL));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (this.cells[y * this.cols + x] === 0) { this.cells[y * this.cols + x] = 1; this.marked++; }
      }
    }
  }

  clear(): void { this.cells.fill(0); this.marked = 0; }

  /** The smallest rectangle holding all the ink inside `within`, in pixels, or null if there is none. */
  bounds(within: Rect = { x: 0, y: 0, width: this.width, height: this.height }): Rect | null {
    const cx0 = Math.max(0, Math.floor(within.x / CELL)), cx1 = Math.min(this.cols, Math.ceil((within.x + within.width) / CELL));
    const cy0 = Math.max(0, Math.floor(within.y / CELL)), cy1 = Math.min(this.rows, Math.ceil((within.y + within.height) / CELL));
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    for (let y = cy0; y < cy1; y++) {
      for (let x = cx0; x < cx1; x++) {
        if (this.cells[y * this.cols + x] !== 0) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) return null;
    return { x: x0 * CELL, y: y0 * CELL, width: (x1 - x0 + 1) * CELL, height: (y1 - y0 + 1) * CELL };
  }
}

export interface FitOptions {
  /** Name for the layout. */
  name?: string;
  /**
   * Pixels of room kept around the ink, so that something which wobbles a
   * little does not leave its container. Default 8.
   */
  margin?: number;
}

const union = (a: Rect, b: Rect): Rect => {
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
};

/**
 * A layout wrapped around the ink.
 *
 * Each quarter of the surface gets a container the size of the ink inside it —
 * by construction no larger than the largest the glasses allow — and a quarter
 * with no ink gets none. Then containers are joined wherever two of them fit
 * in one, smallest result first: something in the middle of the screen, which
 * four fixed quadrants would cut into four, comes out as a single container.
 *
 * The result always covers every marked cell. With no ink at all it is one
 * small container in the centre, because a page has to have something.
 */
export function fitLayout(ink: InkMap, options: FitOptions = {}): TileLayout {
  const name = options.name ?? "fit";
  const margin = Math.max(0, options.margin ?? 8);
  const W = ink.width, H = ink.height;
  const halfW = W / 2, halfH = H / 2;

  let boxes: Rect[] = [];
  for (const quarter of [
    { x: 0, y: 0, width: halfW, height: halfH }, { x: halfW, y: 0, width: halfW, height: halfH },
    { x: 0, y: halfH, width: halfW, height: halfH }, { x: halfW, y: halfH, width: halfW, height: halfH }
  ]) {
    const found = ink.bounds(quarter);
    if (found) boxes.push(found);
  }
  if (boxes.length === 0) {
    return regions(name, [{ x: halfW - 16, y: halfH - 16, width: 32, height: 32 }], "nothing drawn — one placeholder container");
  }

  for (;;) {
    let best: { i: number; j: number; joined: Rect; area: number } | null = null;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const joined = union(boxes[i], boxes[j]);
        if (joined.width > MAX_TILE_WIDTH || joined.height > MAX_TILE_HEIGHT) continue;
        const area = joined.width * joined.height;
        if (!best || area < best.area) best = { i, j, joined, area };
      }
    }
    if (!best) break;
    const { i, j, joined } = best;
    boxes = boxes.filter((_, index) => index !== i && index !== j);
    boxes.push(joined);
  }

  // Room to wobble, then the platform's minimum, without leaving the surface
  // or growing past the largest container allowed.
  const padded = boxes.map((b): Region => {
    let x0 = Math.max(0, b.x - margin), y0 = Math.max(0, b.y - margin);
    let x1 = Math.min(W, b.x + b.width + margin), y1 = Math.min(H, b.y + b.height + margin);
    const fit = (lo: number, hi: number, min: number, max: number, limit: number): [number, number] => {
      if (hi - lo > max) { const trim = hi - lo - max; lo += Math.floor(trim / 2); hi = lo + max; }
      if (hi - lo < min) { const grow = min - (hi - lo); lo = Math.max(0, lo - Math.ceil(grow / 2)); hi = Math.min(limit, lo + min); lo = hi - min; }
      return [lo, hi];
    };
    [x0, x1] = fit(x0, x1, MIN_TILE_SIZE, MAX_TILE_WIDTH, W);
    [y0, y1] = fit(y0, y1, MIN_TILE_SIZE, MAX_TILE_HEIGHT, H);
    if ((x1 - x0) % 2 !== 0) { if (x1 < W) x1++; else x0--; }
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  });
  // Reading order keeps ids stable from one fit to the next.
  padded.sort((a, b) => (a.y - b.y) || (a.x - b.x));
  const shape = padded.map((b) => `${b.width}×${b.height}`).join(" + ");
  return regions(name, padded, `fitted — ${shape}`);
}

export interface ChangeRecorderOptions {
  width?: number;
  height?: number;
  /** Resolution of the change map, in logical pixels. Must divide the surface. */
  cell?: number;
}

/** What a layout would have cost over the frames a recorder saw. */
export interface LayoutCost {
  layout: TileLayout;
  /** Container updates across every recorded change. On a G2 each is about 150 ms before its bytes. */
  updates: number;
  /** Packed Gray4 bytes those updates carry, before compression. */
  bytes: number;
  /** Mean container updates per changed frame. One is the goal. */
  tilesPerFrame: number;
}

/**
 * Accumulates which parts of the surface actually change between frames, so
 * that layouts can be compared on evidence: feed it the frames of a screen in
 * use, then ask what a given layout would have cost.
 *
 *   const recorder = new ChangeRecorder();
 *   for (const t of timestamps) recorder.observe(renderAt(t));
 *   recorder.cost(TILE_QUADRANTS).tilesPerFrame;   // 2.3
 *   recorder.cost(mine).tilesPerFrame;             // 1.0
 *
 * Storage is one integral image of changed cells per change, so asking "did
 * anything inside this rectangle change on frame 7" is four array reads rather
 * than a scan.
 */
export class ChangeRecorder {
  readonly width: number;
  readonly height: number;
  readonly cell: number;
  readonly cols: number;
  readonly rows: number;

  private previous: Uint8Array | null = null;
  /** One (cols+1)x(rows+1) integral image per observed change. */
  private integrals: Int32Array[] = [];
  /** Everywhere ink has been, for `fit()`. */
  readonly ink: InkMap;

  constructor(options: ChangeRecorderOptions = {}) {
    this.width = options.width ?? 576;
    this.height = options.height ?? 288;
    this.cell = options.cell ?? 8;
    if (this.width % this.cell || this.height % this.cell) {
      throw new Error(`Glyph: change-map cell ${this.cell} does not divide ${this.width}x${this.height}.`);
    }
    this.cols = this.width / this.cell;
    this.rows = this.height / this.cell;
    this.ink = new InkMap(this.width, this.height);
  }

  /** How many frames differed from the one before. */
  get transitions(): number { return this.integrals.length; }

  /** Feed one resolved frame. The first call only establishes a baseline. */
  observe(levels: Uint8Array): void {
    if (levels.length !== this.width * this.height) {
      throw new Error("Glyph: change map received a frame of the wrong size.");
    }
    this.ink.add(levels);
    if (!this.previous) {
      this.previous = Uint8Array.from(levels);
      return;
    }

    const { cols, rows, cell, width } = this;
    const changed = new Uint8Array(cols * rows);
    const prev = this.previous;
    let any = false;
    for (let y = 0; y < this.height; y++) {
      const row = y * width;
      const cellRow = ((y / cell) | 0) * cols;
      for (let x = 0; x < width; x++) {
        if (prev[row + x] !== levels[row + x]) { changed[cellRow + ((x / cell) | 0)] = 1; any = true; }
      }
    }
    if (!any) return;                          // an identical frame costs nothing under any layout

    // Integral image, so a rectangle query is O(1).
    const integral = new Int32Array((cols + 1) * (rows + 1));
    for (let cy = 0; cy < rows; cy++) {
      let rowSum = 0;
      for (let cx = 0; cx < cols; cx++) {
        rowSum += changed[cy * cols + cx];
        integral[(cy + 1) * (cols + 1) + (cx + 1)] = integral[cy * (cols + 1) + (cx + 1)] + rowSum;
      }
    }
    this.integrals.push(integral);
    this.previous.set(levels);
  }

  reset(): void {
    this.previous = null;
    this.integrals = [];
    this.ink.clear();
  }

  /** How many recorded changes touched this rectangle. */
  dirtyCount(r: Rect): number {
    const x0 = Math.max(0, Math.floor(r.x / this.cell));
    const y0 = Math.max(0, Math.floor(r.y / this.cell));
    const x1 = Math.min(this.cols, Math.ceil((r.x + r.width) / this.cell));
    const y1 = Math.min(this.rows, Math.ceil((r.y + r.height) / this.cell));
    if (x1 <= x0 || y1 <= y0) return 0;
    const stride = this.cols + 1;
    let count = 0;
    for (const integral of this.integrals) {
      const sum = integral[y1 * stride + x1] - integral[y0 * stride + x1]
        - integral[y1 * stride + x0] + integral[y0 * stride + x0];
      if (sum > 0) count++;
    }
    return count;
  }

  /**
   * What this layout would have cost over the recorded changes. A change under
   * a tile that sits in front counts against the front tile only; the part of
   * a tile hidden behind another is never sent.
   */
  cost(layout: TileLayout): LayoutCost {
    let bytes = 0;
    let updates = 0;
    const tiles = [...layout.tiles].sort((a, b) => b.zOrder - a.zOrder);
    for (const integral of this.integrals) {
      const stride = this.cols + 1;
      const hit = (x0: number, y0: number, x1: number, y1: number): number =>
        integral[y1 * stride + x1] - integral[y0 * stride + x1] - integral[y1 * stride + x0] + integral[y0 * stride + x0];
      // Changed cells not yet claimed by a tile in front.
      const claimed = new Uint8Array(this.cols * this.rows);
      for (const tile of tiles) {
        const x0 = Math.max(0, Math.floor(tile.x / this.cell)), x1 = Math.min(this.cols, Math.ceil((tile.x + tile.width) / this.cell));
        const y0 = Math.max(0, Math.floor(tile.y / this.cell)), y1 = Math.min(this.rows, Math.ceil((tile.y + tile.height) / this.cell));
        if (x1 <= x0 || y1 <= y0 || hit(x0, y0, x1, y1) === 0) continue;
        let visible = false;
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            if (claimed[y * this.cols + x]) continue;
            if (hit(x, y, x + 1, y + 1) > 0) visible = true;
            claimed[y * this.cols + x] = 1;
          }
        }
        if (visible) { updates++; bytes += (tile.width * tile.height) >> 1; }
      }
    }
    return { layout, updates, bytes, tilesPerFrame: this.transitions ? updates / this.transitions : 0 };
  }

  /** The layout wrapped around everything these frames drew. */
  fit(options: FitOptions = {}): LayoutCost {
    return this.cost(fitLayout(this.ink, options));
  }
}

/** Emit a layout as TypeScript, ready to paste into a project. */
export function layoutToSource(layout: TileLayout, constName = "LAYOUT"): string {
  const list = [...layout.tiles]
    .sort((a, b) => a.zOrder - b.zOrder)
    .map((t) => `  region(${t.x}, ${t.y}, ${t.width}, ${t.height}${t.live ? ", { live: true }" : ""})`)
    .join(",\n");
  return `export const ${constName} = regions(${JSON.stringify(layout.name)}, [\n${list}\n]);\n`;
}
