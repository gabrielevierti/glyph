import type { Rect, TileLayout } from "./types.js";
/**
 * Where ink has been, on a coarse grid.
 *
 * The grid is 8 px, which is finer than any decision made from it and coarse
 * enough that adding a frame costs nothing worth measuring. Marks are only
 * ever added: a layout made from this covers everything the screen has drawn
 * so far, not only what it is drawing now, so something that comes and goes
 * does not cause the page to be rebuilt every time it comes.
 */
export declare class InkMap {
    readonly width: number;
    readonly height: number;
    readonly cols: number;
    readonly rows: number;
    private cells;
    private marked;
    constructor(width?: number, height?: number);
    /** Has nothing been drawn yet? */
    get empty(): boolean;
    /** Note every lit pixel of a resolved frame. Returns true if that marked anywhere new. */
    add(levels: Uint8Array): boolean;
    /** Mark a rectangle as somewhere ink will be — room kept for something that has not appeared yet. */
    reserve(r: Rect): void;
    clear(): void;
    /** The smallest rectangle holding all the ink inside `within`, in pixels, or null if there is none. */
    bounds(within?: Rect): Rect | null;
}
export interface FitOptions {
    /** Name for the layout. */
    name?: string;
    /**
     * Pixels of room kept around the ink, so that something which wobbles a
     * little does not leave its container. Default 8.
     */
    margin?: number;
}
/**
 * A layout wrapped around the ink.
 *
 * Each quarter of the surface gets a container the size of the ink inside it —
 * by construction no larger than the largest the glasses allow — and a quarter
 * with no ink gets none. Then containers are joined wherever two of them fit
 * in one, smallest result first: something in the middle of the screen, which
 * four fixed quadrants would cut into four, comes out as a single container.
 *
 * The result always covers every marked cell. With no ink at all it is one
 * small container in the centre, because a page has to have something.
 */
export declare function fitLayout(ink: InkMap, options?: FitOptions): TileLayout;
export interface ChangeRecorderOptions {
    width?: number;
    height?: number;
    /** Resolution of the change map, in logical pixels. Must divide the surface. */
    cell?: number;
}
/** What a layout would have cost over the frames a recorder saw. */
export interface LayoutCost {
    layout: TileLayout;
    /** Container updates across every recorded change. On a G2 each is about 150 ms before its bytes. */
    updates: number;
    /** Packed Gray4 bytes those updates carry, before compression. */
    bytes: number;
    /** Mean container updates per changed frame. One is the goal. */
    tilesPerFrame: number;
}
/**
 * Accumulates which parts of the surface actually change between frames, so
 * that layouts can be compared on evidence: feed it the frames of a screen in
 * use, then ask what a given layout would have cost.
 *
 *   const recorder = new ChangeRecorder();
 *   for (const t of timestamps) recorder.observe(renderAt(t));
 *   recorder.cost(TILE_QUADRANTS).tilesPerFrame;   // 2.3
 *   recorder.cost(mine).tilesPerFrame;             // 1.0
 *
 * Storage is one integral image of changed cells per change, so asking "did
 * anything inside this rectangle change on frame 7" is four array reads rather
 * than a scan.
 */
export declare class ChangeRecorder {
    readonly width: number;
    readonly height: number;
    readonly cell: number;
    readonly cols: number;
    readonly rows: number;
    private previous;
    /** One (cols+1)x(rows+1) integral image per observed change. */
    private integrals;
    /** Everywhere ink has been, for `fit()`. */
    readonly ink: InkMap;
    constructor(options?: ChangeRecorderOptions);
    /** How many frames differed from the one before. */
    get transitions(): number;
    /** Feed one resolved frame. The first call only establishes a baseline. */
    observe(levels: Uint8Array): void;
    reset(): void;
    /** How many recorded changes touched this rectangle. */
    dirtyCount(r: Rect): number;
    /**
     * What this layout would have cost over the recorded changes. A change under
     * a tile that sits in front counts against the front tile only; the part of
     * a tile hidden behind another is never sent.
     */
    cost(layout: TileLayout): LayoutCost;
    /** The layout wrapped around everything these frames drew. */
    fit(options?: FitOptions): LayoutCost;
}
/** Emit a layout as TypeScript, ready to paste into a project. */
export declare function layoutToSource(layout: TileLayout, constName?: string): string;
