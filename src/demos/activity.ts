import {
  Spring, Tween, ease, nativeBar, nativeColumns, nativeSpark, nativeTab, region, regions, springs, textSlot
} from "../glyph/index.js";
import type { Screen } from "../glyph/index.js";
import { FOOT, HEAD, chrome } from "./kit.js";

/**
 * Activity — a day, and the week it is in.
 *
 * The ring is drawn, on a spring; the three bars beside it and the week
 * under them are text. Changing day sends every figure towards its new value
 * at once: the bars are one text container, so all three move in a single
 * 80 ms update, five or six times over — on the glasses they are seen to
 * slide. The ring gets one or two poses in the same time. That is the
 * difference between the two ways of putting something on the display, on
 * one screen.
 */

interface Day { name: string; move: number; steps: number; stand: number; }

const GOALS = { move: 600, steps: 10000, stand: 12 };
const DAYS: Day[] = [
  { name: "Monday", move: 410, steps: 6100, stand: 9 },
  { name: "Tuesday", move: 655, steps: 11240, stand: 12 },
  { name: "Wednesday", move: 300, steps: 4380, stand: 7 },
  { name: "Thursday", move: 520, steps: 8420, stand: 10 }
];
const WEEK = [410, 655, 300, 520, 0, 0, 0];

const RING = region(24, 48, 112, 112, { name: "ring", live: true });
const CELLS = 10;

const thousands = (value: number): string => Math.round(value).toLocaleString("en-US").replace(/,/g, " ");

export function activityScreen(): Screen {
  let day = DAYS.length - 1;
  const ring = new Spring(0, springs.gentle);
  // Even-handed easing, half a second: see the note in weather.ts.
  const move = new Tween(0, 520, ease.inOutQuad);
  const steps = new Tween(0, 520, ease.inOutQuad);
  const stand = new Tween(0, 520, ease.inOutQuad);

  const show = (index: number, now: number): void => {
    day = index;
    const d = DAYS[index];
    ring.to(d.move / GOALS.move, now);
    move.to(d.move, now); steps.to(d.steps, now); stand.to(d.stand, now);
  };

  return {
    name: "Activity",
    layout: regions("activity", [RING]),
    // In order of importance: when several change at once, that is the order they are sent in.
    text: [
      HEAD,
      textSlot("days", 152, 177, 400),
      textSlot("stats", 152, 50, 400, 3),
      textSlot("week", 152, 150, 400),
      textSlot("percent", 52, 91, 56, 1, { align: "center" }),
      FOOT
    ],

    onEnter(app) { ring.set(0); move.set(0); steps.set(0); stand.set(0); show(DAYS.length - 1, app.now); },

    onInput(event, app) {
      if (event.type === "scroll-up" || event.type === "scroll-down") {
        show(Math.min(DAYS.length - 1, Math.max(0, day + (event.type === "scroll-down" ? 1 : -1))), app.now);
        return true;
      }
      if (event.type === "tap") { show(DAYS.length - 1, app.now); return true; }
      return false;
    },

    render({ g, now, say }) {
      const today = day === DAYS.length - 1;
      chrome(say, "Activity", today ? "Today" : DAYS[day].name, "↑ Earlier", "↓ Later", today ? "" : "Tap: today", "Double tap: back");

      // The ring: the share of the goal. No track under it — a second ring is a second set of soft edges to send.
      const cx = RING.x + RING.width / 2, cy = RING.y + RING.height / 2;
      const share = Math.max(0, ring.valueAt(now));
      g.arc(cx, cy, 46, -Math.PI / 2, -Math.PI / 2 + Math.min(1, share) * Math.PI * 2, { stroke: 15, width: 8, cap: "butt" });
      say("percent", `${Math.round((move.valueAt(now) / GOALS.move) * 100)}%`);

      const row = (label: string, value: number, goal: number, figure: string): string =>
        `${nativeTab(label, 64)}${nativeBar(value / goal, CELLS)}  ${figure}`;
      say("stats", [
        row("Move", move.valueAt(now), GOALS.move, `${Math.round(move.valueAt(now))} kcal`),
        row("Steps", steps.valueAt(now), GOALS.steps, thousands(steps.valueAt(now))),
        row("Stand", stand.valueAt(now), GOALS.stand, `${Math.round(stand.valueAt(now))} h`)
      ].join("\n"));

      // The week: two characters a day, the chosen day marked under it.
      say("week", WEEK.map((value) => nativeSpark([value, value], { max: 700 })).join(" "), 2);
      say("days", nativeColumns(["M", "T", "W", "T", "F", "S", "S"].map((letter, i) => [i * 47 + 13, i === day ? "▲" : letter] as const)), 1);
    }
  };
}
