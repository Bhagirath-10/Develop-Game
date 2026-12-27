// No two people of a mission stand in one another when a scene of the story begins: by the game's own slotFor() (a ring of 2.2 m round the place) and
// onlyOnce(), for every stage of every mission that begins with a scene.  The ring comes round after three: the 4th person at one place was set on the 1st.
// solid.js moves people apart only by and by, and in the last throw of the dice (ch10) the first pictures showed a king with two faces.
// Who was sent somewhere, follows, rides or lies there is left out, and so is who stands far from everybody who speaks.
//   node preview/test_scene_apart.mjs        LIST=1: every pair      APART_M=0.6
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'apart_')), out = path.join(dir, 'o.mjs'), MIN = +(process.env.APART_M || 0.6);
for (const [k, v] of Object.entries({ window: globalThis, matchMedia: () => ({ matches: false, addEventListener() {} }), location: { search: '', href: 'http://x/' }, localStorage: { getItem: () => null, setItem() {} }, addEventListener() {}, document: { createElement: () => ({ getContext: () => null, style: {} }), addEventListener() {} } })) if (globalThis[k] === undefined) globalThis[k] = v;
await build({ stdin: { contents: "export { Game } from './game.js'; export { onlyOnce } from './comings.js'; export * as THREE from 'three';", resolveDir: path.join(HERE, 'src/game') }, outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'error' });
const { Game, onlyOnce, THREE } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
const json = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f), 'utf8')), LOC = new Map(json('locations.json').locations.map((l) => [l.id, l])), POI = new Map();
for (const r of json('regions.json').regions) for (const p of [...(r.poi || []), ...(r.settlements || [])]) POI.set(p.id, { x: p.pos_km[0], y: p.pos_km[1] });
const place = (id, n = 0) => { const l = LOC.get(id); if (!l || n > 6) return POI.get(id) || null; const a = l.at || {}, own = l.pos_km ? { x: l.pos_km[0], y: l.pos_km[1] } : place(a.location ?? a.poi ?? a.settlement, n + 1), o = l.offset_m || [0, 0]; return own && { x: own.x + o[0] / 1000, y: own.y + o[1] / 1000 }; };
const V = (p) => new THREE.Vector3(p.x * 1000, 0, -p.y * 1000), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// (carts, beasts, crowds that are drawn as many, the lying and the riding have rules of their own)
const APART = /chariot|cart|wagon|horse|elephant|bullock|cow|cattle|herd|mule|(^|_)ox|deer|chital|dog|goat|boat|raft|ship|crowd|column|army|line|_x\d|lying|dead|corpse|bier|litter|covered|body|sleep|wounded|baby|child_in|bird|crow|vulture|jackal|wolf|bull|calf|stallion|mare|fish|snake/;
// what is known and left for later (none since the second ring, src/game/second_ring.js); a scene that is not on the list may not join it
const LATER = new Set((process.env.LATER_OFF ? '' : fs.existsSync(path.join(HERE, 'scene_apart_later.txt')) ? fs.readFileSync(path.join(HERE, 'scene_apart_later.txt'), 'utf8') : '').split('\n').map((l) => l.split('#')[0].trim()).filter(Boolean));
const nexts = (s) => (typeof s.next === 'string' ? [s.next] : (Array.isArray(s.next) ? s.next : s.branches || []).map((b) => b.goto)).filter((x) => x && x !== 'pass' && x !== 'fail');
function world() {
  const G = Object.assign(Object.create(Game.prototype), { npcs: new Map(), slots: new Map(), locs: LOC, rangeDir: null, runner: null, places: null, leavers: { away: (c, e) => G.npcs.delete(e.entityId) } }); let k = 0; G.hero = V({ x: 0, y: 0 });
  G.heroF0 = () => G.hero; G.locF0 = (id) => { const p = place(id); return p && V(p); }; G.onGround = (v) => v; G.spot = (v) => v; G.ground = () => 5; G.world = { heightAt: () => 5 }; G.sceneOf = (v) => v; G.despawnNpc = (id) => G.npcs.delete(id);
  G.put = (a) => { for (const [id, n] of [...G.npcs]) if (n.localId === a.id) { if (a.location && n.at === a.location && !/^npc_x_|^npc_[as]_/.test(a.npc)) continue; G.npcs.delete(id); } const req = { npcId: a.npc, localId: a.id, model: a.model || '', location: a.location }, pos = onlyOnce(G, req, a.location ? G.locF0(a.location) : G.hero) || Game.prototype.slotFor.call(G, req), id = 'e' + ++k; G.npcs.set(id, { id, npcId: a.npc, localId: a.id, model: a.model || '', at: a.location, pos: pos.clone(), task: a.task || null, a }); };
  G.task = (a) => { for (const n of G.npcs.values()) if (n.localId === a.id || (n.localId || '').replace(/_\d+$/, '') === a.id) { n.moved = !['idle', 'stand_guard', 'talk', 'pray', 'sit'].includes(a.task) || n.moved; } };
  return G;
}
// what is said between two only: who stood in that room in an earlier stage has gone (the queen heard them whisper about her own brother)
const ALONE = { 'ch12_the_new_sairandhri/night': ['draupadi', 'kichaka'] }, alone = new Set(Object.keys(ALONE)), hears = new Set();
let scenes = 0, looked = 0; const bad = new Map(), D = path.join(HERE, '../game/missions');
for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), at = new Map(m.stages.map((s) => [s.id, s])), from = new Map([[m.start_stage, null]]), q = [m.start_stage];
  while (q.length) { const s = q.shift(); for (const n of nexts(at.get(s) || {})) if (!from.has(n)) { from.set(n, s); q.push(n); } }
  for (const st of m.stages) {
    const convs = [...(st.on_enter || []).filter((a) => a.do === 'play_cutscene').map((a) => a.conversation), ...(st.objectives || []).filter((o) => o.type === 'watch_cutscene').map((o) => (o.params || {}).conversation || o.target)].filter(Boolean); if (!convs.length || !from.has(st.id)) continue;
    const way = []; for (let k = st.id; k; k = from.get(k)) way.unshift(k); const G = world(); let before = [], here = m.trigger && place(m.trigger.location); if (here) G.hero = V(here);
    // (once more from its beginning, as after a Retry: the ring goes on from where it was)
    for (const again of [false, true]) {
      if (again) { const were = before; G.npcs.clear(); for (const w of were) { G.put(w.a); if (w.moved) for (const n of G.npcs.values()) if (n.localId === w.a.id) n.moved = true; } }          // (all who were there as the stage began come again, one after the other)
      for (const id of again ? way.slice(-1) : way) { const s = at.get(id); if (id === st.id && !again) before = [...G.npcs.values()].map((n) => ({ a: n.a, moved: n.moved })); for (const a of s.on_enter || []) if (a.do === 'spawn_npc') G.put(a); else if (a.do === 'set_npc_task') G.task(a); else if (a.do === 'despawn') for (const [k, n] of [...G.npcs]) if (n.localId === a.id || (n.localId || '').replace(/_\d+$/, '') === a.id) G.npcs.delete(k);
        if (id !== st.id) { for (const a of s.on_exit || []) if (a.do === 'spawn_npc') G.put(a); else if (a.do === 'set_npc_task') G.task(a); else if (a.do === 'despawn') for (const [k, n] of [...G.npcs]) if (n.localId === a.id) G.npcs.delete(k); for (const o of s.objectives || []) if (!o.optional && o.location && place(o.location)) G.hero = V(place(o.location)); } }
      const says = new Set(convs.flatMap((c) => ((m.dialogue || []).find((d) => d.id === c) || { lines: [] }).lines).flatMap((l) => [l.speaker, l.view])), L = [...G.npcs.values()].filter((n) => !n.moved && !APART.test(`${n.model} ${n.localId}`)), S = L.filter((n) => says.has(n.npcId) || says.has(n.localId)); scenes++;
      const words = ALONE[`${m.id}/${st.id}`]; if (words) { alone.delete(`${m.id}/${st.id}`); for (const n of G.npcs.values()) if (!words.includes(n.localId) && S.some((s) => s !== n && flat(s.pos, n.pos) < 15)) hears.add(`${m.id}/${st.id}: ${n.localId} stands with them and hears it${again ? ', after a Retry' : ''}`); }
      for (const [i, a] of L.entries()) for (const b of L.slice(i + 1)) { looked++; const d = flat(a.pos, b.pos); if (d >= MIN || !S.some((s) => s === a || s === b || flat(s.pos, a.pos) < 8)) continue; const key = `${m.id}/${st.id}`, l = bad.get(key) || new Map(); if (!l.has(`${a.localId} + ${b.localId}`)) l.set(`${a.localId} + ${b.localId}`, `${d.toFixed(2)} m at ${a.at}${again ? ', after a Retry' : ''}${flat(a.pos, G.hero) > 20 ? `, ${Math.round(flat(a.pos, G.hero))} m from the hero` : ''}`); bad.set(key, l); }
    }
  }
}
const red = [...bad].filter(([k]) => !LATER.has(k)), gone = [...LATER].filter((k) => !bad.has(k));
for (const [k, l] of process.env.LIST ? bad : red) console.log(`${LATER.has(k) ? 'LATER' : 'FAIL '} ${k}: ${[...l].map((x) => x.join(' ')).join('; ')}`);
for (const k of gone) console.log(`FAIL  ${k} is on the list of what is left for later and is in order: take it off`);
for (const x of alone) hears.add(`${x} is no longer a stage that begins with a scene`); for (const x of hears) console.log(`FAIL  ${x}`);
const few = scenes < 300; if (few) console.log(`FAIL  only ${scenes} scenes looked at`);
console.log(red.length || gone.length || few || hears.size ? `FAILED: ${red.length + gone.length + (few ? 1 : 0) + hears.size}` : `PASSED: ${scenes} beginnings of scenes, ${looked} pairs, none new nearer than ${MIN} m; ${LATER.size} left for later by name`); process.exit(red.length || gone.length || few || hears.size ? 1 : 0);
