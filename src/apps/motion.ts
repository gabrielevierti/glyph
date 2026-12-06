import {
  GlyphPath, Spring, drawOn, ease, gray as G, iconDrawOn, iconMorph, interval, lerpValues, loop,
  morphText, odometer, panel, ripple, sparkline, springs, steps, successMark, transitionFrame,
  type as T
} from "../glyph/index.js";
import type { Easing, GlyphIconName, GlyphRaster, Screen, SpringOptions, TransitionInput } from "../glyph/index.js";
import { caption, footer, header, rect } from "./kit.js";

/**
 * Motion — the reference screens for everything in `animate.ts`, `shape.ts`
 * and `motion.ts`. Like the other reference screens, these are functions of
 * the clock and nothing else, so a given moment always renders the same way.
 */

/** There and back, with a rest at each end: 0, a climb to 1, a hold, and down again. */
function there(now: number, period: number): number {
  const phase = loop(now, period);
  return phase < 0.5 ? interval(phase, 0.08, 0.42) : 1 - interval(phase, 0.58, 0.92);
}

// ─────────────────────────────────────────────────────────────────────────────
// Easing
// ─────────────────────────────────────────────────────────────────────────────

/** A spring's journey from 0 to 1 as a curve over one second, so it can be drawn beside the easings. */
function springCurve(options: SpringOptions): Easing {
  return (t: number): number => new Spring(0, options).to(1, 0).valueAt(t * 1000);
}

const CURVES: Array<[string, Easing]> = [
  ["MOVE", ease.move], ["ENTER", ease.enter], ["EXIT", ease.exit], ["OUT BACK", ease.outBack],
  ["OUT BOUNCE", ease.outBounce], ["STEPS(5)", steps(5)], ["SPRING · SMOOTH", springCurve(springs.smooth)],
  ["SPRING · BOUNCY", springCurve(springs.bouncy)]
];

export const motionEasingScreen: Screen = {
  name: "Motion · Easing",
  animated: true,
  render(ctx) {
    const { g, now } = ctx;
    header(g, "Motion · Easing", "CURVES · SPRINGS · STEPS");
    const t = interval(loop(now, 2600), 0.1, 0.75);

    CURVES.forEach(([name, curve], i) => {
      const cell = rect(22 + (i % 4) * 135, 50 + Math.floor(i / 4) * 106, 127, 96);
      const plot = rect(cell.x + 8, cell.y + 20, cell.width - 16, 46);
      caption(g, cell.x, cell.y + 6, name);
      g.hline(plot.x, plot.x + plot.width, plot.y + plot.height, G.hairline);
      g.hline(plot.x, plot.x + plot.width, plot.y, G.hairline);

      // The curve itself, drawn as far as time has got.
      const path = new GlyphPath();
      for (let s = 0; s <= 48; s++) {
        const x = plot.x + (s / 48) * plot.width;
        const y = plot.y + plot.height * (1 - curve(s / 48));
        if (s === 0) path.moveTo(x, y); else path.lineTo(x, y);
      }
      g.path(path, 0, 0, 1, { stroke: G.border, width: 1 });
      drawOn(g, path, t, 0, 0, 1, { stroke: G.max, width: 1.5 }, { step: 2 });
      g.circle(plot.x + t * plot.width, plot.y + plot.height * (1 - curve(t)), 2.5, { fill: G.max });

      // And what it does to something that moves.
      const track = cell.y + 84;
      g.hline(plot.x, plot.x + plot.width, track, G.hairline);
      g.roundRect({ x: plot.x + curve(t) * (plot.width - 10), y: track - 4, width: 10, height: 8 }, 2, { fill: G.strong });
    });
    footer(ctx, "PULL-BASED · A VALUE IS ASKED FOR, NEVER PUSHED");
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Shapes, lines, text and numbers
// ─────────────────────────────────────────────────────────────────────────────

const PAIRS: Array<[GlyphIconName, GlyphIconName]> = [
  ["play", "pause"], ["menu", "x"], ["sun", "moon"], ["arrow-right", "check"], ["lock", "unlock"], ["heart", "star"]
];
const DRAWN: GlyphIconName[] = ["home", "anchor", "cloud-rain", "bike"];
const WORDS = ["Viale Certosa", "Via Gallarate", "Via Carducci"];
const SERIES = [[3, 5, 4, 8, 6, 9, 7, 10, 8, 12], [9, 7, 8, 4, 6, 3, 5, 2, 4, 1]];

export const motionShapesScreen: Screen = {
  name: "Motion · Shapes",
  animated: true,
  render(ctx) {
    const { g, now } = ctx;
    header(g, "Motion · Shapes", "MORPH · DRAW · ROLL");

    caption(g, 22, 54, "ICON MORPH");
    const bend = ease.move(there(now, 3600));
    PAIRS.forEach(([from, to], i) => iconMorph(g, from, to, bend, 44 + i * 46, 86, 32, G.max));

    caption(g, 22, 124, "DRAW ON");
    const pen = interval(loop(now, 3200), 0.05, 0.7, ease.move);
    DRAWN.forEach((name, i) => iconDrawOn(g, name, pen, 44 + i * 46, 156, 32, G.max));
    successMark(g, 232, 156, 34, interval(loop(now, 3200), 0.05, 0.6));
    ripple(g, 278, 156, 18, loop(now, 1600), { rings: 2 });

    caption(g, 22, 196, "TRIM · POINT ON A PATH");
    const route = new GlyphPath().moveTo(26, 246).curveTo(80, 196, 110, 262, 160, 226).curveTo(200, 198, 230, 250, 292, 216);
    g.path(route, 0, 0, 1, { stroke: G.border, width: 1, dash: [2, 4] });
    drawOn(g, route, pen, 0, 0, 1, { stroke: G.max, width: 2 }, { step: 2 });

    caption(g, 322, 54, "MORPH TEXT");
    const word = Math.floor(now / 2200) % WORDS.length;
    const letters = interval(loop(now, 2200), 0, 0.3);
    morphText(g, WORDS[word], WORDS[(word + 1) % WORDS.length], letters, 322, 78, T.headline, G.max, "left", "middle");
    morphText(g, `${(word + 1) * 140} m`, `${((word + 1) % WORDS.length + 1) * 140} m`, letters, 554, 78, T.numeralLg, G.secondary, "right", "middle");

    caption(g, 322, 110, "ODOMETER");
    const count = 1280 + 340 * ease.inOutCubic(there(now, 5200));
    odometer(g, rect(322, 118, 150, 48), count, { style: { ...T.numeralXl, size: 44 } });
    odometer(g, rect(472, 124, 82, 36), count / 100, { style: T.numeralLg, decimals: 1, align: "right" });

    caption(g, 322, 186, "SERIES MORPH");
    panel(g, rect(322, 196, 232, 60));
    sparkline(g, rect(332, 204, 212, 44), lerpValues(SERIES[0], SERIES[1], ease.move(there(now, 4200))), { smooth: true });
    footer(ctx, "EXACT AT BOTH ENDS · NOTHING IS BLENDED AT REST");
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Transitions
// ─────────────────────────────────────────────────────────────────────────────

const STAGE = { width: 124, height: 56 };
const ORIGIN = { x: 10, y: 30, width: 38, height: 16 };
const KINDS: Array<[string, TransitionInput]> = [
  ["SLIDE", "slide"], ["COVER", "cover"], ["REVEAL", "reveal"], ["FADE", "fade"],
  ["ZOOM", "zoom"], ["WIPE", "wipe"], ["IRIS", "iris"], ["DISSOLVE", "dissolve"],
  ["EXPAND", { kind: "expand", origin: ORIGIN, radius: 5 }], ["COLLAPSE", { kind: "collapse", origin: ORIGIN, radius: 5 }],
  ["WIPE · Y", { kind: "wipe", axis: "y" }], ["SLIDE · Y", { kind: "slide", axis: "y" }]
];

/** Three small stages per surface: the two pictures, and the frame between them. */
const stages = new WeakMap<GlyphRaster, [GlyphRaster, GlyphRaster, GlyphRaster]>();

function stagesFor(g: GlyphRaster): [GlyphRaster, GlyphRaster, GlyphRaster] {
  let set = stages.get(g);
  if (!set) {
    set = [g.layer(STAGE.width, STAGE.height), g.layer(STAGE.width, STAGE.height), g.layer(STAGE.width, STAGE.height)];
    stages.set(g, set);
  }
  for (const stage of set) {
    stage.surface = g.surface;
    if (stage.font !== g.font || stage.fontMode !== g.fontMode) stage.useFont(g.font, g.fontMode);
  }
  return set;
}

export const motionTransitionsScreen: Screen = {
  name: "Motion · Transitions",
  animated: true,
  render(ctx) {
    const { g, now } = ctx;
    header(g, "Motion · Transitions", "TWELVE WAYS FROM ONE SCREEN TO THE NEXT");
    const [from, to, frame] = stagesFor(g);

    // Two pictures that could not be mistaken for one another.
    const edge = rect(0.5, 0.5, STAGE.width - 1, STAGE.height - 1);
    from.clear(0);
    from.roundRect(edge, 6, { stroke: G.border, width: 1 });
    from.text("14:32", 10, 18, T.headline, G.max, "left", "middle");
    from.roundRect(ORIGIN, 5, { stroke: G.strong, width: 1 });
    from.hline(58, 112, 34, G.disabled);
    from.hline(58, 98, 42, G.disabled);
    to.clear(0);
    to.roundRect(edge, 6, { stroke: G.border, width: 1 });
    to.circle(30, 28, 16, { stroke: G.max, width: 3 });
    [14, 24, 19, 31, 26].forEach((h, i) => to.rect(rect(64 + i * 10, 44 - h, 6, h), { fill: G.strong }));

    const t = ease.inOutCubic(there(now, 3600));
    KINDS.forEach(([name, kind], i) => {
      const x = 22 + (i % 4) * 136, y = 48 + Math.floor(i / 4) * 72;
      transitionFrame(frame, from, to, t, kind, 1);
      g.drawRaster(frame, x, y);
      caption(g, x, y + STAGE.height + 6, name);
    });
    footer(ctx, "SET PER APP, PER SCREEN OR PER CALL");
  }
};
