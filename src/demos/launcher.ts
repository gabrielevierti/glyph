import {
  Spring, appear, fadeGray, gray as G, grid, hintBar, icon, inset, panel, radius as R, snap,
  springs, stagger, statusBar, type as T
} from "../glyph/index.js";
import type { GlyphIconName, GlyphRaster, Rect, Screen } from "../glyph/index.js";
import { FOOTER, rect } from "./kit.js";

/**
 * Home — a grid of apps.
 *
 * Three things to notice. The tiles arrive one after another, from nothing
 * but the screen's age (`stagger`). The focus ring is on two springs, so three
 * quick scrolls move it as one continuous sweep rather than three hops. And a
 * tap does not switch screens so much as open the tile: the app grows out of
 * the tile's own rect (`expand`), and a double tap folds it back in.
 */

export interface AppTile {
  /** Shown on the tile — and the name of the screen it opens. */
  name: string;
  icon: GlyphIconName;
  status: string;
}

function tile(g: GlyphRaster, r: Rect, app: AppTile, focused: boolean): void {
  panel(g, r, { radius: R.lg });
  icon(g, app.icon, r.x + 27, r.y + 30, 28, focused ? G.max : G.strong);
  g.text(app.name, r.x + 14, r.y + r.height - 35, T.title, focused ? G.max : G.primary, "left", "middle");
  g.text(app.status, r.x + 14, r.y + r.height - 16, T.caption, G.tertiary, "left", "middle");
}

export function launcherScreen(apps: readonly AppTile[]): Screen {
  const tiles = grid(rect(22, 38, 532, 218), 3, 2, 12).map(snap);
  const fx = new Spring(tiles[0].x, springs.snappy);
  const fy = new Spring(tiles[0].y, springs.snappy);
  let focused = 0;
  let visits = 0;

  return {
    name: "Home",

    onEnter() { visits++; },

    onInput(event, app) {
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        const next = focused + (event.type === "scroll-down" ? 1 : -1);
        if (next < 0 || next >= apps.length) {
          // Nothing that way: the ring leans on the edge and comes back.
          fx.nudge(next < 0 ? -420 : 420, app.now);
          return true;
        }
        focused = next;
        fx.to(tiles[next].x, app.now);
        fy.to(tiles[next].y, app.now);
        return true;
      }
      if (event.type === "tap") {
        app.push(apps[focused].name, { transition: { kind: "expand", origin: tiles[focused], radius: R.lg } });
        return true;
      }
      return false;
    },

    render({ g, now, age }) {
      statusBar(g, rect(22, 12, 532, 15), { title: "Glyph", time: "14:32", battery: 0.72, signal: 4, icons: ["bluetooth"] });

      // Only the first arrival is an entrance. Coming back from an app, the
      // tiles are simply there — one of them is what the app is folding into.
      const intro = visits <= 1 ? age : Infinity;
      apps.forEach((app, i) => {
        if (i >= tiles.length) return;
        appear(g, tiles[i], stagger(i, intro, { each: 55, duration: 320 }), (layer) => tile(layer, tiles[i], app, i === focused));
      });

      const ring = snap({ x: fx.valueAt(now), y: fy.valueAt(now), width: tiles[0].width, height: tiles[0].height });
      const level = fadeGray(G.max, stagger(apps.length, intro, { each: 55, duration: 320 }));
      if (level > 0) g.roundRect(inset(ring, -3), R.lg + 3, { stroke: level, width: 1.5 });

      g.hline(FOOTER.x, FOOTER.x + FOOTER.width, 265, G.hairline);
      hintBar(g, FOOTER, [
        { gesture: "scroll-down", label: "NEXT" }, { gesture: "scroll-up", label: "PREVIOUS" }, { gesture: "tap", label: "OPEN" }
      ]);
    }
  };
}
