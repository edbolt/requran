// Fixed-spot FPS benchmark (TEXTURE-PLAN.md, Phase 0). Opens the game in Chrome with ?bench,
// lets src/game/bench.js visit each spot, and prints FPS per spot and variant.
//
//   node tools/bench.mjs [label]        (npm run bench)
//
// Env:
//   VARIANTS  comma list of URL params per run (default: high and low, textures on and off)
//             e.g. VARIANTS="q=high,q=high&tex=0"
//   HOUR      game hour (default 10; 20 for night)
//   W, H      viewport (default 1920×1080, device pixel ratio 1)
//   URL       a running server to use (default: starts vite on port 5199 if nothing answers)
//
// Chrome runs headed with vsync and the frame-rate limit off, so the numbers go past 60.
// Compare runs on the same machine only, with nothing heavy running in the background.
// Results are also saved in tools/.cache/bench/.
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const label = process.argv[2] || "run";
const VARIANTS = (process.env.VARIANTS || "q=high,q=high&tex=0,q=low,q=low&tex=0").split(",");
const HOUR = process.env.HOUR || 10;
const W = +(process.env.W || 1920), H = +(process.env.H || 1080);
let URL = process.env.URL || "http://localhost:5199/";

// a dev server, started here if none is running
let server = null;
const up = async () => { try { return (await fetch(URL)).ok; } catch { return false; } };
if (!(await up())) {
  console.log("starting vite on :5199");
  server = spawn(process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "--port", "5199", "--strictPort"], { cwd: root, stdio: "ignore" });
  URL = "http://localhost:5199/";
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: [
    `--window-size=${W + 40},${H + 160}`,
    "--disable-gpu-vsync",
    "--disable-frame-rate-limit",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
  ],
});

const runs = {};
try {
  for (const v of VARIANTS) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    page.on("pageerror", (e) => console.log("  [page error]", e.message));
    page.on("console", (m) => m.type() === "error" && console.log("  [page]", m.text()));
    process.stdout.write(`${v} … `);
    await page.goto(`${URL}?bench=${HOUR}&${v}`);
    await page.waitForFunction(() => window.__bench?.done, null, { timeout: 300000, polling: 1000 });
    const backend = await page.evaluate(() => document.querySelector("#backend")?.textContent || "");
    runs[v] = { backend, results: await page.evaluate(() => window.__bench.results) };
    console.log(backend.replace(/\n/g, " "));
    await page.close();
  }
} finally {
  await browser.close();
  server?.kill();
}

// table: one row per spot, FPS per variant, then the % change of each "&tex=0" pair
const spots = runs[VARIANTS[0]].results.map((r) => r.spot);
const pad = (s, n) => String(s).padEnd(n);
const pairs = VARIANTS.filter((v) => VARIANTS.includes(`${v}&tex=0`));
console.log("\nFPS (p95 frame ms)");
console.log([pad("spot", 10), ...VARIANTS.map((v) => pad(v, 20)), ...pairs.map((v) => pad(`tex cost ${v}`, 18))].join(""));
const avg = Object.fromEntries(VARIANTS.map((v) => [v, 0]));
for (const [i, s] of spots.entries()) {
  const row = [pad(s, 10)];
  for (const v of VARIANTS) {
    const r = runs[v].results[i];
    avg[v] += r.fps / spots.length;
    row.push(pad(`${r.fps} (${r.p95})`, 20));
  }
  for (const v of pairs) row.push(pad(`${(((runs[v].results[i].fps - runs[`${v}&tex=0`].results[i].fps) / runs[`${v}&tex=0`].results[i].fps) * 100).toFixed(1)}%`, 18));
  console.log(row.join(""));
}
console.log([pad("average", 10), ...VARIANTS.map((v) => pad(avg[v].toFixed(1), 20)), ...pairs.map((v) => pad(`${(((avg[v] - avg[`${v}&tex=0`]) / avg[`${v}&tex=0`]) * 100).toFixed(1)}%`, 18))].join(""));

const dir = join(here, ".cache", "bench");
mkdirSync(dir, { recursive: true });
const file = join(dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${label}.json`);
writeFileSync(file, JSON.stringify({ label, hour: HOUR, viewport: [W, H], runs }, null, 1));
console.log("\nsaved", file);
