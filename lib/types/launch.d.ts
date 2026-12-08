/**
 * `launch()`: one call that runs an app wherever the page happens to be.
 *
 * Inside the Even app it finds the bridge and goes live on the glasses. In a
 * plain browser it puts two pictures on the page instead — what the app draws,
 * frame by frame, and what the glasses would be showing, with every update
 * taking as long as the link takes — wires the keyboard and the mouse to the
 * four gestures, and says under them what each touch cost.
 *
 * That second picture is the one to design against. An animation that looks
 * right in the first and wrong in the second is wrong.
 */
import { GlyphApp, type GlyphAppOptions } from "./app.js";
import { type LinkProfile } from "./link.js";
import type { GlyphRuntime, GlyphRuntimeOptions } from "./runtime.js";
import { SimulatedGlasses, type SimulatedGesture } from "./simulate.js";
export interface LaunchOptions extends GlyphAppOptions {
    /** The app's name, shown above the preview. */
    title?: string;
    /**
     * Bitmap font atlases to load before starting: the stand-in for the
     * glasses' own font (`fonts/g2-native.json`), so that text in the preview
     * sits exactly where the firmware puts it, and any atlas of your own.
     * Without them the preview uses whatever fonts the browser has.
     *
     *   import native from "@gabrielevierti/glyph/fonts/g2-native.json?url";
     *   launch({ screens, fonts: [native] });
     */
    fonts?: string[];
    /** Where the preview goes: an element, or a selector for one. Default: the page's body. */
    mount?: HTMLElement | string;
    /**
     * Which glasses to run on. `"auto"`, the default, uses the real ones when
     * the page is open in the Even app and simulated ones otherwise; add
     * `?glasses=real` or `?glasses=sim` to the page's address to say which.
     */
    glasses?: "auto" | "real" | "simulated";
    /** The link the simulated glasses stand in for. Default `LINKS.g2`; try `LINKS.slow`. */
    simulate?: LinkProfile;
    /** Options for the connection to real glasses. */
    runtime?: GlyphRuntimeOptions;
}
export interface Launched {
    app: GlyphApp;
    /** The transport, once connected. */
    runtime: GlyphRuntime | null;
    /** The stand-in glasses, when the real ones are not there. */
    glasses: SimulatedGlasses | null;
    /** Is this running on real glasses? */
    real: boolean;
    /** Send a gesture the way the wearer would. */
    input(gesture: SimulatedGesture): void;
    /** Stop, disconnect and take the preview off the page. */
    dispose(): void;
}
/**
 * Start an app. On the glasses if the page is in the Even app; otherwise in a
 * preview that shows the app beside simulated glasses.
 *
 *   import { launch, textSlot, type Screen } from "@gabrielevierti/glyph";
 *
 *   const hello: Screen = {
 *     name: "Hello",
 *     text: [textSlot("line", 24, 130, 528)],
 *     render({ say }) { say("line", "Hello, glasses"); }
 *   };
 *   launch({ screens: [hello] });
 *
 * In the preview: Enter or a click is a tap, Backspace or a right-click a
 * double tap, the arrow keys or the wheel a scroll.
 */
export declare function launch(options: LaunchOptions): Promise<Launched>;
