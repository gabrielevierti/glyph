/**
 * Glyph — a graphics and UI framework for the Even Realities G2.
 *
 * The layering, bottom up:
 *   gray/geometry/path   value types and maths, no drawing
 *   shape                paths as point chains: measuring, trimming, morphing
 *   animate              values over time: tweens, springs, state, staggering
 *   font                 bitmap atlases: host-independent metrics and coverage
 *   raster               every drawing primitive, supersampled
 *   text/layout          measurement, wrapping, flex-style boxes
 *   theme/icons          the design system
 *   charts/components    things built out of primitives
 *   hud/overlays/        the component library proper: instruments, things
 *   content/inputs       that sit on top, things that fill a screen, controls
 *   motion               things that move: morphs, entrances, transitions
 *   frame                framebuffer, tiling, Gray4 packing
 *   link                 what an update costs, and learning what it costs here
 *   simulate             glasses that are not there: the bridge, with the link's delays
 *   autolayout           measuring what a layout costs a screen
 *   runtime              transport to the G2
 *   app                  screens, input, paint loop
 *
 * `runtime` is the only module that talks to the Even SDK, and it looks the
 * bridge up when it is started rather than when it is loaded — so everything
 * here, the runtime included, can be rendered, rehearsed and tested with no
 * hardware and no SDK installed.
 */
export * from "./types.js";
export * from "./gray.js";
export * from "./font.js";
export * from "./geometry.js";
export * from "./path.js";
export * from "./shape.js";
export * from "./text.js";
export * from "./raster.js";
export * from "./theme.js";
export * from "./layout.js";
export * from "./animate.js";
export * from "./icons.js";
export * from "./charts.js";
export * from "./components.js";
export * from "./frame.js";
export * from "./link.js";
export * from "./simulate.js";
export * from "./autolayout.js";
export * from "./app.js";
export * from "./runtime.js";
export * from "./rehearse.js";
export * from "./launch.js";

export * from "./extended.js";
export * from "./hud.js";
export * from "./overlays.js";
export * from "./content.js";
export * from "./inputs.js";
export * from "./motion.js";
export * from "./native.js";
