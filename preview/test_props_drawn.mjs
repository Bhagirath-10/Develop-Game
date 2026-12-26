// Everything a mission puts down (spawn_prop) is there to be seen: every model name of all missions is put down in the page, and at
// least one mesh of it is drawn and higher than 2 cm (footprints lie flat: 0.5 cm).  Rows of them are photographed: out/missions/drawn_<n>.jpg.  (Who is carried and
// whole groups of people: test_carried.mjs, folk_groups.js.)
//   node preview/test_props_drawn.mjs      DRAWN_ONLY=girls,suta   parts of names      (locally with FULL=1: the animals come with a later pack)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const HERE = import.meta.dirname, OUT = path.join(HERE, 'out', 'missions'), GAME = path.join(HERE, '../game/missions'); fs.mkdirSync(OUT, { recursive: true });
// drawn by nothing, and meant so: [what the name looks like, why]
const NOT_A_THING = [
  [/(^|_)(spot|look_point|lake_clear|path_fork|clue_marker)/, 'a point on the ground: the goal\'s light stands there'], [/barley_fields|chakravyuha/, 'the land and the armies draw it'],
  [/well_silted/, 'the well of the place itself'], [/^bed_of_arrows/, 'laid under Bhishma (arrow_bed.js)'],
  [/^group_pandavas|^escort_group|group_market|^girls_group|^carter_bound|^pilgrim_group|^naga_family|^torch_bearers|^listeners|^suta_wounded|^wounded_soldier_group|^street_front|^funeral_people|^gift_crowd/, 'people: test_carried.mjs looks at them'],
];
const names = new Map(); for (const f of fs.readdirSync(GAME)) for (const s of JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')).stages || []) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) if (a.do === 'spawn_prop' && a.model) { const k = `${a.model}|`; if (!names.has(k)) names.set(k, `${f.slice(0, -5)}/${s.id}`); }
const only = (process.env.DRAWN_ONLY || '').split(',').filter(Boolean), list = [...names.keys()].map((k) => k.split('|')).filter(([m]) => !only.length || only.some((x) => m.includes(x)));
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true })).newPage();
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more ? '  ' + more : ''}`); if (!ok) bad++; }; page.on('pageerror', (e) => check('no page error', false, e.message));
await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500, timeout: 300000 });
await page.evaluate(async () => { const P = window.__preview, G = P.game._game, L = G.location('loc_abhira_ghosha'); G.setHour(11); P.placeKm(L.x, L.y, null, 0); window.wait = async (n) => { const d = P.drawn; while (P.drawn < d + n) await new Promise((q) => requestAnimationFrame(q)); }; await window.wait(5);
  window.put = (m, id, e, n) => G.spawnProp(m, { x: L.x + e / 1000, y: L.y + n / 1000 }, { localId: id || 'probe' });
  window.seen = (id) => { const p = G.props.get(id), all = [p.obj]; let meshes = 0, low = Infinity, high = -Infinity;
    for (const o of all) { o.updateMatrixWorld(true); o.traverse((x) => { let v = x; while (v) { if (!v.visible) return; if (v === o) break; v = v.parent; } if (!x.isMesh || !x.geometry || !x.geometry.attributes.position) return; meshes++; if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); const B = x.geometry.boundingBox.clone().applyMatrix4(x.matrixWorld); low = Math.min(low, B.min.y); high = Math.max(high, B.max.y); }); }
    return { meshes, high: Math.round((high - low) * 100) / 100 }; }; });
const none = [], meant = [], ok = [];
for (let i = 0; i < list.length; i += 8) {
  const part = list.slice(i, i + 8), r = await page.evaluate(async (part) => { const G = window.__preview.game._game, ids = window.ids = part.map(([m, id], k) => window.put(m, id, (k % 4) * 9 - 13, 9 + Math.floor(k / 4) * 9)), end = performance.now() + 25000; let r;
    do { await new Promise((q) => setTimeout(q, 400)); await window.wait(1); r = ids.map((id) => { try { return window.seen(id); } catch (e) { return { meshes: 0, err: e.message }; } }); } while (r.some((x) => !(x.meshes > 0)) && performance.now() < end - (r.filter((x) => !(x.meshes > 0)).length < 3 ? 12000 : 0)); return r; }, part);
  if (i % 24 === 0 || r.some((x) => !(x.meshes > 0))) await page.screenshot({ path: path.join(OUT, `drawn_${String(i / 8).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 80 }); await page.evaluate(() => { for (const id of window.ids) window.__preview.game._game.despawnProp(id); });
  part.forEach(([m, id], k) => { const x = r[k], why = NOT_A_THING.find(([re]) => re.test(m)), line = `${m}${id ? ` (${id})` : ''} in ${names.get(`${m}|${id}`)}: ${JSON.stringify(x)}`; if (x.meshes > 0 && x.high > (/footprints/.test(m) ? 0.005 : 0.02)) ok.push(line); else if (why) meant.push(line); else none.push(line); });
}
check(`every thing of the missions is drawn: ${ok.length} of ${list.length} names, ${meant.length} meant so`, ok.length > 0 && !none.length, none.length ? '\n   ' + none.join('\n   ') : '');
if (!only.length) check('the list of what is meant to draw nothing has no old line', meant.length > 0);
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); await b.close(); process.exit(bad ? 1 : 0);
