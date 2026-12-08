import { nativeTab, nativeWidth, textSlot } from "../glyph/index.js";
import type { Rect, Screen, TextSlot } from "../glyph/index.js";
import type { SimulatedGesture } from "../glyph/simulate.js";

/**
 * What the demo apps share: the page furniture, and the shape of a demo.
 *
 * Every screen here is made by a function rather than declared as a constant.
 * A screen's state — what is selected, what is playing, how far a timer has
 * run — lives in that function's closure, so making the screens again gives a
 * demo that starts from the beginning. That is what lets the preview replay
 * one and the recorder film it from a known first frame.
 *
 * The furniture is text the glasses draw themselves. A title and a line of
 * hints across a 576-pixel screen would take two image containers out of the
 * four a page may have, and a second of link to send; as text they arrive with
 * the page and cost nothing.
 */

export const rect = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });

/** The left edge and the width everything lines up on. */
export const MARGIN = 24;
export const WIDTH = 528;

/** The title line, and the hint line at the foot. Slots every demo screen has. */
export const HEAD: TextSlot = textSlot("head", MARGIN, 8, WIDTH);
export const FOOT: TextSlot = textSlot("foot", MARGIN, 254, WIDTH);

/** A title on the left and, if there is one, a note pushed out to the right edge. */
export function header(title: string, note = ""): string {
  return note ? nativeTab(title, WIDTH - nativeWidth(note) - 4) + note : title;
}

/** A line of gesture hints: `hints("↓ Next", "↑ Previous", "Tap: open")`. */
export function hints(...parts: string[]): string {
  return parts.filter((part) => part !== "").join("     ");
}

/** Say the furniture: the title dim, the hints dimmer, so what is between them is what is read. */
export function chrome(say: (name: string, content: string, brightness?: number) => void, title: string, note: string, ...hint: string[]): void {
  say("head", header(title, note), 2);
  if (hint.length > 0) say("foot", hints(...hint), 1);
}

/** One beat of a storyboard: at this many milliseconds, this happens. */
export type Beat =
  | { at: number; input: SimulatedGesture }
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
