/**
 * Core value types for Glyph.
 *
 * Everything in Glyph is expressed in *logical* pixels on a 576x288 surface
 * with 16 levels of gray (0 = off, 15 = full). Nothing here knows about the
 * Even SDK, canvases, or transport.
 */
/** A display level, 0..15. */
export type Gray = number;
export interface Point {
    x: number;
    y: number;
}
export interface Size {
    width: number;
    height: number;
}
export interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}
/** Per-side insets, in logical pixels. */
export interface Insets {
    top: number;
    right: number;
    bottom: number;
    left: number;
}
/** Per-corner radii, clockwise from top-left. */
export type Corners = number | [number, number, number, number];
export type LineCap = "butt" | "round" | "square";
export type LineJoin = "miter" | "round" | "bevel";
/**
 * How a shape is painted. Every drawing call takes one of these.
 * `fill` and `stroke` are gray levels; omit one to skip that pass.
 */
export interface Paint {
    fill?: Gray;
    stroke?: Gray;
    /** Stroke width in logical pixels. Fractional widths are fine — we supersample. */
    width?: number;
    /** Dash pattern in logical pixels, e.g. [4, 3]. */
    dash?: number[];
    dashOffset?: number;
    cap?: LineCap;
    join?: LineJoin;
    /** 0..1. Composited against what is already on the surface. */
    alpha?: number;
}
export type HAlign = "left" | "center" | "right";
export type VAlign = "top" | "middle" | "bottom";
export interface TextStyle {
    font?: string;
    size?: number;
    weight?: string | number;
    italic?: boolean;
    /** Extra tracking in logical pixels, applied per character. */
    tracking?: number;
    /** Line height in logical pixels. Defaults to size * 1.25. */
    leading?: number;
    uppercase?: boolean;
}
/**
 * How surfaces are drawn.
 *
 * The G2 is see-through: every lit pixel is a pixel of the world you cannot
 * see through. A filled card that would read as "elevated" on a phone reads as
 * "smudge on the lens" on a waveguide, so `outline` is the default. `filled`
 * is kept for the browser preview and for screenshots, where a solid surface
 * photographs better and nothing is being occluded.
 *
 * This lives on the raster, not in a module global — two rasters (a screen and
 * an offscreen layer, a test and the app it is testing) can disagree, and a
 * parallel test run cannot corrupt another test's setting.
 */
export type SurfaceStyle = "outline" | "filled";
/** Anything carrying a surface style. Components take a raster; this is all they need. */
export interface SurfaceStyled {
    surface: SurfaceStyle;
}
/** A tile of packed Gray4 data destined for one G2 image container. */
export interface Tile {
    id: number;
    name: string;
    rect: Rect;
    /**
     * Packed 4-bit gray, two pixels per byte, high nibble first. Where another
     * tile sits in front, the hidden pixels are zero.
     */
    pixels: Uint8Array;
    /** FNV-1a hash of `pixels`, used for dirty-tile diffing. */
    hash: number;
    /** Stacking order; larger is in front. */
    z?: number;
    /** From a region marked `live`: sent ahead of the others. */
    live?: boolean;
}
export interface TileSlot {
    id: number;
    /** Container name, 1 to 16 characters. */
    name: string;
    x: number;
    y: number;
    /** Tile width, 20 to 288. Must be even — Gray4 packs two pixels per byte. */
    width: number;
    /** Tile height, 20 to 144. */
    height: number;
    /** Stacking order; larger is in front. */
    zOrder: number;
    /** Holds what moves, so it is sent first. */
    live?: boolean;
}
/**
 * A place on the screen for text the glasses draw themselves, in their own
 * font. See `native.ts`. Make one with `textSlot()`.
 */
export interface TextSlot extends Rect {
    /** Container name, 1 to 16 characters, unique on the page. `say()` refers to the slot by it. */
    name: string;
    /** How the text sits in the slot. Centre and right are approximate: they are made of spaces. */
    align?: "left" | "center" | "right";
    /**
     * A box round the slot, drawn by the glasses just inside its rectangle: the
     * line's width, 0 (none, the default) to 5.
     */
    border?: number;
    /** The box's gray level, 0 to 15. Default 15. */
    borderColor?: number;
    /** The box's corner radius, 0 to 10. */
    radius?: number;
    /** Space between the box and the text, 0 to 32, on every side. */
    padding?: number;
    /**
     * Let the glasses scroll it. Say more than fits and a swipe moves the text a
     * line — on the glasses, with nothing crossing the link, so it answers the
     * finger at once however long the text is. The slot takes the page's input
     * to do it: a swipe reaches the app only when there is nowhere further to
     * go, as `scroll-up` at the top and `scroll-down` at the end; taps arrive as
     * ever. One slot on a page may scroll, and not beside a `list`. Saying
     * something new in it starts it again from the top.
     */
    scroll?: boolean;
}
/**
 * A list the glasses draw and move through themselves. Make one with
 * `listSlot()`.
 *
 * The rows are words in the glasses' font, 40 pixels apart; the one in focus
 * is bright, with a box round it, and a swipe moves the focus — and scrolls
 * the list, when it is longer than its rectangle — without a byte crossing
 * the link. The app hears nothing until a tap, which arrives as
 * `{ type: "select", index }`.
 *
 * The price is that it is the firmware's list, not yours: no styling a row, no
 * knowing which is in focus before the tap, and no changing a row without
 * building the page again (`app.relayout()`).
 */
export interface ListSlot extends Rect {
    /** Container name, 1 to 16 characters, unique on the page. */
    name: string;
    /** The rows: 1 to 20 of them, each at most 64 characters. One that is too wide is cut off at the edge. */
    items: readonly string[];
    /** How wide a row — and the box round the one in focus — is. Default: the list's width inside its padding. 0 fits each box to its words. */
    itemWidth?: number;
    /** Draw a box round the row in focus. Default true; without it the row is only brighter. */
    focusBox?: boolean;
    /** A box round the whole list: the line's width, 0 (none, the default) to 5. */
    border?: number;
    /** That box's gray level, 0 to 15. Default 15. */
    borderColor?: number;
    /** Its corner radius, 0 to 10. */
    radius?: number;
    /** Space between the box and the rows, 0 to 32, on every side. */
    padding?: number;
}
/** What a text slot has been told to show. */
export interface SaidText {
    /** The slot's name. */
    name: string;
    content: string;
    /** 0 dimmest to 4 brightest. */
    brightness: number;
}
/**
 * Where the containers of a page go: up to four image tiles, each at most
 * 288×144, up to seven text slots, and perhaps a list. Tiles need not cover
 * the surface, and may overlap. Build one with `regions()`.
 */
export interface TileLayout {
    name: string;
    /** What this shape is good at, shown in the dev preview. */
    note?: string;
    tiles: TileSlot[];
    /** Text the glasses draw themselves. Always in front of the tiles. */
    texts?: TextSlot[];
    /** A list the glasses draw and move through themselves. It takes the page's input. */
    list?: ListSlot;
}
/** One resolved screen: the whole framebuffer plus its tiling. */
export interface Frame {
    width: number;
    height: number;
    /** One byte per pixel, values 0..15, row-major. */
    pixels: Uint8Array;
    tiles: Tile[];
    /** The layout the tiles were cut to. */
    layout?: TileLayout;
    /** What each text slot should say. Slots not listed are blank. */
    texts?: SaidText[];
}
/** A canvas factory. Injected so the raster can run outside a browser. */
export type CanvasFactory = (w: number, h: number) => HTMLCanvasElement;
export interface RasterOptions {
    width?: number;
    height?: number;
    /** Device pixels per logical pixel. 2 is a good default; 3 for print-quality stills. */
    supersample?: number;
    background?: Gray;
    /** Injected for headless use. Defaults to `document.createElement("canvas")`. */
    createCanvas?: CanvasFactory;
    /** How panels and tracks are drawn. Defaults to `outline`. */
    surface?: SurfaceStyle;
    /**
     * Global output scale, 0..1, applied once at resolve. The whole design dims
     * together — useful indoors, or for a low-power mode, without touching a
     * single component.
     */
    brightness?: number;
    /** Collect contrast warnings while drawing. Development and tests only. */
    lint?: boolean | {
        minDelta: number;
    };
    /**
     * Start see-through rather than at level 0, and remember which pixels have
     * been drawn on. This is what a compositing layer is: laid over another
     * raster, it covers only where something was drawn. `raster.group()` and
     * `raster.layer(w, h, { transparent: true })` make these for you.
     */
    transparent?: boolean;
}
/**
 * How one layer is laid over another.
 *
 * `over` — the layer covers what is beneath it, in proportion to its opacity.
 *          A knocked-out area stays knocked out as it fades in.
 * `add`  — light is added to light and nothing is covered. This is what the
 *          display physically does, and it is the right way to sum two layers
 *          that are each fading: a cross-fade that never dips or flares.
 */
export type Blend = "over" | "add";
