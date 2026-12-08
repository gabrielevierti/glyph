// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The glasses' side of the custom firmware's draw protocol, in the browser:
 * a resource cache, the screen buffer, a root list, and a renderer that draws
 * a frame at any moment after it was presented.
 *
 * It follows the firmware's own code (patches/display_list.c and
 * patches/texture_draw.c in g2flash) for every call Glyph sends — the rounded
 * rectangle's scanline insets, max-blended fills, the line's stepping, copies,
 * images and their brightness tables, clips, nested lists — so that a preview,
 * a film or a test shows what the glasses will. It draws the left lens.
 *
 * And it keeps time as the firmware does: a frame is drawn when a list is
 * presented, and then every 11 ms (one scan of the 90 Hz panel) for as long
 * as an expression in it is still moving.
 */
import { evaluate } from "./expr.js";
import { CURRENT, DRAW, FLAG, LIMITS, RESOURCE, SCREEN } from "./list.js";
import { Reader } from "./wire.js";

/** How often the firmware redraws a list that is still moving: once per scan of its 90 Hz panel. */
export const FRAME_MS = 11;

interface Target {
  pixels: Uint8Array;
  width: number;
  height: number;
  shift: number;
  clip: { x0: number; y0: number; x1: number; y1: number } | null;
}

interface Image { width: number; height: number; pixels: Uint8Array; }

export interface CfwFrame {
  /** The left lens: one gray level, 0 to 15, per pixel, `width` × `height`. */
  levels: Uint8Array;
  /** True if something in it is still moving, so the glasses will draw another frame 11 ms on. */
  moving: boolean;
  /** Why the glasses refused the root list, if they did; they then show the screen buffer. */
  refused?: string;
}

class Refused extends Error {}

/**
 * Glasses running the custom firmware, as far as drawing goes. Give it what
 * the phone would send — resources, the screen's pixels, a root list — and ask
 * for the frame at any moment.
 */
export class CfwGlasses {
  readonly width = LIMITS.width;
  readonly height = LIMITS.height;
  /** The screen buffer: what was sent as pixels, before any list is drawn over it. */
  readonly screen = new Uint8Array(LIMITS.width * LIMITS.height);
  private readonly resources = new Map<number, Uint8Array>();
  private readonly images = new Map<number, Image>();
  private root = SCREEN;
  private calls = 0;
  private pending = false;

  /** Keep a resource, as an upload does. Replaces one with the same id. */
  upload(id: number, data: Uint8Array): void {
    if (id < 0 || id >= LIMITS.resources) throw new RangeError(`Glyph CFW: resource id ${id}; there are ${LIMITS.resources}`);
    if (data.length > LIMITS.resourceBytes) throw new RangeError(`Glyph CFW: a resource of ${data.length} bytes`);
    this.resources.set(id, data);
    this.images.delete(id);
    if (this.cacheBytes > LIMITS.cacheBytes) throw new RangeError(`Glyph CFW: ${this.cacheBytes} bytes of resources; the glasses keep ${LIMITS.cacheBytes}`);
  }

  evict(id: number): void { this.resources.delete(id); this.images.delete(id); }

  /** What the resources take, with the firmware's 16-byte header for each. */
  get cacheBytes(): number {
    let total = 0;
    for (const data of this.resources.values()) total += 16 + ((data.length + 15) & ~15);
    return total;
  }

  private partial = new Map<number, Uint8Array>();
  /** When the last present arrived, on whatever clock the caller keeps; see `apply`. */
  presentedAt = 0;

  /**
   * Apply one message of the draw protocol, as the firmware does: 21 upload,
   * 22 evict, 26 draw into the screen buffer, 27 set the root, 28 present.
   * Returns false for one the firmware would refuse (it then changes nothing).
   */
  apply(message: Uint8Array, now = 0): boolean {
    try {
      const r = new Reader(message);
      const type = r.u8() & 127;
      if (type === 21) {
        const count = r.u16();
        for (let i = 0; i < count; i++) {
          const id = r.u16(), total = r.u16() | (r.u16() << 16), offset = r.u16(), size = r.u16();
          if (offset + size > total || total > LIMITS.resourceBytes) return false;
          let bytes = this.partial.get(id);
          if (!bytes || bytes.length !== total || offset === 0) { bytes = new Uint8Array(total); this.partial.set(id, bytes); }
          bytes.set(r.take(size), offset);
          if (offset + size === total) { this.partial.delete(id); this.upload(id, bytes); }
        }
      } else if (type === 22) {
        const count = r.u16();
        for (let i = 0; i < count; i++) this.evict(r.u16());
      } else if (type === 26) {
        const sequence = new Uint8Array(1 + message.length - 1);
        sequence[0] = 2; // a list resource's type byte, so the sequence can be walked as a list
        sequence.set(message.subarray(1), 1);
        const id = LIMITS.resources; // out of the range uploads use
        this.resources.set(id, sequence);
        this.calls = LIMITS.calls;
        try {
          this.drawList(id, { pixels: this.screen, width: this.width, height: this.height, shift: 0, clip: null }, 0, []);
        } finally { this.resources.delete(id); }
      } else if (type === 27) {
        this.setRoot(r.u16());
      } else if (type === 28) {
        this.presentedAt = now;
      } else return false;
      return true;
    } catch {
      return false;
    }
  }

  /** The list drawn over the screen buffer: a resource id, or `SCREEN` for none. */
  setRoot(id: number): void { this.root = id; }

  /**
   * Draw the frame `elapsed` milliseconds after the root list was presented.
   *
   * With no root list the screen buffer is shown as it is. With one, the list
   * composes the whole frame, over what the panel showed before — so a root
   * list starts by copying the screen buffer, or clearing (`SessionList`
   * does it for you). Here, as in Faceclaw's reference emulator, it starts
   * from black, which makes a list that forgets to do so plain to see.
   */
  frame(elapsed: number): CfwFrame {
    const levels = this.root === SCREEN ? this.screen.slice() : new Uint8Array(this.screen.length);
    this.pending = false;
    if (this.root !== SCREEN) {
      this.calls = LIMITS.calls;
      try {
        this.drawList(this.root, { pixels: levels, width: this.width, height: this.height, shift: 0, clip: null }, elapsed, []);
      } catch (error) {
        // The firmware checks a whole list before it draws any of it: a list it refuses draws nothing.
        if (error instanceof Refused || error instanceof RangeError) return { levels: this.screen.slice(), moving: false, refused: String(error.message) };
        throw error;
      }
    }
    return { levels, moving: this.pending };
  }

  /**
   * The moments the glasses would draw, from presenting until nothing moves
   * (or `limit` ms): 0, 11, 22, … — the frames a film of the lens would hold.
   */
  frameTimes(limit = 10000): number[] {
    const times: number[] = [];
    for (let t = 0; t <= limit; t += FRAME_MS) {
      times.push(t);
      if (!this.frame(t).moving) break;
    }
    return times;
  }

  // ── the walk ───────────────────────────────────────────────────────────────

  private drawList(id: number, target: Target, elapsed: number, ancestors: number[]): void {
    if (ancestors.length >= LIMITS.depth || ancestors.includes(id)) throw new Refused("list nesting");
    const data = this.resources.get(id);
    if (!data || data.length < 3 || data[0] !== RESOURCE.DISPLAY_LIST) throw new Refused(`no list ${id}`);
    const r = new Reader(data, 1);
    const count = r.u16();
    for (let i = 0; i < count; i++) {
      const length = r.u16();
      const call = r.take(length);
      this.drawCall(call, target, elapsed, [...ancestors, id]);
    }
    if (r.remaining !== 0) throw new Refused("trailing bytes");
  }

  private value(r: Reader, elapsed: number): number {
    const first = r.u8();
    if (first !== 0xff) return r.extended(true, first);
    const length = r.extended(false);
    const result = evaluate(r.take(length), elapsed);
    if (result.pending) this.pending = true;
    return result.value;
  }

  private drawCall(call: Uint8Array, outer: Target, elapsed: number, ancestors: number[]): void {
    if (this.calls-- <= 0) throw new Refused("too many calls");
    const r = new Reader(call);
    const op = r.u8();
    const flags = r.u8();
    if (flags & ~15) throw new Refused("flags");
    let target: Target = { ...outer };
    if (flags & FLAG.RESOURCE_TARGET) {
      const image = this.image(r.u16());
      target = { pixels: image.pixels, width: image.width, height: image.height, shift: outer.shift, clip: null };
    }
    if (flags & FLAG.DEPTH) {
      const depth = r.s8();
      // The left lens takes half the separation, rounded as C rounds it.
      target.shift += depth < 0 ? Math.trunc((depth - 1) / 2) : Math.trunc(depth / 2);
    }
    if (flags & (FLAG.CLIP | FLAG.CLIP_ANIMATED)) {
      let x: number, y: number, w: number, h: number;
      if (flags & FLAG.CLIP_ANIMATED) {
        if (flags & FLAG.CLIP) throw new Refused("two clips");
        x = this.value(r, elapsed); y = this.value(r, elapsed); w = this.value(r, elapsed); h = this.value(r, elapsed);
        if (x + 32768 < 0 || x + 32768 > 65535 || y + 32768 < 0 || y + 32768 > 65535 || w < 0 || w > 65535 || h < 0 || h > 65535) x = y = w = h = 0;
      } else {
        x = r.s16(); y = r.s16(); w = r.u16(); h = r.u16();
      }
      x += target.shift;
      let clip = { x0: x, y0: y, x1: x + w, y1: y + h };
      if (target.clip) {
        clip = {
          x0: Math.max(clip.x0, target.clip.x0), y0: Math.max(clip.y0, target.clip.y0),
          x1: Math.min(clip.x1, target.clip.x1), y1: Math.min(clip.y1, target.clip.y1)
        };
      }
      target.clip = clip;
    }
    switch (op) {
      case DRAW.CLEAR: return this.clear(r, target);
      case DRAW.ROUNDED_RECT: return this.roundRect(r, target, elapsed);
      case DRAW.LINE: return this.line(r, target, elapsed);
      case DRAW.IMAGE: return this.drawImage(r, target, elapsed);
      case DRAW.RECT_COPY: return this.copy(r, target, elapsed);
      case DRAW.DISPLAY_LIST: {
        const id = r.u16();
        if (r.remaining) throw new Refused("list call");
        return this.drawList(id, target, elapsed, ancestors);
      }
      default: throw new Refused(`draw op ${op} is not one Glyph sends`);
    }
  }

  // ── pixels ─────────────────────────────────────────────────────────────────

  private bounds(t: Target): { x0: number; y0: number; x1: number; y1: number } {
    if (!t.clip) return { x0: 0, y0: 0, x1: t.width, y1: t.height };
    return {
      x0: Math.max(0, t.clip.x0), y0: Math.max(0, t.clip.y0),
      x1: Math.min(t.width, t.clip.x1), y1: Math.min(t.height, t.clip.y1)
    };
  }

  /** A run of one level along a row; `blend` keeps whichever of the two is brighter. */
  private span(t: Target, y: number, lo: number, hi: number, left: number, right: number, value: number, blend: boolean): void {
    left = Math.max(left, lo); right = Math.min(right, hi);
    if (left >= right || (blend && value === 0)) return;
    if (value === 15) blend = false;
    const row = y * t.width;
    for (let x = left; x < right; x++) {
      if (!blend || t.pixels[row + x] < value) t.pixels[row + x] = value;
    }
  }

  private clear(r: Reader, t: Target): void {
    const color = r.u8();
    if (r.remaining || color > 15) throw new Refused("clear");
    const b = this.bounds(t);
    for (let y = b.y0; y < b.y1; y++) this.span(t, y, b.x0, b.x1, b.x0, b.x1, color, false);
  }

  private roundRect(r: Reader, t: Target, elapsed: number): void {
    let x = this.value(r, elapsed);
    const y = this.value(r, elapsed);
    const w = r.u16(), h = r.u16();
    let radius = r.u16();
    const fill = r.u8(), border = r.u8();
    let outside = 16;
    if (r.remaining === 1) outside = r.u8();
    if (r.remaining || !w || !h || w > 640 || h > 480 || fill > 15 || border > 16 || outside > 16) throw new Refused("rounded rectangle");
    if (x < -w - t.shift || x >= t.width - t.shift || y < -h || y >= t.height) return;
    x += t.shift;
    const b = this.bounds(t);
    radius = Math.min(radius, w >> 1, h >> 1);
    const innerRadius = radius ? radius - 1 : 0;
    const top = y < b.y0 ? b.y0 - y : 0;
    const bottom = Math.min(b.y1 - y, h);
    let outerInset = 0, innerInset = 0;
    for (let yy = top; yy < bottom; yy++) {
      outerInset = roundedInset(yy, h, radius, outerInset);
      const left = x + outerInset, right = x + w - outerInset;
      const row = y + yy;
      if (outside !== 16) {
        this.span(t, row, b.x0, b.x1, x, left, outside, false);
        this.span(t, row, b.x0, b.x1, right, x + w, outside, false);
      }
      if (border === 16) this.span(t, row, b.x0, b.x1, left, right, fill, true);
      else if (w <= 2 || h <= 2 || yy === 0 || yy === h - 1) this.span(t, row, b.x0, b.x1, left, right, border, false);
      else {
        innerInset = roundedInset(yy - 1, h - 2, innerRadius, innerInset);
        const innerLeft = x + 1 + innerInset, innerRight = x + w - 1 - innerInset;
        this.span(t, row, b.x0, b.x1, left, innerLeft, border, false);
        this.span(t, row, b.x0, b.x1, innerLeft, innerRight, fill, true);
        this.span(t, row, b.x0, b.x1, innerRight, right, border, false);
      }
    }
  }

  private line(r: Reader, t: Target, elapsed: number): void {
    let x0 = this.value(r, elapsed), y0 = this.value(r, elapsed);
    let x1 = this.value(r, elapsed);
    const y1 = this.value(r, elapsed);
    const color = r.u8();
    if (r.remaining || color > 15) throw new Refused("line");
    const limit = 4096;
    if ([x0, y0, x1, y1].some((v) => v < -limit || v > limit)) return;
    x0 += t.shift; x1 += t.shift;
    const b = this.bounds(t);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      if (x0 >= b.x0 && x0 < b.x1 && y0 >= b.y0 && y0 < b.y1) t.pixels[y0 * t.width + x0] = color;
      if (x0 === x1 && y0 === y1) return;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  /** An image resource, unpacked once; drawing into it changes it, as on the glasses. */
  private image(id: number): Image {
    const known = this.images.get(id);
    if (known) return known;
    const data = this.resources.get(id);
    if (!data) throw new Refused(`no resource ${id}`);
    if ((data[0] & (RESOURCE.DISPLAY_LIST | RESOURCE.FONT)) !== 0) throw new Refused(`resource ${id} is not an image`);
    if (data[0] & RESOURCE.RLE) throw new Refused(`resource ${id} is run-length coded, which Glyph does not send`);
    const large = (data[0] & RESOURCE.LARGE) !== 0;
    const r = new Reader(data, 1);
    const width = large ? r.u16() : r.u8(), height = large ? r.u16() : r.u8();
    const stride = (width + 1) >> 1;
    if (!width || !height || r.remaining < stride * height) throw new Refused(`resource ${id} is short`);
    const pixels = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const byte = data[r.at + y * stride + (x >> 1)];
        pixels[y * width + x] = x & 1 ? byte & 15 : byte >> 4;
      }
    }
    const image = { width, height, pixels };
    this.images.set(id, image);
    return image;
  }

  private drawImage(r: Reader, t: Target, elapsed: number): void {
    const image = this.image(r.u16());
    const x = this.value(r, elapsed) + t.shift, y = this.value(r, elapsed);
    const options = r.u8();
    if (r.remaining) throw new Refused("image");
    const top = options & 15, transparent = (options & 16) !== 0, inverse = (options & 32) !== 0;
    const lut = Array.from({ length: 16 }, (_, i) => Math.floor(((inverse ? 15 - i : i) * top) / 15));
    const b = this.bounds(t);
    for (let sy = 0; sy < image.height; sy++) {
      const dy = y + sy;
      if (dy < b.y0 || dy >= b.y1) continue;
      for (let sx = 0; sx < image.width; sx++) {
        const dx = x + sx;
        const color = image.pixels[sy * image.width + sx];
        if ((transparent && color === 0) || dx < b.x0 || dx >= b.x1) continue;
        t.pixels[dy * t.width + dx] = lut[color];
      }
    }
  }

  private copy(r: Reader, t: Target, elapsed: number): void {
    const id = r.u16();
    let sx = this.value(r, elapsed), sy = this.value(r, elapsed);
    let w = r.u16(), h = r.u16();
    let dx = this.value(r, elapsed);
    let dy = this.value(r, elapsed);
    if (r.remaining || sx < 0 || sy < 0) throw new Refused("copy");
    const source: Target = id === SCREEN ? { pixels: this.screen, width: this.width, height: this.height, shift: 0, clip: null }
      : id === CURRENT ? t
      : (() => { const image = this.image(id); return { pixels: image.pixels, width: image.width, height: image.height, shift: 0, clip: null }; })();
    if (!w || !h || sx > source.width || w > source.width - sx || sy > source.height || h > source.height - sy) {
      throw new Refused("a copy from outside its source");
    }
    if (dx < -65536 || dx > 65536) return;
    dx += t.shift;
    const b = this.bounds(t);
    if (b.x0 >= b.x1 || b.y0 >= b.y1 || dx >= b.x1 || dy >= b.y1 || dx <= b.x0 - w || dy <= b.y0 - h) return;
    if (dx < b.x0) { sx += b.x0 - dx; w -= b.x0 - dx; dx = b.x0; }
    if (dy < b.y0) { sy += b.y0 - dy; h -= b.y0 - dy; dy = b.y0; }
    w = Math.min(w, b.x1 - dx); h = Math.min(h, b.y1 - dy);
    // Through a copy, so that a region moved over itself comes out whole.
    const rows: Uint8Array[] = [];
    for (let i = 0; i < h; i++) rows.push(source.pixels.slice((sy + i) * source.width + sx, (sy + i) * source.width + sx + w));
    for (let i = 0; i < h; i++) t.pixels.set(rows[i], (dy + i) * t.width + dx);
  }
}

/**
 * How far in from the left a rounded rectangle's row starts: the firmware's
 * scanline test against a circle through pixel centres, carried from row to
 * row.
 */
function roundedInset(row: number, height: number, radius: number, inset: number): number {
  const edge = Math.min(row, height - 1 - row);
  const dy = 2 * radius - (2 * edge + 1);
  if (dy <= 0) return 0;
  const limit = 4 * radius * radius - dy * dy;
  let dx = 2 * (radius - inset) - 1;
  while (dx > 0 && dx * dx > limit) { inset++; dx -= 2; }
  while (inset > 0 && (dx + 2) * (dx + 2) <= limit) { inset--; dx += 2; }
  return inset;
}
