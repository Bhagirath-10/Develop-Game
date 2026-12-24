// Shut in: something solid closed round him (a set that was built, a stage that began, a road that was cut) and he pushes the
// stick and comes nowhere.  When there is truly no way out for a man on foot, he is put on the nearest free ground.
// Who only runs against a wall, or is ringed by people, is not shut in: people move, and a fight stays a fight.
import * as THREE from 'three';

const WAY = 3;               // metres off the spot: so far out is out
const PUSHED = 6;            // metres of steps with the stick held, inside that ring, before it is looked at (running: a second and a half)
const STEP = 0.3, NEAR = 14;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class ClosedIn {
  constructor(moves) { this.m = moves; this.at = null; this.pushed = 0; this.freed = 0; }
  // one step of len metres was tried
  tried(len) {
    const s = this.m.state; if (s.fast || this.m.swim || this.m.air || this.m.action) { this.at = null; return; }
    if (!this.at || flat(this.at, s.pos) > WAY) { this.at = s.pos.clone(); this.pushed = 0; return; }
    this.pushed += len; if (this.pushed < PUSHED) return;
    this.pushed = 0; if (this.leaves(s.pos)) return;
    const q = this.openSpot(s.pos); if (q) { s.pos.copy(q); s.vy = 0; this.at = null; this.freed++; }
  }
  // a man's step from p, walls and solid things only (a fence he can jump); null: held
  step(p, x, z, len) {
    const h = this.m.h; let d = new THREE.Vector3(x, 0, z); const n = h.wallAhead(p, d, len);
    if (n) { n.y = 0; n.normalize(); d.addScaledVector(n, -d.dot(n)); if (d.lengthSq() < 1e-4) return null; d.normalize(); if (h.wallAhead(p, d, len)) return null; }
    const q = p.clone().addScaledVector(d, len); if (h.solidStep && h.solidStep(q, p)) return null;
    const y = h.floorAt(q, p.y); if (y === null || y === undefined) return null; q.y = y; return q;
  }
  // can he come WAY metres off p?  straight first, then round the corners
  leaves(p) {
    for (let k = 0; k < 16; k++) { const a = ((k * 5) % 16) * Math.PI / 8; let q = p; for (let i = 0; i < 14 && q; i++) { q = this.step(q, Math.sin(a), Math.cos(a), STEP); if (q && flat(q, p) >= WAY) return true; } }
    const seen = new Set(['0,0']), todo = [p.clone()];
    for (let n = 0; n < todo.length; n++) for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, q = this.step(todo[n], Math.sin(a), Math.cos(a), STEP); if (!q) continue; if (flat(q, p) >= WAY) return true;
      const key = Math.round((q.x - p.x) / 0.2) + ',' + Math.round((q.z - p.z) / 0.2); if (!seen.has(key)) { seen.add(key); todo.push(q); }
    }
    return false;
  }
  openSpot(p) {
    const h = this.m.h, g = h.game, S = g && g.solid;
    for (let r = 0.5; r <= NEAR; r += 0.5) for (let k = 0, n = Math.max(8, Math.ceil(r * 8)); k < n; k++) {
      const a = k / n * Math.PI * 2, q = p.clone(); q.x += Math.sin(a) * r; q.z += Math.cos(a) * r;
      const y = h.floorAt(q, p.y + 0.5); if (y === null || y === undefined || Math.abs(y - p.y) > 2) continue; q.y = y;
      if ((h.treeAt && h.treeAt(q, 0.3)) || (h.solidStep && h.solidStep(q, null)) || this.m.waterDepth(q) > 0.45 || (S && S.on && !S.clearAt(q, { self: this.m.state })) || !this.leaves(q)) continue; return q;
    }
    return null;
  }
}
