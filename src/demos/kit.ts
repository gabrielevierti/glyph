import { gray as G, hintBar, screenHeader } from "../glyph/index.js";
import type { Gesture, GlyphIconName, GlyphRaster, Rect, Screen } from "../glyph/index.js";
import type { GlyphInputEvent } from "../glyph/runtime.js";

/**
 * What the demo apps share: the page furniture, and the shape of a demo.
 *
 * Every screen here is made by a function rather than declared as a constant.
 * A screen's state — what is selected, what is playing, how far a timer has
 * run — lives in that function's closure, so making the screens again gives a
 * demo that starts from the beginning. That is what lets the preview replay
 * one and the recorder film it from a known first frame.
 */

export const rect = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });

export const HEADER: Rect = rect(22, 10, 532, 28);
/** The area between header and footer. */
export const BODY: Rect = rect(22, 46, 532, 214);
export const FOOTER: Rect = rect(22, 271, 532, 12);

export interface Hint { gesture: Gesture; label: string; }

/** Title strip and gesture legend: the frame every demo screen sits in. */
export function chrome(
  g: GlyphRaster, title: string, hints: readonly Hint[],
  opts: { subtitle?: string; accessory?: string; icon?: GlyphIconName; back?: boolean } = {}
): void {
  screenHeader(g, HEADER, title, { back: opts.back ?? true, ...opts });
  g.hline(FOOTER.x, FOOTER.x + FOOTER.width, 265, G.hairline);
  hintBar(g, FOOTER, hints);
}

/** One beat of a storyboard: at this many milliseconds, this happens. */
export type Beat =
  | { at: number; input: GlyphInputEvent["type"] }
  /** Shown under the picture in a recording. Changes nothing in the app. */
  | { at: number; caption: string };

export interface Demo {
  id: string;
  title: string;
  /** One line on what it shows off. */
  blurb: string;
  /** Fresh screens, with fresh state. The first one is where the app starts. */
  create(): Screen[];
  /** What to do, and when, to show the demo working — for autoplay and for filming. */
  script: readonly Beat[];
  /** How long the script runs, in milliseconds. */
  length: number;
}
