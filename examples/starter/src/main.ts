import { TILE_NONE, launch, nativeBar, textSlot, type Screen } from "@gabrielevierti/glyph";
// The stand-in for the glasses' own font. With it, the browser preview sets
// text exactly where the firmware will.
import nativeFont from "@gabrielevierti/glyph/fonts/g2-native.json?url";

/**
 * Your app starts here. This is one screen: three lines of text, and a bar
 * that a scroll fills and empties.
 *
 * `npm run dev` and open the address it prints: you get the app, and under it
 * what the glasses would show, with every update taking as long as the link
 * takes. Enter is a tap, Backspace a double tap, the arrow keys a scroll.
 *
 * The other examples in the Glyph repository — clock, counter, menu, reader,
 * gauge — are each one file. Copy the nearest into `src/` and import it here.
 */

let level = 3;
const STEPS = 8;

const home: Screen = {
  name: "Home",
  // No image containers: a page of text arrives in one call, and each change is 60 ms.
  // To draw something, give it a container: `layout: regions("home", [region(x, y, w, h)])`.
  layout: TILE_NONE,
  text: [
    textSlot("title", 24, 60, 528),
    textSlot("bar", 24, 110, 528),
    textSlot("value", 24, 144, 528),
    textSlot("foot", 24, 254, 528)
  ],

  onInput(event) {
    if (event.type === "scroll-down") level = Math.min(STEPS, level + 1);
    else if (event.type === "scroll-up") level = Math.max(0, level - 1);
    else if (event.type === "tap") level = level === STEPS ? 0 : STEPS;
    else return false;
    return true;
  },

  render({ say }) {
    say("title", "My Glyph app");
    say("bar", nativeBar(level / STEPS, 16));
    say("value", `${level} of ${STEPS}`, 2);
    say("foot", "↓ More    ↑ Less    Tap: all or nothing", 1);
  }
};

void launch({ title: "My Glyph app", screens: [home], fonts: [nativeFont] });
