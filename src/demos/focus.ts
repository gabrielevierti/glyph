import {
  Spring, StateTransition, ease, formatDuration, gray as G, iconMorph, inset, interval, morph, morphText,
  panel, pickerWheel, radius as R, requestFrame, ringChart, ripple, springs, successMark, type as T
} from "../glyph/index.js";
import type { GlyphIconName, GlyphRaster, MorphEnd, Rect, Screen } from "../glyph/index.js";
import { chrome, rect } from "./kit.js";

/**
 * Focus — a timer.
 *
 * The thing on the left is three different components in turn: a picker wheel
 * while you choose, a ring while it runs, a tick when it is done. `morph`
 * carries one into the next — the wheel's box rounds itself off into the ring
 * rather than being replaced by it. The seconds roll (`morphText`), the button
 * changes its icon by bending one into the other (`iconMorph`), and the wheel
 * itself sits on a spring.
 *
 * While the timer runs nothing here is "settling", so the screen asks for its
 * next frame itself with `requestFrame()` — and stops asking when it pauses.
 */

type Phase = "set" | "run" | "done";
type Action = "start" | "pause" | "resume" | "again";

const PRESETS = [10, 30, 60, 300, 1500];
const LABELS = PRESETS.map(formatDuration);
const ICONS: Record<Action, GlyphIconName> = { start: "play", pause: "pause", resume: "play", again: "rotate-ccw" };
const WORDS: Record<Action, string> = { start: "Start", pause: "Pause", resume: "Resume", again: "Again" };
const TITLES = { set: "Set a timer", run: "Focusing", paused: "Paused", done: "Done" };

const WHEEL: Rect = rect(64, 62, 152, 180);
const RING: Rect = rect(50, 62, 180, 180);
const BIG = { ...T.numeralXl, size: 44 };

export function focusScreen(): Screen {
  const phase = new StateTransition<Phase>("set", 620, ease.move);
  const action = new StateTransition<Action>("start", 320, ease.move);
  const title = new StateTransition<keyof typeof TITLES>("set", 360, ease.move);
  const wheel = new Spring(2, springs.snappy);
  let choice = 2;
  let total = PRESETS[choice] * 1000;
  let startedAt = 0;
  let pausedAt: number | null = null;
  let finishedAt = 0;

  const elapsed = (now: number): number => (pausedAt ?? now) - startedAt;

  const show = (next: Action, name: keyof typeof TITLES, now: number): void => {
    action.go(next, now);
    title.go(name, now);
  };

  return {
    name: "Focus",

    onInput(event, app) {
      const now = app.now;
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        if (phase.state !== "set") return true;
        const next = choice + (event.type === "scroll-down" ? 1 : -1);
        if (next < 0 || next >= PRESETS.length) { wheel.nudge(next < 0 ? -5 : 5, now); return true; }
        choice = next;
        wheel.to(choice, now);
        return true;
      }
      if (event.type !== "tap") return false;

      if (phase.state === "set") {
        total = PRESETS[choice] * 1000;
        startedAt = now;
        pausedAt = null;
        phase.go("run", now);
        show("pause", "run", now);
      } else if (phase.state === "run") {
        if (pausedAt === null) { pausedAt = now; show("resume", "paused", now); }
        else { startedAt += now - pausedAt; pausedAt = null; show("pause", "run", now); }
      } else {
        phase.go("set", now);
        show("start", "set", now);
      }
      return true;
    },

    render({ g, now }) {
      // The clock decides when the timer ends; this is where it is noticed.
      if (phase.state === "run" && elapsed(now) >= total) {
        finishedAt = now;
        phase.go("done", now);
        show("again", "done", now);
      }
      const running = phase.state === "run" && pausedAt === null;
      if (running) requestFrame();

      chrome(g, "Focus", [
        ...(phase.state === "set" ? [{ gesture: "scroll-down" as const, label: "LONGER" }, { gesture: "scroll-up" as const, label: "SHORTER" }] : []),
        { gesture: "tap", label: WORDS[action.state].toUpperCase() }, { gesture: "double-tap", label: "BACK" }
      ], { accessory: phase.state === "set" ? "READY" : formatDuration(total / 1000) });

      // ── Wheel, ring or tick: one object, three shapes ───────────────────
      const left = Math.max(0, total - elapsed(now));
      const second = Math.ceil(left / 1000);
      const sinceTick = second * 1000 - left;
      const ends: Record<Phase, MorphEnd> = {
        set: {
          rect: WHEEL, radius: R.lg,
          draw(layer: GlyphRaster, r: Rect) {
            panel(layer, r, { radius: R.lg });
            pickerWheel(layer, inset(r, 8), LABELS, wheel.valueAt(now), { focused: true });
          }
        },
        run: {
          rect: RING, radius: RING.width / 2,
          draw(layer: GlyphRaster, r: Rect) {
            const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
            ringChart(layer, cx, cy, Math.max(0, Math.min(r.width, r.height) / 2 - 6), left / total, { width: 6 });
            // Each second rolls into the next over its first quarter of a second
            // — except the first, which has no second before it to roll out of.
            const rolling = running && elapsed(now) - sinceTick > 500;
            morphText(
              layer, formatDuration(second + 1), formatDuration(second), rolling ? sinceTick / 260 : 1,
              cx, cy, BIG, G.max, "center", "middle", { direction: -1, stagger: 0 }
            );
            layer.text(pausedAt === null ? "REMAINING" : "PAUSED", cx, cy + 34, T.micro, G.tertiary, "center", "middle");
          }
        },
        done: {
          rect: RING, radius: RING.width / 2,
          draw(layer: GlyphRaster, r: Rect) {
            successMark(layer, r.x + r.width / 2, r.y + r.height / 2, Math.min(r.width, r.height) - 44, (now - finishedAt) / 750);
          }
        }
      };
      const change = phase.at(now);
      morph(g, change.t, ends[change.from], ends[change.to], { knockout: false });
      if (phase.state === "done") ripple(g, RING.x + RING.width / 2, RING.y + RING.height / 2, 128, (now - finishedAt - 500) / 900, { rings: 3 });

      // ── What it is doing, and the one thing a tap will do ───────────────
      const words = title.at(now);
      g.text("TIMER", 280, 76, T.label, G.tertiary, "left", "middle");
      morphText(g, TITLES[words.from], TITLES[words.to], words.t, 280, 100, T.headline, G.max, "left", "middle");
      const detail = phase.state === "set" ? "Scroll to choose how long"
        : phase.state === "done" ? `${formatDuration(total / 1000)} of focus, finished`
          : pausedAt === null ? `${formatDuration(total / 1000)} session` : "Tap to carry on";
      g.text(detail, 280, 122, T.caption, G.tertiary, "left", "middle");

      const button = rect(280, 150, 170, 40);
      const does = action.at(now);
      g.roundRect(button, R.md, { stroke: G.max, width: 1.5 });
      iconMorph(g, ICONS[does.from], ICONS[does.to], does.t, button.x + 28, button.y + 20, 20, G.max);
      morphText(g, WORDS[does.from], WORDS[does.to], does.t, button.x + 50, button.y + 20, T.title, G.max, "left", "middle");

      g.hline(280, 554, 212, G.hairline);
      g.text("TODAY", 280, 228, T.micro, G.tertiary, "left", "middle");
      g.text("3 sessions · 1 h 15", 280, 244, T.caption, G.secondary, "left", "middle");
      const tip = interval(now - finishedAt, 0, 400);
      if (phase.state === "done" && tip > 0) g.text("+1", 554, 236, T.numeralLg, Math.round(15 * tip), "right", "middle");
    }
  };
}
