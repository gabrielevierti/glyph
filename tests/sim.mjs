/**
 * Glyph against the official Even Hub simulator.
 *
 *   npm run test:sim
 *   npm run test:sim -- home messages        some of the demos
 *   npm run test:sim -- --keep out/          keep the screenshots
 *
 * Everything else in the test suite runs against `SimulatedGlasses`, which is
 * Glyph's own idea of what the glasses do. This runs the demos in Even's
 * simulator instead — the real SDK bridge, Even's rules, the firmware's font —
 * touches the temple through its automation port, and after each step checks
 * a screenshot of the glasses against what Glyph believes it sent:
 *
 *   - nothing is lit outside the containers the page was built with;
 *   - every image container shows exactly the tile it was sent;
 *   - every text container that was told something has ink in it, at the
 *     brightness asked for, no wider than Glyph measured it and on no more
 *     lines than Glyph wrapped it to — so the metrics in `native.ts` hold;
 *   - every box the glasses were asked to draw is there;
 *   - no update was refused.
 *
 * It skips, and says so, where the simulator cannot run. The simulator has no
 * link delays: this checks what arrives, not when.
 */
import fs from "node:fs";
import path from "node:path";
import { withSimulator } from "../tools/sim.mjs";

const args = process.argv.slice(2);
const keepAt = args.indexOf("--keep");
const keep = keepAt >= 0 ? args[keepAt + 1] : null;
const demos = args.filter((arg, i) => !arg.startsWith("--") && i !== keepAt + 1 - (keepAt < 0 ? 1e9 : 0));
if (keep) fs.mkdirSync(keep, { recursive: true });

const failures = [];
let checked = 0;

function check(state, shot) {
  const { width, levels } = shot;
  const at = (x, y) => levels[y * width + x];
  const problems = [];
  const cap = (level) => Math.min(9, level);

  // What each pixel should be, as far as images go; and who owns it.
  const expected = new Uint8Array(levels.length);
  const owner = new Uint8Array(levels.length);          // 1 image, 2 text
  for (const tile of [...state.tiles].sort((a, b) => a.z - b.z)) {
    const packed = Buffer.from(tile.pixels, "base64");
    for (let row = 0, p = 0; row < tile.height; row++) {
      for (let col = 0; col < tile.width; col += 2, p++) {
        const i = (tile.y + row) * width + tile.x + col;
        expected[i] = packed[p] >> 4; expected[i + 1] = packed[p] & 15;
        owner[i] = 1; owner[i + 1] = 1;
      }
    }
  }
  for (const slot of [...state.slots, ...(state.list ? [state.list] : [])]) {
    for (let row = 0; row < slot.height; row++) owner.fill(2, (slot.y + row) * width + slot.x, (slot.y + row) * width + slot.x + slot.width);
  }

  let outside = 0, wrong = 0;
  const box = { x0: width, y0: 1e9, x1: -1, y1: -1 };
  for (let i = 0; i < levels.length; i++) {
    if (owner[i] === 0 && levels[i] !== 0) outside++;
    else if (owner[i] === 1 && levels[i] !== cap(expected[i])) {
      wrong++;
      const x = i % width, y = (i / width) | 0;
      box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
    }
  }
  if (outside > 0) problems.push(`${outside} lit pixels outside every container`);
  if (wrong > 0) problems.push(`${wrong} image pixels are not what was sent (within ${box.x0},${box.y0} – ${box.x1},${box.y1})`);

  for (const slot of state.slots) {
    const inner = slot.inner;
    const overPicture = state.tiles.some((t) => t.x < slot.x + slot.width && t.x + t.width > slot.x && t.y < slot.y + slot.height && t.y + t.height > slot.y);
    if (slot.border > 0) {
      const edge = at(slot.x, slot.y + (slot.height >> 1));
      if (edge !== cap(slot.borderColor)) problems.push(`slot "${slot.name}": no box where one was asked for (level ${edge}, wanted ${cap(slot.borderColor)})`);
    }
    if (overPicture) continue;
    let right = -1, bottom = -1, brightest = 0, ink = 0;
    for (let y = inner.y; y < inner.y + inner.height; y++) {
      for (let x = inner.x; x < inner.x + inner.width; x++) {
        const level = at(x, y);
        if (level === 0) continue;
        ink++;
        if (x > right) right = x;
        if (y > bottom) bottom = y;
        if (level > brightest) brightest = level;
      }
    }
    const blank = slot.content.trim() === "";
    if (blank && ink > 0) problems.push(`slot "${slot.name}" should be empty and has ${ink} lit pixels`);
    if (blank) continue;
    if (ink === 0) { problems.push(`slot "${slot.name}" was told "${slot.content.slice(0, 24)}" and shows nothing`); continue; }
    if (brightest !== cap(slot.level)) problems.push(`slot "${slot.name}": brightest level ${brightest}, wanted ${cap(slot.level)}`);
    if (slot.mark) {
      // The mark the glasses draw beside a text they can scroll: there, and nowhere else in its column.
      const { x, top, bottom, level } = slot.mark;
      const lit = [];
      for (let y = slot.y; y < slot.y + slot.height; y++) if (at(x, y) === level) lit.push(y);
      if (lit.length === 0) problems.push(`slot "${slot.name}": no scroll mark where Glyph expects one (x ${x}, rows ${top}–${bottom})`);
      else if (Math.abs(lit[0] - top) > 2 || Math.abs(lit[lit.length - 1] - bottom) > 2) {
        problems.push(`slot "${slot.name}": scroll mark at rows ${lit[0]}–${lit[lit.length - 1]}, expected ${top}–${bottom}`);
      }
    }
    // What shows of a text that scrolls is a window on it, not the whole of it.
    if (slot.scroll) continue;
    const widest = right - inner.x + 1;
    if (Math.abs(widest - slot.widest) > 6) problems.push(`slot "${slot.name}": text is ${widest} px wide, measured as ${slot.widest}`);
    const lines = Math.ceil((bottom - inner.y + 1) / 27);
    if (lines !== slot.lines) problems.push(`slot "${slot.name}": text is on ${lines} lines, wrapped to ${slot.lines}`);
  }
  if (state.list) {
    const list = state.list;
    if (list.rows.length === 0) problems.push(`list "${list.name}": no row is expected to be showing`);
    for (const row of list.rows) {
      let brightest = 0;
      // The words of a row: inside its box, clear of the box's own line.
      for (let y = row.top + 3; y < row.top + 37; y++) {
        for (let x = list.inner.x + 8; x < list.inner.x + list.inner.width - 8; x++) if (at(x, y) > brightest) brightest = at(x, y);
      }
      if (brightest !== cap(row.level)) {
        problems.push(`list "${list.name}": row ${row.index} at ${row.top} is at level ${brightest}, expected ${cap(row.level)}${row.index === list.focus ? " — it should be the one in focus" : ""}`);
      }
      // The box round the row in focus: its top edge is the row's first line of pixels.
      const edge = at(list.inner.x + 24, row.top);
      if ((row.index === list.focus) !== (edge >= 9)) problems.push(`list "${list.name}": row ${row.index} ${edge >= 9 ? "has" : "lacks"} a focus box`);
    }
  }
  return problems;
}

const page = `tests/sim.html${demos.length ? `?demos=${demos.join(",")}` : ""}`;
const ran = await withSimulator(page, async (sim) => {
  let state = null;
  for (;;) {
    const line = await sim.waitFor((message) => message.startsWith("GLYPH ") || message.startsWith("[uncaught]"), 60000);
    if (!line.startsWith("GLYPH ")) { failures.push(line); continue; }
    const [verb, ...rest] = line.slice(6).split(" ");
    const body = rest.join(" ");
    if (verb === "DONE") break;
    if (verb === "BEGIN") console.log(`\n${body}`);
    else if (verb === "FAIL") { failures.push(body); console.log(`  ✗ ${body}`); }
    else if (verb === "INPUT") { await sim.sleep(120); await sim.input(body); }
    else if (verb === "STATE") state = JSON.parse(body);
    else if (verb === "SHOT") {
      await sim.sleep(350);
      const shot = await sim.screenshot();
      if (keep) fs.writeFileSync(path.join(keep, `${body}.png`), shot.png);
      const problems = state ? check(state, shot) : ["no state came before the screenshot"];
      checked++;
      const text = state.slots.filter((slot) => slot.content.trim() !== "").length;
      console.log(`  ${problems.length ? "✗" : "✓"} ${body.padEnd(22)} ${state.screen.padEnd(10)} ${state.tiles.length} images, ${text} texts${state.list ? `, a list with row ${state.list.focus} in focus` : ""}`);
      for (const problem of problems) { failures.push(`${body}: ${problem}`); console.log(`      ${problem}`); }
    } else if (verb === "END") {
      const stats = JSON.parse(body.slice(body.indexOf("{")));
      console.log(`  sent ${stats.sent} images, ${stats.texts} text updates, rebuilt ${stats.rebuilds} pages; ${stats.failed} refused`);
      if (stats.failed > 0) failures.push(`${body.split(" ")[0]}: ${stats.failed} updates were refused`);
    }
  }
  return true;
});

if (ran === null) process.exit(0);
console.log(failures.length === 0
  ? `\n${checked} screenshots of the official simulator agree with what Glyph sent.`
  : `\n${failures.length} problems in ${checked} screenshots.`);
process.exit(failures.length === 0 ? 0 : 1);
