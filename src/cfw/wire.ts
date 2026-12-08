// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Bytes for the draw protocol of the G2 custom firmware (g2flash,
 * https://github.com/jimrandomh/g2flash): little-endian fixed fields and the
 * "extended" variable-length integers its display lists use.
 *
 * Written from the firmware's own decoder (patches/draw_expression.c,
 * patches/display_list.c), which is GPL-3.0; so is this directory.
 */

/** A growing byte buffer. */
export class Bytes {
  private data = new Uint8Array(64);
  length = 0;

  private room(more: number): void {
    if (this.length + more <= this.data.length) return;
    const grown = new Uint8Array(Math.max(this.data.length * 2, this.length + more));
    grown.set(this.data.subarray(0, this.length));
    this.data = grown;
  }

  u8(value: number): this { this.room(1); this.data[this.length++] = value & 0xff; return this; }
  s8(value: number): this { return this.u8(value < 0 ? value + 256 : value); }
  u16(value: number): this { return this.u8(value).u8(value >>> 8); }
  s16(value: number): this { return this.u16(value < 0 ? value + 65536 : value); }
  u32(value: number): this { return this.u16(value & 0xffff).u16(value >>> 16); }
  f32(value: number): this {
    const view = new DataView(new ArrayBuffer(4));
    view.setFloat32(0, value, true);
    for (let i = 0; i < 4; i++) this.u8(view.getUint8(i));
    return this;
  }
  bytes(values: ArrayLike<number>): this {
    this.room(values.length);
    this.data.set(values, this.length);
    this.length += values.length;
    return this;
  }

  /** An extended integer: 1 to 5 bytes, the first byte's leading ones saying how many follow. */
  extended(value: number, signed = true): this {
    const v = value | 0;
    const fits = (bits: number): boolean => signed
      ? v >= -(2 ** (bits - 1)) && v < 2 ** (bits - 1)
      : v >= 0 && v < 2 ** bits;
    const raw = (bits: number): number => (signed && v < 0 ? v + 2 ** bits : v);
    if (fits(7)) return this.u8(raw(7));
    if (fits(14)) { const r = raw(14); return this.u8(0x80 | (r >>> 8)).u8(r); }
    if (fits(21)) { const r = raw(21); return this.u8(0xc0 | (r >>> 16)).u8(r >>> 8).u8(r); }
    if (fits(28)) { const r = raw(28); return this.u8(0xe0 | (r >>> 24)).u8(r >>> 16).u8(r >>> 8).u8(r); }
    const r = v >>> 0;
    return this.u8(0xf0).u8(r >>> 24).u8(r >>> 16).u8(r >>> 8).u8(r);
  }

  done(): Uint8Array { return this.data.slice(0, this.length); }
}

/** Reads what `Bytes` writes. Any read past the end throws. */
export class Reader {
  constructor(readonly data: Uint8Array, public at = 0, readonly end = data.length) {}

  get remaining(): number { return this.end - this.at; }

  u8(): number {
    if (this.at >= this.end) throw new RangeError("Glyph CFW: truncated draw data");
    return this.data[this.at++];
  }
  s8(): number { return (this.u8() << 24) >> 24; }
  u16(): number { const low = this.u8(); return low | (this.u8() << 8); }
  s16(): number { return (this.u16() << 16) >> 16; }
  f32(): number {
    const view = new DataView(new ArrayBuffer(4));
    for (let i = 0; i < 4; i++) view.setUint8(i, this.u8());
    return view.getFloat32(0, true);
  }
  take(count: number): Uint8Array {
    if (count < 0 || count > this.remaining) throw new RangeError("Glyph CFW: truncated draw data");
    const out = this.data.subarray(this.at, this.at + count);
    this.at += count;
    return out;
  }

  /** An extended integer, as the firmware reads it. A first byte of 0xf1 to 0xff is not one. */
  extended(signed = true, first = this.u8()): number {
    const size = first < 0x80 ? 1 : first < 0xc0 ? 2 : first < 0xe0 ? 3 : first < 0xf0 ? 4 : first === 0xf0 ? 5 : 0;
    if (size === 0) throw new RangeError("Glyph CFW: reserved extended-integer prefix");
    let value = size === 5 ? 0 : first & ((1 << (8 - size)) - 1);
    for (let i = 1; i < size; i++) value = ((value << 8) | this.u8()) >>> 0;
    const bits = [7, 14, 21, 28, 32][size - 1];
    if (signed && bits < 32 && value & (1 << (bits - 1))) value -= 2 ** bits;
    return signed ? value | 0 : value >>> 0;
  }
}
