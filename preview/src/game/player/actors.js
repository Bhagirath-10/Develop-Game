// The people the hero can meet, strike or talk to, behind one face: the mission's people (game.js npcs, in the
// mission's frame) and the walker's people standing about the start (main.js npcs, in the world's root).  Positions
// are scene positions.
import * as THREE from 'three';

const _v = new THREE.Vector3();
// the epic's elders, teachers and queens, and Krishna: outside a fight of the story no blow, shove, stone or takedown
// touches them, and it costs nothing (review of the first hour, Dec 22). In a fight of the story they are foes as ever.
export const REVERED = /^(npc_)?(krishna|balarama|vyasa|narada|bhishma|drona|kripa|vidura|dhritarashtra|yudhishthira|kunti|gandhari|draupadi|subhadra)(\d+|_(white|young|old|bed|arrow_bed))?$/;
export class Actor {
  constructor(h, kind, ref) { this.h = h; this.kind = kind; this.ref = ref; this.id = kind + ':' + (ref.id || ref.c?.id || Math.random()); }
  get rig() { return this.ref.rig; }
  get obj() { return this.ref.obj; }
  get height() { return this.ref.height || (this.ref.rig && this.ref.rig.height) || 1.75; }
  get loaded() { return this.kind === 'walker' || !!this.ref.loaded; }
  get gone() { return this.kind === 'mission' ? !!(this.ref.gone || !this.h.game?.npcs?.has(this.ref.id)) : false; }
  get down() { return !!(this.ref.down || this.ref.dead); }
  get sitting() { return !!this.ref.sitting; }
  // the roster id (npc_drona) or the character id of a walker (bhishma)
  get rosterId() { return this.kind === 'mission' ? this.ref.npcId || this.ref.localId || this.ref.id : this.ref.c?.id; }
  name() {
    const g = this.h.game;
    if (this.kind === 'mission') return g ? g.hud.name(this.ref.npcId || this.ref.localId) : this.ref.id;
    return this.ref.c?.short || 'someone';
  }
  sex() { return this.kind === 'walker' ? this.ref.c?.sex || 'male' : (this.ref.spec && this.h.manifest.characters.find((c) => c.id === (this.ref.charId || this.ref.spec.char))?.sex) || 'male'; }
  pos(out = new THREE.Vector3()) {
    if (this.kind === 'mission') return out.copy(this.ref.pos).add(this.h.game.root.position);
    return this.ref.obj.getWorldPosition(out);
  }
  setPos(p) {
    if (this.kind === 'mission') { this.ref.pos.copy(p).sub(this.h.game.root.position); this.ref.obj.position.copy(this.ref.pos); return; }
    const parent = this.ref.obj.parent; _v.copy(p); if (parent) parent.worldToLocal(_v); this.ref.obj.position.copy(_v);
  }
  get yaw() { return this.kind === 'mission' ? this.ref.yaw : this.ref.obj.rotation.y; }
  set yaw(v) { if (this.kind === 'mission') { this.ref.yaw = v; this.ref.obj.rotation.y = v; } else this.ref.obj.rotation.y = v; }
  head(out = new THREE.Vector3()) { return this.pos(out).add(_v.set(0, this.height * (this.sitting ? 0.6 : 0.93), 0)); }
  get revered() { return REVERED.test(this.rosterId || '') && !this.h.melee.isFoe(this); }
  // a mission person the fight systems count as a foe (defeat target or fight_player)
  isMissionFoe() { const g = this.h.game; return this.kind === 'mission' && !!g && g.sys.isFoe(this.ref); }
}

// everyone near p (scene) within r metres, mission people and walkers
export function actorsNear(h, p, r) {
  const out = []; const g = h.game;
  if (g) for (const n of g.npcs.values()) { if (n.gone || !n.obj) continue; const a = h.actorFor('mission', n); if (a.pos(_v).distanceTo(p) <= r) out.push(a); }
  for (const n of h.walkers()) { const a = h.actorFor('walker', n); if (a.pos(_v).distanceTo(p) <= r) out.push(a); }
  return out;
}
