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
/** Resource ids the firmware gives a meaning: the screen buffer, and the list's own target. */
export declare const SCREEN = 65535;
export declare const CURRENT = 65534;
export declare const DRAW: {
    readonly BOUNDING_BOX: 1;
    readonly RECT_COPY: 2;
    readonly STOCK_FONT_STRING: 3;
    readonly IMAGE: 4;
    readonly TEXT: 5;
    readonly REMAP_COLORS: 6;
    readonly DISPLAY_LIST: 7;
    readonly ROUNDED_RECT: 8;
    readonly CLEAR: 9;
    readonly LINE: 10;
};
export declare const FLAG: {
    readonly RESOURCE_TARGET: 1;
    readonly DEPTH: 2;
    readonly CLIP: 4;
    readonly CLIP_ANIMATED: 8;
};
export declare const RESOURCE: {
    readonly IMAGE: 0;
    readonly FONT: 1;
    readonly DISPLAY_LIST: 2;
    readonly LARGE: 4;
    readonly RLE: 8;
};
/** What the firmware will take. */
export declare const LIMITS: {
    /** Draw calls walked for one frame, nested lists included. */
    readonly calls: 4096;
    /** Lists inside lists. */
    readonly depth: 8;
    /** One resource. */
    readonly resourceBytes: 65536;
    /** Every resource at once, headers included. */
    readonly cacheBytes: number;
    readonly resources: 512;
    /** The panel the firmware draws on. */
    readonly width: 640;
    readonly height: 480;
};
/** A coordinate: a number, or worked out on the glasses as they draw. */
export type Coord = number | Expr;
export interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}
export interface MovingBox {
    x: Coord;
    y: Coord;
    width: Coord;
    height: Coord;
}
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
/**
 * A list of draw calls. Build it, then send it as a resource
 * (`toResource()`), or look at it on `CfwGlasses` first.
 */
export declare class DisplayList {
    private readonly calls;
    /** Whether any call has a coordinate that moves. */
    moving: boolean;
    get length(): number;
    private call;
    /** Fill the target — or, with a clip, just the clipped rectangle — with one level. */
    clear(color: number, options?: CallOptions): this;
    /** A rectangle filled with a level: a clear, clipped to it. Its position may move. */
    fill(box: MovingBox, color: number, options?: CallOptions): this;
    /** A rectangle with rounded corners, an outline and a fill. Its x and y may move. */
    roundRect(x: Coord, y: Coord, width: number, height: number, style: RoundRectStyle, options?: CallOptions): this;
    /** A one-pixel line, both ends included. The ends may move. */
    line(x0: Coord, y0: Coord, x1: Coord, y1: Coord, color: number, options?: CallOptions): this;
    /** An image resource, with its top-left corner at x, y. Its position may move. */
    image(id: number, x: Coord, y: Coord, style?: ImageOptions, options?: CallOptions): this;
    /**
     * Copy a `width`×`height` region of an image resource — or of the screen as
     * it was sent (`SCREEN`), or of what this list has drawn (`CURRENT`) — from
     * `sx`, `sy` to `dx`, `dy`. All four may move: a window sliding over a tall
     * image is a list that scrolls. The source rectangle must stay inside the
     * source at every moment, or the glasses refuse the list.
     */
    copy(source: number, sx: Coord, sy: Coord, width: number, height: number, dx: Coord, dy: Coord, options?: CallOptions): this;
    /** Draw another list, uploaded as resource `id`, here. */
    list(id: number, options?: CallOptions): this;
    /** The calls, as the firmware walks them: `[count16]` then `[length16][call]` each. */
    encode(): Uint8Array;
    /** The list as a resource to upload: a type byte, then the calls. */
    toResource(): Uint8Array;
}
/**
 * An image as a resource: gray levels 0 to 15, `width` × `height`, packed two
 * to a byte, high nibble first, each row starting on a byte.
 */
export declare function imageResource(levels: ArrayLike<number>, width: number, height: number): Uint8Array;
