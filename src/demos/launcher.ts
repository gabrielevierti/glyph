import { TILE_NONE, grid, snap, textSlot } from "../glyph/index.js";
import type { Screen } from "../glyph/index.js";
import { HEAD, header, rect } from "./kit.js";

/**
 * Home — a grid of apps, and not one pixel of it drawn.
 *
 * The page is seven text containers: the title line and six cells, each with
 * a box the glasses draw round it. It reaches the glasses whole, in the one
 * call that builds the page. Moving the focus is two text updates — the cell
 * being left goes dim, the cell being entered goes bright — and a text update
 * is the cheapest thing the link carries, so the focus has moved about a
 * tenth of a second after the touch.
 *
 * A launcher is something you pass through on the way to something else. It
 * should cost nothing, so this one is told not to have image containers at
 * all: `layout: TILE_NONE`.
 */

export interface AppTile {
  /** Shown in the cell — and the name of the screen it opens. */
  name: string;
  /** One short line under the name. */
  status: string;
}

export function launcherScreen(apps: readonly AppTile[]): Screen {
  const cells = grid(rect(24, 60, 528, 180), 3, 2, 12).map(snap);
  const slots = cells.map((cell, i) => ({
    ...textSlot(`app${i}`, cell.x, cell.y, cell.width, 2, { border: 1, borderColor: 6, radius: 10, padding: 13 }),
    height: cell.height
  }));
  let focused = 0;

  return {
    name: "Home",
    layout: TILE_NONE,
    text: [...slots, HEAD],

    onInput(event, app) {
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        focused = Math.min(apps.length - 1, Math.max(0, focused + (event.type === "scroll-down" ? 1 : -1)));
        return true;
      }
      if (event.type === "tap") {
        // In the preview the app grows out of its cell. On the glasses a
        // screen with words in it arrives all at once.
        app.push(apps[focused].name, { transition: { kind: "expand", origin: cells[focused], radius: 10 } });
        return true;
      }
      return event.type === "double-tap";
    },

    render({ say }) {
      say("head", header("Glyph", "14:32"), 2);
      apps.forEach((app, i) => {
        if (i < slots.length) say(`app${i}`, `${i === focused ? "●" : "○"} ${app.name}\n${app.status}`, i === focused ? 4 : 1);
      });
    }
  };
}
