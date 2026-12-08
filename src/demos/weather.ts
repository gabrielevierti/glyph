import {
  StateTransition, ease, iconDrawOn, lerpValues, matrixText, nativeColumns, nativeSpark, region, regions,
  stagger, textSlot
} from "../glyph/index.js";
import type { Screen } from "../glyph/index.js";
import { FOOT, HEAD, chrome } from "./kit.js";

/**
 * Weather — one picture, drawn once, and a chart made of text.
 *
 * The sun and the big figure are pixels: one small image container, sent when
 * the screen opens and never again. Everything else is said, not drawn — and
 * that includes the chart. The glasses' font has block characters in eight
 * heights, so twenty-four of them in a row are a day of temperatures
 * (`nativeSpark`), and changing what the chart shows is a text update: 60 ms,
 * where redrawing a chart as an image would be four times that.
 *
 * Which means the chart can afford to move. It rises from the floor as the
 * screen opens. Changing tab blends the old series into the new one
 * (`lerpValues`) over half a second, and on the glasses that is six or seven
 * updates one after another — the columns are seen to rise and fall, not to
 * be replaced.
 */

type Span = "day" | "week";

const TABS = ["Temp", "Rain", "Wind"] as const;
const DETAIL = ["Feels like 31°", "Dry until Thursday", "North-west, gusts 22"];
const UNIT = ["°", "%", " km/h"];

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
// What the bottom and the top of a column stand for. Close to the data, so the shape uses the whole height of a character.
const RANGE: Array<[number, number]> = [[18, 32], [0, 85], [3, 27]];
const AXIS: Record<Span, string> = {
  day: nativeColumns([[0, "00"], [120, "06"], [240, "12"], [360, "18"], [455, "24"]]),
  week: nativeColumns(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, i) => [i * 67 + 12, day] as const))
};

const HERO = region(24, 42, 196, 88, { name: "hero" });

/** `values` at `count` evenly spaced places along it. */
function resample(values: readonly number[], count: number): number[] {
  if (values.length === count) return [...values];
  return Array.from({ length: count }, (_, i) => values[Math.round((i / (count - 1)) * (values.length - 1))]);
}

/** A series as a row of columns: an hour is one character, a day is three and a gap. */
function chart(values: readonly number[], span: Span, [min, max]: [number, number]): string {
  if (span === "day") return nativeSpark(values, { min, max });
  return values.map((value) => nativeSpark([value, value, value], { min, max })).join(" ");
}

export function weatherScreen(): Screen {
  // Half a second, and even-handed: the glasses get a frame of this every
  // 60 ms, and an easing that did most of its moving at the start would have
  // finished before they saw any of it.
  const tab = new StateTransition<number>(0, 480, ease.inOutQuad);
  const span = new StateTransition<Span>("day", 480, ease.inOutQuad);

  return {
    name: "Weather",
    layout: regions("weather", [HERO]),
    // In order of importance: when several change at once, that is the order they are sent in.
    text: [
      textSlot("tabs", 24, 140, 528),
      textSlot("chart", 24, 168, 528),
      textSlot("now", 236, 44, 316, 3),
      textSlot("axis", 24, 195, 528),
      HEAD,
      FOOT
    ],

    onInput(event, app) {
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        const next = Math.min(TABS.length - 1, Math.max(0, tab.state + (event.type === "scroll-down" ? 1 : -1)));
        tab.go(next, app.now);
        return true;
      }
      if (event.type === "tap") {
        span.go(span.state === "day" ? "week" : "day", app.now);
        return true;
      }
      return false;
    },

    render({ g, now, age, say }) {
      const which = tab.at(now);
      const when = span.at(now);

      chrome(say, "Weather · Lisbon", when.to === "day" ? "Today" : "This week",
        "↓↑ Measure", when.to === "day" ? "Tap: week" : "Tap: today", "Double tap: back");

      // The one picture. Its edges are on whole pixels, which is what makes it small on the link.
      iconDrawOn(g, "sun", stagger(0, age, { duration: 380, easing: ease.move }), 52, 86, 48, 15);
      matrixText(g, "29°", 96, 58, { cell: 8 });

      say("now", `Sunny\n${DETAIL[which.to]}\nHigh 31°   Low 22°`);
      say("tabs", TABS.map((name, i) => `${i === which.to ? "●" : "○"} ${name}`).join("      "));

      // The chart: the series being left, bent towards the one being entered.
      // The two spans have different numbers of columns, so the change of span
      // happens on the nearer side of half way.
      const shape = when.t < 0.5 ? when.from : when.to;
      const columns = shape === "day" ? 24 : 7;
      const series = (index: number): number[] => resample(lerpValues(DATA[when.from][index], DATA[when.to][index], when.t), columns);
      // …and, as the screen opens, risen from the floor.
      const rise = stagger(0, age, { delay: 150, duration: 450, easing: ease.inOutQuad });
      const values = lerpValues(series(which.from), series(which.to), which.t);
      const range: [number, number] = [
        RANGE[which.from][0] + (RANGE[which.to][0] - RANGE[which.from][0]) * which.t,
        RANGE[which.from][1] + (RANGE[which.to][1] - RANGE[which.from][1]) * which.t
      ];
      const peak = Math.round(Math.max(...DATA[when.to][which.to]));
      const risen = values.map((value) => range[0] + (value - range[0]) * rise);
      say("chart", `${chart(risen, shape, range)}  ${peak}${UNIT[which.to].trim() === "km/h" ? "" : UNIT[which.to]}`);
      say("axis", AXIS[shape], 1);
    }
  };
}
