<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="img/readme/banner-dark.svg">
  <img src="img/readme/banner-light.svg" width="100%" alt="Glyph: the UI framework for Even Realities G2. Say it as text, draw what must be drawn, and move at the speed of the link.">
</picture>

<p>
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="#say-it-or-draw-it"><b>Say it or draw it</b></a> ·
  <a href="#demo-apps"><b>Demos</b></a> ·
  <a href="#examples"><b>Examples</b></a> ·
  <a href="#glyph-on-custom-firmware"><b>Custom firmware</b></a> ·
  <a href="docs/GETTING-STARTED.md"><b>Guide</b></a> ·
  <a href="docs/NATIVE-TEXT.md"><b>Text</b></a> ·
  <a href="docs/TRANSPORT.md"><b>The link</b></a> ·
  <a href="docs/MOTION.md"><b>Motion</b></a> ·
  <a href="docs/COMPONENTS.md"><b>Components</b></a>
</p>

</div>

Glyph is a UI framework for **Even Realities G2** smart glasses: a green display with 16 gray levels, fed over Bluetooth by a web page on a phone. It comes in two editions, built from the same code:

| | **Glyph** | **Glyph on custom firmware** |
|---|---|---|
| Runs on | every pair of G2s, with the Even app | G2s flashed with the community firmware [g2flash](https://github.com/jimrandomh/g2flash) |
| Ships through | the Even Hub store | your own page or app |
| Display | 576 × 288 | the whole panel, 640 × 480 |
| Motion | ~15 frames a second for text, 2–5 for pictures, sent by the phone; lists and long text moved by the glasses | **90 frames a second, played by the glasses themselves** |
| A touch costs | a text update or two, ~100 ms | one small list, about 1.5 KB |
| Status | complete; tested in Even's simulator | complete; tested against a stand-in for the firmware, not yet on real glasses |
| Licence | MIT | GPL-3.0 (`src/cfw`, `examples/cfw`) |

Everyone gets the first: components, animations and everything else, working on stock glasses. Whoever installs g2flash unlocks the second — and the same art, the same tweens and springs, play on the glasses at their own frame rate.

<p align="center">
  <img src="img/versus/launcher.gif" width="100%" alt="The same swipes on two pairs of glasses. Left: Glyph on stock firmware, in the 576 by 288 area Even Hub apps get. Right: Glyph on custom firmware, on the whole 640 by 480 panel, the focus sliding and the list scrolling at 90 frames a second.">
  <br>
  <sub>The same swipes at the same moments, each at the glasses' true resolution. <b>Left:</b> Glyph on stock firmware — the frame inside is the 576 × 288 that Even Hub apps get. <b>Right:</b> Glyph on custom firmware, on the whole panel. Both simulated: see <a href="#what-is-known-and-what-is-not">what is known and what is not</a>.</sub>
</p>

### Glyph: built round the link

On stock firmware everything crosses Bluetooth. A picture takes the link 150 milliseconds before a pixel has moved, and one thing crosses at a time — so an interface that runs at 30 frames a second in a browser runs at 3 on the glasses, with every touch waiting its turn. Glyph is built round the link instead of in spite of it:

- **It lets the glasses move what they can.** A list and a long text are the firmware's to move: a swipe is answered on the glasses, at once, and nothing is sent.
- **It says what can be said.** Words go to the glasses as words and the glasses draw them: 65 ms, fifteen updates a second — as fast as the link takes anything. Bars, charts and big digits are made of characters, so they move at that speed too.
- **It draws what has to be drawn** — in small containers placed only where the pictures are, compressed hard, each sent once and painted for the moment it will land.
- **It schedules the link**: words before pictures, the answer to a touch before anything else, a ration for motion nobody asked for, and a clock tick that lands on the second.
- **It shows you the result before you own glasses.** The preview runs your app beside simulated glasses with every update taking as long as the link takes, and tells you what each touch cost.

<p align="center">
  <img src="img/compare/home.gif" width="640" alt="The Home demo, filmed twice at once: the browser preview above, the simulated glasses below. A touch reaches the glasses in about a tenth of a second.">
  <br>
  <sub>The <b>Home</b> demo. Above, what the app draws; below, what the glasses would show, on a link of 150 ms a picture and 65 ms a line of text.</sub>
</p>

On that link, across the nine demo apps, a touch shows on the glasses in **95 to 130 ms** on average and everything it causes is there within about a second — and in the one built on a list and a scrolling text, twenty-three touches in twenty-five are answered by the glasses themselves, in no time at all. The 0.6 versions of these demos, drawn as full-screen pictures, took 520 to 1040 ms to show a first change on the same simulated link.

Thirty frames a second is not on offer on stock firmware: the quickest thing an app can send takes the link about 60 ms, whoever measures it. [How fast anything can move](docs/TRANSPORT.md#how-fast-anything-can-move) has the figures and where they come from. Past that is [the custom firmware](#glyph-on-custom-firmware).

## Quick start

No glasses needed.

```bash
npx degit gabrielevierti/glyph/examples/starter my-app
cd my-app && npm install && npm run dev
```

Or, in a Vite project of your own, `npm install gabrielevierti/glyph @evenrealities/even_hub_sdk` and:

```ts
import { TILE_NONE, launch, nativeBar, textSlot, type Screen } from "@gabrielevierti/glyph";
import native from "@gabrielevierti/glyph/fonts/g2-native.json?url";

let level = 3;

const home: Screen = {
  name: "Home",
  layout: TILE_NONE,                                  // no pictures: a page of text arrives in one call
  text: [textSlot("title", 24, 60, 528), textSlot("bar", 24, 110, 528), textSlot("foot", 24, 254, 528)],

  onInput(event) {
    if (event.type === "scroll-down") level = Math.min(8, level + 1);
    else if (event.type === "scroll-up") level = Math.max(0, level - 1);
    else return false;
    return true;
  },

  render({ say }) {
    say("title", "Volume");
    say("bar", `${nativeBar(level / 8, 16)}  ${level}`);     // a bar made of characters
    say("foot", "↓ More    ↑ Less", 1);
  }
};

launch({ title: "Volume", screens: [home], fonts: [native] });
```

`launch()` runs the app wherever the page is opened. In the Even app it goes to the glasses. In a browser it shows the app beside simulated glasses, wires the keyboard to the four gestures (Enter: tap, Backspace: double tap, arrows: scroll), and times every touch.

The **[getting started guide](docs/GETTING-STARTED.md)** goes from here to an app on the glasses in eleven short steps.

## Say it or draw it

A screen has two ways onto the display, and choosing between them is most of what designing for the G2 is.

```ts
import { Spring, Tween, ease, nativeBar, region, regions, springs, textSlot, type Screen } from "@gabrielevierti/glyph";

const DIAL = region(56, 78, 136, 84, { name: "dial" });
const needle = new Spring(0.35, springs.gentle);       // both head for a new value on a scroll
const figure = new Tween(35, 480, ease.outCubic);

const gauge: Screen = {
  name: "Gauge",
  layout: regions("gauge", [DIAL]),                    // drawn: one image container, round the dial only
  text: [textSlot("value", 216, 78, 320, 2)],          // said: a text container, two lines
  render({ g, now, say }) {
    g.arc(124, 150, 54, Math.PI, Math.PI * (1 + needle.valueAt(now)), { stroke: 15, width: 7 });
    say("value", `${Math.round(figure.valueAt(now))} %\n${nativeBar(figure.valueAt(now) / 100, 12)}`);
  }
};
```

| | Moved by the glasses (`list`, `scroll`) | Said (`say`) | Drawn (`g`) |
|---|---|---|---|
| What crosses | nothing | the words | the pixels, LZ4-compressed |
| One change | no time: the firmware does it | about 65 ms | 150 ms + bytes at 7 KB/s: 170 to 500 ms |
| Frames a second | the display's own | 15 | 2 to 5 |
| Look | the firmware's list; text with a scroll mark | the glasses' font, one size, five brightnesses | anything: 16 gray levels, any font, 136 components, 279 icons |
| A screen may have | one | 7 slots, several lines each | 4 containers, 288 × 144 at most |
| Good for | anything browsed or read: menus, long text | everything else that is read; bars, charts, big digits; **motion** | arrows, dials, icons, art — things with a shape |

The figure and its bar above run through every value on the way, a frame every 65 ms. The dial arrives once, drawn where its spring will be when the picture lands.

**[Text the glasses draw](docs/NATIVE-TEXT.md)** covers the first column: the font and what is in it, boxes, bars and charts, `nativeBig` digits that roll, and text that slides, types itself and counts. **[The link](docs/TRANSPORT.md)** covers what everything costs and how Glyph schedules it.

## Demo apps

Nine apps live in [`src/demos`](src/demos), each a single file. Every one is filmed twice at once: the browser preview above, the simulated glasses below, the link's traffic along the bottom.

<table>
  <tr>
    <td colspan="2" valign="top"><img src="img/compare/notes.gif" width="100%" alt="Notes demo: preview above, simulated glasses below"><br><b><a href="src/demos/notes.ts">Notes</a></b><br><sub>What the glasses move themselves. The list is the firmware's, and so is the scrolling of the note: every swipe is answered on the glasses with nothing sent, and the link stays idle. The app hears a tap — which row — and the swipe past the end of a note.</sub></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="img/compare/focus.gif" width="100%" alt="Focus demo: preview above, simulated glasses below"><br><b><a href="src/demos/focus.ts">Focus</a></b><br><sub>A timer with no pictures in it. The big digits are block characters: they roll when you choose a length, and each second is one text update that lands on the second.</sub></td>
    <td width="50%" valign="top"><img src="img/compare/weather.gif" width="100%" alt="Weather demo: preview above, simulated glasses below"><br><b><a href="src/demos/weather.ts">Weather</a></b><br><sub>One picture, sent once. The chart is a row of characters, so when the measurement changes the glasses see it bend from one shape to the other.</sub></td>
  </tr>
  <tr>
    <td valign="top"><img src="img/compare/music.gif" width="100%" alt="Music demo: preview above, simulated glasses below"><br><b><a href="src/demos/music.ts">Music</a></b><br><sub>The title glides in, the levels move ten times a second, the position ticks on the second — all text. The cover and the button are the pictures, and change once.</sub></td>
    <td valign="top"><img src="img/compare/route.gif" width="100%" alt="Route demo: preview above, simulated glasses below"><br><b><a href="src/demos/route.ts">Route</a></b><br><sub>The distance counts down in words. At a turn the street slides in and the arrow becomes the next one in a single update.</sub></td>
  </tr>
  <tr>
    <td valign="top"><img src="img/compare/activity.gif" width="100%" alt="Activity demo: preview above, simulated glasses below"><br><b><a href="src/demos/activity.ts">Activity</a></b><br><sub>Three bars and their figures are one text container, so another day moves all of them at once, six frames in a row. The ring is drawn, and arrives.</sub></td>
    <td valign="top"><img src="img/compare/messages.gif" width="100%" alt="Messages demo: preview above, simulated glasses below"><br><b><a href="src/demos/messages.ts">Messages</a></b><br><sub>Bubbles are text containers with borders: not a pixel drawn. A message types itself into its bubble; a new bubble is a new page, with its words already on it.</sub></td>
  </tr>
  <tr>
    <td valign="top"><img src="img/compare/capsule.gif" width="100%" alt="Capsule demo: preview above, simulated glasses below"><br><b><a href="src/demos/capsule.ts">Capsule</a></b><br><sub>The one that is about a picture: a pill that opens into a card. The preview shows the morph; the glasses get the card, once, with the words inside it said.</sub></td>
    <td valign="top"><b><a href="src/demos/launcher.ts">Home</a></b><br><sub>The film at the top of this page: a launcher made of six bordered text containers. Moving the focus is two text updates; opening an app is one new page, which arrives with its words on it.</sub></td>
  </tr>
</table>

Run them with `npm run dev` — choose one from the **App** menu, or open `http://localhost:5173/?demo=focus&autoplay` — and film them with `npm run compare`.

| Demo, on the measured link | Touch → glasses, mean | worst | Complete, worst | Pictures | Text updates |
|---|---:|---:|---:|---:|---:|
| Home | 121 ms | 196 ms | 738 ms | 4 | 44 |
| Weather | 91 ms | 92 ms | 653 ms | 1 | 44 |
| Focus | 114 ms | 118 ms | 537 ms | 0 | 123 |
| Music | 88 ms | 100 ms | 915 ms | 7 | 104 |
| Route | 135 ms | 235 ms | 1293 ms | 19 | 124 |
| Activity | 95 ms | 95 ms | 1071 ms | 5 | 44 |
| Messages | 133 ms | 213 ms | 213 ms | 0 | 19 |
| Capsule | 124 ms | 295 ms | 551 ms | 10 | 48 |

`npm run compare -- --numbers` prints that table; `npm run test:link` fails if a demo goes over its budget.

## Examples

Six small apps in [`examples/`](examples), each one file with nothing in it but the idea. Copy the one nearest to what you are making.

| | |
|---|---|
| **[Hello](examples/hello.ts)** | The smallest app: a page of words, and a tap. |
| **[Clock](examples/clock.ts)** | Big digits made of text, and changes that land on time (`requestFrameAt`). |
| **[Counter](examples/counter.ts)** | The four gestures, state, and a number that rolls. |
| **[Menu](examples/menu.ts)** | A list the glasses draw and move through themselves; what a row holds is shown beside it. |
| **[Reader](examples/reader.ts)** | Long text the glasses scroll themselves, a chapter at a time. |
| **[Gauge](examples/gauge.ts)** | One picture in a container of its own, and the words beside it. |
| **[Starter](examples/starter)** | A complete project to copy: `package.json`, `app.json`, one screen. |

`npm run examples` opens them, each beside simulated glasses.

## Glyph on custom firmware

> **Experimental.** For G2s running [g2flash](https://github.com/jimrandomh/g2flash), the community firmware behind [Faceclaw](https://github.com/jimrandomh/faceclaw). Installing it voids the warranty and can brick the glasses; an update from the Even app puts the stock firmware back. This edition has been tested against a stand-in for the firmware's receiver, not yet on real glasses.

g2flash lets the glasses keep **display lists**: drawing — rectangles, lines, images, copies of a region — whose coordinates are small programs of time. The glasses redraw a list themselves every 11 ms, once per scan of their 90 Hz panel, for as long as anything in it moves. So the design turns round: the phone draws the art once, with all of Glyph's fonts, icons and components, and sends it once. A touch sends one small list saying where everything goes and how; the glasses play it.

```ts
import { CfwSession, G2CfwLink, SessionList, tweenExpr, webBluetoothArms } from "@gabrielevierti/glyph/cfw";

const link = new G2CfwLink(await webBluetoothArms());   // left arm, then right; no Even app in between
await link.start();                                      // checks for g2flash, takes the display
const session = new CfwSession(link);

session.screen(backgroundLevels);                        // pixels under everything, sent once
const rows = session.image("rows", rowStripLevels, 300, 416);

link.onGesture((gesture) => {
  const now = performance.now();
  box.to(focus, now);                                    // Glyph's own Tween
  scroll.to(first * 52, now);
  session.present(new SessionList()
    .copy(rows, 0, tweenExpr(scroll, now), 300, 260, 48, 108)          // a list that scrolls
    .roundRect(42, tweenExpr(box, now), 312, 48, { border: 15, radius: 12 }));  // a focus that slides
});
```

A `Tween` on any of the firmware's curves becomes the same curve on the glasses, to the pixel; a `Spring`, an overshoot or any function of your own is sent as straight pieces within a third of a pixel. `session.frame()` shows exactly what the lens will — the drawing is the firmware's own, rebuilt in the browser — so you can design and film without glasses.

<table>
  <tr>
    <td valign="top"><img src="img/versus/navigate.gif" width="100%" alt="Navigation side by side: left, stock Glyph's route screen; right, the custom firmware's, with digit wheels rolling and a dot moving on a map"><br><b>Navigation.</b> <sub>Right: the distance rolls on digit wheels, and the bar and the dot on the map move for the whole approach from a single list. The phone sends about 250 bytes a second.</sub></td>
  </tr>
  <tr>
    <td valign="top"><img src="img/versus/music.gif" width="100%" alt="Music side by side: left, stock Glyph's player; right, the custom firmware's, with a sixteen-bar equaliser moving smoothly"><br><b>Music.</b> <sub>Right: the equaliser, the scrolling title and the time bar run on the glasses for a minute from one list; a tap to pause is 600 bytes.</sub></td>
  </tr>
</table>

**Try it.** `npm run dev` and open [`/examples/cfw/index.html`](examples/cfw/index.html): the scenes run in the browser as the lens would show them, and **Connect glasses** runs them on a pair with g2flash (Web Bluetooth: Chrome on Android or a computer, Bluefy on iPhone). The scenes are in [`examples/cfw`](examples/cfw) — a launcher, navigation, music, and the whole 640 × 480 panel — and **[Glyph on custom firmware](docs/CFW.md)** has the rest: what is in the module, what is not done, and the sources.

## What is in the box

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="img/readme/features-dark.svg">
  <img src="img/readme/features-light.svg" width="100%" alt="Features: framebuffer renderer; 136 components and 279 icons; built for see-through displays; focus-based input; text the glasses draw; glasses in the browser; motion paced for the link; demo apps, filmed.">
</picture>

**What the glasses move themselves**

- `list`: a list the firmware draws and moves through. A swipe moves the focus on the glasses with nothing sent; a tap arrives as `select` with the row.
- `textSlot(…, { scroll: true })`: long text the firmware scrolls, a line a swipe; the app hears only the swipe past either end.
- Both modelled from Even's simulator — where the rows are, how the list scrolls, where the scroll mark sits — so the preview, `rehearse()` and the simulated glasses behave as the firmware does.

**Text the glasses draw**

- Text slots with `say()`: up to seven a screen, sent with the page and updated in about 65 ms each.
- The firmware font, modelled: which of 4,200 characters it has, every width, the kerning and the wrapping rule, so text can be measured, fitted and linted before it is sent.
- Bars, sparklines, dots, columns and boxes made of characters; `nativeBig` for digits 135 px tall.
- Motion in text: slide, reveal, count, fade, spinner and a rolling counter.

**Drawing**

- A 576 × 288 raster in 16 gray levels: shapes, paths, Bézier curves, gradients, dithering, clipping, group opacity, images.
- 136 components — HUD and navigation instruments, overlays, reading views, inputs, charts — and 279 icons.
- An outline-first surface style made for see-through lenses; ink reports and a contrast lint.
- Text in any font, from the browser or from a bitmap atlas that renders the same on every machine.

**Motion**

- Tweens, closed-form springs, 22 easings; `morph`, `swap`, `appear`, icons that bend into other icons.
- Ten screen transitions; `push` and `pop` navigation.
- A paint loop that runs only while something is moving, and `requestFrameAt` for things that tick.

**The link**

- Image containers only where a screen draws (`regions`, `"auto"`), never more than the glasses allow.
- LZ4 sizes predicted on the phone, and hints that make flat art cross 3 to 20 times smaller.
- A scheduler that paints each update for the moment it lands, sends words first, keeps moving text flowing, rations ambient motion and lands announced changes on time.
- A link model fitted to published measurements on real glasses, and an estimator that learns the link it is actually on: nothing is capped, so a quicker link is used in full.

**Tools**

- `launch()`: one call that runs on the glasses or, in a browser, beside simulated ones.
- `rehearse()`: a script of touches against simulated glasses on a stepped clock — what every touch cost, as a test can assert it.
- `npm run compare`: films of both, and the numbers.
- `npm run test:sim`: the demos in Even's own simulator, checked against what Glyph sent.

![The reference screens: applications, primitives, charts, the component library and motion](img/splash.png)

Every component and its parameters is in the **[component catalog](docs/COMPONENTS.md)**, generated from the source, and each appears on a reference screen in the preview.

## Run on G2

```bash
npm run dev                       # the preview, with simulated glasses
npm run sim                       # Even's simulator, pointed at it (no link delay; the real font)
npm run host                      # serve on your network…
npx evenhub qr --url http://YOUR_LAN_IP:5173      # …and scan this in the Even app
npm run pack                      # build an .ehpk to install or submit
```

Adding `?demo=home` to the address runs a demo instead of the reference screens. `npm run bench` puts a benchmark on the glasses and reports the link's real numbers — if you have glasses, [that is the most useful thing you can send back](docs/TRANSPORT.md#what-is-not-known).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` · `npm run examples` | The preview; the examples |
| `npm run check` | Everything, in order: typecheck, the test layers below, the catalog, the library build |
| `npm test` | The browser suite: rendering, packing, layout, components, motion, the runtime against a stand-in bridge |
| `npm run test:link` | The link: compression, costs, platform rules, native text, scheduling, and every demo and example held to a budget |
| `npm run test:sim` | Demos and examples in the official Even Hub simulator, against what Glyph sent |
| `npm run test:cfw` | The custom-firmware edition: wire format, expressions, motion, drawing, and the Bluetooth link against a stand-in firmware |
| `npm run compare` | Films each demo, preview above and simulated glasses below; `-- --numbers` for the table |
| `node tools/versus.mjs <launcher\|navigate\|music>` | Films stock and custom-firmware Glyph side by side, at the glasses' true resolution |
| `node tools/cfw-film.mjs <scene>` | Films a custom-firmware scene at 90 frames a second |
| `npm run record` | Films the preview alone, and the reference screens |
| `npm run bench` | Measures the real link, with glasses paired |
| `npm run tiles` · `npm run ink` | What each layout costs each screen; how much each screen lights |
| `npm run font` · `npm run font:native` | Rebuild the bitmap atlases: Inter, and the stand-in for the glasses' font |
| `npm run catalog` · `npm run snapshot` | Regenerate the component catalog; the reference screenshots |
| `npm run build:lib` | Build `lib/`, which is committed so the package installs from GitHub |

Tests and films render in a real browser: `npx playwright install chromium` downloads one, or point at one you have with `GLYPH_BROWSER_PATH=/path/to/chrome`. `test:sim` needs Even's simulator, which `npm install` brings (on Linux it runs under `xvfb-run`), and skips itself where it cannot run.

## Documentation

| | |
|---|---|
| **[Getting started](docs/GETTING-STARTED.md)** | From nothing to an app on the glasses |
| **[Text the glasses draw](docs/NATIVE-TEXT.md)** | Slots, the font, boxes, bars and charts, big digits, motion in text |
| **[The link](docs/TRANSPORT.md)** | What everything costs, where the numbers come from, how Glyph schedules it |
| **[Motion](docs/MOTION.md)** | Tweens, springs, morphs, transitions — and what the glasses make of them |
| **[Components](docs/COMPONENTS.md)** | All 136, with their parameters |
| **[Glyph on custom firmware](docs/CFW.md)** | Display lists, motion played by the glasses, the Bluetooth link, the scenes |
| **[Changelog](CHANGELOG.md)** | What changed in 0.7, and what to change in your code |

## What is known and what is not

- **The timing is simulated.** The link model is fitted to published measurements on real glasses — one probe for pictures, four projects' figures for text — and agrees with Even's documentation; nothing here has been timed on glasses by this project. [The link](docs/TRANSPORT.md#where-the-numbers-come-from) has the table, the sources and the list of assumptions.
- **The platform rules and the font were checked in Even's simulator** (0.9.5), through the real SDK: container limits, text metrics, borders, the block characters, and how a list and a scrolling text move. That the firmware matches its simulator is Even's claim — and whether the firmware slides a line or steps it, the simulator does not show.
- **The preview's text is a stand-in.** Positions and line breaks are the firmware's; the letterforms are not.
- **Gray levels.** The simulator shows the top seven of the sixteen alike. Nothing in Glyph relies on telling them apart.
- **Rendering needs a browser canvas.** There is no Node.js backend, so tests run in a browser.
- **A change of containers is a new page**, about 150 ms. Layouts are per screen, not per frame.
- **The custom-firmware edition has not run on glasses.** Its drawing follows the firmware's source and its Bluetooth side follows Faceclaw's session code; both are tested against stand-ins, not hardware. It sends messages uncompressed and one at a time, which works but is slower to upload than it could be. The 90 ms from a touch to motion in its films is an estimate.

## Made with Glyph

<table>
  <tr>
    <td width="30%"><b><a href="https://ocuclaw.com">OcuClaw</a></b></td>
    <td><img width="100%" alt="OcuClaw interface built with Glyph" src="https://github.com/user-attachments/assets/188608cb-be0c-4988-8f04-92e1c6b35580" /></td>
  </tr>
  <tr>
    <td><b><a href="https://github.com/gabrielevierti/tideview">TideView</a></b><br><sub>Marine conditions HUD</sub></td>
    <td><img width="100%" alt="TideView marine interface built with Glyph" src="https://github.com/user-attachments/assets/3cd82384-441e-49f5-b28f-308f4219c459" /></td>
  </tr>
  <tr>
    <td><b><a href="https://github.com/gabrielevierti/g2modelviewer">G2ModelViewer</a></b></td>
    <td>A software 3D renderer that uses Glyph to show OBJ and GLB models on the G2.</td>
  </tr>
</table>

## Contributing

Bug reports, example apps, rendering fixes and — above all — measurements from real glasses are welcome.

- **Device measurements:** run `npm run bench` and include what it prints, with your phone, SDK and firmware versions.
- **Device issues:** say what you expected and what happened, with the screen's layout; a photograph through the lens helps.
- **Rendering issues:** a minimal example and a screenshot.
- **Performance:** say what you measured — `npm run compare -- --numbers` before and after is the common currency.

## License

Glyph is MIT: see [LICENSE](LICENSE). The custom-firmware edition — [`src/cfw`](src/cfw) and [`examples/cfw`](examples/cfw) — is GPL-3.0-or-later, like the firmware it is written against; it is a separate entry point (`@gabrielevierti/glyph/cfw`), so an app that does not import it is MIT throughout.

---

<sub>Made by <a href="https://github.com/gabrielevierti">Gabriele Vierti</a> in Milan.</sub>
