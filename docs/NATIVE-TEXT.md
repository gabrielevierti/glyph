# Text the glasses draw

The glasses have a font of their own. Hand them words and they set the words
themselves, and all that crosses the link is the words: a text update is on
the display in about 65 ms, where the cheapest picture takes 150 and a
detailed one half a second ([The link](TRANSPORT.md)).

So in Glyph the first question about anything on a screen is *can this be
said?* A surprising amount can: not only labels and figures but bars, charts,
list cursors, big digits — and motion, fifteen frames a second of it.

- [Slots, and saying things in them](#slots-and-saying-things-in-them)
- [The font](#the-font)
- [Fitting text](#fitting-text)
- [Boxes](#boxes)
- [Drawing with characters](#drawing-with-characters)
- [Big characters](#big-characters)
- [Moving with characters](#moving-with-characters)
- [Things that tick](#things-that-tick)
- [What the glasses move themselves](#what-the-glasses-move-themselves)
- [When the slots themselves change](#when-the-slots-themselves-change)
- [The preview's stand-in](#the-previews-stand-in)
- [What has been checked, and where](#what-has-been-checked-and-where)

## Slots, and saying things in them

A screen lists its **text slots** — places for words — and fills them from
`render`:

```ts
import { TILE_NONE, textSlot, type Screen } from "@gabrielevierti/glyph";

const status: Screen = {
  name: "Status",
  layout: TILE_NONE,                              // no pictures on this page at all
  text: [
    textSlot("title", 24, 20, 528),               // name, x, y, width — one line
    textSlot("body", 24, 60, 528, 4),             // …or several
    textSlot("foot", 24, 254, 528)
  ],
  render({ say }) {
    say("title", "Harbour");
    say("body", "Wind north-west 14 knots, gusting 22.\nHigh water 16:42.", 3);
    say("foot", "Tap: refresh", 1);
  }
};
```

- A screen has up to **seven** slots. Each is a text container on the
  glasses; the eighth the platform allows is the one Glyph listens for
  touches on.
- A slot nothing is said in this frame is blank.
- The third argument to `say` is **brightness, 0 to 4** (default 4). It is
  per slot, not per character. The five levels come out as gray 2, 4, 5, 7
  and 15 of 15.
- **The order of the list is the order of importance.** When several slots
  change at once they are sent in that order.
- When the screen is entered, what every slot says goes *with the page*: the
  whole screen is on the glasses in one call.
- After that, only slots whose words changed are sent — about 65 ms each.

Text slots sit in front of image containers and are see-through, so a figure
can be said over a ring that is drawn (the Activity demo does). Words over a
picture that is itself changing are sent after it.

## The font

One font, one size, set from the top left. No bold, no italic.

| | |
|---|---|
| Line height | 27 px: `NATIVE_TEXT.lineHeight` |
| Capitals | 16 px tall |
| Widths | proportional and kerned: `i` is 4 px, `m` 16, a space 7; digits are 11 or 12, except `1`, which is 7 |
| Block, box and shape characters | all 20 px wide: `NATIVE_CELL` |
| Longest update | 2000 characters; 1000 when it goes with a page |

**What it has** — about 1,550 of the 4,200 characters tried:

- Latin with accents (Western and Central European, Vietnamese), Greek, Cyrillic.
- Japanese kana, the common Chinese ideographs and about half of the Korean
  syllables.
- Blocks in eight heights and eight widths: `▁▂▃▄▅▆▇█` and `▏▎▍▌▋▊▉█`, with `▒ ▔ ▕`.
- Box drawing, light and heavy: `─ │ ┌ ┐ └ ┘ ├ ┤ ┬ ┴ ┼ ━ ┃ ┏ ┓ ┗ ┛ ╭ ╮ ╯ ╰` and the rest.
- Shapes: `■ □ ▲ △ ▶ ▷ ▼ ▽ ◀ ◁ ◆ ◇ ○ ● ◎ ◐ ◑ ◢ ◣ ◤ ◥ ★ ☆`.
- Arrows: `← ↑ → ↓ ↔ ↕ ↖ ↗ ↘ ↙ ⇒ ⇔`.
- `° ± × ÷ ≈ ≠ ≤ ≥ ∞ √ € £ ¥ ™ © ®` and the superscript and subscript digits.

**What it lacks**, among the things people reach for: `✓ ✗` (there is a
`✅`), `µ`, `░ ▓`, `▀ ▐` (the upper and right half blocks), `◒ ◓`, `║`,
Hebrew, Arabic, Thai, and emoji. A character the font lacks is dropped without
a word — so ask:

```ts
nativeSupports("✓");            // false
nativeMissing("Done ✓");        // "✓" — everything in the text the glasses would drop
```

`nativeWidth(text)` is how wide a line will come out, to the pixel, kerning
included. Figures are not all one width, so a number that changes moves
whatever follows it on the line by a pixel or two: put a changing figure at
the end of its line, or in a slot of its own.

## Fitting text

The glasses wrap a line that is too long for its container, at a space or a
piece of punctuation if there is one and in the middle of a word if not.
`nativeWrap(text, width)` breaks text exactly the same way, so an app can know
what a line is — to page through a long text, say, as the Reader example does:

```ts
const lines = nativeWrap(longText, 528);
say("page", lines.slice(top, top + 7).join("\n"));
```

A slot can set its text in the middle or from the right:

```ts
textSlot("state", 118, 36, 340, 1, { align: "center" });
```

There is no alignment on the glasses; Glyph does it by putting spaces in
front, so it is good to within a space (7 px).

**The lint.** Every time something is said, Glyph checks that it will show as
written: that the font has every character, and that the lines fit the slot.
What it finds is in `app.textProblems`, in the preview's status line and in a
rehearsal's report — and a test can hold it to nothing:

```ts
nativeProblems("Done ✓", slot);          // ['the glasses\' font has no "✓"']
expect((await rehearse({ screens })).textProblems).toEqual([]);
```

## Boxes

A text container can draw its own border, which makes a card, a button or a
bubble that costs no pixels:

```ts
textSlot("bubble", 24, 40, 300, 2, { border: 1, borderColor: 9, radius: 8, padding: 6 });
```

`border` is 0 to 5 px, `borderColor` a gray level 0 to 15, `radius` 0 to 10,
`padding` 0 to 32. The box is drawn inside the slot and the text inside the
box; `textSlot` makes the slot tall enough for its lines and the box together.
There is no fill. The Home demo is six such boxes and nothing else; Messages
makes its bubbles this way.

## Drawing with characters

Even's own design guidelines list the block and box characters as the way to
build interfaces, and they go a long way. All of these return a string to say.

```ts
nativeBar(0.4, 12)                    // "████▊───────": a bar, in eighths of a character
nativeBar(0.4, 12, { track: "" })     // "████▊": no track
nativeSpark([3, 5, 9, 4, 1])          // "▃▄█▄▁": a column for each value
nativeDots(2, 5)                      // "●●○○○"
nativeTab("Wind", 180) + "14 kn"      // pad to a column, to within a space
nativeColumns([[0, "00"], [120, "06"], [240, "12"]])   // labels at pixel positions
```

- A bar is `cells × 20` px long and moves in steps of 2.5 px.
- `NATIVE_BLANK` is a blank exactly one cell wide (spaces are 7 px and will
  not line things up). A list cursor is `▶` on the chosen row and
  `NATIVE_BLANK` on the others.
- Several lines can share a slot — three bars with their labels are one
  update, so they move together (the Activity demo).

A chart made this way costs 70 ms to change. The same chart drawn costs 250.

## Big characters

`nativeBig` makes characters three cells wide and five lines tall — 60 px by
135 — out of blocks:

```ts
import { NATIVE_BIG_LINES, nativeBig, nativeBigWidth, textSlot } from "@gabrielevierti/glyph";

text: [textSlot("clock", 118, 62, nativeBigWidth("00:00"), NATIVE_BIG_LINES)],
render({ say }) { say("clock", nativeBig("12:45")); }
```

It has the digits, capitals (lowercase is drawn as capitals) and
`: . , ' ! - + = / % ° ?`. The rows are 20 px tall with 7 px between them, so
it reads as a display made of bars; `{ dot: "●" }` or `{ dot: "■" }` makes it
a display made of dots.

This is the way to show a large figure. Four big digits are one text update
— about 80 ms, for a slot that size — where the same digits drawn are 200 ms
and hold the link while they cross. The Focus demo is a timer with no pictures
in it at all, and a touch never waits behind one.

The glasses redraw the whole of a slot whenever anything in it changes, and
how long that takes goes with the slot's size. So digits that change one at a
time are quicker in slots of their own: Focus says its time in three, side by
side — the tens of minutes, the minutes and the colon, the seconds — and the
wheel that turns is the only thing redrawn.

## Moving with characters

A picture gets five frames a second on a good day. Text gets fifteen. So
motion that is made of text is the motion that is smooth on the glasses.
(Fifteen is the link's ceiling, not Glyph's: it sends as fast as updates are
acknowledged. What is past it is [what the glasses move
themselves](#what-the-glasses-move-themselves).)

Each of these turns a progress, 0 to 1, into what to say. Drive them from a
`Tween` or a `StateTransition`: reading one that has not settled keeps the
app painting, and the app sends a frame for every step the link has time for,
each painted for the moment it will land.

```ts
const arriving = new Tween(0, 320, ease.outCubic);

// in onInput:  arriving.set(0).to(1, app.now);
// in render:
say("title", nativeSlide(track.title, arriving.valueAt(now)));     // glides in from the right
say("body", nativeReveal(message, typed.valueAt(now)));            // types itself out
say("total", nativeCount(0, 8420, counting.valueAt(now)));         // counts up
say("note", ...nativeFade("Saved", fading.valueAt(now)));          // five steps of brightness
say("clock", nativeBigRoll("00:20", "00:30", roll.t));             // big digits roll like a counter
say("bar", nativeBar(fill.valueAt(now), 12));                      // anything above, given a moving value
say("status", `${nativeSpinner(now)} Loading`);                    // turns on the beat, by itself
```

What makes it look good:

- **One thing moves at a time.** A slot that is moving keeps the link until
  it arrives — up to half a second — and everything else waits its turn. Two
  things that should move together belong in one slot.
- **Start fast.** The first frame lands 95 ms after the touch. With an easing
  that starts slowly (`inOutQuad`), nothing has changed by then, and the first
  frame is wasted on something else. `outCubic`, `outQuad` or `linear` show
  the touch was felt.
- **Give it time to be seen.** At 65 to 100 ms a frame, 300 ms is four frames
  and 450 ms is six. Shorter than 250 ms is a jump.
- **Put the slot that moves first** in the screen's list, unless something
  else has to answer the touch before it.

## Things that tick

A clock, a countdown, a spinner: things that change at moments known in
advance. Say when:

```ts
render({ now, say }) {
  const left = endsAt - now;
  say("time", nativeBig(clock(Math.ceil(left / 1000))));
  requestFrameAt(now + (left % 1000 || 1000));          // the next second
}
```

`requestFrameAt` does two things. The app is not painted again until then, so
a clock costs nothing between ticks. And on the glasses the update is sent
just early enough to *land* on the moment — a second changes on the second,
not a tenth of a second after it — with anything less urgent held back so the
link is free.

`now` in `render` may be a little ahead of the real clock, because a frame is
painted for when it will land. Work the time out from `now`; do not read
`Date.now()` in `render`. (The Clock example shows how to get the time of day
from it.)

For motion that really is continuous — a level meter — use
`requestFrame("ambient")`. That is rationed, to twelve text updates a second
by default (`link: { ambientTextFps }`).

## What the glasses move themselves

Everything above is sent: the app decides what a slot should say and the link
carries it, sixteen times a second at the very best. Two things are not sent
at all, because the firmware does the moving. A swipe is answered on the
glasses the moment it is made, and nothing crosses the link — which nothing an
app sends can do, on any link.

### A slot that scrolls

```ts
text: [textSlot("page", 24, 44, 528, 7, { scroll: true })],

render({ say }) { say("page", CHAPTERS[chapter]); },   // as long as it likes, up to 2000 characters

onInput(event) {
  if (event.type === "scroll-down") { chapter++; return true; }   // only ever a swipe past the end
  if (event.type === "scroll-up" && chapter > 0) { chapter--; return true; }   // …or above the top
  return false;
}
```

Say more than fits and the glasses put a mark down the right-hand side and
move the text a line for each swipe. The app is not told. It hears a swipe
only when the text had nowhere further to go — `scroll-down` past the end,
`scroll-up` above the top — which is the moment to turn the page.

- **One slot on a page may scroll**, and it takes the page's input to do it —
  so not beside a `list`.
- **New words start from the top.** Whatever a scrolling slot is told, it
  shows from its first line. Keep anything that changes by itself — a clock,
  a count — in another slot, or the reader is thrown back every time it ticks.
- **It cannot be asked where it is, or put anywhere.** The SDK has neither.
- **2000 characters.** The first 1000 arrive with the page and the rest in an
  update straight after; Glyph does that for you. Anything longer is
  chapters.
- **`say()` breaks the text a little short of the slot's edge**, so that no
  line runs under the mark (`nativeScrollText`).
- **A swipe made on words that are about to go is dropped** — a second swipe
  past the end, before the next chapter has landed, is not taken for one past
  the end of that.

### A list

```ts
list: listSlot("rows", 24, 44, 200, 5, ["Wind", "Tide", "Swell", "Pressure", "Water", "Sunset"]),
text: [textSlot("detail", 252, 50, 300, 6)],

onInput(event) {
  if (event.type === "select") { open = event.index; return true; }   // a tap: the row that was in focus
  return false;
}
```

The rows are words in the glasses' font, 40 px apart; the one in focus is
bright with a box round it, the others at the dimmest level. A swipe moves the
focus — and scrolls the list, when it has more rows than room — on the
glasses. The app hears none of it: only the tap, as `{ type: "select", index }`.
A double tap arrives as ever.

- **1 to 20 rows, 64 characters each**, one line apiece; a row too wide for
  the list is cut off at its edge.
- **It is the firmware's list.** No styling a row, no icon, no second line.
  `itemWidth` is how wide the box round the focus is (by default the list's
  width; `0` fits it to the words) and `focusBox: false` leaves only the
  brightness.
- **The app does not know which row is in focus** until the tap, and cannot
  set it.
- **Rows cannot be changed in place.** Give the screen a new `list` and call
  `app.relayout()`: a new page — and a new page starts with its first row in
  focus. So show what a row opens *beside* the list, in text slots on the same
  page, where it is one text update and the list stays where the wearer left
  it. [`examples/menu.ts`](../examples/menu.ts) is exactly that.
- **It takes the page's input**: not beside a slot that scrolls.

### What is known about how they move

Measured in the official simulator, and checked there by `npm run test:sim`
after every step of a walk up and down a list and a text:

| | |
|---|---|
| A swipe on a text | moves it one line, 27 px, until its last line is at the bottom of the slot |
| The mark | 4 px wide, 10 px in from the slot's right edge, as long as the share of the text that shows |
| A swipe on a list | moves the focus one row; the list scrolls by whole rows, and only as far as keeps the rows either side of the focus in view (`nativeListScroll`) |
| What the app hears | from a text, the swipe that could not move it; from a list, the tap, with the row's index — the first row's arrives with no index at all |
| New words in the slot | start from the top; a rebuilt page starts from the top and the first row |

How the firmware gets from one line to the next — whether it slides or steps
— the simulator does not show, and Glyph's stand-in simply steps. What is
certain is where the moving is done.

### In the preview, and in tests

With no glasses attached the app plays their part: `handleInput` moves the
stand-in's focus or its text and passes on only what the glasses would. With
simulated glasses, `launch()` keeps the left-hand picture in step with the
right (`app.mirrorNative(glasses.native)`), and `rehearse()` reports such a
touch as `firstChange: 0` with nothing sent.

## When the slots themselves change

Where the slots are is fixed for the life of a page. A screen whose slots
change — a thread that gains a bubble — makes `text` a getter and tells the
app:

```ts
get text() { return bubbles().map((b) => b.slot); },
onInput(event, app) { messages.push(reply); app.relayout(); return true; }
```

The page is built again with the new slots, and what they say goes with it.
That takes about 150 ms, so it is for a change of shape, not for motion.

## The preview's stand-in

In a browser there is no firmware to draw the text, so Glyph draws a
stand-in: each character where the glasses will put it, in letterforms with
the same measurements. Load the stand-in atlas and the preview is exact to
the pixel in position, and close in look:

```ts
import native from "@gabrielevierti/glyph/fonts/g2-native.json?url";
launch({ screens, fonts: [native] });
```

Without it the preview uses the browser's sans-serif at the right advances —
the line breaks are still right, the look is rougher. The atlas is built by
`npm run font:native`. It is a stand-in, not the font: design for the
measurements, and expect the letterforms on the glasses to be Even's.

## What has been checked, and where

The character set, every width, the kerning, the wrapping rule, the borders
and the block characters were measured in the **official Even Hub simulator
(0.9.5)**, which draws with the firmware's font. So were lists and scrolling
text: where the rows are, which is in focus after each swipe, how far the
list has scrolled, where the scroll mark is, and which touches reach the app.
`npm run test:sim` runs Glyph's demos and examples in that simulator and
compares all of that with where Glyph said it would be.

None of it has been checked on glasses from here. If the firmware and the
simulator disagree about a character, `nativeSupports` will be wrong about
that character, and an issue with a photograph would be very welcome.
