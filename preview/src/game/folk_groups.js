// A group of people that a mission puts down as one thing ("group_pandavas_kunti", "girls_group_x6"): led, gathered, cut
// loose or counted by the player, and until now drawn as nothing (prop_plain.js: null), so he led an empty street home.
// Here real people stand for it: they walk with the thing when it is led (systems.js keepNear), stand at its marks while
// they are gathered or counted, go off when their ropes are cut, and sit in the boat when it lies beside one.
//   folkOf(model)      who they are: [npc id or null, model][]; null: no group of people (the test reads it)
//   Folk: add(prop), task(n, hero, dt) from systems.npcTask, tick(dt)
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const same = (n, ...m) => Array.from({ length: n }, (_, i) => [null, m[i % m.length]]);
const GROUPS = [
  [/^group_pandavas_kunti/, [['npc_kunti', 'queen_travel'], ['npc_yudhishthira', 'prince_travel'], ['npc_bhima', 'prince_travel'], ['npc_arjuna', 'prince_travel'], ['npc_nakula', 'prince_travel'], ['npc_sahadeva', 'prince_travel']]],
  [/^escort_group/, []],          // (the people the mission has already put there: the Naga and his old father)
  [/^naga_family_groups/, [[null, 'forest_woman'], [null, 'forest_fighter'], [null, 'forest_woman_old'], [null, 'naga_boy']]],
  [/^carter_bound/, same(3, 'carter_bound')], [/^pilgrim_group/, same(3, 'pilgrim', 'pilgrim_old', 'pilgrim_woman')],
  [/^girls_group/, same(4, 'maid_young')],
  [/^torch_bearers_line/, same(4, 'torch_bearer')], [/^listeners_mats/, same(5, 'listener_prince_seated')],
  [/^wounded_soldier_group/, same(4, 'soldier_wounded', 'soldier_wounded', 'soldier_lying')],          // (they were four covered dead)
  [/^funeral_people/, [[null, 'priest'], [null, 'widow_mourner'], [null, 'priest_old'], [null, 'mourner'], [null, 'widow_mourner_old']]],          // (round a pyre: two priests, those who mourn)
  [/^street_front/, same(6, 'townsman_crowd', 'townswoman_crowd', 'townsman_crowd_young', 'townswoman_crowd_old', 'townsman_crowd_old')],          // (the first row of a street full of people: big_scenes.js draws the ones far behind)
  [/^gift_crowd/, same(5, 'townsman_crowd', 'townswoman_crowd_old', 'townswoman_crowd', 'townsman_crowd_young')],          // (they only reach for the gifts, from behind the cart; sent on, they stand in a line)
];
export function folkOf(model) { for (const [re, who] of GROUPS) if (re.test(model || '')) return who; return null; }
const RING = /^listeners_mats|^street_front|^funeral_people|^gift_crowd/;          // (they sit in half a ring round the thing's place, each turned to it; the street's first row stands all round it, 10 m out)
// where each stands round the thing's place: two by two behind one another, never on the hero's own spot
const inLine = (i, yaw) => V(-Math.sin(yaw) * i * 1.15, 0, -Math.cos(yaw) * i * 1.15);          // (one behind the other)
const slot = (i, yaw) => { const a = i % 2 ? 0.75 : -0.75, b = 0.4 + Math.floor(i / 2) * 1.25; return V(Math.cos(yaw) * a - Math.sin(yaw) * b, 0, -Math.sin(yaw) * a - Math.cos(yaw) * b); };

export class Folk {
  constructor(sys) { this.sys = sys; this.groups = new Map(); }
  add(p) {
    const who = folkOf(p.model), g = this.sys.g; if (!who) return;
    const G = { p, who: [], yaw: Math.atan2(g.heroF0().x - p.pos.x, g.heroF0().z - p.pos.z), at: p.pos.clone(), hurt: /^wounded/.test(p.model) }; this.groups.set(p.id, G);
    who.forEach(([npcId, model], i) => {
      const n = g.npcs.get(g.spawnNpc({ npcId, model, localId: `${p.localId || p.id}_folk${i + 1}`, entityId: `${p.id}_folk${i + 1}` })); if (!n) return;
      n.folk = { G, i }; n.task = null; if (!npcId) n.retired = true;          // (nobody of the story: no name over him, no talk)
      this.sys.moveThing(n, g.onGround(g.free(p.pos.clone().add(slot(i, G.yaw)), 3, 0.5))); G.who.push(n);
    });
    if (RING.test(p.model)) G.ring = G.who.map((_, i) => { const wide = /^street/.test(p.model), a = G.yaw + (/^gift/.test(p.model) ? Math.PI : 0) + (i - (G.who.length - 1) / 2) * (wide ? 1.05 : 0.55), r = wide ? 9.6 + (i % 3) * 0.5 : 3.4; return g.onGround(g.free(p.pos.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r)), 3, 0.5)); });
    if (!who.length) { const near = [...g.npcs.values()].filter((n) => !n.gone && !n.down && !n.folk && !n.ai && !this.sys.isFoe(n) && far(n.pos, p.pos) < 10), k = Number((/_(\d+)$/.exec(p.model) || [])[1]) || near.length;
      for (const n of near.slice(-k)) { n.folk = { G, i: G.who.length, own: true }; G.who.push(n); } }          // (as many as its name says, those who came last: the captain of the picket walked along with the family he had told him to turn back)
  }
  // the boat they lie low in: put down beside them in the same stage
  boat(G) { for (const b of this.sys.g.props.values()) if (b !== G.p && /boat/.test(b.model || '') && far(b.pos, G.at) < 8 && far(b.pos, G.p.pos) < 40) return b; return null; }
  // two by two on the floor of the boat, from the bow back: 1.7 m from row to row in a long one, 0.7 in a dugout
  seat(n) {
    const { G, i } = n.folk, y = G.boat.look ? G.boat.look.rotation.y : 0, long = /boat_sail/.test(G.boat.model || ''), a = (i % 2 ? 1 : -1) * (long ? 0.38 : 0.41), b = long ? 2 - Math.floor(i / 2) * 1.7 : 0.48 - Math.floor(i / 2) * 0.69;
    const q = G.boat.pos.clone().add(V(Math.cos(y) * a + Math.sin(y) * b, long ? 0.36 : 0.12, -Math.sin(y) * a + Math.cos(y) * b));
    n.task = 'sit'; n.yaw = y; n.obj.rotation.y = y; this.sys.moveThing(n, q);
  }
  carried(boat) { for (const G of this.groups.values()) if (G.boat === boat) for (const n of G.who) if (!n.gone) this.seat(n); }          // (tow.js: it has just been pulled a step on)
  task(n, hero, dt) {
    const { G, i } = n.folk, g = this.sys.g, p = G.p, was = n.pos; n.speed = 0;
    if (n.freed) { n.freed += dt; if (n.freed > 1.5) this.sys.step(n, n.freedTo, dt, G.hurt ? 1.1 : 2.4, 0.5); return true; }          // (a wounded man limps)
    if (G.boat) { this.seat(n); return true; }
    if (n.rig && /^street_front/.test(p.model)) n.rig.plain = true;          // (six together, 10 m from the ones they greet: the light body each, or they cost 400,000 triangles)
    if (G.ring) { if (far(was, G.ring[i]) > 0.5) this.sys.moveThing(n, G.ring[i].clone()); n.yaw = Math.atan2(p.pos.x - n.pos.x, p.pos.z - n.pos.z); n.obj.rotation.y = n.yaw; return true; }
    const mark = G.marks && G.marks[i], to = mark ? mark.pos.clone().add(V(Math.cos(i * 2.1) * 0.7, 0, Math.sin(i * 2.1) * 0.7)) : p.pos.clone().add(G.line ? inLine(i, G.yaw) : slot(i, G.yaw)), d = far(was, to);
    if (G.hurt) { if (d > 0.6) this.sys.moveThing(n, g.onGround(to)); return true; }          // (they lie and sit where they fell)
    if (d > (n.speed0 ? 0.35 : 0.9)) { this.sys.step(n, to, dt, Math.min(6.2, Math.max(1.5, d * 1.4)), 0.3); n.speed0 = true; } else n.speed0 = false;
    if (d > 45) this.sys.moveThing(n, g.onGround(g.free(to, 3, 0.5)));          // (a cut road)
    return true;
  }
  tick() {
    const g = this.sys.g;
    for (const [id, G] of this.groups) {
      if (g.props.get(id) !== G.p) { for (const n of G.who) { if (n.folk && n.folk.own) n.folk = null; else if (!n.gone && !n.freed) g.despawnNpc(n.id); } this.groups.delete(id); continue; }
      const led = g.runner && g.runner.tracker.active.find((o) => o.state === 'active' && o.def.type === 'reach_unseen' && o.def.target && o.def.target === G.p.localId); if (led) G.p.escort = led.def.id;          // (led past a watch: they come along; systems.js ends it with the goal)
      const dx = G.p.pos.x - G.at.x, dz = G.p.pos.z - G.at.z; if (dx * dx + dz * dz > 0.25) { G.yaw = Math.atan2(dx, dz); G.at.copy(G.p.pos); G.ring = null; if (/^gift/.test(G.p.model) && !G.line) { G.line = true; const on = (n) => (n.pos.x - G.at.x) * dx + (n.pos.z - G.at.z) * dz; [...G.who].sort((x, y) => on(y) - on(x)).forEach((n, k) => { n.folk.i = k; });          // (who stands foremost on the way goes first: by their old numbers they walked through each other)
        for (const n of G.who) { n.model = n.model.replace('_crowd', ''); n.role = null; } } }          // (the way it goes)
      if ((G.t = (G.t || 0) + 1) % 20 === 1) G.boat = G.p.escort ? null : G.boat && g.props.get(G.boat.id) === G.boat ? G.boat : this.boat(G);          // (once in it they stay in it: it is pulled away)
      const marks = this.sys.pickups.filter((k) => k.entityId === id); if (marks.length) G.marks = marks; else if (G.p.escort) G.marks = null;
      if (G.marks && (G.hurt || /bound/.test(G.p.model))) G.who.forEach((n, i) => { const k = G.marks[i]; if (k && k.taken && !n.freed && !n.gone) { n.freed = 0.01; n.model = G.hurt ? 'soldier' : 'townsman'; n.role = null; const a = G.hurt ? Math.atan2(n.pos.x - G.at.x, n.pos.z - G.at.z) : i * 2.1 + 0.6; n.freedTo = g.onGround(n.pos.clone().add(V(Math.sin(a) * 9, 0, Math.cos(a) * 9))); } });
    }
  }
}
