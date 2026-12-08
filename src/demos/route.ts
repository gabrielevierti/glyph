import {
  GlyphPath, StateTransition, Tween, ease, iconMorph, lerp, nativeBar, nativeSlide, pointAt, region, regions, requestFrame,
  swap, textSlot, trimPath
} from "../glyph/index.js";
import type { GlyphIconName, GlyphRaster, Rect, Screen } from "../glyph/index.js";
import { FOOT, HEAD, chrome } from "./kit.js";

/**
 * Route — turn-by-turn guidance.
 *
 * One picture, a hundred and twelve pixels square: the arrow. At a turn its
 * strokes bend into the next manoeuvre (`iconMorph`); on the glasses that is
 * a single update, painted for the moment it will land. A tap swaps the arrow
 * for the whole route in the same square.
 *
 * The distance counts down in words, because words are what the link carries
 * fastest — a new figure is on the glasses 60 ms after it is sent, so it can
 * change as often as it likes. The bar along the bottom is the trip, in
 * eighths of a character.
 */

// The route, in units of ten metres.
const CORNERS = [
  { x: 6, y: 92 }, { x: 6, y: 62 }, { x: 40, y: 62 }, { x: 40, y: 26 },
  { x: 74, y: 26 }, { x: 74, y: 70 }, { x: 100, y: 70 }
];
const ROUTE = new GlyphPath().polyline(CORNERS);
const METRES = 10;
const LEGS = CORNERS.slice(1).map((p, i) => Math.hypot(p.x - CORNERS[i].x, p.y - CORNERS[i].y));
const TOTAL = LEGS.reduce((a, b) => a + b, 0);
/** Where each leg ends, as a share of the whole route. */
const ENDS = LEGS.map((_, i) => LEGS.slice(0, i + 1).reduce((a, b) => a + b, 0) / TOTAL);

const STEPS: Array<{ icon: GlyphIconName; turn: string; street: string }> = [
  { icon: "corner-right", turn: "Turn right", street: "Rua da Prata" },
  { icon: "corner-left", turn: "Turn left", street: "Rua dos Fanqueiros" },
  { icon: "corner-right", turn: "Turn right", street: "Rua Augusta" },
  { icon: "corner-right", turn: "Turn right", street: "Rua do Arsenal" },
  { icon: "corner-left", turn: "Turn left", street: "Rua do Ouro" },
  { icon: "flag", turn: "Arrive", street: "Praça do Comércio" },
  { icon: "check", turn: "You have arrived", street: "Praça do Comércio" }
];

const ARROW = region(24, 46, 112, 112, { name: "arrow", live: true });
const TRIP_MS = 120_000;
const CELLS = 20;

/** The whole route in a square, with the part behind you drawn solid. */
function drawMap(g: GlyphRaster, r: Rect, travelled: number): void {
  const scale = (r.width - 8) / 106;
  const ox = r.x + 4, oy = r.y + 2;
  g.path(trimPath(ROUTE, travelled, 1), ox, oy, scale, { stroke: 6, width: 2, cap: "butt", join: "miter" });
  g.path(trimPath(ROUTE, 0, travelled), ox, oy, scale, { stroke: 15, width: 3, cap: "butt", join: "miter" });
  const at = pointAt(ROUTE, travelled);
  g.circle(ox + at.x * scale, oy + at.y * scale, 6, { fill: 0 });
  g.circle(ox + at.x * scale, oy + at.y * scale, 4.5, { fill: 15 });
  const end = CORNERS[CORNERS.length - 1];
  g.rect({ x: ox + end.x * scale - 3, y: oy + end.y * scale - 3, width: 7, height: 7 }, { stroke: 15, width: 1 });
}

export function routeScreen(): Screen {
  const step = new StateTransition<number>(0, 300, ease.move);
  const view = new StateTransition<"turn" | "map">("turn", 300, ease.move);
  // Progress along the route: a starting point and the time since, with a
  // short blend whenever a scroll moves the starting point.
  let origin = 0;
  let since = 0;
  let from = 0;
  const jump = new Tween(1, 300, ease.move);

  const cruise = (now: number): number => Math.min(1, origin + (now - since) / TRIP_MS);
  const progress = (now: number): number => lerp(from, cruise(now), jump.valueAt(now));
  const legAt = (p: number): number => (p >= 1 ? ENDS.length : ENDS.findIndex((end) => p < end));

  return {
    name: "Route",
    layout: regions("route", [ARROW]),
    // In order of importance: when several change at once, that is the order they are sent in.
    text: [
      textSlot("distance", 152, 46, 400),
      textSlot("street", 152, 73, 400),
      textSlot("then", 152, 108, 400),
      textSlot("trip", 24, 176, 528),
      textSlot("left", 24, 203, 528),
      HEAD,
      FOOT
    ],

    onEnter(app) { origin = 0; since = app.now; from = 0; jump.set(1); step.set(0); view.set("turn"); },

    onInput(event, app) {
      const now = app.now;
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        // Skip to just before the next turn, or back to the start of this leg.
        const p = cruise(now);
        const leg = legAt(p);
        const target = event.type === "scroll-down"
          ? Math.min(1, (ENDS[Math.min(leg, ENDS.length - 1)] ?? 1) - 0.004)
          : Math.max(0, (ENDS[leg - 2] ?? 0) + 0.002);
        from = progress(now);
        origin = target;
        since = now;
        jump.set(0).to(1, now);
        return true;
      }
      if (event.type === "tap") {
        view.go(view.state === "turn" ? "map" : "turn", now);
        return true;
      }
      return false;
    },

    render({ g, now, say }) {
      const p = progress(now);
      const leg = legAt(p);
      if (p < 1) requestFrame("ambient");
      if (leg !== step.state) step.go(leg, now);
      const turn = step.at(now);
      const here = STEPS[turn.to];
      const next = STEPS[Math.min(STEPS.length - 1, turn.to + 1)];

      // Metres to the turn, in tens: a figure that changes too often to read is not a figure.
      const toTurn = leg >= ENDS.length ? 0 : Math.max(0, (ENDS[leg] - p) * TOTAL * METRES);
      const remaining = (1 - p) * TOTAL * METRES;
      const minutes = Math.max(1, Math.ceil(remaining / 80));

      const arrive = 14 * 60 + 32 + minutes;
      chrome(say, "Route", leg >= ENDS.length ? "Arrived" : `${minutes} min · arrive ${Math.floor(arrive / 60)}:${String(arrive % 60).padStart(2, "0")}`,
        "↓ Next turn", "↑ Back", view.state === "turn" ? "Tap: map" : "Tap: arrow", "Double tap: back");

      const showing = view.at(now);
      const arrow = (layer: GlyphRaster, r: Rect): void => {
        iconMorph(layer, STEPS[turn.from].icon, here.icon, turn.t, r.x + r.width / 2, r.y + r.height / 2, 84, 15, { width: 7, cap: "butt", join: "miter" });
      };
      const map = (layer: GlyphRaster, r: Rect): void => drawMap(layer, r, p);
      swap(g, ARROW, showing.t, showing.from === "turn" ? arrow : map, showing.to === "turn" ? arrow : map, { axis: "y" });

      say("distance", leg >= ENDS.length ? "0 m" : `${Math.round(toTurn / 10) * 10} m`);
      say("street", nativeSlide(`${here.turn}${leg >= ENDS.length ? "" : ` · ${here.street}`}`, turn.t, 56));
      say("then", leg >= ENDS.length - 1 ? "" : `Then ${next.turn.toLowerCase()} · ${next.street}`, 1);
      say("trip", nativeBar(p, CELLS) + `  ${Math.round(p * 100)}%`);
      say("left", leg >= ENDS.length ? here.street : `${(remaining / 1000).toFixed(1)} km to ${STEPS[STEPS.length - 1].street}`, 1);
    }
  };
}
