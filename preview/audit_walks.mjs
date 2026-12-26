// Can every place of every mission be reached, and in the time the mission gives?  Without a browser: for each stage the
// places of its objectives in order; the way from one to the next is planned with the game's own planner (ways_land.js)
// round walls, houses and deep water, as a led person or a chariot must go; its length at the game's speeds is held
// against the stage's timers.  The stages come one after the other as the mission goes on (start_stage, next, goto), not as
// they stand in the file; one that is entered from several places is judged from each.  Nobody comes to it: the file's order.
//   node preview/audit_walks.mjs            AUDIT_CH=7,8 (only these chapters)   AUDIT_ONLY=<parts of mission ids>   AUDIT_JSON=<file>
//   AUDIT_STAGES=<file>: how far one walks in each stage, from each place it is entered from   AUDIT_ORDER=file: as it was, in the file's order
// Not looked at: the four built tiles (they have a grid of their own that needs the page; a way there counts as straight
// on), people who stand in the way, fights.  A list, not a check, but for AUDIT_STRICT.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f)));
const el = () => ({ style: {}, classList: { add() {}, remove() {} }, appendChild() {}, addEventListener() {}, setAttribute() {}, getContext: () => null });
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.document = { createElement: el, createElementNS: el, getElementById: () => null, addEventListener() {}, head: el(), body: el() };
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'audit_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs'), src = (f) => JSON.stringify(path.join(HERE, 'src', f));
fs.writeFileSync(entry, `export * as THREE from 'three'; export { LandTowns } from ${src('land/towns.js')}; export { makeSpec } from ${src('land/spec.js')}; export { LandFn } from ${src('land/height.js')}; export { LandRoads } from ${src('land/roads.js')}; export { LandWalls, WayPlan } from ${src('game/ways_land.js')};`);
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text' } });
const { THREE, LandTowns, makeSpec, LandFn, LandRoads, LandWalls, WayPlan } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });

const BUILT = [[8, 9], [8, 10], [9, 9], [9, 10]], isBuilt = (p) => BUILT.some(([a, b]) => Math.floor(p.x) === a && Math.floor(p.y) === b);
const spec = makeSpec(json('world/regions.json'), json('world/locations.json')), fn = new LandFn(spec), O = { x: 8, y: 9 };
const world = { origin: O, tiles: new Map(), tileAt: (x, y) => (isBuilt({ x, y }) ? {} : null), m: { tiles: BUILT.map(([x, y]) => ({ x, y })) }, toWorldKm: (p) => ({ x: O.x + p.x / 1000, y: O.y - p.z / 1000 }), heightAt: (p) => fn.height(O.x + p.x / 1000, O.y - p.z / 1000) };
const group = new THREE.Group(), towns = new LandTowns({ world, group, fn, spec, phone: true }), roads = new LandRoads({ world, group, fn, spec, phone: true, heightKm: (x, y) => fn.height(x, y) });
world.land = { towns, roads, spec, fn }; roads.buildGraph();
const walls = new LandWalls(world), planner = new WayPlan(world, walls, null), place = new Map(spec.spots.filter((s) => s[3]).map((s) => [s[3], { x: s[0], y: s[1] }]));
const hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * 1000, line = (p) => p.reduce((s, q, i) => s + (i ? hyp(p[i - 1], q) : 0), 0);
const V = { foot: 3.6, horse: 7, chariot: 7.5 };          // m/s: his run, a horse between trot and gallop, the chariot (systems.js SPEED)

// the whole way, part after part, dry; { ok, m, why, at }
const known = new Map();
function way(a, b, opts = {}) {
  const key = [a.x, a.y, b.x, b.y, !!opts.swim].join(); if (known.has(key)) return known.get(key); let at = a, m = 0, r = null;
  for (let k = 0; k < 40; k++) { const G = planner.plan(at, b, opts); do r = G.next(); while (!r.done); r = r.value; m += line(r.path); if (!r.ok || !r.more) break; if (hyp(at, r.end) < 5) { r = { ...r, ok: false, why: 'no headway' }; break; } at = r.end; }
  const e = r.end, res = { ok: r.ok && !r.more, m: Math.round(m), why: r.ok && !r.more ? null : r.why || 'too long', left: Math.round(hyp(e, b)), at: { x: +e.x.toFixed(3), y: +e.y.toFixed(3) } }; known.set(key, res); return res;
}
// where a cut road goes on (systems.js cutRoad, ways.js before): m metres before the goal on the way there
function cutSpot(goal, from, m) {
  const G = planner.plan(goal, from, { swim: true, horizon: Math.max(0.3, m / 1000 + 0.15) }); let r; do r = G.next(); while (!r.done); const p = r.value.path; let left = m;
  for (let i = 0; i + 1 < p.length; i++) { const d = hyp(p[i], p[i + 1]); if (left > d) { left -= d; continue; } const k = d ? left / d : 0, q = { x: p[i].x + (p[i + 1].x - p[i].x) * k, y: p[i].y + (p[i + 1].y - p[i].y) * k }; return walls.free(q, 1) || q; }
  return r.value.end;
}
const CH = (process.env.AUDIT_CH || '').split(',').filter(Boolean).map(Number), ONLY = (process.env.AUDIT_ONLY || '').split(',').filter(Boolean), list = [];
const inFile = process.env.AUDIT_ORDER === 'file', far = {}, judged = new Set();
const files = fs.readdirSync(path.join(HERE, '../game/missions')).filter((f) => f.endsWith('.json')).sort(); let legs = 0, missions = 0, timed = 0;
const chosen = files.map((f) => json('missions/' + f)).filter((d) => !(CH.length && !CH.includes(d.chapter)) && !(ONLY.length && !ONLY.some((x) => d.id.includes(x))));
// where a stage goes on to
const nexts = (s) => (Array.isArray(s.next) ? s.next.map((n) => n.goto) : [s.next]).filter(Boolean);
function judge(d, order = inFile) {
  const list = [], told = new Set(); missions++;
  towns.places.clear(); const say = (stage, what, more) => { const l = { ch: d.chapter || 0, mission: d.id, stage, what, ...more }, k = JSON.stringify(l); if (!told.has(k)) { told.add(k); list.push(l); } }; const badPlace = new Set();
  const check = (id, stage) => { const p = place.get(id); if (!p) return null; if (!isBuilt(p) && !badPlace.has(id)) { if (walls.at(p.x, p.y, 0.3) && !walls.free(p)) { badPlace.add(id); say(stage, 'the place is inside a wall', { to: id }); } else if (walls.wet(p.x, p.y)) { badPlace.add(id); say(stage, 'the place lies in deep water', { to: id }); } } return p; };
  const begin = (d.giver && d.giver.location) || d.trigger.location; let mode = 'foot';
  const ends = JSON.stringify([d.global_fail || [], ...d.stages.map((s) => s.fail || [])]);
  // one stage, entered at `from`: where he stands at its end
  const slow = new Map();          // (of a clock the worst way in is told)
  const stage = (s, from) => {
    let need = 0, all = 0; const did = [];
    for (const o of s.objectives) {
      const P = o.params || {}, to = o.location || (/^loc_/.test(o.target || '') ? o.target : null); if (!to || !place.has(to)) continue; check(to, s.id);
      mode = o.type === 'drive_chariot' || (o.type === 'race' && !/foot|swim|horse/.test(JSON.stringify([P.vehicle, P.mode, P.on_foot && 'foot', P.mount]))) || /chariot|cart|ratha/.test(P.vehicle || '') ? 'chariot' : P.mount || P.on_horse || P.mounted ? 'horse' : 'foot';
      const led = ['escort', 'follow'].includes(o.type), stops = [...(o.type === 'race' ? [P.turning_post, ...(Array.isArray(P.checkpoints) ? P.checkpoints : [])].filter((x) => place.has(x)) : []), to];
      // (a race whose road is cut begins there at once, systems.js planCut: he does not drive up to it)
      const raced = Number(P.cut_to_m) || 0; let line = null; if (o.type === 'race' && raced && place.has(from) && hyp(place.get(from), place.get(to)) > raced + Math.min(80, 2 * raced)) line = cutSpot(place.get(to), place.get(from), raced);
      for (const t of stops) {
        if (!from || !place.has(from) || (from === t && !line)) { from = t; continue; } const a = line || place.get(from); line = null; const b = check(t, s.id), straight = hyp(a, b); legs++;
        const boat = /boat|raft|ferry|row/.test(JSON.stringify([P.vehicle, P.mount, P.rowing, P.boat_ride, o.id, d.tags])); const cut = Number(P.cut_to_m) || 0, isCut = cut && o.type !== 'race' ? straight > cut + Math.min(80, 2 * cut) : false, start = isCut ? cutSpot(b, a, cut) : a; let w = way(start, b, { swim: !!P.boat_ride });
        if (!w.ok) { const sw = way(a, b, { swim: true }); say(s.id, `${mode === 'foot' ? (led ? 'one who is led' : 'on foot') : mode}: no ${sw.ok ? 'dry ' : ''}way (${w.why})`, { from, to: t, km: +(straight / 1000).toFixed(2), left: w.left, at: w.at, objective: o.id, type: o.type, cut, from_cut: isCut ? { x: +start.x.toFixed(3), y: +start.y.toFixed(3) } : undefined, boat, optional: !!o.optional, hard: !sw.ok || mode !== 'foot' || led }); if (sw.ok) w = sw; }
        const walked = isCut ? w.m + 150 : w.m; all += walked; if (!o.optional && o.type !== 'defeat' && !(o.type === 'follow' && P.catch_m)) need += walked / V[mode]; did.push(`${t} ${Math.round(walked)} m ${mode}`); from = t;
      }
    }
    const T = [...(s.on_enter || []).filter((e) => e.do === 'start_timer').map((e) => ({ id: e.timer, s: e.seconds })), ...s.objectives.filter((o) => o.time_limit_s && !['wait', 'defend', 'survive'].includes(o.type)).map((o) => ({ id: o.id, s: o.time_limit_s }))];
    if (!judged.has(d.id + s.id)) { judged.add(d.id + s.id); timed += T.length; } (far[`${d.id} | ${s.id}`] || (far[`${d.id} | ${s.id}`] = [])).push(Math.round(all));
    for (const t of T) if (need > t.s * 0.75 && need > ((slow.get(s.id + t.id) || {}).need || 0)) slow.set(s.id + t.id, { need, stage: s.id, l: [need > t.s ? 'the way takes longer than the timer' : 'the way takes most of the timer', { ends_mission: ends.includes(`"timer":"${t.id}"`) || s.objectives.some((o) => o.id === t.id), timer: t.id, has_s: t.s, need_s: Math.round(need), way: did.join(', '), hard: need > t.s && (ends.includes(`"timer":"${t.id}"`) || s.objectives.some((o) => o.id === t.id)) }] });
    return from;
  };
  if (order) { let at = begin; for (const s of d.stages) at = stage(s, at); } else {
    const by = new Map(d.stages.map((s) => [s.id, s])), seen = new Set(), ends = new Map(), Q = [[d.start_stage || d.stages[0].id, begin]];
    const go = () => { while (Q.length) { const [id, from] = Q.shift(), s = by.get(id); if (!s || seen.has(id + '|' + from)) continue; seen.add(id + '|' + from); const at = stage(s, from); ends.set(id, at); for (const n of nexts(s)) Q.push([n, at]); } };
    go(); d.stages.forEach((s, i) => { if (ends.has(s.id)) return; alone.push(`${d.id} | ${s.id}`); Q.push([s.id, i ? ends.get(d.stages[i - 1].id) : begin]); go(); });
  }
  for (const { stage: id, l } of slow.values()) say(id, ...l);
  return list;
}
const alone = []; for (const d of chosen) list.push(...judge(d));
for (const l of list) { const { ch, mission, stage, what, ...r } = l; console.log(`${ch} ${mission} | ${stage} | ${what} | ${JSON.stringify(r)}`); }
console.log(`AUDIT: ${missions} missions, ${legs} ways, ${timed} timers; ${list.length} remarks; ${judged.size} of ${chosen.reduce((n, d) => n + d.stages.length, 0)} stages, ${Object.values(far).reduce((n, l) => n + l.length, 0)} ways in${alone.length ? '; nobody comes to: ' + alone.join(', ') : ''}`);
if (process.env.AUDIT_STAGES) fs.writeFileSync(process.env.AUDIT_STAGES, JSON.stringify(far, null, 1));
if (process.env.AUDIT_JSON) fs.writeFileSync(process.env.AUDIT_JSON, JSON.stringify(list, null, 1));
// AUDIT_STRICT=side_: the missions whose id begins with this must keep it: every clock that ends the mission leaves a quarter
// of its time to one who walks the real way at the game's own pace
const STRICT = process.env.AUDIT_STRICT, late = STRICT ? list.filter((l) => l.mission.startsWith(STRICT) && l.ends_mission) : [];
for (const l of late) console.log(`FAIL  ${l.mission} ${l.stage}: ${l.way} takes ${l.need_s} s of the ${l.has_s} s of ${l.timer}`);
// and it still finds a real one: the way out for who robbed the wounded man, 184 m, put 2 km further off
let blind = false;
if (STRICT && !inFile && process.env.PROVE !== '0') {
  const d = json('missions/side_re_wounded_traveller.json'), id = 'loc_doab_fields', p = place.get(id), red = () => judge(d).filter((l) => l.stage === 'flee' && l.ends_mission).map((l) => l.need_s), now = red();
  place.set(id, { x: p.x, y: p.y + 2 }); const moved = red(); place.set(id, p); blind = !(moved[0] > (now[0] || 0) + 400);
  console.log(`${blind ? 'FAIL ' : 'PASS '} the way out 2 km further off is found: ${moved[0] || 'nothing'} s, where it is now: ${now[0] || 'nothing to say'}`);
}
if (STRICT) console.log(late.length ? `FAILED: ${late.length} clocks` : `PASSED: every clock of ${STRICT}* can be won with a quarter of its time left`);
process.exit(late.length || blind ? 1 : 0);
