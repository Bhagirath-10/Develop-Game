// Who speaks in a scene is there.  A mission may have left one of them elsewhere, and the camera then showed him alone in
// his own street far away in the middle of a talk in the hall:
//   - he was put somewhere far off in a step before (Vidura still at his house while he speaks to the king), or
//   - he was on his round out of the watched place when the scene began (dangers.js comes_and_goes).
// He is then set beside the others.  A lent person goes back to where the mission had put him as soon as the player is
// away from him, so the later steps find him.  Nobody is moved when all speakers are far: such a scene plays over there.
// "from_afar": true at the conversation: the player watches them from far away (Bhima and Baka from the ridge); nobody is
// fetched.
import * as THREE from 'three';
import { onDry, tooDeep } from './dry_ground.js';
export const FAR = 150, NEAR = 60, BACK = 70;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// the speakers to fetch: people = [{ n, pos, post? }], hero = place; pure, for the test
export function missing(people, hero) {
  const off = (p) => (p.post ? d2(p.pos, p.post) > 6 : d2(p.pos, hero) > FAR);
  const here = people.filter((p) => !off(p) && d2(p.pos, hero) < NEAR);
  return people.filter((p) => off(p) && (p.post || here.length)).map((p) => ({ ...p, by: here[0] || null }));
}

// a free spot 1.5 to 4 m beside `at`, not in a wall and not in anybody, on the side of `to` first
function spot(g, at, to) {
  if (tooDeep(g, at)) at = onDry(g, tooDeep(g, to) ? at : to);          // (he speaks from the water, or the player swims: on the bank)
  const a0 = Math.atan2(to.x - at.x, to.z - at.z), W = g.sys && g.sys.ways, hero = g.heroF0();
  for (const r of [1.7, 2.6, 3.6]) for (const k of [0.8, -0.8, 1.5, -1.5, 2.3, -2.3, 3.1]) {
    const q = g.onGround(new THREE.Vector3(at.x + Math.sin(a0 + k) * r, at.y, at.z + Math.cos(a0 + k) * r));
    if (d2(q, hero) < 1.2 || tooDeep(g, q) || Math.abs(q.y - at.y) > 1 || (W && !W.clear(at, q, 0.3)) || [...g.npcs.values()].some((m) => !m.gone && d2(m.pos, q) < 0.9)) continue;
    return q;
  }
  return g.onGround(g.free(at.clone(), 3, 0.5));
}

// who belongs in a scene: all who speak, and whom the storyteller tells of while the camera shows him (a person as the line's view)
export function inScene(lines, find) {
  const out = new Set(); for (const l of lines) { const id = l.speaker === 'narrator' ? l.view : /^npc_/.test(l.speaker) ? l.speaker : null, n = id && find(id); if (n && !n.arrowBed) out.add(n); }
  return [...out];
}
export function gather(g, lines) {
  const hero = g.heroF0(), people = [];
  for (const n of inScene(lines, (id) => g.npcByMission(id))) {
    if (n.gone || n.retired || !n.pos) continue;
    const p = n.leftPost && d2(n.pos, n.leftPost.at) < 2 ? n.leftPost.post : null; people.push({ n, pos: n.pos, post: p });
  }
  const list = missing(people, hero);
  for (const { n, post, by } of list) {
    if (!post) n.lent = { from: n.pos.clone(), home: n.home && n.home.clone(), task: n.task };
    n.leftPost = null; const p = post ? (d2(post, hero) < 1.2 ? spot(g, post, hero) : g.onGround(post.clone())) : spot(g, by.pos, hero);
    g.placeNpc(n, p); if (!post) n.home = p.clone(); n.speed = 0; n.yaw = Math.atan2(hero.x - p.x, hero.z - p.z);
  }
  return list.length;
}

const eye = new THREE.Vector3(), to = new THREE.Vector3();
function inPicture(g, n) { if (!g.camera) return false; g.camera.getWorldDirection(eye); to.copy(g.sceneOf(n.pos)).sub(g.camera.position).setY(0).normalize(); return eye.setY(0).normalize().dot(to) > 0.45; }

// every frame, for each person: a lent one goes back unseen
export function giveBack(g, n, hero) {
  const d = n.lent && !g.cine ? d2(n.pos, hero) : 0; if (d < BACK || (d < 250 && inPicture(g, n))) return;          // (never before the player's eyes)
  const l = n.lent; n.lent = null; if (n.task !== l.task) return;          // (the mission sent him somewhere since)
  g.placeNpc(n, l.from.clone()); if (l.home) n.home = l.home;
}
