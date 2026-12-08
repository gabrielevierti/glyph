/**
 * Runs the examples in this folder: `npm run dev`, then open /examples/.
 *
 * `launch()` is the whole of it. In a browser it shows the app beside
 * simulated glasses; opened in the Even app it runs on the real ones.
 */
import { launch, type Screen } from "@gabrielevierti/glyph";
import { clock } from "./clock.js";
import { counter } from "./counter.js";
import { gauge } from "./gauge.js";
import { hello } from "./hello.js";
import { menu } from "./menu.js";
import { reader } from "./reader.js";

const EXAMPLES: Record<string, { title: string; about: string; screens: () => Screen[] }> = {
  hello: { title: "Hello", about: "The smallest app: a page of words, and a tap.", screens: hello },
  clock: { title: "Clock", about: "Big digits made of text, and changes that land on time.", screens: clock },
  counter: { title: "Counter", about: "The four gestures, state, and a number that rolls.", screens: counter },
  menu: { title: "Menu", about: "A list the glasses draw and move through themselves: the focus answers at once.", screens: menu },
  reader: { title: "Reader", about: "Long text the glasses scroll themselves, a chapter at a time.", screens: reader },
  gauge: { title: "Gauge", about: "One picture in its own container, and words beside it.", screens: gauge }
};

const chosen = new URLSearchParams(location.search).get("example");
// In the Even app there is no page to choose from: start with the first.
const id = chosen ?? ("flutter_inappwebview" in window ? "hello" : null);
const example = id ? EXAMPLES[id] : undefined;

if (example) {
  document.title = `${example.title} — Glyph example`;
  void launch({
    title: example.title,
    screens: example.screens(),
    // The stand-in for the glasses' own font, so the preview sets text where
    // the firmware does. In a project of your own:
    //   import native from "@gabrielevierti/glyph/fonts/g2-native.json?url";
    fonts: ["/fonts/g2-native.json"]
  });
} else {
  document.body.innerHTML = `
    <main style="font:15px/1.5 ui-sans-serif,system-ui,sans-serif;color:#9fb8ad;background:#070a09;min-height:100vh;margin:0;padding:32px;box-sizing:border-box">
      <h1 style="color:#d7efe4;font-size:20px;margin:0 0 4px">Glyph examples</h1>
      <p style="margin:0 0 20px">Each is one file in <code>examples/</code>. Copy the one nearest to what you are making.</p>
      ${Object.entries(EXAMPLES).map(([key, e]) => `
        <p style="margin:0 0 10px"><a style="color:#8fe3b8;font-weight:600" href="?example=${key}">${e.title}</a> — ${e.about}</p>`).join("")}
    </main>`;
  document.body.style.margin = "0";
}
