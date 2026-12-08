import {
  NATIVE_BIG_LINES, NATIVE_BLANK, NATIVE_CELL, StateTransition, TILE_NONE, Tween, ease, nativeBar, nativeBig, nativeBigRoll,
  nativeBigWidth, requestFrame, requestFrameAt, textSlot
} from "../glyph/index.js";
import type { Screen } from "../glyph/index.js";
import { FOOT, HEAD, chrome } from "./kit.js";

/**
 * Focus — a timer with no pictures in it.
 *
 * The time is big, because a timer is something you glance at — and it is
 * text all the same: `nativeBig` builds each digit out of block characters,
 * three wide and five lines tall. So a new second is one text update, about
 * 70 ms on the link, where a drawing of the same digits would hold the link
 * for three times that; and a touch never has to wait behind a picture,
 * because there is none.
 *
 * Being text, the digits can move. Scroll to another length and they roll to
 * it like the wheels of a counter (`nativeBigRoll`). The bar under them drains
 * an eighth of a character at a time (`nativeBar`).
 *
 * And they keep time. The screen says when the next second is
 * (`requestFrameAt`), so the update that carries it is sent just early enough
 * to land on the second, not after it.
 *
 * The time is three slots side by side, not one: the tens of minutes, the
 * minutes with the colon, the seconds. When something changes the glasses
 * redraw the whole of the slot it is in, and how long that takes goes with
 * the slot's size. All four digits in one slot is a seventh of the screen to
 * redraw every time; a wheel that turns by itself, in a slot of its own,
 * turns a frame or two a second faster — and the second that ticks is the
 * smallest thing that could be sent.
 */

type Phase = "set" | "run" | "paused" | "done";

const PRESETS = [10, 20, 30, 60, 300, 1500];
const NAMES = ["10 seconds", "20 seconds", "30 seconds", "1 minute", "5 minutes", "25 minutes"];

const CELLS = 20;
const BIG = nativeBigWidth("00:00");
const LEFT = (576 - BIG) / 2;
/** The three slots the time is said in, each with the cells of the big text that are its own. */
const WHEELS: ReadonlyArray<{ name: string; from: number; to: number }> = [
  { name: "seconds", from: 10, to: 17 },
  { name: "minutes", from: 4, to: 10 },
  { name: "tens", from: 0, to: 4 }
];
/** Those cells of a big text: every character of it is one cell. Blank cells at the end of a row are not worth sending. */
const cells = (big: string, from: number, to: number): string =>
  big.split("\n").map((row) => [...row].slice(from, to).join("").replace(new RegExp(`${NATIVE_BLANK}+$`), "")).join("\n");
/** Always four digits, so that every time is the same shape and any one can roll into any other. */
const clock = (seconds: number): string =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

export function focusScreen(): Screen {
  let phase: Phase = "set";
  let startedAt = 0;
  let pausedAt = 0;
  let shorter = false;
  // At an even pace: a roll is six steps, and a wheel in a slot of its own gets every one of them.
  const choice = new StateTransition<number>(1, 450, ease.linear);
  const fill = new Tween(1, 300, ease.move);

  const total = (): number => PRESETS[choice.state] * 1000;
  const elapsed = (now: number): number => (phase === "set" ? 0 : (phase === "paused" ? pausedAt : now) - startedAt);

  return {
    name: "Focus",
    layout: TILE_NONE,
    // In order of importance: when several change at once, that is the order they are sent in.
    text: [
      ...WHEELS.map((wheel) => textSlot(wheel.name, LEFT + wheel.from * NATIVE_CELL, 64, (wheel.to - wheel.from) * NATIVE_CELL, NATIVE_BIG_LINES)),
      textSlot("state", 118, 36, 340, 1, { align: "center" }),
      textSlot("bar", 88, 206, CELLS * 20),
      HEAD,
      FOOT
    ],

    onInput(event, app) {
      const now = app.now;
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        if (phase !== "set") return true;
        shorter = event.type === "scroll-up";
        choice.go(Math.min(PRESETS.length - 1, Math.max(0, choice.state + (shorter ? -1 : 1))), now);
        return true;
      }
      if (event.type === "tap") {
        if (phase === "set") { phase = "run"; startedAt = now; fill.set(1); }
        else if (phase === "run") { phase = "paused"; pausedAt = now; }
        else if (phase === "paused") { phase = "run"; startedAt += now - pausedAt; }
        else { phase = "set"; fill.set(0).to(1, now); }
        return true;
      }
      return false;
    },

    render({ now, say, app }) {
      if (phase === "run" && elapsed(now) >= total()) { phase = "done"; app.invalidate(); }
      const left = Math.max(0, total() - elapsed(now));
      if (phase === "run") {
        // The bar drains all the time, so it moves whenever the link has room.
        // The digits change on the second, and say so: the update is sent
        // just early enough to land on it.
        requestFrame("ambient");
        requestFrameAt(now + (left % 1000 || 1000));
      }

      chrome(say, "Focus", NAMES[choice.state],
        phase === "set" ? "↓↑ Length" : "", { set: "Tap: start", run: "Tap: pause", paused: "Tap: resume", done: "Tap: again" }[phase],
        "Double tap: back");
      say("state", { set: "Ready", run: "Focusing", paused: "Paused", done: `${NAMES[choice.state]} of focus` }[phase], phase === "run" || phase === "done" ? 4 : 2);

      let time: string;
      if (phase === "done") {
        // Sixteen cells where a time is seventeen: half a cell off centre, which nobody will see.
        time = nativeBig("DONE");
      } else if (phase === "set") {
        // Longer rolls up, shorter rolls down.
        const roll = choice.at(now);
        time = nativeBigRoll(clock(PRESETS[roll.from]), clock(PRESETS[roll.to]), roll.t, { down: shorter });
      } else {
        // Whole seconds, rounded up, so the last thing it says before "DONE" is 00:01.
        time = nativeBig(clock(Math.ceil(left / 1000)));
      }
      for (const wheel of WHEELS) say(wheel.name, cells(time, wheel.from, wheel.to), phase === "paused" ? 2 : 4);

      say("bar", nativeBar(phase === "set" ? fill.valueAt(now) : phase === "done" ? 0 : left / total(), CELLS), phase === "paused" ? 1 : 4);
    }
  };
}
