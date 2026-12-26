// Coming and going in plain sight, and the calls (doc 21, package P5): nobody pops in or out where the player looks,
// and the world does not want him all at once.
//   inPicture(camera, p, r, far)   is a scene point (with a body of radius r) in the camera's picture, nearer than far?
//   OfferClock                     one clock for every offer of the world (a chance meeting, a call for help, a tale,
//                                  a job, a letter): no two within 60 s, none in the first 60 s after a mission (E3)
//   onlyOnce(g, req)               somebody with a name comes: his other self goes (within 40 m first; farther off he
//                                  leaves as the people of an ended mission do)
//   Leavers                        the people of a mission that has ended stay while the player can see them and
//                                  walk off; they go when out of the picture or far (G3)
import * as THREE from 'three';

const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere();
let frameT = -1;
export function inPicture(camera, p, r = 1, far = 80) {
  if (!camera || !p) return false;
  if (camera.position.distanceTo(p) > far) return false;
  const now = performance.now();
  if (now !== frameT) { frameT = now; camera.updateMatrixWorld(); _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _f.setFromProjectionMatrix(_m); }
  _s.center.copy(p); _s.center.y += 0.9; _s.radius = r;
  return _f.intersectsSphere(_s);
}

// ---------------------------------------------------------------- one clock for the world's offers (E3)
export const OFFER_GAP_S = 60;
export class OfferClock {
  constructor() { this.t = 0; this.last = -1e9; this.lastKind = null; this.missionEnd = -1e9; this.log = []; this.busy = () => false; }
  tick(dt) { this.t += dt; }
  // may something new want the player now?  (gap: a shorter wait for one that follows the player's own asking)
  may(kind, gap = OFFER_GAP_S) {
    if (this.busy()) return false;
    return this.t - this.last >= gap && this.t - this.missionEnd >= OFFER_GAP_S;
  }
  took(kind) { this.last = this.t; this.lastKind = kind; this.log.push({ kind, t: Math.round(this.t) }); if (this.log.length > 30) this.log.shift(); }
  ended() { this.missionEnd = this.t; }
  state() { return { t: Math.round(this.t), last: Math.round(this.last), sinceLast: Math.round(this.t - this.last), sinceMission: Math.round(this.t - this.missionEnd), log: this.log.slice(-10) }; }
}

// ---------------------------------------------------------------- the people of an ended mission walk off (G3)
const LEAVE_MAX_S = 45;
// who lies there, by the mission's word (the dead, one who cannot rise) or beaten, does not walk off: when the mission was won
// the dead stood up and walked away.  He stays, with the cloths over the dead and the bier beside him, and goes when he is out of the picture or the next mission begins
const DOWN = /(^|_)(dead|lying|corpse|bier|litter)(_|$)|_covered/;
export const lies = (n) => DOWN.test(n.model || '') || !!n.dead || !!(n.down && !n.fled);
export class Leavers {
  constructor(g) { this.g = g; this.list = new Map(); this.held = []; this.counts = { kept: 0, gone: 0, atOnce: 0 };
    if (g.bus) for (const e of ['MissionStarted', 'MissionRetry']) g.bus.on(e, () => { for (const id of [...this.list.keys()]) { const n = this.one(id); if (!n || lies(n)) this.off(id); } }); }          // (nobody lies there twice)
  one(id) { return this.g.npcs.get(id) || (this.g.props && this.g.props.get(id)) || null; }
  off(id) { this.list.delete(id); this.counts.gone++; if (this.g.props && this.g.props.has(id)) this.g.despawnProp(id); else this.g.despawnNpc(id); }
  // a thing of an ended mission: does it stay for now (a covered dead man, a bier in the picture)?
  rests(id) {
    const g = this.g, p = g.props.get(id); if (!p || !p.obj || !DOWN.test(p.model || '') || !p.obj.visible || g.sceneOf(p.pos).distanceTo(g.state.pos) >= 40 || !this.seen(p)) return false;
    p.localId = null; this.list.set(id, { t: 0, walking: false }); return true;
  }
  seen(n) { const g = this.g; return n.obj && inPicture(g.c.camera, g.sceneOf(n.pos), 1, 80); }
  // instead of taking him away now: he stays while seen within 40 m and walks off, away from the player
  retire(id) {
    const g = this.g; const n = g.npcs.get(id); if (!n || n.gone) return false;
    const near = n.loaded && n.obj.visible && g.sceneOf(n.pos).distanceTo(g.state.pos) < 40 && this.seen(n);
    if (!near) { this.counts.atOnce++; g.despawnNpc(id); return true; }
    n.retired = true; n.localId = null; n.group = null; n.escort = null; n.lead = null; n.faceTarget = null; n.faces = null; n.lookUntil = 0;          // (faces: a dead man turned on the ground after her who walked away)
    // (doc 20 #10: the last lines of a mission are often spoken after its end: he stays where he is while a talk or a
    // cutscene plays, so the speaker is still there, and walks off after it)
    n.task = null; if (n.fled && !n.dead) n.down = false;          // (who had run away walks off like the others)
    this.list.set(id, { t: 0, walking: false }); this.counts.kept++;
    return true;
  }
  // the first self of somebody the mission has just made again elsewhere: he leaves in the same way, but not while a goal that
  // runs has him (he is escorted, follows, rides along) nor in the middle of his own words
  away(ctx, e) {
    const s = this.g.runner.dialogue, his = (x) => x && x.conv.lines.some((l) => l.speaker === e.npcId || l.speaker === e.localId) && x.conv.id;
    this.held.push({ ctx, e, talks: new Set([s.cur, ...s.queue].map(his).filter(Boolean)) }); this.letGo();
  }
  letGo() {
    const g = this.g, s = g.runner.dialogue;
    this.held = this.held.filter(({ ctx, e, talks }) => {
      const n = g.npcs.get(e.entityId); if (!n || n.gone || g.runner.ctx !== ctx || !ctx.cleanup.includes(e)) return false;
      if (n.escort || n.lead || n.task === 'follow_player' || (g.sys && g.sys.passengerOf && g.sys.passengerOf(n))) return true;
      e.past = true;          // (from here on his name means the new one: mission.js findSpawned)
      if (!this.newOne(n) && [s.cur, ...s.queue].some((x) => x && talks.has(x.conv.id))) return true;
      ctx.cleanup.splice(ctx.cleanup.indexOf(e), 1); ctx.past.push(e); this.retire(e.entityId);
      if (this.list.has(e.entityId)) this.list.get(e.entityId).again = true; return false;
    });
  }
  // is his new self with him already (Kunti, told to follow the player, is fetched to him)?  Then the old one goes at once
  newOne(n) { for (const x of this.g.npcs.values()) if (x !== n && x.npcId === n.npcId && !x.gone && !x.retired && Math.hypot(x.pos.x - n.pos.x, x.pos.z - n.pos.z) <= TWICE_M) return true; return false; }
  update(dt) {
    const g = this.g; if (this.held.length) this.letGo();
    for (const [id, L] of this.list) {
      const n = this.one(id); if (!n || n.gone) { this.list.delete(id); continue; }
      const down = lies(n);
      if (L.again && this.newOne(n)) { this.list.delete(id); this.counts.gone++; g.despawnNpc(id); continue; }
      if (g.cine || (g.runner && g.runner.dialogue && g.runner.dialogue.current)) continue;
      if (!L.walking && !down) {
        L.walking = true;
        const away = n.pos.clone().sub(g.heroF0()).setY(0); if (away.lengthSq() < 0.01) away.set(1, 0, 0); away.normalize();
        const km = g.f0ToKm(n.pos.clone().addScaledVector(away, 60)); n.task = 'walk_to'; n.taskArgs = { x_km: km.x, y_km: km.y };
      }
      L.t += dt;
      const far = g.sceneOf(n.pos).distanceTo(g.state.pos) > 60;
      if ((L.t > 1 && !this.seen(n)) || !down && (far || L.t > LEAVE_MAX_S)) this.off(id);
    }
  }
  clear() { for (const id of [...this.list.keys()]) this.off(id); }
}

// ---------------------------------------------------------------- nobody exists twice
// Somebody with a name (not "a guard", not an animal) is one person.  A mission whose later stage brings him again (or
// that begins again at a stage) finds him still there: the older one goes, and the new one stands where he stood.
const BEAST = /^npc_(horse|cow|bull|ox|pony|donkey|elephant|dog|chital|cobra|crow|jackal|vulture|wolf|wild_boar|gharial|mugger|sloth_bear)(_|$)/;
export const oneMan = (npcId) => !!npcId && !BEAST.test(npcId) && (/^npc_[op]_/.test(npcId) || /^npc_[a-z]{2}/.test(npcId));
export const TWICE_M = 40;
// The same one, whom the player has just followed to this very place, is not lifted to a spot of it before his eyes: he stays
// where he stands and goes the last steps himself (walkOn).  One who is far from the place and from the player is set there.
export const ledHere = (n, req, at, hero) => !!(at && req.localId && n.localId === req.localId && req.location && n.ledTo === req.location
  && (Math.hypot(n.pos.x - at.x, n.pos.z - at.z) <= TWICE_M || Math.hypot(n.pos.x - hero.x, n.pos.z - hero.z) <= 60));
// the place of the one who went (when the new one comes to the same place), else null
export function onlyOnce(g, req, at) {
  const one = oneMan(req.npcId);
  const ctx = g.runner && g.runner.ctx; let place = null;
  for (const n of [...g.npcs.values()]) {
    if (n.npcId !== req.npcId || n.gone || n.dead || n.down) continue;
    const same = req.localId && n.localId === req.localId; if (!one && !(same && req.location && n.ledTo === req.location)) continue;          // (a guard by his id: only the one who was led here)
    const k = ctx ? ctx.cleanup.findIndex((e) => e.entityId === n.id) : -1;
    if (!same && at && Math.hypot(n.pos.x - at.x, n.pos.z - at.z) > TWICE_M) {
      // farther off: he stayed the first in the mission's list, so "escort Sanjaya" meant the old one, and the cut road set
      // him down beside the new one.  (After Retry nobody has seen him yet: he goes at once, below.)
      if (k < 0 || !one) continue; if (!ctx.restored) { g.leavers.away(ctx, ctx.cleanup[k]); continue; }
    }
    if (n.at && n.at === req.location) place = n.pos.clone();
    if (ledHere(n, req, at, g.heroF0())) { place = n.pos.clone(); place.walkOn = true; place.yaw = n.yaw; }
    if (k >= 0) ctx.cleanup.splice(k, 1);
    g.despawnNpc(n.id);
  }
  return place;
}
// who stands twice near the player now (for the play tests): npc ids
export function standTwice(g) {
  const seen = new Map(), bad = [], h = g.heroF0();
  for (const n of g.npcs.values()) {
    if (!oneMan(n.npcId) || n.gone || !n.obj || !n.obj.visible || Math.hypot(n.pos.x - h.x, n.pos.z - h.z) > TWICE_M) continue;
    if (seen.has(n.npcId)) bad.push(n.npcId); seen.set(n.npcId, n);
  }
  return bad;
}
