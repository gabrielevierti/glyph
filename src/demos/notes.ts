import { TILE_NONE, listSlot, nativeWrap, textSlot } from "../glyph/index.js";
import type { Screen } from "../glyph/index.js";
import { FOOT, HEAD, MARGIN, WIDTH, chrome } from "./kit.js";

/**
 * Notes — the two things the glasses move themselves.
 *
 * Everything else in these demos is sent: the app decides what the glasses
 * should show and the link carries it, sixteen changes of words a second at
 * best. Here the app sends almost nothing, because the moving is done by the
 * firmware.
 *
 * The first screen is a `list`. A swipe moves its focus on the glasses, and
 * scrolls it, without a byte crossing the link; the app hears nothing until a
 * tap, which says which row. What the row holds is shown in the pane beside
 * it — one text update, on a page that is not rebuilt, so the list stays where
 * the wearer left it.
 *
 * The second is a text slot that scrolls. It is told the whole note and the
 * glasses move it a line a swipe. Only a swipe with nowhere left to go reaches
 * the app, and that one turns to the next note.
 */

interface Note { title: string; when: string; text: string; }

const NOTES: Note[] = [
  {
    title: "Boat list", when: "Today 08:10",
    text: `Before leaving the mooring:

Fuel and oil checked. Bilge dry. Battery on both.

Reef the main before the point if the wind is past eighteen knots. The forecast says it will be by two.

Lifejackets for four. Flares are in the cockpit locker, not the cabin.

Tell the harbour office the berth is free until Sunday evening.`
  },
  {
    title: "Kitchen", when: "Today 07:42",
    text: `For the weekend:

Bread, two loaves. Tomatoes. Olive oil — the green tin, not the yellow.

A lemon for the fish, parsley, and something for the first night that needs no cooking.

Coffee for the stove pot. There is sugar on board already.

Ice, if the shop by the slip has any left.

Water: eight bottles, and fill both tanks before casting off.`
  },
  {
    title: "Talk", when: "Mon 18:30",
    text: `Opening: the display is small and the link is slow, and both are fixed. Say that first.

Then the three rules. Say what can be said. Draw what has to be drawn. Let the glasses move what they can.

Show the timer: big digits with nothing drawn.

Close on the list — the one thing on the screen that answers before the phone has heard.`
  },
  {
    title: "Route", when: "Sun 21:05",
    text: `Out of the river on the ebb, by ten at the latest.

South-west along the coast to the lighthouse: about three hours on one tack if the wind holds.

Anchor in the bay under the cliffs for lunch. Sand, four metres.

Back with the afternoon breeze behind. In by seven, before the bar gets rough.`
  },
  { title: "Books", when: "Sat 11:20", text: `To find: the pilot book for the south coast, second edition.\n\nThe one about the lighthouse keepers.\n\nAnything short, for the train.` },
  { title: "Garage", when: "Fri 16:48", text: `Trailer tyres: the left one is losing air. Have both looked at.\n\nThe winch strap is fraying at the hook.\n\nGrease the hitch.` },
  { title: "Ideas", when: "Thu 09:15", text: `A tide table that reads itself out at slack water.\n\nA knot of the week.\n\nAnchor watch on the glasses: one line, and only when it drags.` }
];

/** Which note is open: the row last tapped, or -1 before any has been. Shared by the two screens. */
export interface Shelf { open: number; }

const PANE = 288;

/** The first five lines of a note, as the pane beside the list shows it. */
function peek(text: string): string {
  const lines = nativeWrap(text.replace(/\n+/g, " "), PANE).map((line) => line.replace(/^ +/, ""));
  return lines.length <= 5 ? lines.join("\n") : [...lines.slice(0, 4), lines[4].replace(/.{0,3}$/, "…")].join("\n");
}

export function notesScreen(shelf: Shelf): Screen {
  return {
    name: "Notes",
    layout: TILE_NONE,
    // Seven notes in room for five rows: the glasses scroll the list themselves.
    list: listSlot("notes", MARGIN, 44, 208, 5, NOTES.map((note) => note.title)),
    text: [HEAD, textSlot("when", 264, 50, PANE), textSlot("peek", 264, 86, PANE, 5), FOOT],

    onInput(event, app) {
      // No swipe gets here: the glasses kept it, to move the focus.
      if (event.type === "select") {
        if (event.index === shelf.open) app.push("Note");
        else shelf.open = event.index;
        return true;
      }
      return false;
    },

    render({ say }) {
      const note = NOTES[shelf.open];
      chrome(say, "Notes", `${NOTES.length} notes`, "↓↑ Choose", note ? "Tap again: read" : "Tap: look");
      if (note) {
        say("when", note.when, 2);
        say("peek", peek(note.text), 3);
      } else {
        say("peek", "The list is drawn by the glasses, and its focus is theirs to move.", 1);
      }
    }
  };
}

export function noteScreen(shelf: Shelf): Screen {
  return {
    name: "Note",
    layout: TILE_NONE,
    text: [HEAD, textSlot("note", MARGIN, 44, WIDTH, 7, { scroll: true }), FOOT],

    onInput(event) {
      // A swipe only gets this far when the note has nowhere further to go.
      if (event.type === "scroll-down") shelf.open = (Math.max(0, shelf.open) + 1) % NOTES.length;
      else if (event.type === "scroll-up") shelf.open = (Math.max(0, shelf.open) + NOTES.length - 1) % NOTES.length;
      else return event.type === "tap";
      return true;
    },

    render({ say }) {
      const note = NOTES[Math.max(0, shelf.open)];
      chrome(say, note.title, note.when, "↓↑ Read", "Past the end: next note", "Double tap: back");
      say("note", note.text);
    }
  };
}
