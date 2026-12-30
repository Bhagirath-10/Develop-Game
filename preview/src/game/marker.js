// The marker of a place to go in the world (game.js updateMarkers): a tall light beam that fades upward, seen from
// far off over the roofs and trees, a turning gem over the spot, and on the ground a ring the size of the place
// (the objective's radius: walk or ride into it and it is done) with a soft fill and a slow pulse running out.
// Gold for the objective and a story giver, blue for side work and people who need help, red for trouble.
// A few draws each, no textures; the shared geometries are made once.
import * as THREE from 'three';

let shared = null;
function geoms() {
  if (shared) return shared;
  // a beam: an open cylinder, its colour's alpha going from full at the foot to nothing at the top
  const beam = (r, h) => {
    const g = new THREE.CylinderGeometry(r, r, h, 20, 6, true).translate(0, h / 2, 0);
    const p = g.attributes.position, c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h; c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = Math.pow(1 - k, 1.6); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    return g;
  };
  shared = {
    outer: beam(0.95, 70), core: beam(0.2, 70),
    ring: new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2),
    disc: new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    gem: new THREE.OctahedronGeometry(0.35, 0).scale(0.8, 1.3, 0.8),
  };
  return shared;
}

export function makeMarker(kind) {
  const G = geoms();
  const g = new THREE.Group(); g.userData.kind = kind;
  const col = kind === 'giver' ? 0xe3a72f : kind === 'npc' || kind === 'side' || kind === 'event' ? 0x4fa3ff : kind === 'event_red' ? 0xe04a2f : 0xffd640;
  const mat = (o, extra = {}) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o, fog: false, depthWrite: false, ...extra });
  const icon = new THREE.Mesh(G.gem, mat(0.95, { depthTest: false })); icon.renderOrder = 10; g.add(icon); g.userData.icon = icon;     // shows through walls, like a GTA corona
  if (kind !== 'npc') {
    const beam = new THREE.Group();
    beam.add(new THREE.Mesh(G.outer, mat(0.3, { vertexColors: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
    beam.add(new THREE.Mesh(G.core, mat(0.75, { vertexColors: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })));
    const area = new THREE.Group(); area.position.y = 0.07;
    const ring = new THREE.Mesh(G.ring, mat(0.95, { side: THREE.DoubleSide })); ring.renderOrder = 2;
    const disc = new THREE.Mesh(G.disc, mat(0.16, { side: THREE.DoubleSide })); disc.renderOrder = 1;
    const pulse = new THREE.Mesh(G.ring, mat(0.6, { side: THREE.DoubleSide })); pulse.renderOrder = 2;
    area.add(disc, ring, pulse);
    g.add(beam, area); g.userData.beam = beam; g.userData.area = area; g.userData.pulse = pulse;
    for (const m of [ring, disc, pulse]) { m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; }
  }
  return g;
}

// each frame: the ground ring the size of the place (radius in metres, at least 1.6 m), the pulse running out
export function poseMarker(m, radius, t) {
  const a = m.userData.area; if (!a) return;
  const r = Math.max(1.6, radius || 1.6);
  a.children[0].scale.setScalar(r); a.children[1].scale.setScalar(r);
  const k = (t * 0.6) % 1; const p = m.userData.pulse;
  p.scale.setScalar(r * (0.35 + 0.65 * k)); p.material.opacity = 0.7 * (1 - k);
}
