import type { Demo } from "./kit.js";
import { activityScreen } from "./activity.js";
import { capsuleScreen } from "./capsule.js";
import { launcherScreen, type AppTile } from "./launcher.js";
import { messagesScreen, threadScreen, type Inbox } from "./messages.js";
import { focusScreen } from "./focus.js";
import { musicScreen } from "./music.js";
import { noteScreen, notesScreen, type Shelf } from "./notes.js";
import { routeScreen } from "./route.js";
import { weatherScreen } from "./weather.js";

export type { Beat, Demo } from "./kit.js";

const APPS: AppTile[] = [
  { name: "Weather", status: "29° Sunny" },
  { name: "Focus", status: "Ready" },
  { name: "Music", status: "Paused" },
  { name: "Route", status: "1.9 km" },
  { name: "Activity", status: "8 420 steps" },
  { name: "Messages", status: "3 chats" }
];

/** Every app behind the launcher, each with its state made new. */
function apps() {
  const inbox: Inbox = { open: 0 };
  return [weatherScreen(), focusScreen(), musicScreen(), routeScreen(), activityScreen(), messagesScreen(inbox), threadScreen(inbox)];
}

/**
 * The demos, each with a storyboard: what to touch and when, and what to say
 * about it under the picture. The same storyboard drives autoplay in the
 * preview, the films, and the tests that hold each demo to a time budget on
 * the simulated link.
 */
export const demos: Demo[] = [
  {
    id: "home",
    title: "Home",
    blurb: "A launcher with nothing drawn: seven text containers, and a focus that moves in a tenth of a second.",
    create: () => [launcherScreen(APPS), ...apps()],
    length: 15000,
    script: [
      { at: 0, caption: "Seven text containers. The page arrives whole, in one call" },
      { at: 1500, input: "scroll-down" }, { at: 1500, caption: "Moving the focus is two text updates" },
      { at: 2100, input: "scroll-down" },
      { at: 2900, input: "scroll-up" }, { at: 3500, input: "scroll-up" },
      { at: 4600, input: "tap" }, { at: 4600, caption: "Tap: a new page. Its words come with it; its one picture follows" },
      { at: 6300, input: "scroll-down" }, { at: 6300, caption: "The chart is text too, so it can move" },
      { at: 7800, input: "double-tap" }, { at: 7800, caption: "Double tap: back" },
      { at: 8800, input: "scroll-down" }, { at: 9400, input: "scroll-down" },
      { at: 10300, input: "tap" }, { at: 10300, caption: "Every app is a page of its own" },
      { at: 11600, input: "tap" },
      { at: 13800, input: "double-tap" }
    ]
  },
  {
    id: "weather",
    title: "Weather",
    blurb: "One picture, sent once — and a chart made of characters, which bends from one series into the next on the glasses.",
    create: () => [weatherScreen()],
    length: 11000,
    script: [
      { at: 0, caption: "Words and chart arrive with the page; the picture a moment later" },
      { at: 2000, input: "scroll-down" }, { at: 2000, caption: "Scroll: the columns slide to the next measurement" },
      { at: 3800, input: "scroll-down" },
      { at: 5600, input: "tap" }, { at: 5600, caption: "Tap: twenty-four hours become seven days" },
      { at: 7400, input: "scroll-up" },
      { at: 8800, input: "tap" }, { at: 8800, caption: "None of this sent an image" }
    ]
  },
  {
    id: "focus",
    title: "Focus",
    blurb: "A timer with no pictures: big digits made of block characters, which roll when you choose and land on the second.",
    create: () => [focusScreen()],
    length: 19500,
    script: [
      { at: 0, caption: "Big digits, and not a pixel drawn: they are block characters" },
      { at: 1200, input: "scroll-down" }, { at: 1200, caption: "So they can roll — and the glasses see the steps" },
      { at: 2100, input: "scroll-up" },
      { at: 3000, input: "scroll-up" },
      { at: 4000, input: "tap" }, { at: 4000, caption: "Tap: start. A second is one text update, sent to land on the second" },
      { at: 7400, input: "tap" }, { at: 7400, caption: "Pause" },
      { at: 9000, input: "tap" }, { at: 9000, caption: "And on. The bar is text too, so it drains smoothly" },
      { at: 15600, caption: "Done" },
      { at: 17800, input: "tap" }, { at: 17800, caption: "Tap: again" }
    ]
  },
  {
    id: "music",
    title: "Music",
    blurb: "A cover in flat grays and a button; levels and position are text, and keep moving.",
    create: () => [musicScreen()],
    length: 12500,
    script: [
      { at: 0, caption: "Paused. Two small pictures; the rest is text" },
      { at: 1400, input: "tap" }, { at: 1400, caption: "Tap: play. The levels are characters, sent ten times a second" },
      { at: 4600, input: "scroll-down" }, { at: 4600, caption: "Scroll: the words change at once, the cover a moment after" },
      { at: 6800, input: "scroll-down" },
      { at: 8800, input: "scroll-up" },
      { at: 10600, input: "tap" }, { at: 10600, caption: "Pause: the levels sink rather than stop" }
    ]
  },
  {
    id: "route",
    title: "Route",
    blurb: "One drawn arrow that bends into the next turn; a distance that counts down in words.",
    create: () => [routeScreen()],
    length: 16500,
    script: [
      { at: 0, caption: "The distance counts down in words: 65 ms an update" },
      { at: 2200, input: "scroll-down" }, { at: 2200, caption: "At a turn the arrow becomes the next one: a single update" },
      { at: 4400, input: "scroll-down" },
      { at: 6400, input: "tap" }, { at: 6400, caption: "Tap: the same square shows the whole route" },
      { at: 8400, input: "scroll-down" },
      { at: 10000, input: "scroll-down" },
      { at: 11400, input: "tap" }, { at: 11400, caption: "And the arrow again" },
      { at: 12600, input: "scroll-down" },
      { at: 14000, input: "scroll-down" }, { at: 14000, caption: "Arrived. Nothing is moving, so nothing is being sent" }
    ]
  },
  {
    id: "activity",
    title: "Activity",
    blurb: "Three bars in one text container, moving together; a ring that gets there in a pose or two.",
    create: () => [activityScreen()],
    length: 10500,
    script: [
      { at: 0, caption: "The bars are one text container: all three move in one update" },
      { at: 2600, input: "scroll-up" }, { at: 2600, caption: "Another day: every figure heads for its new value" },
      { at: 4400, input: "scroll-up" },
      { at: 6200, input: "scroll-up" },
      { at: 8200, input: "tap" }, { at: 8200, caption: "Back to today" }
    ]
  },
  {
    id: "messages",
    title: "Messages",
    blurb: "An inbox and a conversation with no image containers at all; a new message is a new page.",
    create: () => { const inbox: Inbox = { open: 0 }; return [messagesScreen(inbox), threadScreen(inbox)]; },
    length: 14500,
    script: [
      { at: 0, caption: "Three text containers. The highlight is which one is bright" },
      { at: 1400, input: "scroll-down" }, { at: 2100, input: "scroll-up" },
      { at: 3200, input: "tap" }, { at: 3200, caption: "Tap: a page of bubbles. The glasses draw the boxes" },
      { at: 4300, caption: "Someone is typing: three characters, changed a few times a second" },
      { at: 6000, caption: "A message arrives: the page is built again, with one more bubble" },
      { at: 8000, input: "scroll-down" }, { at: 8000, caption: "Pick a reply" },
      { at: 8800, input: "scroll-down" },
      { at: 10000, input: "tap" }, { at: 10000, caption: "Send: one more page" },
      { at: 12600, input: "double-tap" }, { at: 12600, caption: "Double tap: back" }
    ]
  },
  {
    id: "notes",
    title: "Notes",
    blurb: "A list and a long text that the glasses move themselves: a swipe is answered on the glasses, and nothing is sent.",
    create: () => { const shelf: Shelf = { open: -1 }; return [notesScreen(shelf), noteScreen(shelf)]; },
    length: 16500,
    script: [
      { at: 0, caption: "A list the glasses draw. Its focus is theirs to move" },
      { at: 1300, input: "scroll-down" }, { at: 1300, caption: "Swipe: the focus moves on the glasses. Nothing crosses the link" },
      { at: 1600, input: "scroll-down" }, { at: 1900, input: "scroll-down" }, { at: 2200, input: "scroll-down" },
      { at: 2800, input: "scroll-up" }, { at: 3100, input: "scroll-up" }, { at: 3400, input: "scroll-up" },
      { at: 4200, input: "tap" }, { at: 4200, caption: "Tap: now the app hears which row, and says what is in it" },
      { at: 5700, input: "tap" }, { at: 5700, caption: "Again: the whole note, in a slot the glasses scroll" },
      { at: 7000, input: "scroll-down" }, { at: 7000, caption: "A swipe is a line, moved by the glasses the moment it is made" },
      { at: 7250, input: "scroll-down" }, { at: 7500, input: "scroll-down" }, { at: 7750, input: "scroll-down" },
      { at: 8000, input: "scroll-down" }, { at: 8250, input: "scroll-down" },
      { at: 8900, input: "scroll-up" }, { at: 9150, input: "scroll-up" }, { at: 9400, input: "scroll-up" },
      { at: 10000, input: "scroll-down" }, { at: 10250, input: "scroll-down" }, { at: 10500, input: "scroll-down" },
      { at: 11500, input: "scroll-down" }, { at: 11500, caption: "Past the end the swipe is the app's: the next note, in one text update" },
      { at: 12900, input: "scroll-down" }, { at: 13150, input: "scroll-down" },
      { at: 14400, input: "double-tap" }, { at: 14400, caption: "Double tap: back" }
    ]
  },
  {
    id: "capsule",
    title: "Capsule",
    blurb: "One drawn shape that becomes whatever is happening, with words that wait for it.",
    create: () => [capsuleScreen()],
    length: 17500,
    script: [
      { at: 0, caption: "A pill: an outline and an icon, a few hundred bytes" },
      { at: 1600, caption: "A message arrives: the shape first, then its words" },
      { at: 5200, caption: "And back" },
      { at: 6600, input: "scroll-down" }, { at: 6600, caption: "Scroll: the same capsule, a different job" },
      { at: 8000, input: "tap" }, { at: 8000, caption: "Tap: it opens. The bar inside is text" },
      { at: 10400, input: "scroll-down" }, { at: 10400, caption: "Any state to any other" },
      { at: 11800, input: "tap" }, { at: 11800, caption: "Levels, moving, inside a drawn card" },
      { at: 14600, input: "tap" },
      { at: 15800, input: "scroll-down" }
    ]
  }
];
