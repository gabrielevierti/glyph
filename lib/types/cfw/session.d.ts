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
import { DisplayList } from "./list.js";
export declare const MESSAGE: {
    readonly UPLOAD: 21;
    readonly EVICT: 22;
    readonly DRAW: 26;
    readonly ROOT: 27;
    readonly PRESENT: 28;
};
/** Upload chunks are kept to this many bytes of payload, so one message stays a few BLE packets. */
export declare const UPLOAD_CHUNK = 3000;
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
export declare class SessionList extends DisplayList {
    constructor();
}
export declare class CfwSession {
    private readonly transport;
    private readonly clock;
    /** What the glasses would show: every message is applied here as it is sent. */
    readonly glasses: CfwGlasses;
    readonly sent: SentMessage[];
    private readonly held;
    private nextId;
    private flip;
    /** The moment of the last present, on the session's clock. */
    presentedAt: number;
    constructor(transport?: CfwTransport | null, clock?: () => number);
    private post;
    /** The id of a resource kept under `key`, uploading it first if the glasses do not hold these bytes. */
    resource(key: string, bytes: Uint8Array): number;
    /** An image of gray levels, kept as a resource. */
    image(key: string, levels: ArrayLike<number>, width: number, height: number): number;
    /** A list, kept as a resource. */
    list(key: string, list: DisplayList): number;
    /** Forget a resource, on the glasses too. */
    evict(key: string): void;
    /**
     * Put pixels in the screen buffer: the picture a root list draws over. They
     * go as images of at most 64 KB — bands of the picture — each laid into the
     * buffer by a draw message and then forgotten, so they take no room in the
     * glasses' cache. Only the rows that changed since the last call are sent.
     */
    screen(levels: ArrayLike<number>, width?: 640, height?: 480, x?: number, y?: number): void;
    private rowSame;
    /**
     * Make `list` the root and present it: from this moment the glasses draw it,
     * and every `time()` in it counts from here.
     */
    present(list: DisplayList): void;
    /** What the glasses show now, by the session's clock. */
    frame(): ReturnType<CfwGlasses["frame"]>;
    /** Bytes sent since `since`, on the session's clock. */
    bytesSince(since: number): number;
}
