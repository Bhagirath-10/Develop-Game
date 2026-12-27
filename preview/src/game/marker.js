// The marker of a place to go in the world (game.js updateMarkers): a tall light beam that fades upward, seen from
// far off over the roofs and trees, a turning gem over the spot, and on the ground a ring the size of the place
// (the objective's radius: walk or ride into it and it is done) with a soft fill and a slow pulse running out.
// Gold for the objective and a story giver, blue for side work and people who need help, red for trouble.
// Four draws each (the gem, the beam, the ring with its fill, the pulse), no textures; the shared geometries are made once.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

let shared = null;
function geoms() {
  if (shared) return shared;
  // a beam: an open cylinder, its colour's alpha going from full at the foot to nothing at the top
  const beam = (r, h, o) => {
    const g = new THREE.CylinderGeometry(r, r, h, 20, 6, true).translate(0, h / 2, 0);
    const p = g.attributes.position, c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h; c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = o * Math.pow(1 - k, 1.6); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 4));
    return g;
  };
  // one alpha for all of a flat shape, in its colours
  const flat = (g, o) => { const n = g.attributes.position.count, c = new Float32Array(n * 4).fill(1); for (let i = 0; i < n; i++) c[i * 4 + 3] = o; g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; };
  const ring = (inner = 0.9, n = 64) => new THREE.RingGeometry(inner, 1, n).rotateX(-Math.PI / 2);
  // the band of light on the line of a wide ring: h of the radius high, gone at the top
  const wall = (h, n) => { const g = new THREE.CylinderGeometry(1, 1, h, n, 1, true).translate(0, h / 2, 0), p = g.attributes.position, c = new Float32Array(p.count * 4).fill(1); for (let i = 0; i < p.count; i++) c[i * 4 + 3] = p.getY(i) > h / 2 ? 0 : 0.85; g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; };
  shared = {
    beam: mergeGeometries([beam(0.95, 70, 0.3), beam(0.2, 70, 0.75)]),
    area: mergeGeometries([flat(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), 0.16), flat(ring(), 0.95)]),
    ring: ring(),
    // a wide place: a ring of a tenth of its size was a yellow road (300 m: 30 m broad, all the ground was gold).  A line
    // that lies flat 30 m off is less than one dot high and breaks into dashes: a low band of light stands on it
    mid: mergeGeometries([flat(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), 0.1), flat(ring(0.96, 80), 0.9), wall(0.012, 80)]), midRing: ring(0.96, 80),
    broad: mergeGeometries([flat(ring(0.977, 96), 0.9), wall(0.011, 96)]), broadRing: ring(0.977, 96),
    wide: mergeGeometries([flat(ring(0.985, 112), 0.8), wall(0.008, 112)]), wideRing: ring(0.985, 112),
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
    // (seen from both sides in one pass: three.js draws a see-through two-sided thing twice otherwise)
    const both = { side: THREE.DoubleSide, forceSinglePass: true };
    const beam = new THREE.Mesh(G.beam, mat(1, { vertexColors: true, blending: THREE.AdditiveBlending, ...both }));
    const area = new THREE.Group(); area.position.y = 0.07;
    const place = new THREE.Mesh(G.area, mat(1, { vertexColors: true, ...both })); place.renderOrder = 1;
    const pulse = new THREE.Mesh(G.ring, mat(0.6, both)); pulse.renderOrder = 2;
    area.add(place, pulse);
    g.add(beam, area); g.userData.beam = beam; g.userData.area = area; g.userData.pulse = pulse;
    for (const m of [place, pulse]) { m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; }
  }
  return g;
}

// which ring for a place of this radius: its line is about a metre broad, never more than 1.4 m; over 90 m he stands in a whole field and
// sees no ring of it (the beam and the arrow on the map show where)
export const ringOf = (r) => (r <= 8 ? 'area' : r <= 35 ? 'mid' : r <= 60 ? 'broad' : r <= 90 ? 'wide' : null);

// each frame: the ground ring the size of the place (radius in metres, at least 1.6 m), the pulse running out
export function poseMarker(m, radius, t) {
  const a = m.userData.area; if (!a) return;
  const r = Math.max(1.6, radius || 1.6), S = ringOf(r); a.visible = S !== null; if (!S) return;
  const G = geoms(), place = a.children[0], p = m.userData.pulse; place.geometry = G[S]; p.geometry = G[S === 'area' ? 'ring' : S + 'Ring'];
  place.scale.setScalar(r);
  const k = (t * 0.6) % 1;
  p.scale.setScalar(r * (0.35 + 0.65 * k)); p.material.opacity = 0.7 * (1 - k);
}
