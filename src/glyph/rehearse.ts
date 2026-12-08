import { GlyphApp, type GlyphAppOptions, type Screen } from "./app.js";
import { LINKS, type LinkProfile } from "./link.js";
import { nativeTextPainter } from "./native.js";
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

const macrotask: () => Promise<void> = typeof MessageChannel !== "undefined"
  ? () => new Promise<void>((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => { channel.port1.close(); resolve(); };
    channel.port2.postMessage(0);
  })
  : () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export async function rehearse(options: RehearsalOptions): Promise<RehearsalReport> {
  const link = options.link ?? LINKS.g2;
  const fps = options.fps ?? 30;
  const beats = [...(options.script ?? [])].sort((a, b) => a.at - b.at);
  const length = options.length ?? (beats.length > 0 ? beats[beats.length - 1].at + 3000 : 3000);

  let clock = 0;
  const glasses = new SimulatedGlasses({
    link, clock: () => clock, manual: true, paintText: nativeTextPainter(options.app?.font ?? null)
  });
  const app = new GlyphApp({ fps, ...options.app, screens: options.screens, clock: () => clock });
  app.start();
  app.stop();                                  // entered at time zero; the clock is ours from here
  let runtime: GlyphRuntime | null = null;

  // Let whatever the last step set in motion reach the bridge. Promise chains
  // do that by themselves; an image being encoded or decoded takes real time.
  const quiet = async (): Promise<void> => {
    for (let pass = 0; pass < 3; pass++) {
      await macrotask();
      await runtime?.whenQuiet();
      await glasses.settle();
    }
  };

  // When did the glasses last come to show everything they were owed?
  let settledAt: number | null = null;
  let stray = 0;
  let seenFrame: unknown = null;
  const observe = (): void => {
    if (app.lastLinkFrame !== seenFrame) {
      seenFrame = app.lastLinkFrame;
      stray = Math.max(stray, app.frame.strayInk(app.frame.toLevels()));
    }
    const done = app.isLinked ? app.isLinkSettled : app.isIdle;
    if (settledAt === null && undelivered === 0 && runtime?.isConnected && !runtime.busy && done) settledAt = clock;
  };
  const unsettle = (): void => { settledAt = null; };
  /** Touches made on the glasses that have not reached the app yet. */
  let undelivered = 0;

  const advanceTo = async (time: number): Promise<void> => {
    while (glasses.nextAt <= time) {
      clock = Math.max(clock, glasses.nextAt);
      glasses.advance(clock);
      await quiet();
      observe();
    }
    clock = Math.max(clock, time);
  };

  // Connecting takes link time like anything else: the page is created while
  // the clock runs, and the first tile leaves the moment it exists.
  let live = false;
  const connecting = app.connect({
    imageFormat: "gray4", link, ...options.runtime, bridge: glasses.bridge, clock: () => clock
  }).then((connected) => {
    runtime = connected;
    connected.onInput((event) => { undelivered = Math.max(0, undelivered - 1); unsettle(); app.handleInput(event); });
    live = true;
  });
  await quiet();

  interface Mark { at: number; input: SimulatedGesture | null; settledAt: number | null; }
  const marks: Mark[] = [{ at: 0, input: null, settledAt: null }];
  let next = 0;
  let caption = "";
  const step = 1000 / fps;
  const ticks = Math.round(length / step);

  for (let i = 0; i <= ticks; i++) {
    const time = i * step;
    await advanceTo(time);
    const inputs: SimulatedGesture[] = [];
    while (next < beats.length && beats[next].at <= time) {
      const beat = beats[next++];
      if (beat.caption !== undefined) caption = beat.caption;
      if (beat.input) {
        // Whatever the previous touch started, it has until now to finish.
        marks[marks.length - 1].settledAt = settledAt;
        marks.push({ at: time, input: beat.input, settledAt: null });
        unsettle();
        // Before there is a page a touch goes nowhere; and one the glasses
        // keep — a swipe that scrolls a text, or moves a list's focus — is
        // answered on the glasses and never reaches the app at all.
        const reported = glasses.input(beat.input);
        if (live && reported) undelivered++;
        inputs.push(beat.input);
      }
    }
    // Painting for the link, or — the older arrangement — painting every tick
    // and handing each frame over.
    app.mirrorNative(glasses.native);
    if (live) { if (app.isLinked) app.pump(); else app.paint(); }
    await quiet();
    observe();
    if (options.onTick) await options.onTick({ time, glasses, app, runtime, inputs, caption });
  }
  marks[marks.length - 1].settledAt = settledAt;
  await connecting;

  // What the app would show the glasses now, against what they show.
  // What should be on the glasses now: the app's tiles, as they are sent,
  // laid back to front — and, wherever a text slot is, the app's own drawing
  // of the words. Text is drawn twice, by the app on its surface and by the
  // simulated glasses on one the size of the slot, and anti-aliasing can
  // round an edge pixel one level differently in the two; so can the marks
  // `hintGray4` makes under it. One level is allowed there. Everywhere else
  // the comparison is exact.
  const sent = app.linkFrame();
  const width = sent.width;
  const expected = new Uint8Array(sent.pixels.length);
  for (const tile of [...sent.tiles].sort((a, b) => (a.z ?? 0) - (b.z ?? 0))) {
    const { x, y, width: across, height } = tile.rect;
    for (let row = 0, p = 0; row < height; row++) {
      let to = (y + row) * width + x;
      for (let col = 0; col < across; col += 2, p++) { expected[to++] = tile.pixels[p] >> 4; expected[to++] = tile.pixels[p] & 15; }
    }
  }
  stray = Math.max(stray, app.frame.strayInk(sent.pixels));
  app.mirrorNative(glasses.native);
  const shown = app.paint();
  const worded = new Uint8Array(expected.length);
  const ended = app.frame.tileLayout;
  for (const slot of [...(ended.texts ?? []), ...(ended.list ? [ended.list] : [])]) {
    for (let row = 0; row < slot.height; row++) {
      worded.fill(1, (slot.y + row) * width + slot.x, (slot.y + row) * width + slot.x + slot.width);
    }
  }
  let mismatch = 0;
  for (let p = 0; p < expected.length; p++) {
    const off = worded[p] ? Math.abs(shown[p] - glasses.levels[p]) > 1 : expected[p] !== glasses.levels[p];
    if (off) mismatch++;
  }

  const log = [...glasses.log];
  const between = (from: number, to: number): Omit<TouchReport, "at" | "input" | "settled"> => {
    const sent = log.filter((u) => u.sentAt >= from && u.sentAt < to);
    const images = sent.filter((u) => u.kind === "image");
    return {
      firstChange: sent.length > 0 ? sent[0].landedAt - from : null,
      updates: images.length,
      texts: sent.filter((u) => u.kind === "text").length,
      wireBytes: images.reduce((sum, u) => sum + u.wireBytes, 0),
      rebuilds: sent.filter((u) => u.kind === "page").length
    };
  };
  const reports = marks.map((mark, index) => {
    const until = index + 1 < marks.length ? marks[index + 1].at : Infinity;
    return {
      at: mark.at,
      input: mark.input,
      ...between(mark.at, until),
      settled: mark.settledAt === null ? null : mark.settledAt - mark.at
    };
  });
  const images = log.filter((u) => u.kind === "image");

  await (runtime as GlyphRuntime | null)?.stop();
  app.dispose();

  const { at: _at, input: _input, ...launch } = reports[0];
  return {
    link,
    length,
    launch,
    touches: reports.slice(1).map((r) => ({ ...r, input: r.input as SimulatedGesture })),
    textProblems: [...app.textProblems].map(([where, what]) => `${where}: ${what}`),
    updates: images.length,
    texts: log.filter((u) => u.kind === "text").length,
    wireBytes: images.reduce((sum, u) => sum + u.wireBytes, 0),
    rebuilds: log.filter((u) => u.kind === "page").length - 1,
    strayInk: stray,
    violations: [...glasses.violations],
    mismatch,
    log
  };
}
