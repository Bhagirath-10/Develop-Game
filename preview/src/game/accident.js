// An accident in a story fight is not an attack (the joined game puts the acting cast, townsfolk, companions and
// animals near the fights).  125 mission files fail the mission when the player hurts one of their people (hurt_school,
// hurt_lords, hurt_friend ... npc_hurt_by_player) or count a struck townsman as a crime.  Inside a fight of the story
// (an open defeat objective with a foe still up) a stray arrow or blow is judged by its aim:
//   - aimed at a foe (the locked one, or a living foe within AIM_DEG of the shot's or the swing's line): an accident
//     however often it happens: he flinches, "Careful!"; from the third time on the same person, Dharma -1 (careless);
//   - no foe near that line: the first is an accident, the same person again within ACCIDENT_S seconds is meant;
//   - outside a story fight: meant, as before (the mission's rule, the watch, Dharma).
// The scene's people also step out of the line of fire while the hero aims his bow in a story fight (clearLine).
// Hooks: game.js arrow hits (onHit) and step (clearLine), melee.js strikeInnocent.
const ACCIDENT_S = 20;
const AIM_DEG = 10;
const WORDS = { en: 'Careful!', hi: 'सावधान!' };
const COS_AIM = Math.cos((AIM_DEG * Math.PI) / 180);

// a fight of the story is on now: an open defeat objective with someone still to bring down
export function storyFightOn(g) {
  const s = g && g.sys; if (!s || !g.runner || g.runner.state !== 'stage') return false;
  try { return s.activeDefeat().some((o) => s.defeatEntities(o.def).some((e) => !e.down && !e.dead && !e.gone)); } catch { return false; }
}
// was a foe the aim? the locked foe, or a living foe within AIM_DEG of the line from the hero along dir ({x, z})
export function aimedAtFoe(g, dir) {
  const h = g.c && g.c.heroControls;
  if (h && h.melee && h.melee.lock && h.melee.isFoe(h.melee.lock)) return true;
  if (!dir) return false;
  const L = Math.hypot(dir.x, dir.z); if (L < 1e-6) return false;
  const dx = dir.x / L, dz = dir.z / L; const me = g.heroF0();
  for (const f of g.sys.foes()) {
    if (!f.pos) continue;
    const vx = f.pos.x - me.x, vz = f.pos.z - me.z; const d = Math.hypot(vx, vz);
    if (d < 0.3 || d > 70) continue;
    if ((vx * dx + vz * dz) / d >= COS_AIM) return true;
  }
  return false;
}
// true: this hit on a person who is not a foe is an accident (and is noted); false: it counts.  dir: the shot's or the
// swing's line (horizontal), when known
export function accidental(g, id, foe = false, dir = null) {
  if (g.sys && g.sys.karna && g.sys.karna.peace) return true;          // (at the sunken wheel no blow counts: karna_day.js)
  if (foe || !storyFightOn(g)) return false;
  const now = performance.now() / 1000; const A = (g._accidents ||= new Map());
  const rec = A.get(id) || { n: 0, free: -1e9 };
  const aimed = aimedAtFoe(g, dir);
  if (!aimed && now - rec.free < ACCIDENT_S) return false;               // no foe near the line, and again: meant
  rec.n++; if (!aimed) rec.free = now; A.set(id, rec);
  if (aimed && rec.n >= 3) { const h = g.c && g.c.heroControls; if (h && h.addDharma) h.addDharma(-1, 'careless'); }
  if (g.hud && (!g._carefulT || now - g._carefulT > 6)) { g._carefulT = now; g.hud.toast(WORDS[g.hud.lang] || WORDS.en, 1.5); }
  (g.accidentLog ||= []).push({ id, aimed, n: rec.n, at: Math.round(now) }); if (g.accidentLog.length > 30) g.accidentLog.shift();
  return true;
}

// the scene's people step out of the line of fire while the hero aims his bow in a story fight (a few times a second)
export function clearLine(g, dt) {
  g._clearT = (g._clearT || 0) + dt; if (g._clearT < 0.2) return; const step = g._clearT; g._clearT = 0;
  if (!g.aiming || !storyFightOn(g)) return;
  const h = g.c && g.c.heroControls; if (!h) return;
  const yaw = h.state.camYaw ?? h.state.yaw; const dx = Math.sin(yaw), dz = Math.cos(yaw);
  const me = g.heroF0();
  for (const n of g.npcs.values()) {
    if (n.gone || n.down || n.dead || !n.pos || g.sys.isFoe(n) || n.vehicle) continue;
    const vx = n.pos.x - me.x, vz = n.pos.z - me.z; const along = vx * dx + vz * dz;
    if (along < 1 || along > 40) continue;
    const side = vx * -dz + vz * dx;                // signed distance from the line (left +)
    if (Math.abs(side) >= 1.3) continue;
    const s = side >= 0 ? 1 : -1; const move = Math.min(1.4 - Math.abs(side), 2.5 * step);
    // only onto a free place (a wall, a trunk, another body, the river: game.stepClear); else the other side if that
    // clears the line too, else he stays (solid.js: nobody is moved into a thing)
    let way = s; const dir = n.pos.clone().set(-dz * s, 0, dx * s);
    if (g.stepClear && !g.stepClear(n, dir, move)) { dir.negate(); way = -s; if (Math.abs(side) > 0.5 || !g.stepClear(n, dir, Math.min(1.4 + Math.abs(side), 2.5 * step))) continue; }
    const to = n.pos.clone(); to.x += -dz * way * move; to.z += dx * way * move;
    if (g.ground) { const y = g.ground(to); if (y !== null && y !== undefined) to.y = y; }
    g.placeNpc(n, to); n.sidestepT = performance.now();
  }
}
