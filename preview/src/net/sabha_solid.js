// What the work puts in the world is solid (docs/design/19-multiplayer.md): the grain store, the carts with their bullocks and
// a well.  They are not part of the built tiles, so the hero's own walls do not know them: he (and his mount) is put back
// outside, softly, as he walks along them; and the camera that follows him stays out of the ones that stand still
// (world.props.blockers, main.js updateCamera).  The server keeps the bandits out of them (server/sabha/work.js).
import * as THREE from 'three';

// He stays about a metre off the store's walls: the camera comes no nearer to his head than 0.6 m (main.js), so with his back
// to the wall it would stand in it.
// what the camera's rays meet: [half width, height] from the ground up to the top (the huts of the store: kit.js roundHut)
const SHAPES = { hut: [[2, 0], [2, 1.75], [2.75, 1.8], [0.1, 4.8]], shed: [[1.25, 0], [1.25, 1.3], [2, 1.35], [0.1, 3.6]], well: [[1.3, 0], [1.3, 1]] };
export class Solid {
  constructor(S) { this.S = S; this.more = []; this.block = new Map(); }          // more: places of the wells
  update(on) {
    const S = this.S, th = S.people.things.thing, o = th && th.obj, list = [], stand = [];
    if (on && o && th.kind === 'store') { const p = o.position; list.push([p.x, p.z, 2.9], [p.x - 3.1, p.z - 1.6, 2.1]); stand.push(['hut', p.x, p.y, p.z], ['shed', p.x - 3.1, p.y, p.z - 1.6]); }
    if (on && o && th.kind === 'cart' && th.yaw !== null) for (const k of [-0.8, 0.3, 1.4, 2.5]) list.push([o.position.x + Math.sin(th.yaw) * k, o.position.z + Math.cos(th.yaw) * k, 1.1]);
    if (on) for (const p of this.more) { list.push([p.x, p.z, 1.5]); stand.push(['well', p.x, p.y, p.z]); }
    const m = S.h.mount, seat = m.riding ? m.horse : m.driving ? m.chariot : null;
    for (const p of seat ? [S.state.pos, seat.pos] : [S.state.pos]) for (const [x, z, r0] of list) {
      const r = r0 + (seat ? 0.6 : 0.3), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d >= r) continue;
      if (d < 0.01) p.x += r; else { p.x = x + (dx / d) * r; p.z = z + (dz / d) * r; }
    }
    this.blocks(stand);
  }
  // plain shapes in their place, not drawn: only the camera's rays meet them
  blocks(list) {
    const S = this.S, B = S.world.props && S.world.props.blockers; if (!B) return; const now = new Set();
    for (const [id, x, y, z] of list) {
      let m = this.block.get(id); now.add(id);
      if (!m) { m = new THREE.Mesh(new THREE.LatheGeometry(SHAPES[id].map(([r, h]) => new THREE.Vector2(r, h)), 14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.visible = false; m.name = 'sabha_block'; S.scene.add(m); this.block.set(id, m); }
      m.position.set(x, y, z); m.updateMatrixWorld(); if (!B.includes(m)) B.push(m);
    }
    for (const [id, m] of this.block) if (!now.has(id) && B.includes(m)) B.splice(B.indexOf(m), 1);
  }
}
