// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Display lists: drawing the glasses keep and redraw themselves.
 *
 * A list is a sequence of draw calls — rectangles with rounded corners,
 * lines, images, copies of a region, clears, other lists — whose coordinates
 * may be expressions of time (`expr.ts`). The phone uploads the images once,
 * uploads the list, and presents it; the glasses then redraw it for as long as
 * any expression in it is still moving, with nothing more sent.
 *
 * The bytes are those the custom firmware's decoder reads
 * (patches/display_list.c in g2flash): a list resource is `[2][count16]` and
 * then, for each call, `[length16][op8][flags8][…]`.
 */
import { Expr } from "./expr.js";
import { Bytes } from "./wire.js";

/** Resource ids the firmware gives a meaning: the screen buffer, and the list's own target. */
export const SCREEN = 65535;
export const CURRENT = 65534;

export const DRAW = {
  BOUNDING_BOX: 1, RECT_COPY: 2, STOCK_FONT_STRING: 3, IMAGE: 4, TEXT: 5, REMAP_COLORS: 6,
  DISPLAY_LIST: 7, ROUNDED_RECT: 8, CLEAR: 9, LINE: 10
} as const;

export const FLAG = { RESOURCE_TARGET: 1, DEPTH: 2, CLIP: 4, CLIP_ANIMATED: 8 } as const;

export const RESOURCE = { IMAGE: 0, FONT: 1, DISPLAY_LIST: 2, LARGE: 4, RLE: 8 } as const;

/** What the firmware will take. */
export const LIMITS = {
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
} as const;

/** A coordinate: a number, or worked out on the glasses as they draw. */
export type Coord = number | Expr;

export interface Box { x: number; y: number; width: number; height: number; }
export interface MovingBox { x: Coord; y: Coord; width: Coord; height: Coord; }

export interface CallOptions {
  /** Draw only inside this rectangle, in the list's coordinates. Its fields may be expressions. */
  clip?: Box | MovingBox;
  /**
   * Stereo depth, in pixels: the call is shifted apart between the two lenses
   * by this much, so it seems nearer (positive) or further.
   */
  depth?: number;
  /** Draw into this image resource instead of the screen. */
  into?: number;
}

export interface ImageOptions {
  /** The brightest level the image's 15 becomes; the rest are scaled to it. Default 15. */
  brightness?: number;
  /** Leave the screen as it is wherever the image is 0. */
  transparent?: boolean;
  /** Draw it as a negative. */
  inverse?: boolean;
}

export interface RoundRectStyle {
  /** Level of the inside, 0 to 15. It is a max with what is there: 0 leaves the inside alone. */
  fill?: number;
  /** Level of the one-pixel outline, 0 to 15, or none. */
  border?: number;
  /** Corner radius, cut to half the shorter side. */
  radius?: number;
  /** Level written over the corners outside the rounding, to cut square content underneath to shape. */
  outside?: number;
}

const animated = (value: Coord): boolean => value instanceof Expr;

/** A coordinate on the wire: an extended integer, or `0xff`, a length and an expression's program. */
function coord(bytes: Bytes, value: Coord): void {
  if (value instanceof Expr) {
    // A float on top of the stack is truncated to an integer by the firmware itself.
    const program = value.encode();
    bytes.u8(0xff).extended(program.length, false).bytes(program);
  } else {
    bytes.extended(Math.round(value));
  }
}

const level = (name: string, value: number): number => {
  if (!Number.isInteger(value) || value < 0 || value > 15) throw new RangeError(`Glyph CFW: ${name} ${value} is not a level from 0 to 15`);
  return value;
};

/**
 * A list of draw calls. Build it, then send it as a resource
 * (`toResource()`), or look at it on `CfwGlasses` first.
 */
export class DisplayList {
  private readonly calls: Uint8Array[] = [];
  /** Whether any call has a coordinate that moves. */
  moving = false;

  get length(): number { return this.calls.length; }

  private call(op: number, options: CallOptions, body: (bytes: Bytes) => void): this {
    const bytes = new Bytes();
    let flags = 0;
    const clip = options.clip;
    const movingClip = clip !== undefined && [clip.x, clip.y, clip.width, clip.height].some(animated);
    if (options.into !== undefined) flags |= FLAG.RESOURCE_TARGET;
    if (options.depth) flags |= FLAG.DEPTH;
    if (clip) flags |= movingClip ? FLAG.CLIP_ANIMATED : FLAG.CLIP;
    bytes.u8(op).u8(flags);
    if (options.into !== undefined) bytes.u16(options.into);
    if (options.depth) bytes.s8(Math.max(-128, Math.min(127, Math.round(options.depth))));
    if (clip && movingClip) { coord(bytes, clip.x); coord(bytes, clip.y); coord(bytes, clip.width); coord(bytes, clip.height); this.moving = true; }
    else if (clip) {
      const c = clip as Box;
      bytes.s16(c.x).s16(c.y).u16(Math.max(0, c.width)).u16(Math.max(0, c.height));
    }
    body(bytes);
    const out = bytes.done();
    if (out.length > 65535) throw new RangeError("Glyph CFW: one draw call of more than 64 KiB");
    this.calls.push(out);
    return this;
  }

  /** Fill the target — or, with a clip, just the clipped rectangle — with one level. */
  clear(color: number, options: CallOptions = {}): this {
    return this.call(DRAW.CLEAR, options, (b) => b.u8(level("clear", color)));
  }

  /** A rectangle filled with a level: a clear, clipped to it. Its position may move. */
  fill(box: MovingBox, color: number, options: CallOptions = {}): this {
    return this.clear(color, { ...options, clip: box });
  }

  /** A rectangle with rounded corners, an outline and a fill. Its x and y may move. */
  roundRect(x: Coord, y: Coord, width: number, height: number, style: RoundRectStyle, options: CallOptions = {}): this {
    if (width < 1 || height < 1 || width > LIMITS.width || height > LIMITS.height) throw new RangeError(`Glyph CFW: a rounded rectangle of ${width}×${height}`);
    if (animated(x) || animated(y)) this.moving = true;
    return this.call(DRAW.ROUNDED_RECT, options, (b) => {
      coord(b, x); coord(b, y);
      b.u16(Math.round(width)).u16(Math.round(height)).u16(Math.max(0, Math.round(style.radius ?? 0)));
      b.u8(level("fill", style.fill ?? 0)).u8(style.border === undefined ? 16 : level("border", style.border));
      if (style.outside !== undefined) b.u8(level("outside", style.outside));
    });
  }

  /** A one-pixel line, both ends included. The ends may move. */
  line(x0: Coord, y0: Coord, x1: Coord, y1: Coord, color: number, options: CallOptions = {}): this {
    if ([x0, y0, x1, y1].some(animated)) this.moving = true;
    return this.call(DRAW.LINE, options, (b) => { coord(b, x0); coord(b, y0); coord(b, x1); coord(b, y1); b.u8(level("line", color)); });
  }

  /** An image resource, with its top-left corner at x, y. Its position may move. */
  image(id: number, x: Coord, y: Coord, style: ImageOptions = {}, options: CallOptions = {}): this {
    if (animated(x) || animated(y)) this.moving = true;
    const flags = level("brightness", style.brightness ?? 15) | (style.transparent ? 16 : 0) | (style.inverse ? 32 : 0);
    return this.call(DRAW.IMAGE, options, (b) => { b.u16(id); coord(b, x); coord(b, y); b.u8(flags); });
  }

  /**
   * Copy a `width`×`height` region of an image resource — or of the screen as
   * it was sent (`SCREEN`), or of what this list has drawn (`CURRENT`) — from
   * `sx`, `sy` to `dx`, `dy`. All four may move: a window sliding over a tall
   * image is a list that scrolls. The source rectangle must stay inside the
   * source at every moment, or the glasses refuse the list.
   */
  copy(source: number, sx: Coord, sy: Coord, width: number, height: number, dx: Coord, dy: Coord, options: CallOptions = {}): this {
    if ([sx, sy, dx, dy].some(animated)) this.moving = true;
    return this.call(DRAW.RECT_COPY, options, (b) => {
      b.u16(source); coord(b, sx); coord(b, sy); b.u16(width).u16(height); coord(b, dx); coord(b, dy);
    });
  }

  /** Draw another list, uploaded as resource `id`, here. */
  list(id: number, options: CallOptions = {}): this {
    return this.call(DRAW.DISPLAY_LIST, options, (b) => b.u16(id));
  }

  /** The calls, as the firmware walks them: `[count16]` then `[length16][call]` each. */
  encode(): Uint8Array {
    const bytes = new Bytes().u16(this.calls.length);
    for (const call of this.calls) bytes.u16(call.length).bytes(call);
    return bytes.done();
  }

  /** The list as a resource to upload: a type byte, then the calls. */
  toResource(): Uint8Array {
    const out = new Bytes().u8(RESOURCE.DISPLAY_LIST).bytes(this.encode()).done();
    if (out.length > LIMITS.resourceBytes) throw new RangeError(`Glyph CFW: a list of ${out.length} bytes; a resource holds ${LIMITS.resourceBytes}`);
    return out;
  }
}

/**
 * An image as a resource: gray levels 0 to 15, `width` × `height`, packed two
 * to a byte, high nibble first, each row starting on a byte.
 */
export function imageResource(levels: ArrayLike<number>, width: number, height: number): Uint8Array {
  if (width < 1 || height < 1 || width > LIMITS.width || height > LIMITS.height) throw new RangeError(`Glyph CFW: an image of ${width}×${height}`);
  const large = width > 255 || height > 255;
  const bytes = new Bytes().u8(RESOURCE.IMAGE | (large ? RESOURCE.LARGE : 0));
  if (large) bytes.u16(width).u16(height); else bytes.u8(width).u8(height);
  const stride = (width + 1) >> 1;
  const packed = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = Math.max(0, Math.min(15, Math.round(levels[y * width + x]))) & 15;
      packed[y * stride + (x >> 1)] |= x & 1 ? v : v << 4;
    }
  }
  const out = bytes.bytes(packed).done();
  if (out.length > LIMITS.resourceBytes) throw new RangeError(`Glyph CFW: an image of ${out.length} bytes; a resource holds ${LIMITS.resourceBytes}. Split it.`);
  return out;
}
