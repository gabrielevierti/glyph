// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Music — motion that goes on by itself.
 *
 * It starts paused. A tap plays, and from then on the glasses run all of this
 * with nothing sent: an equaliser of sixteen bars, each a looping curve; the
 * title scrolling past in its window; the time bar creeping along. Another
 * tap pauses — one small list freezes everything where it is.
 */
import { icon, type GlyphFontSet } from "../../src/glyph/index.js";
import { E, SessionList, track, type CfwSession } from "../../src/cfw/index.js";
import { H, W, header, levels, raster, type CfwScene } from "./kit.js";

const ART = { x: 48, y: 120, size: 180 };
const TITLE = { x: 260, y: 128, width: 240, height: 34 };
const EQ = { x: 260, y: 196, width: 332, height: 110, bars: 16 };
const BAR = { x: 260, y: 352, width: 332, height: 6 };
const SONG = 214000, POSITION = 63000;
const LOOP = 2400, PLAY = 60000;
const TEXT = "Harbour Lights · The Evening Tide";

export class CfwMusic implements CfwScene {
  private title = 0;
  private titleWidth = 0;
  private playing = false;
  private since = 0;
  private position = POSITION;

  constructor(private readonly session: CfwSession, private readonly font: GlyphFontSet | null) {}

  start(now: number): void {
    const g = raster(W, H, this.font);
    header(g, "GLYPH", "Now playing");
    g.roundRect({ x: ART.x, y: ART.y, width: ART.size, height: ART.size }, 14, { stroke: 6, width: 2 });
    icon(g, "music", ART.x + ART.size / 2, ART.y + ART.size / 2, 84, 11, { width: 4 });
    g.rect({ x: BAR.x, y: BAR.y, width: BAR.width, height: BAR.height }, { stroke: 4, width: 1 });
    g.text("1:03", BAR.x, BAR.y + 14, { size: 12, weight: 600 }, 7);
    g.text("3:34", BAR.x + BAR.width, BAR.y + 14, { size: 12, weight: 600 }, 7, "right");
    icon(g, "skip-back", 330, 420, 22, 9); icon(g, "skip-forward", 522, 420, 22, 9);
    this.session.screen(levels(g));
    // The title, twice over, so a window can slide along it and wrap without a seam.
    // How wide the text is, found the sure way: drawn, then the last lit column.
    const probe = raster(1200, TITLE.height, this.font);
    probe.text(TEXT.trimEnd(), 0, 2, { size: 20, weight: 700 }, 15);
    const ink = levels(probe);
    let right = 0;
    for (let i = 0; i < ink.length; i++) if (ink[i] && i % 1200 > right) right = i % 1200;
    this.titleWidth = right + 40;
    const t = raster(this.titleWidth + TITLE.width, TITLE.height, this.font);
    t.text(TEXT.trimEnd(), 0, 2, { size: 20, weight: 700 }, 15);
    t.text(TEXT.trimEnd(), this.titleWidth, 2, { size: 20, weight: 700 }, 15);
    this.title = this.session.image("music:title", levels(t), this.titleWidth + TITLE.width, TITLE.height);
    this.since = now;
    this.present(now);
  }

  input(gesture: "up" | "down" | "tap", now: number): void {
    if (gesture !== "tap") return;
    const at = now + 90;
    if (this.playing) this.position += at - this.since;
    this.playing = !this.playing;
    this.since = at;
    this.present(at);
  }

  private present(at: number): void {
    void at;
    const list = new SessionList();
    const run = this.playing ? PLAY : 0;
    // The title: the window's x runs through the text and wraps.
    const sx = this.playing ? E.time(run).toFloat().mul(0.045).toInt().mod(this.titleWidth) : E.i32(0);
    list.copy(this.title, sx, 0, TITLE.width, TITLE.height, TITLE.x, TITLE.y);
    // The equaliser: each bar a looping curve, or still when paused.
    const step = EQ.width / EQ.bars;
    for (let i = 0; i < EQ.bars; i++) {
      const height = (ms: number): number => {
        const t = (ms / LOOP) * 2 * Math.PI;
        const v = 0.55 + 0.25 * Math.sin(t * (1 + (i % 3)) + i * 0.9) + 0.18 * Math.sin(t * (2 + (i % 4)) + i * 2.1);
        return Math.max(6, Math.min(EQ.height, v * EQ.height));
      };
      const h = this.playing ? track(height, run, { period: LOOP, tolerance: 0.6, pieces: 24 }) : E.i32(8);
      list.fill({ x: EQ.x + Math.round(i * step), y: E.i32(EQ.y + EQ.height).sub(h), width: Math.round(step) - 6, height: h }, i % 2 ? 11 : 13);
    }
    // The time bar: a minute of playing, in one straight piece.
    const start = (this.position / SONG) * BAR.width;
    const end = ((this.position + run) / SONG) * BAR.width;
    list.fill({ x: BAR.x, y: BAR.y, width: this.playing ? E.progress(run).lerp(start, end).toInt() : Math.round(start), height: BAR.height }, 13);
    // Play or pause, at the middle of the controls.
    const symbol = this.playing ? 0 : 1;
    list.roundRect(408, 398, 44, 44, { border: 15, radius: 22 });
    if (symbol === 0) { list.fill({ x: 422, y: 410, width: 5, height: 20 }, 15); list.fill({ x: 433, y: 410, width: 5, height: 20 }, 15); }
    else for (let k = 0; k < 18; k++) list.line(424 + k, 411 + Math.floor(k / 2), 424 + k, 429 - Math.floor(k / 2), 15);
    this.session.present(list);
  }
}
