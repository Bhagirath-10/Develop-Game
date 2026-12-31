// The big moments of a big mission (src/game/set_pieces.js; docs/design/26-big-missions.md 5.1), their rules without a browser:
//   node test_set_pieces.mjs
// The roof on the rope can be held by a slow thumb and falls when nobody pulls; its men are all out in time; the bolting oxen are
// calmed; the rider is never caught and never lost; the low roofs of the lane lie clear of each other and can be walked onto;
// and the two mission files: what a goal asks of the module is there (places, people, props), and what an old save needs is made again.
// Every rule is also tried with its own repair taken out: the check must fail then.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, 'src/game/set_pieces.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pieces-'));
const none = path.join(dir, 'none.js'); fs.writeFileSync(none, 'export const audio = {}, access = {}, makeFire = 0, part = 0, plainMat = 0, plainProp = 0, MUGGER_DEEP = 0;');          // (the rules need no picture and no sound)
async function load(cuts = []) {
  const out = path.join(dir, `m${Math.random().toString(36).slice(2)}.mjs`);
  await build({ entryPoints: [SRC], outfile: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', define: { window: 'undefined' }, plugins: [{ name: 'cut', setup(b) {
    b.onResolve({ filter: /(audio|access|big_scenes|prop_plain)\.js$/ }, () => ({ path: none }));
    b.onLoad({ filter: /set_pieces\.js$/ }, () => { let s = fs.readFileSync(SRC, 'utf8'); for (const [a, c] of cuts) { if (!s.includes(a)) throw new Error('not in the file: ' + a); s = s.replace(a, c); } return { contents: s, loader: 'js' }; });
  } }] });
  return import(pathToFileURL(out));
}
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more ? ' (' + more + ')' : ''}`); if (!ok) bad++; };

// a thumb with a lag: it looks at the ring every `lag` s and answers what it saw then.  Returns the second in which the roof fell, or null
function play(M, { lag = 0.35, s = 28, lost = 0, miss = 0, idle = false }) {
  const S = new M.Strain(lost); S.sag = 0.3; let t = 0, look = 0, low = 0, k = 1; const R = () => (k = (k * 16807) % 2147483647) / 2147483647;
  while (t < s) { if (!idle && t >= look) { look = t + lag; const v = S.v + (R() - 0.5) * 2 * miss; S.held = S.held ? v < 0.7 : v < 0.55; } S.step(1 / 30); t += 1 / 30; low = Math.max(low, S.sag); if (S.sag >= 1) return { fell: t, low }; }
  return { fell: null, low, gold: S.gold };
}
const rules = {
  hold: { what: 'a normal thumb (0.35 s late) holds the roof', cut: ['this.v += dt * 0.55', 'this.v += dt * 2.4'], run: (M) => { const r = [0.2, 0.35, 0.45].map((lag) => play(M, { lag, miss: 0.05 })); return [r.every((x) => !x.fell && x.low < 0.7), r.map((x) => x.fell ? 'fell ' + x.fell.toFixed(1) : 'low ' + x.low.toFixed(2)).join(', ')]; } },
  idle: { what: 'the roof falls when nobody pulls, not before 5 s and not after 16 s', cut: ['this.sag += dt * soft *', 'this.sag += 0 *'], run: (M) => { const r = play(M, { idle: true }); return [r.fell > 5 && r.fell < 16, String(r.fell && r.fell.toFixed(1))]; } },
  easier: { what: 'after two lost tries it falls later', cut: ['1 / (1 + 0.5 * this.ease)', '1'], run: (M) => { const a = play(M, { idle: true }).fell, b = play(M, { idle: true, lost: 2 }).fell || 28; return [b > a + 2, `${a.toFixed(1)} s, then ${b.toFixed(1)} s`]; } },
  hard: { what: 'who only holds it down slips, and loses the roof', cut: ['this.sag += 0.14;', ''], run: (M) => { const S = new M.Strain(); let slips = 0; S.held = true; for (let t = 0; t < 28; t += 1 / 30) if (S.step(1 / 30) === 'slips') slips++; return [S.sag >= 1, `${slips} slips, sag ${S.sag.toFixed(2)}`]; } },
  bot: { what: 'the robot of the tests stays in the gold', cut: ['this.v < HI - 0.1', 'this.v < 2'], run: (M) => { const S = new M.Strain(); S.sag = 0.3; for (let t = 0; t < 28; t += 1 / 30) { S.held = S.bot(); S.step(1 / 30); } return [S.sag < 0.1 && S.gold > 24, `${S.gold.toFixed(1)} s in the gold`]; } },
  rider: { what: 'the rider is never caught and never out of sight, whatever the pace', cut: ['gap < far ? Math.max(4.5, v * 0.92)', 'gap < 1e9 ? v * 1.1'], run: (M) => { const out = [4, 7, 10, 12].map((v) => { let gap = 18, min = 99, max = 0; for (let t = 0; t < 80; t += 0.05) { gap += (M.fleeSpeed(gap, v) - v) * 0.05; if (t > 10) { min = Math.min(min, gap); max = Math.max(max, gap); } } return [v, min, max]; }); return [out.every(([, a, b]) => a > 6 && b < 60), out.map((x) => x.map((q) => q.toFixed(0)).join(' m/s: ').replace(/: (\d+)$/, '..$1')).join('; ')]; } },
  rides: { what: 'the rider comes to the end of his way, whatever stands at a corner of it', cut: ['this.sys.moveThing(n, this.g.onGround(V(q.x + F.off.x, 0, q.z + F.off.z)));', ''], run: (M) => { const T = (x, z) => ({ x, y: 0, z, clone() { return T(this.x, this.z); } }), n = { pos: T(3, 4) }, S = Object.create(M.SetPieces.prototype);
    S.g = { onGround: (v) => v }; S.sys = { moveThing: (x, to) => { x.pos = T(to.x, to.z); } }; const way = new M.Way([{ x: 0, z: 0 }, { x: 60, z: 0 }, { x: 60, z: 60 }]); S.F = { n, way, c: {}, s: 0, v: 0, was: null }; const h = T(-10, 0); let off = 0; for (let t = 0; t < 40; t += 0.1) { const q = way.point(Math.max(0, S.F.s - 12)); h.x = q.x; h.z = q.z; S.flee(n, h, 0.1); if (t > 3) off = Math.max(off, Math.abs(n.pos.x - way.point(S.F.s).x) + Math.abs(n.pos.z - way.point(S.F.s).z)); }
    const d = Math.hypot(n.pos.x - 60, n.pos.z - 60); return [d < 3 && off < 0.01, `${d.toFixed(1)} m from the end`]; } },
  waits: { what: 'a rider far ahead stops for one who stands still: his goal never ends without the player', cut: [' : 0; }', ' : 2.2; }'], run: (M) => { let gap = 18; for (let t = 0; t < 300; t += 0.05) gap += M.fleeSpeed(gap, 0) * 0.05; return [gap < 90, `${gap.toFixed(0)} m after 300 s`]; } },
  roof: { what: 'a low roof is walked onto by its ramp, never a step of more than 0.35 m, and stands 2 m high', cut: ['ramp: 4.4', 'ramp: 0.6'], run: (M) => { const a = { x: 0, z: 0 }, b = { x: 0, z: 34 }; let was = 0, step = 0, top = 0; for (let z = -1; z < 35; z += 0.5) { const y = M.roofUp(a, b, { x: 0.3, z }); step = Math.max(step, Math.abs(y - was)); top = Math.max(top, y); was = y; } return [step < 0.35 && top === M.ROOF.up && M.roofUp(a, b, { x: 1.5, z: 17 }) === 0, `step ${step.toFixed(2)}, top ${top}`]; } },
  way: { what: 'the place along a way that comes back beside itself is kept', cut: ['if (this.at[i] < from - 15 || this.at[i - 1] > from + 80) continue;', ''], run: (M) => { const W = new M.Way([{ x: 0, z: 0 }, { x: 200, z: 0 }, { x: 200, z: 5 }, { x: 0, z: 5 }]); const s = W.along({ x: 20, z: 4 }, 10); return [s < 40, s.toFixed(0)]; } },
};
const M = await load();
for (const [k, r] of Object.entries(rules)) { const [ok, more] = r.run(M); check(r.what, ok, more); const X = await load([r.cut]); let no; try { no = !r.run(X)[0]; } catch { no = true; } check(`  without it that fails: ${k}`, no); }

// ---- the files
const J = (p) => JSON.parse(fs.readFileSync(path.join(HERE, '..', p), 'utf8')), loc = new Map(J('game/world/locations.json').locations.map((l) => [l.id, l]));
const PIECES = { haul: (c) => ({ loc: [c.roof, c.hold, c.out], who: c.men }), circler: (c) => ({ who: [c.who] }), roofs: (c) => ({ loc: c.flat() }), flees: (c) => ({ loc: c.route, who: [c.who] }), sails: (c) => ({ loc: [c.from, c.to], who: [c.boat, c.who] }), blaze: (c) => ({ loc: [].concat(c.at || []) }), bolt: () => ({}) };
let asked = 0; const missing = [];
for (const f of fs.readdirSync(path.join(HERE, '../game/missions'))) {
  const m = J('game/missions/' + f), made = new Set(m.stages.flatMap((s) => [...(s.on_enter || []), ...(s.on_exit || [])]).filter((a) => /^spawn_/.test(a.do)).map((a) => a.id));
  for (const s of m.stages) for (const o of s.objectives || []) for (const [k, need] of Object.entries(PIECES)) if (o.params && o.params[k]) { asked++; const n = need(o.params[k]); for (const l of n.loc || []) if (!loc.has(l)) missing.push(`${m.id}/${s.id}: no place ${l}`); for (const w of n.who || []) if (!made.has(w)) missing.push(`${m.id}/${s.id}: nobody makes ${w}`); }
}
check('every place and everybody a set piece names is there', asked >= 12 && !missing.length, `${asked} asked; ${missing.join('; ') || 'nothing missing'}`);
// an old save holds the people its own file had made so far: a stage that was a checkpoint then makes whom it needs
const river = J('game/missions/ch01_teacher_in_the_river.json'), panic = river.stages.find((s) => s.id === 'panic'), arena = J('game/missions/ch01_raising_the_arena.json');
check('an old save in the river: the two men are made again, once only', ['swept', 'third'].every((id) => panic.on_enter.some((a) => a.do === 'spawn_npc' && a.id === id && a.if)) && river.stages.find((s) => s.id === 'one_arrow').on_enter.some((a) => a.do === 'set_flag' && a.flag === 'ch01r.men_out'));
{ const had = ['intro', 'clear_ground', 'measure', 'haul_timber', 'raise_pavilion', 'the_cut_rope', 'the_seats', 'go_home']; check('the checkpoints of the old arena are all still there', had.every((id) => arena.stages.some((s) => s.id === id && s.checkpoint))); }
{ const lane = arena.stages.find((s) => s.id === 'the_cut_rope').objectives[0].params, at = (id) => { const q = loc.get(id); return { x: q.offset_m[0], z: -q.offset_m[1] }; }, W = new M.Way(lane.route.map(at)); const off = lane.roofs.flat().map((id) => { const p = at(id); return Math.min(...W.pts.slice(1).map((b, i) => { const a = W.pts[i], l = Math.hypot(b.x - a.x, b.z - a.z), k = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / l / l)); return Math.hypot(a.x + (b.x - a.x) * k - p.x, a.z + (b.z - a.z) * k - p.z); })); });
  check('the low roofs lie on the way of the chase', off.every((m) => m < 0.4), off.map((m) => m.toFixed(1)).join(', ')); check('the lane is 200 to 260 m long', W.L > 200 && W.L < 260, W.L.toFixed(0)); }
// the way of a rider is one a player can ride: on the town's real tiles, no wall across it, a metre free to both sides, no tree nearer than 1.5 m.
// (He rides on his way itself, so nothing stops him.  The first one went through the city wall; the player stood before it, and the goal ended all the same)
{ const D = await import('./doc21_world.mjs'), X = await D.code(), tiles = await D.realTiles(X, D.BUILT);
  if (!tiles) console.log('   the ways of the riders: not looked at, no tiles here (TILES=<assets/tiles>)');
  else {
    const V = (x, y, z) => new X.THREE.Vector3(x, y, z), w = D.worldOf(X, tiles), spec = X.makeSpec(J('game/world/regions.json'), J('game/world/locations.json')); D.clearGround(X, w, spec); const near = X.main.near({ world: w });
    const spot = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0] * 1000, y: q[1] * 1000 }])), at = D.tilesAt(D.BUILT), trees = D.BUILT.filter((id) => fs.existsSync(path.join(at, id, `${id}_placements.json`))).flatMap((id) => { const p = JSON.parse(fs.readFileSync(path.join(at, id, `${id}_placements.json`))); return p.trees.map((t) => ({ x: p.bbox_km[0] * 1000 + t.pos[0], y: p.bbox_km[1] * 1000 + t.pos[1] })); });
    const ride = (R) => { const no = []; for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i], l = Math.hypot(b.x - a.x, b.y - a.y), d = V((b.x - a.x) / l, 0, -(b.y - a.y) / l), n = V(d.z, 0, -d.x);
      for (let s = 0; s < l; s++) { const x = a.x + (b.x - a.x) * s / l, y = a.y + (b.y - a.y) * s / l, p = V(x - 8000, 0, 9000 - y), f = near.floorAt(p, 9), say = (what) => no.push(`${what} at ${x.toFixed(0)}/${y.toFixed(0)}`); if (f === null) { say('no ground'); continue; } p.y = f;
        if (near.wallAhead(p, d, 1.4)) say('a wall before him'); else if (near.wallAhead(p, n, 1) || near.wallAhead(p, n.clone().negate(), 1)) say('a wall beside him'); if (trees.some((t) => Math.hypot(t.x - x, t.y - y) < 1.5)) say('a tree'); } } return no; };
    let ways = 0; for (const f of fs.readdirSync(path.join(HERE, '../game/missions'))) for (const s of J('game/missions/' + f).stages) for (const o of s.objectives || []) if (o.params && o.params.flees) { ways++; const no = ride(o.params.flees.route.map((id) => spot.get(id))); check(`a player can ride the whole way: ${s.id}`, !no.length, no.slice(0, 4).join('; ') || 'clear'); }
    check('at least one such way was looked at', ways > 0, String(ways)); const old = ride([[58, 20], [80, 27], [134, 26], [169, 51]].map(([x, y]) => ({ x: 9350 + x, y: 9150 + y }))); check('  the first way, through the city wall, fails here', old.some((t) => /wall before/.test(t)), old.slice(0, 2).join('; '));
  } }
fs.rmSync(dir, { recursive: true, force: true });
console.log(bad ? `SET_PIECES: ${bad} FAILED` : 'SET_PIECES: ALL PASSED'); process.exit(bad ? 1 : 0);
