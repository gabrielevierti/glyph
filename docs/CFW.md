# Glyph on custom firmware

> **Experimental.** This targets community custom firmware for the G2
> ([g2flash](https://github.com/jimrandomh/g2flash), the firmware behind
> [Faceclaw](https://github.com/jimrandomh/faceclaw)). Installing it voids the
> glasses' warranty and can brick them; an Even app OTA update puts the stock
> firmware back. Nothing here has run on real glasses yet. This module is
> **GPL-3.0-or-later**, like the firmware it targets; the rest of Glyph stays
> MIT.

Try it: `npm run dev` and open
[`/examples/cfw/index.html`](../examples/cfw/index.html). Without glasses
the page shows what the lens would; **Connect glasses** asks for the left arm,
then the right (Web Bluetooth: Chrome on Android or a computer, Bluefy on
iPhone), checks the firmware and runs the scene on them, their touches
driving it.

Stock Glyph sends every change over Bluetooth, so motion runs at the link's
pace: about fifteen frames a second for text and two to five for pictures
([why](TRANSPORT.md#how-fast-anything-can-move)). The custom firmware adds
something the stock one does not have: **display lists**. A display list is
drawing — rectangles, lines, images, copies of a region — whose coordinates
can be small programs of time. The glasses keep it and redraw it themselves,
a frame every 11 ms (once per scan of the 90 Hz panel), for as long as
anything in it is still moving. Nothing more is sent.

So the design changes. The phone draws the art once, with all of Glyph —
fonts, icons, components — and uploads it. A touch sends one small list
describing where everything should go and how; the glasses play it.

```ts
import { CfwSession, SessionList, tweenExpr } from "@gabrielevierti/glyph/cfw";

const session = new CfwSession(transport);                 // transport: see below
session.screen(backgroundLevels);                          // pixels under everything
const rows = session.image("rows", rowStripLevels, 300, 416);   // uploaded once

box.to(focus, now);                                        // Glyph's own Tween
scroll.to(first * 52, now);

const list = new SessionList();
list.copy(rows, 0, tweenExpr(scroll, now), 300, 260, 48, 108);  // a list that scrolls
list.roundRect(42, tweenExpr(box, now), 312, 48, { border: 15, radius: 12 });
session.present(list);                                     // a few hundred bytes
```

[`examples/cfw/launcher.ts`](../examples/cfw/launcher.ts) is a whole screen
built this way: a focus box that slides, a list that scrolls, a caption that
rolls, a needle on a spring, a bar that fills, a ripple on tap. A swipe sends
about 1.5 KB, a tap 360 bytes; the art, 200 KB, goes once.
`node tools/cfw-film.mjs` films it at 90 frames a second, as the glasses
would draw it.

## Two ways to run Glyph

| | Stock firmware (Even Hub) | Custom firmware (`/cfw`) |
|---|---|---|
| Who can use it | anyone with G2s and the Even app | whoever flashes g2flash, voiding the warranty |
| Distribution | the Even Hub store | your own app; not the store |
| Display | 576 × 288 | the whole panel, 640 × 480 |
| Motion an app sends | ~15 frames a second (text), 2–5 (pictures) | 90 frames a second, played by the glasses |
| Motion the glasses do themselves | lists, scrolling text | anything you describe in a list |
| Status | complete, tested in Even's simulator | complete; tested against a stand-in for the firmware, not yet on glasses |

**Today, Glyph at its fullest is the stock path:** text slots for anything
read, `list` and `scroll: true` for anything browsed, small picture
containers for what must be drawn — everything in
[Getting started](GETTING-STARTED.md). That is what ships, on every pair.

**The custom firmware path is for when the motion is the point** — a
launcher, a HUD, a game — and the people using it will flash their glasses.
To use it:

1. Flash the glasses with g2flash: with the Faceclaw Android app, which does
   it during set-up, or with `g2flash.py` from a computer.
2. Draw your art with Glyph — any component, font or icon — and send it once:
   `session.screen(levels)` for what stays, `session.image(key, …)` for strips
   that windows slide over.
3. On each touch, move Glyph's own `Tween`s and `Spring`s and present a new
   `SessionList` whose coordinates are `tweenExpr(…)` and `motionExpr(…)`.
4. Preview exactly what the lens will show with `session.frame()`, or film it
   with `tools/cfw-film.mjs`.
5. Connect: `const link = new G2CfwLink(await webBluetoothArms()); await
   link.start(); new CfwSession(link)` — and `link.onGesture(...)` for the
   touches. Any other way of reaching the two arms works too: implement
   `G2Arm` (a write, notifications, the MTU).

`node tools/versus.mjs <launcher|navigate|music>` films stock Glyph and Glyph
on the custom firmware side by side, the same touches at the same moments,
each panel at its true resolution.

## The scenes

Four scenes in [`examples/cfw`](../examples/cfw), each a pattern to copy:

| | What moves on the glasses | Sent per touch |
|---|---|---|
| [`panel.ts`](../examples/cfw/panel.ts) | the 576 × 288 frame growing to the whole panel | — |
| [`launcher.ts`](../examples/cfw/launcher.ts) | focus box, scrolling list, rolling caption, spring needle, bar, ripple | ~1.5 KB |
| [`navigate.ts`](../examples/cfw/navigate.ts) | rolling digit wheels; bar and map dot for the whole approach; the arrow changing | ~250 B a second |
| [`music.ts`](../examples/cfw/music.ts) | a looping equaliser, a scrolling title, the time bar — a minute of it from one list | ~20 KB to play, 600 B to pause |

`node tools/cfw-film.mjs <scene>` films any of them at 90 frames a second.

## What is in it

| | |
|---|---|
| `E`, `Expr` | Expressions: the firmware's stack machine — i32 and f32 arithmetic, `time()`, its seven built-in curves, `lerp` — checked as they are built, at most 1024 bytes. `evaluate()` runs one exactly as the firmware does, f32 rounding included. |
| `tweenExpr`, `motionExpr`, `track` | Glyph's motion as expressions. A `Tween` on `linear`, `inQuad`, `outQuad`, `inOutQuad`, `inCubic`, `outCubic` or `inOutCubic` is exact. Anything else — springs, `outBack`, a function of your own — is sampled into straight pieces within a third of a pixel. |
| `DisplayList` | Draw calls: `roundRect`, `fill`, `clear`, `line`, `image`, `copy`, `list`, each with an optional clip (which may move) and stereo depth. |
| `imageResource` | Gray levels to an image resource, 4 bits a pixel, at most 64 KB. |
| `CfwSession` | Keeps track of what the glasses hold, uploads each resource once (in chunks), sends the screen buffer in bands of the rows that changed, double-buffers the root list, and counts every byte. |
| `CfwGlasses` | The glasses' side, in the browser: resource cache, screen buffer, root list, and a renderer that follows the firmware's code for every call Glyph sends — scanline insets of rounded corners, max-blended fills, the line's stepping, clips, nested lists, refusals. `apply()` takes the raw messages. |
| `G2CfwLink`, `webBluetoothArms` | The Bluetooth side: both arms, the security authentication, the firmware check (`Faceclaw/45` or later), the session start, the framebuffer lease and its renewal, the EvenHub keep-alive, the private stream's packets and acknowledgements (each message waits for both lenses, and is sent again if refused), touches as gestures, and a clean stop. |

`npm run test:cfw` checks all of it: the wire format, the expression machine
against the firmware's rules, Glyph's easings against the firmware's curves,
motion to within a pixel, and what lists draw.

## What is not done

- **Glasses.** The Bluetooth side follows Faceclaw's session code and the
  firmware's receiver, and `npm run test:cfw` runs it against a stand-in for
  that receiver — packets checked, records reassembled, every lens
  acknowledging — which ends up drawing exactly what the preview drew. It has
  not been run against real glasses: the first person to do so will find out
  what the stand-in got wrong.
- **Compression.** Messages go uncompressed, which the firmware accepts.
  Faceclaw deflates its stream; doing the same would make uploads faster.
- **One message at a time.** Each waits for both lenses before the next goes;
  Faceclaw keeps several in flight.
- **The firmware's version.** Each g2flash build reports a revision
  (`Faceclaw/<n>`); `G2CfwLink` refuses anything older than 45, the revision
  these sources are.
- **Text, fonts and the stock font** (draw calls 3 and 5), **run-length coded
  images**, **bounding boxes** and **colour remaps** are not sent by Glyph; it
  draws text into images on the phone.
- **Timing.** That the glasses redraw every 11 ms is the firmware's own
  constant, and a frame that takes longer to draw is followed by the next at
  once; how long a complicated list takes to draw on the glasses is not known.
  The 90 ms from touch to motion in the film is an estimate: the touch's 30 ms
  to the phone and one small message, at the stock link's pace — the custom
  firmware's faster radio settings should make it less.

## Sources

- [g2flash](https://github.com/jimrandomh/g2flash) — the patches: the
  display-list interpreter (`patches/display_list.c`), the expression machine
  (`patches/draw_expression.c`), images (`patches/texture_draw.c`), the
  resource cache (`patches/resource_cache.h`) and the animation timer
  (`patches/zlib_glue.c`).
- [Faceclaw](https://github.com/jimrandomh/faceclaw) — the phone side that
  speaks it: the message types and their framing
  (`tools/screen-recording-visualizer/FORMAT.md`, `emulator.js`) and the
  display-list notes (`app/graphics/display-list.md`).
