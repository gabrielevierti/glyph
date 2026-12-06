import {
  GlyphPath, StateTransition, Tween, appear, clamp, ease, gray as G, icon, iconMorph, lerp, lerpPoint, morph,
  morphText, odometer, panel, pointAt, progressBar, radius as R, requestFrame, segmentedBar, trimPath, type as T
} from "../glyph/index.js";
import type { GlyphIconName, GlyphRaster, Rect, Screen } from "../glyph/index.js";
import { chrome, rect } from "./kit.js";

/**
 * Route — turn-by-turn guidance.
 *
 * The arrow is not swapped at each turn: its strokes bend from one manoeuvre
 * into the next (`iconMorph`). The distance is an `odometer` chasing a figure
 * that drops in fifty-metre steps, so it clicks down like a counter. The map
 * is one path: the part behind you is the same path trimmed to where you are
 * (`trimPath`), and the marker rides it (`pointAt`).
 *
 * A tap opens the map out of its corner into the whole screen. That is `morph`
 * with the same drawing at both ends — the map is a function of its box, so it
 * redraws itself, sharp, at every size on the way, zooming out as it goes.
 */

// The route, in units of ten metres, on a sheet three times as wide as it is tall.
const SHEET = { width: 300, height: 100 };
const CORNERS = [
  { x: 16, y: 88 }, { x: 16, y: 60 }, { x: 112, y: 60 }, { x: 112, y: 26 },
  { x: 206, y: 26 }, { x: 206, y: 70 }, { x: 286, y: 70 }
];
const ROUTE = new GlyphPath().polyline(CORNERS);
const METRES = 10;
const LEGS = CORNERS.slice(1).map((p, i) => Math.hypot(p.x - CORNERS[i].x, p.y - CORNERS[i].y));
const TOTAL = LEGS.reduce((a, b) => a + b, 0);
/** Where each leg ends, as a share of the whole route. */
const ENDS = LEGS.map((_, i) => LEGS.slice(0, i + 1).reduce((a, b) => a + b, 0) / TOTAL);

const STEPS: Array<{ icon: GlyphIconName; street: string }> = [
  { icon: "corner-right", street: "Corso Magenta" },
  { icon: "corner-left", street: "Via Carducci" },
  { icon: "corner-right", street: "Largo Cairoli" },
  { icon: "corner-right", street: "Via Dante" },
  { icon: "corner-left", street: "Via Orefici" },
  { icon: "flag", street: "Piazza del Duomo" },
  { icon: "check", street: "You have arrived" }
];
const SIDE_STREETS = [
  [-60, 60, 16, 60], [112, 60, 206, 60], [-60, 26, 112, 26], [206, 26, 360, 26], [-60, 88, 150, 88],
  [60, -40, 60, 140], [160, -40, 160, 140], [250, -40, 250, 140], [112, -40, 112, 26], [206, 70, 206, 140],
  [16, 88, 16, 140], [286, 70, 360, 70], [112, 60, 112, 140]
];

const GUIDE: Rect = rect(22, 46, 318, 172);
const MINI: Rect = rect(352, 46, 202, 172);
const WIDE: Rect = rect(22, 46, 532, 172);
const TRIP_MS = 40_000;

/**
 * The map is a function of the box it is drawn in — and not only its size. A
 * narrow box gets a close view that follows the marker; a wide one gets the
 * whole route. Everything between is somewhere between, which is what makes
 * opening the map a zoom out rather than a cut.
 */
function drawMap(g: GlyphRaster, r: Rect, travelled: number): void {
  const wide = clamp((r.width - MINI.width) / (WIDE.width - MINI.width), 0, 1);
  const whole = Math.min((r.width - 40) / SHEET.width, (r.height - 40) / SHEET.height);
  const scale = lerp(1.7, whole, wide);
  const at = pointAt(ROUTE, travelled);
  const centre = lerpPoint(at, { x: SHEET.width / 2, y: SHEET.height / 2 + 2 }, wide);
  const ox = r.x + r.width / 2 - centre.x * scale;
  const oy = r.y + r.height / 2 - centre.y * scale;

  g.scoped((layer) => {
    layer.clipRound(r, R.lg);
    for (const [x1, y1, x2, y2] of SIDE_STREETS) {
      layer.line(ox + x1 * scale, oy + y1 * scale, ox + x2 * scale, oy + y2 * scale, { stroke: G.hairline, width: 1 });
    }
    layer.path(trimPath(ROUTE, travelled, 1), ox, oy, scale, { stroke: G.disabled, width: 2, dash: [2, 5], cap: "butt" });
    layer.path(trimPath(ROUTE, 0, travelled), ox, oy, scale, { stroke: G.max, width: 2.5, join: "round" });

    const end = CORNERS[CORNERS.length - 1];
    icon(layer, "map-pin", ox + end.x * scale, oy + end.y * scale - 9, 18, G.strong);
    layer.translate(ox + at.x * scale, oy + at.y * scale).rotate(at.angle);
    layer.circle(0, 0, 8, { fill: G.off });
    layer.polygon([{ x: 7, y: 0 }, { x: -5, y: -5 }, { x: -2.5, y: 0 }, { x: -5, y: 5 }], { fill: G.max });
  });
}

export function routeScreen(): Screen {
  const step = new StateTransition<number>(0, 520, ease.move);
  const view = new StateTransition<"guide" | "map">("guide", 560, ease.move);
  const metres = new Tween(LEGS[0] * METRES, 320, ease.outCubic);
  const remaining = new Tween((TOTAL * METRES) / 1000, 320, ease.outCubic);
  // Progress along the route: a starting point and the time since, with a
  // short blend whenever a scroll moves the starting point.
  let origin = 0;
  let since = 0;
  let from = 0;
  const jump = new Tween(1, 450, ease.move);

  const cruise = (now: number): number => Math.min(1, origin + (now - since) / TRIP_MS);
  const progress = (now: number): number => lerp(from, cruise(now), jump.valueAt(now));
  const legAt = (p: number): number => (p >= 1 ? ENDS.length : ENDS.findIndex((end) => p < end));

  return {
    name: "Route",

    onEnter(app) { since = app.now; },

    onInput(event, app) {
      const now = app.now;
      if (event.type === "tap") { view.go(view.state === "guide" ? "map" : "guide", now); return true; }
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        const p = progress(now);
        const leg = Math.min(legAt(p), ENDS.length - 1);
        from = p;
        // Forward: to just short of the next turn. Back: to the start of this leg.
        origin = event.type === "scroll-down" ? Math.min(1, ENDS[leg] - 8 / TOTAL) : leg > 0 ? ENDS[leg - 1] : 0;
        if (event.type === "scroll-down" && p >= origin) origin = Math.min(1, ENDS[Math.min(leg + 1, ENDS.length - 1)] - 8 / TOTAL);
        since = now;
        jump.set(0).to(1, now);
        return true;
      }
      return false;
    },

    render({ g, now }) {
      const p = progress(now);
      if (p < 1) requestFrame();
      const leg = legAt(p);
      step.go(leg, now);
      const ahead = leg >= ENDS.length ? 0 : (ENDS[leg] - p) * TOTAL * METRES;
      // Both figures chase a rounded value, so they are still most of the time
      // and click to the next step rather than smearing through it.
      metres.to(Math.round(ahead / 50) * 50, now);
      remaining.to(Math.round((1 - p) * TOTAL * METRES / 100) / 10, now);

      const turn = step.at(now);
      const mode = view.at(now);
      const open = mode.to === "map" ? mode.t : 1 - mode.t;        // 0 guidance, 1 map

      chrome(g, "Route", [
        { gesture: "tap", label: view.state === "guide" ? "MAP" : "GUIDANCE" }, { gesture: "scroll-down", label: "SKIP AHEAD" },
        { gesture: "scroll-up", label: "GO BACK" }, { gesture: "double-tap", label: "BACK" }
      ], { subtitle: "Home", accessory: "ETA 15:47" });

      // ── The next thing to do ────────────────────────────────────────────
      appear(g, GUIDE, 1 - open, (layer) => {
        panel(layer, GUIDE, { radius: R.xl });
        iconMorph(layer, STEPS[turn.from].icon, STEPS[turn.to].icon, turn.t, 96, 126, 96, G.max, { width: 7 });
        const width = odometer(layer, rect(168, 66, 160, 64), metres.valueAt(now), { style: { ...T.hero, size: 62 } });
        layer.text("m", 174 + width, 118, T.headline, G.secondary, "left", "bottom");
        morphText(layer, STEPS[turn.from].street, STEPS[turn.to].street, turn.t, 168, 150, T.headline, G.primary, "left", "middle");
        layer.text(leg >= ENDS.length ? "ROUTE COMPLETE" : `STEP ${leg + 1} OF ${ENDS.length}`, 168, 182, T.micro, G.tertiary, "left", "middle");
        segmentedBar(layer, rect(168, 194, 150, 5), ENDS.length, leg);
      }, { effect: "left", distance: 24 });

      // ── The map: the same drawing, in whatever box it is given ──────────
      const map = (layer: GlyphRaster, r: Rect): void => drawMap(layer, r, p);
      const box = morph(g, mode.t,
        { rect: mode.from === "guide" ? MINI : WIDE, radius: R.lg, draw: map },
        { rect: mode.to === "guide" ? MINI : WIDE, radius: R.lg, draw: map },
        { container: { radius: R.lg } });

      // With the map open, the turn rides along in its corner.
      appear(g, rect(box.x + 10, box.y + 10, 190, 40), open, (layer) => {
        const chip = rect(box.x + 10, box.y + 10, 190, 40);
        layer.roundRect(chip, R.md, { fill: G.off });
        layer.roundRect(chip, R.md, { stroke: G.secondary, width: 1 });
        iconMorph(layer, STEPS[turn.from].icon, STEPS[turn.to].icon, turn.t, chip.x + 22, chip.y + 20, 24, G.max);
        layer.text(`${Math.round(metres.valueAt(now))} m`, chip.x + 44, chip.y + 13, T.bodyStrong, G.max, "left", "middle");
        morphText(layer, STEPS[turn.from].street, STEPS[turn.to].street, turn.t, chip.x + 44, chip.y + 28, T.caption, G.tertiary, "left", "middle");
      }, { effect: "drop" });

      // ── The trip ────────────────────────────────────────────────────────
      g.text("REMAINING", 22, 234, T.micro, G.tertiary, "left", "middle");
      const used = odometer(g, rect(22, 240, 80, 22), remaining.valueAt(now), { style: T.numeral, decimals: 1 });
      g.text("km", 26 + used, 251, T.caption, G.tertiary, "left", "middle");
      progressBar(g, rect(118, 247, 340, 7), p, { ticks: 0 });
      ENDS.slice(0, -1).forEach((end) => g.vline(118 + 340 * end, 244, 257, G.border));
      g.text("ARRIVE", 554, 234, T.micro, G.tertiary, "right", "middle");
      g.text("15:47", 554, 251, T.numeral, G.primary, "right", "middle");
    }
  };
}
