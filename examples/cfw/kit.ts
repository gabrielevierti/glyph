// SPDX-License-Identifier: GPL-3.0-or-later
/** What the custom-firmware scenes share. */
import { GlyphRaster, type GlyphFontSet } from "../../src/glyph/index.js";

export const W = 640, H = 480;

/** A scene: it draws its art when it starts, and answers gestures with lists. */
export interface CfwScene {
  start(now: number): void;
  input(gesture: "up" | "down" | "tap", now: number): void;
}

/** How long after a touch the new list is on the glasses (an estimate; docs/CFW.md). */
export const REACTION_MS = 90;

export function raster(width: number, height: number, font: GlyphFontSet | null): GlyphRaster {
  const g = new GlyphRaster({ width, height });
  if (font) g.useFont(font, "auto");
  g.clear(0);
  return g;
}

export const levels = (g: GlyphRaster): Uint8Array => Uint8Array.from(g.toLevels());

/** The header every scene shares: a label, a title and the time. */
export function header(g: GlyphRaster, label: string, title: string): void {
  g.text(label, 48, 40, { size: 11, weight: 700, tracking: 1.4 }, 6);
  g.text(title, 48, 60, { size: 22, weight: 700 }, 15);
  g.text("10:42", 592, 44, { size: 15, weight: 600 }, 9, "right");
  g.line(48, 92, 592, 92, { stroke: 3, width: 1 });
}
