// Shut in: something solid closed round him (a set that was built, a stage that began, a road that was cut) and he pushes the
// stick and comes nowhere.  When there is truly no way out for a man on foot, he is put on the nearest free ground.
// Who only runs against a wall, or is ringed by people, is not shut in: people move, and a fight stays a fight.
import * as THREE from 'three';

const WAY = 3;               // metres off the spot: so far out is out
const ROOM = 100;            // more floor than this (squares of 20 cm: 4 m2) is a room or a cell and may be shut on purpose; less is a gap he is stuck in
const PUSHED = 6;            // metres of steps with the stick held, inside that ring, before it is looked at (running: a second and a half); twice as many each time after
const STEP = 0.3, NEAR = 4, SHARE = 24;          // (SHARE: so many steps are asked in one picture; the whole question is spread over some)
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class ClosedIn {
  constructor(moves) { this.m = moves; this.at = null; this.pushed = 0; this.next = PUSHED; this.freed = 0; this.job = null; this.n = 0; }
  // one step of len metres was tried
  tried(len) {
    const s = this.m.state; if (s.fast || this.m.swim || this.m.air || this.m.action) { this.at = this.job = null; return; }
    if (!this.at || flat(this.at, s.pos) > WAY) { this.at = s.pos.clone(); this.pushed = 0; this.next = PUSHED; this.job = null; return; }
    if (this.job) { const j = this.job.next(); if (!j.done) return; this.job = null; if (j.value) { s.pos.copy(j.value); s.vy = 0; this.at = null; this.freed++; } return; }
    this.pushed += len; if (this.pushed < this.next) return;
    this.pushed = 0; this.next *= 2; this.job = this.look(s.pos.clone());
  }
  *look(p) { return (yield* this.way(p)) ? null : yield* this.openSpot(p); }
  leaves(p) { const j = this.way(p); let v; do v = j.next(); while (!v.done); return v.value; }          // (all at once: the tests)
  // a man's step from p, walls and solid things only (a fence he can jump); null: held
  step(p, x, z, len) {
    const h = this.m.h; let d = new THREE.Vector3(x, 0, z); const n = h.wallAhead(p, d, len);
    if (n) { n.y = 0; n.normalize(); d.addScaledVector(n, -d.dot(n)); if (d.lengthSq() < 1e-4) return null; d.normalize(); if (h.wallAhead(p, d, len)) return null; }
    const q = p.clone().addScaledVector(d, len); if (h.solidStep && h.solidStep(q, p)) return null;
    const y = h.floorAt(q, p.y); if (y === null || y === undefined) return null; q.y = y; return q;
  }
  // can he come WAY metres off p, or has he at least a room to walk in?  straight first, then round the corners
  *way(p) {
    for (let k = 0; k < 16; k++) { if (k) yield; const a = ((k * 5) % 16) * Math.PI / 8; let q = p; for (let i = 0; i < 14 && q; i++) { q = this.step(q, Math.sin(a), Math.cos(a), STEP); if (q && flat(q, p) >= WAY) return true; } }
    const seen = new Set(['0,0']), todo = [p.clone()];
    for (let n = 0; n < todo.length; n++) for (let k = 0; k < 16; k++) {
      if (++this.n % SHARE === 0) yield;
      const a = k * Math.PI / 8, q = this.step(todo[n], Math.sin(a), Math.cos(a), STEP); if (!q) continue; if (flat(q, p) >= WAY) return true;
      const key = Math.round((q.x - p.x) / 0.2) + ',' + Math.round((q.z - p.z) / 0.2); if (!seen.has(key)) { seen.add(key); if (seen.size > ROOM) return true; todo.push(q); }
    }
    this.size = seen.size; return false;
  }
  // the nearest open ground: at most NEAR metres off, no wall between, and never out of a room of the story or into one
  *openSpot(p) {
    const h = this.m.h, g = h.game, S = g && g.solid, P = g && g.places, room = (v) => !!(P && P.indoors && P.indoors(v.clone().sub(g.root.position))), here = room(p);
    for (let r = 0.5; r <= NEAR; r += 0.5) for (let k = 0, n = Math.max(8, Math.ceil(r * 8)); k < n; k++) {
      if (++this.n % 6 === 0) yield;
      const a = k / n * Math.PI * 2, q = p.clone(); q.x += Math.sin(a) * r; q.z += Math.cos(a) * r;
      const y = h.floorAt(q, p.y + 0.5); if (y === null || y === undefined || Math.abs(y - p.y) > 1) continue; q.y = y;
      if ((h.treeAt && h.treeAt(q, 0.3)) || (h.solidStep && h.solidStep(q, null)) || room(q) !== here || h.wallAhead(p, _d.set(Math.sin(a), 0, Math.cos(a)), r)) continue;
      if (this.m.waterDepth(q) > 0.45 || (S && S.on && !S.clearAt(q, { self: this.m.state })) || !(yield* this.way(q))) continue; return q;
    }
    return null;
  }
}
const _d = new THREE.Vector3();
