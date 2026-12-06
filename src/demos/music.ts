import {
  StateTransition, Tween, ease, equalizer, formatDuration, gray as G, icon, iconMorph, morphText,
  requestFrame, ripple, swap, type as T, waveform
} from "../glyph/index.js";
import type { GlyphRaster, Rect, Screen } from "../glyph/index.js";
import { chrome, rect } from "./kit.js";

/**
 * Music — now playing.
 *
 * A tap turns the play icon into the pause icon by bending one outline into
 * the other (`iconMorph`). A scroll changes track: the artwork is pushed out
 * by the next one (`swap`), the title and artist re-letter themselves
 * (`morphText`), and the skip arrow that was used answers with a `ripple`.
 * The equalizer does not stop dead when the music does — its level is a tween,
 * so the bars sink.
 */

interface Track { title: string; artist: string; seconds: number; paint: (ctx: CanvasRenderingContext2D, size: number) => void; }

const TRACKS: Track[] = [
  {
    title: "Harbour Lights", artist: "The Evening Tide", seconds: 214,
    paint(ctx, s) {
      const sky = ctx.createLinearGradient(0, 0, 0, s);
      sky.addColorStop(0, "#555"); sky.addColorStop(0.55, "#bbb"); sky.addColorStop(0.56, "#333"); sky.addColorStop(1, "#000");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s * 0.5, s * 0.42, s * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ddd";
      for (let i = 0; i < 6; i++) ctx.fillRect(s * (0.5 - 0.2 + i * 0.03), s * (0.62 + i * 0.055), s * (0.4 - i * 0.06), s * 0.02);
    }
  },
  {
    title: "Slack Water", artist: "Marta Riva", seconds: 187,
    paint(ctx, s) {
      ctx.fillStyle = "#111"; ctx.fillRect(0, 0, s, s);
      for (let i = 7; i >= 1; i--) {
        ctx.fillStyle = i % 2 ? "#eee" : "#222";
        ctx.beginPath(); ctx.arc(s * 0.62, s * 0.4, (s * 0.11) * i, 0, Math.PI * 2); ctx.fill();
      }
    }
  },
  {
    title: "Night Ferry", artist: "Outer Mark", seconds: 243,
    paint(ctx, s) {
      const sea = ctx.createLinearGradient(0, 0, s, s);
      sea.addColorStop(0, "#000"); sea.addColorStop(1, "#888");
      ctx.fillStyle = sea; ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#fff"; ctx.lineWidth = s * 0.035;
      for (let i = -4; i < 8; i++) { ctx.beginPath(); ctx.moveTo(i * s * 0.2, s); ctx.lineTo(i * s * 0.2 + s * 0.6, s * 0.45); ctx.stroke(); }
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, s, s * 0.45);
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s * 0.72, s * 0.24, s * 0.1, 0, Math.PI * 2); ctx.fill();
    }
  }
];

/** A repeatable stand-in for a track's loudness, 0..1 per slice. */
function envelope(seed: number, count = 72): number[] {
  let state = seed * 9301 + 49297;
  const next = (): number => { state = (state * 9301 + 49297) % 233280; return state / 233280; };
  return Array.from({ length: count }, (_, i) => 0.2 + 0.8 * Math.abs(Math.sin(i * 0.21 + seed)) * (0.45 + 0.55 * next()));
}

const ART: Rect = rect(30, 56, 132, 132);
const PLAY = { x: 367, y: 226 };

export function musicScreen(): Screen {
  const track = new StateTransition<number>(0, 520, ease.move);
  const mode = new StateTransition<"play" | "pause">("pause", 300, ease.move);
  const loudness = new Tween(0, 500, ease.outCubic);
  let direction = 1;
  // Playback position is where it was at the last change, plus the time since.
  let position = 96_000;
  let since = 0;
  let skipped = { at: -1e9, side: 1 };

  const covers = new Map<number, HTMLCanvasElement>();
  const cover = (index: number): HTMLCanvasElement => {
    let canvas = covers.get(index);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = 264; canvas.height = 264;
      TRACKS[index].paint(canvas.getContext("2d")!, 264);
      covers.set(index, canvas);
    }
    return canvas;
  };
  const envelopes = TRACKS.map((_, i) => envelope(i + 3));
  const played = (now: number): number =>
    Math.min(TRACKS[track.state].seconds * 1000, position + (mode.state === "play" ? now - since : 0));

  return {
    name: "Music",

    onInput(event, app) {
      const now = app.now;
      if (event.type === "tap") {
        position = played(now);
        since = now;
        mode.go(mode.state === "play" ? "pause" : "play", now);
        loudness.to(mode.state === "play" ? 1 : 0, now, mode.state === "play" ? 400 : 700);
        return true;
      }
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        direction = event.type === "scroll-down" ? 1 : -1;
        track.go((track.state + direction + TRACKS.length) % TRACKS.length, now);
        position = 0;
        since = now;
        skipped = { at: now, side: direction };
        return true;
      }
      return false;
    },

    render({ g, now }) {
      const playing = mode.state === "play";
      if (playing) requestFrame();
      const song = track.at(now);
      const state = mode.at(now);
      const current = TRACKS[track.state];

      chrome(g, "Music", [
        { gesture: "tap", label: playing ? "PAUSE" : "PLAY" }, { gesture: "scroll-down", label: "NEXT" },
        { gesture: "scroll-up", label: "PREVIOUS" }, { gesture: "double-tap", label: "BACK" }
      ]);
      morphText(g, `${song.from + 1} / ${TRACKS.length}`, `${song.to + 1} / ${TRACKS.length}`, song.t, 554, 21, T.micro, G.secondary, "right", "middle");

      // ── Artwork: the next cover pushes this one out ─────────────────────
      const art = (index: number) => (layer: GlyphRaster, r: Rect): void => {
        layer.image(cover(index), r, { dither: "ordered", radius: 10, maxLevel: 11 });
      };
      swap(g, ART, song.t, art(song.from), art(song.to), { direction });
      g.roundRect(ART, 10, { stroke: G.border, width: 1 });

      // ── What is playing ─────────────────────────────────────────────────
      g.text(playing ? "NOW PLAYING" : "PAUSED", 180, 62, T.label, G.tertiary, "left", "middle");
      morphText(g, TRACKS[song.from].title, TRACKS[song.to].title, song.t, 180, 86, T.headline, G.max, "left", "middle");
      morphText(g, TRACKS[song.from].artist, TRACKS[song.to].artist, song.t, 180, 109, T.body, G.secondary, "left", "middle");

      const at = played(now);
      const progress = at / (current.seconds * 1000);
      waveform(g, rect(180, 128, 374, 38), envelopes[track.state], { progress });
      g.text(formatDuration(at / 1000), 180, 180, T.numeral, G.primary, "left", "middle");
      g.text(`-${formatDuration(current.seconds - at / 1000)}`, 554, 180, T.numeral, G.tertiary, "right", "middle");

      // ── Transport ───────────────────────────────────────────────────────
      const flash = (now - skipped.at) / 500;
      icon(g, "skip-back", PLAY.x - 70, PLAY.y, 20, G.secondary);
      icon(g, "skip-forward", PLAY.x + 70, PLAY.y, 20, G.secondary);
      ripple(g, PLAY.x + skipped.side * 70, PLAY.y, 22, flash, { rings: 1 });
      g.circle(PLAY.x, PLAY.y, 22, { stroke: G.max, width: 1.5 });
      iconMorph(g, state.from === "play" ? "pause" : "play", state.to === "play" ? "pause" : "play", state.t, PLAY.x + (1 - (state.to === "play" ? state.t : 1 - state.t)) * 2, PLAY.y, 22, G.max);

      // ── Levels that sink rather than stop ───────────────────────────────
      const level = loudness.valueAt(now);
      equalizer(g, rect(30, 198, 132, 54), Array.from({ length: 11 }, (_, i) =>
        level * Math.max(0.06, Math.min(1, 0.42 + 0.3 * Math.sin(now / 190 + i * 0.9) + 0.26 * Math.sin(now / 83 + i * 1.7)))), { segments: 7 });
    }
  };
}
