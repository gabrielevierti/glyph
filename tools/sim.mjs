/**
 * Drives the official Even Hub simulator.
 *
 * The simulator is Even's own program: it runs the page in the same web view
 * the phone app does, behind the real SDK bridge, and draws the glasses with
 * the firmware's rules and the firmware's font. Since 0.9 it has an
 * automation port — screenshots of the glasses, the page's console, touches —
 * which is what makes it something a script can check Glyph against.
 *
 * `withSimulator` starts a dev server and the simulator pointed at one of its
 * pages, hands you the controls, and tidies up. It resolves to null, having
 * said why, where the simulator cannot run: no binary for this platform, or
 * no display and no `xvfb-run` to stand in for one.
 */
import { createServer } from "vite";
import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { decodePng } from "./png.mjs";

const require = createRequire(import.meta.url);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The alpha the simulator draws each gray level at. From 9 up it draws them all the same. */
export const SIM_ALPHA = [0, 96, 131, 157, 179, 197, 214, 230, 244, 255];

/** The gray level a screenshot's alpha stands for — as far as it can be told: 9 means "9 or more". */
export function levelOfAlpha(alpha) {
  let best = 0;
  for (let level = 1; level < SIM_ALPHA.length; level++) {
    if (Math.abs(SIM_ALPHA[level] - alpha) < Math.abs(SIM_ALPHA[best] - alpha)) best = level;
  }
  return best;
}

function simulatorBinary() {
  const name = process.platform === "win32" ? "evenhub-simulator.exe" : "evenhub-simulator";
  try {
    return require.resolve(`@evenrealities/sim-${process.platform}-${process.arch}/bin/${name}`);
  } catch {
    return null;
  }
}

/**
 * Run `use` with the simulator showing `path` (a page of this project, such
 * as `tests/sim.html?demo=home`).
 *
 *   await withSimulator("tests/sim.html", async (sim) => {
 *     await sim.waitFor((line) => line.startsWith("READY"));
 *     const picture = await sim.screenshot();        // { width, height, levels }
 *     await sim.input("down");                       // up, down, click, double_click
 *   });
 */
export async function withSimulator(path, use, { port = 5211, automationPort = 9899, startupMs = 30000 } = {}) {
  const binary = simulatorBinary();
  if (!binary) { console.log(`skipped: no Even Hub simulator for ${process.platform}-${process.arch} is installed.`); return null; }
  const headless = process.platform === "linux" && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY;
  if (headless && spawnSync("xvfb-run", ["--help"], { stdio: "ignore" }).error) {
    console.log("skipped: there is no display here, and no xvfb-run to stand in for one.");
    return null;
  }

  const server = await createServer({ server: { port, strictPort: true }, logLevel: "silent" });
  await server.listen();
  const args = [`http://localhost:${port}/${path}`, "--automation-port", String(automationPort), "--no-glow"];
  const child = headless
    ? spawn("xvfb-run", ["-a", "-s", "-screen 0 1600x1000x24", binary, ...args], { stdio: "ignore" })
    : spawn(binary, args, { stdio: "ignore" });
  let exited = false;
  child.on("exit", () => { exited = true; });
  const api = (route, init) => fetch(`http://127.0.0.1:${automationPort}${route}`, init);

  const stop = async () => {
    child.kill("SIGTERM");
    // Under xvfb-run the simulator is a grandchild; make sure it goes too.
    if (headless) spawnSync("pkill", ["-f", `automation-port ${automationPort}`], { stdio: "ignore" });
    await server.close();
  };

  try {
    let up = false;
    for (const deadline = Date.now() + startupMs; Date.now() < deadline && !exited;) {
      try { if ((await (await api("/api/ping")).text()).includes("pong")) { up = true; break; } } catch { /* not yet */ }
      await sleep(400);
    }
    if (!up) { console.log("skipped: the Even Hub simulator did not start (it needs WebKitGTK 4.1 on Linux)."); return null; }

    let since = -1;
    const seen = [];
    const poll = async () => {
      try {
        const body = await (await api(`/api/console${since >= 0 ? `?since_id=${since}` : ""}`)).json();
        for (const entry of body.entries ?? []) { since = Math.max(since, entry.id); seen.push({ level: entry.level, message: String(entry.message) }); }
      } catch { /* the page may be reloading */ }
    };
    const sim = {
      /** Every console line the page has written so far: `{ level, message }`. */
      lines: seen,
      /** Wait for a console line that `test` accepts, and return it. Lines are handed out once each. */
      async waitFor(test, timeoutMs = 30000) {
        let from = sim.cursor ?? 0;
        for (const deadline = Date.now() + timeoutMs; Date.now() < deadline;) {
          await poll();
          for (; from < seen.length; from++) {
            if (test(seen[from].message, seen[from])) { sim.cursor = from + 1; return seen[from].message; }
          }
          sim.cursor = from;
          await sleep(100);
        }
        throw new Error("the page did not say what was waited for in time");
      },
      /** The glasses as the simulator is drawing them: gray levels, one a pixel (9 stands for 9 to 15). */
      async screenshot() {
        const png = Buffer.from(await (await api("/api/screenshot/glasses")).arrayBuffer());
        const { width, height, channels, data } = decodePng(png);
        const levels = new Uint8Array(width * height);
        for (let i = 0; i < levels.length; i++) levels[i] = levelOfAlpha(data[i * channels + channels - 1]);
        return { width, height, levels, png };
      },
      /** Touch the temple: `up`, `down`, `click` or `double_click`. */
      async input(action) {
        await api("/api/input", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
      },
      sleep
    };
    return await use(sim);
  } finally {
    await stop();
  }
}
