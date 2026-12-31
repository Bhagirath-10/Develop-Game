// The great landmarks seen from far (the phone and the low tier: src/world.js): the palace, the gate towers and the town
// wall between them (without it a far gate stood alone in the field), past the
// distance at which the rest of the town is left out.  A player finds his way by them.
// Near, a landmark is drawn as it is.  From NEAR_PART of the tier's view distance on, its pieces are left out all at
// once and a plain shell stands there instead: its large faces, each in one colour (900 triangles for the palace, 200
// for a gate).  All shells together are one draw.  A landmark has a haze of its own, near and far (phone.js phMarkFade):
// it fades out over 1 500 m instead of being gone at 340 m.
import * as THREE from 'three';
import { averageColour } from '../people.js';
import { PH } from './phone.js';

const SIZE = { palace: 85, gate: 12 };       // half the side of the square that holds it (m)
// a walled settlement's wall runs round a square of 0.82 of its radius (pipeline/tile_build.py settlement_plan) in runs of
// about 60 m; two of them make one piece here.  WALL: half the strip that holds it, TOWER: half a corner tower
const WALLED = new Set(['capital', 'town', 'fort', 'hill_fort', 'city']), WALL = 7.5;
const NEAR_PART = 0.62, FACE = 1, GONE = 1500;
// (the yard is part of the palace: it lies on its platform, and by itself it was a white line before the walls)
const NOT = /^(road|street|crop|river|water|moat|terrain)/;
// the landmarks of a tile: [{ kind, x, z, rx, rz }] in the tile's own metres (x east, z = -north)
export function marksOf(place) {
  const out = ((place && place.buildings) || []).filter((b) => SIZE[b.kind] && b.pos).map((b) => ({ kind: b.kind, x: b.pos[0], z: -b.pos[1], rx: SIZE[b.kind], rz: SIZE[b.kind], foot: (b.z || 0) + 0.6 }));
  const size = (place && place.size_m) || 1000;
  for (const s of (place && place.settlements) || []) {
    if (!WALLED.has(s.kind) || !(s.radius > 0) || !s.pos) continue;
    const half = s.radius * 0.82, n = Math.max(1, Math.round(Math.max(1, Math.floor(2 * half / 60)) / 2)), step = 2 * half / n, town = { x: s.pos[0], z: -s.pos[1], half };
    for (let side = 0; side < 4; side++) for (let i = 0; i < n; i++) {
      // (the first and the last piece take the corner towers in: they stand 6.5 m past the corner)
      const a = -half + i * step - (i ? 0 : 8), b = -half + (i + 1) * step + (i < n - 1 ? 0 : 8), c = (a + b) / 2, h = (b - a) / 2, off = side % 2 ? half : -half, along = side < 2;
      const m = { kind: 'wall', x: town.x + (along ? c : off), z: town.z + (along ? off : c), rx: along ? h : WALL, rz: along ? WALL : h, town };
      if (m.x + m.rx > -40 && m.x - m.rx < size + 40 && -m.z + m.rz > -40 && -m.z - m.rz < size + 40) out.push(m);
    }
  }
  return out;
}
export const markable = (name) => !NOT.test(name || '');
export const markAt = (marks, x, z) => marks.findIndex((m) => Math.abs(x - m.x) < m.rx && Math.abs(z - m.z) < m.rz);
export const markBox = (m) => [m.x - m.rx, m.x + m.rx, m.z - m.rz, m.z + m.rz];
export const markNear = (far) => far * NEAR_PART;

export class Landmarks {
  constructor(root) { this.root = root; this.tiles = new Map(); this.mesh = null; this.list = []; this.mat = null; }
  // the shells of a tile just loaded: from the town's own meshes; they stay when the tile is let go
  add(tile, marks, scene, group) { const s = this.steps(tile, marks, scene, group); while (!s.next().done); }
  // (3000 triangles at a time: a town has a quarter of a million)
  * steps(tile, marks, scene, group) {
    if (!marks.length || this.tiles.has(tile.id)) return;
    group.updateMatrixWorld(true); const back = group.matrixWorld.clone().invert(), M = new THREE.Matrix4(), out = marks.map(() => ({ P: [], C: [] })), v = [0, 1, 2].map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), c = new THREE.Color();
    const all = []; scene.traverse((o) => all.push(o)); for (const o of all) {
      if (!o.isMesh || o.userData.chunk || Array.isArray(o.material) || !markable(o.material.name)) continue;
      const g = o.geometry, pos = g.attributes.position, col = g.attributes.color, ix = g.index; M.multiplyMatrices(back, o.matrixWorld); let base = null;
      const n = ix ? ix.count : pos.count, E = M.elements, at = [0, 0, 0];
      // (a whole town, of which a few houses count: a corner far from all of them is left in plain numbers, nothing made for it)
      for (let t = 0; t < n; t += 3) {
        if (t % 9000 === 8997) yield; for (let k = 0; k < 3; k++) at[k] = ix ? ix.getX(t + k) : t + k;
        const px = pos.getX(at[0]), py = pos.getY(at[0]), pz = pos.getZ(at[0]), wx = E[0] * px + E[4] * py + E[8] * pz + E[12], wz = E[2] * px + E[6] * py + E[10] * pz + E[14]; let near = false;
        for (let k = 0; k < marks.length && !near; k++) { const m = marks[k]; near = Math.abs(wx - m.x) < m.rx + 45 && Math.abs(wz - m.z) < m.rz + 45; } if (!near) continue;
        v[0].fromBufferAttribute(pos, at[0]).applyMatrix4(M);
        v[1].fromBufferAttribute(pos, at[1]).applyMatrix4(M); v[2].fromBufferAttribute(pos, at[2]).applyMatrix4(M);
        const i = markAt(marks, (v[0].x + v[1].x + v[2].x) / 3, (v[0].z + v[1].z + v[2].z) / 3); if (i < 0 || e1.subVectors(v[1], v[0]).cross(e2.subVectors(v[2], v[0])).length() < 2 * FACE) continue;
        base = base || averageColour(o.material); c.copy(base); if (col && o.material.vertexColors) { let r = 0, gg = 0, b = 0; for (const a of at) { r += col.getX(a) / 3; gg += col.getY(a) / 3; b += col.getZ(a) / 3; } c.r *= r; c.g *= gg; c.b *= b; }
        for (const p of v) { out[i].P.push(p.x, p.y, p.z); out[i].C.push(c.r, c.g, c.b); }
      }
    }
    yield;
    this.tiles.set(tile.id, { id: tile.id, x: tile.x, y: tile.y, marks, out }); this.build();
  }
  build() {
    if (this.mesh) { this.root.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
    const P = [], C = [], ranges = [], bounds = []; this.list = []; const first = [...this.tiles.values()][0]; this.at = first;
    for (const t of this.tiles.values()) t.marks.forEach((m, i) => {
      const o = t.out[i], start = P.length / 3; if (!o.P.length) return; const dark = m.kind === 'gate' ? 0.8 : 1;          // (the sun lies on a gate's lime: it was as pale as the haze behind it)
      const dx = (t.x - first.x) * 1000, dz = -(t.y - first.y) * 1000, box = new THREE.Box3(), p = new THREE.Vector3();
      for (let k = 0; k < o.P.length; k += 3) { p.set(o.P[k] + dx, o.P[k + 1], o.P[k + 2] + dz); box.expandByPoint(p); P.push(p.x, p.y, p.z); C.push(o.C[k] * dark, o.C[k + 1] * dark, o.C[k + 2] * dark); }
      ranges.push({ start, count: o.P.length / 3 }); bounds.push({ boxInitialized: true, box, sphereInitialized: true, sphere: box.getBoundingSphere(new THREE.Sphere()) });
      const b = markBox(m); this.list.push({ kind: m.kind, tile: t.id, foot: m.foot ?? box.min.y + 1.5, town: m.town && { x: m.town.x + dx, z: m.town.z + dz, half: m.town.half }, box: [b[0] + dx, b[1] + dx, b[2] + dz, b[3] + dz], triangles: o.P.length / 9 });
    });
    if (!ranges.length) { this.mesh = null; return; }
    // (ranges of one triangle list in one multi-draw, as the town's pieces: world.js chunkMesh)
    const c = this.mesh = new THREE.BatchedMesh(ranges.length, 0, 0, this.material()), n = P.length / 3, ia = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) ia[i] = i;
    c.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); c.geometry.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); c.geometry.setIndex(new THREE.BufferAttribute(ia, 1));
    c._geometryInitialized = true; c._geometryCount = ranges.length; c._drawRanges.push(...ranges); c._bounds.push(...bounds); for (let i = 0; i < ranges.length; i++) { c.addInstance(i); c.setVisibleAt(i, false); }
    c.sortObjects = false; c.frustumCulled = false; c.castShadow = c.receiveShadow = false; c.raycast = () => {}; c.name = 'landmarks_far'; c.visible = false; this.root.add(c);
  }
  material() {
    if (this.mat) return this.mat;
    const m = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }); m.name = 'landmarks_far';
    m.defines = { ...m.defines, LANDMARK_FAR: 1 }; return m;
  }
  // the camera moved, or the origin did.  toLocal: a world point (km) into the scene
  update(cam, far, toLocal, loaded = () => true) {
    const c = this.mesh; if (!c) return;
    c.position.copy(toLocal(this.at.x, this.at.y)); const x = cam.x - c.position.x, z = cam.z - c.position.z; let any = false;
    this.list.forEach((l, i) => { const b = l.box, d = Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[2] - z, 0, z - b[3])); l.shown = far !== Infinity && (d >= markNear(far) || !loaded(l.tile)) && d < Math.max(GONE, far); c.setVisibleAt(i, l.shown); any = any || l.shown; });
    c.visible = any;
    // the nearest one that is drawn as it is gets the shells' haze too (phone.js), or it would fade as one walks up to it
    let best = null, bd = Infinity, wall = null, wd = Infinity;
    if (far !== Infinity) for (const l of this.list) { const b = l.box, d = Math.hypot((b[0] + b[1]) / 2 - x, (b[2] + b[3]) / 2 - z); if (l.shown) continue; if (l.town) { if (d < wd) { wd = d; wall = l; } } else if (d < bd) { bd = d; best = l; } }
    const T = PH.hazeWall; if (wall) Object.assign(T, { x: wall.town.x + c.position.x, y: wall.town.z + c.position.z, z: wall.town.half, w: wall.foot }); else T.w = 1e6;
    const H = PH.hazeMark, b = best && best.box; if (b) Object.assign(H, { x: (b[0] + b[1]) / 2 + c.position.x, y: (b[2] + b[3]) / 2 + c.position.z, z: (b[1] - b[0]) / 2, w: best.foot }); else H.w = 1e6;
  }
}
