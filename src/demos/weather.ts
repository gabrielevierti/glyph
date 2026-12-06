import {
  StateTransition, Tween, appear, ease, gray as G, icon, iconDrawOn, interval, lerp, lerpValues,
  lineChart, morphText, odometer, segmentedControl, stagger, stat, type as T
} from "../glyph/index.js";
import type { GlyphIconName, Screen } from "../glyph/index.js";
import { chrome, rect } from "./kit.js";

/**
 * Weather — one chart, three measurements, two time spans.
 *
 * Nothing on this screen is swapped for something else. Changing tab blends
 * the old series into the new one point by point (`lerpValues`), along with
 * the scale it is plotted against, so the line bends into its new shape.
 * Changing span does the same between twenty-four hourly values and seven
 * daily ones — series of different lengths are resampled to meet. The big
 * figure is an `odometer` following a tween; the labels are `morphText`.
 */

type Span = "day" | "week";

const TABS = ["TEMP", "RAIN", "WIND"] as const;
const UNITS = ["°", "%", "km/h"];
const NOW = [29, 10, 14];
const DETAIL = ["Feels like 31°", "Dry until Thursday", "North-west, gusts 22"];
const FORMAT = [(v: number) => `${Math.round(v)}°`, (v: number) => `${Math.round(v)}%`, (v: number) => `${Math.round(v)}`];

const DATA: Record<Span, number[][]> = {
  day: [
    [22, 21, 21, 20, 20, 21, 22, 24, 26, 27, 28, 29, 30, 31, 31, 30, 29, 28, 27, 26, 25, 24, 23, 22],
    [5, 5, 5, 8, 10, 10, 8, 5, 5, 5, 8, 10, 10, 12, 20, 35, 55, 70, 60, 40, 25, 15, 10, 8],
    [6, 6, 5, 5, 6, 8, 9, 10, 12, 13, 14, 14, 15, 16, 18, 22, 21, 17, 14, 12, 10, 9, 8, 7]
  ],
  week: [
    [29, 31, 27, 24, 26, 30, 32],
    [10, 5, 60, 85, 35, 10, 0],
    [14, 9, 22, 27, 18, 11, 8]
  ]
};
const RANGE: Record<Span, Array<[number, number]>> = {
  day: [[18, 33], [0, 100], [0, 30]],
  week: [[20, 35], [0, 100], [0, 30]]
};
const LABELS: Record<Span, string[]> = {
  day: ["00", "06", "12", "18", "24"],
  week: ["M", "T", "W", "T", "F", "S", "S"]
};
const AHEAD: Array<{ time: string; icon: GlyphIconName; values: [number, number, number] }> = [
  { time: "15", icon: "sun", values: [30, 12, 16] },
  { time: "16", icon: "cloud-sun", values: [29, 20, 18] },
  { time: "17", icon: "cloud", values: [28, 35, 22] },
  { time: "18", icon: "cloud-rain", values: [27, 55, 21] },
  { time: "19", icon: "cloud-rain", values: [26, 70, 17] },
  { time: "20", icon: "cloud", values: [25, 60, 14] }
];

export function weatherScreen(): Screen {
  const tab = new StateTransition<number>(0, 450, ease.move);
  const span = new StateTransition<Span>("day", 650, ease.emphasized);
  const readout = new Tween(0, 800, ease.outCubic);

  return {
    name: "Weather",

    onEnter(app) { readout.set(0).to(NOW[tab.state], app.now, 800); },

    onInput(event, app) {
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        const next = tab.state + (event.type === "scroll-down" ? 1 : -1);
        if (next < 0 || next >= TABS.length) return true;
        tab.go(next, app.now);
        readout.to(NOW[next], app.now, 500);
        return true;
      }
      if (event.type === "tap") {
        span.go(span.state === "day" ? "week" : "day", app.now);
        return true;
      }
      return false;
    },

    render({ g, now, age }) {
      const which = tab.at(now);
      const when = span.at(now);

      chrome(g, "Weather", [
        { gesture: "scroll-down", label: "NEXT" }, { gesture: "scroll-up", label: "PREVIOUS" },
        { gesture: "tap", label: when.to === "day" ? "THIS WEEK" : "TODAY" }, { gesture: "double-tap", label: "BACK" }
      ], { subtitle: "Milano" });
      morphText(g, when.from === "day" ? "TODAY" : "THIS WEEK", when.to === "day" ? "TODAY" : "THIS WEEK", when.t, 554, 21, T.micro, G.secondary, "right", "middle");

      // ── Now ─────────────────────────────────────────────────────────────
      iconDrawOn(g, "sun", stagger(0, age, { duration: 900, easing: ease.move }), 48, 86, 44, G.max);
      const width = odometer(g, rect(74, 58, 120, 56), readout.valueAt(now), { style: { ...T.hero, size: 62 } });
      morphText(g, UNITS[which.from], UNITS[which.to], which.t, 78 + width, 104, T.headline, G.secondary, "left", "bottom");

      g.text("Sunny", 26, 134, T.title, G.max, "left", "middle");
      morphText(g, DETAIL[which.from], DETAIL[which.to], which.t, 26, 153, T.caption, G.tertiary, "left", "middle");
      g.hline(26, 196, 172, G.hairline);
      stat(g, rect(26, 184, 60, 30), "HIGH", "31°");
      stat(g, rect(96, 184, 60, 30), "LOW", "22°");
      stat(g, rect(26, 222, 60, 30), "SUNRISE", "06:12");
      stat(g, rect(96, 222, 60, 30), "SUNSET", "20:41");

      // ── The chart: one line that changes shape ──────────────────────────
      segmentedControl(g, rect(222, 50, 332, 24), TABS, lerp(which.from, which.to, which.t));

      const series = (index: number): number[] => lerpValues(DATA[when.from][index], DATA[when.to][index], when.t);
      const scale = (index: number, end: 0 | 1): number => lerp(RANGE[when.from][index][end], RANGE[when.to][index][end], when.t);
      lineChart(
        g, rect(222, 86, 332, 110),
        [{ values: lerpValues(series(which.from), series(which.to), which.t), smooth: true, fill: 3 }],
        {
          min: lerp(scale(which.from, 0), scale(which.to, 0), which.t),
          max: lerp(scale(which.from, 1), scale(which.to, 1), which.t),
          gridLines: 3, gutter: 28,
          format: FORMAT[which.t < 0.5 ? which.from : which.to],
          labels: LABELS[when.t < 0.5 ? when.from : when.to]
        }
      );

      // ── The next few hours ──────────────────────────────────────────────
      AHEAD.forEach((hour, i) => {
        const cell = rect(250 + i * 51, 208, 50, 48);
        appear(g, cell, stagger(i, age, { delay: 250, each: 60 }), (layer) => {
          const cx = cell.x + cell.width / 2;
          layer.text(hour.time, cx, cell.y + 5, T.micro, G.tertiary, "center", "middle");
          icon(layer, hour.icon, cx, cell.y + 22, 17, G.strong);
          morphText(
            layer, FORMAT[which.from](hour.values[which.from]), FORMAT[which.to](hour.values[which.to]),
            interval(which.t, i * 0.06, 0.7 + i * 0.06), cx, cell.y + 41, { ...T.numeral, size: 12 }, G.primary, "center", "middle"
          );
        });
      });
    }
  };
}
