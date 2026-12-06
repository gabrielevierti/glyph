import {
  StateTransition, equalizer, formatDuration, gray as G, hintBar, icon, inset, lerp, mediaTransport, morph,
  morphText, requestFrame, ringChart, type as T
} from "../glyph/index.js";
import type { GlyphIconName, MorphEnd, Rect, Screen } from "../glyph/index.js";
import { FOOTER } from "./kit.js";

/**
 * Capsule — one small thing at the top of the view that is whatever is
 * happening right now.
 *
 * It is nine different components: a weather pill, a forecast strip, a timer
 * pill and its ring, a now-playing pill and its transport, a turn and its
 * detail, an incoming message. There is exactly one `morph` call on this
 * screen, and it takes whichever two of those the capsule is between. Each of
 * them draws only what goes inside; the morph draws the outline, so the
 * capsule stays one crisp shape while it changes size, roundness and contents.
 *
 * The contents are live. The timer keeps counting and the levels keep moving
 * while the box around them is in mid-change, because nothing was captured:
 * the same draw functions are simply called again, in a different box.
 *
 * With the weather pill showing and nothing due, this screen reads no moving
 * value and asks for no frame — so it paints once and the link goes quiet.
 */

type Shape = "weather" | "forecast" | "timer" | "ring" | "playing" | "transport" | "turn" | "detail" | "message";

const CENTRE = 288;
const TOP = 12;
const box = (width: number, height: number): Rect => ({ x: CENTRE - width / 2, y: TOP, width, height });

/** The compact form of each thing, in scroll order, and what a tap opens it into. */
const COMPACT: Shape[] = ["weather", "timer", "playing", "turn"];
const OPENS: Partial<Record<Shape, Shape>> = { weather: "forecast", timer: "ring", playing: "transport", turn: "detail" };
const CLOSES: Partial<Record<Shape, Shape>> = { forecast: "weather", ring: "timer", transport: "playing", detail: "turn" };

const TIMER_MS = 5 * 60 * 1000;
const TRACK = { title: "Harbour Lights", artist: "The Evening Tide", seconds: 214 };
const HOURS: Array<[string, GlyphIconName, string]> = [
  ["15", "sun", "30°"], ["16", "cloud-sun", "29°"], ["17", "cloud", "28°"], ["18", "cloud-rain", "27°"], ["19", "cloud-rain", "26°"]
];

export function capsuleScreen(): Screen {
  const shape = new StateTransition<Shape>("weather", 560);
  let before: Shape = "weather";          // what the message interrupted
  let messageDue = 1600;                   // on the screen's own age; Infinity once it has come
  let messageUntil = 0;

  return {
    name: "Capsule",

    onInput(event, app) {
      const now = app.now;
      const current = shape.state;
      if (current === "message") { shape.go(before, now); return true; }
      if (event.type === "tap") {
        const next = OPENS[current] ?? CLOSES[current];
        if (next) shape.go(next, now);
        return true;
      }
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        const index = COMPACT.indexOf(CLOSES[current] ?? current);
        const step = event.type === "scroll-down" ? 1 : -1;
        shape.go(COMPACT[(index + step + COMPACT.length) % COMPACT.length], now);
        return true;
      }
      return false;
    },

    render({ g, now, age }) {
      // A message arrives by itself, once, and leaves after a few seconds.
      if (age >= messageDue) {
        messageDue = Infinity;
        before = CLOSES[shape.state] ?? shape.state;
        messageUntil = now + 3400;
        shape.go("message", now);
      }
      if (shape.state === "message" && now >= messageUntil) shape.go(before, now);

      const change = shape.at(now);
      const involves = (...shapes: Shape[]): boolean => shapes.includes(change.from) || shapes.includes(change.to);
      // Only what is on screen and never at rest keeps the loop running.
      if (messageDue !== Infinity || involves("message", "timer", "ring", "playing", "transport", "turn", "detail")) requestFrame();

      const left = TIMER_MS - (now % TIMER_MS);
      const second = Math.ceil(left / 1000);
      const sinceTick = second * 1000 - left;
      const levels = (count: number): number[] => Array.from({ length: count }, (_, i) =>
        Math.max(0.1, Math.min(1, 0.45 + 0.3 * Math.sin(now / 190 + i * 1.3) + 0.25 * Math.sin(now / 83 + i * 2.1))));
      const metres = Math.max(0, 280 - Math.floor((now % 14000) / 1000) * 20);

      const ends: Record<Shape, MorphEnd> = {
        weather: {
          rect: box(136, 26), radius: 13, fit: "crop",
          draw(l, r) {
            icon(l, "sun", r.x + 17, r.y + 13, 14, G.max);
            l.text("29°", r.x + 31, r.y + 13, T.bodyStrong, G.max, "left", "middle");
            l.text("Milano", r.x + 126, r.y + 13, T.caption, G.tertiary, "right", "middle");
          }
        },
        forecast: {
          rect: box(300, 80), radius: 16, fit: "crop",
          draw(l, r) {
            l.text("MILANO  ·  NEXT HOURS", r.x + 16, r.y + 15, T.micro, G.tertiary, "left", "middle");
            HOURS.forEach(([hour, name, temp], i) => {
              const cx = r.x + 36 + i * 57;
              icon(l, name, cx, r.y + 39, 18, G.strong);
              l.text(temp, cx, r.y + 58, { ...T.numeral, size: 12 }, G.max, "center", "middle");
              l.text(hour, cx, r.y + 70, { ...T.micro, size: 8 }, G.tertiary, "center", "middle");
            });
          }
        },
        timer: {
          rect: box(150, 26), radius: 13, fit: "crop",
          draw(l, r) {
            ringChart(l, r.x + 17, r.y + 13, 7, left / TIMER_MS, { width: 2.5 });
            morphText(l, formatDuration(second + 1), formatDuration(second), sinceTick / 260, r.x + 33, r.y + 13, T.numeral, G.max, "left", "middle", { direction: -1, stagger: 0 });
            l.text("FOCUS", r.x + 138, r.y + 13, T.micro, G.tertiary, "right", "middle");
          }
        },
        ring: {
          rect: box(240, 112), radius: 16, fit: "crop",
          draw(l, r) {
            ringChart(l, r.x + 58, r.y + 56, 40, left / TIMER_MS, { width: 5 });
            morphText(l, formatDuration(second + 1), formatDuration(second), sinceTick / 260, r.x + 58, r.y + 56, T.numeralLg, G.max, "center", "middle", { direction: -1, stagger: 0 });
            l.text("FOCUS", r.x + 122, r.y + 34, T.label, G.tertiary, "left", "middle");
            l.text("Deep work", r.x + 122, r.y + 54, T.title, G.max, "left", "middle");
            l.text("Ends at 14:37", r.x + 122, r.y + 74, T.caption, G.tertiary, "left", "middle");
          }
        },
        playing: {
          rect: box(204, 26), radius: 13, fit: "crop",
          draw(l, r) {
            equalizer(l, { x: r.x + 11, y: r.y + 7, width: 18, height: 12 }, levels(4), { segments: 4, gap: 1 });
            l.text(TRACK.title, r.x + 37, r.y + 13, T.bodyStrong, G.max, "left", "middle");
            icon(l, "pause", r.x + 188, r.y + 13, 12, G.secondary);
          }
        },
        transport: {
          rect: box(392, 104), radius: 16, fit: "crop",
          draw(l, r) {
            mediaTransport(l, inset({ ...r, width: r.width - 64 }, 14), { ...TRACK, position: 96 + (now / 1000) % 60, duration: TRACK.seconds, playing: true });
            equalizer(l, { x: r.x + r.width - 56, y: r.y + 18, width: 40, height: 68 }, levels(5), { segments: 9 });
          }
        },
        turn: {
          rect: box(190, 26), radius: 13, fit: "crop",
          draw(l, r) {
            icon(l, "corner-right", r.x + 18, r.y + 13, 15, G.max);
            l.text(`${metres} m`, r.x + 34, r.y + 13, T.bodyStrong, G.max, "left", "middle");
            l.text("Corso Magenta", r.x + 180, r.y + 13, T.caption, G.tertiary, "right", "middle");
          }
        },
        detail: {
          rect: box(372, 92), radius: 16, fit: "crop",
          draw(l, r) {
            icon(l, "corner-right", r.x + 52, r.y + 46, 58, G.max, { width: 5 });
            l.text(String(metres), r.x + 104, r.y + 36, { ...T.hero, size: 40 }, G.max, "left", "middle");
            l.text("m", r.x + 110 + l.measure(String(metres), { ...T.hero, size: 40 }), r.y + 43, T.title, G.secondary, "left", "middle");
            l.text("Corso Magenta", r.x + 104, r.y + 68, T.title, G.primary, "left", "middle");
            l.text("THEN", r.x + 300, r.y + 30, T.micro, G.tertiary, "left", "middle");
            icon(l, "corner-left", r.x + 314, r.y + 54, 26, G.secondary);
          }
        },
        message: {
          rect: box(392, 84), radius: 16, fit: "crop",
          draw(l, r) {
            icon(l, "message", r.x + 20, r.y + 16, 13, G.secondary);
            l.text("MESSAGES", r.x + 32, r.y + 16, T.label, G.secondary, "left", "middle");
            l.text("now", r.x + r.width - 14, r.y + 16, T.micro, G.tertiary, "right", "middle");
            l.text("Marta", r.x + 14, r.y + 36, T.bodyStrong, G.max, "left", "middle");
            l.textBox("Leaving the harbour office now. Ten minutes, I will bring the charts.", { x: r.x + 14, y: r.y + 47, width: r.width - 28, height: 30 }, T.caption, G.secondary);
          }
        }
      };

      const capsule = morph(g, change.t, ends[change.from], ends[change.to], {
        container: { stroke: G.secondary }, knockout: true
      });

      // ── The view behind it steps back as the capsule opens ──────────────
      const open = Math.min(1, Math.max(0, (capsule.height - 26) / 60));
      const dim = (level: number): number => Math.round(lerp(level, Math.max(2, level * 0.4), open));
      g.text("14:32", CENTRE, 176, { ...T.hero, size: 76 }, dim(G.max), "center", "middle");
      g.text("MONDAY 24 AUGUST", CENTRE, 243, T.label, dim(G.secondary), "center", "middle");

      const closable = CLOSES[shape.state] !== undefined;
      g.hline(FOOTER.x, FOOTER.x + FOOTER.width, 265, G.hairline);
      hintBar(g, FOOTER, shape.state === "message"
        ? [{ gesture: "tap", label: "DISMISS" }]
        : [{ gesture: "scroll-down", label: "NEXT" }, { gesture: "scroll-up", label: "PREVIOUS" }, { gesture: "tap", label: closable ? "CLOSE" : "OPEN" }]);
    }
  };
}

