import {
  Spring, StateTransition, Tween, activityRings, ease, gray as G, icon, lerp, morphText, odometer,
  stagger, type as T
} from "../glyph/index.js";
import type { GlyphIconName, Screen } from "../glyph/index.js";
import { chrome, rect } from "./kit.js";

/**
 * Activity — a week of movement, a day at a time.
 *
 * Every figure here is a motion value with the day's number as its target, so
 * changing day is one line: tell each of them where to go. The rings are on
 * springs of slightly different speeds and overshoot a little as they land;
 * the counts are tweens read through an `odometer`; the bars grow in one after
 * another from the screen's age, and the marker under them slides.
 */

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MOVE = [420, 510, 380, 640, 300, 720, 560];
const EXERCISE = [22, 35, 18, 48, 12, 61, 40];
const STAND = [9, 11, 8, 12, 7, 12, 10];
const STEPS = [6200, 8400, 5100, 10900, 4300, 12600, 8420];
const GOALS = { move: 600, exercise: 30, stand: 12, steps: 10000 };

const ROWS: Array<{ label: string; icon: GlyphIconName; unit: string; data: number[]; goal: number }> = [
  { label: "MOVE", icon: "flame", unit: "kcal", data: MOVE, goal: GOALS.move },
  { label: "EXERCISE", icon: "run", unit: "min", data: EXERCISE, goal: GOALS.exercise },
  { label: "STAND", icon: "footprints", unit: "h", data: STAND, goal: GOALS.stand }
];

export function activityScreen(): Screen {
  const day = new StateTransition<number>(6, 420, ease.move);
  const rings = [new Spring(0, { response: 420, damping: 0.62 }), new Spring(0, { response: 500, damping: 0.62 }), new Spring(0, { response: 580, damping: 0.62 })];
  const counts = ROWS.map(() => new Tween(0, 700, ease.outCubic));
  const steps = new Tween(0, 800, ease.outCubic);

  const show = (index: number, now: number): void => {
    ROWS.forEach((row, i) => {
      rings[i].to(Math.min(1, row.data[index] / row.goal), now);
      counts[i].to(row.data[index], now, 600);
    });
    steps.to(STEPS[index], now, 700);
  };

  return {
    name: "Activity",

    onEnter(app) {
      // Start from empty every time, so opening the screen is the rings filling.
      rings.forEach((ring) => ring.set(0));
      counts.forEach((count) => count.set(0));
      steps.set(0);
      show(day.state, app.now);
    },

    onInput(event, app) {
      if (event.type === "scroll-down" || event.type === "scroll-up" || event.type === "tap") {
        const next = event.type === "tap" ? DAYS.length - 1 : day.state + (event.type === "scroll-down" ? 1 : -1);
        if (next < 0 || next >= DAYS.length) return true;
        day.go(next, app.now);
        show(next, app.now);
        return true;
      }
      return false;
    },

    render({ g, now, age }) {
      const when = day.at(now);
      chrome(g, "Activity", [
        { gesture: "scroll-up", label: "EARLIER" }, { gesture: "scroll-down", label: "LATER" },
        { gesture: "tap", label: "TODAY" }, { gesture: "double-tap", label: "BACK" }
      ], { accessory: "THIS WEEK" });

      // ── Rings ───────────────────────────────────────────────────────────
      activityRings(g, 108, 152, 78, rings.map((ring) => ring.valueAt(now)), { width: 9, gap: 5 });

      // ── The day's three figures ─────────────────────────────────────────
      ROWS.forEach((row, i) => {
        const y = 62 + i * 62;
        icon(g, row.icon, 222, y + 22, 18, G.strong);
        g.text(row.label, 240, y + 6, T.micro, G.tertiary, "left", "middle");
        const used = odometer(g, rect(240, y + 14, 90, 28), counts[i].valueAt(now), { style: T.numeralLg });
        g.text(`/ ${row.goal} ${row.unit}`, 246 + used, y + 32, T.caption, G.tertiary, "left", "middle");
      });

      // ── The week ────────────────────────────────────────────────────────
      morphText(g, DAYS[when.from], DAYS[when.to], when.t, 372, 62, T.title, G.max, "left", "middle");
      const width = odometer(g, rect(372, 76, 110, 24), steps.valueAt(now), { style: T.numeral });
      g.text("steps", 378 + width, 89, T.caption, G.tertiary, "left", "middle");

      const chart = rect(372, 112, 182, 118);
      const top = 13000;
      const goalY = chart.y + chart.height * (1 - GOALS.steps / top);
      g.line(chart.x, goalY, chart.x + chart.width, goalY, { stroke: G.border, width: 1, dash: [2, 4], cap: "butt" });
      g.text("GOAL", chart.x + chart.width, goalY - 6, { ...T.micro, size: 8 }, G.tertiary, "right", "middle");
      const slot = chart.width / DAYS.length;
      const marker = lerp(when.from, when.to, when.t);
      STEPS.forEach((count, i) => {
        const grown = stagger(i, age, { delay: 200, each: 55, duration: 420, easing: ease.outBack });
        const height = Math.max(2, chart.height * (count / top) * grown);
        const bar = { x: chart.x + i * slot + 4, y: chart.y + chart.height - height, width: slot - 8, height };
        const chosen = Math.max(0, 1 - Math.abs(marker - i));
        if (chosen > 0.5) g.roundRect(bar, 3, { fill: G.max });
        else g.roundRect(bar, 3, { stroke: count >= GOALS.steps ? G.strong : G.disabled, width: 1 });
        g.text(DAYS[i][0], bar.x + bar.width / 2, chart.y + chart.height + 10, T.micro, Math.round(7 + 8 * chosen), "center", "middle");
      });
      g.roundRect({ x: chart.x + marker * slot + 4, y: chart.y + chart.height + 18, width: slot - 8, height: 2 }, 1, { fill: G.max });
    }
  };
}
