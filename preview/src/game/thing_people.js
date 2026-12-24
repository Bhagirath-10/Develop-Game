// People whom a mission puts down as a thing (spawn_prop "suta_wounded", "girls_group_x6"): the wounded man to be carried, the dancing
// girls to be taken home, the bound drivers.  They had no body at all: the player carried nobody and led nobody.  Here the thing gets real
// bodies (game.spawnNpc, dressed and posed as the mission's own people are), and they go where the thing goes:
//   carried (deliver params.carry, mission_twists.js)   he lies across the hero's shoulders
//   led (escort)                                        they walk behind him
//   otherwise                                           they lie, kneel or stand at the place of the thing
// Groups whose people the mission spawns by themselves anyway (Kunti's family, the Naga father and son, the gossips) have none: prop_plain.js.
import * as THREE from 'three';

const UP = 1.36;          // how high the shoulders are over the ground (m)
// who a wounded one is, by the thing's id; [the model for his body and his act (acting_rules.js), how many, m apart]
const LYING = [[/mother/, 'grandmother_old_lying'], [/widow/, 'widow_lying'], [/child/, 'girl_small_lying'], [/boy|young/, 'boy_small_lying'], [/driver|bearer/, 'townsman_lying']];
export function peopleOf(model, localId) {
  const m = String(model || ''), id = String(localId || '');
  if (/^suta_wounded/.test(m)) { const w = LYING.find(([re]) => re.test(id)); return { of: [w ? w[1] : 'soldier_wounded_lying'], n: /three|obj_wounded$/.test(id) ? 3 : 1, gap: 1.5 }; }
  if (/^girls_group/.test(m)) return { of: ['village_girl', 'maid_dancer'], n: 4, gap: 1.5 };
  if (/^carter_bound/.test(m)) return { of: ['carter_bound'], n: 3, gap: 1.6, freed: 'townsman' };
  if (/^pilgrim_group/.test(m)) return { of: ['townsman', 'village_woman', 'ascetic_pilgrim'], n: 6, gap: 1.6 };
  if (/^naga_family/.test(m)) return { of: ['village_woman', 'townsman', 'village_girl', 'grandmother_old'], n: 4, gap: 1.5 };
  if (/^torch_bearers/.test(m)) return { of: ['torch_bearer'], n: 3, gap: 2.4 };
  return null;
}
const ground = (g, x, z, p) => g.onGround(g.free(p.clone().add(new THREE.Vector3(x, 0, z)), 2, 0.35));

// the bodies of a thing just put down
export function givePeople(g, p) {
  const w = peopleOf(p.model, p.localId); if (!w) return; p.who = w; p.crewAt = p.pos.clone(); p.crew = [];
  for (let i = 0; i < w.n; i++) {
    const a = i * 2.4, r = w.n === 1 ? 0 : w.gap * Math.sqrt(i + 0.4), n = g.npcs.get(g.spawnNpc({ npcId: null, localId: `${p.localId}_${i + 1}`, entityId: `${p.id}_${i + 1}`, model: w.of[i % w.of.length] })); if (!n) continue;
    n.pos.copy(r ? ground(g, Math.cos(a) * r, Math.sin(a) * r, p.pos) : p.pos); n.home = n.pos.clone(); n.obj.position.copy(n.pos); n.path = null; n.task = null; n.ofThing = p.id; p.crew.push(n);
  }
}
export function takePeople(g, p) { for (const n of p.crew || []) if (!n.gone) g.despawnNpc(n.id); p.crew = null; }

// every step, after the bodies are posed (mission_twists.js)
const _d = new THREE.Vector3();
export function movePeople(g, carried) {
  for (const p of g.props.values()) {
    if (!p.crew) continue; const on = !!p.escort && carried.has(p), S = g.state;
    if (p.who.freed && !p.freed) { const mine = g.sys.pickups.filter((x) => x.entityId === p.id); if (mine.length && mine.every((x) => x.taken)) { p.freed = true; for (const n of p.crew) { n.model = p.who.freed; n.role = null; } } }
    _d.copy(p.pos).sub(p.crewAt); _d.y = 0; const moved = _d.lengthSq() > 1e-6; p.crewAt.copy(p.pos);
    p.crew.forEach((n, i) => {
      if (n.gone) return; n.borne = on && !i; n.escort = p.escort && !on ? p.escort : null;
      if (n.borne) {      // across his shoulders, on his back
        n.pos.copy(g.heroF0()); n.yaw = S.yaw + Math.PI / 2; n.obj.position.set(n.pos.x - Math.sin(S.yaw) * 0.1, n.pos.y + UP, n.pos.z - Math.cos(S.yaw) * 0.1); n.obj.rotation.y = n.yaw;
      } else if (moved && !p.escort) { n.pos.add(_d); g.onGround(n.pos); n.obj.position.copy(n.pos); }
      else if (n.wasBorne) { n.pos.copy(p.pos); g.onGround(n.pos); n.home = n.pos.clone(); n.obj.position.copy(n.pos); }
      n.wasBorne = n.borne;
    });
  }
}
