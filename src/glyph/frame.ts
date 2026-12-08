import { GlyphRaster } from "./raster.js";
import { hashBytes } from "./gray.js";
import { hintGray4 } from "./link.js";
import type { Frame, ListSlot, RasterOptions, Rect, SurfaceStyle, TextSlot, Tile, TileLayout, TileSlot } from "./types.js";

/**
 * What the glasses will take, per page. These are the platform's rules, not
 * Glyph's: four image containers, none larger than a quarter of the display.
 * The Even Hub simulator enforces the size; the count it lets through, which
 * is a trap worth knowing about.
 */
export const MAX_IMAGE_CONTAINERS = 4;
export const MAX_TILE_WIDTH = 288;
export const MAX_TILE_HEIGHT = 144;
export const MIN_TILE_SIZE = 20;
/** A page takes eight containers that are not images; one is the input layer. */
export const MAX_TEXT_SLOTS = 7;
/** A list the glasses draw: how many rows it may have, how long each may be, and how far apart they are set. */
export const MAX_LIST_ITEMS = 20;
export const MAX_LIST_ITEM_LENGTH = 64;
export const LIST_ROW = 40;

/** A region of the screen that will be one image container. */
export interface Region extends Rect {
  /** Container name, sixteen characters at most. Defaults to `t0`, `t1`, … */
  name?: string;
  /**
   * This region holds what moves. Live regions are sent first, so a touch is
   * answered where the eye is, and the rest of the screen catches up after.
   */
  live?: boolean;
}

/** One region. `region(144, 72, 288, 144, { live: true })`. */
export function region(x: number, y: number, width: number, height: number, options: Omit<Region, keyof Rect> = {}): Region {
  return { x, y, width, height, ...options };
}

/**
 * A layout from its regions, listed back to front.
 *
 * A layout says which parts of the 576×288 surface exist on the glasses at
 * all. Each region becomes one image container; anything drawn outside every
 * region is simply not sent. Regions may overlap — a later one sits in front,
 * and the part of an earlier one that it hides is not transmitted — which is
 * how a small, busy area is kept from dragging a large, quiet one along with
 * it every time it changes.
 *
 * Throws if the glasses would refuse it. See `validateLayout`.
 */
export function regions(name: string, list: readonly Region[], note?: string): TileLayout {
  const tiles: TileSlot[] = list.map((r, index) => ({
    id: 10 + index,
    name: r.name ?? `t${index}`,
    x: r.x, y: r.y, width: r.width, height: r.height,
    zOrder: index + 1,
    ...(r.live ? { live: true } : {})
  }));
  const made: TileLayout = { name, ...(note ? { note } : {}), tiles };
  const problems = validateLayout(made);
  if (problems.length > 0) throw new Error(`Glyph: invalid layout "${name}":\n  ${problems.join("\n  ")}`);
  return made;
}

/**
 * The same layout with these text slots — and this list, if there is one.
 * Throws if the glasses would refuse it.
 */
export function withText(layout: TileLayout, texts: readonly TextSlot[] | undefined, list?: ListSlot): TileLayout {
  if ((!texts || texts.length === 0) && !list) {
    if ((!layout.texts || layout.texts.length === 0) && !layout.list) return layout;
    const { texts: _dropped, list: _gone, ...rest } = layout;
    return rest;
  }
  const { texts: _old, list: _was, ...bare } = layout;
  const made: TileLayout = { ...bare, ...(texts && texts.length > 0 ? { texts: [...texts] } : {}), ...(list ? { list } : {}) };
  const problems = validateLayout(made);
  if (problems.length > 0) throw new Error(`Glyph: invalid layout "${layout.name}":\n  ${problems.join("\n  ")}`);
  return made;
}

/**
 * The whole screen. Four containers is the most a page may have and 288×144 is
 * the largest each may be, so this is the only way to cover all of it — and
 * the dearest: a change that crosses the centre lines is two updates or four.
 * It is the default because it shows anything; a screen that knows where its
 * content is does better with one of the others, or with its own.
 */
export const TILE_QUADRANTS: TileLayout = regions("quadrants", [
  region(0, 0, 288, 144), region(288, 0, 288, 144), region(0, 144, 288, 144), region(288, 144, 288, 144)
], "288×144 ×4 — the whole screen. Shows anything; a full repaint is four updates.");

/**
 * A strip across the middle, the full width of the display. Two updates
 * repaint all of it, and the wearer's view above and below is left clear.
 */
export const TILE_BAND: TileLayout = regions("band", [
  region(0, 72, 288, 144), region(288, 72, 288, 144)
], "288×144 ×2 — a full-width strip, rows 72 to 216. A full repaint is two updates.");

/** One container in the centre. Everything on the screen is a single update. */
export const TILE_CARD: TileLayout = regions("card", [
  region(144, 72, 288, 144, { live: true })
], "288×144 ×1 — one card in the centre. Every change is one update.");

/**
 * No image containers at all: a page of text the glasses draw, and nothing
 * else. The fastest page there is — it arrives whole in one call, and every
 * change after that is a 60 ms text update. Anything drawn on it is not sent.
 */
export const TILE_NONE: TileLayout = regions("none", [], "no image containers — a page made only of text slots.");

export const TILE_LAYOUTS = {
  quadrants: TILE_QUADRANTS,
  band: TILE_BAND,
  card: TILE_CARD,
  none: TILE_NONE
} as const;

export type TileLayoutName = keyof typeof TILE_LAYOUTS;

/**
 * Would the glasses accept this layout? Returns the problems rather than
 * throwing, so tools can report them all.
 *
 * The rules: at most four tiles (none is allowed); each between 20×20 and 288×144, inside the
 * surface, on whole pixels, with an even width (Gray4 packs two pixels to a
 * byte); ids, names and stacking order unique. Tiles do not have to cover the
 * surface and are allowed to overlap.
 */
export function validateLayout(layout: TileLayout, width = 576, height = 288): string[] {
  const problems: string[] = [];
  if (layout.tiles.length > MAX_IMAGE_CONTAINERS) {
    problems.push(`${layout.tiles.length} tiles exceeds the ${MAX_IMAGE_CONTAINERS}-container limit (the simulator will accept it; the glasses will not).`);
  }
  const seen = { id: new Set<number>(), name: new Set<string>(), z: new Set<number>() };
  for (const t of layout.tiles) {
    const where = `tile "${t.name}" (${t.x},${t.y} ${t.width}×${t.height})`;
    if (![t.x, t.y, t.width, t.height].every(Number.isInteger)) problems.push(`${where} is not on whole pixels.`);
    if (t.width % 2 !== 0) problems.push(`${where} has an odd width; Gray4 packs two pixels per byte.`);
    if (t.x < 0 || t.y < 0 || t.x + t.width > width || t.y + t.height > height) {
      problems.push(`${where} falls outside the ${width}×${height} surface.`);
    }
    if (t.width > MAX_TILE_WIDTH || t.height > MAX_TILE_HEIGHT) {
      problems.push(`${where} is larger than ${MAX_TILE_WIDTH}×${MAX_TILE_HEIGHT}, the largest image container the glasses accept.`);
    }
    if (t.width < MIN_TILE_SIZE || t.height < MIN_TILE_SIZE) {
      problems.push(`${where} is smaller than ${MIN_TILE_SIZE}×${MIN_TILE_SIZE}, the smallest image container the glasses accept.`);
    }
    if (t.name.length === 0 || t.name.length > 16) problems.push(`${where} needs a name of 1 to 16 characters.`);
    if (seen.id.has(t.id)) problems.push(`${where} reuses container id ${t.id}.`);
    if (seen.name.has(t.name)) problems.push(`${where} reuses the name "${t.name}".`);
    if (seen.z.has(t.zOrder)) problems.push(`${where} reuses stacking order ${t.zOrder}.`);
    seen.id.add(t.id); seen.name.add(t.name); seen.z.add(t.zOrder);
  }
  const texts = layout.texts ?? [];
  if (texts.length > MAX_TEXT_SLOTS) {
    problems.push(`${texts.length} text slots exceeds the ${MAX_TEXT_SLOTS} a page has room for.`);
  }
  for (const t of texts) {
    const where = `text slot "${t.name}" (${t.x},${t.y} ${t.width}×${t.height})`;
    if (![t.x, t.y, t.width, t.height].every(Number.isInteger)) problems.push(`${where} is not on whole pixels.`);
    if (t.x < 0 || t.y < 0 || t.x + t.width > width || t.y + t.height > height) {
      problems.push(`${where} falls outside the ${width}×${height} surface.`);
    }
    const border = t.border ?? 0, padding = t.padding ?? 0;
    if (!Number.isInteger(border) || border < 0 || border > 5) problems.push(`${where} has a border of ${border}; the glasses draw 0 to 5.`);
    if (!Number.isInteger(padding) || padding < 0 || padding > 32) problems.push(`${where} has padding of ${padding}; the glasses allow 0 to 32.`);
    if (t.radius !== undefined && (t.radius < 0 || t.radius > 10)) problems.push(`${where} has a corner radius of ${t.radius}; the glasses draw 0 to 10.`);
    if (t.borderColor !== undefined && (t.borderColor < 0 || t.borderColor > 15)) problems.push(`${where} has a border level of ${t.borderColor}; there are 0 to 15.`);
    const inside = t.height - 2 * (border + padding);
    if (t.width - 2 * (border + padding) < MIN_TILE_SIZE || inside < 27) {
      problems.push(`${where} is too small to hold a line of text, which is 27 px tall${border + padding > 0 ? " — and its box and padding come out of that" : ""}.`);
    }
    if (t.name.length === 0 || t.name.length > 16) problems.push(`${where} needs a name of 1 to 16 characters.`);
    if (t.name === "events") problems.push(`${where} uses the name Glyph keeps for the input layer.`);
    if (seen.name.has(t.name)) problems.push(`${where} reuses the name "${t.name}".`);
    seen.name.add(t.name);
  }
  // One container on a page takes its input, and scrolling is done by the one that does.
  const scrolling = texts.filter((t) => t.scroll);
  if (scrolling.length > 1) problems.push(`${scrolling.length} text slots are set to scroll; the glasses scroll one, the one that takes the page's input.`);
  const list = layout.list;
  if (list) {
    const where = `list "${list.name}" (${list.x},${list.y} ${list.width}×${list.height})`;
    if (scrolling.length > 0) problems.push(`${where} and the scrolling text slot "${scrolling[0].name}" both need the page's input, and only one container gets it.`);
    if (![list.x, list.y, list.width, list.height].every(Number.isInteger)) problems.push(`${where} is not on whole pixels.`);
    if (list.x < 0 || list.y < 0 || list.x + list.width > width || list.y + list.height > height) {
      problems.push(`${where} falls outside the ${width}×${height} surface.`);
    }
    const border = list.border ?? 0, padding = list.padding ?? 0;
    if (!Number.isInteger(border) || border < 0 || border > 5) problems.push(`${where} has a border of ${border}; the glasses draw 0 to 5.`);
    if (!Number.isInteger(padding) || padding < 0 || padding > 32) problems.push(`${where} has padding of ${padding}; the glasses allow 0 to 32.`);
    if (list.radius !== undefined && (list.radius < 0 || list.radius > 10)) problems.push(`${where} has a corner radius of ${list.radius}; the glasses draw 0 to 10.`);
    if (list.borderColor !== undefined && (list.borderColor < 0 || list.borderColor > 15)) problems.push(`${where} has a border level of ${list.borderColor}; there are 0 to 15.`);
    const inside = { width: list.width - 2 * (border + padding), height: list.height - 2 * (border + padding) };
    if (inside.width < MIN_TILE_SIZE || inside.height < LIST_ROW) problems.push(`${where} is too small to hold a row, which is ${LIST_ROW} px tall.`);
    if (list.items.length < 1 || list.items.length > MAX_LIST_ITEMS) problems.push(`${where} has ${list.items.length} rows; a list holds 1 to ${MAX_LIST_ITEMS}.`);
    list.items.forEach((item, index) => {
      if (item.length === 0 || item.length > MAX_LIST_ITEM_LENGTH) problems.push(`${where}: row ${index} is ${item.length} characters; a row holds 1 to ${MAX_LIST_ITEM_LENGTH}.`);
    });
    const itemWidth = list.itemWidth;
    if (itemWidth !== undefined && (!Number.isInteger(itemWidth) || itemWidth < 0 || itemWidth > inside.width)) {
      problems.push(`${where} has rows ${itemWidth} px wide; there is room for 0 (fitted to the words) to ${inside.width}.`);
    }
    if (list.name.length === 0 || list.name.length > 16) problems.push(`${where} needs a name of 1 to 16 characters.`);
    if (list.name === "events") problems.push(`${where} uses the name Glyph keeps for the input layer.`);
    if (seen.name.has(list.name)) problems.push(`${where} reuses the name "${list.name}".`);
  }
  return problems;
}

/** Do two layouts put the same containers in the same places? */
export function sameLayout(a: TileLayout, b: TileLayout): boolean {
  if (a === b) return true;
  if (a.tiles.length !== b.tiles.length) return false;
  const ta = a.texts ?? [], tb = b.texts ?? [];
  if (ta.length !== tb.length) return false;
  if (!sameList(a.list, b.list)) return false;
  return a.tiles.every((t, i) => {
    const o = b.tiles[i];
    return t.id === o.id && t.name === o.name && t.x === o.x && t.y === o.y
      && t.width === o.width && t.height === o.height && t.zOrder === o.zOrder;
  }) && ta.every((t, i) => {
    const o = tb[i];
    return t.name === o.name && t.x === o.x && t.y === o.y && t.width === o.width && t.height === o.height
      && (t.border ?? 0) === (o.border ?? 0) && (t.borderColor ?? 15) === (o.borderColor ?? 15)
      && (t.radius ?? 0) === (o.radius ?? 0) && (t.padding ?? 0) === (o.padding ?? 0)
      && (t.scroll ?? false) === (o.scroll ?? false);
  });
}

/** Are two lists the same container with the same rows? A row cannot be changed in place, so a different row is a different page. */
function sameList(a: ListSlot | undefined, b: ListSlot | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.name === b.name && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
    && (a.border ?? 0) === (b.border ?? 0) && (a.borderColor ?? 15) === (b.borderColor ?? 15)
    && (a.radius ?? 0) === (b.radius ?? 0) && (a.padding ?? 0) === (b.padding ?? 0)
    && a.itemWidth === b.itemWidth && (a.focusBox ?? true) === (b.focusBox ?? true)
    && a.items.length === b.items.length && a.items.every((item, i) => item === b.items[i]);
}

const blankHashes = new Map<number, number>();

/**
 * The hash of a tile with nothing in it. A container is empty when its page is
 * created, so a tile that hashes to this needs no update to be correct — which
 * on a sparse screen saves a whole 150 ms round trip per empty region.
 */
export function blankTileHash(byteLength: number): number {
  let hash = blankHashes.get(byteLength);
  if (hash === undefined) {
    hash = hashBytes(new Uint8Array(byteLength));
    blankHashes.set(byteLength, hash);
  }
  return hash;
}

/**
 * Which tiles changed since the last frame.
 *
 * Both the app shell and the transport need this answer, and for a while they
 * each kept their own copy of the bookkeeping — two places to get subtly out of
 * step. One object, two instances of it.
 */
export class TileDiff {
  private hashes = new Map<number, number>();

  /** Tiles whose contents differ from the last call. Records them as seen. */
  changed<T extends Pick<Tile, "id" | "hash">>(tiles: T[]): T[] {
    const dirty: T[] = [];
    for (const tile of tiles) {
      if (this.hashes.get(tile.id) !== tile.hash) {
        dirty.push(tile);
        this.hashes.set(tile.id, tile.hash);
      }
    }
    return dirty;
  }

  /** Peek without recording — for a transport that may fail to deliver. */
  peek<T extends Pick<Tile, "id" | "hash">>(tiles: T[]): T[] {
    return tiles.filter((tile) => this.differs(tile));
  }

  /** Does this one tile differ from what was last accepted? Records nothing. */
  differs(tile: Pick<Tile, "id" | "hash">): boolean {
    return this.hashes.get(tile.id) !== tile.hash;
  }

  accept(tile: Pick<Tile, "id" | "hash">): void { this.hashes.set(tile.id, tile.hash); }
  reject(tile: Pick<Tile, "id">): void { this.hashes.delete(tile.id); }

  /** Forget everything, so the next comparison reports a full repaint. */
  reset(): void { this.hashes.clear(); }
}

/**
 * A framebuffer plus its tiling.
 *
 * `toLevels()` and `toFrame()` write into buffers owned by the frame, so a
 * steady-state app allocates no pixel storage per paint. The flip side: the
 * `pixels` of a returned `Frame` and of its tiles are only valid until the next
 * call. Copy them (`Uint8Array.from`) if you need to keep a frame — the runtime
 * does exactly that for tiles it queues.
 *
 * Tile hashes are kept so the runtime can skip tiles that did not change —
 * which on a typical screen is most of them.
 */
export class GlyphFrame {
  readonly raster: GlyphRaster;
  private layout!: TileLayout;
  private levels: Uint8Array;
  /** One packed Gray4 buffer per tile, reused between frames. */
  private packed: Uint8Array[] = [];
  /** Per tile: 1 where the pixel is visible, or null if nothing is in front of it. */
  private masks: Array<Uint8Array | null> = [];
  /** 1 where some tile covers the pixel. Built on first use. */
  private covered: Uint8Array | null = null;

  /**
   * Whether tiles are marked for the compressor as they are cut (`hintGray4`).
   * On by default. It changes a pixel here and there by one level, in the
   * tiles only: `Frame.pixels` is the picture as it was drawn.
   */
  hints: boolean;

  constructor(options: RasterOptions & { tileLayout?: TileLayout; hints?: boolean } = {}) {
    this.hints = options.hints ?? true;
    this.raster = new GlyphRaster(options);
    this.levels = new Uint8Array(this.raster.width * this.raster.height);
    this.setLayout(options.tileLayout ?? TILE_QUADRANTS);
  }

  get width(): number { return this.raster.width; }
  get height(): number { return this.raster.height; }

  /** The tiling in use. Change it with `setLayout`. */
  get tileLayout(): TileLayout { return this.layout; }

  /**
   * Tile the surface differently from here on. The glasses have to be told as
   * well — the runtime rebuilds its page when it is handed a frame whose
   * layout is not the one it has.
   */
  setLayout(layout: TileLayout): void {
    if (layout === this.layout) return;
    const problems = validateLayout(layout, this.raster.width, this.raster.height);
    if (problems.length > 0) {
      throw new Error(`Glyph: invalid tile layout "${layout.name}":\n  ${problems.join("\n  ")}`);
    }
    this.layout = layout;
    this.packed = layout.tiles.map((t) => new Uint8Array((t.width * t.height) >> 1));
    this.covered = null;

    // A tile with another in front of it does not send the part that is hidden:
    // nobody will see it, and leaving it out keeps a busy overlay from making
    // the quiet tile beneath it look changed.
    this.masks = layout.tiles.map((t) => {
      const front = layout.tiles.filter((o) => o.zOrder > t.zOrder
        && o.x < t.x + t.width && o.x + o.width > t.x && o.y < t.y + t.height && o.y + o.height > t.y);
      if (front.length === 0) return null;
      const mask = new Uint8Array(t.width * t.height).fill(1);
      for (const o of front) {
        const x0 = Math.max(o.x, t.x) - t.x, x1 = Math.min(o.x + o.width, t.x + t.width) - t.x;
        const y0 = Math.max(o.y, t.y) - t.y, y1 = Math.min(o.y + o.height, t.y + t.height) - t.y;
        for (let y = y0; y < y1; y++) mask.fill(0, y * t.width + x0, y * t.width + x1);
      }
      return mask;
    });
  }

  /** How panels and tracks draw themselves on this frame's surface. */
  get surface(): SurfaceStyle { return this.raster.surface; }
  set surface(style: SurfaceStyle) { this.raster.surface = style; }

  /** Release the underlying canvases. */
  dispose(): void { this.raster.dispose(); }

  /** Paint into the framebuffer. */
  draw(fn: (g: GlyphRaster) => void): this {
    fn(this.raster);
    return this;
  }

  /** Resolve to levels only — for the browser preview, which needs no tiling. */
  toLevels(): Uint8Array {
    return this.raster.toLevels(this.levels);
  }

  /**
   * Resolve, slice and pack. Pass levels from `toLevels()` to avoid resolving
   * twice. Tiles are packed straight out of the level buffer into reused
   * storage — see the note on buffer lifetime above.
   */
  toFrame(levels: Uint8Array = this.toLevels()): Frame {
    const W = this.raster.width;
    const tiles: Tile[] = this.layout.tiles.map((slotDef, index) => {
      const packed = this.packed[index];
      const mask = this.masks[index];
      const { x, y, width, height } = slotDef;
      let p = 0;
      if (mask) {
        let m = 0;
        for (let row = 0; row < height; row++) {
          let src = (y + row) * W + x;
          for (let col = 0; col < width; col += 2, src += 2, m += 2) {
            packed[p++] = (mask[m] ? (levels[src] & 0x0f) << 4 : 0) | (mask[m + 1] ? levels[src + 1] & 0x0f : 0);
          }
        }
      } else {
        for (let row = 0; row < height; row++) {
          let src = (y + row) * W + x;
          for (let col = 0; col < width; col += 2, src += 2) {
            packed[p++] = ((levels[src] & 0x0f) << 4) | (levels[src + 1] & 0x0f);
          }
        }
      }
      if (this.hints) hintGray4(packed, width, height);
      return {
        id: slotDef.id,
        name: slotDef.name,
        rect: { x, y, width, height },
        pixels: packed,
        hash: hashBytes(packed),
        z: slotDef.zOrder,
        ...(slotDef.live ? { live: true } : {})
      };
    });
    return { width: W, height: this.raster.height, pixels: levels, tiles, layout: this.layout };
  }

  /**
   * How many lit pixels fall outside every tile — drawn, but never sent. Zero
   * for a layout that covers the surface. Anything else is content the wearer
   * will not see, which is worth a test.
   */
  strayInk(levels: Uint8Array = this.toLevels()): number {
    const covered = this.coverage();
    let stray = 0;
    for (let i = 0; i < levels.length; i++) if (levels[i] !== 0 && covered[i] === 0) stray++;
    return stray;
  }

  /** One byte per pixel: 1 where a tile covers it. */
  coverage(): Uint8Array {
    if (this.covered) return this.covered;
    const W = this.raster.width;
    const covered = new Uint8Array(W * this.raster.height);
    for (const t of this.layout.tiles) {
      for (let row = 0; row < t.height; row++) covered.fill(1, (t.y + row) * W + t.x, (t.y + row) * W + t.x + t.width);
    }
    this.covered = covered;
    return covered;
  }
}
