import { Spring, Tween, ease, nativeBar, region, regions, springs, textSlot, type Screen } from "@gabrielevierti/glyph";

/**
 * Gauge — one picture, and the words beside it.
 *
 * This is the shape most screens want: something drawn, in an image
 * container no bigger than it needs, and everything else said as text.
 *
 * The dial is the picture. It rides a spring, but on the glasses a picture
 * is one update every fifth of a second, so what the wearer sees is the dial
 * arriving where it is going — painted for the moment it lands, not for the
 * moment it was sent. The figure and the bar beside it are text: they run
 * through every value on the way, and that is where the motion is.
 *
 * Words go first. The figure starts to move a tenth of a second after the
 * scroll; the dial follows.
 */

/** The one image container. `live` tells the app this is the part that moves. */
const DIAL = region(56, 78, 136, 84, { name: "dial", live: true });

export function gauge(): Screen[] {
  let target = 35;
  const needle = new Spring(target / 100, springs.gentle);
  // Quick off the mark, so the very first frame after a scroll already shows a
  // new figure — and long enough for the link to show five values on the way.
  const figure = new Tween(target, 480, ease.outCubic);

  return [{
    name: "Gauge",
    layout: regions("gauge", [DIAL]),
    // In order of importance: when several change at once, that is the order they are sent in.
    text: [
      // Two lines in one slot — the figure and its bar — so that both move in the same update.
      textSlot("value", 216, 78, 320, 2),
      textSlot("label", 216, 140, 320),
      textSlot("foot", 24, 254, 528)
    ],

    onInput(event, app) {
      const step = event.type === "scroll-down" ? 15 : event.type === "scroll-up" ? -15 : 0;
      const next = Math.max(0, Math.min(100, target + step));
      if (next === target) return false;
      target = next;
      needle.to(target / 100, app.now);
      figure.to(target, app.now);
      return true;
    },

    render({ g, now, say }) {
      // Drawn. Anything outside DIAL would not be sent, so everything stays inside it.
      const cx = DIAL.x + DIAL.width / 2, cy = DIAL.y + 72, radius = 54;
      const share = Math.max(0, Math.min(1, needle.valueAt(now)));
      const angle = Math.PI * (1 + share);
      // No second arc under this one for a track: what a picture costs on this
      // link is its soft edges, and a ring is all edge. Two flat marks say
      // where the scale begins and ends, and cost nothing.
      g.rect({ x: cx - radius - 10, y: cy - 1, width: 8, height: 2 }, { fill: 7 });
      g.rect({ x: cx + radius + 2, y: cy - 1, width: 8, height: 2 }, { fill: 7 });
      g.arc(cx, cy, radius, Math.PI, angle, { stroke: 15, width: 7, cap: "butt" });
      g.line(cx, cy, cx + Math.cos(angle) * (radius - 14), cy + Math.sin(angle) * (radius - 14), { stroke: 15, width: 3 });
      g.circle(cx, cy, 4, { fill: 15 });

      // Said.
      const value = figure.valueAt(now);
      say("value", `${Math.round(value)} %\n${nativeBar(value / 100, 12)}`);
      say("label", target < 20 ? "Low — charge soon" : target > 80 ? "Nearly full" : "Battery", 2);
      say("foot", "↓ More    ↑ Less", 1);
    }
  }];
}
