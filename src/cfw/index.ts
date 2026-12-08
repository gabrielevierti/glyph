// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Glyph for the G2's custom firmware.
 *
 * Stock Glyph sends every frame over Bluetooth, so motion runs at the link's
 * pace. On glasses running the community custom firmware (g2flash), the
 * glasses can keep a display list — drawing whose coordinates are expressions
 * of time — and redraw it themselves, a frame every 11 ms, with nothing sent.
 * This module builds those lists from Glyph's drawing and motion, and plays
 * them in the browser exactly as the firmware would.
 *
 * Licensed GPL-3.0-or-later, like the firmware it targets; the rest of Glyph
 * stays MIT. Custom firmware voids the glasses' warranty.
 */
export * from "./wire.js";
export * from "./expr.js";
export * from "./list.js";
export * from "./motion.js";
export * from "./glasses.js";
export * from "./session.js";
export * from "./g2.js";
