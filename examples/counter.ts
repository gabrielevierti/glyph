import {
  NATIVE_BIG_LINES, StateTransition, TILE_NONE, ease, nativeBigRoll, nativeBigWidth, textSlot, type Screen
} from "@gabrielevierti/glyph";

/**
 * Counter — the four gestures, some state, and a number that rolls.
 *
 * A tap adds one, a scroll adds or takes ten, a double tap goes back to zero.
 * The count is big text (`nativeBigRoll`): when it changes, only the digits
 * that differ roll over, like the wheels of a tally counter — and because it
 * is text, the glasses get every step of the roll, fifteen frames a second.
 *
 * `StateTransition` is what remembers where the number is coming from, where
 * it is going and how far along it is. Reading it in `render` is what keeps
 * the app painting; when the roll is over it stops by itself.
 */
export function counter(): Screen[] {
  // At an even pace: a roll is six steps, and this way the glasses see five of them.
  const count = new StateTransition<number>(0, 420, ease.linear);
  let falling = false;

  const WIDTH = nativeBigWidth("000");
  const digits = (n: number): string => String(n).padStart(3, "0");
  const clamp = (n: number): number => Math.max(0, Math.min(999, n));

  return [{
    name: "Counter",
    layout: TILE_NONE,
    text: [
      textSlot("count", (576 - WIDTH) / 2, 52, WIDTH, NATIVE_BIG_LINES),
      textSlot("hint", 24, 222, 528, 1, { align: "center" })
    ],

    onInput(event, app) {
      const step =
        event.type === "tap" ? 1
          : event.type === "scroll-down" ? 10
            : event.type === "scroll-up" ? -10
              : event.type === "double-tap" ? -count.state
                : 0;
      const next = clamp(count.state + step);
      // Returning false lets the app handle the gesture: a double tap at zero goes back.
      if (next === count.state) return false;
      falling = next < count.state;
      count.go(next, app.now);
      return true;
    },

    render({ now, say }) {
      const { from, to, t } = count.at(now);
      // Up rolls up, down rolls down.
      say("count", nativeBigRoll(digits(from), digits(to), t, { down: falling }));
      say("hint", "Tap +1    Scroll ±10    Double tap: zero", 1);
    }
  }];
}
