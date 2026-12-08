# Motion

Glyph has three kinds of motion, because there are three ways for something
on the glasses to move.

**Motion the glasses make themselves** — a long text scrolling, the focus
moving through a list — is done by the firmware. Nothing crosses the link, so
it answers the finger at once, and it is the only motion that does. It is in
[Text the glasses draw](NATIVE-TEXT.md#what-the-glasses-move-themselves).

**Motion made of text** — a bar filling, a figure counting, a line sliding
in, big digits rolling — crosses the link at about fifteen frames a second,
which is as fast as the link takes anything ([why](TRANSPORT.md#how-fast-anything-can-move)).
This is the motion an app can send that is smooth on the glasses, and it is in
[Text the glasses draw](NATIVE-TEXT.md#moving-with-characters).

**Motion that is drawn** — a morph, a spring, an icon bending into another, a
screen transition — is what this page is about. In the browser preview it
runs at whatever rate the page paints. On the glasses a picture is an update
of 150 ms and more, so a drawn animation is seen as one or two poses — and
Glyph's job is to make them the right ones.

The last two are driven by the same values, read the same way.

- [Values that move](#values-that-move)
- [One component into another](#one-component-into-another)
- [Arriving, leaving, replacing](#arriving-leaving-replacing)
- [Shapes, text and numbers](#shapes-text-and-numbers)
- [Screen transitions](#screen-transitions)
- [Drawn motion on the glasses](#drawn-motion-on-the-glasses)

## Values that move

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

The preview (`npm run dev`) has three reference screens for all of this: **Motion · Easing**, **Motion · Shapes** and **Motion · Transitions**.

## One component into another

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

## Arriving, leaving, replacing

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

## Shapes, text and numbers

```ts
// One icon bends into another.
iconMorph(g, "play", "pause", playing.valueAt(now), 60, 60, 28);

// An icon draws itself, stroke by stroke.
iconDrawOn(g, "cloud-rain", stagger(0, age, { duration: 700 }), 120, 60, 44);

// One line of text becomes another: shared letters stay put, the rest roll over.
morphText(g, "Rua da Prata", "Rua Augusta", t, 24, 120, T.title, 15);

// A number on wheels. Give it a value that is itself moving.
odometer(g, { x: 24, y: 140, width: 160, height: 56 }, speed.valueAt(now), { style: T.hero });

// As much of a line as has been travelled.
g.path(trimPath(route, 0, progress), 0, 0, 1, { stroke: 15, width: 2 });

// A selection that slides, because the control takes a fractional position.
segmentedControl(g, box, ["Temp", "Rain", "Wind"], tab.valueAt(now));
```

Paths can be measured, cut and walked along (`pathLength`, `trimPath`, `pointAt`), and any path can turn into any other (`morphPath`): where the two have different numbers of contours, they split and merge. `lerpValues` blends two data series, resampling when their lengths differ, so a chart can glide from 24 hours to 7 days. The components that take a position take a fractional one (`segmentedControl`, `tabBar`, `pageDots`, `toggle`, `switchRow`, `menu`), so a selection slides when you hand it a tween.

## Screen transitions

<p align="center">
  <img src="../img/demos/motion-transitions.gif" width="576" alt="The Motion · Transitions reference screen: twelve small screens changing by slide, cover, reveal, fade, zoom, wipe, iris, dissolve, expand and collapse">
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

## Drawn motion on the glasses

Everything above was built and tuned in a browser. What the glasses make of
it is decided by [the link](TRANSPORT.md), and by what Glyph does when it
paints for the link:

- **It paints for when the update lands.** A picture sent now is seen a fifth
  of a second from now. Glyph draws the screen as it will be *then*, so a
  spring is shown where it will have got to, not where it was when the update
  left.
- **It finishes early instead of late.** Anything that will have come to rest
  within half an update of landing is drawn at rest (`link: { snap }`). A
  morph that lasts 340 ms is, on the glasses, the finished card arriving once
  — not a pose that is nearly the card followed by a correction.
- **It stops.** The loop runs only while a value that was read is still
  moving. A screen at rest paints nothing and sends nothing.
- **It lands exactly.** At either end of an animation the wrappers blend
  nothing and call your draw function directly, so a finished morph leaves the
  pixels a static screen would have.
- **A late frame is a correct frame.** Values come from the clock, never from
  the previous frame, and only the newest picture is ever sent.
- **Words go first.** If the same touch changes a line of text and a picture,
  the text is on the glasses in 95 ms and the picture follows.
- **A change of screen is a cut.** A page with different containers has to be
  rebuilt, and no transition survives that; the preview plays it, the glasses
  get the new page with its words already on it.

So, when you design drawn motion for the glasses:

- **Keep what moves small and alone.** One image container round the thing
  that changes; nothing else is re-sent.
- **Expect one pose.** If the motion only makes sense with its in-betweens —
  a wheel turning, a progress sweep — make it out of text instead, or accept
  that it will be a change, not a movement.
- **`steps(n)` puts a number on it.** `new Tween(0, 300, steps(4, ease.move))`
  makes its move in four distinct frames however often it is painted.
- **Cheap pictures move better.** Flat levels on whole pixels cross in 200 ms;
  soft-edged rings and dials in 300; see
  [what typical things cost](TRANSPORT.md#what-typical-things-cost).
- **There is a switch.** `new GlyphApp({ screens, motion: "off" })`, or
  `app.motion = "off"` at any time, lands every tween, spring and transition
  at once.

`npm run compare` films any demo twice at once — the preview above, the
simulated glasses below — which is the way to see what a piece of motion
becomes.
