/** How often the firmware redraws a list that is still moving: once per scan of its 90 Hz panel. */
export declare const FRAME_MS = 11;
export interface CfwFrame {
    /** The left lens: one gray level, 0 to 15, per pixel, `width` × `height`. */
    levels: Uint8Array;
    /** True if something in it is still moving, so the glasses will draw another frame 11 ms on. */
    moving: boolean;
    /** Why the glasses refused the root list, if they did; they then show the screen buffer. */
    refused?: string;
}
/**
 * Glasses running the custom firmware, as far as drawing goes. Give it what
 * the phone would send — resources, the screen's pixels, a root list — and ask
 * for the frame at any moment.
 */
export declare class CfwGlasses {
    readonly width: 640;
    readonly height: 480;
    /** The screen buffer: what was sent as pixels, before any list is drawn over it. */
    readonly screen: Uint8Array<ArrayBuffer>;
    private readonly resources;
    private readonly images;
    private root;
    private calls;
    private pending;
    /** Keep a resource, as an upload does. Replaces one with the same id. */
    upload(id: number, data: Uint8Array): void;
    evict(id: number): void;
    /** What the resources take, with the firmware's 16-byte header for each. */
    get cacheBytes(): number;
    private partial;
    /** When the last present arrived, on whatever clock the caller keeps; see `apply`. */
    presentedAt: number;
    /**
     * Apply one message of the draw protocol, as the firmware does: 21 upload,
     * 22 evict, 26 draw into the screen buffer, 27 set the root, 28 present.
     * Returns false for one the firmware would refuse (it then changes nothing).
     */
    apply(message: Uint8Array, now?: number): boolean;
    /** The list drawn over the screen buffer: a resource id, or `SCREEN` for none. */
    setRoot(id: number): void;
    /**
     * Draw the frame `elapsed` milliseconds after the root list was presented.
     *
     * With no root list the screen buffer is shown as it is. With one, the list
     * composes the whole frame, over what the panel showed before — so a root
     * list starts by copying the screen buffer, or clearing (`SessionList`
     * does it for you). Here, as in Faceclaw's reference emulator, it starts
     * from black, which makes a list that forgets to do so plain to see.
     */
    frame(elapsed: number): CfwFrame;
    /**
     * The moments the glasses would draw, from presenting until nothing moves
     * (or `limit` ms): 0, 11, 22, … — the frames a film of the lens would hold.
     */
    frameTimes(limit?: number): number[];
    private drawList;
    private value;
    private drawCall;
    private bounds;
    /** A run of one level along a row; `blend` keeps whichever of the two is brighter. */
    private span;
    private clear;
    private roundRect;
    private line;
    /** An image resource, unpacked once; drawing into it changes it, as on the glasses. */
    private image;
    private drawImage;
    private copy;
}
