import {
  StateTransition, Tween, ease, formatDuration, iconMorph, nativeBar, nativeSlide, nativeSpark, region, regions,
  requestFrame, requestFrameAt, swap, textSlot
} from "../glyph/index.js";
import type { GlyphRaster, Rect, Screen } from "../glyph/index.js";
import { FOOT, HEAD, chrome } from "./kit.js";

/**
 * Music — now playing.
 *
 * Two small pictures: the cover, and the button. The cover is flat shapes in
 * three or four grays, because that is what compresses — a photograph the
 * same size would take ten times as long to arrive. The button bends from
 * play into pause in the preview (`iconMorph`); on the glasses it is one
 * update a fifth of a second after the tap.
 *
 * Everything that moves while the music plays is text. The levels are a row
 * of block characters (`nativeSpark`), the position is a bar of them
 * (`nativeBar`), and both are sent as often as the link's ration for text
 * allows — ten or twelve times a second by default — at a cost of a few dozen bytes
 * each. An equaliser drawn as an image could not be kept moving at all.
 */

interface Track { title: string; artist: string; seconds: number; cover: (g: GlyphRaster, r: Rect) => void; }

// Covers are flat shapes on whole pixels: rows that repeat, which is what
// crosses the link small. One circle each, at most — a curve is all edge.
const TRACKS: Track[] = [
  {
    title: "Harbour Lights", artist: "The Evening Tide", seconds: 214,
    cover(g, r) {
      g.rect(r, { fill: 3 });
      g.circle(r.x + r.width / 2, r.y + 44, 22, { fill: 15 });
      g.rect({ x: r.x, y: r.y + 66, width: r.width, height: r.height - 66 }, { fill: 0 });
      for (let i = 0; i < 5; i++) g.rect({ x: r.x + 26 + i * 6, y: r.y + 72 + i * 8, width: r.width - 52 - i * 12, height: 3 }, { fill: 11 });
    }
  },
  {
    title: "Slack Water", artist: "Marta Riva", seconds: 187,
    cover(g, r) {
      g.rect(r, { fill: 1 });
      for (let i = 0; i < 6; i++) {
        const inset = 6 + i * 9;
        g.rect({ x: r.x + inset, y: r.y + inset, width: r.width - 2 * inset, height: r.height - 2 * inset }, { fill: i % 2 ? 2 : 12 });
      }
    }
  },
  {
    title: "Night Ferry", artist: "Outer Mark", seconds: 243,
    cover(g, r) {
      g.rect(r, { fill: 0 });
      for (let i = 0; i < 7; i++) g.rect({ x: r.x + 8 + i * 15, y: r.y + 56 + ((i * 5) % 3) * 6, width: 9, height: r.height - 56 }, { fill: i % 2 ? 6 : 10 });
      g.circle(r.x + 82, r.y + 28, 13, { fill: 15 });
      g.circle(r.x + 76, r.y + 24, 11, { fill: 0 });
    }
  }
];

const ART = region(24, 46, 112, 112, { name: "art" });
const BUTTON = region(496, 44, 56, 56, { name: "button", live: true });
const BANDS = 16;

/** A repeatable stand-in for the loudness of each band at a moment. */
function spectrum(seed: number, beat: number): number[] {
  return Array.from({ length: BANDS }, (_, band) => {
    const a = Math.sin(band * 0.9 + seed * 1.7 + beat * 0.71);
    const b = Math.sin(band * 0.37 + beat * 1.13 + seed);
    return Math.min(1, Math.max(0.08, (0.55 + 0.45 * a * b) * (1.15 - band / (BANDS * 1.5))));
  });
}

export function musicScreen(): Screen {
  const track = new StateTransition<number>(0, 320, ease.outCubic);
  const mode = new StateTransition<"play" | "pause">("pause", 240, ease.move);
  const loudness = new Tween(0, 450, ease.outCubic);
  let direction = 1;
  // Playback position is where it was at the last change, plus the time since.
  let position = 96_000;
  let since = 0;

  const playing = (): boolean => mode.state === "play";
  const positionAt = (now: number): number =>
    Math.min(TRACKS[track.state].seconds * 1000, position + (playing() ? now - since : 0));

  return {
    name: "Music",
    layout: regions("music", [ART, BUTTON]),
    // In order of importance: when several change at once, that is the order they are sent in.
    text: [
      textSlot("title", 152, 44, 332),
      textSlot("artist", 152, 71, 332),
      textSlot("levels", 152, 104, 400),
      textSlot("position", 152, 134, 400),
      textSlot("next", 24, 180, 528),
      HEAD,
      FOOT
    ],

    onInput(event, app) {
      const now = app.now;
      if (event.type === "tap") {
        position = positionAt(now);
        since = now;
        mode.go(playing() ? "pause" : "play", now);
        loudness.to(playing() ? 1 : 0, now);
        return true;
      }
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        direction = event.type === "scroll-down" ? 1 : -1;
        track.go((track.state + direction + TRACKS.length) % TRACKS.length, now);
        position = 0;
        since = now;
        return true;
      }
      return false;
    },

    render({ g, now, say }) {
      const which = track.at(now);
      const current = TRACKS[which.to];
      const at = positionAt(now);
      const level = loudness.valueAt(now);
      // The levels move for as long as the music does, which no tween knows
      // about: ask for the next frame. The position changes on the second, and
      // says so, so that it lands on the second.
      if (playing()) { requestFrame("ambient"); requestFrameAt(now + (1000 - (at % 1000))); }

      chrome(say, "Music", `${which.to + 1} of ${TRACKS.length}`,
        playing() ? "Tap: pause" : "Tap: play", "↓ Next", "↑ Previous", "Double tap: back");

      const art = (track: Track) => (layer: GlyphRaster, r: Rect): void => { layer.clipRect(r); track.cover(layer, r); };
      swap(g, ART, which.t, art(TRACKS[which.from]), art(current), { direction });

      const button = mode.at(now);
      g.circle(BUTTON.x + 28, BUTTON.y + 28, 26, { stroke: 9, width: 1 });
      iconMorph(g, button.from === "play" ? "pause" : "play", button.to === "play" ? "pause" : "play", button.t, BUTTON.x + 28, BUTTON.y + 28, 26);

      // The new title glides in from the right: a few leading spaces, fewer each frame.
      say("title", nativeSlide(current.title, which.t, 72));
      say("artist", current.artist, 2);
      // Twelve beats a second is plenty for something read out of the corner of an eye.
      const beat = Math.floor(at / 83);
      say("levels", nativeSpark(spectrum(which.to, beat).map((v) => v * level), { max: 1 }), level > 0.02 ? 4 : 1);
      say("position", `${formatDuration(at / 1000)}  ${nativeBar(at / (current.seconds * 1000), 12)}  ${formatDuration(current.seconds)}`, 2);
      const upNext = TRACKS[(which.to + 1) % TRACKS.length];
      say("next", `Next  ·  ${upNext.title}  ·  ${upNext.artist}`, 1);
    }
  };
}
