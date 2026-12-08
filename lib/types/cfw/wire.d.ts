/**
 * Bytes for the draw protocol of the G2 custom firmware (g2flash,
 * https://github.com/jimrandomh/g2flash): little-endian fixed fields and the
 * "extended" variable-length integers its display lists use.
 *
 * Written from the firmware's own decoder (patches/draw_expression.c,
 * patches/display_list.c), which is GPL-3.0; so is this directory.
 */
/** A growing byte buffer. */
export declare class Bytes {
    private data;
    length: number;
    private room;
    u8(value: number): this;
    s8(value: number): this;
    u16(value: number): this;
    s16(value: number): this;
    u32(value: number): this;
    f32(value: number): this;
    bytes(values: ArrayLike<number>): this;
    /** An extended integer: 1 to 5 bytes, the first byte's leading ones saying how many follow. */
    extended(value: number, signed?: boolean): this;
    done(): Uint8Array;
}
/** Reads what `Bytes` writes. Any read past the end throws. */
export declare class Reader {
    readonly data: Uint8Array;
    at: number;
    readonly end: number;
    constructor(data: Uint8Array, at?: number, end?: number);
    get remaining(): number;
    u8(): number;
    s8(): number;
    u16(): number;
    s16(): number;
    f32(): number;
    take(count: number): Uint8Array;
    /** An extended integer, as the firmware reads it. A first byte of 0xf1 to 0xff is not one. */
    extended(signed?: boolean, first?: number): number;
}
