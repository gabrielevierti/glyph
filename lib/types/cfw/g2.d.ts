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
export declare const G2_UUID: {
    readonly service: "00002760-08c2-11e1-9073-0e8ac72e5450";
    readonly write: "00002760-08c2-11e1-9073-0e8ac72e5401";
    readonly notify: "00002760-08c2-11e1-9073-0e8ac72e5402";
};
export declare const SID: {
    readonly DASHBOARD: 1;
    readonly SETTINGS: 9;
    readonly EVENHUB: 224;
    readonly AUTH: 128;
    readonly PRIVATE: 240;
};
/** CRC-16/CCITT-FALSE, as both ends compute it. */
export declare function crc16(data: ArrayLike<number>, from?: number, to?: number): number;
/** The fields of one protobuf message: varints as numbers, the rest as bytes. Repeated fields keep the last. */
export declare function pbFields(data: Uint8Array): Map<number, number | Uint8Array>;
/** A stock protobuf message in `aa 21` frames: [aa][21][seq][len][total][index][sid][flag][chunk], the CRC after the last chunk. */
export declare function stockFrames(pb: ArrayLike<number>, sid: number, flag: number, seq: number, maxWrite?: number): Uint8Array[];
/**
 * One message of the private stream, as packets: a record
 * `[flags][size u16][crc u16][body]` — here uncompressed, which the firmware
 * accepts — cut into `aa 21` packets with sid 0xf0, each with its own CRC.
 * `stream` is the first packet's sequence number; the rest count on from it,
 * and the acknowledgement names it.
 */
export declare function privatePackets(message: Uint8Array, stream: number, mtu?: number, lenses?: 3): Uint8Array[];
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
export declare function parseAcks(packet: Uint8Array): PrivateAck[] | null;
/** A stock frame from the glasses. */
export interface StockFrame {
    sid: number;
    flag: number;
    pb: Uint8Array;
}
/** Split one notification into the `aa 21`/`aa 12` frames it holds. */
export declare function stockFramesIn(value: Uint8Array): StockFrame[];
/** A gesture from an EvenHub event: what the dashboard page's text container reported. */
export type G2Gesture = "tap" | "double-tap" | "scroll-up" | "scroll-down";
/** Decode a touch from an EvenHub notification (sid 0xe0, field 13), if it is one. */
export declare function decodeGesture(frame: StockFrame): G2Gesture | null;
/** The custom firmware's revision (`Faceclaw/<n>`) in a settings reply, if it carries one. */
export declare function firmwareRevision(pb: Uint8Array): string | null;
export declare const G2_MESSAGES: {
    /** The per-arm security authentication (sid 0x80, flag 0). */
    auth: (magic: number) => number[];
    /** A settings read: the reply carries the firmware's versions, and a custom firmware's revision. */
    settings: (magic: number) => number[];
    /** The framebuffer lease, which the custom firmware wants on both arms while an app draws. */
    lease: (op: number) => number[];
    /** The EvenHub keep-alive. */
    heartbeat: (magic: number) => number[];
};
/** One arm of the glasses: somewhere to write, and notifications back. */
export interface G2Arm {
    readonly side: "left" | "right";
    /** Largest write the link takes, in bytes, ATT header included. */
    readonly mtu: number;
    write(bytes: Uint8Array): Promise<void>;
    onNotify(listener: (value: Uint8Array) => void): void;
    close(): Promise<void>;
}
/**
 * Both arms over Web Bluetooth. The browser asks the wearer to choose each
 * arm in turn — the left (`…_L_…`) and the right (`…_R_…`) — and must be
 * called from a click. Close the Even app's connection first.
 */
export declare function webBluetoothArms(mtu?: number): Promise<{
    left: G2Arm;
    right: G2Arm;
}>;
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
export declare class G2CfwLink implements CfwTransport {
    private readonly arms;
    private readonly options;
    private seq;
    private magic;
    private stream;
    private queue;
    private pendingAck;
    private replies;
    private timers;
    private gestureListeners;
    /** The custom firmware's revision, once `start()` has read it. */
    revision: string | null;
    constructor(arms: {
        left: G2Arm;
        right: G2Arm;
    }, options?: G2LinkOptions);
    private log;
    /** Touches on the temples (or the ring), as the EvenHub page reports them. */
    onGesture(listener: (gesture: G2Gesture) => void): void;
    private notified;
    private nextMagic;
    private stock;
    /**
     * Authenticate with both arms, check the firmware, start a session and take
     * the framebuffer lease. Throws if the glasses are not on a custom firmware
     * this code knows.
     */
    start(): Promise<void>;
    private lease;
    /** Send one draw-protocol message; resolves when both lenses have applied it. Messages go in order. */
    send(message: Uint8Array): Promise<void>;
    private deliver;
    /** Give the display back: clean up the custom session and release the lease. */
    stop(): Promise<void>;
}
