// A phone with little memory must be able to hold the game, for as long as he plays.  The real page, as the app shows it on a phone of 2, 3, 4 and 8 GB
// (the app's answer DeviceBridge.state() is played by measure_smooth.mjs PHONE):
//   start    which step and which row a phone begins with, by its GPU's name and its memory; what is not known starts light (no browser)
//   row      what the page makes of the phone: which step, which row of render/memory.js
//   budget   MB in all after loading (arrays, pictures, sounds, what the graphics card holds: mem_probe.mjs) within the row's budget; no unpacked picture stays beside the card's
//   ride     RIDES times 14 km through three towns and back: nothing more is held than after the first time, beyond GROW MB, and no list is left on the card
//   left     he rides out of the towns to the open land and back: every town that was let go is really free (whoever remembers one, a list, a person's favourite spot, keeps its 25 MB)
//   trim     the app says "memory": people, goods and lines go, the page says what, and nothing goes that is in the picture; low memory in the phone's own answer does the same
//   lost     the graphics card forgets everything: the game is saved and the page begins again with ?back=1; and a page with ?back=1 goes on from the last save by itself
// Fails on the page of 30 December 2026 (f50b426d): 1050 MB after loading, whatever the phone said, 1360 after two rides.
// The page is the phone's own, with its models as in the APK (phone_page.mjs).  The built page has the desktop's: 60 MB more on a phone of 2 GB, 155 on one of 4.
//   node test_memory.mjs     ONLY=start,row,budget,ride,left,trim,lost   GB=2,3,4,8   SITE_DIR=<page>     pictures: out/memory/
import fs from 'node:fs'; import path from 'node:path'; import { phonePage } from './phone_page.mjs';
const ONLY = (process.env.ONLY || 'start,row,budget,ride,left,trim,lost').split(','); if (ONLY.some((o) => o !== 'start')) await phonePage();
const { open, ride, sleep } = await import('./measure_smooth.mjs'), { memory } = await import('./mem_probe.mjs');
const OUT = path.join(import.meta.dirname, 'out', 'memory'); fs.mkdirSync(OUT, { recursive: true });
const GB = (process.env.GB || '2,4').split(',').map(Number), GROW = +(process.env.GROW || 60), WANT = { 2: [2, 'tiny'], 3: [2, 'small'], 4: [1, 'mid'], 8: [1, 'full'] };      // (8: step 1 here, the test machine draws without a graphics card)
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d === undefined ? '' : ' ' + JSON.stringify(d)}`); };
const play = async (gb, query = '') => { const x = await open({ step: '', ram: gb, query: '&title=1&stream=1' + query }); await x.page.touchscreen.tap(400, 180); await x.E(() => window.__preview.ui.skipToPlay()); await sleep(14000); await x.draw(3); return x; };
const shot = async (x, n) => fs.writeFileSync(path.join(OUT, n + '.jpg'), Buffer.from((await x.E(async () => { const P = window.__preview; return new Promise((ok) => { const w = P.three.look.render; P.three.look.render = function (...a) { const v = w.apply(this, a); P.three.look.render = w; ok(P.three.renderer.domElement.toDataURL('image/jpeg', 0.85)); return v; }; P.draw(1); }); })).split(',')[1], 'base64'));
if (ONLY.includes('start')) {
  const { gpuStep } = await import('./src/render/quality.js'), { memoryRow } = await import('./src/render/memory.js'), none = new URLSearchParams();
  const PHONES = [          // GPU, GB (0: not known), step, row
    ['Adreno (TM) 730', 8, 0, 'full'], ['Adreno (TM) 730', 0, 0, 'mid'], ['Mali-G710', 8, 0, 'full'], ['Adreno (TM) 642L', 6, 1, 'full'], ['Mali-G76', 6, 1, 'full'], ['Mali-G77', 8, 0, 'full'], ['Adreno (TM) 660', 8, 0, 'full'], ['Adreno (TM) 642L', 0, 1, 'mid'], ['Adreno (TM) 730', 4, 1, 'mid'], ['Adreno (TM) 730', 3, 2, 'small'],
    ['Mali-G57', 8, 1, 'full'], ['Mali-G57', 4, 1, 'mid'], ['Mali-G57', 3, 2, 'small'], ['Mali-G57', 2, 2, 'tiny'], ['Mali-G52', 6, 2, 'small'], ['PowerVR Rogue GE8320', 4, 2, 'small'], ['Adreno (TM) 610', 4, 1, 'mid'], ['Maleoon 910', 8, 1, 'full'], ['', 8, 1, 'full'], ['', 0, 1, 'mid']];
  const wrong = PHONES.map(([g, gb, step, row]) => [g, gb, gpuStep(g, none, gb).step, memoryRow(gb, gpuStep(g, none, gb).step).name, step, row]).filter((q) => q[2] !== q[4] || q[3] !== q[5]);
  check(`${PHONES.length} phones by GPU and memory: each starts at its step, and what is not known starts light`, !wrong.length, wrong);
}
if (ONLY.includes('left')) {
  const x = await play(GB[0], '&dropms=2000&city=full'), { page, cdp, E } = x;
  try {
    await E(() => { const w = window.__preview.game._game.world, un = w.unload; window.__gone = []; w.unload = function (id) { const e = this.tiles.get(id); if (e && e.collider) window.__gone.push([id, new WeakRef(e.collider.geometry)]); return un.call(this, id); }; });
    const rows = []; for (const ids of [['loc_hastinapura_west_gate', 'loc_kurukshetra_middle'], ['loc_kurukshetra_middle', 'loc_varanavata'], ['loc_varanavata', 'loc_kurukshetra_middle']]) {
      await E(ride, [ids, 30, 60]); let m, held; for (let k = 0; k < 4; k++) { await sleep(6000); m = await memory(page, cdp); held = await E(() => window.__gone.filter(([, r]) => r.deref()).map(([id]) => id)); if (!held.length) break; }          // (a way that is being looked for may need one a moment longer)
      rows.push({ at: ids[1], towns: await E(() => window.__preview.game._game.world.tiles.size), held, arrays: m.arrays, all: m.all });
    }
    const n = await E(() => window.__gone.length); check(`${n} towns were let go behind him, and nobody holds one of them`, n >= 4 && rows.every((q) => !q.held.length), rows); check('no errors on the page', x.errs.length === 0, x.errs.slice(0, 3));
  } finally { await x.close(); }
}
for (const gb of GB) {
  if (!ONLY.some((o) => ['row', 'budget', 'ride', 'trim', 'lost'].includes(o))) break;
  const x = await play(gb), { page, cdp, E, draw } = x;
  try {
    const r = await E(() => ({ step: window.__preview.quality().step, row: window.__preview.memory && window.__preview.memory.row, gb: window.__preview.memory && window.__preview.memory.gb }));
    if (ONLY.includes('row')) check(`${gb} GB: the page goes by the phone's own memory`, !!r.row && r.step === WANT[gb][0] && r.row.name === WANT[gb][1] && Math.abs(r.gb - gb) <= 0.5, { step: r.step, row: r.row && r.row.name, gb: r.gb });
    const budget = r.row ? r.row.budget : { 2: 430, 3: 460, 4: 620, 8: 860 }[gb]; let m = await memory(page, cdp); await shot(x, `${gb}gb_start`);
    if (ONLY.includes('budget')) { check(`${gb} GB: after loading the page holds ${m.all} MB, at most ${budget}`, m.all <= budget, m); check(`${gb} GB: no unpacked picture stays beside the one on the card`, m.bitmaps <= 20, { bitmaps_mb: m.bitmaps, n: m.bitmapsN }); }
    if (ONLY.includes('ride') && gb === GB[0]) {
      const ids = ['loc_hastinapura_west_gate', 'loc_varanavata', 'loc_hastinapura_west_gate', 'loc_kampilya_market', 'loc_hastina_royal_road'], rows = []; for (let k = 0; k < +(process.env.RIDES || 3); k++) { const d = await E(ride, [ids, 40, 120]); await sleep(12000); await draw(3); await sleep(1500); m = await memory(page, cdp); rows.push({ km: Math.round(d.m / 1000), ...m }); console.log('   ride', k + 1, JSON.stringify(rows.at(-1))); }
      const a = rows[0], z = rows.at(-1); check(`${gb} GB: ${rows.reduce((n, q) => n + q.km, 0)} km through the towns: at the end ${z.all} MB, after the first round ${a.all}`, z.all <= a.all + GROW && z.all <= budget + 120, { buffers: rows.map((q) => q.buf), textures: rows.map((q) => q.tex), arrays: rows.map((q) => q.arrays), heap: rows.map((q) => q.heap) });
      const full = (f) => Math.max(...rows.slice(0, 2).map(f));          // (on a slow machine a town may still be on its way after the first round)
      // (a town he has not looked at yet still holds its lists beside the page, 37 MB of them, and on the card when he has: only both together say whether anything was left)
      check(`${gb} GB: nothing is left on the card behind him`, z.buf + z.arrays <= full((q) => q.buf + q.arrays) + 12 && z.texN <= full((q) => q.texN) + 60, { buffers: rows.map((q) => q.buf), lists: rows.map((q) => q.arrays), textures: rows.map((q) => q.texN) }); await shot(x, `${gb}gb_ridden`);
    }
    if (ONLY.includes('trim')) {
      const t = await E(async () => { const P = window.__preview; if (!window.__rathayugaMemory) return null; const g = P.game._game, seen = () => [...g.npcs.values()].filter((n) => n.rig && n.obj.visible).length, n0 = seen(), told = window.__rathayugaMemory(15), T = P.memory.last; await new Promise((ok) => setTimeout(ok, 1500)); const n1 = seen(), k = P.comeback.trims; const S = window.RathayugaDevice.state; window.RathayugaDevice.state = () => JSON.stringify({ ...JSON.parse(S()), mem_low: true }); await new Promise((ok) => setTimeout(ok, 26000)); window.RathayugaDevice.state = S; return { told, T, n0, n1, before: k, after: P.comeback.trims }; });
      check(`${gb} GB: the app says that memory is short: the page lets go, and those in the picture stay`, !!t && t.told && t.T && t.T.hard && t.n1 >= t.n0, t && { what: t.T.out, people: [t.n0, t.n1] }); check(`${gb} GB: so it does when the phone's own answer says so`, !!t && t.after > t.before, t && [t.before, t.after]);
    }
    if (ONLY.includes('lost') && gb === GB[0]) {
      const [c] = await Promise.all([page.waitForURL(/back=1/, { timeout: 60000, waitUntil: 'commit' }).then(() => true, () => false), E(async () => { const P = window.__preview; P.ui.saveTo && (await P.ui.saveTo(2)); const e = P.three.renderer.getContext().getExtension('WEBGL_lose_context'); setTimeout(() => e.loseContext(), 200); }).catch(() => {})]);
      check('the graphics card forgot everything: the page begins again and knows it', c, page.url().split('?')[1]);
      if (c) { await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 }); const w = await page.waitForFunction(() => window.__preview.ui.mode() === 'play' && [...document.querySelectorAll('body *')].some((e) => !e.children.length && /out of memory/.test(e.textContent)), null, { polling: 300, timeout: 240000 }).then(() => true, () => false); await draw(2).catch(() => {}); await page.screenshot({ path: path.join(OUT, 'back.png') }); check('it goes on from the last save by itself, with one plain line', w, await E(() => ({ mode: window.__preview.ui.mode(), at: window.__preview.state() && [window.__preview.state().x_km, window.__preview.state().y_km] }))); }
    }
    check(`${gb} GB: no errors on the page`, x.errs.length === 0, x.errs.slice(0, 3));
  } finally { await x.close(); }
}
console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
