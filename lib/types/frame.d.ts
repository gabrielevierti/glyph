import { GlyphRaster } from "./raster.js";
import type { Frame, ListSlot, RasterOptions, Rect, SurfaceStyle, TextSlot, Tile, TileLayout } from "./types.js";
/**
 * What the glasses will take, per page. These are the platform's rules, not
 * Glyph's: four image containers, none larger than a quarter of the display.
 * The Even Hub simulator enforces the size; the count it lets through, which
 * is a trap worth knowing about.
 */
export declare const MAX_IMAGE_CONTAINERS = 4;
export declare const MAX_TILE_WIDTH = 288;
export declare const MAX_TILE_HEIGHT = 144;
export declare const MIN_TILE_SIZE = 20;
/** A page takes eight containers that are not images; one is the input layer. */
export declare const MAX_TEXT_SLOTS = 7;
/** A list the glasses draw: how many rows it may have, how long each may be, and how far apart they are set. */
export declare const MAX_LIST_ITEMS = 20;
export declare const MAX_LIST_ITEM_LENGTH = 64;
export declare const LIST_ROW = 40;
/** A region of the screen that will be one image container. */
export interface Region extends Rect {
    /** Container name, sixteen characters at most. Defaults to `t0`, `t1`, … */
    name?: string;
    /**
     * This region holds what moves. Live regions are sent first, so a touch is
     * answered where the eye is, and the rest of the screen catches up after.
     */
    live?: boolean;
}
/** One region. `region(144, 72, 288, 144, { live: true })`. */
export declare function region(x: number, y: number, width: number, height: number, options?: Omit<Region, keyof Rect>): Region;
/**
 * A layout from its regions, listed back to front.
 *
 * A layout says which parts of the 576×288 surface exist on the glasses at
 * all. Each region becomes one image container; anything drawn outside every
 * region is simply not sent. Regions may overlap — a later one sits in front,
 * and the part of an earlier one that it hides is not transmitted — which is
 * how a small, busy area is kept from dragging a large, quiet one along with
 * it every time it changes.
 *
 * Throws if the glasses would refuse it. See `validateLayout`.
 */
export declare function regions(name: string, list: readonly Region[], note?: string): TileLayout;
/**
 * The same layout with these text slots — and this list, if there is one.
 * Throws if the glasses would refuse it.
 */
export declare function withText(layout: TileLayout, texts: readonly TextSlot[] | undefined, list?: ListSlot): TileLayout;
/**
 * The whole screen. Four containers is the most a page may have and 288×144 is
 * the largest each may be, so this is the only way to cover all of it — and
 * the dearest: a change that crosses the centre lines is two updates or four.
 * It is the default because it shows anything; a screen that knows where its
 * content is does better with one of the others, or with its own.
 */
export declare const TILE_QUADRANTS: TileLayout;
/**
 * A strip across the middle, the full width of the display. Two updates
 * repaint all of it, and the wearer's view above and below is left clear.
 */
export declare const TILE_BAND: TileLayout;
/** One container in the centre. Everything on the screen is a single update. */
export declare const TILE_CARD: TileLayout;
/**
 * No image containers at all: a page of text the glasses draw, and nothing
 * else. The fastest page there is — it arrives whole in one call, and every
 * change after that is a 60 ms text update. Anything drawn on it is not sent.
 */
export declare const TILE_NONE: TileLayout;
export declare const TILE_LAYOUTS: {
    readonly quadrants: TileLayout;
    readonly band: TileLayout;
    readonly card: TileLayout;
    readonly none: TileLayout;
};
export type TileLayoutName = keyof typeof TILE_LAYOUTS;
/**
 * Would the glasses accept this layout? Returns the problems rather than
 * throwing, so tools can report them all.
 *
 * The rules: at most four tiles (none is allowed); each between 20×20 and 288×144, inside the
 * surface, on whole pixels, with an even width (Gray4 packs two pixels to a
 * byte); ids, names and stacking order unique. Tiles do not have to cover the
 * surface and are allowed to overlap.
 */
export declare function validateLayout(layout: TileLayout, width?: number, height?: number): string[];
/** Do two layouts put the same containers in the same places? */
export declare function sameLayout(a: TileLayout, b: TileLayout): boolean;
/**
 * The hash of a tile with nothing in it. A container is empty when its page is
 * created, so a tile that hashes to this needs no update to be correct — which
 * on a sparse screen saves a whole 150 ms round trip per empty region.
 */
export declare function blankTileHash(byteLength: number): number;
/**
 * Which tiles changed since the last frame.
 *
 * Both the app shell and the transport need this answer, and for a while they
 * each kept their own copy of the bookkeeping — two places to get subtly out of
 * step. One object, two instances of it.
 */
export declare class TileDiff {
    private hashes;
    /** Tiles whose contents differ from the last call. Records them as seen. */
    changed<T extends Pick<Tile, "id" | "hash">>(tiles: T[]): T[];
    /** Peek without recording — for a transport that may fail to deliver. */
    peek<T extends Pick<Tile, "id" | "hash">>(tiles: T[]): T[];
    /** Does this one tile differ from what was last accepted? Records nothing. */
    differs(tile: Pick<Tile, "id" | "hash">): boolean;
    accept(tile: Pick<Tile, "id" | "hash">): void;
    reject(tile: Pick<Tile, "id">): void;
    /** Forget everything, so the next comparison reports a full repaint. */
    reset(): void;
}
/**
 * A framebuffer plus its tiling.
 *
 * `toLevels()` and `toFrame()` write into buffers owned by the frame, so a
 * steady-state app allocates no pixel storage per paint. The flip side: the
 * `pixels` of a returned `Frame` and of its tiles are only valid until the next
 * call. Copy them (`Uint8Array.from`) if you need to keep a frame — the runtime
 * does exactly that for tiles it queues.
 *
 * Tile hashes are kept so the runtime can skip tiles that did not change —
 * which on a typical screen is most of them.
 */
export declare class GlyphFrame {
    readonly raster: GlyphRaster;
    private layout;
    private levels;
    /** One packed Gray4 buffer per tile, reused between frames. */
    private packed;
    /** Per tile: 1 where the pixel is visible, or null if nothing is in front of it. */
    private masks;
    /** 1 where some tile covers the pixel. Built on first use. */
    private covered;
    /**
     * Whether tiles are marked for the compressor as they are cut (`hintGray4`).
     * On by default. It changes a pixel here and there by one level, in the
     * tiles only: `Frame.pixels` is the picture as it was drawn.
     */
    hints: boolean;
    constructor(options?: RasterOptions & {
        tileLayout?: TileLayout;
        hints?: boolean;
    });
    get width(): number;
    get height(): number;
    /** The tiling in use. Change it with `setLayout`. */
    get tileLayout(): TileLayout;
    /**
     * Tile the surface differently from here on. The glasses have to be told as
     * well — the runtime rebuilds its page when it is handed a frame whose
     * layout is not the one it has.
     */
    setLayout(layout: TileLayout): void;
    /** How panels and tracks draw themselves on this frame's surface. */
    get surface(): SurfaceStyle;
    set surface(style: SurfaceStyle);
    /** Release the underlying canvases. */
    dispose(): void;
    /** Paint into the framebuffer. */
    draw(fn: (g: GlyphRaster) => void): this;
    /** Resolve to levels only — for the browser preview, which needs no tiling. */
    toLevels(): Uint8Array;
    /**
     * Resolve, slice and pack. Pass levels from `toLevels()` to avoid resolving
     * twice. Tiles are packed straight out of the level buffer into reused
     * storage — see the note on buffer lifetime above.
     */
    toFrame(levels?: Uint8Array): Frame;
    /**
     * How many lit pixels fall outside every tile — drawn, but never sent. Zero
     * for a layout that covers the surface. Anything else is content the wearer
     * will not see, which is worth a test.
     */
    strayInk(levels?: Uint8Array): number;
    /** One byte per pixel: 1 where a tile covers it. */
    coverage(): Uint8Array;
}
