import { TILE_NONE, nativeTab, textSlot, type Screen } from "@gabrielevierti/glyph";

/**
 * Reader — a long text the glasses scroll themselves.
 *
 * A text slot made with `scroll: true` may be told more than it has room
 * for. A swipe then moves the text a line — on the glasses, with nothing
 * crossing the link — and a mark down the right-hand side shows how far
 * through it is. However long the chapter, reading it sends nothing.
 *
 * The app hears a swipe only when the text has nowhere further to go:
 * `scroll-down` past the end, `scroll-up` above the top. Here those turn the
 * chapter, which is one text update — and new words start from the top.
 *
 * A slot holds 2000 characters; the first 1000 arrive with the page and the
 * rest in an update straight after. Anything longer is chapters, like this.
 */

const CHAPTERS: Array<{ title: string; text: string }> = [
  {
    title: "The link",
    text: `The display in a pair of G2 glasses is small, green and a long way from the phone that feeds it. Everything the phone wants shown crosses a Bluetooth link, and the link is the thing to design for.

A picture takes the link a sixth of a second before a single pixel has moved. Words take a third of that, because the glasses already know how to draw them: all that crosses is the words.

So say what can be said, and draw what has to be drawn.`
  },
  {
    title: "What moves",
    text: `Sixteen times a second is as often as the link will take a change of words, and five times a second a change of picture. Nothing an app sends can go faster than that.

But some things the glasses move themselves. This text is one: each swipe is a line, moved by the glasses the moment the finger moves, and the phone is not asked.

A list is the other. Its focus is the firmware's to move, and it moves at once.`
  },
  {
    title: "What to do",
    text: `Give the glasses what they can move: long text in a slot that scrolls, a choice in a list.

Say everything else in text slots, and keep the slot that changes small — the glasses redraw the whole of it each time.

Draw only what has to look a particular way. Give it a container of its own, as small as will hold it, and let it change once.

That is the whole of it. Swipe on past the end and you are back at the start.`
  }
];

export function reader(): Screen[] {
  let chapter = 0;

  return [{
    name: "Reader",
    layout: TILE_NONE,
    text: [
      textSlot("head", 24, 8, 528),
      // Seven lines showing, of however many the chapter runs to.
      textSlot("page", 24, 44, 528, 7, { scroll: true }),
      textSlot("foot", 24, 254, 528)
    ],

    onInput(event) {
      // Only a swipe with nowhere left to go gets this far.
      if (event.type === "scroll-down") chapter = (chapter + 1) % CHAPTERS.length;
      else if (event.type === "scroll-up") chapter = (chapter + CHAPTERS.length - 1) % CHAPTERS.length;
      else return false;
      return true;
    },

    render({ say }) {
      say("head", `${nativeTab(CHAPTERS[chapter].title, 470)}${chapter + 1} of ${CHAPTERS.length}`, 2);
      say("page", CHAPTERS[chapter].text);
      say("foot", "↓↑ Read    Past the end: next chapter", 1);
    }
  }];
}
