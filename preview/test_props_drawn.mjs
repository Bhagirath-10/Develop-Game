// Everything a mission puts down (spawn_prop) is there to be seen: every model name of all missions is put down in the page, and at
// least one mesh of it, or of the people it stands for (thing_people.js), is drawn and higher than 2 cm.  "Carry her to the cart" had
// nobody to carry.  Also: who is carried lies across the hero's shoulders and lies on the ground again after it; a picture of each kind.
//   node preview/test_props_drawn.mjs      DRAWN_ONLY=girls,suta   parts of names      (locally with FULL=1: the animals come with a later pack)
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const HERE = import.meta.dirname, OUT = path.join(HERE, 'out', 'missions'), GAME = path.join(HERE, '../game/missions'); fs.mkdirSync(OUT, { recursive: true });
// drawn by nothing, and meant so: [what the name looks like, why]
const NOT_A_THING = [
  [/(^|_)(spot|look_point|lake_clear|path_fork|clue_marker)/, 'a point on the ground: the goal\'s light stands there'], [/barley_fields|chakravyuha/, 'the land and the armies draw it'],
  [/well_silted/, 'the well of the place itself'], [/^bed_of_arrows/, 'laid under Bhishma (arrow_bed.js)'],
  [/^group_pandavas|^escort_group|group_market/, 'its people are the mission\'s own persons'], [/^listeners/, 'the ascetics and the pilgrims round Bhishma are the listeners'],
];
const names = new Map(); for (const f of fs.readdirSync(GAME)) for (const s of JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8')).stages || []) for (const a of [...(s.on_enter || []), ...(s.on_exit || [])]) if (a.do === 'spawn_prop' && a.model) { const k = `${a.model}|${/^suta_wounded/.test(a.model) ? a.id : ''}`; if (!names.has(k)) names.set(k, `${f.slice(0, -5)}/${s.id}`); }
const only = (process.env.DRAWN_ONLY || '').split(',').filter(Boolean), list = [...names.keys()].map((k) => k.split('|')).filter(([m]) => !only.length || only.some((x) => m.includes(x)));
const s = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await b.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true })).newPage();
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more ? '  ' + more : ''}`); if (!ok) bad++; }; page.on('pageerror', (e) => check('no page error', false, e.message));
await page.goto(`http://127.0.0.1:${s.address().port}/?q=phone&encounters=0&dynres=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500, timeout: 300000 });
await page.evaluate(async () => { const P = window.__preview, G = P.game._game, L = G.location('loc_abhira_ghosha'); G.setHour(11); P.placeKm(L.x, L.y, null, 0); window.wait = async (n) => { const d = P.drawn; while (P.drawn < d + n) await new Promise((q) => requestAnimationFrame(q)); }; await window.wait(5);
  window.put = (m, id, e, n) => G.spawnProp(m, { x: L.x + e / 1000, y: L.y + n / 1000 }, { localId: id || 'probe' });
  window.seen = (id) => { const p = G.props.get(id), T = P.three && P.three.THREE, all = [p.obj, ...(p.crew || []).map((c) => c.obj)]; let meshes = 0, low = Infinity, high = -Infinity;
    for (const o of all) { o.updateMatrixWorld(true); o.traverse((x) => { let v = x; while (v) { if (!v.visible) return; if (v === o) break; v = v.parent; } if (!x.isMesh || !x.geometry || !x.geometry.attributes.position) return; meshes++; if (!x.geometry.boundingBox) x.geometry.computeBoundingBox(); const B = x.geometry.boundingBox.clone().applyMatrix4(x.matrixWorld); low = Math.min(low, B.min.y); high = Math.max(high, B.max.y); }); }
    return { meshes, high: Math.round((high - low) * 100) / 100, people: (p.crew || []).length }; }; });
const none = [], meant = [], ok = [];
for (let i = 0; i < list.length; i += 8) {
  const part = list.slice(i, i + 8), r = await page.evaluate(async (part) => { const G = window.__preview.game._game, ids = part.map(([m, id], k) => window.put(m, id, (k % 4) * 9 - 13, 9 + Math.floor(k / 4) * 9)), end = performance.now() + 25000; let r;
    do { await new Promise((q) => setTimeout(q, 400)); await window.wait(1); r = ids.map((id) => { try { return window.seen(id); } catch (e) { return { meshes: 0, err: e.message }; } }); } while (r.some((x) => !(x.meshes > 0)) && performance.now() < end - (r.filter((x) => !(x.meshes > 0)).length < 3 ? 12000 : 0)); for (const id of ids) G.despawnProp(id); return r; }, part);
  part.forEach(([m, id], k) => { const x = r[k], why = NOT_A_THING.find(([re]) => re.test(m)), line = `${m}${id ? ` (${id})` : ''} in ${names.get(`${m}|${id}`)}: ${JSON.stringify(x)}`; if (x.meshes > 0 && x.high > 0.02) ok.push(line); else if (why) meant.push(line); else none.push(line); });
}
check(`every thing of the missions is drawn: ${ok.length} of ${list.length} names, ${meant.length} meant so`, ok.length > 0 && !none.length, none.length ? '\n   ' + none.join('\n   ') : '');
if (!only.length) check('the list of what is meant to draw nothing has no old line', meant.length > 0);
// the people among them, one kind after the other
for (const [m, id] of [['suta_wounded', 'obj_nakula_driver'], ['girls_group_x6', 'obj_dancing_girls'], ['carter_bound_x3', 'obj_bound_drivers'], ['pilgrim_group_x3', 'obj_follower_group'], ['naga_family_groups_4', 'obj_naga_families']]) {
  const n = await page.evaluate(async ([m, id]) => { window.now = window.put(m, id, 0, 5); await new Promise((q) => setTimeout(q, 3500)); await window.wait(6); return window.seen(window.now); }, [m, id]); check(`${m} has its people`, n.people > 0, JSON.stringify(n));
  await page.screenshot({ path: path.join(OUT, `drawn_${m}.jpg`), type: 'jpeg', quality: 85 }); await page.evaluate(() => window.__preview.game._game.despawnProp(window.now));
}
for (const id of ['old_mother', 'obj_pinned_archer', 'obj_child_in_river']) {
  const r = await page.evaluate(async (id) => { const P = window.__preview, G = P.game._game, T = G.army.twists, k = window.put('suta_wounded', id, 0, 2), p = G.props.get(k); window.now = k; await new Promise((q) => setTimeout(q, 3500)); const was = G.sys.entities, c = { target: id, on: true };
    G.sys.entities = (t) => (t === id ? [p] : was.call(G.sys, t)); T.carry.set('test', c); p.escort = 'test'; await window.wait(6); const n = p.crew[0], S = G.state, up = n.obj.position.y - G.heroF0().y, near = Math.hypot(n.obj.position.x - G.heroF0().x, n.obj.position.z - G.heroF0().z); window.back = async () => { T.carry.delete('test'); p.escort = null; G.sys.entities = was; await window.wait(6); return n.obj.position.y - G.heroF0().y; }; return { up, near, act: n.act && n.act.id }; }, id);
  check(`${id} lies across his shoulders`, r.up > 1.2 && r.up < 1.5 && r.near < 0.3 && r.act === 'lie', JSON.stringify(r)); await page.screenshot({ path: path.join(OUT, `drawn_carried_${id}.jpg`), type: 'jpeg', quality: 85 });
  const down = await page.evaluate(() => window.back()); check(`${id} is put down again`, Math.abs(down) < 0.6, String(down)); await page.evaluate(() => window.__preview.game._game.despawnProp(window.now));
}
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); await b.close(); process.exit(bad ? 1 : 0);
