import {
  StateTransition, Tween, ease, formatDuration, icon, lerp, matrixText, morph, nativeBar, nativeReveal, nativeSpark, region, regions,
  requestFrame, requestFrameAt, textSlot
} from "../glyph/index.js";
import type { GlyphIconName, GlyphRaster, MorphEnd, Rect, Screen } from "../glyph/index.js";
import { FOOT, rect } from "./kit.js";

/**
 * Capsule — one small shape at the top of the view that becomes whatever is
 * happening.
 *
 * The shape is drawn, in one image container: an outline and an icon, a few
 * hundred bytes, so that when it changes the new shape is on the glasses a
 * quarter of a second after the touch. In the preview it grows and rounds its
 * corners on the way (`morph`); on the glasses that quarter second is longer
 * than most of the growing, so it is painted where it will be when it lands —
 * which is at rest.
 *
 * Its words are not drawn. They are two text containers that lie over the
 * picture, and the pill is laid out as the first line of the card so that the
 * same container serves both. Words that sit on a picture which is about to
 * change wait for it: the capsule opens, then its words arrive — not the other
 * way round, with words hanging in the air where a card is about to be.
 */

type Shape = "weather" | "forecast" | "timer" | "countdown" | "playing" | "track" | "message";

const COMPACT: Shape[] = ["weather", "timer", "playing"];
const OPENS: Partial<Record<Shape, Shape>> = { weather: "forecast", timer: "countdown", playing: "track" };
const CLOSES: Partial<Record<Shape, Shape>> = { forecast: "weather", countdown: "timer", track: "playing" };
const ICONS: Record<Shape, GlyphIconName> = {
  weather: "sun", forecast: "sun", timer: "timer", countdown: "timer", playing: "music", track: "music", message: "message"
};

const STAGE = region(144, 8, 288, 112, { name: "capsule", live: true });
const CLOCK = region(176, 148, 224, 60, { name: "clock" });
const PILL: Rect = rect(198, 14, 180, 34);
const CARD: Rect = rect(148, 14, 280, 98);
const TIMER_MS = 25 * 60 * 1000;

/** The capsule's own drawing: its icon, small at the left of a pill, large at the left of a card. */
function mark(name: GlyphIconName): (g: GlyphRaster, r: Rect) => void {
  return (g, r) => {
    const open = Math.min(1, Math.max(0, (r.height - PILL.height) / (CARD.height - PILL.height)));
    icon(g, name, r.x + lerp(19, 44, open), r.y + lerp(17, 49, open), lerp(18, 44, open), 15);
  };
}

export function capsuleScreen(): Screen {
  const shape = new StateTransition<Shape>("weather", 340, ease.move);
  let messageDue = 1600;
  let messageUntil = Infinity;
  let before: Shape = "weather";
  // The message types itself in once the card is open: a third of a second in, over half a second.
  const typed = new Tween(1, 520, ease.linear);

  return {
    name: "Capsule",
    layout: regions("capsule", [STAGE, CLOCK]),
    text: [
      textSlot("line", 236, 17, 184),
      textSlot("body", 236, 46, 184, 2),
      textSlot("date", 168, 212, 240, 1, { align: "center" }),
      FOOT
    ],

    onInput(event, app) {
      const now = app.now;
      const current = shape.state;
      if (event.type === "tap") {
        const next = current === "message" ? before : OPENS[current] ?? CLOSES[current];
        if (next) shape.go(next, now);
        messageUntil = Infinity;
        return true;
      }
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        if (current === "message") return true;
        const index = COMPACT.indexOf(CLOSES[current] ?? current);
        const step = event.type === "scroll-down" ? 1 : -1;
        shape.go(COMPACT[(index + step + COMPACT.length) % COMPACT.length], now);
        return true;
      }
      return false;
    },

    render({ g, now, age, say }) {
      // A message arrives by itself, once, and leaves after a few seconds.
      if (age >= messageDue) {
        messageDue = Infinity;
        before = CLOSES[shape.state] ?? shape.state;
        messageUntil = now + 3400;
        shape.go("message", now);
        typed.set(0).to(1, now, { delay: 330 });
      }
      if (shape.state === "message" && now >= messageUntil) { messageUntil = Infinity; shape.go(before, now); }
      const change = shape.at(now);
      const at = change.to;
      const left = TIMER_MS - (now % TIMER_MS);
      // What changes at a moment that is known says when: the message coming
      // and going, the next second of the countdown. The screen is painted
      // then and not before, and on the glasses the change lands on time.
      if (messageDue !== Infinity) requestFrameAt(now + (messageDue - age));
      if (messageUntil !== Infinity) requestFrameAt(messageUntil);
      if (at === "timer" || at === "countdown") requestFrameAt(now + (left % 1000 || 1000));
      // What moves all the time — a level meter — asks for its next frame.
      if (at === "track") requestFrame("ambient");

      const end = (which: Shape): MorphEnd => ({
        rect: OPENS[which] ? PILL : CARD, radius: OPENS[which] ? 17 : 14, draw: mark(ICONS[which])
      });
      morph(g, change.t, end(change.from), end(at), { container: { stroke: 10, strokeWidth: 1 }, knockout: false });

      const clock = formatDuration(Math.ceil(left / 1000));
      const levels = Array.from({ length: 9 }, (_, i) => 0.5 + 0.5 * Math.sin(Math.floor(now / 90) * 0.9 + i * 1.3) * Math.sin(Math.floor(now / 90) * 0.37 + i));
      const words: Record<Shape, [string, string]> = {
        weather: ["29°  Sunny", ""],
        forecast: ["Lisbon · 29°", "15:00  30°     18:00  27°\n21:00  23°     00:00  21°"],
        timer: [`${clock}  Focus`, ""],
        countdown: [`Focus · ${clock}`, `${nativeBar(left / TIMER_MS, 9)}\nof 25 minutes`],
        playing: ["Harbour Lights", ""],
        track: ["Harbour Lights", `The Evening Tide\n${nativeSpark(levels, { max: 1 })}`],
        message: ["Ines Duarte", "No rush. I ordered\nfor you"]
      };
      // The first line is in the same place in a pill and in a card, so it is
      // simply said. The lines under it belong to the card: they are said once
      // the card has all but opened, and stop being said the moment it starts
      // to close — which on the glasses takes them away before the shape goes.
      say("line", words[at][0]);
      const body = at === "message" ? nativeReveal(words[at][1], typed.valueAt(now)) : words[at][1];
      if (change.t >= 0.85) say("body", body, at === "forecast" || at === "message" ? 3 : 2);

      // What the capsule floats over: the time, drawn once, and the date, said.
      matrixText(g, "14:32", CLOCK.x + CLOCK.width / 2, CLOCK.y + 2, { cell: 8, gray: 9, align: "center" });
      say("date", "Monday 24 August", 1);
      say("foot", at === "message" ? "Tap: dismiss" : `↓ Next     ↑ Previous     Tap: ${CLOSES[at] ? "close" : "open"}`, 1);
    }
  };
}
