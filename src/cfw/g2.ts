// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * The Bluetooth side: talking to G2 glasses on the custom firmware directly,
 * with no Even app in between.
 *
 * A G2 is two Bluetooth devices, one per arm. The phone authenticates with
 * both, starts a session (the custom firmware's message 34: the stock
 * Dashboard prelude and an EvenHub page, which is what owns the display),
 * takes the framebuffer lease on both arms, and then sends the draw protocol's
 * messages on the private stream (sid 0xf0) to the left arm, which hands each
 * to the right; each lens acknowledges every message it has applied.
 *
 * Everything here follows Faceclaw's session code and the firmware's own
 * receiver (g2flash patches/message_transport.c), byte for byte where the
 * bytes are fixed. It has been checked against a stand-in for that receiver
 * (`tests/cfw.html`), not against glasses: see docs/CFW.md.
 *
 * It needs a way to reach the two arms. `webBluetoothArms()` uses Web
 * Bluetooth (Chrome on Android, desktop Chrome, Bluefy on iPhone); anything
 * else — a native shell, a test — can provide two `G2Arm`s of its own.
 */
import type { CfwTransport } from "./session.js";

// ── the wire ──────────────────────────────────────────────────────────────────

export const G2_UUID = {
  service: "00002760-08c2-11e1-9073-0e8ac72e5450",
  write: "00002760-08c2-11e1-9073-0e8ac72e5401",
  notify: "00002760-08c2-11e1-9073-0e8ac72e5402"
} as const;

export const SID = { DASHBOARD: 0x01, SETTINGS: 0x09, EVENHUB: 0xe0, AUTH: 0x80, PRIVATE: 0xf0 } as const;
const FLAG_REQUEST = 0x20;
const RECORD = { LEFT: 1, RIGHT: 2, BOTH: 3, COMPRESSED: 4, RESET_CONTEXT: 8 } as const;
const PACKET = { RESET: 0x80, END: 0x40 } as const;
/** Settings field the custom firmware reads its lease controls from, and the ops. */
const LEASE_FIELD = 101;
const LEASE = { ACQUIRE: 5, RELEASE: 6 } as const;
/** The custom firmware's own messages that are not drawing. */
const CFW_MESSAGE = { CLEANUP: 11, SESSION_START: 34 } as const;
/** The revision string the custom firmware adds to its settings reply (field 100). */
const REVISION_FIELD = 100;

/** CRC-16/CCITT-FALSE, as both ends compute it. */
export function crc16(data: ArrayLike<number>, from = 0, to = data.length): number {
  let crc = 0xffff;
  for (let i = from; i < to; i++) {
    crc ^= (data[i] & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return crc;
}

// Protobuf, as much of it as the session needs.
const varint = (value: number): number[] => {
  const out: number[] = [];
  let v = value >>> 0;
  while (v >= 0x80) { out.push((v & 0x7f) | 0x80); v >>>= 7; }
  out.push(v);
  return out;
};
const pbVarint = (field: number, value: number): number[] => [...varint(field << 3), ...varint(value)];
const pbBytes = (field: number, bytes: ArrayLike<number>): number[] => [...varint((field << 3) | 2), ...varint(bytes.length), ...Array.from(bytes)];

/** The fields of one protobuf message: varints as numbers, the rest as bytes. Repeated fields keep the last. */
export function pbFields(data: Uint8Array): Map<number, number | Uint8Array> {
  const out = new Map<number, number | Uint8Array>();
  let at = 0;
  const read = (): number => {
    let value = 0, shift = 0;
    for (;;) {
      if (at >= data.length || shift > 35) throw new RangeError("varint");
      const byte = data[at++];
      value += (byte & 0x7f) * 2 ** shift;
      if (byte < 0x80) return value;
      shift += 7;
    }
  };
  try {
    while (at < data.length) {
      const key = read();
      const field = Math.floor(key / 8), wire = key & 7;
      if (wire === 0) out.set(field, read());
      else if (wire === 2) { const length = read(); out.set(field, data.subarray(at, at + length)); at += length; }
      else if (wire === 5) { out.set(field, data.subarray(at, at + 4)); at += 4; }
      else if (wire === 1) { out.set(field, data.subarray(at, at + 8)); at += 8; }
      else break;
    }
  } catch { /* what was read so far */ }
  return out;
}

/** A stock protobuf message in `aa 21` frames: [aa][21][seq][len][total][index][sid][flag][chunk], the CRC after the last chunk. */
export function stockFrames(pb: ArrayLike<number>, sid: number, flag: number, seq: number, maxWrite = 240): Uint8Array[] {
  const chunk = Math.min(232, maxWrite - 8);
  const crc = crc16(pb);
  const payload = [...Array.from(pb), crc & 0xff, crc >> 8];
  const total = Math.max(1, Math.ceil(payload.length / chunk));
  const frames: Uint8Array[] = [];
  for (let i = 0; i < total; i++) {
    const part = payload.slice(i * chunk, (i + 1) * chunk);
    frames.push(Uint8Array.from([0xaa, 0x21, seq & 0xff, part.length, total, i + 1, sid, flag, ...part]));
  }
  return frames;
}

/**
 * One message of the private stream, as packets: a record
 * `[flags][size u16][crc u16][body]` — here uncompressed, which the firmware
 * accepts — cut into `aa 21` packets with sid 0xf0, each with its own CRC.
 * `stream` is the first packet's sequence number; the rest count on from it,
 * and the acknowledgement names it.
 */
export function privatePackets(message: Uint8Array, stream: number, mtu = 247, lenses = RECORD.BOTH): Uint8Array[] {
  if (message.length > 65535) throw new RangeError("Glyph CFW: a message of more than 64 KB");
  const crc = crc16(message);
  const record = new Uint8Array(message.length + 5);
  record.set([lenses | RECORD.RESET_CONTEXT, message.length & 0xff, message.length >> 8, crc & 0xff, crc >> 8]);
  record.set(message, 5);
  const capacity = Math.min(252, mtu - 14);
  const packets: Uint8Array[] = [];
  for (let offset = 0; offset < record.length; offset += capacity) {
    const count = Math.min(capacity, record.length - offset);
    const packet = new Uint8Array(count + 11);
    packet.set([0xaa, 0x21, (stream + packets.length) & 0xff, count + 3, 1, 1, SID.PRIVATE, 0]);
    packet[8] = lenses | (offset === 0 ? PACKET.RESET : 0) | (offset + count === record.length ? PACKET.END : 0);
    packet.set(record.subarray(offset, offset + count), 9);
    const check = crc16(packet, 8, 9 + count);
    packet[packet.length - 2] = check & 0xff;
    packet[packet.length - 1] = check >> 8;
    packets.push(packet);
  }
  return packets;
}

export interface PrivateAck {
  nack: boolean;
  stream: number;
  message: number;
  /** 1 the left lens, 2 the right. */
  lens: number;
  size: number;
  crc: number;
}

/** The acknowledgements in one notification from the private stream, or null if it is not one. */
export function parseAcks(packet: Uint8Array): PrivateAck[] | null {
  const n = packet.length;
  if (n < 19 || n > 40 || (n - 19) % 7 !== 0 || packet[0] !== 0xaa || packet[1] !== 0x12 || packet[3] !== n - 8 ||
      packet[4] !== 1 || packet[5] !== 1 || packet[6] !== SID.PRIVATE || packet[7] !== 0 ||
      (packet[8] !== 1 && packet[8] !== 3) || (packet[12] !== 1 && packet[12] !== 2) || (packet[8] === 3 && n !== 19) ||
      crc16(packet, 8, n - 2) !== (packet[n - 2] | (packet[n - 1] << 8))) return null;
  const u16 = (i: number): number => packet[i] | (packet[i + 1] << 8);
  const acks: PrivateAck[] = [{ nack: packet[8] === 3, stream: packet[9], message: u16(10), lens: packet[12], size: u16(13), crc: u16(15) }];
  for (let i = 1; i < 1 + (n - 19) / 7; i++) {
    const at = 17 + (i - 1) * 7;
    acks.push({ nack: false, stream: packet[at], message: u16(at + 1), lens: packet[12], size: u16(at + 3), crc: u16(at + 5) });
  }
  return acks;
}

/** A stock frame from the glasses. */
export interface StockFrame { sid: number; flag: number; pb: Uint8Array; }

/** Split one notification into the `aa 21`/`aa 12` frames it holds. */
export function stockFramesIn(value: Uint8Array): StockFrame[] {
  const out: StockFrame[] = [];
  let at = 0;
  while (at + 8 <= value.length && value[at] === 0xaa && (value[at + 1] === 0x21 || value[at + 1] === 0x12)) {
    const length = value[at + 3];
    const end = Math.min(value.length, at + 8 + length);
    out.push({ sid: value[at + 6], flag: value[at + 7], pb: value.subarray(at + 8, end) });
    at = end;
  }
  return out;
}

/** A gesture from an EvenHub event: what the dashboard page's text container reported. */
export type G2Gesture = "tap" | "double-tap" | "scroll-up" | "scroll-down";

/** Decode a touch from an EvenHub notification (sid 0xe0, field 13), if it is one. */
export function decodeGesture(frame: StockFrame): G2Gesture | null {
  if (frame.sid !== SID.EVENHUB) return null;
  const root = pbFields(frame.pb.length > 2 ? frame.pb.subarray(0, frame.pb.length - 2) : frame.pb);
  const device = root.get(13);
  if (!(device instanceof Uint8Array)) return null;
  const event = pbFields(device);
  let type: number | undefined;
  for (const [field, at] of [[1, 5], [2, 3], [3, 1]] as const) {
    const inner = event.get(field);
    if (inner instanceof Uint8Array) { const v = pbFields(inner).get(at); type = typeof v === "number" ? v : 0; break; }
  }
  return type === undefined ? null : ({ 0: "tap", 1: "scroll-up", 2: "scroll-down", 3: "double-tap" } as Record<number, G2Gesture>)[type] ?? null;
}

/** The custom firmware's revision (`Faceclaw/<n>`) in a settings reply, if it carries one. */
export function firmwareRevision(pb: Uint8Array): string | null {
  const root = pbFields(pb.length > 2 ? pb.subarray(0, pb.length - 2) : pb);
  const search = (fields: Map<number, number | Uint8Array>, depth: number): string | null => {
    const own = fields.get(REVISION_FIELD);
    if (own instanceof Uint8Array) {
      const text = new TextDecoder().decode(own);
      if (/^[A-Za-z]+\/\d+/.test(text)) return text;
    }
    if (depth > 2) return null;
    for (const value of fields.values()) {
      if (value instanceof Uint8Array && value.length > 2) {
        const found = search(pbFields(value), depth + 1);
        if (found) return found;
      }
    }
    return null;
  };
  return search(root, 0);
}

// ── messages the session sends ───────────────────────────────────────────────

export const G2_MESSAGES = {
  /** The per-arm security authentication (sid 0x80, flag 0). */
  auth: (magic: number): number[] => [...pbVarint(1, 4), ...pbVarint(2, magic), ...pbBytes(3, [...pbVarint(1, 1), ...pbVarint(2, 4)])],
  /** A settings read: the reply carries the firmware's versions, and a custom firmware's revision. */
  settings: (magic: number): number[] => [...pbVarint(1, 2), ...pbVarint(2, magic), ...pbBytes(4, pbVarint(1, 1))],
  /** The framebuffer lease, which the custom firmware wants on both arms while an app draws. */
  lease: (op: number): number[] => [...pbVarint(1, 1), ...pbVarint(2, 0), ...pbBytes(LEASE_FIELD, [70, 67, 1, op, 0, 0])],
  /** The EvenHub keep-alive. */
  heartbeat: (magic: number): number[] => [...pbVarint(1, 12), ...pbVarint(2, magic), ...pbBytes(14, pbVarint(1, 0))]
};

// ── the arms ─────────────────────────────────────────────────────────────────

/** One arm of the glasses: somewhere to write, and notifications back. */
export interface G2Arm {
  readonly side: "left" | "right";
  /** Largest write the link takes, in bytes, ATT header included. */
  readonly mtu: number;
  write(bytes: Uint8Array): Promise<void>;
  onNotify(listener: (value: Uint8Array) => void): void;
  close(): Promise<void>;
}

/* Web Bluetooth, typed as far as it is used. */
interface BtCharacteristic {
  writeValueWithoutResponse(value: BufferSource): Promise<void>;
  startNotifications(): Promise<unknown>;
  addEventListener(type: "characteristicvaluechanged", listener: (event: { target: { value: DataView } }) => void): void;
}
interface BtDevice {
  name?: string;
  gatt?: { connect(): Promise<{ getPrimaryService(uuid: string): Promise<{ getCharacteristic(uuid: string): Promise<BtCharacteristic> }>; disconnect?(): void }>; disconnect(): void };
}

/**
 * Both arms over Web Bluetooth. The browser asks the wearer to choose each
 * arm in turn — the left (`…_L_…`) and the right (`…_R_…`) — and must be
 * called from a click. Close the Even app's connection first.
 */
export async function webBluetoothArms(mtu = 247): Promise<{ left: G2Arm; right: G2Arm }> {
  const bluetooth = (navigator as unknown as { bluetooth?: { requestDevice(options: unknown): Promise<BtDevice> } }).bluetooth;
  if (!bluetooth) throw new Error("Glyph CFW: this browser has no Web Bluetooth. Use Chrome on Android or a computer, or Bluefy on iPhone.");
  const pick = async (side: "left" | "right"): Promise<G2Arm> => {
    const device = await bluetooth.requestDevice({ filters: [{ namePrefix: "Even G2" }], optionalServices: [G2_UUID.service] });
    const mark = side === "left" ? "_L_" : "_R_";
    if (device.name && !device.name.includes(mark)) throw new Error(`Glyph CFW: "${device.name}" is not the ${side} arm (its name has ${mark})`);
    const server = await device.gatt!.connect();
    const service = await server.getPrimaryService(G2_UUID.service);
    const write = await service.getCharacteristic(G2_UUID.write);
    const notify = await service.getCharacteristic(G2_UUID.notify);
    const listeners: Array<(value: Uint8Array) => void> = [];
    notify.addEventListener("characteristicvaluechanged", (event) => {
      const view = event.target.value;
      const value = new Uint8Array(view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength));
      for (const listener of listeners) listener(value);
    });
    await notify.startNotifications();
    return {
      side, mtu,
      write: (bytes) => write.writeValueWithoutResponse(Uint8Array.from(bytes)),
      onNotify: (listener) => { listeners.push(listener); },
      close: async () => { device.gatt?.disconnect(); }
    };
  };
  const left = await pick("left");
  const right = await pick("right");
  return { left, right };
}

// ── the session ──────────────────────────────────────────────────────────────

export interface G2LinkOptions {
  /** The revisions this code was written against; others are refused. Default: any `Faceclaw/<n>` with n ≥ 45. */
  accept?: (revision: string) => boolean;
  /** How long to wait for both lenses to acknowledge a message before sending it again. */
  ackTimeoutMs?: number;
  log?: (line: string) => void;
}

/**
 * A `CfwTransport` to real glasses: start it, give it to a `CfwSession`, and
 * every message the session builds goes to the glasses, one at a time, each
 * waiting until both lenses have applied it.
 */
export class G2CfwLink implements CfwTransport {
  private seq = 0x40;
  private magic = 100;
  private stream = 1;
  private queue: Promise<void> = Promise.resolve();
  private pendingAck: { stream: number; size: number; crc: number; lenses: number; done: () => void; refused: () => void } | null = null;
  private replies: Array<{ sid: number; magic: number; resolve: (pb: Uint8Array) => void }> = [];
  private timers: Array<ReturnType<typeof setInterval>> = [];
  private gestureListeners: Array<(gesture: G2Gesture) => void> = [];
  /** The custom firmware's revision, once `start()` has read it. */
  revision: string | null = null;

  constructor(private readonly arms: { left: G2Arm; right: G2Arm }, private readonly options: G2LinkOptions = {}) {
    for (const arm of [arms.left, arms.right]) arm.onNotify((value) => this.notified(arm, value));
  }

  private log(line: string): void { this.options.log?.(line); }

  /** Touches on the temples (or the ring), as the EvenHub page reports them. */
  onGesture(listener: (gesture: G2Gesture) => void): void { this.gestureListeners.push(listener); }

  private notified(arm: G2Arm, value: Uint8Array): void {
    if (value.length >= 7 && value[6] === SID.PRIVATE) {
      const acks = parseAcks(value);
      const pending = this.pendingAck;
      if (!acks || !pending || arm.side !== "left") return;
      for (const ack of acks) {
        if (ack.stream !== pending.stream || ack.message !== 0) continue;
        if (ack.nack) { pending.refused(); return; }
        if (ack.size === pending.size && ack.crc === pending.crc) pending.lenses |= ack.lens;
      }
      if (pending.lenses === RECORD.BOTH) pending.done();
      return;
    }
    for (const frame of stockFramesIn(value)) {
      const gesture = decodeGesture(frame);
      if (gesture) { for (const listener of this.gestureListeners) listener(gesture); continue; }
      const fields = pbFields(frame.pb.length > 2 ? frame.pb.subarray(0, frame.pb.length - 2) : frame.pb);
      const magic = fields.get(2);
      const waiting = this.replies.findIndex((r) => r.sid === frame.sid && r.magic === magic);
      if (waiting >= 0) this.replies.splice(waiting, 1)[0].resolve(frame.pb);
    }
  }

  private nextMagic(): number { this.magic = this.magic >= 255 ? 100 : this.magic + 1; return this.magic; }

  private async stock(arm: G2Arm, pb: number[], sid: number, flag: number, magic: number | null, timeoutMs = 2000): Promise<Uint8Array | null> {
    const reply = magic === null ? null : new Promise<Uint8Array | null>((resolve) => {
      const entry = { sid, magic, resolve };
      this.replies.push(entry);
      setTimeout(() => { const i = this.replies.indexOf(entry); if (i >= 0) { this.replies.splice(i, 1); resolve(null); } }, timeoutMs);
    });
    for (const frame of stockFrames(pb, sid, flag, this.seq++, arm.mtu - 3)) await arm.write(frame);
    return reply;
  }

  /**
   * Authenticate with both arms, check the firmware, start a session and take
   * the framebuffer lease. Throws if the glasses are not on a custom firmware
   * this code knows.
   */
  async start(): Promise<void> {
    const { left, right } = this.arms;
    await Promise.all([right, left].map((arm) => { const m = this.nextMagic(); return this.stock(arm, G2_MESSAGES.auth(m), SID.AUTH, 0, m, 4000); }));
    const magic = this.nextMagic();
    const settings = await this.stock(right, G2_MESSAGES.settings(magic), SID.SETTINGS, FLAG_REQUEST, magic, 3000);
    this.revision = settings ? firmwareRevision(settings) : null;
    const accept = this.options.accept ?? ((r: string) => /^Faceclaw\/(\d+)/.test(r) && Number(/\/(\d+)/.exec(r)![1]) >= 45);
    if (!this.revision || !accept(this.revision)) {
      throw new Error(`Glyph CFW: these glasses report ${this.revision ? `"${this.revision}"` : "no custom firmware"}; flash g2flash first (docs/CFW.md)`);
    }
    this.log(`custom firmware ${this.revision}`);
    await this.send(Uint8Array.of(CFW_MESSAGE.SESSION_START));
    await this.lease(LEASE.ACQUIRE);
    // The lease is renewed well inside the firmware's timeout, and the EvenHub page kept alive.
    this.timers.push(setInterval(() => { void this.lease(LEASE.ACQUIRE); }, 45000));
    this.timers.push(setInterval(() => { const m = this.nextMagic(); void this.stock(right, G2_MESSAGES.heartbeat(m), SID.EVENHUB, FLAG_REQUEST, m); }, 4000));
  }

  private async lease(op: number): Promise<void> {
    for (const arm of [this.arms.right, this.arms.left]) await this.stock(arm, G2_MESSAGES.lease(op), SID.SETTINGS, FLAG_REQUEST, null);
  }

  /** Send one draw-protocol message; resolves when both lenses have applied it. Messages go in order. */
  send(message: Uint8Array): Promise<void> {
    const run = this.queue.then(() => this.deliver(message));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async deliver(message: Uint8Array, attempt = 0): Promise<void> {
    const left = this.arms.left;
    const packets = privatePackets(message, this.stream, left.mtu);
    const stream = this.stream;
    this.stream = (this.stream + packets.length) & 0xff || 1;
    const acknowledged = new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), this.options.ackTimeoutMs ?? 1500);
      this.pendingAck = {
        stream, size: message.length, crc: crc16(message), lenses: 0,
        done: () => { clearTimeout(timer); resolve(true); },
        refused: () => { clearTimeout(timer); resolve(false); }
      };
    });
    for (const packet of packets) await left.write(packet);
    const ok = await acknowledged;
    this.pendingAck = null;
    if (ok) return;
    if (attempt >= 3) throw new Error(`Glyph CFW: message ${message[0]} was not acknowledged after ${attempt + 1} tries`);
    this.log(`message ${message[0]} not acknowledged; again`);
    return this.deliver(message, attempt + 1);
  }

  /** Give the display back: clean up the custom session and release the lease. */
  async stop(): Promise<void> {
    for (const timer of this.timers) clearInterval(timer);
    this.timers = [];
    try { await this.send(Uint8Array.of(CFW_MESSAGE.CLEANUP)); } catch { /* going anyway */ }
    await this.lease(LEASE.RELEASE);
    await Promise.all([this.arms.left.close(), this.arms.right.close()]);
  }
}
