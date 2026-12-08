import { GlyphApp, type GlyphAppOptions, type Screen } from "./app.js";
import { type LinkProfile } from "./link.js";
import type { GlyphRuntime, GlyphRuntimeOptions } from "./runtime.js";
import { SimulatedGlasses, type SimulatedGesture, type SimulatedUpdate } from "./simulate.js";
/**
 * A dress rehearsal: an app, a script of touches, and glasses that are not
 * there, run on a clock that only moves when told to.
 *
 * Nothing here waits for real time. A twenty-second storyboard on a link that
 * takes 200 ms a tile runs in well under a second, and gives the same answer
 * every run — which is what makes it something a test can assert on:
 *
 *   const report = await rehearse({ screens, script: [{ at: 1000, input: "tap" }] });
 *   expect(report.touches[0].firstChange).toBeLessThan(300);
 *
 * It is the real app, the real runtime and the real scheduling; only the
 * bridge and the clock are stand-ins. What it reports is what the wearer
 * would have waited for.
 */
/** One moment in a script: a touch, a caption for a film, or both. */
export interface RehearsalBeat {
    /** Milliseconds from the start. */
    at: number;
    input?: SimulatedGesture;
    caption?: string;
}
export interface RehearsalOptions {
    screens: Screen[];
    /** What happens, and when. */
    script?: readonly RehearsalBeat[];
    /** How long to run, in ms. Defaults to three seconds past the last beat. */
    length?: number;
    /** The link to rehearse on. Default `LINKS.g2`. */
    link?: LinkProfile;
    /** How often the app's own loop ticks. Default 30 a second. */
    fps?: number;
    /** Passed to the app: a font, a default layout, link pacing. */
    app?: Partial<Omit<GlyphAppOptions, "screens" | "clock">>;
    /** Passed to the runtime. `imageFormat` defaults to `gray4` here, which keeps a rehearsal quick. */
    runtime?: Partial<Omit<GlyphRuntimeOptions, "bridge" | "clock">>;
    /** Called after every tick, with the glasses as they are at that moment. */
    onTick?: (tick: RehearsalTick) => void | Promise<void>;
}
export interface RehearsalTick {
    /** Milliseconds from the start. */
    time: number;
    glasses: SimulatedGlasses;
    app: GlyphApp;
    /** Null until the page has been created, a tenth of a second or so in. */
    runtime: GlyphRuntime | null;
    /** Touches made on this tick. */
    inputs: SimulatedGesture[];
    /** The caption in force, if the script has any. */
    caption: string;
}
/** What one touch cost. Times are from the moment of the touch. */
export interface TouchReport {
    at: number;
    input: SimulatedGesture;
    /**
     * Milliseconds until the first thing it caused — a word, a tile, a new page —
     * was on the glasses. Null if it changed nothing; 0 for a swipe the glasses
     * answered themselves, by scrolling a text or moving a list's focus.
     */
    firstChange: number | null;
    /** Milliseconds until the glasses showed everything it caused. Null if the next touch came first. */
    settled: number | null;
    /** Image updates, text updates, the images' size on the wire, and page rebuilds, up to the next touch. */
    updates: number;
    texts: number;
    wireBytes: number;
    rebuilds: number;
}
export interface RehearsalReport {
    link: LinkProfile;
    /** Milliseconds rehearsed. */
    length: number;
    /** From the app starting to its first screen being complete on the glasses. */
    launch: Omit<TouchReport, "at" | "input">;
    touches: TouchReport[];
    /** Things said in text slots that the glasses would not show as written. Empty is what you want. */
    textProblems: string[];
    /** Totals for the whole run. */
    updates: number;
    texts: number;
    wireBytes: number;
    rebuilds: number;
    /**
     * The most lit pixels found outside every container on any link frame:
     * content the screen drew and the glasses were never sent. Zero is correct.
     */
    strayInk: number;
    /** Platform rules the app broke. Empty is correct. */
    violations: string[];
    /**
     * How many pixels the glasses ended on differ from the app's screen as it
     * then was. Zero is correct — for a storyboard that ends at rest. One that
     * ends with something still moving ends with the glasses a fraction of a
     * second behind, which is not a fault.
     */
    mismatch: number;
    /** Every update that crossed, in order. */
    log: SimulatedUpdate[];
}
export declare function rehearse(options: RehearsalOptions): Promise<RehearsalReport>;
