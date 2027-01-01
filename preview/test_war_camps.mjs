// The two war camps of Kurukshetra (chapters 13 to 17), as the land makes them (land/spec.js, height.js, towns.js):
// every place of a camp that a mission names is reached on foot from the camp's middle and from its gate, through no water
// deeper than a ford, round tents and stakes, by no long way round, and stands on land, not on a mound in the river; the council place is open ground with its tent (scene_places.js council_tent_*).
//   node test_war_camps.mjs               the ground (no browser)
//   PICS=1 node test_war_camps.mjs        and in the page: each council tent by day and by night from the player's camera, each camp
//                                         from above, a chariot driven through each ford (out/war_camps/*.jpg)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(HERE, '../game'), json = (f) => JSON.parse(fs.readFileSync(path.join(GAME, f), 'utf8'));
let failed = 0; const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!ok) failed++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'camps-')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, ['land/spec.js', 'land/height.js', 'land/towns.js'].map((f) => `export * from ${JSON.stringify(path.join(HERE, 'src', f))};`).join('\n'));
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')] });
const { makeSpec, LandFn, layout, WATER_Y } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
const locs = json('world/locations.json'), used = new Map(); for (const f of fs.readdirSync(path.join(GAME, 'missions'))) if (f.endsWith('.json')) for (const l of new Set(fs.readFileSync(path.join(GAME, 'missions', f), 'utf8').match(/\bloc_[a-z0-9_]+/g) || [])) used.set(l, (used.get(l) || 0) + 1);
const CAMPS = [['kaurava_camp', 'loc_kaurava_camp', 'loc_kaurava_camp_ditch', 'loc_kaurava_council_tent'], ['pandava_camp', 'loc_pandava_camp', 'loc_pandava_camp_gate', 'loc_pandava_council_tent']];
const FORD = WATER_Y - 0.45, ST = 2, N = 520;          // m: as deep as a ford; the step of the net, its cells a side
// what is cut off from the camp's middle: every cell of the net he can walk to
function cutOff(spec, id, mid) {
  const s = spec.settlements.find((q) => q.id === id), land = new LandFn(spec), L = layout(s, 16, spec.spots, (x, y) => land.height(x, y), (x, y) => land.sample(x, y, {}).road), free = new Uint8Array(N * N), at = (x, y) => Math.round(y / ST + N / 2) * N + Math.round(x / ST + N / 2);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) free[j * N + i] = land.height(s.x + ((i - N / 2) * ST) / 1000, s.y + ((j - N / 2) * ST) / 1000) >= FORD ? 1 : 0;
  for (const o of L.solids) { const r = Math.hypot(o.hw, o.hd), c = Math.cos(o.rot), q = Math.sin(o.rot); for (let y = o.y - r - ST; y <= o.y + r + ST; y += ST) for (let x = o.x - r - ST; x <= o.x + r + ST; x += ST) { const k = at(x, y), X = (k % N - N / 2) * ST - o.x, Y = (Math.floor(k / N) - N / 2) * ST - o.y; if (Math.abs(X * c + Y * q) < o.hw + 0.35 && Math.abs(Y * c - X * q) < o.hd + 0.35) free[k] = 0; } }
  const P = (l) => { const p = spec.spots.find((q) => q[3] === l); return [(p[0] - s.x) * 1000, (p[1] - s.y) * 1000]; }, seen = new Int32Array(N * N), todo = [at(...P(mid))], M = P(mid); seen[todo[0]] = 1;
  for (let h = 0; h < todo.length; h++) { const k = todo[h]; for (const d of [1, -1, N, -N]) if (free[k + d] && !seen[k + d]) { seen[k + d] = seen[k] + 1; todo.push(k + d); } }
  const near = spec.spots.filter((p) => p[3] && used.has(p[3]) && Math.max(Math.abs(p[0] - s.x), Math.abs(p[1] - s.y)) < 0.5), steps = (l) => { const [x, y] = P(l); let m = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = seen[at(x + a * ST, y + b * ST)]; if (q && (!m || q < m)) m = q; } return m; };
  const ids = near.map((p) => p[3]), round = (l) => { const [x, y] = P(l), q = steps(l); return q ? (q * ST) / Math.max(60, Math.abs(x - M[0]) + Math.abs(y - M[1])) : 0; }, mound = (l) => { const [x, y] = P(l); let w = 0; for (let k = 0; k < 16; k++) if (land.height(s.x + (x + 22 * Math.cos((k * Math.PI) / 8)) / 1000, s.y + (y + 22 * Math.sin((k * Math.PI) / 8)) / 1000) < WATER_Y + 0.25) w++; return w > 8; };
  return { off: ids.filter((l) => !steps(l)), far: ids.filter((l) => round(l) > 1.6).map((l) => [l, +round(l).toFixed(1)]), mounds: ids.filter(mound), n: near.length, L, P, s, land };
}
const spec = makeSpec(json('world/regions.json'), locs);
for (const [id, mid, gate, council] of CAMPS) {
  const R = cutOff(spec, id, mid), [x, y] = R.P(council), set = locs.locations.find((l) => l.id === council).set, ford = spec.fords.find((f) => f.camp === id);
  check(`${id}: every place is reached on foot from its middle`, R.n > 8 && !R.off.length && !R.far.length, { places: R.n, 'cut off': R.off, 'a long way round': R.far });
  check(`${id}: no place stands on a mound in the river`, !R.mounds.length, R.mounds);
  check(`${id}: the council has its tent, and the ground for it is open`, /^council_tent_/.test(set || '') && !R.L.items.some((i) => i.k !== 'banner' && Math.hypot(i.x - x, i.y - y) < 11), set);
  // the ford on the main street: as wide as two cars, no hole in it
  let deep = 9; for (let e = -60; e <= 60; e += 1) for (let n = -3; n <= 3; n += 1) deep = Math.min(deep, R.land.height(ford.x + e / 1000, ford.y + n / 1000)); const gap = !R.L.solids.some((o) => Math.abs(o.y) < 4 && Math.abs(o.x - (ford.x - R.s.x) * 1000) < 60);
  check(`${id}: a car goes through the ford of the main street`, deep >= FORD && gap, { deepest_m: +(WATER_Y - deep).toFixed(2), free: gap });
}
// everywhere on the open land: a place that is no river place is no island (its own mound, and deep water all round it), and
// where chariots fight or race in a wide ring the ring is dry
const AFLOAT = new Set(['loc_rope_boat_out', 'loc_rope_sweep_2']);          // (in the river on purpose: he goes there in a boat and swimming, The Cut Rope)
const isles = (S) => { const land = new LandFn(S); return S.spots.filter((p) => p[3] && used.has(p[3]) && !AFLOAT.has(p[3]) && !/river|ford|ghat/.test(p[2])).filter((p) => { let w = 0; for (let k = 0; k < 32; k++) if (land.height(p[0] + 0.024 * Math.cos((k * Math.PI) / 16), p[1] + 0.024 * Math.sin((k * Math.PI) / 16)) < 0) w++; return w >= 16; }).map((p) => p[3]); };
const rings = (S) => { const land = new LandFn(S), bad = []; for (const f of fs.readdirSync(path.join(GAME, 'missions'))) if (f.endsWith('.json')) for (const st of json(`missions/${f}`).stages || []) for (const o of st.objectives || []) { const p = o.type === 'drive_chariot' && o.radius_m >= 60 && S.spots.find((q) => q[3] === o.location); if (!p) continue; let w = 0, n = 0; for (let y = -o.radius_m; y <= o.radius_m; y += 10) for (let x = -o.radius_m; x <= o.radius_m; x += 10) if (Math.hypot(x, y) <= o.radius_m) { n++; if (land.height(p[0] + x / 1000, p[1] + y / 1000) < FORD) w++; } if (w > n * 0.03) bad.push(`${f.slice(0, -5)}.${o.id}: ${Math.round((100 * w) / n)}% water`); } return bad; };
{ const a = isles(spec), b = rings(spec); check('no place on the open land is an island in a pool or a river', !a.length, a); check('where chariots fight in a wide ring the ring is dry', !b.length, b); }
{ // without the repair (the places in the river, no ford) the check finds them
  const old = JSON.parse(JSON.stringify(locs)), set = (id, o) => { old.locations.find((l) => l.id === id).offset_m = o; }; set('loc_kaurava_camp', [0, 0]); set('loc_kaurava_council_tent', [0, 20]); set('loc_bhishma_tent_k', [100, 250]); set('loc_pandava_camp_gate', [280, 0]); set('loc_pandava_gate_reeds', [250, -150]); set('loc_garuda_right_wing_k', [-640, -640]); set('loc_samantapanchaka', [0, 0]);
  const S = makeSpec(json('world/regions.json'), old); S.fords = S.fords.filter((f) => !f.camp); const was = CAMPS.map(([id, mid]) => { const o = cutOff(S, id, mid); return { far: o.far, mounds: o.mounds }; }); check('without the repair the check finds both', was.some((o) => o.far.length > 0) && was.every((o) => o.mounds.length > 0), was); check('and it finds the wing in the pool, the duel and a tent on their mounds', isles(S).length === 3 && rings(S).length === 1, [isles(S), rings(S)]);
}
if (process.env.PICS) {          // PICS=1 all of it, PICS=ford the drives alone
  const { createRequire } = await import('node:module'), { serve } = await import('./serve.mjs'), require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
  const OUT = path.join(HERE, 'out/war_camps'); fs.mkdirSync(OUT, { recursive: true }); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, hasTouch: true })).newPage(), errors = []; page.setDefaultTimeout(180000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&game=1`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && window.__preview.game && window.__preview.ready, null, { timeout: 240000 });
  const E = (f, a) => page.evaluate(f, a), shot = async (n) => { await sleep(1500); await page.screenshot({ path: path.join(OUT, n + '.jpg'), quality: 80, type: 'jpeg' }); console.log('      picture ' + n); };
  await E(() => { const g = window.__preview.game._game; g.progress.chapter = 16; if (g.campaign) for (let n = 1; n < 16; n++) g.hub.flags.set(`ch${String(n).padStart(2, '0')}.done`, true); const u = g.c.ui; if (u && u.close) try { u.close(); } catch { /* */ } });
  const put = async (loc, dx, dz, yaw) => { await E(async ([l, x, z, w]) => { const g = window.__preview.game._game, k = g.locs.get(l) && g.location(l), q = g.kmToF0(k); q.x += x; q.z += z; const land = g.world.land; await land.ready(k, 15000); for (let i = 0; i < 40; i++) land.towns.update(k); g.placeHero(g.onGround(q), w); g.state.camYaw = w; g.state.camPitch = -0.22; g.state.camDist = 6; }, [loc, dx, dz, yaw]); await sleep(4000); };
  const N3 = [['kaurava', 'loc_kaurava_council_tent', 'loc_kaurava_camp'], ['pandava', 'loc_pandava_council_tent', 'loc_pandava_camp']];
  if (process.env.PICS !== 'ford') for (const [who, tent, mid] of N3) {
    for (const [h, t] of [[10, 'day'], [21, 'night']]) { await E((x) => window.__preview.game._game.setHour(x), h); await put(tent, 0, 16, Math.PI); await shot(`${who}_tent_${t}`); if (t === 'day') { await put(tent, 0, 1, Math.PI); await shot(`${who}_tent_inside`); } else { await put(tent, 0, -1.5, 0); await shot(`${who}_tent_out_night`); } }
    const made = await E(() => { const g = window.__preview.game._game; return [...g.places.live.keys()].filter((k) => /council/.test(k)); }); check(`${who}: the tent stands there`, made.includes(tent), made);
    await E((x) => window.__preview.game._game.setHour(x), 10);
    await E((l) => { const g = window.__preview.game._game, q = g.sceneOf(g.onGround(g.kmToF0(g.location(l)))), V = q.constructor; g.camOverride = () => ({ pos: new V(q.x - 60, q.y + 95, q.z + 150), look: new V(q.x - 20, q.y, q.z - 10) }); }, mid); await sleep(2500); await shot(`${who}_above`); await E(() => { window.__preview.game._game.camOverride = null; });
  }
  for (const [id, x, y] of spec.fords.filter((f) => f.camp).map((f) => [f.camp, f.x, f.y])) {          // a car from the west bank over to the east
    await E(async ([a, b]) => { const g = window.__preview.game._game, k = { x: a - 0.075, y: b }, c = g.c.heroControls; await g.world.land.ready(k, 15000); g.placeHero(g.onGround(g.kmToF0(k)), Math.PI / 2); g.state.camYaw = Math.PI / 2; c.mount.wanted = 'chariot'; if (!c.mount.driving) await c.mount.missionVehicle('chariot'); }, [x, y]); await sleep(2500);
    const at = () => E(([a, b]) => { const g = window.__preview.game._game, m = g.c.heroControls.mount, k = g.f0ToKm(g.heroF0()); return { driving: !!m.driving, e: Math.round((k.x - a) * 1000), n: Math.round((k.y - b) * 1000) }; }, [x, y]);
    // (a slow machine draws a few pictures a second: he may take his time, but he must come on: 3 m in every 15 s)
    const from = await at(); await page.keyboard.down('KeyW'); let mid = false, now = from, last = from.e, t0 = Date.now(); const way = [from.e];
    while (now.driving && now.e < 60 && Date.now() - t0 < 15000) { await sleep(700); await E(() => { const m = window.__preview.game._game.c.heroControls.mount; if (m.chariot) m.chariot.yaw = Math.PI / 2; }); now = await at(); if (now.e >= last + 3) { last = now.e; t0 = Date.now(); way.push(now.e); } if (!mid && now.e > -12) { mid = true; await shot(`${id}_ford`); t0 = Date.now(); } } await page.keyboard.up('KeyW');
    check(`${id}: he drives a chariot through the ford`, from.driving && now.driving && now.e >= 55, { from, now, way }); await E(() => { const m = window.__preview.game._game.c.heroControls.mount; if (m.driving) m.leaveChariot(); }); await sleep(800);
  }
  check('no error in the page', !errors.length, errors); await browser.close(); server.close();
}
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
