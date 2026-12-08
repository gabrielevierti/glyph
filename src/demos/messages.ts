import { TILE_NONE, Tween, ease, nativeColumns, nativeReveal, nativeTab, nativeWidth, nativeWrap, requestFrameAt, textSlot } from "../glyph/index.js";
import type { Screen, TextSlot } from "../glyph/index.js";
import { FOOT, HEAD, WIDTH, chrome } from "./kit.js";

/**
 * Messages — an inbox and a conversation, with no image containers at all.
 *
 * The inbox is three text containers. Moving the highlight is two updates:
 * one row goes dim, the next goes bright.
 *
 * The conversation is a page of bubbles, and each bubble is a text container
 * with a box round it — the glasses draw the box. A container cannot be added
 * to a page, so when a message arrives the page is built again, with one more
 * bubble in it (`app.relayout()`): one call, every word in place when it
 * lands. The dots that say someone is typing are three characters, changed
 * a few times a second, and the message that follows them types itself into
 * its bubble (`nativeReveal`) — fifteen characters' worth of updates a second.
 */

interface Message { mine: boolean; text: string; }
interface Thread { name: string; time: string; preview: string; messages: Message[]; incoming?: string; }

const REPLIES = ["On my way", "Give me ten", "Call you later"];

function threads(): Thread[] {
  return [
    {
      name: "Ines Duarte", time: "14:28", preview: "Are you close? We have the table",
      messages: [{ mine: false, text: "Are you close? We have the table" }, { mine: true, text: "Just leaving the office" }],
      incoming: "No rush. I ordered for you"
    },
    {
      name: "Tom Okafor", time: "13:55", preview: "Sent you the drawings",
      messages: [{ mine: true, text: "Did the drawings go out?" }, { mine: false, text: "Sent you the drawings" }]
    },
    {
      name: "Studio", time: "Mon", preview: "Friday is moved to 10:00",
      messages: [{ mine: false, text: "Friday is moved to 10:00" }]
    }
  ];
}

export interface Inbox { open: number; threads?: Thread[]; }

const all = (inbox: Inbox): Thread[] => (inbox.threads ??= threads());

export function messagesScreen(inbox: Inbox): Screen {
  let focused = 0;
  const rows = [0, 1, 2].map((i) => textSlot(`row${i}`, 24, 44 + i * 62, WIDTH, 2));

  return {
    name: "Messages",
    layout: TILE_NONE,
    text: [...rows, HEAD, FOOT],

    onInput(event, app) {
      const list = all(inbox);
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        focused = Math.min(list.length - 1, Math.max(0, focused + (event.type === "scroll-down" ? 1 : -1)));
        return true;
      }
      if (event.type === "tap") {
        inbox.open = focused;
        app.push("Thread", { transition: { kind: "cover", duration: 280 } });
        return true;
      }
      return false;
    },

    render({ say }) {
      const list = all(inbox);
      chrome(say, "Messages", `${list.length} conversations`, "↓ Next", "↑ Previous", "Tap: open", "Double tap: back");
      list.forEach((thread, i) => {
        const on = i === focused;
        const name = `${on ? "●" : "○"} ${thread.name}`;
        say(`row${i}`, `${nativeTab(name, WIDTH - nativeWidth(thread.time) - 6)}${thread.time}\n      ${thread.preview}`, on ? 4 : 1);
      });
    }
  };
}

const BUBBLE = { border: 1, radius: 10, padding: 6 } as const;
const INSET = BUBBLE.border + BUBBLE.padding;
const WIDEST = 340;

export function threadScreen(inbox: Inbox): Screen {
  let enteredAt = 0;
  let arrived = false;
  let choice = 0;
  let sent = false;
  // How much of the newest message has been typed out, 0 to 1.
  const typed = new Tween(1, 520, ease.linear);

  const thread = (): Thread => all(inbox)[inbox.open] ?? all(inbox)[0];

  /** The bubbles that fit, newest last, each as wide as its words. */
  const bubbles = (): Array<{ slot: TextSlot; message: Message }> => {
    const picked: Array<{ message: Message; width: number; height: number }> = [];
    let used = 0;
    for (const message of [...thread().messages].reverse()) {
      const lines = nativeWrap(message.text, WIDEST - 2 * INSET);
      const height = lines.length * 27 + 2 * INSET;
      if (used + height > 142 || picked.length === 3) break;
      used += height + 6;
      picked.unshift({ message, width: Math.min(WIDEST, Math.max(...lines.map(nativeWidth)) + 2 * INSET + 6), height });
    }
    let y = 40;
    return picked.map((b, i) => {
      const slot: TextSlot = {
        name: `bubble${i}`, x: b.message.mine ? 24 + WIDTH - b.width : 24, y, width: b.width, height: b.height,
        ...BUBBLE, borderColor: b.message.mine ? 15 : 7
      };
      y += b.height + 6;
      return { slot, message: b.message };
    });
  };

  return {
    name: "Thread",
    layout: TILE_NONE,
    // Read again whenever the screen is laid out — which is what `relayout()` asks for.
    get text(): TextSlot[] {
      return [...bubbles().map((b) => b.slot), textSlot("typing", 24, 190, 300), textSlot("replies", 24, 222, WIDTH), HEAD, FOOT];
    },

    onEnter(app) { enteredAt = app.now; arrived = thread().incoming === undefined; choice = 0; sent = false; typed.set(1); },

    onInput(event, app) {
      if (event.type === "scroll-down" || event.type === "scroll-up") {
        if (!sent) choice = (choice + (event.type === "scroll-down" ? 1 : -1) + REPLIES.length) % REPLIES.length;
        return true;
      }
      if (event.type === "tap") {
        if (sent) return true;
        // A new bubble is a new container, so the page is built again.
        thread().messages.push({ mine: true, text: REPLIES[choice] });
        thread().preview = `You: ${REPLIES[choice]}`;
        sent = true;
        app.relayout();
        return true;
      }
      return false;
    },

    render({ now, say, app }) {
      const t = thread();
      const waiting = !arrived && t.incoming !== undefined;
      const age = now - enteredAt;
      if (waiting && age >= 2600) {
        t.messages.push({ mine: false, text: t.incoming as string });
        t.preview = t.incoming as string;
        t.incoming = undefined;
        arrived = true;
        typed.set(0).to(1, now);
        // One more bubble is one more container: the page is built again, and
        // what is said below goes with it.
        app.relayout();
      }
      const typing = !arrived && t.incoming !== undefined;
      // Nothing here moves between one beat of the dots and the next, so the
      // screen says when the next one is and is left alone until then.
      if (typing) requestFrameAt(enteredAt + Math.min(2600, age < 900 ? 900 : (Math.floor(age / 300) + 1) * 300));

      chrome(say, t.name, sent ? "Sent" : "", sent ? "" : "↓↑ Reply", sent ? "" : "Tap: send", "Double tap: back");
      // The newest message types itself into its bubble; the rest are simply there.
      const shown = bubbles();
      shown.forEach((b, i) => {
        const newest = i === shown.length - 1 && !b.message.mine;
        say(b.slot.name, newest ? nativeReveal(b.message.text, typed.valueAt(now)) : b.message.text, b.message.mine ? 4 : 3);
      });

      // Someone is typing: three dots, one of them lit, moving along.
      const beat = Math.floor(age / 300) % 3;
      say("typing", typing && age >= 900 ? [0, 1, 2].map((i) => (i === beat ? "●" : "○")).join(" ") : "", 2);
      say("replies", sent ? "" : nativeColumns(REPLIES.flatMap((reply, i) => [
        [i * 176, i === choice ? "▶" : ""] as const, [i * 176 + 26, reply] as const
      ])), 2);
    }
  };
}
