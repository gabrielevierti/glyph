# Getting started

From nothing to an app on the glasses. You do not need glasses for any of it
until the last step: the preview shows what they would show, as slowly as
they would show it.

1. [Start a project](#1-start-a-project)
2. [A screen](#2-a-screen)
3. [Look at it](#3-look-at-it)
4. [Say more](#4-say-more)
5. [Draw something](#5-draw-something)
6. [Touches](#6-touches)
7. [Make it move](#7-make-it-move)
8. [Things that tick](#8-things-that-tick)
9. [More than one screen](#9-more-than-one-screen)
10. [On the glasses](#10-on-the-glasses)
11. [Test it](#11-test-it)

## 1. Start a project

You need Node.js 20 or later.

The quickest start is the starter in this repository — a complete project
with one screen in it:

```bash
npx degit gabrielevierti/glyph/examples/starter my-app
cd my-app
npm install
npm run dev
```

Or add Glyph to a Vite project you already have:

```bash
npm install gabrielevierti/glyph @evenrealities/even_hub_sdk
```

To read and run the examples first, clone the repository:

```bash
git clone https://github.com/gabrielevierti/glyph.git
cd glyph && npm install
npm run examples        # the six examples, each beside simulated glasses
npm run dev             # the preview: reference screens and the nine demo apps
```

## 2. A screen

An app is a list of screens. A screen is a plain object: where its words go,
where its pictures go, what to show, and what to do with a touch.

```ts
import { TILE_NONE, launch, textSlot, type Screen } from "@gabrielevierti/glyph";
import native from "@gabrielevierti/glyph/fonts/g2-native.json?url";

let taps = 0;

const hello: Screen = {
  name: "Hello",
  layout: TILE_NONE,                                   // no pictures on this page
  text: [
    textSlot("title", 24, 104, 528, 1, { align: "center" }),
    textSlot("line", 24, 140, 528, 1, { align: "center" })
  ],
  onInput(event) {
    if (event.type !== "tap") return false;            // not ours
    taps++;
    return true;                                       // handled: paint again
  },
  render({ say }) {
    say("title", "Hello, glasses");
    say("line", taps === 0 ? "Tap the temple" : `Tapped ${taps} times`, 2);
  }
};

launch({ title: "Hello", screens: [hello], fonts: [native] });
```

The display is 576 × 288. `textSlot(name, x, y, width, lines)` is a place for
text the glasses draw in their own font; `say(name, words, brightness)` fills
it. `render` is called whenever something has changed; it should say and draw
the whole screen each time, from whatever state you keep.

## 3. Look at it

`launch()` runs the app wherever the page is. Opened in the Even app, it goes
to the glasses. In a browser it shows two pictures:

- **What the app draws** — every frame, immediately.
- **On the glasses** — the same app through a simulated Bluetooth link: 150 ms
  for a picture plus its bytes, 65 ms for a line of text, one thing at a time.

Enter or a click is a tap. Backspace or a right-click is a double tap. The
arrow keys or the wheel scroll. Under the pictures, each touch is timed: how
long until the glasses showed anything, and how long until they showed
everything.

**Design against the second picture.** The first is what you meant; the
second is what the wearer gets. [The link](TRANSPORT.md) explains the numbers.

To see a bad day, hand `launch` a slower link: `simulate: LINKS.slow`. And
`?glasses=sim` or `?glasses=real` on the page's address says which glasses to
use, whatever the page is opened in.

## 4. Say more

Text is the fast way onto the display, and it does more than words:

```ts
import { nativeBar, nativeSpark, nativeTab } from "@gabrielevierti/glyph";

say("battery", `${nativeTab("Battery", 120)}${nativeBar(0.65, 10)}  65 %`);   // a bar, in eighths of a character
say("week", nativeSpark([410, 655, 300, 520]));                              // ▅█▄▆
say("body", "Several lines\nin one slot", 3);                                 // brightness 0–4
```

A screen has up to seven slots; each can hold several lines. Big digits, list
cursors, boxes, charts and motion are all in
[Text the glasses draw](NATIVE-TEXT.md). The preview tells you when you say
something the glasses' font cannot show.

## 5. Draw something

For what cannot be said — an arrow, a dial, an icon — give the screen an
**image container** and draw in it:

```ts
import { region, regions, textSlot, type Screen } from "@gabrielevierti/glyph";

const DIAL = region(56, 78, 136, 84, { name: "dial" });      // x, y, width, height

const gauge: Screen = {
  name: "Gauge",
  layout: regions("gauge", [DIAL]),                           // up to four of them
  text: [textSlot("value", 216, 78, 320)],
  render({ g, say }) {
    g.arc(124, 150, 54, Math.PI, Math.PI * 1.65, { stroke: 15, width: 7 });   // gray levels are 0–15
    g.circle(124, 150, 4, { fill: 15 });
    say("value", "65 %");
  }
};
```

`g` draws shapes, paths, text in any font, icons, charts and
[134 components](COMPONENTS.md). Three things to know:

- **Only what is inside a container is sent.** A container is 20×20 to
  288×144 pixels, and a page has at most four. The preview reports anything
  drawn outside them.
- **Every change to a picture re-sends its whole container** — 150 ms and
  up. Keep each moving thing in a container of its own, as small as fits.
- If you would rather not place containers by hand, `layout: "auto"` wraps
  them round whatever the screen draws.

## 6. Touches

The glasses have four gestures: `tap`, `double-tap`, `scroll-up` and
`scroll-down`. `onInput` gets each one first; return `true` if the screen
used it. What it does not use, the app does: a double tap goes back.

```ts
onInput(event, app) {
  if (event.type === "scroll-down") index = Math.min(items.length - 1, index + 1);
  else if (event.type === "scroll-up") index = Math.max(0, index - 1);
  else if (event.type === "tap") app.push("Detail");
  else return false;
  return true;
}
```

There is no pointer, so one thing has the focus and the gestures act on it.
`Cursor` keeps a selection and a scrolled window over a list you draw
yourself.

Two things the glasses will do for you, and do faster than anything you can
send, because nothing is sent at all:

```ts
// A list. The glasses draw it and move its focus; a tap arrives as `select`.
list: listSlot("rows", 24, 44, 200, 5, ["Wind", "Tide", "Swell", "Pressure", "Water", "Sunset"]),
onInput(event) { if (event.type === "select") { open = event.index; return true; } return false; }

// Long text. The glasses scroll it; a swipe past either end is the only one you hear.
text: [textSlot("page", 24, 44, 528, 7, { scroll: true })],
onInput(event) { if (event.type === "scroll-down") { chapter++; return true; } return false; }
```

A swipe on either is answered on the glasses, at once. The Menu and Reader
examples are these two; [what the glasses move themselves](NATIVE-TEXT.md#what-the-glasses-move-themselves)
has the rules that come with them.

## 7. Make it move

A motion value is something you read while painting. Reading one that has not
settled is what keeps the app painting; when everything has, it stops.

```ts
import { Tween, ease, nativeBar } from "@gabrielevierti/glyph";

const level = new Tween(0.35, 450, ease.outCubic);

// in onInput:
level.to(0.8, app.now);

// in render:
say("bar", nativeBar(level.valueAt(now), 12));
```

On the glasses, that bar gets a frame every 65 ms — it is seen to fill. A
*picture* driven by the same tween gets one frame, drawn where the motion
will be when the frame lands. So:

- **Put the motion in text** where you can: bars, figures that count, lines
  that slide in, big digits that roll.
- **Let pictures arrive.** One pose, in the right place, is better than three
  late ones.
- **Start fast** (`ease.outCubic`, `ease.linear`): the first frame lands 95 ms
  after the touch and should already show a change.

`Spring`, `StateTransition`, `morph`, `swap`, `iconMorph` and the rest are in
[Motion](MOTION.md).

## 8. Things that tick

A clock does not move between one second and the next. Say when it will next
change, instead of asking to be painted over and over:

```ts
render({ now, say }) {
  const left = endsAt - now;
  say("time", nativeBig(format(Math.ceil(left / 1000))));
  requestFrameAt(now + (left % 1000 || 1000));
}
```

The app sleeps until then, and the update is sent early enough to land on the
second. Use `now` from `render` for time, not `Date.now()`: a frame for the
glasses is painted for the moment it will arrive.

## 9. More than one screen

```ts
launch({ screens: [list, detail] });

app.push("Detail");     // go there, remembering the way back
app.pop();              // back — which is also what an unhandled double tap does
app.goto("Settings");   // go there, no way back
```

On the glasses each screen is a page. A new page arrives with all its words
on it; its pictures follow.

## 10. On the glasses

**In Even's simulator** — no hardware needed, and it draws with the real
firmware font:

```bash
npm run dev       # in one terminal
npm run sim       # in another: evenhub-simulator http://localhost:5173
```

The simulator has no link delay: use it to check the look, and Glyph's
preview to check the speed.

**On real glasses**, from your development machine: serve on your network and
open the address through the Even app.

```bash
npm run dev -- --host
npx evenhub qr --url http://YOUR_LAN_IP:5173     # scan it in the Even app
```

**As a package**, to install or submit:

```bash
npm run build
npx evenhub pack app.json dist
```

`app.json` is the manifest: your package id, name and version. The starter has
one to edit.

## 11. Test it

`rehearse()` runs your screens against simulated glasses on a clock it steps
itself. A twenty-second script takes a moment, and gives the same answer on
every run:

```ts
import { rehearse } from "@gabrielevierti/glyph";

const report = await rehearse({
  screens: [hello],
  script: [{ at: 1000, input: "tap" }, { at: 2000, input: "tap" }]
});

report.touches[0].firstChange;    // ms until the glasses showed anything: about 90
report.violations;                // platform rules broken: []
report.textProblems;              // text the glasses would not show as written: []
report.strayInk;                  // pixels drawn outside every container: 0
report.mismatch;                  // pixels where the glasses ended up wrong: 0
```

Glyph draws with the browser's canvas, so tests run in a browser — Vitest's
browser mode, or a page driven by Playwright, which is how this repository
does it ([`tests/link.html`](../tests/link.html) and
[`tests/link.mjs`](../tests/link.mjs) are a pattern to copy).

## Where next

- [Text the glasses draw](NATIVE-TEXT.md) — the font, bars and charts, big digits, motion.
- [The link](TRANSPORT.md) — what everything costs, and how Glyph schedules it.
- [Motion](MOTION.md) — tweens, springs, morphs, transitions.
- [Components](COMPONENTS.md) — everything that can be drawn.
- [`examples/`](../examples) — six small apps to copy: Hello, Clock, Counter, Menu, Reader, Gauge.
- [`src/demos/`](../src/demos) — nine larger ones, each a single file.
