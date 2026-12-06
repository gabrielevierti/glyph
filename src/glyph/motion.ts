/**
 * Motion: the things that move.
 *
 * Components in Glyph are plain functions of a rect, and that turns out to be
 * most of what animation needs. A component that can draw itself in any box
 * can draw itself in the box halfway between two others; one that can be
 * called at all can be called inside a clip, a group or an offset. So nothing
 * here is an "animated version" of a component. These are wrappers: hand them
 * a progress from 0 to 1 and the ordinary draw calls.
 *
 * Every one of them is exact at its ends. At 0 and at 1 they blend nothing and
 * call your draw function directly, so a finished animation leaves precisely
 * the pixels a screen that never animated would have — and a tile that has
 * stopped changing stops being sent.
 *
 * Progress comes from `animate.ts`: a `Tween`, a `Spring`, a `StateTransition`,
 * `stagger()`. Reading one of those during a paint is also what keeps the app
 * painting until the motion is over.
 */
import { panel, type PanelOptions } from "./components.js";
import { ease, interval, type Easing } from "./animate.js";
import { lerpCorners, lerpRect, snap } from "./geometry.js";
import { fadeGray } from "./gray.js";
import { iconPath, type GlyphIconName } from "./icons.js";
import { GlyphPath } from "./path.js";
import { morphPath, trimPath, type TrimOptions } from "./shape.js";
import { prepare } from "./text.js";
import { gray as G, type as T } from "./theme.js";
import { count, finite, unit } from "./util.js";
import type { GlyphRaster } from "./raster.js";
import type { Blend, Corners, Gray, HAlign, Paint, Rect, TextStyle, VAlign } from "./types.js";

// ─────────────────────────────────────────────────────────────────────────────
// One component turning into another
// ─────────────────────────────────────────────────────────────────────────────

/**
 * How content copes with a box that is not its own size.
 *
 * `reflow` — it is drawn into the in-between box and lays itself out again.
 *            Right for anything that is mostly layout: bars, rows, rings.
 * `crop`   — it is drawn at its own size and the box uncovers it. Right for
 *            text, which should not re-wrap on every frame.
 * `scale`  — it is drawn once at its own size and the picture is stretched.
 *            Right for artwork, icons and photographs.
 */
export type MorphFit = "reflow" | "crop" | "scale";

/** One end of a morph: a component, and the box it lives in when it is the only thing showing. */
export interface MorphEnd {
  rect: Rect;
  /** Draw the component into `r` — which, part-way through, is not `rect`. */
  draw: (g: GlyphRaster, r: Rect) => void;
  /** Corner radius of its outline, so the box can round itself to match on the way. */
  radius?: Corners;
  /** What the content does with a box that is not its size. Default `reflow`. */
  fit?: MorphFit;
  /**
   * For `crop`: the point of the content that stays fixed to the same point of
   * the box. 0,0 pins the top-left corner (the default); 0.5,0.5 the centre.
   */
  anchor?: { x: number; y: number };
}

export interface MorphOptions {
  /**
   * Have the morph draw the box itself, as a `panel`, and treat both ends as
   * content only. The outline then stays crisp and continuous all the way
   * across instead of being two outlines cross-fading. `true` for a plain
   * panel, or panel options.
   */
  container?: boolean | PanelOptions;
  /**
   * Clear what is underneath the box. While it is moving the box is cleared by
   * default, because it passes over things; pass `true` to clear it at rest as
   * well, or `false` never to.
   */
  knockout?: boolean;
  /**
   * The stretch of the journey, as `[begin, end]` within 0..1, over which one
   * content gives way to the other. Before it only the first is drawn, after
   * it only the second, and across it the two always add up to full strength —
   * so an outline both of them draw never dims on the way. Default [0.15, 0.6]:
   * early, because the new content is the one that suits the box it is becoming.
   */
  fade?: readonly [number, number];
}

function drawEnd(g: GlyphRaster, end: MorphEnd, box: Rect, alpha: number, blend: Blend): void {
  if (alpha <= 0) return;
  const fit = end.fit ?? "reflow";
  if (fit === "scale") {
    g.withLayer((layer) => end.draw(layer, end.rect), (layer) => g.drawRasterRect(layer, end.rect, box, alpha, blend));
    return;
  }
  const r = fit === "reflow" ? box : {
    // Whole pixels: content that slides by fractions goes soft.
    x: Math.round(box.x + (box.width - end.rect.width) * (end.anchor?.x ?? 0)),
    y: Math.round(box.y + (box.height - end.rect.height) * (end.anchor?.y ?? 0)),
    width: end.rect.width,
    height: end.rect.height
  };
  g.group(alpha, (layer) => end.draw(layer, r), blend);
}

/**
 * One component turning into another: a pill into a card, a button into a
 * dialog, a list row into the screen it opens.
 *
 * The box travels from one rect to the other, rounding its corners to match on
 * the way, while the first component fades out of it and the second fades in.
 * Neither component knows — each is simply asked to draw in a box. Returns the
 * box as it is at `t`, so other things can be placed against it.
 */
export function morph(g: GlyphRaster, t: number, from: MorphEnd, to: MorphEnd, opts: MorphOptions = {}): Rect {
  const k = unit(t);
  const container = (box: Rect, radius: Corners): void => {
    if (opts.container) panel(g, box, { ...(opts.container === true ? {} : opts.container), radius });
  };

  if (k <= 0 || k >= 1) {
    const end = k <= 0 ? from : to;
    if (opts.knockout === true) g.roundRect(end.rect, end.radius ?? 0, { fill: G.off });
    container(end.rect, end.radius ?? 0);
    g.scoped((layer) => end.draw(layer, end.rect));
    return end.rect;
  }

  const box = snap(lerpRect(from.rect, to.rect, k));
  // A canvas refuses a negative corner radius outright, so none gets that far.
  const radius = lerpCorners(from.radius ?? 0, to.radius ?? 0, k)
    .map((corner) => Math.max(0, finite(corner))) as [number, number, number, number];
  if (opts.knockout !== false) g.roundRect(box, radius, { fill: G.off });
  container(box, radius);
  const mix = interval(k, opts.fade?.[0] ?? 0.15, opts.fade?.[1] ?? 0.6);
  g.scoped((layer) => {
    layer.clipRound(box, radius);
    // The second is added to the first rather than laid over it: light on
    // light, which is what keeps the two summing to one.
    drawEnd(layer, from, box, 1 - mix, "over");
    drawEnd(layer, to, box, mix, mix >= 1 ? "over" : "add");
  });
  return box;
}

// ─────────────────────────────────────────────────────────────────────────────
// Arriving, leaving, changing places
// ─────────────────────────────────────────────────────────────────────────────

/**
 * How something arrives.
 *
 * `fade`             — it brightens in place.
 * `rise` / `drop`    — it fades in while settling up, or down, into place.
 * `left` / `right`   — it fades in while sliding in from that side.
 * `scale`            — it fades in while growing the last few percent.
 * `wipe`             — an edge sweeps across and uncovers it. No blending at
 *                      all, so it is the cheapest and the crispest.
 * `iris`             — a circle opens from its centre.
 * `unfold`           — it opens out from its own middle line.
 */
export type AppearEffect = "fade" | "rise" | "drop" | "left" | "right" | "scale" | "wipe" | "iris" | "unfold";

export interface AppearOptions {
  effect?: AppearEffect;
  /** How far a sliding effect travels, in pixels. Default 10. */
  distance?: number;
  /** For `wipe`: the side the edge starts from. Default `left`. */
  from?: "left" | "right" | "top" | "bottom";
}

/**
 * Bring anything on, or take it off. `t` is 0 for absent and 1 for fully
 * there; run it backwards and the same effect is an exit. `r` is the area the
 * thing occupies, which is what the effect is measured against.
 *
 *   appear(g, box, stagger(i, age), (g) => listRow(g, box, item));
 */
export function appear(
  g: GlyphRaster, r: Rect, t: number, draw: (g: GlyphRaster) => void, opts: AppearOptions = {}
): void {
  const k = unit(t);
  if (k <= 0) return;
  if (k >= 1) { g.scoped((layer) => draw(layer)); return; }

  const effect = opts.effect ?? "rise";
  const travel = Math.round((1 - k) * finite(opts.distance, 10));
  const bleed = 4;                       // focus rings and strokes stand a little outside their box

  switch (effect) {
    case "fade":
      g.group(k, draw);
      return;
    case "rise":
    case "drop":
    case "left":
    case "right": {
      const dx = effect === "left" ? -travel : effect === "right" ? travel : 0;
      const dy = effect === "rise" ? travel : effect === "drop" ? -travel : 0;
      g.group(k, (layer) => { layer.translate(dx, dy); draw(layer); });
      return;
    }
    case "scale": {
      const from = { x: r.x - bleed, y: r.y - bleed, width: r.width + bleed * 2, height: r.height + bleed * 2 };
      const s = 0.86 + 0.14 * k;
      const to = {
        x: from.x + (from.width * (1 - s)) / 2, y: from.y + (from.height * (1 - s)) / 2,
        width: from.width * s, height: from.height * s
      };
      g.withLayer(draw, (layer) => g.drawRasterRect(layer, from, to, k));
      return;
    }
    case "wipe": {
      const side = opts.from ?? "left";
      const w = (r.width + bleed * 2) * k, h = (r.height + bleed * 2) * k;
      const clip = side === "left" ? { x: r.x - bleed, y: r.y - bleed, width: w, height: r.height + bleed * 2 }
        : side === "right" ? { x: r.x + r.width + bleed - w, y: r.y - bleed, width: w, height: r.height + bleed * 2 }
          : side === "top" ? { x: r.x - bleed, y: r.y - bleed, width: r.width + bleed * 2, height: h }
            : { x: r.x - bleed, y: r.y + r.height + bleed - h, width: r.width + bleed * 2, height: h };
      g.scoped((layer) => { layer.clipRect(clip); draw(layer); });
      return;
    }
    case "iris":
      g.scoped((layer) => {
        layer.clipCircle(r.x + r.width / 2, r.y + r.height / 2, (Math.hypot(r.width, r.height) / 2 + bleed) * k);
        draw(layer);
      });
      return;
    case "unfold": {
      const h = (r.height + bleed * 2) * k;
      g.scoped((layer) => {
        layer.clipRect({ x: r.x - bleed, y: r.y + r.height / 2 - h / 2, width: r.width + bleed * 2, height: h });
        draw(layer);
      });
      return;
    }
  }
}

export interface SwapOptions {
  /** `slide` pushes the old content out as the new comes in; `fade` goes through empty. Default `slide`. */
  effect?: "slide" | "fade";
  /** 1 moves things toward the start of the axis (forwards), -1 the other way. */
  direction?: number;
  axis?: "x" | "y";
}

/**
 * Replace what is in a box with something else — the body under a tab bar, a
 * value that has changed, one step of a wizard for the next. Both are drawn
 * into the same rect; nothing escapes it.
 */
export function swap(
  g: GlyphRaster, r: Rect, t: number,
  from: (g: GlyphRaster, r: Rect) => void, to: (g: GlyphRaster, r: Rect) => void,
  opts: SwapOptions = {}
): void {
  const k = unit(t);
  if (k <= 0) { g.scoped((layer) => from(layer, r)); return; }
  if (k >= 1) { g.scoped((layer) => to(layer, r)); return; }

  if (opts.effect === "fade") {
    g.group(1 - interval(k, 0, 0.5), (layer) => from(layer, r));
    g.group(interval(k, 0.5, 1), (layer) => to(layer, r));
    return;
  }
  const dir = finite(opts.direction, 1) < 0 ? -1 : 1;
  const vertical = opts.axis === "y";
  const span = vertical ? r.height : r.width;
  const moved = Math.round(span * k);
  const at = (offset: number): Rect =>
    (vertical ? { ...r, y: r.y + offset } : { ...r, x: r.x + offset });
  g.scoped((layer) => {
    layer.clipRect(r);
    from(layer, at(-dir * moved));
    to(layer, at(dir * (span - moved)));
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Lines and shapes
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Stroke a path as though it were being drawn: `t` of its length, 0..1. Route
 * lines, chart lines, ticks, signatures — anything that reads better arriving
 * than appearing.
 */
export function drawOn(
  g: GlyphRaster, path: GlyphPath, t: number, x = 0, y = 0, scale = 1,
  paint: Paint = {}, opts: TrimOptions = {}
): void {
  const k = unit(t);
  if (k <= 0) return;
  g.path(trimPath(path, 0, k, opts), x, y, scale, {
    stroke: 15, width: 1.5, cap: "round", join: "round", fill: undefined, ...paint
  });
}

/** An icon that draws itself, stroke by stroke. Centred on (cx, cy) like `icon`. */
export function iconDrawOn(
  g: GlyphRaster, name: GlyphIconName, t: number, cx: number, cy: number,
  size = 24, gray: Gray = 15, paint: Paint = {}
): void {
  const path = iconPath(name);
  if (!path) return;
  const s = finite(size, 24);
  drawOn(g, path, t, cx - s / 2, cy - s / 2, s / 24, {
    stroke: gray, width: Math.max(1, Math.min(2.6, s / 11)), ...paint
  });
}

/**
 * One icon turning into another: play into pause, a menu into a cross, an
 * arrow into a tick. Strokes split and merge where the two have different
 * numbers of them. At 0 and 1 this is exactly `icon()`.
 */
export function iconMorph(
  g: GlyphRaster, from: GlyphIconName, to: GlyphIconName, t: number,
  cx: number, cy: number, size = 24, gray: Gray = 15, paint: Paint = {}
): void {
  const a = iconPath(from);
  const b = iconPath(to);
  const path = a && b ? morphPath(a, b, unit(t)) : unit(t) < 0.5 ? a : b;
  if (!path) return;
  const s = finite(size, 24);
  g.path(path, cx - s / 2, cy - s / 2, s / 24, {
    stroke: gray, width: Math.max(1, Math.min(2.6, s / 11)), cap: "round", join: "round", fill: undefined, ...paint
  });
}

/**
 * Rings spreading from a point and fading as they go — the acknowledgement a
 * tap gets when there is no glass under a finger to feel it land. Draws
 * nothing at 0 and nothing at 1.
 */
export function ripple(
  g: GlyphRaster, cx: number, cy: number, radius: number, t: number,
  opts: { rings?: number; gray?: Gray; width?: number } = {}
): void {
  const k = unit(t);
  if (k <= 0 || k >= 1) return;
  const rings = count(opts.rings, 2, 1, 6);
  const lag = rings > 1 ? 0.3 / (rings - 1) : 0;
  for (let i = 0; i < rings; i++) {
    const local = interval(k, i * lag, i * lag + 0.7);
    if (local <= 0) continue;
    const level = fadeGray(opts.gray ?? G.max, 1 - local);
    if (level <= 0) continue;
    g.circle(cx, cy, Math.max(0, finite(radius)) * ease.outCubic(local), { stroke: level, width: opts.width ?? 1.5 });
  }
}

const TICK = new GlyphPath().moveTo(-0.26, 0.02).lineTo(-0.07, 0.21).lineTo(0.28, -0.19);

/**
 * "Done", drawn: a ring closes, then a tick is written inside it. `size` is
 * the diameter. Complete at 1, where it stays.
 */
export function successMark(
  g: GlyphRaster, cx: number, cy: number, size: number, t: number,
  opts: { gray?: Gray; width?: number } = {}
): void {
  const k = unit(t);
  const d = Math.max(0, finite(size));
  if (k <= 0 || d <= 0) return;
  const gray = opts.gray ?? G.max;
  const width = opts.width ?? Math.max(1.5, d / 14);
  const ring = interval(k, 0, 0.6, ease.move);
  g.arc(cx, cy, Math.max(0, d / 2 - width / 2), -Math.PI / 2, -Math.PI / 2 + ring * Math.PI * 2, {
    stroke: gray, width, cap: "round"
  });
  drawOn(g, TICK, interval(k, 0.45, 1, ease.outCubic), cx, cy, d, { stroke: gray, width });
}

// ─────────────────────────────────────────────────────────────────────────────
// Text and numbers
// ─────────────────────────────────────────────────────────────────────────────

export interface MorphTextOptions {
  /** How far a changing character travels, in pixels. Default: the height of a capital. */
  roll?: number;
  /** 1: new characters come up from below, as a count going up. -1: down from above. */
  direction?: 1 | -1;
  /** Share of the time spent setting characters off one after another, 0..1. Default 0.35. */
  stagger?: number;
}

/**
 * One line of text turning into another. Characters the two have in common
 * stay where they are; each one that differs rolls out as its replacement
 * rolls in, left to right, like a departure board.
 *
 * Takes the same position and alignment arguments as `raster.text()`, and at
 * 0 and 1 it *is* `raster.text()`. Right-aligned text is matched from its
 * right-hand end, so "9" becoming "10" keeps its units in place.
 */
export function morphText(
  g: GlyphRaster, from: string, to: string, t: number, x: number, y: number,
  style: TextStyle = {}, gray: Gray = 15, hAlign: HAlign = "left", vAlign: VAlign = "top",
  opts: MorphTextOptions = {}
): void {
  const k = unit(t);
  if (k <= 0) { g.text(from, x, y, style, gray, hAlign, vAlign); return; }
  if (k >= 1) { g.text(to, x, y, style, gray, hAlign, vAlign); return; }

  const tracking = style.tracking ?? 0;
  const layout = (text: string): { chars: string[]; xs: number[]; start: number; end: number } => {
    const chars = [...prepare(text, style)];
    const widths = chars.map((ch) => g.measure(ch, style));
    const total = widths.reduce((sum, w) => sum + w, 0) + tracking * Math.max(0, chars.length - 1);
    const start = hAlign === "left" ? x : hAlign === "right" ? x - total : x - total / 2;
    let cursor = start;
    const xs = widths.map((w) => { const at = cursor; cursor += w + tracking; return at; });
    return { chars, xs, start, end: start + total };
  };
  const a = layout(from);
  const b = layout(to);

  // Slots are counted from the end the text is anchored to.
  const slots = Math.max(a.chars.length, b.chars.length);
  const fromEnd = hAlign === "right";
  const slot = (side: typeof a, i: number): { ch: string | undefined; x: number } => {
    const index = fromEnd ? i - (slots - side.chars.length) : i;
    if (index < 0) return { ch: undefined, x: side.start };
    if (index >= side.chars.length) return { ch: undefined, x: side.end };
    return { ch: side.chars[index], x: side.xs[index] };
  };

  // The window the characters roll through is measured from where the ink
  // is, not from the line box: room above for ascenders, below for descenders.
  const cap = g.capHeight(style);
  const baseline = y + g.baselineOffset(style, vAlign);
  const roll = finite(opts.roll, cap);
  const dir = opts.direction === -1 ? -1 : 1;
  const spread = unit(opts.stagger ?? 0.35);
  let changing = 0;
  for (let i = 0; i < slots; i++) if (slot(a, i).ch !== slot(b, i).ch) changing++;
  const lag = changing > 1 ? spread / (changing - 1) : 0;

  const top = baseline - cap * 1.4;
  const left = Math.min(a.start, b.start) - 2;
  const right = Math.max(a.end, b.end) + 2;

  g.scoped((layer) => {
    layer.clipRect({ x: left, y: top, width: right - left, height: cap * 1.9 });
    let order = 0;
    for (let i = 0; i < slots; i++) {
      const p = slot(a, i);
      const q = slot(b, i);
      const at = Math.round(p.x + (q.x - p.x) * k);
      if (p.ch === q.ch) {
        if (p.ch !== undefined) layer.text(p.ch, at, y, style, gray, "left", vAlign);
        continue;
      }
      const local = interval(k, order * lag, order * lag + (1 - spread));
      order++;
      const out = interval(local, 0, 0.55, ease.inCubic);
      const arrive = interval(local, 0.45, 1, ease.outCubic);
      const leaving = fadeGray(gray, 1 - out);
      const arriving = fadeGray(gray, arrive);
      if (p.ch !== undefined && leaving > 0) {
        layer.text(p.ch, at, y - dir * Math.round(roll * out), style, leaving, "left", vAlign);
      }
      if (q.ch !== undefined && arriving > 0) {
        layer.text(q.ch, at, y + dir * Math.round(roll * (1 - arrive)), style, arriving, "left", vAlign);
      }
    }
  });
}

export interface OdometerOptions {
  style?: TextStyle;
  gray?: Gray;
  /** Digits after the decimal point. Default 0. */
  decimals?: number;
  /** Always show at least this many digits before the point, padded with zeros, so the width never changes. */
  digits?: number;
  align?: HAlign;
}

/**
 * A number on wheels, like a mileage counter. Give it a value that is itself
 * being animated — a tween from the old figure to the new — and the last digit
 * turns continuously while each one above it turns only as the wheel below
 * rolls over from nine.
 *
 * Stateless like everything else: the position of every wheel follows from the
 * value alone. Returns the width used.
 */
export function odometer(g: GlyphRaster, r: Rect, value: number, opts: OdometerOptions = {}): number {
  const style = opts.style ?? T.numeralLg;
  const gray = opts.gray ?? G.max;
  const decimals = count(opts.decimals, 0, 0, 6);
  const minDigits = count(opts.digits, 1, 1, 12);
  const v = finite(value);
  const scaled = Math.min(Math.abs(v) * 10 ** decimals, 1e15);      // in units of the last wheel
  const whole = Math.floor(scaled + 1e-9);
  const part = Math.max(0, Math.min(1, scaled - whole));

  let cell = 0;
  for (const digit of "0123456789") cell = Math.max(cell, g.measure(digit, style));
  const dotWidth = decimals > 0 ? g.measure(".", style) : 0;
  const signWidth = v < 0 ? g.measure("-", style) : 0;

  // One wheel more than the figure needs, in case a carry is rolling into it.
  const figures = Math.max(minDigits, String(Math.floor(whole / 10 ** decimals)).length);
  const wheels: Array<{ digit: number; carry: number; width: number; blank: boolean; place: number }> = [];
  for (let place = figures + decimals; place >= 0; place--) {
    const power = 10 ** place;
    const digit = Math.floor(whole / power) % 10;
    // A wheel turns only while everything below it is rolling over from nines.
    const carry = place === 0 ? part : whole % power === power - 1 ? part : 0;
    const padded = place < decimals + minDigits;
    const leading = !padded && Math.floor(whole / power) === 0;
    if (leading && carry <= 0) continue;                          // an unused wheel takes no room
    wheels.push({ digit, carry, blank: leading, width: leading ? cell * carry : cell, place });
  }

  const total = signWidth + dotWidth + wheels.reduce((sum, w) => sum + w.width, 0);
  const align = opts.align ?? "left";
  let x = align === "left" ? r.x : align === "right" ? r.x + r.width - total : r.x + (r.width - total) / 2;

  // Centred on the digits themselves, not on their line box, and each wheel
  // shows a window one digit and a margin tall.
  const cap = g.capHeight(style);
  const baseline = Math.round(r.y + r.height / 2 + cap / 2);
  const y = baseline - g.baselineOffset(style, "top");
  const pitch = Math.round(cap * 1.6);
  const window = { y: baseline - cap - (pitch - cap) / 2, height: pitch };

  if (signWidth > 0) { g.text("-", x, y, style, gray, "left", "top"); x += signWidth; }
  for (const wheel of wheels) {
    if (wheel.width > 0) {
      const left = x;
      g.scoped((layer) => {
        layer.clipRect({ x: left, y: window.y, width: wheel.width, height: window.height });
        const cx = left + wheel.width / 2;
        const shift = Math.round(wheel.carry * pitch);
        // The digit on its way out dims a little, so two half-digits never read as one.
        if (!wheel.blank) {
          layer.text(String(wheel.digit), cx, y - shift, style, fadeGray(gray, 1 - wheel.carry * 0.6), "center", "top");
        }
        if (wheel.carry > 0) {
          layer.text(String((wheel.digit + 1) % 10), cx, y - shift + pitch, style, fadeGray(gray, 0.4 + wheel.carry * 0.6), "center", "top");
        }
      });
      x += wheel.width;
    }
    if (wheel.place === decimals && decimals > 0) {
      g.text(".", x, y, style, gray, "left", "top");
      x += dotWidth;
    }
  }
  return total;
}

// ─────────────────────────────────────────────────────────────────────────────
// Screen transitions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * How one screen gives way to the next.
 *
 * `none`     — a cut.
 * `slide`    — both move together, the new one pushing the old one out.
 * `cover`    — the new one slides in over the old, which stays put.
 * `reveal`   — the old one slides away and the new one is underneath.
 * `fade`     — a cross-fade.
 * `zoom`     — the old one grows past you as the new one comes up to size.
 * `wipe`     — an edge sweeps across. Only the tiles the edge is crossing
 *              change, so it is the cheapest to send.
 * `iris`     — a circle opens from the middle, or from `origin`.
 * `dissolve` — pixel by pixel through a dither screen. Nothing is blended.
 * `expand`   — the new screen grows out of `origin`: a card opening into the
 *              screen it stands for.
 * `collapse` — the reverse: the old screen shrinks back into `origin`.
 */
export type TransitionKind =
  | "none" | "slide" | "cover" | "reveal" | "fade" | "zoom"
  | "wipe" | "iris" | "dissolve" | "expand" | "collapse";

export interface TransitionSpec {
  kind: TransitionKind;
  /** Milliseconds. Defaults to the app's `transitionMs`, scaled to suit the kind. */
  duration?: number;
  easing?: Easing;
  /** Which way things travel: 1 forwards, -1 back. Defaults to the direction of the change. */
  direction?: number;
  /** For `slide`, `cover`, `reveal` and `wipe`. Default `x`. */
  axis?: "x" | "y";
  /** For `expand`, `collapse` and `iris`: the rect on screen the change grows from or shrinks to. */
  origin?: Rect;
  /** Corner radius of `origin`. Default 12. */
  radius?: number;
}

/** A transition, by name or spelled out. */
export type TransitionInput = TransitionKind | TransitionSpec;

/** `outer` is the screen that contains the origin; `inner` is the one that fills the box. `k` is how open the box is. */
function expandFrame(g: GlyphRaster, outer: GlyphRaster, inner: GlyphRaster, k: number, origin: Rect, radius: number): void {
  const full = { x: 0, y: 0, width: g.width, height: g.height };
  const box = lerpRect(origin, full, k);
  const rad = Math.max(0, radius * (1 - k));
  // What was around the origin dims away as the box takes over the view.
  g.drawRaster(outer, 0, 0, 1 - interval(k, 0.1, 0.8));
  g.roundRect(box, rad, { fill: G.off });
  g.scoped((layer) => {
    layer.clipRound(box, rad);
    // What was in the origin stretches with the box as it fades…
    layer.drawRasterRect(outer, origin, box, 1 - interval(k, 0, 0.45), "add");
    // …and the screen it stands for is already there inside it, at the box's size.
    layer.drawRasterRect(inner, full, box, interval(k, 0.15, 0.8), "add");
  });
  const edge = fadeGray(G.secondary, 1 - interval(k, 0.55, 1));
  if (edge > 0) g.roundRect(box, rad, { stroke: edge, width: 1 });
}

/**
 * Compose one frame of a transition between two finished pictures. `t` is the
 * eased progress: at 0 the surface is `from`, at 1 it is `to`, exactly.
 *
 * `GlyphApp` calls this between screens. It is exported because the same thing
 * works for any two rasters — two states of a panel drawn onto layers, say.
 */
export function transitionFrame(
  g: GlyphRaster, from: GlyphRaster, to: GlyphRaster, t: number,
  transition: TransitionInput = "slide", direction = 1
): void {
  const spec: TransitionSpec = typeof transition === "string" ? { kind: transition } : transition;
  const k = unit(t);
  g.clear(0);
  if (k <= 0) { g.drawRaster(from); return; }
  if (k >= 1 || spec.kind === "none") { g.drawRaster(to); return; }

  const W = g.width, H = g.height;
  const dir = finite(spec.direction, direction) < 0 ? -1 : 1;
  const vertical = spec.axis === "y";
  const span = vertical ? H : W;
  // Whole device pixels: a picture moved by a fraction of one is resampled and goes soft.
  const px = (value: number): number => Math.round(value * g.scale) / g.scale;
  const place = (layer: GlyphRaster, offset: number): void => {
    if (vertical) g.drawRaster(layer, 0, px(offset)); else g.drawRaster(layer, px(offset), 0);
  };
  const origin = spec.origin ?? { x: W * 0.3, y: H * 0.3, width: W * 0.4, height: H * 0.4 };

  switch (spec.kind) {
    case "slide":
      place(from, -dir * span * k);
      place(to, dir * span * (1 - k));
      return;
    case "cover": {
      g.drawRaster(from);
      const offset = px(dir * span * (1 - k));
      place(to, offset);
      // The incoming screen's edge, so it reads as a sheet and not as the old one being erased.
      const edge = dir > 0 ? offset : offset + span;
      if (vertical) g.hline(0, W, edge, G.border); else g.vline(edge, 0, H, G.border);
      return;
    }
    case "reveal": {
      g.drawRaster(to);
      const offset = px(-dir * span * k);
      place(from, offset);
      const edge = dir > 0 ? offset + span : offset;
      if (vertical) g.hline(0, W, edge, G.border); else g.vline(edge, 0, H, G.border);
      return;
    }
    case "fade":
      g.drawRaster(from, 0, 0, 1 - k);
      g.drawRaster(to, 0, 0, k, "add");
      return;
    case "zoom": {
      const full = { x: 0, y: 0, width: W, height: H };
      const about = (s: number): Rect => ({ x: (W * (1 - s)) / 2, y: (H * (1 - s)) / 2, width: W * s, height: H * s });
      g.drawRasterRect(from, full, about(1 + 0.16 * k * dir), 1 - interval(k, 0, 0.7));
      g.drawRasterRect(to, full, about(1 - 0.16 * (1 - k) * dir), interval(k, 0.3, 1), "add");
      return;
    }
    case "wipe": {
      const edge = px(dir > 0 ? span * (1 - k) : span * k);
      const shown = dir > 0 ? { from: edge, to: span } : { from: 0, to: edge };
      g.drawRaster(from);
      g.scoped((layer) => {
        layer.clipRect(vertical
          ? { x: 0, y: shown.from, width: W, height: shown.to - shown.from }
          : { x: shown.from, y: 0, width: shown.to - shown.from, height: H });
        layer.drawRaster(to);
      });
      if (vertical) g.hline(0, W, edge, G.strong); else g.vline(edge, 0, H, G.strong);
      return;
    }
    case "iris": {
      const cx = origin.x + origin.width / 2, cy = origin.y + origin.height / 2;
      const reach = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
      g.drawRaster(from);
      g.scoped((layer) => { layer.clipCircle(cx, cy, reach * k); layer.drawRaster(to); });
      g.circle(cx, cy, reach * k, { stroke: G.strong, width: 1.5 });
      return;
    }
    case "dissolve":
      g.drawRaster(from);
      g.drawRasterDithered(to, k);
      return;
    case "expand":
      expandFrame(g, from, to, k, origin, finite(spec.radius, 12));
      return;
    case "collapse":
      expandFrame(g, to, from, 1 - k, origin, finite(spec.radius, 12));
      return;
    default:
      g.drawRaster(to);
  }
}
