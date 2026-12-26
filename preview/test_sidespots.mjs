// The places of the side work on the real land (wave 8 review: people in the river, the camera against a wall, a hero
// inside a house): every loc_ the 36 side missions use (game/missions/side_*.json) and the five side jobs' spots, each
// stood on in the page, checked and pictured:
//   water   not in the river (the water deeper than 0.3 m there)
//   roof    not under a roof or a wall top (the top surface more than 1.2 m over the ground)
//   free    room to stand (the page's free-spot search does not move him more than 0.8 m)
//   room    room for the camera: at least 5 of 8 ways open for 5 m (not a lane end or a door)
// A place that fails gets the nearest place within 40 m that passes (metres east, north): the fix for
// game/world/locations.json.  A picture of each place: preview/out/sidespots/<loc>.jpg.
//   node preview/test_sidespots.mjs        Env: SPOTS=loc_a,loc_b (only these), SPOTS_PART=1/2 (half of them)
// Exits 1 on a place that fails, or a page error.  Writes preview/out/sidespots/report.json.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'sidespots');
fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = false, passes = 0;
const check = (what, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };

// the places: every loc_ of the side missions, and the jobs' spots
const MDIR = path.join(HERE, '..', 'game', 'missions');
const use = new Map();
const walk = (x, mid) => { if (Array.isArray(x)) x.forEach((v) => walk(v, mid)); else if (x && typeof x === 'object') Object.values(x).forEach((v) => walk(v, mid)); else if (typeof x === 'string' && /^loc_[a-z0-9_]+$/.test(x)) { if (!use.has(x)) use.set(x, new Set()); use.get(x).add(mid); } };
for (const f of fs.readdirSync(MDIR).filter((f) => /^side_.*\.json$/.test(f))) walk(JSON.parse(fs.readFileSync(path.join(MDIR, f), 'utf8')), f.slice(5, -5));
let ids = [...use.keys()].sort();
if (process.env.SPOTS) { const w = process.env.SPOTS.split(','); ids = ids.filter((i) => w.includes(i)); }
const JOBS = process.env.SPOTS ? [] : ['courier', 'malla', 'archery', 'race', 'bounty'];
if (process.env.SPOTS_PART) { const [k, n] = process.env.SPOTS_PART.split('/').map(Number); ids = ids.filter((_, i) => i % n === k - 1); if (k !== 1) JOBS.length = 0; }

// tight or under a roof on purpose (looked at in pictures)
const TIGHT_OK = {
  loc_royal_stables: 'the middle of the open stall; the people of the half cloth are set down in front of it, 6 m from the player',
  loc_dice_hall: 'a room: he stands before the dice mat between the pillars, and the camera sees the hall',
  loc_gandhara_stable: 'the open stall of the stables: the mare is led into it, the camera looks out on the wide yard',
  loc_milk_sellers_yard: 'the lane between two houses, 2 of 8 ways open for 5 m: he stands free and is seen whole; ch11_the_golden_plough was won here on foot (moving it 10 m: after the first APK)',
};

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const report = { places: [] };
try {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000 * SLOW);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/?q=low&title=0&events=0`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });
  const E = (fn, a) => page.evaluate(fn, a);
  await E(() => { window.__preview.ui.skipToPlay(); window.__preview.game.campaign().events(false); });
  const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 * SLOW }); };
  // one place: stand on it, let the land come in, then measure it and look for a better one near by
  const measure = () => E(() => {
    const P = window.__preview, g = P.game._game, h = P.hero._h, W = g.c.wallAhead, V = (x, z) => ({ x, z });
    const sc = (q) => g.sceneOf(q.clone());
    const at = window.__spot;
    const check = (q) => {
      const s = sc(q); const gr = g.world.heightAt(s, false), top = g.world.heightAt(s, true);
      const water = Math.round(h.moves.waterDepth(s) * 100) / 100;
      const roof = gr !== null && top !== null ? Math.round((top - gr) * 10) / 10 : 0;
      const f = g.free(q.clone(), 3, 0.5); const moved = Math.round(Math.hypot(f.x - q.x, f.z - q.z) * 10) / 10;
      let open = 0; for (let a = 0; a < 8; a++) { const d = s.clone().set(Math.sin(a * Math.PI / 4), 0, Math.cos(a * Math.PI / 4)); const from = s.clone(); from.y += 1.5; if (!W || !W(from, d, 5)) open++; }
      return { water, roof, moved, open, ok: water <= 0.3 && roof <= 1.2 && moved <= 0.8 && open >= 5, ground: gr === null ? 'none' : 'ok' };
    };
    const c0 = check(at); void V;
    let fix = null;
    if (!c0.ok) for (let r = 2; r <= 40 && !fix; r += 2) for (let a = 0; a < 16; a++) { const q = at.clone(); q.x += Math.sin(a * Math.PI / 8) * r; q.z += Math.cos(a * Math.PI / 8) * r; const c = check(q); if (c.ok) { fix = { east: Math.round(q.x - at.x), north: Math.round(-(q.z - at.z)), r, ...c }; break; } }
    return { ...c0, fix };
  });
  const place = async (name, f0fn, arg) => {
    const ok = await E(([fn, a]) => { const g = window.__preview.game._game; const p = fn === 'loc' ? g.locF0(a) : g.jobs.spotF0(a); if (!p) return false; window.__spot = p.clone(); g.placeHero(g.onGround(p.clone())); return true; }, [f0fn, arg]);
    if (!ok) { check(`${name}: the place resolves`, false); return; }
    await page.waitForFunction(() => !window.__preview.streaming, null, { timeout: 120000 * SLOW, polling: 1000 }).catch(() => {});
    await frames(6); await sleep(500);
    // the spot again on the ground that came in, then measured
    await E(([fn, a]) => { const g = window.__preview.game._game; const p = fn === 'loc' ? g.locF0(a) : g.jobs.spotF0(a); window.__spot = p.clone(); g.placeHero(g.onGround(p.clone())); }, [f0fn, arg]);
    await frames(3);
    const m = await measure();
    await page.screenshot({ path: path.join(OUT, `${name}.jpg`), type: 'jpeg', quality: 60 });
    report.places.push({ name, used: use.get(name) ? [...use.get(name)] : ['job'], ...m });
    if (TIGHT_OK[name] && m.water <= 0.3 && !m.ok) { console.log(`  note ${name}: tight or under a roof, as meant: ${TIGHT_OK[name]}`); return; }
    check(`${name} (${use.get(name) ? [...use.get(name)].slice(0, 3).join(', ') : 'side job'}): dry, not under a roof, room to stand and for the camera`, m.ok, { water: m.water, roof: m.roof, moved: m.moved, open: m.open, fix: m.fix });
  };
  for (const id of ids) await place(id, 'loc', id);
  for (const k of JOBS) await place('job_' + k, 'job', k);
  check('no page errors', errors.length === 0, errors.slice(0, 4));
} catch (e) { console.error(e); failed = true; }
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
await browser.close(); server.close();
console.log(`${failed ? 'SIDESPOTS: FAILED' : 'SIDESPOTS: ALL PASSED'} (${passes} checks passed)`);
process.exit(failed ? 1 : 0);
