// The picture of a line told by a voice that is not there in body (the storyteller, Sanjaya, the singing suta) and that names
// nothing to be seen ("view"): wide and calm.  It showed whoever happened to stand near, close up, as if he were spoken of.
// First the person or the thing the words name, if it stands there (Karna, the wheel, the fire); else the armies on the field;
// else the place itself, its people small in it.  One picture for lines about the same thing, very slowly nearer.
import * as THREE from 'three';
import { airOf, inBeast } from './scene_shot.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (v) => V(v.x, 0, v.z);
export const voiced = (g, w) => !!(w && !w.speaker && !w.about && w.e && (w.e.speaker === 'narrator' || w.tale));
const ALSO = [[/\bthe (old )?teacher\b/i, 'drona'], [/\bthe old man's life\b/i, 'bhishma'], [/\bgrandsire\b/i, 'bhishma'], [/\bking of Sindhu\b/i, 'jayadratha'], [/\bking of the Kurus\b|\byour son\b/i, 'duryodhana'], [/\bold king of Pragjyotisha\b/i, 'bhagadatta']];
const THINGS = [[/\bwheel\b/i, /wheel/], [/\b(chariot|car)\b/i, /chariot|_car(_|$)/], [/\b(fire|flames?|burn(s|ed|ing)?|pyre)\b/i, /fire|pyre|flame|burn/], [/\bbanner\b/i, /standard|banner/], [/\bboats?\b/i, /boat|ferry/], [/\bcarts?\b/i, /cart/], [/\btents?\b|\bcamp\b/i, /tent|pavilion/]];
const SEEN_M = 60, WORST = 6;
// his name in the words: not "Drona's son", and as a name, not a word
const named = (text, id) => { const k = /^npc_(?:o_)?([a-z]{4,})$/.exec(id || ''); return !!k && new RegExp(`\\b${k[1][0].toUpperCase()}${k[1].slice(1)}\\b(?!['’]s)`).test(text); };
// whom or what the words name and what stands there: { key, at (F0), look (m over it), m, up }, or the field, or the place
export function subjectOf(g, text) {
  const H = g.heroF0(), near = (p) => flat(p).distanceTo(flat(H)) < SEEN_M; let best = null;
  const here = [...g.npcs.values()].filter((n) => n.loaded && !n.gone && n.pos && near(n.pos) && !(n.obj && n.obj.visible === false));
  const where = (n) => { const i = text.search(new RegExp((n.npcId || '').replace(/^npc_(o_)?/, ''), 'i')); return i < 0 ? 1e4 : i; };
  for (const n of here) if (!n.animalObj && (named(text, n.npcId) || ALSO.some(([r, k]) => n.npcId === 'npc_' + k && r.test(text))) && (!best || where(n) < where(best))) best = n;
  if (best) { const high = Math.max(0.5, g.face(best).y - g.sceneOf(best.pos).y); return { key: best.id || best.npcId, at: best.pos, look: Math.min(high * 0.72, high - 0.3), m: high > 2.2 ? 9 : 6.5, up: high > 2.2 ? 3 : high < 1 ? 2.6 : 1.7, who: best }; }
  for (const [word, model] of THINGS) if (word.test(text)) { const q = [...g.props.values()].filter((x) => x.pos && model.test(x.model || '') && near(x.pos)).sort((a, b) => a.pos.distanceTo(H) - b.pos.distanceTo(H))[0]; if (q) return { key: q.id, at: q.pos, look: 0.7, m: 6, up: 2.2 }; }
  const A = g.army, F = A && A.on && !['none', 'night'].includes(A.state) && A.F && A.F.fwd;
  if (F) return { key: 'army', at: H.clone().addScaledVector(flat(F).normalize(), 9), look: 1.6, m: 19, up: 6.5, yaw: Math.atan2(-F.x, -F.z) };
  // (the middle of those who stand together here, and he among them)
  const c = H.clone(); let k = 1; for (const n of here) if (n.pos.distanceTo(H) < 12) { c.add(n.pos); k++; } c.multiplyScalar(1 / k); c.y = H.y;
  return { key: 'place', at: c, look: 1.1, m: 13, up: 4.2 };
}
const TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.1, -2.1, 2.6, -2.6, Math.PI];
// where the camera stands for it: from every side, at its distance or nearer (a room), the freest and the richest picture; null: none
function sideOf(g, s) {
  const eye = s.at.clone().add(V(0, s.look, 0)), E = g.sceneOf(eye), H = g.sceneOf(g.heroF0()).add(V(0, 1.5, 0)), a0 = s.yaw ?? (g.state.camYaw || 0) + Math.PI, heads = ['hero', ...g.npcs.values()].filter((n) => n === 'hero' || (!n.gone && n.loaded && n.pos && n.pos.distanceTo(s.at) < SEEN_M)).map((n) => [n, g.face(n)]), air = airOf(g, E, 4); let best = null;
  for (const k of [1, 0.75, 0.55, 0.38]) {
    for (const t of TURNS) {
      const a = a0 + t, c = s.at.clone().add(V(Math.sin(a) * s.m * k, 0, Math.cos(a) * s.m * k)), gy = g.ground(c); if (gy === null || gy === undefined) continue; c.y = Math.max(s.at.y + s.up * Math.max(0.6, k), gy + 1.5);
      const C = g.sceneOf(c), f = E.clone().sub(C).normalize(); let n = Math.abs(t) * (s.yaw !== undefined ? 0.5 : 0.12) + (1 - k) * 2;
      if (!g.lineOfSight(C, E) || !g.lineOfSight(E, C)) n += WORST; if (s.key !== 'army' && !g.lineOfSight(H, C)) n += 1.5; if (inBeast(g, C)) n += WORST; n += air(C, f, E.distanceTo(C));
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
