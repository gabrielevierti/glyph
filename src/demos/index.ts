import type { Demo } from "./kit.js";
import { activityScreen } from "./activity.js";
import { capsuleScreen } from "./capsule.js";
import { launcherScreen, type AppTile } from "./launcher.js";
import { messagesScreen, threadScreen } from "./messages.js";
import { focusScreen } from "./focus.js";
import { musicScreen } from "./music.js";
import { routeScreen } from "./route.js";
import { weatherScreen } from "./weather.js";

export type { Beat, Demo } from "./kit.js";

const APPS: AppTile[] = [
  { name: "Weather", icon: "cloud-sun", status: "29° · Sunny" },
  { name: "Focus", icon: "timer", status: "No timer running" },
  { name: "Music", icon: "music", status: "Harbour Lights" },
  { name: "Route", icon: "navigation", status: "Home · 3.7 km" },
  { name: "Activity", icon: "activity", status: "8 420 steps" },
  { name: "Messages", icon: "message", status: "3 unread" }
];

/** Every app behind the launcher, each with its state made new. */
function apps() {
  const inbox = { open: 0 };
  return [weatherScreen(), focusScreen(), musicScreen(), routeScreen(), activityScreen(), messagesScreen(inbox), threadScreen(inbox)];
}

export const demos: Demo[] = [
  {
    id: "capsule",
    title: "Capsule",
    blurb: "One small shape at the top of the view that morphs into whatever is happening: nine components, one morph call.",
    create: () => [capsuleScreen()],
    length: 17000,
    script: [
      { at: 0, caption: "A weather pill. Nothing is moving, so nothing is being sent" },
      { at: 1600, caption: "A message arrives: the pill becomes the card" },
      { at: 5100, caption: "And the card becomes the pill again" },
      { at: 6200, input: "scroll-down" }, { at: 6200, caption: "Scroll: the same capsule, a different job" },
      { at: 7400, input: "tap" }, { at: 7400, caption: "Tap: it opens. The timer never stopped counting" },
      { at: 9400, input: "scroll-down" }, { at: 9400, caption: "Any shape can become any other" },
      { at: 10700, input: "tap" },
      { at: 12700, input: "scroll-down" },
      { at: 13900, input: "tap" }, { at: 13900, caption: "Each one draws only its contents; the morph draws the outline" },
      { at: 15700, input: "tap" }
    ]
  },
  {
    id: "home",
    title: "Home",
    blurb: "Spring-driven focus, staggered entrance, apps that open out of their tiles.",
    create: () => [launcherScreen(APPS), ...apps()],
    length: 13200,
    script: [
      { at: 0, caption: "Tiles arrive one after another" },
      { at: 1400, input: "scroll-down" }, { at: 1650, input: "scroll-down" }, { at: 1900, input: "scroll-down" },
      { at: 1400, caption: "The focus ring rides two springs" },
      { at: 3000, input: "tap" }, { at: 3000, caption: "Tap: the app grows out of its tile" },
      { at: 5300, input: "double-tap" }, { at: 5300, caption: "Double tap: it folds back in" },
      { at: 6500, input: "scroll-up" },
      { at: 7100, input: "tap" }, { at: 7100, caption: "Every app opens from where it lives" },
      { at: 8700, input: "tap" },
      { at: 10200, input: "double-tap" },
      { at: 11300, input: "scroll-up" }, { at: 11500, input: "scroll-up" }, { at: 11700, input: "scroll-up" },
      { at: 11700, caption: "Nothing that way: the ring leans on the edge and comes back" }
    ]
  },
  {
    id: "weather",
    title: "Weather",
    blurb: "One chart bending between three measurements and two time spans; a figure on wheels.",
    create: () => [weatherScreen()],
    length: 9500,
    script: [
      { at: 0, caption: "The figure counts up; the icon draws itself" },
      { at: 2200, input: "scroll-down" }, { at: 2200, caption: "Scroll: the line bends into the next series" },
      { at: 3900, input: "scroll-down" },
      { at: 5600, input: "tap" }, { at: 5600, caption: "Tap: 24 hours resample into 7 days" },
      { at: 7400, input: "scroll-up" },
      { at: 8300, input: "tap" }
    ]
  },
  {
    id: "focus",
    title: "Focus",
    blurb: "A picker wheel that becomes a ring that becomes a tick; seconds that roll; an icon that bends.",
    create: () => [focusScreen()],
    length: 19000,
    script: [
      { at: 0, caption: "A picker wheel on a spring" },
      { at: 900, input: "scroll-up" }, { at: 1300, input: "scroll-up" },
      { at: 2400, input: "tap" }, { at: 2400, caption: "Tap: the wheel morphs into a ring" },
      { at: 4200, caption: "Seconds roll; the ring empties" },
      { at: 6000, input: "tap" }, { at: 6000, caption: "Pause: the icon bends from one shape to the other" },
      { at: 7600, input: "tap" },
      { at: 9000, caption: "Seconds roll; the ring empties" },
      { at: 14100, caption: "Done: the ring closes and the tick draws itself" },
      { at: 16800, input: "tap" }, { at: 16800, caption: "And back to the wheel" }
    ]
  },
  {
    id: "music",
    title: "Music",
    blurb: "Play bends into pause; artwork is pushed out by the next cover; titles re-letter themselves.",
    create: () => [musicScreen()],
    length: 10500,
    script: [
      { at: 0, caption: "Paused" },
      { at: 900, input: "tap" }, { at: 900, caption: "Tap: play bends into pause, the levels rise" },
      { at: 3200, input: "scroll-down" }, { at: 3200, caption: "Scroll: the next cover pushes in, the title re-letters" },
      { at: 5400, input: "scroll-down" },
      { at: 7400, input: "scroll-up" },
      { at: 9000, input: "tap" }, { at: 9000, caption: "Pause: the levels sink rather than stop" }
    ]
  },
  {
    id: "route",
    title: "Route",
    blurb: "An arrow that bends from one turn into the next, a path that knows how far along it you are, a map that opens out.",
    create: () => [routeScreen()],
    length: 14000,
    script: [
      { at: 0, caption: "The distance clicks down; the marker rides the path" },
      { at: 1800, input: "scroll-down" }, { at: 1800, caption: "Skip ahead: at the turn, the arrow bends into the next one" },
      { at: 4600, input: "scroll-down" },
      { at: 7200, input: "tap" }, { at: 7200, caption: "Tap: the map opens out of its corner, zooming out as it goes" },
      { at: 9200, input: "scroll-down" }, { at: 9200, caption: "The same path, redrawn sharp at every size" },
      { at: 12200, input: "tap" }, { at: 12200, caption: "And folds back to follow you" }
    ]
  },
  {
    id: "activity",
    title: "Activity",
    blurb: "Rings on springs, counts on wheels, bars that grow in one after another.",
    create: () => [activityScreen()],
    length: 8500,
    script: [
      { at: 0, caption: "Rings spring up; counts roll; bars grow in turn" },
      { at: 2400, input: "scroll-up" }, { at: 2400, caption: "Another day: every figure heads for its new value" },
      { at: 3900, input: "scroll-up" },
      { at: 5400, input: "scroll-up" },
      { at: 6900, input: "tap" }, { at: 6900, caption: "Back to today" }
    ]
  },
  {
    id: "messages",
    title: "Messages",
    blurb: "A typing pill that becomes the message; a quick reply that travels up to become a bubble.",
    create: () => { const inbox = { open: 0 }; return [messagesScreen(inbox), threadScreen(inbox)]; },
    length: 12500,
    script: [
      { at: 0, caption: "Rows slide in; the highlight is one bar on a spring" },
      { at: 1300, input: "scroll-down" }, { at: 1700, input: "scroll-up" },
      { at: 2600, input: "tap" }, { at: 2600, caption: "Tap: the thread covers the list" },
      { at: 5000, caption: "The typing pill becomes the message it was typing" },
      { at: 7000, input: "scroll-down" }, { at: 7000, caption: "Pick a quick reply" },
      { at: 8000, input: "tap" }, { at: 8000, caption: "It travels up and settles into a bubble" },
      { at: 10600, input: "double-tap" }, { at: 10600, caption: "Double tap: back" }
    ]
  }
];
