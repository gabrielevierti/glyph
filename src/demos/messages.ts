import {
  Spring, Tween, appear, avatar, badge, ease, fadeGray, gray as G, iconDrawOn, interval, morph, radius as R,
  requestFrame, springs, stagger, type as T, wave, wrap
} from "../glyph/index.js";
import type { GlyphRaster, MorphEnd, Rect, Screen } from "../glyph/index.js";
import { chrome, rect } from "./kit.js";

/**
 * Messages — a list of conversations, and one of them.
 *
 * The thread is where `morph` earns its keep. The "typing…" pill does not
 * disappear when the message arrives: it *becomes* the message, its box
 * growing to the bubble's size while dots give way to words. And a quick
 * reply is not sent by vanishing from the bottom of the screen and turning up
 * in the conversation — the chip itself travels there and settles into a
 * bubble. In both cases the morph draws the outline and each end draws only
 * what goes inside it, so the outline stays one crisp line all the way.
 */

interface Chat { initials: string; name: string; last: string; time: string; unread?: number; presence?: "online" | "away" | "busy" | "offline"; }

const CHATS: Chat[] = [
  { initials: "MR", name: "Marta", last: "Perfect.", time: "now", unread: 2, presence: "online" },
  { initials: "LB", name: "Luca", last: "Sent you the route for Sunday", time: "12:04", presence: "away" },
  { initials: "HO", name: "Harbour office", last: "Berth 14 is free from six", time: "Mon", unread: 1 },
  { initials: "DS", name: "Dario", last: "Back on Thursday, will call then", time: "Sun", presence: "offline" }
];
const ROW = 44;
const LIST: Rect = rect(22, 50, 532, ROW * CHATS.length);

/** Shared between the two screens: which conversation is open. */
interface Inbox { open: number; }

export function messagesScreen(inbox: Inbox = { open: 0 }): Screen {
  const focus = new Spring(0, springs.snappy);
  let selected = 0;
  let visits = 0;

  return {
    name: "Messages",

    onEnter() { visits++; },

    onInput(event, app) {
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        const next = selected + (event.type === "scroll-down" ? 1 : -1);
        if (next < 0 || next >= CHATS.length) { focus.nudge(next < 0 ? -6 : 6, app.now); return true; }
        selected = next;
        focus.to(next, app.now);
        return true;
      }
      if (event.type === "tap") {
        inbox.open = selected;
        app.push("Thread", { transition: "cover" });
        return true;
      }
      return false;
    },

    render({ g, now, age }) {
      chrome(g, "Messages", [
        { gesture: "scroll-down", label: "NEXT" }, { gesture: "scroll-up", label: "PREVIOUS" },
        { gesture: "tap", label: "OPEN" }, { gesture: "double-tap", label: "BACK" }
      ], { accessory: "3 UNREAD" });

      const intro = visits <= 1 ? age : Infinity;

      // The highlight is one bar on a spring; the rows under it never move.
      const y = LIST.y + focus.valueAt(now) * ROW;
      const lit = stagger(0, intro, { duration: 300 });
      g.roundRect({ x: LIST.x, y: y + 3, width: 2.5, height: ROW - 8 }, 1.5, { fill: fadeGray(G.max, lit) });
      g.roundRect({ x: LIST.x, y: y + 1, width: LIST.width, height: ROW - 4 }, R.md, { stroke: fadeGray(G.hairline, lit), width: 1 });

      CHATS.forEach((chat, i) => {
        const row = rect(LIST.x, LIST.y + i * ROW, LIST.width, ROW - 2);
        appear(g, row, stagger(i, intro, { each: 70, duration: 300 }), (layer) => {
          const cy = row.y + row.height / 2;
          const on = i === selected;
          avatar(layer, row.x + 30, cy, 14, { initials: chat.initials, presence: chat.presence, selected: on });
          layer.text(chat.name, row.x + 56, cy - 8, T.bodyStrong, on ? G.max : G.primary, "left", "middle");
          layer.text(chat.last, row.x + 56, cy + 9, T.caption, G.tertiary, "left", "middle");
          layer.text(chat.time, row.x + row.width - 12, cy - 8, T.micro, G.tertiary, "right", "middle");
          if (chat.unread) badge(layer, row.x + row.width - 20, cy + 9, chat.unread);
        }, { effect: "right", distance: 18 });
      });
    }
  };
}

// ─────────────────────────────────────────────────────────────────────────────

const PAD_X = 9;
const PAD_Y = 5;
const LEADING = 14;
const THREAD: Rect = rect(30, 50, 516, 170);
const TAIL_THEM: [number, number, number, number] = [9, 9, 9, 2];
const TAIL_ME: [number, number, number, number] = [9, 9, 2, 9];

const HISTORY: Array<{ me: boolean; text: string }> = [
  { me: false, text: "Are you close? They are holding the table." },
  { me: true, text: "Ten minutes. Just passing the lighthouse." },
  { me: false, text: "Perfect." }
];
const INCOMING = "Table for four, by the window. I have ordered the usual for you.";
const REPLIES = ["On my way", "Running late", "Call me"];

/** A bubble's lines and the size they need. */
function fit(g: GlyphRaster, text: string): { lines: string[]; width: number; height: number } {
  const lines = wrap(g.measure, text, T.caption, THREAD.width * 0.62 - PAD_X * 2);
  const widest = lines.reduce((w, line) => Math.max(w, g.measure(line, T.caption)), 0);
  return { lines, width: Math.ceil(widest) + PAD_X * 2, height: lines.length * LEADING + PAD_Y * 2 };
}

/** What goes inside a bubble: its words, set from its top-left corner. */
function words(g: GlyphRaster, r: Rect, lines: string[], gray: number): void {
  lines.forEach((line, i) => g.text(line, r.x + PAD_X, r.y + PAD_Y + i * LEADING + LEADING / 2, T.caption, gray, "left", "middle"));
}

function bubble(g: GlyphRaster, r: Rect, lines: string[], me: boolean): void {
  g.roundRect(r, me ? TAIL_ME : TAIL_THEM, { stroke: me ? G.strong : G.border, width: 1 });
  words(g, r, lines, me ? G.max : G.primary);
}

export function threadScreen(inbox: Inbox = { open: 0 }): Screen {
  const focusX = new Spring(0, springs.snappy);
  const focusW = new Spring(0, springs.snappy);
  const sent = new Tween(0, 620, ease.move);
  let choice = 0;
  let reply: number | null = null;
  let sentAt = 0;
  let chips: Rect[] = [];
  let offering = false;

  return {
    name: "Thread",

    onEnter() {
      choice = 0;
      reply = null;
      offering = false;
      sent.set(0);
      focusW.set(0);
    },

    onInput(event, app) {
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        if (reply !== null || !offering) return true;
        const next = choice + (event.type === "scroll-down" ? 1 : -1);
        if (next < 0 || next >= REPLIES.length) { focusX.nudge(next < 0 ? -300 : 300, app.now); return true; }
        choice = next;
        focusX.to(chips[next].x, app.now);
        focusW.to(chips[next].width, app.now);
        return true;
      }
      if (event.type === "tap") {
        if (reply === null && offering) { reply = choice; sentAt = app.now; sent.to(1, app.now); }
        return true;
      }
      return false;
    },

    render({ g, now, age }) {
      const chat = CHATS[inbox.open] ?? CHATS[0];
      chrome(g, chat.name, reply === null
        ? [{ gesture: "scroll-down", label: "NEXT REPLY" }, { gesture: "tap", label: "SEND" }, { gesture: "double-tap", label: "BACK" }]
        : [{ gesture: "double-tap", label: "BACK" }],
      { subtitle: chat.presence === "online" ? "online" : undefined });

      // ── What has already been said ──────────────────────────────────────
      let y = THREAD.y;
      HISTORY.forEach((message, i) => {
        const size = fit(g, message.text);
        const box = rect(message.me ? THREAD.x + THREAD.width - size.width : THREAD.x, y, size.width, size.height);
        appear(g, box, stagger(i, age, { delay: 150, each: 110, duration: 300 }), (layer) => bubble(layer, box, size.lines, message.me));
        y += size.height + 6;
      });

      // ── Typing… and then the message the typing turns into ──────────────
      const arriving = fit(g, INCOMING);
      const typing: MorphEnd = {
        rect: rect(THREAD.x, y, 46, 24), radius: TAIL_THEM,
        draw(layer, r) {
          for (let i = 0; i < 3; i++) {
            layer.circle(r.x + 13 + i * 10, r.y + r.height / 2, 2.4, { fill: Math.round(5 + 9 * wave(now - i * 160, 900)) });
          }
        }
      };
      const message: MorphEnd = {
        rect: rect(THREAD.x, y, arriving.width, arriving.height), radius: TAIL_THEM, fit: "crop",
        draw(layer, r) { words(layer, r, arriving.lines, G.primary); }
      };
      const shown = interval(age, 900, 1200, ease.outCubic);
      const becomes = interval(age, 2500, 3050, ease.move);
      if (age < 3600) requestFrame();          // this screen's own timeline, read off its age
      if (shown > 0) {
        appear(g, typing.rect, shown, (layer) => { morph(layer, becomes, typing, message, { container: { stroke: G.border } }); }, { effect: "rise" });
      }
      y += arriving.height + 6;

      // ── Quick replies, and the one that leaves to become a bubble ───────
      const offered = interval(age, 3200, 3500, ease.outCubic);
      const going = sent.valueAt(now);
      chips = [];
      let x = THREAD.x;
      for (const label of REPLIES) {
        const width = Math.ceil(g.measure(label, T.caption)) + 22;
        chips.push(rect(x, 232, width, 22));
        x += width + 8;
      }
      if (focusW.target === 0) { focusX.set(chips[0].x); focusW.set(chips[0].width); }
      offering = offered >= 1;

      chips.forEach((chip, i) => {
        if (i === reply) return;
        // The ones not chosen stand aside as the chosen one goes.
        appear(g, chip, offered * (1 - interval(going, 0, 0.4)), (layer) => {
          layer.roundRect(chip, 8, { stroke: i === choice && reply === null ? G.max : G.secondary, width: 1 });
          layer.text(REPLIES[i], chip.x + chip.width / 2, chip.y + 11, T.caption, i === choice && reply === null ? G.max : G.secondary, "center", "middle");
        }, { effect: "rise", distance: 6 });
      });
      if (offered >= 1 && reply === null) {
        g.roundRect({ x: focusX.valueAt(now) - 3, y: 229, width: focusW.valueAt(now) + 6, height: 28 }, 11, { stroke: G.max, width: 1.5 });
      }
      if (reply !== null) {
        const size = fit(g, REPLIES[reply]);
        const label = REPLIES[reply];
        const centred = (gray: number) => (layer: GlyphRaster, r: Rect): void => {
          layer.text(label, r.x + r.width / 2, r.y + r.height / 2, T.caption, gray, "center", "middle");
        };
        const landed = morph(g, going,
          { rect: chips[reply], radius: 8, draw: centred(G.max) },
          { rect: rect(THREAD.x + THREAD.width - size.width, y, size.width, size.height), radius: TAIL_ME, draw: centred(G.max) },
          { container: { stroke: G.strong } });
        // Once it has landed: a tick writes itself beside it.
        const delivered = stagger(0, now - sentAt, { delay: 650, duration: 450 });
        if (delivered > 0) {
          g.text("Delivered", landed.x - 22, landed.y + landed.height / 2, T.micro, fadeGray(G.tertiary, delivered), "right", "middle");
          iconDrawOn(g, "check", delivered, landed.x - 12, landed.y + landed.height / 2, 11, G.secondary);
        }
      }
    }
  };
}
