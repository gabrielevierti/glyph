import {
  NATIVE_BIG_LINES, NATIVE_CELL, TILE_NONE, nativeBar, nativeBig, nativeBigWidth, requestFrameAt, textSlot,
  type Screen
} from "@gabrielevierti/glyph";

/**
 * Clock — the time, large, and a second hand made of a bar.
 *
 * Still no pictures. The digits are `nativeBig`: block characters, three wide
 * and five lines tall, so the whole time is one text update. Under them the
 * minute fills a bar an eighth of a character at a time.
 *
 * The thing to copy from here is `requestFrameAt`. A clock does not move
 * between one change and the next, so instead of asking to be painted again
 * and again it says *when* it will next look different. The app sleeps until
 * then — and on the glasses the update is sent just early enough to land on
 * the moment, so the minute turns over when the minute does.
 */
export function clock(): Screen[] {
  const WIDTH = nativeBigWidth("00:00");
  const X = (576 - WIDTH) / 2;
  const CELLS = WIDTH / NATIVE_CELL;
  /** The bar moves in eighths of a character: this many steps a minute. */
  const STEPS = CELLS * 8;
  const STEP_MS = 60_000 / STEPS;
  const two = (n: number): string => String(n).padStart(2, "0");

  /** Wall-clock milliseconds at the app's time zero. */
  let offset = 0;

  return [{
    name: "Clock",
    layout: TILE_NONE,
    text: [
      textSlot("time", X, 62, WIDTH, NATIVE_BIG_LINES),
      textSlot("seconds", X, 202, WIDTH),
      textSlot("date", X, 26, WIDTH, 1, { align: "center" })
    ],

    onEnter(app) { offset = Date.now() - app.now; },

    render({ now, say }) {
      // `now` is the app's clock, and it may be a moment ahead of the real one:
      // a frame for the glasses is painted for when it will land. So the time
      // of day is worked out from `now`, never read from `Date.now()` here.
      const wall = offset + now;
      const date = new Date(wall);

      say("time", nativeBig(`${two(date.getHours())}:${two(date.getMinutes())}`));
      say("date", date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }), 2);

      const intoMinute = date.getSeconds() * 1000 + date.getMilliseconds();
      say("seconds", nativeBar(Math.floor(intoMinute / STEP_MS) / STEPS, CELLS), 2);

      // Nothing here changes until the bar's next step. Say when that is.
      requestFrameAt(now + (STEP_MS - (intoMinute % STEP_MS)));
    }
  }];
}
