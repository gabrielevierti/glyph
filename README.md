<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="img/readme/banner-dark.svg">
  <img src="img/readme/banner-light.svg" width="100%" alt="Glyph: the UI framework for Even Realities G2">
</picture>

<b><a href="#two-editions">Two editions</a></b> ·
<b><a href="#how-glyph-works">How it works</a></b> ·
<b><a href="#quick-start">Quick start</a></b> ·
<b><a href="#example-apps">Example apps</a></b> ·
<b><a href="#documentation">Docs</a></b>

</div>

Glyph is a UI framework for **Even Realities G2** smart glasses. You write screens in TypeScript; Glyph decides what reaches the glasses, how, and when, so the interface stays fast on a display fed over Bluetooth.

## Two editions

The same framework, for two kinds of glasses:

| | **Glyph** | **Glyph CFW** |
|---|---|---|
| Glasses | every G2, stock firmware | G2s flashed with the community firmware [g2flash](https://github.com/jimrandomh/g2flash) |
| Ships through | Even Hub | your own page or app (Web Bluetooth) |
| Display | 576 × 288 | 640 × 480, the whole panel |
| Who animates | the phone sends each frame | the glasses, from one description |
| Smoothest motion | ~15 fps (text), 2–5 fps (pictures) | 90 fps |
| Status | complete, tested in Even's simulator | complete, **not yet tested on real glasses** |
| Licence | MIT | GPL-3.0 (`src/cfw`, `examples/cfw`) |

Use **Glyph** for anything you want everyone to install. Use **Glyph CFW** when motion is the point and your users will flash their glasses — g2flash voids the warranty, and an update from the Even app removes it.

<p align="center">
  <img src="img/versus/launcher.gif" width="100%" alt="The same swipes on both editions. Left: Glyph on stock firmware, in the 576 by 288 area. Right: Glyph CFW on the whole 640 by 480 panel.">
  <br>
  <sub>The same swipes at the same moments, at the glasses' true resolution. Left: Glyph (the inner frame is the 576 × 288 apps get). Right: Glyph CFW. Both simulated.</sub>
</p>

### What the limits look like

On stock firmware every change crosses Bluetooth, one at a time: about **60 ms for new words**, **150 ms + 7 KB/s for a picture**. On g2flash the glasses redraw a list of drawing calls by themselves every 11 ms, so a touch sends one description and the motion plays locally.

| Example | Glyph (stock) | Glyph CFW |
|---|---|---|
| Moving the focus in a menu | instant with the firmware's own list (no styling); ~95 ms a step if Glyph draws it | a styled box that slides, 90 fps, ~1.5 KB a touch |
| A number rolling to a new value | 6 text frames over ~0.4 s | every frame, 90 fps |
| A 16-bar equaliser | ~10 text updates a second, for as long as it plays | 90 fps for a minute from one 20 KB message |
| A needle on a spring | a picture per frame: 3–4 fps at best | the whole bounce, 90 fps |
| Changing a 144 × 144 picture | 160–450 ms, and the link is busy meanwhile | sent once; showing it again costs a few bytes |
| Swiping fast, four times | each step waits for the last | each swipe retargets the motion mid-flight |
| Touch → first change | 95–130 ms on average | ~90 ms (estimate) |

Stock numbers come from published measurements of real G2s ([sources](docs/TRANSPORT.md#where-the-numbers-come-from)); CFW numbers from the firmware's own code. 30 fps through the stock SDK is not possible, for any framework: [why](docs/TRANSPORT.md#how-fast-anything-can-move).

## How Glyph works

A screen is a layout plus a `render()` that runs every frame. What you put in it decides what crosses the link:

- **`say()` — words.** Text slots are drawn by the glasses in their own font: the cheapest update there is. Bars, charts and big digits are made of characters, so they move at text speed.
- **`g` — pictures.** Anything drawn on the raster goes in small image containers, placed only where pictures are, compressed, sent once.
- **`list` and `scroll` — moved by the glasses.** A firmware list or a long scrolling text answers a swipe instantly, with nothing sent.
- **The scheduler.** Words before pictures, the answer to a touch before anything else, endless motion rationed, a ticking clock sent early so it lands on the second.

The preview runs your app beside **simulated glasses** that take as long as the real link, and reports what every touch cost — so you see the result before you own glasses.

Glyph CFW keeps the drawing (fonts, icons, the 136 components) and changes the delivery: art goes once as images, and each touch becomes a **display list** whose coordinates are your `Tween`s and `Spring`s compiled to small programs the glasses evaluate every frame.

## Quick start

```bash
npx degit gabrielevierti/glyph/examples/starter my-app
cd my-app && npm install && npm run dev
```

**Glyph** — a screen with a bar that moves:

```ts
import { TILE_NONE, launch, nativeBar, textSlot, type Screen } from "@gabrielevierti/glyph";
import native from "@gabrielevierti/glyph/fonts/g2-native.json?url";

let level = 3;

const home: Screen = {
  name: "Home",
  layout: TILE_NONE,
  text: [textSlot("title", 24, 60, 528), textSlot("bar", 24, 110, 528)],
  onInput(event) {
    if (event.type === "scroll-down") level = Math.min(8, level + 1);
    else if (event.type === "scroll-up") level = Math.max(0, level - 1);
    else return false;
    return true;
  },
  render({ say }) {
    say("title", "Volume");
    say("bar", `${nativeBar(level / 8, 16)}  ${level}`);
  }
};

launch({ title: "Volume", screens: [home], fonts: [native] });
```

`launch()` sends it to the glasses inside the Even app, or shows it beside simulated glasses in a browser (arrows scroll, Enter taps).

**Glyph CFW** — art sent once, motion played by the glasses:

```ts
import { CfwSession, G2CfwLink, SessionList, tweenExpr, webBluetoothArms } from "@gabrielevierti/glyph/cfw";

const link = new G2CfwLink(await webBluetoothArms());   // pick the left arm, then the right
await link.start();                                      // checks for g2flash, takes the display
const session = new CfwSession(link);
const rows = session.image("rows", rowLevels, 300, 416); // drawn with Glyph, uploaded once

link.onGesture(() => {
  const now = performance.now();
  scroll.to(first * 52, now);                            // Glyph's own Tween
  session.present(new SessionList().copy(rows, 0, tweenExpr(scroll, now), 300, 260, 48, 108));
});
```

Without glasses, `session.frame()` shows exactly what the lens will. Full guides: **[Getting started](docs/GETTING-STARTED.md)** and **[Glyph CFW](docs/CFW.md)**.

## Example apps

**Small examples** ([`examples/`](examples), Glyph) — one idea each, to copy:

| | |
|---|---|
| [Hello](examples/hello.ts) | The smallest app: words and a tap |
| [Clock](examples/clock.ts) | Big digits made of text, ticking on the second |
| [Counter](examples/counter.ts) | Gestures, state, a number that rolls |
| [Menu](examples/menu.ts) | A firmware list: instant focus, details beside it |
| [Reader](examples/reader.ts) | Long text the glasses scroll themselves |
| [Gauge](examples/gauge.ts) | One picture in its own container, words beside it |
| [Starter](examples/starter) | A complete project: `package.json`, `app.json`, one screen |

**Demo apps** ([`src/demos/`](src/demos), Glyph) — Home, Weather, Focus, Music, Route, Activity, Messages, Notes, Capsule. Each is one file and runs with `npm run dev` then `?demo=<name>`.

**CFW scenes** ([`examples/cfw/`](examples/cfw), Glyph CFW) — Launcher, Navigate, Music and Panel. Open `/examples/cfw/index.html` under `npm run dev`; **Connect glasses** runs them on a pair with g2flash.

## Commands

| | |
|---|---|
| `npm run dev` · `npm run examples` | Preview with simulated glasses; the examples |
| `npm run check` | Typecheck, every test, the catalog, the library build |
| `npm run test:sim` | Demos and examples in Even's official simulator |
| `npm run compare` | Films each demo: preview above, simulated glasses below |
| `node tools/versus.mjs <launcher\|navigate\|music>` | Films Glyph and Glyph CFW side by side |
| `npm run host` · `npm run pack` | Serve to the Even app on your network; build an `.ehpk` |
| `npm run bench` | Measures the real link, with glasses paired |

## Documentation

[Getting started](docs/GETTING-STARTED.md) · [Text the glasses draw](docs/NATIVE-TEXT.md) · [The link](docs/TRANSPORT.md) · [Motion](docs/MOTION.md) · [Components](docs/COMPONENTS.md) · [Glyph CFW](docs/CFW.md) · [Changelog](CHANGELOG.md)

## What is known and what is not

- **No timing here was measured on glasses by this project.** The link model is fitted to published measurements and Even's documentation. `npm run bench` on real glasses is the most useful contribution you can make.
- **Platform rules, the font and native lists/scrolling** were checked in Even's simulator (0.9.5).
- **Glyph CFW has never run on glasses.** Its drawing follows g2flash's source and its Bluetooth side follows Faceclaw's; both are tested against stand-ins, not hardware.

## Made with Glyph

[OcuClaw](https://ocuclaw.com) · [TideView](https://github.com/gabrielevierti/tideview) · [G2ModelViewer](https://github.com/gabrielevierti/g2modelviewer)

## License

Glyph is MIT ([LICENSE](LICENSE)). Glyph CFW — `src/cfw` and `examples/cfw` — is GPL-3.0-or-later, like the firmware it targets. It is a separate entry point (`@gabrielevierti/glyph/cfw`), so an app that does not import it stays MIT.

<sub>Made by <a href="https://github.com/gabrielevierti">Gabriele Vierti</a> in Milan.</sub>
