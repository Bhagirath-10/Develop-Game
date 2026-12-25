// The marker of a place to go in the world (game.js updateMarkers): a faint light that fades upward, eighteen metres high (it was a
// hard white pole through the whole sky), a turning gem over the spot, and on the ground a thin ring the size of the place
// (the objective's radius: walk or ride into it and it is done) with a faint shine inside and a slow pulse running out.
// Gold for the objective and a story giver, blue for side work and people who need help, red for trouble.
// Four draws each (the gem, the beam, the ring with its fill, the pulse), no textures; the shared geometries are made once.
// The ring, its fill and the pulse lie on the ground (drape): as one flat plate a wide place went into the first rise of the
// earth, a corner of light yellow ground beside the hero was cut off straight and half the ring was not there.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// (light is added up before the screen's curve: a tenth of light over dusk ground was a solid gold plate, over half the picture in a wide place)
const FILL = 0.014;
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
  // (the fill has rings of corners inside: it bends with the ground)
  const fill = (n, k) => new THREE.RingGeometry(0.001, 1, n, k).rotateX(-Math.PI / 2);
  shared = {
    beam: mergeGeometries([beam(0.95, 18, 0.1), beam(0.55, 18, 0.1), beam(0.2, 18, 0.13)]),
    area: mergeGeometries([flat(fill(48, 2), FILL), flat(ring(0.93), 1), wall(0.02, 64)]),
    ring: ring(0.95),
    // a wide place: a ring of a tenth of its size was a yellow road (300 m: 30 m broad, all the ground was gold).  A line
    // that lies flat 30 m off is less than one dot high and breaks into dashes: a low band of light stands on it
    mid: mergeGeometries([flat(fill(48, 6), FILL), flat(ring(0.968, 80), 1), wall(0.012, 80)]), midRing: ring(0.98, 80),
    broad: mergeGeometries([flat(ring(0.977, 96), 0.95), wall(0.011, 96)]), broadRing: ring(0.987, 96),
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
    const place = new THREE.Mesh(G.area, mat(1, { vertexColors: true, ...both })); place.renderOrder = 1; place.material.color.multiplyScalar(1.5);          // (the ring stays clear at noon)
    const pulse = new THREE.Mesh(G.ring, mat(0.6, both)); pulse.renderOrder = 2;
    area.add(place, pulse);
    g.add(beam, area); g.userData.beam = beam; g.userData.area = area; g.userData.pulse = pulse;
    for (const m of [place, pulse]) { m.material.polygonOffset = true; m.material.polygonOffsetFactor = -4; }
  }
  return g;
}

// which ring for a place of this radius: its line is half a metre broad or less, up to 1.4 m in the widest; over 90 m he stands in a whole field and
// sees no ring of it (the beam and the arrow on the map show where)
export const ringOf = (r) => (r <= 8 ? 'area' : r <= 35 ? 'mid' : r <= 60 ? 'broad' : r <= 90 ? 'wide' : null);

// How the ground lies round the middle of a place: RINGS circles of corners out to the radius, SPOKES on each; h(k, a) metres over the middle.
const RINGS = 6, SPOKES = 48, RIM = [0, 6, 12, 18, 24, 30, 36, 42];
const spot = (r, k, a) => { const w = (a / SPOKES) * Math.PI * 2, d = (r * k) / RINGS; return [Math.cos(w) * d, -Math.sin(w) * d]; };
function level(H, rho, w) {
  const f = Math.min(RINGS, Math.max(0, rho * RINGS)), k = Math.min(RINGS - 1, Math.floor(f)), u = f - k, b = ((w / (Math.PI * 2)) * SPOKES + SPOKES) % SPOKES, a = Math.floor(b) % SPOKES, v = b - Math.floor(b), a2 = (a + 1) % SPOKES;
  const at = (q, s) => (q ? H[(q - 1) * SPOKES + s] : 0);
  return (at(k, a) * (1 - v) + at(k, a2) * v) * (1 - u) + (at(k + 1, a) * (1 - v) + at(k + 1, a2) * v) * u;
}
// one shape of the shared ones, as this marker's own, bent to the ground (scale: how large it is drawn now)
function bend(mesh, from, H, r, scale) {
  let g = mesh.userData.own; if (!g || g.userData.from !== from) { if (g) g.dispose(); g = mesh.userData.own = from.clone(); g.userData.from = from; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4); }
  const P = from.attributes.position, p = g.attributes.position;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); p.setY(i, P.getY(i) + level(H, Math.hypot(x, z) * scale / r, Math.atan2(-z, x)) / scale); }
  p.needsUpdate = true; mesh.geometry = g;
}
const plain = (mesh, from) => { if (mesh.userData.own) { mesh.userData.own.dispose(); mesh.userData.own = null; } mesh.geometry = from; };
export function dropMarker(m) { const a = m.userData.area; if (a) for (const c of a.children) if (c.userData.own) c.userData.own.dispose(); }
// the ground asked again: when the marker stands elsewhere or has another size (one that goes with somebody: four times a second),
// and when the ground itself was made anew (eight corners on its rim, once a second)
function ground(m, r, t, under) {
  const U = m.userData, p = m.position, L = U.lie || (U.lie = { H: new Float32Array(RINGS * SPOKES), at: null, t: -9, look: -9, on: false });
  if (t < L.t) L.t = L.look = -9;
  const moved = !L.at || L.r !== r || Math.abs(p.x - L.at.x) + Math.abs(p.y - L.at.y) + Math.abs(p.z - L.at.z) > 0.05; let again = moved && (!L.at || L.r !== r || t - L.t > 0.25);
  const ask = (k, a) => { const [x, z] = spot(r, k, a), h = under(x, z); return h === null ? 0 : h; };
  if (!moved && t - L.look > 1) { L.look = t; again = L.mid !== (under(0, 0) !== null) || L.on && RIM.some((a) => Math.abs(ask(RINGS, a) - L.H[(RINGS - 1) * SPOKES + a]) > 0.03); }
  if (!again) return L.on ? L : null;
  L.at = p.clone(); L.r = r; L.t = L.look = t; L.mid = L.on = under(0, 0) !== null; L.n = (L.n || 0) + 1;
  if (L.on) for (let k = 1; k <= RINGS; k++) for (let a = 0; a < SPOKES; a++) L.H[(k - 1) * SPOKES + a] = ask(k, a);
  return L.on ? L : null;
}

// each frame: the ground ring the size of the place (radius in metres, at least 1.6 m), the pulse running out.  under(x, z): the ground's
// height there over the marker's own (m), or null where the marker does not stand on the ground (a floor: it stays flat)
export function poseMarker(m, radius, t, under = null) {
  const a = m.userData.area; if (!a) return;
  const r = Math.max(1.6, radius || 1.6), S = ringOf(r); a.visible = S !== null; if (!S) return;
  const G = geoms(), place = a.children[0], p = m.userData.pulse, P = G[S === 'area' ? 'ring' : S + 'Ring'], L = under && ground(m, r, t, under);
  if (!L) { plain(place, G[S]); plain(p, P); } else if (place.userData.n !== L.n || !place.userData.own || place.userData.own.userData.from !== G[S]) { place.userData.n = L.n; bend(place, G[S], L.H, r, r); }
  place.scale.setScalar(r);
  const k = (t * 0.6) % 1;
  p.scale.setScalar(r * (0.35 + 0.65 * k)); p.material.opacity = 0.35 * (1 - k); if (L) bend(p, P, L.H, r, p.scale.x);
}
