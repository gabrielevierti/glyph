// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Panel — the whole display.
 *
 * Even Hub apps get 576×288 of the G2's panel. The custom firmware draws on
 * all of it: 640×480. Here the frame of the smaller area grows into the
 * larger, on the glasses — four lines whose ends are expressions — and the
 * labels arrive as one image each.
 */
import { E, SessionList, type CfwSession } from "../../src/cfw/index.js";
import type { GlyphFontSet } from "../../src/glyph/index.js";
import { H, W, levels, raster, type CfwScene } from "./kit.js";

export class CfwPanel implements CfwScene {
  private small = 0;
  private big = 0;
  constructor(private readonly session: CfwSession, private readonly font: GlyphFontSet | null) {}

  start(now: number): void {
    const g = raster(W, H, this.font);
    g.text("THE G2 PANEL", W / 2, 200, { size: 12, weight: 700, tracking: 2 }, 7, "center");
    g.text("640 × 480", W / 2, 222, { size: 46, weight: 800 }, 15, "center");
    g.text("16 levels of green", W / 2, 278, { size: 15, weight: 500 }, 9, "center");
    this.session.screen(levels(g));
    const a = raster(260, 20, this.font);
    a.text("EVEN HUB: 576 × 288", 0, 2, { size: 12, weight: 700, tracking: 1.2 }, 9);
    this.small = this.session.image("panel:small", levels(a), 260, 20);
    const b = raster(300, 20, this.font);
    b.text("CUSTOM FIRMWARE: 640 × 480", 0, 2, { size: 12, weight: 700, tracking: 1.2 }, 15);
    this.big = this.session.image("panel:big", levels(b), 300, 20);
    this.present(now);
  }

  input(): void {}

  private present(at: number): void {
    void at;
    const list = new SessionList();
    // The frame: from the Even Hub area to the whole panel, after a pause.
    const t = E.progress(900, 900).curve("inOutCubic");
    const x0 = t.lerp(32, 1).toInt(), y0 = t.lerp(96, 1).toInt(), x1 = t.lerp(607, 638).toInt(), y1 = t.lerp(383, 478).toInt();
    list.line(x0, y0, x1, y0, 15).line(x1, y0, x1, y1, 15).line(x1, y1, x0, y1, 15).line(x0, y1, x0, y0, 15);
    // The labels: the small one fades out by sliding under a clip, the big one in.
    list.image(this.small, 40, 104, {}, { clip: { x: E.i32(40), y: E.i32(104), width: E.progress(300, 600).lerp(260, 0).toInt(), height: E.i32(20) } });
    list.image(this.big, 12, 452, {}, { clip: { x: E.i32(12), y: E.i32(452), width: E.progress(400, 1700).lerp(0, 300).toInt(), height: E.i32(20) } });
    this.session.present(list);
  }
}
