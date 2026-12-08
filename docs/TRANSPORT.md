# The link

Everything a G2 shows crosses a Bluetooth link from the phone. That link, not
the renderer, decides what an interface on the glasses can be. This page says
what it costs, where those figures come from, what Glyph does about it, and
what is still not known.

- [What crosses, and what it costs](#what-crosses-and-what-it-costs)
- [How fast anything can move](#how-fast-anything-can-move)
- [Where the numbers come from](#where-the-numbers-come-from)
- [What Glyph does about it](#what-glyph-does-about-it)
- [Budgeting a screen](#budgeting-a-screen)
- [What typical things cost](#what-typical-things-cost)
- [What is not known](#what-is-not-known)

## What crosses, and what it costs

An Even Hub app talks to the glasses in three ways.

| | What it is | On a G2 |
|---|---|---|
| **A page** | `createStartUpPageContainer` / `rebuildPageContainer`: where every container is, and what each text container says to begin with | about 120 ms (assumed), and every image container starts empty |
| **A text update** | `textContainerUpgrade`: new words for one text container, drawn by the glasses in their own font | about **60 ms + the redrawing of that container**: 65 ms for a line, 100 for a page of reading |
| **An image update** | `updateImageRawData`: new pixels for one image container | about **150 ms + its compressed bytes at 7 KB/s** |

The link is serial: one thing crosses at a time, and nothing that has started
can be called back. So the ceilings are about **15 text updates a second** —
16 for the smallest slot there could be — or **5 to 6 image updates a
second**, and an image with any detail in it takes longer than the 150 ms it
starts with.

Three things follow, and the rest of Glyph is built on them.

1. **Words are three times cheaper than the cheapest picture.** Anything that
   only has to be read should be said as text, not drawn.
2. **A picture's cost is mostly fixed.** Sending a third of the pixels does not
   take a third of the time, so what matters is how *many* containers a change
   touches, and how often.
3. **A touch waits for whatever is crossing.** If a 400 ms picture has just
   started, the answer to a tap starts 400 ms late. Motion nobody asked for
   has to leave the link free.

## How fast anything can move

Four things can change what the glasses show, and each has a rate it cannot
be pushed past.

| What moves it | How often | Why |
|---|---|---|
| **The glasses themselves** — a text that scrolls, the focus of a list | at once, as often as the finger moves | The firmware does it. Nothing crosses the link and the app is not asked. |
| **Words the app sends**, in a slot of a line or a few | about **15 a second** | A text update is about 60 ms before anything else, and the glasses take one at a time. |
| **Words in a slot the size of the screen** | 6 to 9 a second | The same, plus redrawing the whole display: 110 to 170 ms. |
| **A picture** | 2 to 5 a second | 150 ms before a pixel moves, then its bytes at 7 KB/s. |

**Twenty-five or thirty frames a second is not something an Even Hub app can
send.** Every published timing of the quickest update there is — new words
for a text container — is about sixty milliseconds or more, from four
separate projects, one of them talking to the glasses with no phone app in
between ([below](#where-the-numbers-come-from)). That is two steps of the
Bluetooth connection, there and back, and the glasses do not take a second
update while the first is unanswered.

Glyph has no limit of its own under that. Words in motion are sent as fast as
the glasses acknowledge them: on the measured link that is fifteen or sixteen
a second, and `npm run test:link` runs the same code on a link that answers in
33 ms, where it sends more than twenty-five. If a phone, or a firmware,
gives a quicker link, Glyph will use all of it without a change to an app.
(Custom firmware that changes the radio's settings exists; it is not
something an Even Hub app can count on, and its own authors say it voids the
warranty.)

What is past the ceiling is the first row of the table. A list and a
scrolling text are moved by the glasses, at the display's own pace, and the
answer to a swipe is on the display before the phone has heard of it — see
[what the glasses move themselves](NATIVE-TEXT.md#what-the-glasses-move-themselves).
So the rule for anything that should feel immediate is: if the glasses can
move it, let them.

## Where the numbers come from

Glyph's model of the link is `LINKS.g2` in [`src/glyph/link.ts`](../src/glyph/link.ts):

```ts
imageMs: 150, pixelMs: 0.0007, bytesPerSecond: 7000, textMs: 60, textPixelMs: 0.0004, rebuildMs: 120, inputMs: 30
```

so one image update is `150 + pixels × 0.0007 + lz4(bytes) ÷ 7` milliseconds,
and one text update is `60 + pixels × 0.0004`, where the pixels are those of
its container.

**The measurement.** The image and text figures are fitted to a probe someone
else ran on real glasses and published: the *Measured on glasses* section of
[`docs/g2-platform.md` in Jadoking/g2-engine](https://github.com/Jadoking/g2-engine/blob/main/docs/g2-platform.md).
One run, on 9 October 2026: G2 glasses, an iPhone on iOS 18.7, Even Hub SDK
0.0.16; the median of six updates for each case, timed around the call.

| Tile | All black | Flat gray | A coin (detailed) | Noise |
|---|---:|---:|---:|---:|
| 288×144 | 203 ms | 178 ms | 510 ms | 3264 ms |
| 144×144 | 178 ms | 162 ms | 452 ms | 1677 ms |
| 72×72 | 148 ms | 148 ms | 249 ms | 478 ms |
| 24×24 | 149 ms | 149 ms | 164 ms | 179 ms |

What that run shows: an update costs about 150 ms whatever its size; what is
added depends on the detail in the picture and not on the size of the PNG it
was handed over as; incompressible pixels cross at roughly 7 KB a second; and
a text update of about sixty characters took 59 ms. Glyph's formula reproduces
the table to within about ten per cent.

**Text.** Four projects have published what a text update takes, and they
agree:

- the same probe as above: about sixty characters, 59 ms;
- [mrahtz/even-g2-js](https://github.com/mrahtz/even-g2-js), which drives the
  glasses from a web page over Web Bluetooth with no phone app in between:
  in-place text updates at about 16 a second;
- [TotoDrum/rsvpnano](https://github.com/TotoDrum/rsvpnano), a speed reader:
  about 80 ms a text update, sent one at a time;
- [reseed-ops/bubbles-even-g2](https://github.com/reseed-ops/bubbles-even-g2),
  a game drawn as a screenful of text, measured on glasses in October 2026:
  110 to 170 ms a push from send to acknowledgement, one at a time. Its
  author took that apart: a fixed part of 55 to 108 ms, varying from one
  session to the next, and about 65 ms to redraw the display — and found that
  a blank screen, a screen of dots and a third fewer bytes all cost the same.

So what a text update says does not matter and how big its container is
does. Glyph's `textCost` is the fixed 60 ms plus 65 ms for a container the
size of the screen, in proportion for a smaller one.

**Even's own documentation** gives the same picture from the other end. The
[display guide](https://hub.evenrealities.com/docs/build/display) and the
[FAQ](https://hub.evenrealities.com/docs/reference/faq) say that a
full-screen refresh "measures around 800 ms in testing", that image data is
LZ4-compressed in transit from SDK 0.0.12, that image updates cannot be sent
concurrently, and that each `updateImageRawData` call holds the image path for
100 ms — "treat 100 ms as a floor". Four quarter-screen tiles at 180 to 200 ms
each is that 800 ms.

**What is assumed, not measured.** Nobody has published these, so Glyph
guesses, and says so in the code:

- `rebuildMs: 120` — what a page rebuild takes.
- `inputMs: 30` — a touch on the temple reaching the app: one step of the
  30 ms the probe's timings come in.
- That the redrawing in a text update goes with its container's size all the
  way down (`textPixelMs`). What has been timed is a short line and a whole
  screen; in between is a straight line.
- That the host's LZ4 behaves like the reference encoder Glyph carries
  (`lz4Size`). The sizes Glyph predicts are the sizes a standard LZ4 block
  encoder produces.

`LINKS.slow` and `LINKS.fast` bracket the measured link — a bad day, and what
a quicker pipeline would give — for checking that a design does not fall apart
on one or waste the other. `LINKS.none` costs nothing: it is what a browser
preview and the Even Hub simulator are.

**And then it measures.** The profile is only where Glyph starts. The runtime
times every update it sends and a `LinkEstimator` fits the fixed cost and the
byte rate of the link it is actually on, so that "paint this for when it will
land" is worked out from this phone and these glasses, not from one run on
someone else's.

## What Glyph does about it

### What the glasses can move, they move

A screen may have a `list`, or a text slot made with `scroll: true`. The
firmware moves both — the focus of the one, the lines of the other — and a
swipe on either is answered on the glasses with nothing sent. The app hears
only what it has to: the tap that chooses a row, the swipe that found the
text already at its end. This is the only motion on a G2 that does not wait
for the link, so it is where anything that is browsed or read belongs.
[How](NATIVE-TEXT.md#what-the-glasses-move-themselves).

### Two ways onto the display

A screen has up to seven **text slots** and up to four **image containers**
(the platform allows eight text or list containers; Glyph keeps one for
input, unless a list or a scrolling slot is there to take it). `say()` fills
a slot; anything drawn with `g` lands in whichever image container it falls
inside.

```ts
const screen: Screen = {
  name: "Timer",
  layout: regions("timer", [region(24, 46, 112, 112, { name: "dial" })]),   // one picture
  text: [textSlot("time", 152, 60, 400), textSlot("bar", 152, 100, 400)],   // two lines of words
  render({ g, now, say }) {
    drawDial(g, now);                     // pixels: about 200 ms a change
    say("time", "12:45");                 // words: about 65 ms a change
    say("bar", nativeBar(0.4, 12));
  }
};
```

[Text the glasses draw](NATIVE-TEXT.md) is the guide to the second kind: the
font, bars and charts made of characters, big digits, and motion.

### Containers only where the ink is

A container is 20×20 at the least and 288×144 at the most, and there are four.
Glyph does not pretend the display is one surface: a screen says where its
pictures are with `regions()`, and what is drawn outside them is not sent
(`rehearse()` and the preview report it as stray ink). `layout: "auto"` wraps
containers round whatever a screen draws; `TILE_NONE` is a page with no
pictures at all, which arrives whole in one call.

A new page starts with its image containers empty, so Glyph never sends an
empty tile — only the ones with something in them.

### Small on the wire

Pixels cross LZ4-compressed, so what a picture costs beyond its 150 ms is what
LZ4 makes of it. Glyph computes that size itself (`lz4Size`) to predict how
long each update will take, and helps the compressor:

- **Hints.** LZ4 finds repeats through a table that remembers only the last
  place it saw each four bytes. A row with several strokes at the same level
  fools it, and rows that are identical to the row above get stored again.
  `hintGray4` moves one pixel in such a row by one level — invisible — and
  the rows below then copy from above. Flat art crosses three to twenty times
  smaller: big dot-matrix digits go from 1443 to 314 bytes. On by default
  (`link: { hints: false }` turns it off).
- **Packed Gray4** can be handed to the host directly
  (`connect({ imageFormat: "gray4" })`), which saves the phone a PNG encode
  and decode per update. The SDK and the official simulator accept it; it has
  not been confirmed on hardware from here, so PNG is the default.

What makes a picture cheap is in [What typical things cost](#what-typical-things-cost).

### Painted for when it lands

An update sent now is seen 60 to 400 ms from now. So Glyph does not send the
frame it has: when the link is free it paints the screen *as it will be when
this update lands* — 60 ms ahead for words, the predicted cost ahead for a
picture — and sends that. A tween is shown where it will be, not where it was.

Anything that will have come to rest within half an update of landing is
painted at rest (`link: { snap }`): a pose that is nearly the last one is not
worth an update followed by a correction.

### In this order

When several things have changed, the app sends one at a time, in an order
chosen for what the wearer sees:

1. **Words being taken away** go first, so nothing is left hanging over a
   picture that is about to change.
2. **Words before pictures.** A text update is on the glasses 95 ms after the
   touch (30 in, 65 out). Slots go in the order the screen lists them, which
   is therefore the order of importance.
3. **Words that are moving keep the link.** A bar filling or a line sliding in
   gets its frames back to back, fifteen a second, for up to half a second —
   the same frames with a picture sent between them would stutter. And if the
   thing in motion has nothing new to say for an instant — a wheel between
   two of its steps — the link is held for it rather than given to something
   else, whose update would land as a frame that came late.
4. **Then pictures**, after at most two changed slots, so a screen with a lot
   to say does not hold its picture back. Words that sit on top of a picture
   which is itself changing follow that picture.
5. **Everything waiting gets one turn before anything gets a second.**

### Motion nobody asked for is rationed

A touch, an `invalidate()` and anything on its way to rest are sent as fast as
the link allows. Motion with no end to it — `requestFrame("ambient")`, a
screen marked `animated` — is held to `ambientFps` pictures a second (default
2) and `ambientTextFps` text updates a second (default 12, three quarters of
what the link will carry), so that the link is free often enough when a touch
comes — and for the batteries: lower it for anything that runs all day.

Something that changes at a known moment should not be polled for at all:

```ts
requestFrameAt(now + untilTheNextSecond);
```

The app sleeps until then, and sends the update just early enough for it to
*land* at that moment. A clock asked for this way keeps time; rationed
updates are held back when one of these is due, so it finds the link free.
An announced change is answered at once in words, but it is not a touch: a
picture that was moving anyway stays on its ration.

### A new page when the containers change

Containers are fixed for the life of a page. Going to a screen with a
different layout, or calling `app.relayout()` after a screen's slots change,
rebuilds the page: about 120 ms, during which the new screen's words go with
it, so a page of text is complete the moment it appears and its pictures
follow one by one.

An animated transition between two screens is shown on the glasses only if
the link could carry a handful of full repaints while it lasts — which, at
150 ms a tile, is almost never. The preview plays the transition; the glasses
get the cut.

## Budgeting a screen

Glyph runs the real app and the real transport against glasses that are not
there, with every update taking as long as the link takes.

**In the browser.** `launch()` and `npm run dev` show two pictures: what the
app draws, and what the glasses would be showing. Under them, for each touch:
how long until the first change reached the glasses, how long until it was
complete, and how many updates it took.

**In a test.** `rehearse()` plays a script of touches on a clock stepped by
hand, so twenty seconds take a moment and the answer is the same every run:

```ts
const report = await rehearse({ screens, script: [{ at: 1000, input: "tap" }] });
report.touches[0].firstChange;   // ms from the touch to the first change on the glasses
report.touches[0].settled;       // …to the last
report.strayInk;                 // pixels drawn outside every container: should be 0
report.mismatch;                 // pixels where the glasses ended up differing from the app: 0
report.violations;               // platform rules broken: none
report.textProblems;             // text that will not fit, or uses a character the font lacks
```

**From the command line.**

```bash
npm run compare -- --numbers            # every demo: what each touch cost
npm run compare -- weather --touches --log   # one demo, every update that crossed
npm run compare -- --link slow          # on a bad day
npm run compare                         # the films: browser above, glasses below
```

The demos, on `LINKS.g2`, milliseconds from the touch:

| Demo | To the glasses (mean) | (worst) | Complete (worst) | Images | Text updates |
|---|---:|---:|---:|---:|---:|
| Home | 114 | 150 | 902 | 4 | 46 |
| Weather | 96 | 96 | 695 | 1 | 43 |
| Focus | 97 | 99 | 551 | 0 | 152 |
| Music | 94 | 95 | 947 | 7 | 111 |
| Route | 114 | 269 | 1303 | 17 | 126 |
| Activity | 96 | 96 | 1020 | 5 | 41 |
| Messages | 121 | 150 | 173 | 0 | 19 |
| Notes | 20 | 150 | 234 | 0 | 5 |
| Capsule | 128 | 295 | 562 | 10 | 53 |

`npm run test:link` holds every demo to a budget of 150 ms on average and
320 ms at worst to the first change, and a second and a half to complete.
The worst cases are a touch that arrived while a picture was crossing (Route's
map, Capsule's card) and a touch that needs a new page (Home, Messages).
Notes is the odd one out: twenty-three of its twenty-five touches are swipes
on a list or a scrolling text, which the glasses answer themselves — 0 ms,
and nothing sent.

**Against Even's simulator.** `npm run test:sim` runs demos and examples in
the official Even Hub simulator through the real SDK and compares its
screenshots with what Glyph believes it sent: which containers, which pixels,
where each line of text begins and ends — and, for what the glasses move
themselves, which row of a list is in focus after each swipe, how far it has
scrolled, where a scrolling text's mark is, and which touches reached the
app. That checks Glyph's idea of the platform — container rules, the font's
metrics, the firmware's own scrolling — not its timing, which the simulator
does not model.

## What typical things cost

On `LINKS.g2`. Sizes are after LZ4.

| | Bytes | Time |
|---|---:|---:|
| A swipe on a list, or on a text that scrolls | 0 | nothing: the glasses move it |
| A line of text | 10–90 | 61–66 ms |
| Three lines of bars and figures (`nativeBar`) | 140 | 73 ms |
| Two big digits in a slot of their own (`nativeBig("45")`) | 110 | 68 ms |
| Five lines of big digits in one slot (`nativeBig("12:45")`) | 260 | 78 ms |
| A page of reading, seven lines | 300–900 | 100 ms |
| A page of seven text containers | 300–500 | 120 ms |
| An empty or flat-filled 112×112 picture | 40–60 | 165 ms |
| Flat shapes on whole pixels: a cover, bars, dot-matrix digits | 200–350 | 190–210 ms |
| A stroked icon or an arrow, 112×112 | 300–550 | 200–240 ms |
| An anti-aliased ring or dial, 110–140 px across | 700–950 | 270–300 ms |
| A rounded card with an icon, 288×112 | 650–1200 | 265–340 ms |
| A full 288×144 tile of detailed drawing | 2000–3500 | 450–700 ms |

So, for a picture that has to move:

- **Give it a container of its own**, as small as will hold it. Nothing else
  is re-sent when it changes.
- **Flat levels on whole pixels.** Rectangles, bars, dot-matrix digits
  (`matrixText`): rows repeat, and repeated rows are nearly free.
- **Soft edges are what cost.** A ring is all edge. Do not draw a second ring
  under it as a track; mark the ends of the scale instead.
- **If it is a figure, a bar, a list or a level meter, it is not a picture.**
  Say it.

## What is not known

Stated plainly, because a framework that hides this would be lying to you.

- **The timing is a model.** It comes from one published run on one phone and
  from Even's documentation. Nothing in this repository has been timed on
  glasses. `npm run bench` (with glasses paired) reports real round trips, and
  the runtime's estimator will follow whatever link it finds — but the films
  and figures here are simulations.
- **A page rebuild and a touch** have never been timed by anyone who published
  it. 120 ms and 30 ms are estimates. Whether a rebuild flickers is not known
  either; Even's guide says a text update is "flicker-free on hardware" and
  says nothing of the kind about a rebuild.
- **A text update between a line and a screenful** has not been timed by
  anyone who published it; nor has one of the full 2000 characters.
- **How the firmware moves a line.** That a scrolling text and a list are
  moved by the glasses is Even's documentation, and the official simulator
  shows where each ends up. Whether the firmware slides from one line to the
  next or steps is not something the simulator shows.
- **The font.** What the glasses' font contains and how wide each character
  is were measured in the official simulator (0.9.5), which is where the block
  characters, the box-drawing set and the borders were checked too. That the
  firmware matches the simulator is Even's claim, not something tested here.
- **The display.** The simulator shows the top seven of sixteen gray levels
  identically. Whether the real display separates them is unknown, so nothing
  in Glyph depends on telling level 9 from level 15.
- **Packed Gray4 input** is accepted by the SDK and the simulator and is
  untested on hardware; PNG stays the default.

If you have glasses and five minutes, the most useful thing you can do for
this page is run `npm run bench` and open an issue with what it prints.
