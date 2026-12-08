# Examples

Six small apps, each one file, each about one idea. They are written to be
copied: take the one nearest to what you are making and change it.

| | The idea | Uses |
|---|---|---|
| [`hello.ts`](hello.ts) | The smallest app: a page of words, and a tap | `textSlot`, `say`, `onInput` |
| [`clock.ts`](clock.ts) | Big digits made of text; changes that land on time | `nativeBig`, `nativeBar`, `requestFrameAt` |
| [`counter.ts`](counter.ts) | The four gestures, state, and a number that rolls | `StateTransition`, `nativeBigRoll` |
| [`menu.ts`](menu.ts) | A list the glasses draw and move through themselves; what a row holds, shown beside it | `listSlot`, `Screen.list`, the `select` event |
| [`reader.ts`](reader.ts) | Long text the glasses scroll themselves, a chapter at a time | `textSlot(…, { scroll: true })`, swipes past the end |
| [`gauge.ts`](gauge.ts) | One picture in a container of its own, and words beside it | `region`, `regions`, `Spring`, `Tween` |

None of the first five draws a single pixel. That is not a limitation of the
examples; it is the point. On the glasses, text is what is fast — and in Menu
and Reader the moving is not even sent: the glasses do it themselves, the
moment the finger moves.

## Run them

From the root of the repository:

```bash
npm install
npm run examples
```

Each opens beside simulated glasses: what the app draws above, what the
glasses would show below, and under them what each touch cost. Enter or a
click is a tap, Backspace or a right-click a double tap, the arrow keys or
the wheel a scroll.

To see one in Even's own simulator, or on real glasses:

```bash
npm run dev                                                    # then, in another terminal:
npx evenhub-simulator "http://localhost:5173/examples/?example=clock"
npx evenhub qr --url "http://YOUR_LAN_IP:5173/examples/?example=clock"   # needs `npm run host`
```

## Start your own

[`starter/`](starter) is a complete project — `package.json`, `app.json`,
`index.html`, one screen — that depends on Glyph as a package:

```bash
npx degit gabrielevierti/glyph/examples/starter my-app
cd my-app
npm install
npm run dev
```

Then copy any example into its `src/` and hand its screens to `launch()`:

```ts
import { launch } from "@gabrielevierti/glyph";
import native from "@gabrielevierti/glyph/fonts/g2-native.json?url";
import { clock } from "./clock.js";

launch({ title: "Clock", screens: clock(), fonts: [native] });
```

The examples import `@gabrielevierti/glyph` exactly as your project will;
inside this repository that name is aliased to the source (`vite.config.ts`).

## The shape of every example

```ts
export function example(): Screen[] {
  let state = …;                         // what the app knows: plain variables in a closure

  return [{
    name: "Example",
    layout: TILE_NONE,                   // or regions("name", [region(x, y, w, h)]) for pictures
    text: [textSlot("line", 24, 60, 528)],   // where words go

    onInput(event, app) {                // a touch: change the state, return true
      …
      return true;
    },

    render({ g, now, say }) {            // show the state: say words, draw pictures
      say("line", …);
    }
  }];
}
```

`render` is the whole screen as a function of the state and the time. Glyph
works out what changed, what that costs on the link, and what to send first.

More: [Getting started](../docs/GETTING-STARTED.md) ·
[Text the glasses draw](../docs/NATIVE-TEXT.md) ·
[The link](../docs/TRANSPORT.md) · the nine larger [demos](../src/demos).
