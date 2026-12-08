// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Launcher — what Glyph can do on glasses with the custom firmware.
 *
 * Everything that is drawn is drawn once, on the phone, with Glyph: the
 * background, the gauge's dial, a tall strip with every row of the list, a
 * strip with every caption. Those go to the glasses once. After that a swipe
 * sends one small display list — a few hundred bytes — and the glasses do the
 * moving themselves, a frame every 11 ms:
 *
 *   - the focus box slides to the new row (`roundRect`, x/y on an outCubic);
 *   - the list scrolls when the focus leaves it (`copy` from the row strip,
 *     its source y on the same curve);
 *   - the caption rolls to the new one (`copy` from the caption strip, clipped);
 *   - the needle swings on a spring and settles (`line`, both ends tracked);
 *   - the level bar fills to the new value (`fill`, its width growing);
 *   - a tap sends a ripple across the focused row (a clip that opens and closes).
 *
 * A swipe that comes before the last one has finished picks the motion up
 * from where it is, with its speed: every motion value is Glyph's own, and a
 * list is rebuilt from them.
 */
import { GlyphRaster, Spring, Tween, ease, icon, type GlyphFontSet } from "../../src/glyph/index.js";
import { CfwSession, E, SessionList, track, tweenExpr, type Expr } from "../../src/cfw/index.js";
import type { CfwScene } from "./kit.js";

const W = 640, H = 480;
const ROW = 52, ROWS = 5;
const LIST = { x: 48, y: 108, width: 300, height: ROWS * ROW };
const CAPTION = { x: 392, y: 300, width: 220, height: 40 };
const GAUGE = { cx: 502, cy: 236, r: 84 };
const BAR = { x: 392, y: 356, width: 200, height: 10 };

const ITEMS = [
  { icon: "cloud-sun", title: "Weather", sub: "18° · light wind", level: 0.62 },
  { icon: "music", title: "Music", sub: "Harbour Lights", level: 0.35 },
  { icon: "navigation", title: "Navigate", sub: "1.9 km · 6 min", level: 0.8 },
  { icon: "heart-pulse", title: "Activity", sub: "8 420 steps", level: 0.55 },
  { icon: "message", title: "Messages", sub: "3 unread", level: 0.25 },
  { icon: "calendar", title: "Calendar", sub: "Standup 10:30", level: 0.9 },
  { icon: "timer", title: "Focus", sub: "25 min", level: 0.45 },
  { icon: "settings", title: "Settings", sub: "Brightness, input", level: 0.15 }
];

/** How long after the touch the new list is on the glasses: the touch reaching the phone, and one small message. (An estimate; see docs/CFW.md.) */
export const REACTION_MS = 90;

const levels = (g: GlyphRaster): Uint8Array => Uint8Array.from(g.toLevels());

export class CfwLauncher implements CfwScene {
  private focus = 0;
  private first = 0;
  /** Where the focus box is, in rows; where the list is scrolled, in pixels; which caption shows, in rows. */
  private readonly box = new Tween(0, 170, ease.outCubic);
  private readonly scroll = new Tween(0, 220, ease.outCubic);
  private readonly caption = new Tween(0, 200, ease.outCubic);
  private readonly bar = new Tween(ITEMS[0].level, 260, ease.outCubic);
  private readonly needle = new Spring(ITEMS[0].level, { response: 380, damping: 0.55 });
  private rowsId = 0;
  private captionsId = 0;
  private ripple: { at: number; row: number } | null = null;

  constructor(private readonly session: CfwSession, private readonly font: GlyphFontSet | null) {}

  /** Draw the art, send it, and present the first frame. */
  start(now: number): void {
    const g = this.raster(W, H);
    this.background(g);
    this.session.screen(levels(g));
    this.rowsId = this.session.image("rows", this.rows(), LIST.width, ITEMS.length * ROW);
    this.captionsId = this.session.image("captions", this.captions(), CAPTION.width, ITEMS.length * CAPTION.height);
    this.present(now);
  }

  /** A gesture, as the phone hears it at `now`; the glasses get the answer `REACTION_MS` later. */
  input(gesture: "up" | "down" | "tap", now: number): void {
    const at = now + REACTION_MS;
    if (gesture === "tap") this.ripple = { at, row: this.focus };
    else {
      const next = Math.max(0, Math.min(ITEMS.length - 1, this.focus + (gesture === "down" ? 1 : -1)));
      if (next === this.focus) return;
      this.focus = next;
      // Keep the focus inside the window, a row from its edge where there is one.
      if (this.focus > this.first + ROWS - 2) this.first = Math.min(ITEMS.length - ROWS, this.focus - ROWS + 2);
      if (this.focus < this.first + 1) this.first = Math.max(0, this.focus - 1);
      this.box.to(this.focus, at);
      this.scroll.to(this.first * ROW, at);
      this.caption.to(this.focus, at);
      this.bar.to(ITEMS[this.focus].level, at);
      this.needle.to(ITEMS[this.focus].level, at);
    }
    this.present(at);
  }

  /** Build the root list for the motion as it stands at `at`, and present it then. */
  private present(at: number): void {
    const list = new SessionList();
    const scroll = tweenExpr(this.scroll, at);
    // The list: a window onto the strip of rows.
    list.copy(this.rowsId, 0, scroll, LIST.width, LIST.height, LIST.x, LIST.y);
    // The focus box, where its row is, less the scroll — both moving.
    const rowY = motionRows(this.box, at, ROW);
    const boxY = rowY.sub(scroll).add(LIST.y + 2);
    list.roundRect(LIST.x - 6, boxY, LIST.width + 12, ROW - 4, { border: 15, radius: 12 }, { clip: { x: LIST.x - 8, y: LIST.y - 2, width: LIST.width + 16, height: LIST.height + 4 } });
    // A tap: a ripple across the row, opening from the left and closing to the right.
    if (this.ripple && this.ripple.row === this.focus) {
      const open = E.progress(180, this.ripple.at - at).curve("outQuad").lerp(0, LIST.width + 8).toInt();
      const close = E.progress(220, this.ripple.at - at + 200).curve("inQuad").lerp(0, LIST.width + 8).toInt();
      list.roundRect(LIST.x - 4, boxY.add(2), LIST.width + 8, ROW - 8, { fill: 4, radius: 10 }, {
        clip: { x: close.add(LIST.x - 4), y: E.i32(0), width: open.sub(close), height: E.i32(H) }
      });
    }
    // The caption: a 40 px window rolling through the strip of captions.
    const captionY = motionRows(this.caption, at, CAPTION.height);
    list.copy(this.captionsId, 0, captionY, CAPTION.width, CAPTION.height, CAPTION.x, CAPTION.y);
    // The level bar.
    list.fill({ x: BAR.x, y: BAR.y, width: scaled(this.bar, at, BAR.width), height: BAR.height }, 12);
    // The needle, on a spring: its tip and a point behind the hub, tracked.
    const swing = (value: number): number => Math.PI * (1 - value);
    const tip = (ms: number, axis: "x" | "y", radius: number): number => {
      const angle = swing(this.needle.valueAt(at + ms));
      return axis === "x" ? GAUGE.cx + radius * Math.cos(angle) : GAUGE.cy - radius * Math.sin(angle);
    };
    const settle = 1500;
    const x1 = track((ms) => tip(ms, "x", GAUGE.r - 12), settle), y1 = track((ms) => tip(ms, "y", GAUGE.r - 12), settle);
    const x0 = track((ms) => tip(ms, "x", -10), settle), y0 = track((ms) => tip(ms, "y", -10), settle);
    list.line(x0, y0, x1, y1, 15);
    list.line(x0.add(1), y0, x1.add(1), y1, 15);
    list.roundRect(GAUGE.cx - 5, GAUGE.cy - 5, 10, 10, { fill: 15, radius: 5 });
    this.session.present(list);
  }

  // ── the art ────────────────────────────────────────────────────────────────

  private raster(width: number, height: number): GlyphRaster {
    const g = new GlyphRaster({ width, height });
    if (this.font) g.useFont(this.font, "auto");
    g.clear(0);
    return g;
  }

  private background(g: GlyphRaster): void {
    g.text("GLYPH", 48, 40, { size: 11, weight: 700, tracking: 1.4 }, 6);
    g.text("Apps", 48, 60, { size: 22, weight: 700 }, 15);
    g.text("10:42", 592, 44, { size: 15, weight: 600 }, 9, "right");
    g.line(48, 92, 592, 92, { stroke: 3, width: 1 });
    // The dial: a half circle of ticks, drawn once.
    g.arc(GAUGE.cx, GAUGE.cy, GAUGE.r, Math.PI, 2 * Math.PI, { stroke: 5, width: 2 });
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (1 - i / 10);
      const inner = GAUGE.r - (i % 5 === 0 ? 14 : 8);
      g.line(GAUGE.cx + inner * Math.cos(a), GAUGE.cy - inner * Math.sin(a), GAUGE.cx + GAUGE.r * Math.cos(a), GAUGE.cy - GAUGE.r * Math.sin(a), { stroke: i % 5 === 0 ? 11 : 6, width: 2 });
    }
    g.text("LEVEL", 392, 128, { size: 10, weight: 700, tracking: 1.1 }, 6);
    g.rect({ x: BAR.x, y: BAR.y, width: BAR.width, height: BAR.height }, { stroke: 4, width: 1 });
    g.text("↓↑ move · tap open", 48, 416, { size: 12, weight: 500 }, 6);
  }

  private rows(): Uint8Array {
    const g = this.raster(LIST.width, ITEMS.length * ROW);
    ITEMS.forEach((item, i) => {
      const y = i * ROW;
      icon(g, item.icon, 26, y + ROW / 2, 22, 13);
      g.text(item.title, 54, y + 9, { size: 17, weight: 700 }, 15);
      g.text(item.sub, 54, y + 29, { size: 12, weight: 500 }, 7);
    });
    return levels(g);
  }

  private captions(): Uint8Array {
    const g = this.raster(CAPTION.width, ITEMS.length * CAPTION.height);
    ITEMS.forEach((item, i) => {
      g.text(item.title.toUpperCase(), 0, i * CAPTION.height + 6, { size: 11, weight: 700, tracking: 1.2 }, 8);
      g.text(`${Math.round(item.level * 100)} %`, 0, i * CAPTION.height + 19, { size: 15, weight: 700 }, 15);
    });
    return levels(g);
  }
}

/** A tween counted in rows, as pixels: exact when it is on a built-in curve. */
function motionRows(tween: Tween, at: number, size: number): Expr {
  const plan = tween.plan();
  const scaled = new Tween(plan.from * size, plan.duration, plan.easing);
  if (plan.from !== plan.to && Number.isFinite(plan.startedAt)) scaled.to(plan.to * size, plan.startedAt);
  else scaled.set(plan.to * size);
  // `to` measures from the start of the run, so this replays the run exactly.
  return tweenExpr(scaled, at);
}

/** A 0..1 tween as pixels of `size`. */
function scaled(tween: Tween, at: number, size: number): Expr {
  return motionRows(tween, at, size);
}
