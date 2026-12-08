/**
 * The link to the glasses, as numbers.
 *
 * Everything Glyph draws reaches the G2 as image-container updates over
 * Bluetooth, one at a time. What that costs is not in any datasheet, but it has
 * been measured on real glasses and it comes in two parts:
 *
 *   - a fixed price for every update, about 150 ms, paid before any pixel moves;
 *   - the pixels themselves, compressed, at about 7 KB a second.
 *
 * That is the whole budget, and it decides what motion can look like: roughly
 * six small updates a second, or one full screen. This module turns it into
 * something code can ask questions of — what will this tile cost, when will it
 * land, how many frames of this animation can the link carry — so that the app
 * can paint the frames that will actually be seen and skip the ones that will
 * not.
 *
 * Nothing in here touches the Even SDK or a canvas.
 */

// ─────────────────────────────────────────────────────────────────────────────
// LZ4
// ─────────────────────────────────────────────────────────────────────────────
//
// Image data crosses the link LZ4-compressed (Even Hub SDK 0.0.12 and later),
// so the bytes that matter are the compressed ones: a tile that is mostly
// empty costs almost nothing, and a dithered one costs nearly its full size.
//
// What follows is a port of the reference compressor at its default setting —
// same hash, same table, same order of looking — rather than merely something
// that produces valid LZ4. The difference matters more than it sounds. A fast
// LZ4 finds a match or misses it on the strength of one table lookup, and for
// line art that is the difference between a rectangle costing 90 bytes and
// 760. A budget is only worth having if it is the budget the host will
// actually be working to; for any input under 64 KB, which every tile is,
// this gives the size liblz4 gives, to the byte. (Whether the host runs
// liblz4 at its default is an assumption. It is the likeliest one.)

const MIN_MATCH = 4;
/** A match may not start in the last 12 bytes, nor run into the last 5. */
const MATCH_START_MARGIN = 12;
const LAST_LITERALS = 5;
/** Under this size the reference uses a 16-bit table with one more bit of hash. */
const SMALL_INPUT = 65536 + MATCH_START_MARGIN - 1;
/** Misses are tolerated this many at a time before the search starts skipping. */
const SKIP_TRIGGER = 6;

const smallTable = new Uint16Array(1 << 13);
const largeTable = new Int32Array(1 << 12);

function read32(bytes: Uint8Array, at: number): number {
  return bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24);
}

/** Encode `src` into `dst`, or only count when `dst` is null. Returns the length. */
function encode(src: Uint8Array, dst: Uint8Array | null): number {
  const n = src.length;
  let op = 0;
  let anchor = 0;

  const lengthBytes = (value: number): void => {
    let rest = value - 15;
    while (rest >= 255) { if (dst) dst[op] = 255; op++; rest -= 255; }
    if (dst) dst[op] = rest;
    op++;
  };

  if (n > MATCH_START_MARGIN) {
    const small = n < SMALL_INPUT;
    const table = small ? smallTable : largeTable;
    const shift = small ? 32 - 13 : 32 - 12;
    table.fill(0);
    const hash = (at: number): number => Math.imul(read32(src, at), -1640531535) >>> shift;
    const tooFar = (from: number, to: number): boolean => !small && from + 0xffff < to;
    const startLimit = n - MATCH_START_MARGIN + 1;
    const matchLimit = n - LAST_LITERALS;

    // An unused table entry reads as position 0, which is where the reference
    // starts too: anything not seen before is tried against the first bytes.
    table[hash(0)] = 0;
    let ip = 1;
    let forwardHash = hash(ip);

    search: for (;;) {
      let match = 0;
      let forward = ip;
      let step = 1;
      let misses = 1 << SKIP_TRIGGER;
      for (;;) {
        const slot = forwardHash;
        const candidate = table[slot];
        ip = forward;
        forward += step;
        step = misses++ >> SKIP_TRIGGER;
        if (forward > startLimit) break search;
        forwardHash = hash(forward);
        table[slot] = ip;
        if (tooFar(candidate, ip)) continue;
        if (read32(src, candidate) === read32(src, ip)) { match = candidate; break; }
      }
      // A match found a few bytes late is walked back to where it began.
      while (ip > anchor && match > 0 && src[ip - 1] === src[match - 1]) { ip--; match--; }

      const literals = ip - anchor;
      let tokenAt = op++;
      let token = Math.min(literals, 15) << 4;
      if (literals >= 15) lengthBytes(literals);
      if (dst) dst.set(src.subarray(anchor, ip), op);
      op += literals;

      for (;;) {
        const offset = ip - match;
        if (dst) { dst[op] = offset & 0xff; dst[op + 1] = offset >>> 8; }
        op += 2;
        let length = MIN_MATCH;
        while (ip + length < matchLimit && src[match + length] === src[ip + length]) length++;
        ip += length;
        const extra = length - MIN_MATCH;
        token |= Math.min(extra, 15);
        if (dst) dst[tokenAt] = token;
        if (extra >= 15) lengthBytes(extra);
        anchor = ip;
        if (ip >= startLimit) break search;

        // Remember a position just behind, then see whether another match
        // starts right here — which, in a run or a repeated row, it does.
        table[hash(ip - 2)] = ip - 2;
        const slot = hash(ip);
        const candidate = table[slot];
        table[slot] = ip;
        if (tooFar(candidate, ip) || read32(src, candidate) !== read32(src, ip)) break;
        match = candidate;
        tokenAt = op++;
        token = 0;
      }
      forwardHash = hash(++ip);
    }
  }

  const literals = n - anchor;
  const tokenAt = op++;
  if (dst) dst[tokenAt] = Math.min(literals, 15) << 4;
  if (literals >= 15) lengthBytes(literals);
  if (dst) dst.set(src.subarray(anchor), op);
  return op + literals;
}

/** LZ4-compress a buffer (block format). */
export function lz4Compress(src: Uint8Array): Uint8Array {
  const out = new Uint8Array(src.length + ((src.length / 255) | 0) + 16);
  return out.subarray(0, encode(src, out));
}

/** How many bytes `src` compresses to, without producing them. */
export function lz4Size(src: Uint8Array): number {
  return encode(src, null);
}

/** Undo `lz4Compress`. `size` is the length of the original. */
export function lz4Decompress(src: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let ip = 0;
  let op = 0;
  while (ip < src.length) {
    const token = src[ip++];
    let literals = token >> 4;
    if (literals === 15) { let b: number; do { b = src[ip++]; literals += b; } while (b === 255); }
    out.set(src.subarray(ip, ip + literals), op);
    ip += literals;
    op += literals;
    if (ip >= src.length) break;
    const offset = src[ip] | (src[ip + 1] << 8);
    ip += 2;
    let length = (token & 15) + MIN_MATCH;
    if ((token & 15) === 15) { let b: number; do { b = src[ip++]; length += b; } while (b === 255); }
    if (offset === 0 || offset > op) throw new Error("Glyph: corrupt LZ4 block.");
    // Byte by byte: a match is allowed to overlap what it is writing.
    for (let ref = op - offset, end = op + length; op < end;) out[op++] = out[ref++];
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helping the compressor
// ─────────────────────────────────────────────────────────────────────────────

let hintScratch = new Uint8Array(0);

/**
 * Make a tile of flat, pixel-aligned shapes several times smaller on the wire,
 * by changing one pixel in some of its rows by one level. Works on packed
 * Gray4, in place, and returns how many pixels it changed.
 *
 * A panel, a bar, a figure made of square dots: rows and rows that are the
 * same as the row above. That ought to cost almost nothing — "the same again"
 * — and with LZ4 it does not. LZ4 remembers one place for each four bytes it
 * has seen: the last. When a row has several strokes at the same level, every
 * one of them starts with the same four bytes, so what LZ4 remembers at the
 * start of a stroke is the *previous stroke on this row*, not this stroke on
 * the row above. It copies that, the copy runs out a few bytes later, and
 * every stroke of every row ends up paid for separately. Four digits made of
 * square dots are 1.4 KB that way.
 *
 * So the first stroke of such a row is given a start that is its own: its
 * first pixel goes down a level. Those four bytes were now last seen directly
 * above, and LZ4 copies from there — the rest of the row, and every identical
 * row after it, in one go. The same four digits are 330 bytes.
 *
 * Rows do not have to match all the way across. Where a row and its
 * neighbour agree over a stretch — the digits beside an icon, say — it is the
 * first stroke of that stretch which is marked, and the stretch which is
 * copied. A stretch with fewer than two strokes in it is left alone: there is
 * nothing to gain.
 *
 * One level in sixteen on one pixel at the left edge of a shape does not show;
 * nothing that is off is ever lit; and shapes with soft edges — a ring, an
 * icon, smooth text — have no two rows the same, so they are left exactly as
 * they were.
 */
export function hintGray4(packed: Uint8Array, width: number, height: number): number {
  const stride = width >> 1;
  const bytes = stride * height;
  // The row being changed is read from a copy, so that a mark made on one row
  // is not mistaken for a difference by the next.
  if (hintScratch.length < bytes) hintScratch = new Uint8Array(bytes);
  const src = hintScratch;
  src.set(packed.subarray(0, bytes));

  /**
   * The stretch of bytes over which two rows agree that has the most strokes
   * in it: how many, and where the first one starts, as `strokes * 65536 + x`.
   * Zero if no stretch has two, or none is long enough to be worth pointing at.
   */
  const firstStroke = (row: number, other: number): number => {
    let best = -1;
    let most = 1;
    let i = 0;
    while (i < stride) {
      if (src[row + i] !== src[other + i]) { i++; continue; }
      const from = i;
      while (i < stride && src[row + i] === src[other + i]) i++;
      if (i - from < 12) continue;
      // Strokes that begin in this stretch: every place a level other than "off" starts.
      let first = -1;
      let strokes = 0;
      let before = from > 0 ? src[row + from - 1] & 15 : -1;
      for (let x = from * 2; x < i * 2; x++) {
        const level = (x & 1) === 0 ? src[row + (x >> 1)] >> 4 : src[row + (x >> 1)] & 15;
        if (level !== before && level !== 0 && before !== -1) { if (first < 0) first = x; strokes++; }
        before = level;
      }
      if (strokes > most) { most = strokes; best = first; }
    }
    return best < 0 ? 0 : most * 65536 + best;
  };

  let changed = 0;
  for (let y = 0; y < height; y++) {
    const row = y * stride;
    const above = y > 0 ? firstStroke(row, row - stride) : 0;
    const below = y + 1 < height ? firstStroke(row, row + stride) : 0;
    // One mark a row: the one for the neighbour it has more in common with,
    // so that a run of identical rows is marked identically from end to end.
    const pick = Math.max(above, below);
    if (pick > 0) {
      const x = pick & 65535;
      const byte = row + (x >> 1);
      const level = (x & 1) === 0 ? src[byte] >> 4 : src[byte] & 15;
      const value = level >= 2 ? level - 1 : level + 1;
      packed[byte] = (x & 1) === 0 ? (packed[byte] & 0x0f) | (value << 4) : (packed[byte] & 0xf0) | value;
      changed++;
    }
  }
  return changed;
}

// ─────────────────────────────────────────────────────────────────────────────
// What the link costs
// ─────────────────────────────────────────────────────────────────────────────

/**
 * A description of a link: what each kind of update costs.
 *
 * The time for one image update is
 *
 *     imageMs + pixels × pixelMs + wireBytes ÷ bytesPerSecond
 *
 * where `wireBytes` is the tile's packed Gray4 after LZ4.
 */
export interface LinkProfile {
  name: string;
  /** Where the numbers come from, in a sentence. */
  note: string;
  /** What every image update costs before any pixel data moves, in ms. */
  imageMs: number;
  /** The host's own work per pixel of container, in ms. Small, but a full tile has 41,472 of them. */
  pixelMs: number;
  /** How fast compressed pixel data crosses, in bytes per second. */
  bytesPerSecond: number;
  /** What every text-container update costs, whatever it says, in ms. */
  textMs: number;
  /** What a text update adds for each pixel of its container — the glasses redraw all of it — in ms. */
  textPixelMs: number;
  /** One page rebuild, in ms. Not measured on hardware; an estimate. */
  rebuildMs: number;
  /** A touch on the temple reaching the app, in ms. Not measured; one connection interval. */
  inputMs: number;
  /** `lz4`: pixels cross compressed, as they do from SDK 0.0.12. `raw`: as packed Gray4. */
  wire: "lz4" | "raw";
}

/**
 * Links to budget against.
 *
 * `g2` is the one to design for. Its numbers are from a probe run on real G2
 * glasses in October 2026 (SDK 0.0.16, an iPhone as host): 24×24 to 288×144
 * tiles, empty, flat, detailed and pure noise. An empty tile took about 150 ms
 * whatever its size; noise crossed at about 7 KB a second. Even's own
 * documentation gives the same picture from the other end — around 800 ms for
 * a full-screen refresh, and never less than 100 ms between updates. See
 * docs/TRANSPORT.md for the table and the sources.
 *
 * `slow` and `fast` bracket it, for checking that a design does not fall apart
 * on a bad day or waste a good one. `none` is a link that costs nothing, which
 * is what the browser preview and the Even Hub simulator are.
 */
export const LINKS = {
  g2: {
    name: "g2",
    note: "G2 as measured: 150 ms an update, plus compressed pixels at 7 KB/s",
    imageMs: 150, pixelMs: 0.0007, bytesPerSecond: 7000, textMs: 60, textPixelMs: 0.0004, rebuildMs: 120, inputMs: 30, wire: "lz4"
  },
  slow: {
    name: "slow",
    note: "A bad day: phone in a bag, a crowded band — 240 ms an update, 4.5 KB/s",
    imageMs: 240, pixelMs: 0.001, bytesPerSecond: 4500, textMs: 105, textPixelMs: 0.0006, rebuildMs: 200, inputMs: 45, wire: "lz4"
  },
  fast: {
    name: "fast",
    note: "What a quicker pipeline would give: the 100 ms floor, 16 KB/s",
    imageMs: 100, pixelMs: 0.0004, bytesPerSecond: 16000, textMs: 40, textPixelMs: 0.00025, rebuildMs: 80, inputMs: 20, wire: "lz4"
  },
  none: {
    name: "none",
    note: "No link at all: the browser preview, the Even Hub simulator",
    imageMs: 0, pixelMs: 0, bytesPerSecond: Infinity, textMs: 0, textPixelMs: 0, rebuildMs: 0, inputMs: 0, wire: "lz4"
  }
} as const satisfies Record<string, LinkProfile>;

export type LinkName = keyof typeof LINKS;

/** Bytes a tile's packed Gray4 occupies on this link. */
export function wireBytes(link: LinkProfile, packed: Uint8Array): number {
  return link.wire === "raw" ? packed.length : lz4Size(packed);
}

/** Milliseconds one image update takes, given its size on the wire and in pixels. */
export function imageCost(link: LinkProfile, bytes: number, pixels: number): number {
  const transfer = Number.isFinite(link.bytesPerSecond) && link.bytesPerSecond > 0
    ? (bytes / link.bytesPerSecond) * 1000
    : 0;
  return link.imageMs + pixels * link.pixelMs + transfer;
}

/** How many bytes a string is on the wire: its UTF-8 length. A block character is three. */
export function utf8Length(text: string): number {
  let bytes = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/**
 * Milliseconds one text update takes, given the size of its container in
 * pixels.
 *
 * What it says does not come into it. Measured on glasses, a text update is a
 * fixed price — 55 to 108 ms from one session to another, 60 the figure most
 * often reported — plus the redrawing of the container, about 65 ms for one
 * the size of the screen; a blank screenful, one full of dots and one with a
 * third fewer bytes all took the same time. So the way to make words move
 * quickly is not to say less but to say it in a smaller slot.
 * (docs/TRANSPORT.md has the sources.)
 */
export function textCost(link: LinkProfile, pixels: number): number {
  return link.textMs + Math.max(0, pixels) * link.textPixelMs;
}

/**
 * Milliseconds to build a page. Not measured on hardware: an estimate, the
 * price of a text update of the whole screen.
 */
export function pageCost(link: LinkProfile): number {
  return link.rebuildMs;
}

/** Milliseconds to send one tile on this link. */
export function tileCost(link: LinkProfile, tile: { pixels: Uint8Array; rect: { width: number; height: number } }): number {
  return imageCost(link, wireBytes(link, tile.pixels), tile.rect.width * tile.rect.height);
}

// ─────────────────────────────────────────────────────────────────────────────
// Measuring the link you actually have
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Learns what the link costs from the updates that cross it.
 *
 * The profile above is a prior — one probe run, on someone else's phone. The
 * runtime times every update it sends and feeds it here, and what comes out is
 * the fixed cost and the byte rate of *this* link, now. Painting ahead of time
 * only works if the estimate of "ahead" is good, so the app asks this, not the
 * constant.
 *
 * Two models, used in turn. While the updates seen so far are all about the
 * same size, their times cannot say how much of the cost is fixed and how much
 * is bytes — so the prior's shape is kept and simply scaled to fit: "this link
 * is 1.3 times the reference". Once sizes vary enough to tell the two apart, a
 * least-squares line through the recent updates takes over. Both have a short
 * memory, so the estimate follows a link that degrades when the phone goes
 * into a pocket.
 */
export class LinkEstimator {
  private readonly prior: LinkProfile;
  private readonly decay: number;
  // Recent updates, weighted towards the newest.
  private sw = 0;
  private sx = 0;
  private sy = 0;
  private sxx = 0;
  private sxy = 0;
  // Measured time against time expected from the current shape.
  private took = 0;
  private expected = 0;
  /** The shape being scaled: a fixed cost and a cost per byte. */
  private shapeFixed = 0;
  private shapePerByte = 0;
  private fixed = 0;
  /** Milliseconds per byte. */
  private perByte = 0;
  private count = 0;

  constructor(prior: LinkProfile = LINKS.g2, options: { memory?: number } = {}) {
    this.prior = prior;
    this.decay = 1 - 1 / Math.max(2, options.memory ?? 12);
    this.reset();
  }

  /** Forget everything measured and go back to the prior. */
  reset(): void {
    this.sw = this.sx = this.sy = this.sxx = this.sxy = 0;
    this.count = 0;
    // The per-pixel share of a mid-sized tile is folded into the fixed cost:
    // an app sends a handful of tile sizes, and the fit absorbs the rest.
    this.fixed = this.shapeFixed = this.prior.imageMs + this.prior.pixelMs * 20000;
    this.perByte = this.shapePerByte = Number.isFinite(this.prior.bytesPerSecond) && this.prior.bytesPerSecond > 0
      ? 1000 / this.prior.bytesPerSecond
      : 0;
    // Half an imagined update that agrees with the prior, so the first real
    // one moves the estimate a long way but not all the way.
    this.took = this.expected = (this.shapeFixed + this.shapePerByte * 500) / 2;
  }

  /** How many real updates have been observed. */
  get samples(): number { return this.count; }

  /** One finished image update: its size on the wire and how long it took. */
  observe(bytes: number, ms: number): void {
    if (!(ms >= 0) || !(bytes >= 0)) return;
    // One stall should not rewrite the model, so a sample counts for no more
    // than four times what was expected. There is no such thing as a stall in
    // the other direction: an update that came back quickly is simply evidence
    // of a quick link, and is taken at its word.
    const y = Math.min(ms, Math.max(1, this.predict(bytes)) * 4);
    const d = this.decay;

    this.sw = this.sw * d + 1;
    this.sx = this.sx * d + bytes;
    this.sy = this.sy * d + y;
    this.sxx = this.sxx * d + bytes * bytes;
    this.sxy = this.sxy * d + bytes * y;
    this.took = this.took * d + y;
    this.expected = this.expected * d + this.shapeFixed + this.shapePerByte * bytes;
    this.count++;

    // Enough updates, of different enough sizes, to draw a line through?
    const spread = this.sw * this.sxx - this.sx * this.sx;
    if (this.count >= 6 && spread > this.sw * this.sw * 300 * 300) {
      const slope = (this.sw * this.sxy - this.sx * this.sy) / spread;
      const intercept = (this.sy - slope * this.sx) / this.sw;
      if (slope >= 0 && intercept >= 0) {
        this.fixed = this.shapeFixed = Math.min(5000, intercept);
        this.perByte = this.shapePerByte = Math.min(2, slope);
        // The shape now fits by construction; start the scale again from 1.
        this.took = this.expected = this.sw * (this.fixed + this.perByte * (this.sx / this.sw));
        return;
      }
    }
    const scale = this.expected > 0 ? this.took / this.expected : 1;
    this.fixed = Math.min(5000, this.shapeFixed * scale);
    this.perByte = Math.min(2, this.shapePerByte * scale);
  }

  /** Expected milliseconds for an update of this many bytes on the wire. */
  predict(bytes: number): number {
    return this.fixed + bytes * this.perByte;
  }

  /** The link as currently understood, in the same shape as the prior. */
  get profile(): LinkProfile {
    return {
      ...this.prior,
      name: this.count > 0 ? "measured" : this.prior.name,
      note: this.count > 0 ? `Measured over ${this.count} updates` : this.prior.note,
      imageMs: this.fixed,
      pixelMs: 0,
      bytesPerSecond: this.perByte > 0 ? 1000 / this.perByte : Infinity
    };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// What the display does with a level
// ─────────────────────────────────────────────────────────────────────────────

/**
 * How bright each of the sixteen levels is drawn, 0..255.
 *
 * `linear` is the even ramp Glyph's own preview has always used. `simulator`
 * is what the official Even Hub simulator (0.9.5) draws, read off its
 * screenshots: a steep curve that reaches full brightness at level 9, so
 * levels 9 to 15 look the same. Whether the glasses do exactly that is not
 * something this project has been able to check; it is here so a design can be
 * looked at both ways.
 */
export const DISPLAY_RESPONSE = {
  linear: [0, 17, 34, 51, 68, 85, 102, 119, 136, 153, 170, 187, 204, 221, 238, 255],
  simulator: [0, 96, 131, 157, 179, 197, 214, 230, 244, 255, 255, 255, 255, 255, 255, 255]
} as const;

export type DisplayResponse = keyof typeof DISPLAY_RESPONSE;
