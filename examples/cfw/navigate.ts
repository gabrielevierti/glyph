// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Navigate — a turn coming up, with almost nothing sent.
 *
 * - The distance is three wheels of digits, each a window onto a strip of
 *   0–9 drawn once. Every second the phone sends the new distance; the wheels
 *   roll to it on the glasses.
 * - The bar to the turn and the dot on the map move continuously, for the
 *   whole approach, from a single list: straight pieces of time.
 * - At the turn the arrow slides out and the next one slides in.
 */
import { icon, type GlyphFontSet } from "../../src/glyph/index.js";
import { E, SessionList, track, type CfwSession } from "../../src/cfw/index.js";
import { H, W, header, levels, raster, type CfwScene } from "./kit.js";

const DIGIT = { width: 34, height: 43 };
const WHEELS = { x: 300, y: 150 };
const MAP = { x: 300, y: 300, width: 292, height: 120 };
const BAR = { x: 300, y: 250, width: 292, height: 8 };
const ARROW = { x: 72, y: 130, size: 150 };
const APPROACH = 7000;
/** The route on the little map, in its own pixels. */
const ROUTE: Array<[number, number]> = [[12, 100], [80, 96], [130, 60], [200, 54], [270, 20]];

export class CfwNavigate implements CfwScene {
  private digits = 0;
  private arrows = 0;
  private dot = 0;
  private startedAt = 0;
  private distance = 350;
  private shown = 350;
  private turned = false;
  private turnAt = Infinity;

  constructor(private readonly session: CfwSession, private readonly font: GlyphFontSet | null) {}

  start(now: number): void {
    const g = raster(W, H, this.font);
    header(g, "GLYPH", "Navigate");
    g.text("IN", WHEELS.x, 128, { size: 11, weight: 700, tracking: 1.2 }, 6);
    g.text("m", WHEELS.x + 3 * DIGIT.width + 8, WHEELS.y + 12, { size: 24, weight: 700 }, 9);
    g.text("then Via Garibaldi", WHEELS.x, 232 - 4, { size: 14, weight: 500 }, 8);
    g.rect({ x: BAR.x, y: BAR.y, width: BAR.width, height: BAR.height }, { stroke: 4, width: 1 });
    g.roundRect({ x: MAP.x, y: MAP.y, width: MAP.width, height: MAP.height }, 10, { stroke: 4, width: 1 });
    for (let i = 0; i + 1 < ROUTE.length; i++) {
      g.line(MAP.x + ROUTE[i][0], MAP.y + ROUTE[i][1], MAP.x + ROUTE[i + 1][0], MAP.y + ROUTE[i + 1][1], { stroke: 8, width: 3 });
    }
    g.text("2 min · 1.9 km", 48, 430, { size: 13, weight: 500 }, 7);
    this.session.screen(levels(g));
    // A strip of digits, 0 to 9 and 0 again, so a wheel can roll from 9 over to 0.
    const d = raster(DIGIT.width, DIGIT.height * 11, this.font);
    for (let i = 0; i <= 10; i++) d.text(String(i % 10), DIGIT.width / 2, i * DIGIT.height + 2, { size: 40, weight: 800 }, 15, "center");
    this.digits = this.session.image("nav:digits", levels(d), DIGIT.width, DIGIT.height * 11);
    const a = raster(ARROW.size, ARROW.size * 2, this.font);
    icon(a, "arrow-up-right", ARROW.size / 2, ARROW.size / 2, ARROW.size - 20, 15, { width: 9 });
    icon(a, "arrow-up", ARROW.size / 2, ARROW.size * 1.5, ARROW.size - 20, 15, { width: 9 });
    this.arrows = this.session.image("nav:arrows", levels(a), ARROW.size, ARROW.size * 2);
    const p = raster(12, 12, this.font);
    p.circle(6, 6, 5, { fill: 15 });
    this.dot = this.session.image("nav:dot", levels(p), 12, 12);
    this.startedAt = now;
    this.present(now);
  }

  /** The phone's own clock: every second, the new distance; at the turn, the next arrow. */
  tick(now: number): void {
    const gone = now - this.startedAt;
    if (!this.turned && gone >= APPROACH) { this.turned = true; this.turnAt = now; this.distance = 900; this.present(now); return; }
    // The phone hears a new position once a second, as from GPS.
    const next = this.turned ? 900 : Math.max(0, Math.round(350 * (1 - Math.floor(gone / 1000) * 1000 / APPROACH)));
    if (next !== this.distance) { this.distance = next; this.present(now); }
  }

  input(): void {}

  private present(at: number): void {
    const list = new SessionList();
    const elapsed = at - this.startedAt;
    // The wheels: hundreds, tens, ones — each rolls from what it showed to the new digit.
    const from = String(this.shown).padStart(3, "0"), to = String(this.distance).padStart(3, "0");
    for (let i = 0; i < 3; i++) {
      const a = Number(from[i]), b = Number(to[i]);
      // Downward counts roll back; 0 after 9 is the strip's last cell.
      const start = a * DIGIT.height, end = b * DIGIT.height;
      const y = a === b ? E.i32(end) : E.progress(260).curve("outCubic").lerp(start, end).toInt();
      list.copy(this.digits, 0, y, DIGIT.width, DIGIT.height, WHEELS.x + i * DIGIT.width, WHEELS.y);
    }
    this.shown = this.distance;
    // The bar and the dot: the rest of the approach, continuous, in one go.
    const left = Math.max(0, APPROACH - elapsed);
    if (!this.turned) {
      const done = elapsed / APPROACH;
      list.fill({ x: BAR.x, y: BAR.y, width: E.progress(left).lerp(done * BAR.width, BAR.width).toInt(), height: BAR.height }, 12);
      const along = (ms: number): [number, number] => point(Math.min(1, (elapsed + ms) / APPROACH));
      list.image(this.dot, track((ms) => MAP.x + along(ms)[0] - 6, left), track((ms) => MAP.y + along(ms)[1] - 6, left), { transparent: true });
    } else {
      list.image(this.dot, MAP.x + ROUTE[ROUTE.length - 1][0] - 6, MAP.y + ROUTE[ROUTE.length - 1][1] - 6, { transparent: true });
    }
    // The arrow: the turn's, until the turn; then it slides up and away, and the next comes up under it.
    const slide = this.turned ? E.progress(420, this.turnAt - at).curve("inOutCubic").lerp(0, ARROW.size).toInt() : E.i32(0);
    list.copy(this.arrows, 0, slide, ARROW.size, ARROW.size, ARROW.x, ARROW.y);
    this.session.present(list);
  }
}

/** A point `t` of the way along the route. */
function point(t: number): [number, number] {
  const lengths = ROUTE.slice(1).map((p, i) => Math.hypot(p[0] - ROUTE[i][0], p[1] - ROUTE[i][1]));
  let d = t * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (d <= lengths[i] || i === lengths.length - 1) {
      const k = Math.min(1, d / lengths[i]);
      return [ROUTE[i][0] + (ROUTE[i + 1][0] - ROUTE[i][0]) * k, ROUTE[i][1] + (ROUTE[i + 1][1] - ROUTE[i][1]) * k];
    }
    d -= lengths[i];
  }
  return ROUTE[ROUTE.length - 1];
}
