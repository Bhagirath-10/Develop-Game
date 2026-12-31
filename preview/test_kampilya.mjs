// The big moments of "The Fall of Kampilya" (src/game/kampilya.js; docs/design/26-big-missions.md 5.4), without a browser:
//   node test_kampilya.mjs
// The three carts (who runs to them, how one burns, how he puts it out), the gate that falls (fair: open for a car till the last second),
// the men of the line (as strong on a weak phone), and the three mission files: what is lost in act 1 is missing in acts 2 and 3, every old
// checkpoint is still one, each checkpoint makes again whom its goals need.  Each rule is also tried with its repair taken out.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

globalThis.document = { createElement: () => ({ getContext: () => null, style: {} }) }; globalThis.innerWidth = 800; globalThis.innerHeight = 360;
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, 'src/game/kampilya.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kampilya-')), at = (n, s) => { const p = path.join(dir, n); fs.writeFileSync(p, s); return p; };
const none = at('none.js', 'export const audio = { play() {} };'), fire = at('fire.js', 'import * as THREE from "three"; export const makeFire = () => new THREE.Group();'), q = at('q.js', 'export const RQ = { phone: false, lite: false };');
async function load(cut) {
  const out = path.join(dir, `m${Math.random().toString(36).slice(2)}.mjs`);
  await build({ stdin: { contents: `export * from ${JSON.stringify(SRC)}; export { RQ } from ${JSON.stringify(q)}; export * as THREE from 'three';`, resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', nodePaths: [path.join(HERE, 'node_modules')], plugins: [{ name: 'cut', setup(b) {
    b.onResolve({ filter: /audio\.js$/ }, () => ({ path: none })); b.onResolve({ filter: /big_scenes\.js$/ }, () => ({ path: fire })); b.onResolve({ filter: /quality\.js$/ }, () => ({ path: q }));
    b.onLoad({ filter: /kampilya\.js$/ }, () => { let s = fs.readFileSync(SRC, 'utf8'); if (cut) { if (!s.includes(cut[0])) throw new Error('not in the file: ' + cut[0]); s = s.replace(cut[0], cut[1]); } return { contents: s, loader: 'js', resolveDir: path.dirname(SRC) }; });
  } }] });
  return import(pathToFileURL(out));
}
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more !== '' ? ' (' + more + ')' : ''}`); if (!ok) bad++; };
const G = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')), A = G('missions/ch03_march_of_the_levy.json'), B = G('missions/ch03_karnas_charge.json'), C = G('missions/ch03_the_second_assault.json'), all = [A, B, C];
const L = new Map(G('world/locations.json').locations.map((l) => [l.id, l])), off = (id) => { const l = L.get(id); return { x: l.offset_m[0], z: -l.offset_m[1] }; }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const goals = (m) => m.stages.flatMap((s) => (s.objectives || []).map((o) => [s, o])), goalOf = (m, id) => goals(m).find(([, o]) => o.id === id)[1];

// a small world: the ground is flat, everybody walks straight
function world(M, { hero = [0, -34], men = 3, diff = 'normal', lost = [] } = {}) {
  const T = M.THREE, on = {}, flags = new Map(lost.map((f) => [f, true])), save = goalOf(A, 'save_carts'), wave = goalOf(A, 'drive_off'), V = (x, z) => new T.Vector3(x, 0, z), said = [];
  const npcs = new Map(), props = save.params.carts.list.map((c) => ({ id: c.prop, localId: c.prop, pickups: [], obj: new T.Group(), pos: V(off(c.at).x, off(c.at).z) }));
  const who = Array.from({ length: men }, (_, i) => ({ id: 'm' + i, npcId: 'npc_x_torchman_spear', pos: V(-52, 14 + i * 2), hp: 100, task: 'fight_player' })); for (const n of who) npcs.set(n.id, n);
  const entry = { men: who.map((x) => ({ x, stuck: 13, best: 1 })) }, stage = { id: 'night_raid', objectives: [save, wave] }, active = [{ def: save, state: 'active' }, { def: wave, state: 'active' }];
  const g = { bus: { on: (k, f) => (on[k] || (on[k] = [])).push(f), emit: (k, e) => (on[k] || []).forEach((f) => f(e)) }, npcs, props: new Map(), root: new T.Group(), state: { pos: V(...hero), yaw: 0, speed: 0 }, hud: { lang: 'en', toast: (s) => said.push(s) }, c: { heroControls: { tactics: { diff, release() {}, init: (n) => (n.tac = {}) } } }, heroF0() { return g.state.pos.clone(); }, sceneOf: (v) => v, onGround: (v) => v, free: (v) => v, locF0: (id) => (L.has(id) ? V(off(id).x, off(id).z) : null), acting: { perform() {} }, simT: 0,
    runner: { state: 'stage', tracker: { active } }, spawnNpc: ({ entityId }) => { npcs.set(entityId, { id: entityId, pos: V(0, 0), obj: new T.Group() }); return entityId; }, despawnNpc: (id) => { const n = npcs.get(id); if (n) n.gone = true; npcs.delete(id); } };
  const sys = { g, ctx: { stage, getFlag: (f) => flags.get(f), setFlag: (f, v) => flags.set(f, v) }, fights: { on: new Map([[wave.id, entry]]) }, entities: (id) => props.filter((p) => p.id === id), isProp: (x) => !!x.pickups, defeatEntities: () => who, foes: () => who.filter((n) => !n.down), moveThing: (x, p) => x.pos.copy(p), paceCar() {}, ways: { seen: () => true },
    step(n, to, dt, v, stop = 0) { const d = to.clone().sub(n.pos); d.y = 0; const m = d.length(); if (m > stop) n.pos.addScaledVector(d.normalize(), Math.min(v * dt, m - stop)); }, damage(x, a) { x.hp -= a; if (x.hp <= 0) { x.down = true; } } };
  const K = new M.Kampilya(sys); const run = (s, each) => { for (let t = 0; t < s; t += 0.1) { if (each) each(t); K.update(0.1); for (const n of npcs.values()) if (n.ai && !n.down) n.ai(n, g.heroF0(), 0.1); } };
  return { K, g, sys, who, props, flags, said, entry, run, save, wave, stage, start: () => g.bus.emit('ObjectiveStarted', { def: save, objectiveId: save.id }) };
}
const F = A.stages && ['ch03.cart_well_lost', 'ch03.cart_road_lost', 'ch03.cart_trees_lost'];
const rules = [
  { what: 'the gate stays open for a car till the last second, and is on the ground at the end', cut: ['FREE_M = 3.1', 'FREE_M = 1.2'], run: (M) => { const f = []; for (let t = 0; t <= 40; t += 0.25) f.push(M.gateFoot(t, 40)); const low = Math.min(...f.filter((_, i) => i * 0.25 <= 39)); return [low > 3 && f.at(-1) === 0 && f.every((v, i) => !i || v <= f[i - 1] + 1e-9), `lowest ${low.toFixed(2)} m, then ${f.slice(-4).map((v) => v.toFixed(1)).join(' ')}`]; } },
  { what: 'the drum beats faster and faster', cut: ['(b - a) *', '0 *'], run: (M) => { const c = goalOf(B, 'out_gate').params.drum, r = [0, 20, 40].map((t) => M.beatS(c, t, 40)); return [r[0] > r[1] && r[1] > r[2] && r[2] > 0.4, r.join(' ')]; } },
  { what: 'a weak phone draws fewer men of the line, and they are as strong', cut: ['9 * n / each', '9'], run: (M) => { const r = [[0, 0], [1, 0], [1, 1]].map(([p, l]) => M.menFor(4, p, l)), s = r.map((x) => x.n / x.every); return [r[0].n === 4 && r[1].n === 2 && r[2].n === 1 && Math.max(...s) - Math.min(...s) < 1e-9, r.map((x) => `${x.n} men, a blow each ${x.every.toFixed(1)} s`).join('; ')]; } },
  { what: 'from the cart farthest off he is there in time, at a jog', cut: ['BURN_S = 26', 'BURN_S = 10'], run: (M) => { const P = goalOf(A, 'save_carts').params.carts.list.map((c) => off(c.at)), m = Math.max(...P.flatMap((a) => P.map((b) => far(a, b)))); const s = 4 + m / 3.6 + M.DOUSE_S; return [s < M.BURN_S - 4, `${m.toFixed(0)} m, ${s.toFixed(0)} s of ${M.BURN_S}`]; } },
  { what: 'nobody guards: a man runs to a cart, it burns, and is lost', cut: ["this.ctx.setFlag(x.flag, true); ", ''], run: (M) => { const w = world(M); w.start(); let most = 0, burnt = 0; w.run(90, () => { most = Math.max(most, w.who.filter((n) => n.torch).length); burnt = Math.max(burnt, w.K.testApi().carts.filter((c) => c.fire).length); }); const lost = F.filter((f) => w.flags.get(f)); return [most === 1 && burnt >= 1 && lost.length >= 1 && lost.length <= 3 && w.said.some((s) => /cart is lost/.test(s)), `${lost.length} lost, ${most} torch at once`]; } },
  { what: 'who stands by the burning cart puts it out', cut: ["if (c.wet >= DOUSE_S) return 'out';", ''], run: (M) => { const w = world(M); w.start(); w.run(90, () => { const h = w.K.hot; if (h) { const d = h.clone().sub(w.g.state.pos); if (d.length() > 2) w.g.state.pos.addScaledVector(d.normalize(), 0.45); } else w.g.state.pos.set(0, 0, -34); }); return [!F.some((f) => w.flags.get(f)) && w.said.some((s) => /fire is out/.test(s)), w.said.length + ' words']; } },
  { what: 'who meets him or is struck fights: the torch falls', cut: ['if (h < 2.6) return stop();', ''], run: (M) => { const w = world(M, { men: 1 }); w.start(); let ran = false, lit = false; w.run(60, () => { const n = w.who[0]; if (w.K.hot) lit = true; if (n.torch) { ran = true; w.g.state.pos.copy(n.pos); w.g.state.pos.x += 1; } }); return [ran && !lit, ran ? 'he ran' : 'nobody ran']; } },
  { what: 'who runs to a cart is not taken away as one who cannot find the player', cut: ['if (m.x.torch) { m.stuck = 0; m.best = null; }', ';'], run: (M) => { const w = world(M); w.start(); let ok = true; w.run(20, () => { for (const m of w.entry.men) if (m.x.torch && m.was && m.stuck > 1) ok = false; for (const m of w.entry.men) { m.was = m.x.torch; m.stuck += 0.1; } }); const t = w.entry.men.some((m) => m.was); return [ok, t ? 'one runs' : 'none runs now']; } },
  { what: 'a cart lost before is not burnt again, and stays black after a retry', cut: ['if (x.lost) this.black(x);', ';'], run: (M) => { const w = world(M, { lost: [F[0]], hero: [0, 0] }); w.start(); w.run(1); return [w.g.root.children.some((o) => o.name === 'burnt_cart') && !w.props.find((p) => p.id === 'obj_cart_well').obj.visible, '']; } },
  { what: 'a shut gate lets nobody through', cut: ['if (G.foot < 1.9) this.block(G, hero);', ';'], run: (M) => { const w = world(M), at = w.g.locF0('loc_kampilya_gate_arch'); w.g.state.pos.copy(at); w.g.state.pos.z -= 3; w.g.bus.emit('ObjectiveStarted', { def: goalOf(C, 'clear_gate') }); w.run(4, () => { w.g.state.pos.z += 0.4; }); return [w.g.state.pos.z < at.z - 0.5 + 0.41, `${(at.z - w.g.state.pos.z).toFixed(1)} m before it`]; } },
  { what: 'the end of the mission takes everything away', cut: ["for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => this.clear());", ''], run: (M) => { const w = world(M); w.start(); w.g.bus.emit('ObjectiveStarted', { def: goalOf(C, 'clear_gate') }); w.g.bus.emit('ObjectiveStarted', { def: goalOf(C, 'hold') }); w.run(30); const n = w.g.root.children.length, line = w.g.npcs.size; w.g.bus.emit('MissionEnded', {}); return [n > 0 && line > 10 && !w.g.root.children.length && w.g.npcs.size === w.who.length && !w.who.some((x) => x.ai), `${n} things, ${line} people before`]; } },
];
const M = await load(); for (const r of rules) { const [ok, more] = r.run(M); check(r.what, ok, more); const [still] = r.run(await load(r.cut)); check('  ... and the check fails without it', !still); }
// the men of the line: what he saved stands beside him
{ const n = (lost) => { const w = world(M, { lost, men: 0 }); w.g.bus.emit('ObjectiveStarted', { def: goalOf(C, 'hold') }); return w.K.testApi().line.men; }, r = [[], F.slice(0, 1), F.slice(0, 2), F].map(n); check('each cart lost in act 1 is four men fewer in act 3', r.join() === '12,8,4,0', r.join(' ')); }
{ const w = world(M, { men: 3 }); for (const [i, x] of w.who.entries()) x.pos.copy(w.g.locF0('loc_kampilya_market')).x += 4 + i; w.g.bus.emit('ObjectiveStarted', { def: goalOf(C, 'hold') }); w.run(40); check('and they fight: foes at the line fall without the player', w.who.every((x) => x.down), w.K.testApi().line.hits + ' blows'); }

// ---------------------------------------------------------------- the flight is fair
{ const s = B.stages.find((x) => x.id === 'the_gate_falls'), o = goalOf(B, 'out_gate'), T = o.params.gate.seconds, way = far(off(o.params.start_at), off(o.location)) - o.radius_m, slow = way / 5.2 + 8, kinds = s.on_enter.map((a) => a.do);
  check('a slow player (5 m/s) who makes a mistake of 8 s is out of the gate in time', slow < T - 3, `${way.toFixed(0)} m, ${slow.toFixed(0)} s of ${T}`);
  check('the clock of the fail and the gate agree, and it starts after the look', s.on_enter.find((a) => a.timer === 'gate_shut').seconds === T && kinds.indexOf('look') < kinds.indexOf('start_timer') && s.fail[0].when.timer === 'gate_shut');
  check('a failure there costs only that stage', s.checkpoint === true); }

// ---------------------------------------------------------------- the three files
const asks = (x) => { const out = []; const go = (v) => { if (typeof v === 'string') { if (/^loc_/.test(v)) out.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach(go); }; go(x); return out; };
for (const m of all) check(`${m.id}: every place it names is in the list of places`, asks(m).every((l) => L.has(l)), asks(m).filter((l) => !L.has(l)).join(' '));
const OLD = { ch03_march_of_the_levy: ['the_fee', 'march', 'the_torch', 'signal_seen', 'night_raid', 'second_wave', 'to_camp'], ch03_karnas_charge: ['eager', 'drive_in', 'the_streets', 'the_roofs', 'fallen_driver', 'chase'], ch03_the_second_assault: ['orders', 'the_gate', 'hold_the_line', 'the_flank', 'surrender', 'stop_looters'] };
const lacks = (m) => OLD[m.id].filter((id) => !m.stages.some((s) => s.id === id && s.checkpoint));
for (const m of all) { check(`${m.id}: every checkpoint of the old version is still one (a save made there goes on)`, !lacks(m).length, lacks(m).join(' ')); check('  ... and the check fails without it', lacks({ ...m, stages: m.stages.filter((s) => s.id !== OLD[m.id][1]) }).length === 1); }
// a save of the old version brings none of the new people and things: each checkpoint makes whom its goals are about
const HERO = /^(item_|loc_|npc_s_sarathi$)/, names = (s) => (s.on_enter || []).filter((a) => /^spawn_/.test(a.do)).flatMap((a) => [a.id, a.npc, 'obj_' + a.id, 'obj_' + String(a.id).replace(/_\d+$/, ''), 'obj_' + a.id + 's']);
const missing = (m) => { const out = []; let have = []; for (const s of m.stages) { have = s.checkpoint ? names(s) : have.concat(names(s)); for (const o of s.objectives || []) for (const t of [o.target, ...((o.params && o.params.carts && []) || []), o.params && o.params.gate && o.params.gate.by, ...((o.params && o.params.line && o.params.line.with) || [])]) if (t && !HERO.test(t) && !have.includes(t)) out.push(`${s.id}/${o.id}: ${t}`); } return out; };
const KEPT = ['the_gate_falls/out_gate: obj_bhanu_chariot', 'quiet_street/quiet_drive: obj_bhanu_chariot', 'quiet_corner/quiet_on: obj_bhanu_chariot', 'load_two/load_two_drive: obj_bhanu_chariot', 'load_three/load_three_arrows: obj_bhanu_chariot', 'chase/lose_pursuers: obj_bhanu_chariot', 'chase/lose_pursuers: obj_panchala_chariots'];          // (he sits on it; it goes with him from checkpoint to checkpoint, in the old file too)
for (const m of all) check(`${m.id}: each checkpoint makes again whom its goals are about`, !missing(m).filter((x) => !KEPT.includes(x)).length, missing(m).filter((x) => !KEPT.includes(x)).join(', '));
check('  ... and the check fails without it', missing({ stages: C.stages.map((s) => ({ ...s, on_enter: [] })) }).length > 4);
// one way through the acts for each number of carts
const val = (c, F_) => (!c ? true : c.type === 'flag' ? (F_.get(c.flag) ?? false) === c.equals : c.type === 'not' ? !val(c.of[0], F_) : c.type === 'all' ? c.of.every((x) => val(x, F_)) : c.type === 'any' ? c.of.some((x) => val(x, F_)) : false);
// every talk that is written is heard: some action, goal or other talk names it
const unheard = (m) => { const all = JSON.stringify([m.stages, m.global_fail, m.fail, m.dialogue.map((c) => c.choices)]); return m.dialogue.map((c) => c.id).filter((id) => !all.includes(`"${id}"`)); };
for (const m of all) check(`${m.id}: every talk that is written is heard`, !unheard(m).length, unheard(m).join(' '));
check('  ... and the check fails without it', unheard({ ...B, stages: B.stages.filter((s) => s.id !== 'quiet_street') }).includes('c_quiet'));
for (let n = 0; n <= 3; n++) {
  const f = new Map(F.slice(0, 3 - n).map((x) => [x, true])), em = A.stages.find((s) => s.id === 'embers'); for (const a of em.on_enter) if (a.do === 'set_flag' && val(a.if, f)) f.set(a.flag, a.value);
  const told = em.objectives.filter((o) => o.if && val(o.if, f)).map((o) => o.params.conversation); let s = B.stages.find((x) => x.id === 'the_streets'), loads = 0; while (s && loads < 9 && s.objectives.some((o) => /_arrows$/.test(o.id))) { loads++; const go = typeof s.next === 'string' ? s.next : s.next.find((b) => val(b.if, f)).goto; s = B.stages.find((x) => x.id === go); }
  let more = 0; for (; s && s.id !== 'fallen_driver'; s = B.stages.find((x) => x.id === s.next)) more += s.objectives.reduce((k, o) => k + o.count, 0); const words = C.stages.find((x) => x.id === 'hold_the_line').on_enter.filter((a) => a.do === 'play_dialogue' && val(a.if, f));
  check(`${n} carts saved: he is told so once, Karna gets ${Math.max(1, n)} load${n > 1 ? 's' : ''}, ${more} foes on foot before the well`, told.length === 1 && loads === Math.max(1, n) && more === (n >= 2 ? 3 : 5) && words.length === 1, `${told} ${loads} ${words.map((a) => a.conversation)}`);
}
const reset = A.stages.find((s) => s.id === 'march').on_enter.filter((a) => a.do === 'set_flag' && a.value === false).map((a) => a.flag); check('played again, the night begins with all three carts', [...F, 'ch03.lost_one', 'ch03.lost_two', 'ch03.lost_all'].every((x) => reset.includes(x)));
{ const g = C.stages.find((s) => s.id === 'the_gate'), b = g.objectives.find((o) => o.params.way === 'b'); check('the river way is open unless he killed the scout', val(b.if, new Map()) && !val(b.if, new Map([['ch03.scout_killed', true]])) && val(b.if, new Map([['ch03.scout_spared', true]]))); }
// nobody is put into another, and there is room for one who falls between them (a man lies 1.9 m long)
for (const m of all) for (const s of m.stages) { const made = (s.on_enter || []).filter((a) => a.do === 'spawn_npc' && L.get(a.location) && L.get(a.location).spot && !/embers|field|market$|side_street|plain|gate_mace|ring|water_gate/.test(a.location)), out = []; for (let i = 0; i < made.length; i++) for (let j = 0; j < i; j++) if (L.get(made[i].location).at.settlement === L.get(made[j].location).at.settlement && !made[i].if && far(off(made[i].location), off(made[j].location)) < 1.9) out.push(`${made[i].id} and ${made[j].id}`); if (out.length) check(`${s.id}: nobody is put into another`, false, out.join(' ')); }
console.log(bad ? `${bad} failed` : 'all checks passed'); process.exit(bad ? 1 : 0);
