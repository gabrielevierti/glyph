import { TILE_NONE, listSlot, textSlot, type Screen } from "@gabrielevierti/glyph";

/**
 * Menu — a list the glasses draw, and move through, themselves.
 *
 * `list` hands the rows to the firmware. A swipe moves the focus on the
 * glasses — and scrolls the list, when it is longer than its rectangle — with
 * nothing crossing the link, so it answers the finger at once: the one kind
 * of motion on a G2 that is not waiting for a phone.
 *
 * The app hears nothing until a tap, which arrives as `select` with the row
 * that was in focus. What the row opens is shown beside the list, in text
 * slots, by one text update: the page is not rebuilt, so the list stays where
 * the wearer left it. (A page that is rebuilt starts again from its first row,
 * and there is no telling the glasses which row to focus.)
 */

const ITEMS: Array<{ title: string; value: string; detail: string }> = [
  { title: "Wind", value: "14 kn NW", detail: "North-west, fourteen knots, gusting twenty-two. Easing after sunset, backing west overnight." },
  { title: "Tide", value: "High 16:42", detail: "High water at 16:42, 3.4 m. Low at 22:58, 0.9 m. Springs on Thursday." },
  { title: "Swell", value: "1.2 m", detail: "One point two metres from the west at nine seconds. Dropping below a metre by morning." },
  { title: "Pressure", value: "1018 hPa", detail: "1018 and steady. Fell two hectopascals since noon; no front expected before Friday." },
  { title: "Water", value: "19°", detail: "Nineteen degrees at the surface. A degree warmer than this week last year." },
  { title: "Sunset", value: "20:31", detail: "Sunset at 20:31, last light at 21:02. Moonrise 23:15, a waning gibbous." },
  { title: "Visibility", value: "8 NM", detail: "Eight miles, haze to seaward. Patches of mist possible in the river at dawn." },
  { title: "Traffic", value: "3 near", detail: "Three vessels within two miles: a ferry outbound, two under sail to the south." }
];

export function menu(): Screen[] {
  /** The row whose detail is showing, or -1 before anything has been opened. */
  let open = -1;

  return [{
    name: "Menu",
    layout: TILE_NONE,
    // Eight rows in room for five: the glasses scroll it as the focus moves.
    list: listSlot("rows", 24, 44, 200, 5, ITEMS.map((item) => item.title)),
    text: [
      textSlot("head", 24, 8, 528),
      textSlot("value", 252, 50, 300),
      textSlot("detail", 252, 86, 300, 5),
      textSlot("foot", 24, 254, 528)
    ],

    onInput(event) {
      // A swipe never gets here: the glasses kept it, to move the focus.
      if (event.type === "select") { open = event.index; return true; }
      return false;
    },

    render({ say }) {
      say("head", "Conditions", 2);
      const item = ITEMS[open];
      if (item) {
        say("value", `${item.title}    ${item.value}`);
        say("detail", item.detail, 3);
      } else {
        say("detail", "Swipe: the glasses move the focus themselves.\nTap: this pane says what the row holds.", 1);
      }
      say("foot", "↓↑ Choose    Tap: open", 1);
    }
  }];
}
