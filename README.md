<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="img/readme/banner-dark.svg">
  <img src="img/readme/banner-light.svg" width="100%" alt="Glyph: graphics and UI framework for Even Realities G2. Draw, lay out and ship interfaces to a 576 × 288 grayscale display.">
</picture>

<p>
  <a href="#quick-start"><b>Quick start</b></a> ·
  <a href="#features"><b>Features</b></a> ·
  <a href="#demo-apps"><b>Demo apps</b></a> ·
  <a href="#motion"><b>Motion</b></a> ·
  <a href="#how-it-works"><b>How it works</b></a> ·
  <a href="#run-on-g2"><b>Run on G2</b></a> ·
  <a href="docs/COMPONENTS.md"><b>Component catalog</b></a>
</p>

</div>

Glyph is a graphics and UI framework for **Even Realities G2** smart glasses. You describe an interface with paths, text, charts, layouts and ready-made components; Glyph renders it into a **576 × 288 framebuffer with 16 gray levels**, splits the frame into image tiles and sends only the tiles that changed.

Interfaces can move as well: values on tweens and springs, screens that open out of the thing you tapped, one component morphing into another. Motion is built around the same constraint as everything else here, which is that every frame is paid for over Bluetooth. The app paints while something is moving and stops the moment everything has come to rest.

<p align="center">
  <img src="img/demos/capsule.gif" width="576" alt="A pill at the top of the display morphs into a message card, a timer, a music player and a turn card, one after another">
  <br>
  <sub><b>Capsule</b>, one of the <a href="#demo-apps">demo apps</a>: nine shapes and a single <code>morph</code> call.</sub>
</p>

The rendering core does not depend on the Even SDK, so you can design and test an entire app in a browser without glasses. When you are ready, the optional runtime connects the same app to the G2.

## Features

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="img/readme/features-dark.svg">
  <img src="img/readme/features-light.svg" width="100%" alt="Features: framebuffer renderer; 134 components and 279 icons; built for see-through displays; focus-based input; tile-aware updates; browser-first workflow; motion that settles; demo apps, filmed.">
</picture>

**Rendering**

- A 576 × 288 framebuffer in 16 gray levels, drawn supersampled and resolved to packed Gray4.
- Shapes, paths, Bézier curves, arrows, gradients, dithering, transforms, clipping and group opacity.
- Images reduced to 16 levels with ordered or error-diffusion dithering.
- Text measuring, wrapping, truncation and fitting, from browser fonts or from a bitmap atlas that renders the same on every machine.

**Components**

- 134 components, each a plain function: HUD and navigation instruments, overlays, reading views, content, inputs and charts.
- 279 stroked icons on a 24 px grid, plus your own.
- An outline-first surface style made for see-through lenses, with a filled one to switch to.
- A focus state on every input, because the glasses have four gestures and no pointer.

**Motion**

- Tweens, closed-form springs, 22 easing curves, CSS-style cubic Béziers and stepped easing.
- `morph`: any component into any other, both still live while they change.
- Entrances and exits in nine effects, staggered lists, content that swaps in place.
- Icons that bend into other icons, lines that draw themselves, text that re-letters, numbers on odometer wheels.
- Ten screen transitions, set per app, per screen or per call, and `push` / `pop` navigation that plays them backwards.
- A paint loop that runs only while something is moving, and one switch that turns all motion off.

**Apps and transport**

- `GlyphApp`: screens, navigation, input routing for the glasses' gestures, selection and scrolling.
- Tile diffing: a frame is split into at most four image tiles and only the ones that changed are sent.
- Five tile layouts, a validator, and a recorder that suggests a layout from how your screens actually change.
- Backpressure: at most one pending frame, so a slow link drops frames instead of queueing stale ones.
- An optional runtime that is the only module to import the Even SDK.

**Tooling**

- A browser preview with the reference screens, eight demo apps and controls for surface style, tiles, brightness and contrast.
- Ink reports, a contrast lint, tile-cost reports and a device benchmark.
- A browser test suite of 278 checks, including the transport against a stand-in for the Even bridge.
- A frame-by-frame recorder that films an app from a storyboard, the same on every run.
- A component catalog generated from the source.

## Demo apps

Eight small apps live in [`src/demos`](src/demos). Each is a single file of under 250 lines, built from what the package exports, and each is there to show a kind of motion doing a job. What you see below is the framebuffer itself, recorded frame by frame.

<table>
  <tr>
    <td width="50%" valign="top"><img src="img/demos/capsule.gif" width="100%" alt="Capsule demo"><br><b><a href="src/demos/capsule.ts">Capsule</a></b><br><sub>One small shape at the top of the view that becomes whatever is happening: the weather, a message, a timer, a track, the next turn. Nine components, one <code>morph</code> call.</sub></td>
    <td width="50%" valign="top"><img src="img/demos/home.gif" width="100%" alt="Home demo"><br><b><a href="src/demos/launcher.ts">Home</a></b><br><sub>Tiles arrive one after another, the focus ring rides two springs, and each app opens out of its own tile and folds back into it.</sub></td>
  </tr>
  <tr>
    <td valign="top"><img src="img/demos/weather.gif" width="100%" alt="Weather demo"><br><b><a href="src/demos/weather.ts">Weather</a></b><br><sub>One chart bends between three measurements and two time spans. The figure counts on wheels and the icon draws itself.</sub></td>
    <td valign="top"><img src="img/demos/focus.gif" width="100%" alt="Focus demo"><br><b><a href="src/demos/focus.ts">Focus</a></b><br><sub>A picker wheel that becomes a ring that becomes a tick. Seconds roll, and play bends into pause.</sub></td>
  </tr>
  <tr>
    <td valign="top"><img src="img/demos/music.gif" width="100%" alt="Music demo"><br><b><a href="src/demos/music.ts">Music</a></b><br><sub>The next cover pushes the old one out, titles re-letter themselves, and the levels sink when the music pauses instead of stopping dead.</sub></td>
    <td valign="top"><img src="img/demos/route.gif" width="100%" alt="Route demo"><br><b><a href="src/demos/route.ts">Route</a></b><br><sub>An arrow that bends from one turn into the next, a marker that rides the path, and a map that opens out of its corner.</sub></td>
  </tr>
  <tr>
    <td valign="top"><img src="img/demos/activity.gif" width="100%" alt="Activity demo"><br><b><a href="src/demos/activity.ts">Activity</a></b><br><sub>Rings on springs, counts on wheels, and bars that grow in one after another.</sub></td>
    <td valign="top"><img src="img/demos/messages.gif" width="100%" alt="Messages demo"><br><b><a href="src/demos/messages.ts">Messages</a></b><br><sub>A typing pill that becomes the message it was typing, and a quick reply that travels up to become a bubble.</sub></td>
  </tr>
</table>

Run them with `npm run dev`: choose one from the **App** menu and drive it with the mouse or the keyboard. A click or Enter is a tap, a right-click or Backspace a double tap, the wheel or the arrow keys a scroll. Tick **Autoplay** to watch a demo follow its storyboard, or open `http://localhost:5173/?demo=home&autoplay`.

`npm run record` films them. It plays each storyboard on a clock it steps by hand, so the same frames come out on every run whatever the speed of the machine, and writes `media/<name>.mp4` with captions and gesture markers. Add `--gif` for the bare framebuffer as a GIF. It needs `ffmpeg`; without it the frames are left as PNGs.

> [!NOTE]
> These are recordings of the browser preview. On the glasses every changed tile is an image update over Bluetooth, so how smooth a move looks there depends on the link. See [Motion and the transport](#motion-and-the-transport).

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

## Quick start

Clone the repository and open the browser preview. No glasses needed.

```bash
git clone https://github.com/gabrielevierti/glyph.git
cd glyph
npm install
npm run dev
```

Open the URL Vite prints. The preview shows navigation instruments, charts and the UI kit, with controls to switch between outline and filled surfaces, show tile boundaries, change brightness and check text contrast. The **App** menu swaps the reference screens for one of the [demo apps](#demo-apps).

**Requirements.** A recent Node.js 22 release that works with the project's Vite version (the extra Gray4 conversion test needs Node.js 22+). Tests and reports render in a real browser: `npx playwright install chromium` downloads one, or point Glyph at a browser you already have with `GLYPH_BROWSER_CHANNEL=chrome` or `GLYPH_BROWSER_PATH=/path/to/chrome`.

**Use it in your app.** The built `lib/` folder is committed, so the package installs straight from GitHub:

```bash
npm install gabrielevierti/glyph
```

### Draw your first frame

```ts
import { GlyphFrame } from "@gabrielevierti/glyph";

const frame = new GlyphFrame({ supersample: 2 });

frame.draw((g) => {
  g.roundRect({ x: 16, y: 16, width: 240, height: 80 }, 14, { fill: 2, stroke: 8 });
  g.text("13.2", 32, 44, { size: 40, weight: 800 }, 15);
  g.gradient({ x: 16, y: 110, width: 240, height: 40 }, 0, 15);
});

const output = frame.toFrame();
```

Gray levels are integers from `0` to `15`; the theme also names levels such as `surface`, `border`, `secondary`, `strong` and `max`.

This produces frame data. To show it on glasses you need an initialized `GlyphRuntime` (see [How it works](#how-it-works)); locally, the browser preview is the way to inspect it.

> [!NOTE]
> `toLevels()` and `toFrame()` write into buffers the frame owns and reuses. A returned frame's pixels, and its tiles' pixels, stay valid until the next call: copy them with `Uint8Array.from(...)` if you need to keep them.

## What you can build

Glyph ships the drawing tools and the building blocks for compact grayscale interfaces: **134 components, 279 icons** and the primitives underneath them.

![The reference screens: applications, primitives, charts, the component library and motion](img/splash.png)

| Area | What's included |
|---|---|
| **Drawing** | Shapes, paths, Bézier curves, arrows, gradients, dithering, transforms, clipping, group opacity |
| **Images** | Photos and artwork reduced to 16 levels with ordered or error-diffusion dithering |
| **Text** | Measuring, wrapping, truncation, automatic fitting, bitmap fonts |
| **Layout** | Rows, columns, grids, intrinsic and flexible sizing, alignment |
| **HUD instruments** | Heading tape, value tapes, pitch ladder, reticles, target boxes, radar scope, clock face, level meters, linear and bar gauges |
| **Navigation instruments** | Compass rose, attitude indicator, wind indicator, speed limit, maneuver arrow, deviation bar, stop line |
| **Overlays** | Dialogs, bottom sheets, menus, callouts, banners, notifications, gesture hints |
| **Reading** | Live captions, teleprompter, chat bubbles, marquee, typewriter |
| **Content** | Cards, tables, timelines, calendars, avatars, ratings, breadcrumbs, pagination, media transport, waveforms |
| **Inputs** | Segmented control, picker wheel, dial, number stepper, text field, keypad, sliders, switch and slider rows, radio and check groups |
| **Charts** | Line, bar, scatter, sparkline, ring, gauge, heat strip, bullet, donut, stacked bar, radar, polar, histogram, candlestick, range, dot matrix |
| **Icons** | 279 stroked icons on a 24 px grid, plus your own |
| **Motion** | Tweens, springs, easing, component morphing, entrances and exits, icon and path morphing, draw-on, rolling text and numbers |
| **App structure** | Screens, ten transitions, push and pop navigation, input routing, selection, scrolling |
| **Diagnostics** | Ink reports, contrast checks, tile-layout analysis, device benchmarks |

Every component and its parameters is listed in the **[component catalog](docs/COMPONENTS.md)**, generated from the source. Each one also appears on a reference screen in the preview.

## How it works

| Layer | Job |
|---|---|
| **Screens and components** | Describe the interface |
| **`GlyphRaster`** | Draws primitives, text and images |
| **`GlyphFrame`** | Resolves gray levels, splits tiles, packs Gray4, computes hashes |
| **`GlyphRuntime`** | Compares frames and sends changed tiles through the Even SDK |

The runtime has its own entry point, and it is the only module that imports `@evenrealities/even_hub_sdk` (an optional peer dependency). Browser rendering and the core tests never need the Even environment.

```ts
import { GlyphRuntime } from "@gabrielevierti/glyph/runtime";
```

A complete app is a set of [screens](#screens-and-input), an app shell and a runtime:

```ts
import { GlyphApp } from "@gabrielevierti/glyph";
import { GlyphRuntime } from "@gabrielevierti/glyph/runtime";

const app = new GlyphApp({ screens: [depthScreen] });
app.start();                                  // paints, with or without glasses

const runtime = new GlyphRuntime();
await runtime.start();                        // waits for the Even Hub bridge
app.attachRuntime(runtime);
runtime.onInput((event) => app.handleInput(event));
```

If your app already holds a bridge from `waitForEvenAppBridge()`, pass it in with `new GlyphRuntime({ bridge })` instead of waiting for a second one.

The renderer uses browser canvas APIs; standalone Node.js rendering is not provided.

## Designed for see-through displays

On a small grayscale display, restraint is what keeps things readable: light fills, clear type, careful brightness.

Glyph defaults to an **outline** surface style. Panels use borders, selection uses edge markers, and large chart areas use patterns instead of solid fills. A filled style is available too, and the choice belongs to each raster, so both can render side by side:

```ts
const frame = new GlyphFrame({ surface: "outline" });
const filledFrame = new GlyphFrame({ surface: "filled" });
```

**Ink.** The ink report measures average framebuffer intensity and the share of lit pixels, so you can see how much a screen adds to the view. On the project's six reference screens:

| Metric | Filled | Outline |
|---|---:|---:|
| Mean intensity, relative to full brightness | 11.6% | 5.4% |
| Lit pixels | ~65% | ~12% |

Run `npm run ink` to measure your current screens. These are framebuffer figures: they do not measure optical occlusion, perceived readability or power draw.

**Contrast.** The contrast lint flags text whose gray level is too close to the background it is drawn on:

```ts
const warnings = frame.raster.enableContrastLint(4);
// Render your content, then inspect warnings.
```

It samples the rendered interface, not the real scene behind the lens, so readability still needs a check on the glasses.

## Components

A component is a plain function that takes the raster and a place to draw:

```ts
import { banner, dialog, headingTape, menu } from "@gabrielevierti/glyph";

headingTape(g, { x: 148, y: 10, width: 280, height: 46 }, heading, { bug: waypointBearing });
banner(g, { x: 20, y: 60, width: 260, height: 26 }, "Shoal ahead", { kind: "warning", detail: "0.3 NM" });
```

Components hold no state and build no tree. Call them from a screen's `render`, and what they draw is what appears on the glasses.

**Without colour.** A phone UI says "selected", "warning" or "offline" with colour and filled shapes; neither is available here. Glyph uses what is: stroke weight, gray level, dashed against solid, hollow against filled. A rising candle is hollow and a falling one solid; the travelled part of a route is solid and the rest dashed; presence is a solid dot, a barred dot, a ring or a dim ring. Charts separate categories with four gray levels and then a hatch. Beyond that, the chart should be a different chart.

**Overlays clear their own area.** On a see-through display, "off" is the only opaque colour. `dialog`, `bottomSheet`, `callout` and `notificationCard` clear the pixels underneath before drawing, so they stay readable over a busy screen without dimming everything else.

**Focus instead of a pointer.** The glasses report four gestures and nothing is clickable: one control has focus and the gestures act on it. Every input takes a `focused` flag and draws it the same way; moving focus is the screen's job.

```ts
import { Cursor, menu, type MenuItem, type Screen } from "@gabrielevierti/glyph";

const items: MenuItem[] = [{ label: "Units", value: "Nautical", chevron: true }, { label: "Night mode", value: "Auto" }];
const box = { x: 20, y: 40, width: 240, height: 208 };
const cursor = new Cursor(items.length, 8);      // 8 rows of 26px fit in the box

export const settings: Screen = {
  name: "Settings",
  render({ g }) { menu(g, box, items, { cursor }); },
  onInput(event) {
    if (event.type === "scroll-down") cursor.move(1);
    else if (event.type === "scroll-up") cursor.move(-1);
    else return false;                            // taps fall through to the app
    return true;
  }
};
```

`pickerWheel`, `dial` and `numberStepper` are built around the scroll gesture: reach for them first.

**Images.** `g.image(source, rect, options)` draws any `CanvasImageSource` (an `<img>`, a canvas, an `ImageBitmap`) reduced to 16 levels:

```ts
g.image(albumArt, { x: 20, y: 20, width: 96, height: 96 }, { dither: "ordered", radius: 8, maxLevel: 12 });
```

`ordered` dithering is the default and stays stable from frame to frame; `diffusion` is smoother on photos but shimmers when the image moves. `maxLevel` stops a bright photo from flooding the view. Images from another origin must be served with CORS headers, or the browser won't let Glyph read their pixels.

**Components that never rest.** `marquee`, `loadingState`, `indeterminateBar` and `listeningIndicator` take the app clock (`now` from the render context) and run for as long as they are drawn, so they need a screen marked `animated`. Keep the cost in mind: every changed tile is an image update over Bluetooth. Motion that comes to an end is a different matter and needs no flag: see [Motion](#motion).

## Motion

Glyph animates by being asked. A motion value is something you read while painting, as in `spring.valueAt(now)`, and reading one that has not settled is what asks the app for another frame. When a paint reads nothing that is still moving, the loop goes idle and the link goes quiet. There is no `animated: true` to remember and nothing to stop.

```ts
import { Spring, appear, listRow, springs, stagger, type Screen } from "@gabrielevierti/glyph";

const labels = ["Wind", "Tide", "Swell", "Pressure"];
const rows = labels.map((_, i) => ({ x: 24, y: 48 + i * 44, width: 300, height: 40 }));
const marker = new Spring(rows[0].y, springs.snappy);
let index = 0;

export const conditions: Screen = {
  name: "Conditions",

  onInput(event, app) {
    const step = event.type === "scroll-down" ? 1 : event.type === "scroll-up" ? -1 : 0;
    if (step === 0) return false;
    index = Math.max(0, Math.min(rows.length - 1, index + step));
    marker.to(rows[index].y, app.now);                 // keeps the speed it already has
    return true;
  },

  render({ g, now, age }) {
    // The rows arrive one after another, from nothing but the screen's age.
    rows.forEach((row, i) => {
      appear(g, row, stagger(i, age), (g) => listRow(g, row, { title: labels[i] }));
    });
    // Three quick scrolls move the marker in one sweep, not three hops.
    g.roundRect({ ...rows[0], y: marker.valueAt(now) }, 8, { stroke: 15, width: 1.5 });
  }
};
```

| Value | What it is |
|---|---|
| `Tween` | A number heading for a target over a duration, with an easing and an optional delay |
| `Spring` | The same on a damped spring. It carries its speed into a new target, and it is solved exactly instead of being stepped, so it does not depend on the frame rate |
| `StateTransition` | Which of several states something is in, which one it is leaving and how far along it is. It drives `morph`, `swap` and `iconMorph` |
| `Visibility` | Shown or hidden, with time to arrive and time to leave, so a thing can animate its own exit |
| `stagger`, `interval`, `keyframes` | Choreography as pure functions: items one after another, phases of one clock, a value through several stops |
| `ease`, `cubicBezier`, `steps` | 22 named curves, any CSS timing curve, and motion made in a fixed number of jumps |

The preview has three reference screens for all of this: **Motion · Easing**, **Motion · Shapes** and **Motion · Transitions**.

### One component into another

`morph` takes two things, each given as a rectangle and a function that draws inside it, and a position between them:

```ts
import { StateTransition, morph, type MorphEnd, type Screen } from "@gabrielevierti/glyph";

type Shape = "pill" | "card";
const ends: Record<Shape, MorphEnd> = {
  pill: { rect: { x: 220, y: 12, width: 136, height: 26 }, radius: 13, draw: nowPlaying },
  card: { rect: { x: 138, y: 12, width: 300, height: 88 }, radius: 16, draw: player }
};
const shape = new StateTransition<Shape>("pill", 420);

export const island: Screen = {
  name: "Island",

  onInput(event, app) {
    if (event.type !== "tap") return false;
    shape.go(shape.state === "pill" ? "card" : "pill", app.now);
    return true;
  },

  render({ g, now }) {
    const { from, to, t } = shape.at(now);
    morph(g, t, ends[from], ends[to], { container: true });
  }
};
```

`nowPlaying` and `player` are ordinary components, `(g, rect) => void`. Neither knows it is being animated: each is asked to draw in a box, the box travels from one rectangle to the other and rounds its corners to match, and one content fades out while the other fades in. Both stay live throughout, so a timer keeps counting in the middle of a morph.

Each end can say what it does with a box that is not its size. With `fit: "reflow"`, the default, it is laid out again on every frame; `crop` keeps it at its natural size and lets the box uncover it, which suits text; `scale` stretches the picture, which suits artwork. With `container: true` the morph draws the outline itself, so it stays one crisp shape instead of two that cross-fade.

### Arriving, leaving, replacing

| Function | What it does |
|---|---|
| `appear(g, rect, t, draw, { effect })` | Brings something in by `fade`, `rise`, `drop`, `left`, `right`, `scale`, `wipe`, `iris` or `unfold`. Run `t` from 1 to 0 and the same effect is the exit |
| `swap(g, rect, t, from, to)` | Replaces what is in a box: the old content leaves one way as the new arrives from the other |
| `Visibility` | Keeps a thing drawn for as long as it takes to leave |

```ts
const sheet = new Visibility(false);
const layers = (g: GlyphRaster) => bottomSheet(g, area, { title: "Layers" });

// in onInput
sheet.toggle(app.now);

// in render: once it has left, nothing is drawn
appear(g, area, sheet.value(now), layers, { effect: "rise" });
```

### Shapes, text and numbers

```ts
// One icon bends into another.
iconMorph(g, "play", "pause", playing.valueAt(now), 60, 60, 28);

// An icon draws itself, stroke by stroke.
iconDrawOn(g, "cloud-rain", stagger(0, age, { duration: 700 }), 120, 60, 44);

// One line of text becomes another: shared letters stay put, the rest roll over.
morphText(g, "Corso Magenta", "Via Carducci", t, 24, 120, T.title, 15);

// A number on wheels. Give it a value that is itself moving.
odometer(g, { x: 24, y: 140, width: 160, height: 56 }, speed.valueAt(now), { style: T.hero });

// As much of a line as has been travelled.
g.path(trimPath(route, 0, progress), 0, 0, 1, { stroke: 15, width: 2 });

// A selection that slides, because the control takes a fractional position.
segmentedControl(g, box, ["Temp", "Rain", "Wind"], tab.valueAt(now));
```

Paths can be measured, cut and walked along (`pathLength`, `trimPath`, `pointAt`), and any path can turn into any other (`morphPath`): where the two have different numbers of contours, they split and merge. `lerpValues` blends two data series, resampling when their lengths differ, so a chart can glide from 24 hours to 7 days. The components that take a position take a fractional one (`segmentedControl`, `tabBar`, `pageDots`, `toggle`, `switchRow`, `menu`), so a selection slides when you hand it a tween.

### Screen transitions

<p align="center">
  <img src="img/demos/motion-transitions.gif" width="576" alt="The Motion · Transitions reference screen: twelve small screens changing by slide, cover, reveal, fade, zoom, wipe, iris, dissolve, expand and collapse">
</p>

```ts
// The default for every change of screen.
const app = new GlyphApp({ screens, transition: "fade" });

// How one screen arrives, whoever shows it.
const detail: Screen = { name: "Detail", transition: "cover", render: drawDetail };

// This once.
app.goto("Detail", { transition: { kind: "iris", origin: button } });

// Out of the card that was tapped, and back into it.
app.push("Detail", { transition: { kind: "expand", origin: card, radius: 12 } });
app.pop();
```

The kinds are `slide` (the default), `cover`, `reveal`, `fade`, `zoom`, `wipe`, `iris`, `dissolve`, `expand`, `collapse` and `none`. `goto` shows a screen by name or by index. `push` does the same and remembers where it came from, and `pop` goes back by playing the same transition in reverse. A double tap that no screen handles is a `pop`.

### Motion and the transport

All of the above was built, tuned and recorded in the browser preview. On the glasses, every frame that differs from the last one is an image update over Bluetooth for each tile it touched, and the link sets the frame rate, not the renderer. What Glyph does about that:

- **It stops.** The loop runs only while a value that was read is still moving. A screen at rest paints nothing and sends nothing.
- **It lands exactly.** At either end of an animation the wrappers blend nothing and call your draw function directly, so a finished morph leaves the pixels a static screen would have, and the tiles stop changing.
- **A late frame is a correct frame.** Values come from the clock, not from the previous frame, and the runtime keeps at most one pending frame. A slow link shows fewer frames of the same motion, not a queue of stale ones.
- **`steps(n)` puts a number on it.** `new Tween(0, 300, steps(4, ease.move))` makes its move in four distinct frames however often it is painted.
- **Some kinds are cheaper.** `wipe` blends nothing and touches only the tiles its edge is crossing. `fade`, `zoom`, `expand` and `dissolve` change every tile on every frame.
- **There is a switch.** `new GlyphApp({ screens, motion: "off" })`, or `app.motion = "off"` at any time, lands every tween, spring and transition at once.

How this reads through a waveguide, what frame rate the link sustains and which effects are worth their tiles have not been measured on hardware. Measure with `npm run bench` before leaning on any of it.

## Text and layout

Glyph supports both browser-rendered text and bitmap font atlases. Atlases give fixed glyph coverage and metrics, so rendering is repeatable. `npm run font` collects the text styles used by the example screens and writes atlases to `public/fonts/`.

| Font mode | Behaviour |
|---|---|
| `auto` | Uses the bitmap atlas when a matching face exists, canvas text otherwise |
| `bitmap` | Requires an exact bitmap face and throws if it is missing |
| `canvas` | Uses browser font rendering |

Bitmap lookup matches family, weight, size and italic; a missing size is not rescaled. Committing an atlas keeps its bytes identical across machines, while regenerating it can differ when the build machine resolves different fonts.

The atlas built from the reference screens ships with the package:

```ts
import { GlyphApp, loadFontSet } from "@gabrielevierti/glyph";
import atlasUrl from "@gabrielevierti/glyph/fonts/inter.json?url"; // Vite; other bundlers have an equivalent

const font = await loadFontSet(atlasUrl);
const app = new GlyphApp({ screens, font, fontMode: "auto" });
```

It covers the sizes and weights those screens use. In `auto` mode any other style falls back to canvas text; run `npm run font` to build an atlas for your own styles.

Layout helpers return rectangles you can draw into directly:

```ts
import { row, grow } from "@gabrielevierti/glyph";

const [sidebar, content] = row(
  { x: 16, y: 16, width: 544, height: 256 },
  [{ size: 120 }, { size: grow(1) }],
  { gap: 12 }
);
```

Rows and columns support fixed and flexible sizes, intrinsic measurement, bounds, gaps, padding and alignment. Text helpers handle wrapping, truncation and fitting.

## Screens and input

`GlyphApp` manages screens, repaint scheduling, transitions and input routing. A screen is a plain object:

```ts
import type { Screen } from "@gabrielevierti/glyph";

export const depthScreen: Screen = {
  name: "Depth",
  animated: false,

  render({ g }) {
    g.text("DEPTH", 24, 24, { size: 16, weight: 600 }, 10);
    g.text("13.2 m", 24, 56, { size: 40, weight: 800 }, 15);
  },
};
```

A static screen repaints when it is invalidated. A screen that reads a [moving value](#motion) repaints until that value settles. A screen marked `animated` repaints on every tick, which is for things that never settle: a clock, live data. `Cursor` provides selection and scrolling for list-based interfaces.

`render` is given the raster `g`, the app clock `now`, and the screen's `age`: the milliseconds since it was entered, which is all an entrance needs. Screens change with `app.goto()`, or with `app.push()` and `app.pop()` where there is a way back, and how they change is a [screen transition](#screen-transitions).

The runtime turns bridge events into six input events. A screen's `onInput` sees each one first and returns `true` to keep it.

| Event | Source | Default in `GlyphApp` |
|---|---|---|
| `tap` | Single press | Next screen |
| `double-tap` | Double press | Back, if the screen was reached with `push()` |
| `scroll-down` / `scroll-up` | Swipe | Next / previous screen |
| `foreground-enter` | App returns to the foreground | Repaint every tile |
| `foreground-exit` | App leaves the foreground | None |

Other bridge traffic (exit notices, IMU reports, audio) is not input and is not forwarded.

**When the phone is locked.** Browsers stop `requestAnimationFrame` on hidden pages, and an Even Hub app runs in a WebView on a phone that is usually in a pocket. `GlyphApp` switches to a timer while the page is hidden and back when it is visible. Hosts usually throttle background timers to about once a second, so a hidden app updates slowly rather than not at all. The browser suite covers this; how a specific phone treats the WebView still needs checking on that phone.

Use `onSlowFrame` to find expensive screens, and `app.transportStats` when connected to the runtime. Browser rendering speed and device update speed are separate measurements.

## Tiles and updates

Glyph targets at most **four image containers per G2 page**. The simulator may accept layouts the physical device rejects, so validate before you ship.

| Layout | Tiles | Good for |
|---|---|---|
| `TILE_QUADRANTS` | Four 288 × 144 tiles | General layouts |
| `TILE_BANDS` | Four 576 × 72 strips | Horizontal sections |
| `TILE_COLUMNS` | Four 144 × 288 columns | Independent vertical panels |
| `TILE_CHROME` | One 576 × 32 strip and three 192 × 256 tiles | A persistent header |
| `TILE_HERO` | One 426 × 288 tile and three 150 × 96 tiles | A large main view with a side rail |

`validateLayout()` checks coverage, overlap, bounds, even widths and the container limit. Because changing one pixel re-sends its whole tile, put tile boundaries between regions that change at different rates. Layouts are fixed when the page is created; switching layout means rebuilding the page.

<details>
<summary><b>Choosing a layout and how frames are sent</b></summary>

<br>

`npm run tiles` compares layouts using packed Gray4 data as a cost model. The figures are for comparing arrangements; they are not PNG payload sizes or measured BLE throughput. `ChangeRecorder` can also watch frame changes and suggest a layout by searching guillotine tilings on a configurable grid; the preview's **optimise** control runs this interactively.

The runtime hashes packed Gray4 tiles to detect changes and encodes updates as PNG for transport. When rendering outpaces transport, it keeps at most one pending frame and replaces it with newer output; superseded frames are counted as dropped, so stale frames never queue up.

A tile counts as changed when it differs from what the glasses will show once the write in progress completes. A tile that changes and reverts while its first update is still in flight is therefore sent again, rather than skipped for matching the last acknowledged state.

`runtime.stats` reports tiles sent and dropped, round-trip percentiles, the Gray4 size of what was sent (`bytes`) and the PNG size handed to the bridge (`encodedBytes`). Real update speed depends on tile content, encoding, the SDK and the connection: measure it with the device benchmark.

</details>

## Run on G2

Serve the app on your local network and open it through the Even companion app, with your G2 paired and the phone on the same network:

```bash
npm run host
npx evenhub qr --url http://YOUR_LAN_IP:5173
```

The same page drives the glasses, so adding `?demo=home` to that URL opens a [demo app](#demo-apps) there instead of the reference screens.

To use the simulator instead, run these in two terminals:

```bash
npm run dev
```

```bash
npm run sim
```

To build an Even Hub package:

```bash
npm run pack
```

## Testing and diagnostics

| Command | What it does |
|---|---|
| `npm run check` | Everything CI runs: typecheck, both test layers, library build |
| `npm test` | Browser-based test suite |
| `npm run typecheck` | TypeScript type check |
| `npm run build:lib` | Builds the library |
| `npm run ink` | Screen intensity and lit-pixel report |
| `npm run tiles` | Compares tile layouts and evaluates suggestions |
| `npm run snapshot` | Regenerates reference screenshots |
| `npm run record` | Films the demo apps to `media/`, frame by frame (needs `ffmpeg`) |
| `npm run font` | Regenerates bitmap font atlases |
| `npm run catalog` | Regenerates `docs/COMPONENTS.md` from the source |
| `npm run test:gray-fast` | Checks Gray4 conversion and packing (Node.js 22+) |
| `npm run bench` | Measures transport behaviour with a paired device |

The browser suite covers rendering, Gray4 packing, tile validation, text measurement, layout, screen behaviour, ink and contrast budgets, and the transport, exercised against a recording stand-in for the Even bridge, including slow, failing and interrupted connections. Motion is held to its promises there too: every wrapper is pixel-identical to a plain draw at both ends, the loop stops when the last value settles, and each demo app is played through its storyboard on a stepped clock.

`lib/` is committed so the package can be installed from GitHub. CI rebuilds it and fails if the committed copy is stale, so run `npm run build:lib` before committing changes to `src/glyph`.

The device benchmark reports update latency, throughput and dropped frames. Measure browser rendering improvements separately from wireless transport improvements.

## Current limitations

- **Device transport needs hardware testing.** The suite checks the transport's logic against a simulated bridge, not correctness or performance on real glasses.
- **Rendering needs a browser canvas.** There is no standalone Node.js backend.
- **Some components assume G2 dimensions.** For example, `statusBar` expects a 576-pixel-wide surface.
- **Updates work on whole tiles.** A small change can still trigger a comparatively large image update.
- **Tile layouts are fixed for the lifetime of a page.**
- **Font atlases depend on the build machine.** Keep generated atlases in version control when reproducibility matters.
- **Ink budgets and contrast checks are diagnostics.** They don't restrict rendering or guarantee readability on glasses.
- **Components have been checked in a browser, not on glasses.** Each one is rendered, measured for ink and contrast and fed degenerate data by the suite; how it reads through a waveguide, especially the smallest type and finest strokes, still needs hardware checks.
- **The shipped atlas covers the reference screens' type sizes.** Components only use those sizes; a custom size in `auto` mode falls back to canvas text until you rebuild the atlas.
- **Images need readable pixels.** `image()` cannot draw a cross-origin image served without CORS headers.
- **Motion has been tuned in a browser.** Durations, easings and the choice of effects were judged on a monitor at 30 frames a second. On the glasses the link sets the frame rate, and that has not been measured: see [Motion and the transport](#motion-and-the-transport).
- **Blended effects repaint everything they cover.** A fade, a zoom or a morph changes every tile under it on every frame; `wipe`, `steps()` and `motion: "off"` are there for when that costs too much.

## Contributing

Bug reports, example apps, rendering fixes and device measurements are all welcome.

- **Rendering issues:** include a minimal example and a screenshot.
- **Device issues:** include SDK and firmware versions, the tile layout, and what you expected versus what happened.
- **Performance improvements:** say what you measured: rendering time, encoded payload size, update latency or device throughput.

## License

MIT. See [LICENSE](LICENSE).

---

<sub>Made by <a href="https://github.com/gabrielevierti">Gabriele Vierti</a> in Milan.</sub>
