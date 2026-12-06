/**
 * Shapes in motion: measuring a path, drawing part of one, and turning one
 * into another.
 *
 * A `GlyphPath` is a list of drawing commands, which is the right thing to
 * replay into a canvas and the wrong thing to do arithmetic on — there is no
 * sensible halfway point between a curve command and a line command. So all of
 * this works on *contours*: each unbroken run of a path, reduced to a chain of
 * short straight segments. Chains can be measured, cut and blended point by
 * point, and at the sizes this display draws them nobody can tell.
 *
 * Nothing here draws. Hand what comes back to `raster.path()`.
 */
import { GlyphPath } from "./path.js";
import type { Point } from "./types.js";
/** One unbroken run of a path, as straight segments. */
export interface Contour {
    points: Point[];
    /** The last point joins back to the first. */
    closed: boolean;
    /** Total length in path units, the closing segment included. */
    length: number;
}
/**
 * Break a path into contours. `step` is the longest segment a curve is cut
 * into, in path units: the default suits icons on their 24-unit grid, and a
 * path drawn in screen pixels is smooth at 2 or 3.
 *
 * The result is cached on the path, so asking again each frame is free.
 */
export declare function contours(path: GlyphPath, step?: number): Contour[];
/** Length of a path, in its own units: every contour, end to end. */
export declare function pathLength(path: GlyphPath, step?: number): number;
export interface TrimOptions {
    /**
     * `sequence` treats the whole path as one line, so its contours appear one
     * after another, like handwriting. `together` trims every contour by the
     * same fraction, so they all grow at once. Default `sequence`.
     */
    mode?: "sequence" | "together";
    step?: number;
}
/**
 * The part of a path between two fractions of its length, 0..1. Animate `end`
 * from 0 to 1 and a line draws itself; animate both and a dash travels along
 * it. The whole path (0 to 1) comes back untouched.
 */
export declare function trimPath(path: GlyphPath, start: number, end: number, options?: TrimOptions): GlyphPath;
/**
 * Where a path is at a fraction of its length, and which way it is heading
 * there (radians, 0 = east). For running a marker along a route.
 */
export declare function pointAt(path: GlyphPath, t: number, step?: number): {
    x: number;
    y: number;
    angle: number;
};
export interface PathMorphOptions {
    /** Longest segment a curve is cut into, in path units. Default 0.75. */
    step?: number;
}
/**
 * One shape turning into another.
 *
 * Both paths are cut into contours and every contour is matched with the
 * nearest one in the other shape. Where the counts differ, the ones left over
 * do not simply appear or vanish. A sizeable one splits off from its nearest
 * neighbour, or merges into it: a play triangle becomes *both* bars of a pause
 * sign. A small one grows out of the nearest point on that neighbour's
 * outline, or retracts into it: a sun's rays draw back into the moon. Matched
 * contours are then sampled at the same number of points, lined up so nothing
 * has to cross itself, and blended point by point.
 *
 * The matching is done once, here; `at()` is a handful of multiplications, so
 * build one of these and keep it. The two ends come back as the original
 * paths, so a morph at rest is pixel-for-pixel the shape it started as.
 */
export declare class PathMorph {
    readonly from: GlyphPath;
    readonly to: GlyphPath;
    private pairs;
    constructor(from: GlyphPath, to: GlyphPath, options?: PathMorphOptions);
    private pair;
    /** The shape at `t`: 0 is `from`, 1 is `to`. */
    at(t: number): GlyphPath;
}
/**
 * The shape part-way between two paths. Convenience over `PathMorph`: the
 * matching is cached for the pair, so calling this every frame costs the same
 * as keeping the object yourself.
 */
export declare function morphPath(from: GlyphPath, to: GlyphPath, t: number): GlyphPath;
