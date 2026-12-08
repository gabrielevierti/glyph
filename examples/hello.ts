import { TILE_NONE, textSlot, type Screen } from "@gabrielevierti/glyph";

/**
 * Hello — the smallest app there is.
 *
 * One page, two lines of text, and a tap that changes one of them. Nothing is
 * drawn: the words go to the glasses as words and the glasses set them in
 * their own font, which is the fastest thing the link carries — the page
 * arrives whole in one call, and the changed line is on the display about a
 * tenth of a second after the tap.
 */
export function hello(): Screen[] {
  let taps = 0;

  return [{
    name: "Hello",
    // No image containers: this page is made of text slots and nothing else.
    layout: TILE_NONE,
    // Where the words go. A slot is a place; `render` says what is in it.
    text: [
      textSlot("title", 24, 104, 528, 1, { align: "center" }),
      textSlot("line", 24, 140, 528, 1, { align: "center" })
    ],

    onInput(event) {
      if (event.type !== "tap") return false;   // not ours: let the app have it
      taps++;
      return true;                              // handled: the app paints again, and sends what changed
    },

    render({ say }) {
      say("title", "Hello, glasses");
      // The last argument is brightness, 0 to 4. Four is the default.
      say("line", taps === 0 ? "Tap the temple" : `Tapped ${taps} time${taps === 1 ? "" : "s"}`, 2);
    }
  }];
}
