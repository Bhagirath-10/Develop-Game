// The lines of fire of the missions (wood_on_fire_N: big_scenes.js, dangers.js).  Without a browser:
//   1. such a line lies on the land: each tree and each flame stands on the ground under it, also on a steep hill (half of
//      it hung in the air and half was in the earth);
//   2. what stands beside its flames is not burnt: the hot ground is as long as the line, not always 120 m;
//   3. nobody and nothing of a mission stands in it, and the ways between the places of its stages do not lead through it
//      (of a road that is cut only what he walks; a boy who runs to the fire is caught before it);
//   4. a fire that comes after him while he leads somebody is no faster than an old man walks with him.
//   5. it keeps 8 m behind the last of those he leads, not behind him, and no flame of it and no burning branch is on a person
//      (Sanjaya walked in the flames while the hero was out of them).
//   node test_fires.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { code } from './doc21_world.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8'));
let bad = 0; const ok = (yes, text) => { if (!yes) bad++; console.log(`${yes ? 'PASS' : 'FAIL'} ${text}`); };
const M = await code(), T = M.THREE, spec = M.makeSpec(read('world/regions.json'), read('world/locations.json')), land = new M.LandFn(spec), spot = new Map(spec.spots.filter((q) => q[3]).map((q) => [q[3], { x: q[0] * 1000, y: q[1] * 1000 }]));
const h = (x, y) => land.height(x / 1000, y / 1000), FIRE = /^wood_on_fire(_\d+)?(_low|_high)?(_t\d+)?$/;
const g = { bus: { on() {} }, props: new Map(), hero: new T.Vector3(), heroF0() { return this.hero; }, sceneOf: (v) => v, world: { heightAt: (v) => h(v.x, -v.z) } }, D = new M.Dangers({ g });
const line = (model, p) => { const look = M.bigProp(model); look.position.set(p.x, h(p.x, p.y), -p.y); return { model, look }; };
let worst = 0, steep = 0, n = 0, ways = 0; const inIt = [], fast = [];
for (const f of fs.readdirSync(path.join(HERE, '../game/missions')).filter((x) => x.endsWith('.json')).sort()) {
  const m = read('missions/' + f), live = new Map(), last = new Map(); let from = null;
  for (const s of m.stages || []) {
    { const b = (m.stages || []).filter((q) => last.has(q.id) && JSON.stringify(q.next || '').includes(`"${s.id}"`)); from = b.length ? last.get(b[b.length - 1].id) : null; }          // (the stage he comes from, not the one before it in the file: a night has two sides)
    const puts = (s.on_enter || []).filter((a) => a.do === 'spawn_prop' || a.do === 'spawn_npc');
    for (const a of s.on_enter || []) if (a.do === 'spawn_prop' && FIRE.test(a.model)) live.set(a.id, [a, spot.get(a.location)]); else if (a.do === 'despawn') live.delete(a.id);
    g.props = new Map(); for (const [id, [a, p]] of live) if (p) {
      const x = line(a.model, p); n++; g.props.set(id, x); g.hero.copy(x.look.position); D.layT = 0; D.lay(1); const tree = x.look.children.find((q) => q.name !== 'big_fire').geometry.attributes.position, feet = x.look.userData.feet, low = new Map();
      for (let i = 0; i < tree.count; i++) { const k = feet[i * 2] + ',' + feet[i * 2 + 1]; low.set(k, Math.min(low.get(k) ?? 1e9, tree.getY(i))); }          // (a trunk goes about half a metre to one metre into the ground)
      let a0 = 1e9, a1 = -1e9; for (const [k, y] of low) { const [ax, az] = k.split(',').map(Number), S = Math.sin(x.look.rotation.y), C = Math.cos(x.look.rotation.y), lx = ax * C + az * S, lz = az * C - ax * S, at = h(p.x + lx, p.y - lz), off = x.look.position.y + y - at; if (at < 0.65) continue; worst = Math.max(worst, off, -1.6 - off); a0 = Math.min(a0, at); a1 = Math.max(a1, at); } steep = Math.max(steep, a1 - a0);
    }
    const V = (p) => new T.Vector3(p.x, h(p.x, p.y), -p.y);
    if (g.props.size) for (const a of puts) { const p = spot.get(a.location); if (p && !(a.do === 'spawn_prop' && FIRE.test(a.model)) && D.hot(V(p), 3)) inIt.push(`${m.id}/${s.id}: ${a.id} stands in it`); }
    for (const o of s.objectives || []) {
      const P = o.params || {}, to = spot.get(o.location || (/^loc_/.test(o.target || '') ? o.target : null)), F = P.fire_front;
      if (F && ['escort', 'follow'].includes(o.type) && !(F.speed <= 1.5)) fast.push(`${m.id}/${o.id}: ${F.speed} m/s`);
      if (!to) continue; if (from && g.props.size) { ways++; const l = Math.hypot(to.x - from.x, to.y - from.y); for (let k = 0; k <= l; k += 2) { if (P.catch_m || (P.cut_to_m && l > P.cut_to_m && k > 15 && l - k > P.cut_to_m)) continue; const t = l ? k / l : 0; if (D.hot(V({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }), 3)) { inIt.push(`${m.id}/${s.id}/${o.id}: the way there leads through it`); break; } } } from = to;
    }
    last.set(s.id, from);
  }
}
ok(n > 0 && worst < 0.7, `the trees of ${n} lines of fire stand on the ground, on up to ${steep.toFixed(0)} m from end to end (worst: ${worst.toFixed(2)} m off)`);
{ const x = line('wood_on_fire_40', { x: 11240, y: 14640 }); g.props = new Map([['a', x]]); const at = (m) => D.hot(x.look.position.clone().add(new T.Vector3(m, 0, 0))); ok(at(0) && at(20) && !at(26) && !at(-26), 'it burns as far as its flames go, not beside them'); }
for (const [model, on] of [['burning_pyre', [[0, 0]]], ['burning_pyre_smoky', [[0, 0]]], ['pyre_field_burning', [[0, 0], [-8, 5], [-16.5, -8.5]]]]) { const x = line(model, { x: 11240, y: 14640 }); g.props = new Map([['a', x]]); const at = (a, b) => D.hot(x.look.position.clone().add(new T.Vector3(a, 0, b)));
  ok(on.every(([a, b]) => at(a, b) && at(a + 1.5, b) && at(a, b + 2.1) && !at(a + 2.6, b) && !at(a, b - 2.6)) && !at(4, -11) && !D.hot(x.look.position.clone(), 0, true), `${model}: too hot on its logs and a step beside them, not 2.6 m away, nor on the far side of the ground, nor for one whom a scene holds`); }
{ const x = line('lac_house_burning', { x: 11240, y: 14640 }); g.props = new Map([['a', x]]); const at = (a, b) => D.hot(x.look.position.clone().add(new T.Vector3(a, 0, b))); ok(at(4, -11) && !at(4, 2), 'the burning house of lac: in it, not before it'); }
ok(!inIt.length, `nobody stands in the fire, and none of ${ways} ways leads through it${inIt.length ? ': ' + inIt.join('; ') : ''}`);
ok(!fast.length, `a fire behind somebody who is led comes at a walk${fast.length ? ': ' + fast.join('; ') : ''}`);
// (the cow he need not bring has a long way too, which is cut only when he sets out for it: nothing burnt and nothing fell while she stood tied)
// he is set down at the hermitage after the line behind him began (a Retry, a cut): it begins again behind him there, and still comes nearer after that
{ const to = spot.get('loc_elders_hermitage'), P = (x, y) => new T.Vector3(x, h(x, y), -y), goal = P(to.x + 180, to.y - 40), S = { cutsNow: [{ d: { optional: true } }], hurtHero() {} }, G = Object.assign(g, { props: new Map(), root: new T.Group(), runner: { state: 'stage' }, state: { yaw: 0 }, hud: { lang: 'en', toast() {} }, onGround: (v) => { v.y = h(v.x, -v.z); return v; } }), E = new M.Dangers(Object.assign(S, { g: G }));
  const gap = () => G.hero.clone().sub(E.front.pos).setY(0).length(), ahead = () => G.hero.clone().sub(E.front.pos).setY(0).dot(E.front.dir); G.hero.copy(P(to.x - 600, to.y - 250)); E.startFront({ id: 'x' }, { model: 'wood_on_fire_70', speed: 1.2, behind_m: 40 }, goal); G.hero.copy(P(to.x, to.y)); E.update(0.05); const a = [gap(), ahead()]; for (let i = 0; i < 200; i++) E.update(0.05);
  ok(Math.abs(a[0] - 40) < 1 && a[1] > 39 && ahead() < 30 && ahead() > 25 && Math.abs(E.front.o.position.distanceTo(G.hero) - ahead()) < 6, `the line of fire that comes after him is ${a[0].toFixed(0)} m behind him where he was set down, ${ahead().toFixed(0)} m after ten seconds`); }
{ const run = (M2) => {
    const to = spot.get('loc_elders_hermitage'), P = (x, y) => new T.Vector3(x, h(x, y), -y), goal = P(to.x + 400, to.y - 90), old = { pos: P(to.x, to.y), lead: {}, gone: false }, sits = { pos: P(to.x - 60, to.y + 12), gone: false };
    const G = Object.assign(g, { hero: P(to.x + 4, to.y - 1), props: new Map(), npcs: new Map([['s', old], ['g', sits]]), root: new T.Group(), sys: {}, runner: { state: 'stage' } }), E = new M2.Dangers({ g: G, cutsNow: [], hurtHero() {} }), w = goal.clone().sub(G.hero).setY(0).normalize();
    E.startFront({ id: 'x' }, { model: 'wood_on_fire_70', speed: 2.4, behind_m: 30 }, goal); E.falls = { id: 'x', at: null, within: 40, every: 1.5, t: 0.5, told: true }; let least = 99, burnt = 0, fell = 0, on = 0; const at = E.front.o.children.find((m) => m.name === 'big_fire').geometry.attributes.at;
    for (let i = 0; i < 1600; i++) { G.hero.addScaledVector(w, 0.07); if (i % 400 < 250) old.pos.addScaledVector(w, 0.075); for (const v of [G.hero, old.pos]) v.y = h(v.x, -v.z); E.update(0.05);
      const F = E.front.o; if (old.pos.distanceTo(G.hero) < 38) least = Math.min(least, old.pos.clone().sub(F.position).setY(0).dot(E.front.dir)); const D = E.drop; if (D && D.down) { fell++; if (E.beam.children[1].material.uniforms.power.value > 0.5 && Math.hypot(old.pos.x - D.at.x, old.pos.z - D.at.z) < 2.6) on++; }
      F.updateMatrixWorld(true); for (const q of [old, sits]) for (let k = 0; k < at.count; k += 3) { const v = new T.Vector3().fromBufferAttribute(at, k).applyMatrix4(F.matrixWorld); if (Math.hypot(v.x - q.pos.x, v.z - q.pos.z) < 2.5 && v.y > h(q.pos.x, -q.pos.z) - 2) { burnt++; break; } } }
    return { least: +least.toFixed(1), burnt, fell, on }; };
  const now = run(M), C = await code([['game/dangers.js', 'led(hero) { return ', 'led(hero) { return []; return '], ['game/dangers.js', 'manAt(x, z, m) { ', 'manAt(x, z, m) { return null; ']]), was = run(C);
  ok(now.least >= 8 && !now.burnt && now.fell > 20 && !now.on, `it stays behind the last of his people, and no flame and no burning branch is on a person ${JSON.stringify(now)}`); ok(was.least < 0 && was.burnt > 0 && was.on > 0, `without the rules it is on them ${JSON.stringify(was)}`); }
{ const X = (model, m) => { const x = line(model, { x: 11240 + m, y: 14640 }); return [model + m, x]; }, seen = (list) => { g.props = new Map(list); g.npcs = new Map(); g.hero = new T.Vector3(11240, 0, -14640); const E = new M.Dangers({ g }); E.lay(1); return list.filter(([, x]) => x.look.children.every((o) => o.visible)).map(([k]) => k).join(' '); };
  const near = [X('wood_on_fire_50_high', 55), X('wood_on_fire_60_high', 57), X('wood_on_fire_50_high_t90', 60)], far = [X('wood_on_fire_110', 455), X('wood_on_fire_30_low', 700), X('wood_on_fire_40_high', 600)], a = seen([...near, ...far]), b = seen(far);
  ok(a.split(' ').length === 4 && /high600$/.test(a) && b === 'wood_on_fire_110455 wood_on_fire_40_high600', `far off low flames are not drawn, a wood's only when nothing burns close by: ${a} | ${b}`); }
console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
