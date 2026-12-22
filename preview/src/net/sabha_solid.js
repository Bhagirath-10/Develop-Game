// What the work puts in the world is solid (docs/design/19-multiplayer.md): the grain store, the carts with their bullocks and
// a well.  They are not part of the built tiles, so the hero's own walls do not know them: he (and his mount) is put back
// outside, softly, as he walks along them; and the camera that follows him stays out of the ones that stand still
// (world.props.blockers, main.js updateCamera).  The server keeps the bandits out of them (server/sabha/work.js).
import * as THREE from 'three';

export class Solid {
  constructor(S) { this.S = S; this.more = []; this.block = []; this.geo = null; }          // more: places of the wells
  update(on) {
    const S = this.S, th = S.people.things.thing, o = th && th.obj, list = [], stand = [];
    if (on && o && th.kind === 'store') { const p = o.position; list.push([p.x, p.z, 2.3], [p.x - 3.1, p.z - 1.6, 1.4]); stand.push([p, 2.6, 4]); }
    if (on && o && th.kind === 'cart' && th.yaw !== null) for (const k of [-0.8, 0.3, 1.4, 2.5]) list.push([o.position.x + Math.sin(th.yaw) * k, o.position.z + Math.cos(th.yaw) * k, 1.1]);
    if (on) for (const p of this.more) { list.push([p.x, p.z, 1.5]); stand.push([p, 1.4, 1]); }
    const m = S.h.mount, seat = m.riding ? m.horse : m.driving ? m.chariot : null;
    for (const p of seat ? [S.state.pos, seat.pos] : [S.state.pos]) for (const [x, z, r0] of list) {
      const r = r0 + (seat ? 0.6 : 0.3), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d >= r) continue;
      if (d < 0.01) p.x += r; else { p.x = x + (dx / d) * r; p.z = z + (dz / d) * r; }
    }
    this.blocks(stand);
  }
  // a plain cone in the place of each, seen by the camera's rays only
  blocks(list) {
    const S = this.S, B = S.world.props && S.world.props.blockers; if (!B) return;
    while (this.block.length < list.length) { this.geo = this.geo || new THREE.CylinderGeometry(0.35, 1, 1, 14).translate(0, 0.5, 0); const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial()); m.visible = false; m.name = 'sabha_block'; S.scene.add(m); this.block.push(m); }
    this.block.forEach((m, i) => { const q = list[i], at = B.indexOf(m); if (!q) { if (at >= 0) B.splice(at, 1); return; } m.position.copy(q[0]); m.scale.set(q[1], q[2], q[1]); m.updateMatrixWorld(); if (at < 0) B.push(m); });
  }
}
