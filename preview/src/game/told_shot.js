// The picture of a line told by a voice that is not there in body (the storyteller, Sanjaya, the singing suta) and that names
// nothing to be seen ("view"): wide and calm.  It showed whoever happened to stand near, close up, as if he were spoken of.
// First the person or the thing the words name, if it stands there (Karna, the wheel, the fire); else the armies on the field;
// else the place itself, its people small in it.  One picture for lines about the same thing, very slowly nearer.
import * as THREE from 'three';
import { airOf, inBeast } from './scene_shot.js';
import { hiddenName } from './disguise.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
export const voiced = (g, w) => !!(w && !w.speaker && !w.about && w.e && (w.e.speaker === 'narrator' || w.tale));
const ALSO = [[/\bthe (old )?teacher\b/i, 'drona'], [/\bthe old man's life\b/i, 'bhishma'], [/\bgrandsire\b/i, 'bhishma'], [/\bking of Sindhu\b/i, 'jayadratha'], [/\bking of the Kurus\b|\byour son\b/i, 'duryodhana'], [/\bold king of Pragjyotisha\b/i, 'bhagadatta']];
const THINGS = [[/\bwheel\b/i, /wheel/], [/\b(chariot|car)\b/i, /chariot|_car(_|$)/], [/\b(fire|flames?|burn(s|ed|ing)?|pyre)\b/i, /fire|pyre|flame|burn/], [/\bbanner\b/i, /standard|banner/], [/\bboats?\b/i, /boat|ferry/], [/\bcarts?\b/i, /cart/], [/\btents?\b|\bcamp\b/i, /tent|pavilion/]];
const SEEN_M = 60, WORST = 6;
// where the words name him (the English words, so both languages show the same picture), or -1: as a name, not a word, and not
// as the owner of something ("Drona's son", "Bhanu's horses"); a name he hides behind counts too (Malini, Ballava)
const as = (name) => new RegExp(`\\b${name}\\b(?!['’]s)`);
const namedAt = (text, id, mission) => { const k = /^(?:npc_)?(?:[op]_)?([a-z]{4,})$/.exec(id || ''); if (!k) return -1; const h = hiddenName(id, mission), at = [k[1][0].toUpperCase() + k[1].slice(1), h && h.en].filter(Boolean).map((x) => text.search(as(x))).filter((x) => x >= 0); return at.length ? Math.min(...at) : -1; };
// the player's own person: by his name, or as "the soldier".  Only as he stands there himself, on his feet or on a car: not in the
// saddle, in a boat, lying or not to be seen (then the wide picture)
const SOLDIER = /\bthe (old )?soldier\b(?!['’]s)/i;
const heroAt = (g, text) => { const id = g.hub && g.hub.world && g.hub.world.heroId, a = namedAt(text, id), b = id === 'p_sainik' ? text.search(SOLDIER) : -1; return a < 0 ? b : b < 0 ? a : Math.min(a, b); };
const heroStands = (g) => { const h = g.c || {}, o = h.hero && h.hero.obj, m = h.heroControls && h.heroControls.mount; return !(o && o.visible === false) && (!!(m && m.driving) || (!(g.seated && g.seated()) && !(g.sys && g.sys.vehicle))) && g.face('hero').y - g.sceneOf(g.heroF0()).y > 1; };
// a person whole, not close: one on a car or an elephant from further off and higher, one who lies from above
const shotOf = (who, key, at, high) => ({ key, at, look: Math.min(high * 0.72, high - 0.3), m: high > 2.2 ? 9 : 6.5, up: high > 2.2 ? 3 : high < 1 ? 2.6 : 1.7, who });
// whom or what the words name and what stands there: { key, at (F0), look (m over it), m, up }, or the field, or the place
export function subjectOf(g, text) {
  const H = g.heroF0(), near = (p) => flat(p).distanceTo(flat(H)) < SEEN_M; let best = null;
  const here = [...g.npcs.values()].filter((n) => n.loaded && !n.gone && n.pos && near(n.pos) && !(n.obj && n.obj.visible === false));
  const mission = g.def && g.def.id, thing = () => { for (const [word, model] of THINGS) if (word.test(text)) { const q = [...g.props.values()].filter((x) => x.pos && model.test(x.model || '') && near(x.pos)).sort((a, b) => a.pos.distanceTo(H) - b.pos.distanceTo(H))[0]; if (q) return { key: q.id, at: q.pos, look: 0.7, m: 6, up: 2.2, i: text.search(word) }; } return null; };
  // the first who is named; one who is meant by another word comes after those with a name
  const where = (n) => { const i = namedAt(text, n.npcId, mission); return i >= 0 ? i : ALSO.some(([r, k]) => n.npcId === 'npc_' + k && r.test(text)) ? 1e4 : -1; }; let first = Infinity;
  for (const n of here) if (!n.animalObj) { const i = where(n); if (i >= 0 && i < first) { best = n; first = i; } }
  // the player himself, if nobody was named before him, nor a thing that is there ("he gave himself to the fire. Bhanu saw ...")
  const me = heroAt(g, text), T = thing(); if (me >= 0 && me < first && !(T && T.i < me) && heroStands(g)) { const high = g.face('hero').y - g.sceneOf(H).y; return shotOf('hero', 'hero', H, high); }
  if (best) return shotOf(best, best.id || best.npcId, best.pos, Math.max(0.5, g.face(best).y - g.sceneOf(best.pos).y));
  if (T) return T;
  const A = g.army, F = A && A.on && !['none', 'night'].includes(A.state) && A.F && A.F.fwd;
  if (F) return { key: 'army', at: H.clone().addScaledVector(flat(F).normalize(), 9), look: 1.6, m: 19, up: 6.5, yaw: Math.atan2(-F.x, -F.z) };
  // (the middle of those who stand together here, and he among them)
  const c = H.clone(); let k = 1; for (const n of here) if (n.pos.distanceTo(H) < 12) { c.add(n.pos); k++; } c.multiplyScalar(1 / k); c.y = H.y;
  return { key: 'place', at: c, look: 1.1, m: 13, up: 4.2 };
}
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6, Math.PI];
// where the camera stands for it: from every side, at its distance or nearer (a room), the freest and the richest picture; null: none
function sideOf(g, s) {
  const eye = s.at.clone().add(V(0, s.look, 0)), E = g.sceneOf(eye), H = g.sceneOf(g.heroF0()).add(V(0, 1.5, 0)), a0 = s.yaw ?? (g.state.camYaw || 0) + Math.PI, heads = ['hero', ...g.npcs.values()].filter((n) => n === 'hero' || (!n.gone && n.loaded && n.pos && n.pos.distanceTo(s.at) < SEEN_M)).map((n) => [n, g.face(n)]), air = airOf(g, E, 4), me = s.who === 'hero', car = me && g.seated && g.seated(); let best = null;
  for (const k of [1, 0.75, 0.55, 0.38]) {
    for (const t of TURNS) {
      const a = a0 + t, c = s.at.clone().add(V(Math.sin(a) * s.m * k, 0, Math.cos(a) * s.m * k)), gy = g.ground(c); if (gy === null || gy === undefined) continue; c.y = Math.max(s.at.y + s.up * Math.max(0.6, k), gy + 1.5);
      const C = g.sceneOf(c), f = E.clone().sub(C).normalize(); let n = Math.abs(t) * (s.yaw !== undefined ? 0.5 : 0.12) + (1 - k) * 2;
      if (!g.lineOfSight(C, E) || !g.lineOfSight(E, C)) n += WORST; if (s.key !== 'army' && !g.lineOfSight(H, C)) n += 1.5; if (inBeast(g, C)) n += WORST; n += air(C, f, E.distanceTo(C));
      // (the player: his face, not his back; on a car from beside the team, not over its heads)
      if (me) { const d = a - g.state.yaw, off = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); n += off > 1.75 ? 2.5 : car && off < 0.5 ? 1.5 : 0; }
      for (const [x, p] of heads) { const d = p.clone().sub(C), far = Math.hypot(d.x, d.z), to = d.normalize().dot(f); if (far < 2.4) n += to > 0.3 ? 4 : 1.5; else if (x !== s.who && far < Math.hypot(E.x - C.x, E.z - C.z) * 0.9 && to > 0.985) n += 1.5; else if (to > 0.86) n -= 0.12; }
      if (!best || n < best.n) best = { n, c, eye };
    }
    if (best && best.n < 1.5) break;
  }
  return best && best.n < WORST ? best : null;
}
// the shot of the line spoken now, or null (then as before: scene_shot.js)
export function toldShot(g, w) {
  if (w.wide === undefined) {
    const conv = g.def.dialogue.find((d) => d.id === w.e.conversation), line = conv && conv.lines[w.e.index], K = g.cine; w.wide = null; if (!line || line.view || line.hand || line.file) return null;
    const s = subjectOf(g, (line.text && line.text.en) || ''), old = K && K.wide; if (old && old.key === s.key && old.at.distanceTo(s.at) < 3) w.wide = old;          // (still about the same: the picture stands)
    else { const p = sideOf(g, s); if (p) { w.wide = { key: s.key, at: s.at.clone(), cam: p.c, look: p.eye, t: performance.now() }; if (K) K.wide = w.wide; } }
  }
  if (!w.wide) return null; const k = 1 - 0.12 * Math.min(1, (performance.now() - w.wide.t) / 14000);
  return { pos: g.sceneOf(w.wide.look.clone().lerp(w.wide.cam, k)), look: g.sceneOf(w.wide.look) };
}
