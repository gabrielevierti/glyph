// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * A session with glasses on the custom firmware: the messages the phone sends
 * on the firmware's private draw stream, and what they cost.
 *
 * The messages are the firmware's own (Faceclaw's CfwMessageType):
 *
 *   21 upload    [21][count16] { [id16][total32][offset16][size16][bytes] }
 *   22 evict     [22][count16] { [id16] }
 *   26 draw      [26][count16] { [length16][call] }   drawn into the screen buffer
 *   27 set root  [27][id16]                            the list that composes each frame
 *   28 present   [28]                                  show it, and start its clock
 *
 * A `CfwSession` keeps track of what the glasses hold, so that an image is
 * uploaded once and a list only when it changed, and applies everything it
 * sends to a `CfwGlasses` too — the preview is the same bytes the glasses get.
 * Getting the bytes to real glasses is a `CfwTransport`'s job: connecting,
 * the stock handshake, the private stream's framing and compression. Glyph
 * does not ship one yet (see docs/CFW.md).
 */
import { CfwGlasses } from "./glasses.js";
import { DisplayList, LIMITS, SCREEN, imageResource } from "./list.js";
import { Bytes } from "./wire.js";

export const MESSAGE = { UPLOAD: 21, EVICT: 22, DRAW: 26, ROOT: 27, PRESENT: 28 } as const;

/** Upload chunks are kept to this many bytes of payload, so one message stays a few BLE packets. */
export const UPLOAD_CHUNK = 3000;

/** Whatever carries messages to the glasses. Resolves when the glasses have acknowledged it. */
export interface CfwTransport {
  send(message: Uint8Array): Promise<void>;
}

export interface SentMessage {
  type: number;
  bytes: number;
  /** When `send` was called, on the session's clock. */
  at: number;
}

/** The root list of a frame: it starts with the screen buffer, then draws over it. */
export class SessionList extends DisplayList {
  constructor() {
    super();
    // A root list composes the whole frame; this puts what was sent as pixels under everything else.
    this.copy(SCREEN, 0, 0, LIMITS.width, LIMITS.height, 0, 0);
  }
}

export class CfwSession {
  /** What the glasses would show: every message is applied here as it is sent. */
  readonly glasses = new CfwGlasses();
  readonly sent: SentMessage[] = [];
  private readonly held = new Map<string, { id: number; bytes: Uint8Array }>();
  private nextId = 1;
  private flip = false;
  /** The moment of the last present, on the session's clock. */
  presentedAt = -Infinity;

  constructor(private readonly transport: CfwTransport | null = null, private readonly clock: () => number = () => performance.now()) {}

  private post(message: Uint8Array): Promise<void> {
    this.sent.push({ type: message[0], bytes: message.length, at: this.clock() });
    return this.transport ? this.transport.send(message) : Promise.resolve();
  }

  /** The id of a resource kept under `key`, uploading it first if the glasses do not hold these bytes. */
  resource(key: string, bytes: Uint8Array): number {
    const known = this.held.get(key);
    if (known && sameBytes(known.bytes, bytes)) return known.id;
    const id = known?.id ?? this.nextId++;
    if (id >= LIMITS.resources) throw new RangeError("Glyph CFW: more resources than the glasses keep");
    for (let offset = 0; offset < bytes.length || offset === 0; offset += UPLOAD_CHUNK) {
      const chunk = bytes.subarray(offset, offset + UPLOAD_CHUNK);
      const message = new Bytes().u8(MESSAGE.UPLOAD).u16(1).u16(id).u32(bytes.length).u16(offset).u16(chunk.length).bytes(chunk).done();
      void this.post(message);
      if (offset + UPLOAD_CHUNK >= bytes.length) break;
    }
    this.glasses.upload(id, bytes);
    this.held.set(key, { id, bytes });
    return id;
  }

  /** An image of gray levels, kept as a resource. */
  image(key: string, levels: ArrayLike<number>, width: number, height: number): number {
    return this.resource(key, imageResource(levels, width, height));
  }

  /** A list, kept as a resource. */
  list(key: string, list: DisplayList): number {
    return this.resource(key, list.toResource());
  }

  /** Forget a resource, on the glasses too. */
  evict(key: string): void {
    const known = this.held.get(key);
    if (!known) return;
    void this.post(new Bytes().u8(MESSAGE.EVICT).u16(1).u16(known.id).done());
    this.glasses.evict(known.id);
    this.held.delete(key);
  }

  /**
   * Put pixels in the screen buffer: the picture a root list draws over. They
   * go as images of at most 64 KB — bands of the picture — each laid into the
   * buffer by a draw message and then forgotten, so they take no room in the
   * glasses' cache. Only the rows that changed since the last call are sent.
   */
  screen(levels: ArrayLike<number>, width = LIMITS.width, height = LIMITS.height, x = 0, y = 0): void {
    const rowsPerBand = Math.max(1, Math.floor((LIMITS.resourceBytes - 5) / ((width + 1) >> 1)));
    for (let top = 0; top < height; ) {
      // Skip rows the glasses already have.
      let first = top;
      while (first < height && this.rowSame(levels, width, x, y, first)) first++;
      if (first >= height) break;
      const last = Math.min(height, first + rowsPerBand);
      const band = new Uint8Array(width * (last - first));
      for (let row = first; row < last; row++) band.set(Array.from({ length: width }, (_, col) => levels[row * width + col] & 15), (row - first) * width);
      const key = "glyph:screen:band";
      const id = this.image(key, band, width, last - first);
      const draw = new DisplayList().image(id, x, y + first);
      void this.post(new Bytes().u8(MESSAGE.DRAW).bytes(draw.encode()).done());
      for (let row = first; row < last; row++) {
        for (let col = 0; col < width; col++) {
          const tx = x + col, ty = y + row;
          if (tx >= 0 && ty >= 0 && tx < LIMITS.width && ty < LIMITS.height) this.glasses.screen[ty * LIMITS.width + tx] = band[(row - first) * width + col];
        }
      }
      this.evict(key);
      top = last;
    }
  }

  private rowSame(levels: ArrayLike<number>, width: number, x: number, y: number, row: number): boolean {
    const ty = y + row;
    if (ty < 0 || ty >= LIMITS.height) return true;
    for (let col = 0; col < width; col++) {
      const tx = x + col;
      if (tx >= 0 && tx < LIMITS.width && this.glasses.screen[ty * LIMITS.width + tx] !== (levels[row * width + col] & 15)) return false;
    }
    return true;
  }

  /**
   * Make `list` the root and present it: from this moment the glasses draw it,
   * and every `time()` in it counts from here.
   */
  present(list: DisplayList): void {
    // Two ids in turn: the list being shown is never the one being uploaded over.
    this.flip = !this.flip;
    const id = this.list(this.flip ? "glyph:root:a" : "glyph:root:b", list);
    void this.post(new Bytes().u8(MESSAGE.ROOT).u16(id).done());
    void this.post(Uint8Array.of(MESSAGE.PRESENT));
    this.glasses.setRoot(id);
    this.presentedAt = this.clock();
  }

  /** What the glasses show now, by the session's clock. */
  frame(): ReturnType<CfwGlasses["frame"]> {
    return this.glasses.frame(Math.max(0, this.clock() - this.presentedAt));
  }

  /** Bytes sent since `since`, on the session's clock. */
  bytesSince(since: number): number {
    return this.sent.filter((m) => m.at >= since).reduce((sum, m) => sum + m.bytes, 0);
  }
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
