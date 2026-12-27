// The car he has to mend is the one he drives: the work opens at once.  The mission's own copy of that car is hidden while he drives his, and came
// 6 m behind it: "A wheel cracks at the gate. Fit the spare. 6 m" stood there for a man on that very car until the 90 s ran out (chapter 10, by thumb).
// Every wheel_fitting of the missions is asked, with the page's own code (systems.js mount, atHand; prop_looks.js hideDriven): he drives what the
// goals before it had him drive, the copy is 6.4 m behind; which work opens at once, and which waits for him with its marker.  No browser.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), J = (f) => JSON.stringify(path.join(HERE, 'src/game', f)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'wheel_')), entry = path.join(dir, 'e.js'), out = path.join(dir, 'o.mjs');
fs.writeFileSync(entry, `export { MissionWorld } from ${J('systems.js')}; export { hideDriven } from ${J('prop_looks.js')}; export * as THREE from 'three';`); globalThis.self = globalThis;
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], alias: { three: path.join(HERE, 'node_modules/three') }, loader: { '.glsl': 'text', '.txt': 'text' } });
const { MissionWorld, hideDriven, THREE } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
let n = 0, bad = 0; const check = (name, ok, more = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${more}`); }, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);

function world() {
  const root = V(10, 0, 20), on = {}, hero = V(100, 0, 50), props = new Map(), car = { pos: hero.clone().add(root), vehicleId: null, speed: 0, yaw: 0 }, m = { driving: false, chariot: car, leaveChariot() { this.driving = false; } }, cleanup = [], blips = new Map();
  const g = { root: { position: root }, c: { heroControls: { mount: m } }, props, npcs: new Map(), heroF0: () => hero.clone(), onGround: (p) => { p.y = 0; return p; }, bus: { on: (k, f) => (on[k] ||= []).push(f), emit: (k, e) => (on[k] || []).forEach((f) => f(e)) }, hud: { setBlip: (id, b) => blips.set(id, b), clearBlip: (id) => blips.delete(id) } };
  const s = Object.create(MissionWorld.prototype), pos = (id) => { const e = cleanup.find((x) => x.localId === id); return e ? props.get(e.entityId).pos : null; };
  Object.defineProperty(s, 'ctx', { value: { cleanup, entitiesFor: (id) => cleanup.filter((e) => e.localId === id), positionOf: pos, playerDistanceTo: (id) => { const p = pos(id); return p ? flat(p).distanceTo(flat(hero)) : null; } } }); Object.assign(s, { g, vehicle: null, ox: null, gap() {}, carHere() {}, ownAside() {}, logs() {}, takeCart() {} });
  hideDriven(g); g.bus.on('PlayerVehicleChanged', (e) => { if (e.vehicle) { car.vehicleId = e.vehicle; m.driving = true; } });
  const put = (id, model, p) => { const x = { id: 'e_' + id, localId: id, model, pickups: null, pos: p.clone(), obj: new THREE.Group(), look: new THREE.Group() }; props.set(x.id, x); cleanup.push({ kind: 'prop', entityId: x.id, localId: id, model }); return x; };
  return { s, g, m, car, hero, put, blips, to: (x, z) => hero.set(x, 0, z), ride: (x, z) => { hero.set(x, 0, z); car.pos.copy(hero).add(root); } };
}
// on it, beside it, away from it, another's
const drive = (id) => { const w = world(), x = w.put(id, 'chariot_two_horse', V(101, 0, 50)); w.s.mount({ type: 'drive_chariot', target: id, params: {} }); w.ride(300, 80); x.pos.set(300, 0, 73.6); return { ...w, x, job: { at: id, objectiveId: 'fit' } }; };
{ const w = drive('obj_car'); check('he drives it, the hidden copy 6.4 m behind: at hand, no marker', w.x.obj.visible === false && w.s.atHand(w.job) && !w.blips.size, `${w.s.ctx.playerDistanceTo('obj_car')} m`); }
{ const w = drive('obj_car'); w.m.driving = false; w.to(301.5, 79.4); check('he has got off it, 2 m beside it: at hand', w.s.atHand(w.job)); }
{ const w = drive('obj_car'); w.m.driving = false; w.to(309, 80); const at = w.s.atHand(w.job), b = [...w.blips.values()][0]; check('9 m from it: he walks back, and the marker stands on the car that is seen', !at && b && flat(b.pos).distanceTo(V(300, 0, 80)) < 0.1, JSON.stringify(b && b.pos)); }
{ const w = drive('obj_car'); w.to(330, 80); check('his car 30 m off: all as before', !w.s.atHand(w.job) && w.x.pos.z === 73.6); }
{ const w = drive('obj_car'); w.put('obj_broken_cart', 'cart_broken', V(300, 0, 90)); check('another car 10 m off, he on his: he goes there', !w.s.atHand({ at: 'obj_broken_cart', objectiveId: 'fit' })); check('and 5 m off: at hand, as before', (w.ride(300, 85), w.s.atHand({ at: 'obj_broken_cart', objectiveId: 'fit' }))); }
{ const w = world(), x = w.put('obj_car', 'chariot_two_horse', V(100, 0, 58)); w.car.vehicleId = 'obj_car'; check('one that stands there and that he has not driven: as before, 8 m to go', !w.s.atHand({ at: 'obj_car', objectiveId: 'fit' }) && x.pos.z === 58); }

// every wheel of the missions.  AT ONCE: the goals before it had him drive that car, and he is still on it (ch12_the_spies_return: he gets off for a talk
// first, then the car stands where he left it)
const AT_ONCE = ['ch09_the_crystal_floor/the_yoke', 'ch10_the_second_summons/the_wheel', 'ch11_the_cattle_expedition/the_wheel', 'ch12_the_northern_raid/the_wheel_off', 'ch12_the_spies_return/the_axle', 'side_job_suta_driver/pulled_pin'], seen = [];
const M = path.join(HERE, '../game/missions'); for (const f of fs.readdirSync(M).filter((x) => x.endsWith('.json')).sort()) { const d = JSON.parse(fs.readFileSync(path.join(M, f), 'utf8')); let w = world(), last = null;
  for (const st of d.stages || []) { for (const a of st.on_enter || []) if (a.do === 'spawn_prop' && a.id && !w.s.ctx.cleanup.some((e) => e.localId === a.id)) w.put(a.id, a.model || '', V(100, 0, 50));
    for (const o of st.objectives || []) { if (o.type === 'drive_chariot' && !/boat|raft|ferry/.test(JSON.stringify(o.params || {}))) { try { w.s.mount(o); last = w.s.vehicle; } catch (e) { console.log(`  ${d.id}/${o.id}: ${e.message}`); } }
      if (o.minigame !== 'wheel_fitting' || !o.target || o.show_blip === false) continue; const id = `${d.id}/${st.id}`; w.ride(300, 80); const e = w.s.ctx.cleanup.find((x) => x.localId === o.target); if (!e) { const at = !!w.s.atHand({ at: o.target, objectiveId: o.id }); console.log(`   ${at ? 'at once  ' : 'he walks '} ${id} ${o.target}: the mission put no such car there, so there is nothing to walk to`); if (at && last) seen.push(id); continue; }
      // (his own copy came 6.4 m behind him; another thing stands 8 m off)
      const x = w.g.props.get(e.entityId); x.pos.set(300, 0, w.m.driving && last === o.target ? 73.6 : 72); const at = !!w.s.atHand({ at: o.target, objectiveId: o.id }); console.log(`   ${at ? 'at once  ' : 'he walks '} ${id} ${o.target}${last ? ` (he drove ${last})` : ''}`); if (at) seen.push(id); } } }
check('at once: only where he drove that car', JSON.stringify(seen) === JSON.stringify(AT_ONCE), JSON.stringify(seen));
console.log(bad ? `OWN WHEEL: FAILED (${bad} of ${n})` : `OWN WHEEL: ALL PASSED (${n})`); process.exit(bad ? 1 : 0);
