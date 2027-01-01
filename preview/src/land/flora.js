// The land's trees (src/land): forests of neem, fig, sal and the hill pines, lone trees over the open land, all
// streamed with the chunks (their places come from the land worker with each chunk, build.js buildTrees).  Near the
// hero the few nearest are the built tiles' tree models (world.js), the rest the shapes of render/crowns.js, all in one
// draw; farther out each tree is two
// crossed pictures (one draw for all of them); past that the forest is the darker ground of the chunks.  The lists are
// made again when the hero has moved some way, not every frame.  The trunks near him are solid (treeAt).
import * as THREE from 'three';
import { hash2 } from './noise.js';
import { gridHeight } from './build.js';
import { WATER_Y } from './spec.js';
import { onSite } from './sites.js';
import { TRUNK_MAT, LEAF_COLOURS } from '../world.js';
import { landTree, treeBatch, farSheet, LAND_KINDS, WIDE, FAR_CELLS, FAR_SIZE } from '../render/crowns.js';
import { cutout } from '../render/quality.js';
import { farCalm } from '../render/feel_look.js';

// the kinds of build.js buildTrees: 0 big neem, 1 banyan, 2 neem, 3 small neem, 4 bush, 5 pine, 6 sal, 7 fan palm, 8 thorn
// 9 dead or burnt trunk, 10 bamboo, 11 mango (region_look.js)
const SCALE = [1.0, 1.0, 0.95, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0];
const REAL = [0, 1, 4, 6, 7, -1, 2, -1, -1, -1, -1, -1];        // -> the built tiles' tree models (world.js TREE_MODELS) near him; -1: none, its shape is drawn
const TRUNK_R = [0.45, 0.5, 0.4, 0.2, 0.2, 0.3, 0.32, 0.25, 0.25, 0.35, 0.45, 0.45];
// height, width of the crown, its middle and half its height (parts of the height), at scale 1
const DIM = [[14, 15, 0.66, 0.3], [14, 18, 0.62, 0.32], [12.5, 13, 0.66, 0.3], [7.5, 7.5, 0.66, 0.3], [4, 6, 0.5, 0.55], [14, 7, 0.6, 0.36], [16, 9, 0.62, 0.32], [15, 7, 0.86, 0.16], [7.5, 11, 0.84, 0.18], [12, 1.5, 0.4, 0.3], [12.5, 8, 0.66, 0.34], [11.5, 13, 0.6, 0.36]];
const COLS = [LEAF_COLOURS.neem, LEAF_COLOURS.fig, LEAF_COLOURS.neem, LEAF_COLOURS.neem, LEAF_COLOURS.bush, [0x24361e, 0x2b3d22, 0x1f3019], [0x3a4c20, 0x445624, 0x33441c], [0x46562c, 0x4e5a2c, 0x3e5026], [0x5a5e34, 0x646436, 0x50582e], [0x665a4c, 0x72655a, 0x584e44], [0x526428, 0x5e6c2e, 0x485a24], [0x2c4a1c, 0x345220, 0x284218]];
const _l = [1, 1, 1, 1];          // (the region's leaves, and how burnt its dead trunks are)
const FINE2 = 60 * 60;                               // (nearer than this: the shape with all its leaf sprays)

// two crossed quads, 1 m wide and high, standing on 0
function crossGeometry() {
  const pos = [], uv = [], nrm = [], idx = [];
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI / 2, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, b = pos.length / 3;
    pos.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    for (let i = 0; i < 4; i++) nrm.push(0, 1, 0);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx); return g;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();

export class LandFlora {
  // o: { world, group (the land's), phone, shadows }
  constructor(o) {
    Object.assign(this, { world: o.world, phone: !!o.phone, terrain: o.terrain, fn: o.fn });
    this.group = new THREE.Group(); this.group.name = 'land_trees'; o.group.add(this.group);
    this.nearR = this.phone ? 120 : 280; this.farR = this.phone ? 560 : 1250;
    this.maxNear = this.phone ? 500 : 4500; this.maxAll = this.phone ? 1500 : 9000; this.maxFar = this.phone ? 3500 : 26000; this.realMax = this.phone ? 4 : 90;
    // the trees near him: all kinds in one draw, each left out while it is not in view; of each kind two shapes
    const geos = []; for (let k = 0; k < LAND_KINDS; k++) geos.push(landTree(k), landTree(k, true));
    const B = (this.batch = treeBatch(this.maxAll, geos, 'land_tree')); this.used = 0;
    B.castShadow = !!o.shadows && !this.phone; B.receiveShadow = true; this.group.add(B);
    _c.setScalar(0.08); for (let i = 0; i < this.maxAll; i++) { B.addInstance(B.userData.ids[0]); B.setVisibleAt(i, false); } B.setColorAt(0, _c);
    // fallen trunks on the forest floor (the trees' own bark material): one draw
    this.logMax = this.phone ? 40 : 160;
    this.logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 1, 7, 1).rotateZ(Math.PI / 2), TRUNK_MAT, this.logMax);
    this.logs.count = 0; this.logs.frustumCulled = false; this.logs.castShadow = !!o.shadows && !this.phone; this.logs.receiveShadow = true; this.logs.name = 'land_logs'; this.group.add(this.logs);
    // the far pictures: one draw
    const mat = cutout(new THREE.MeshStandardMaterial({ map: farSheet(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95 })); mat.defines = { ...mat.defines, FAR_KEEP: 1, FAR_SHRINK: '' };          // (on a hill: out of the haze with it, phone.js)
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float atlas;\nvarying float vDead;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDead = abs( atlas - 9.0 );')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vec2((uv.x + atlas) / ${FAR_CELLS}.0, uv.y);\n#endif`);
      // (both sides of the crossed pictures have the light from above: every plane seen from behind had it from below, and was nearly black)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDead;');
      farCalm(sh, { leaf: 'vDead > 0.5', normal: 'normal = normalize( vNormal * mix( faceDirection, 1.0, uFarDay ) + vec3( 0.0, 0.0, 0.35 * uFarDay ) );' });
    };
    mat.customProgramCacheKey = () => 'land-far-trees';
    this.farMesh = new THREE.InstancedMesh(crossGeometry(), mat, this.maxFar);
    this.farMesh.geometry.setAttribute('atlas', new THREE.InstancedBufferAttribute(new Float32Array(this.maxFar), 1));
    this.farMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.maxFar * 3).fill(1), 3);
    this.farMesh.count = 0; this.farMesh.frustumCulled = false; this.farMesh.name = 'land_far_trees';
    this.group.add(this.farMesh);
    this.chunks = new Map();        // "x,y" -> { x, y, list }
    this.at = null; this.farAt = null; this.solid = new Map(); this.crowns = new Map(); this.realList = [];
    this.counts = { near: 0, far: 0 };
  }
  // a chunk's trees came in (or went: list null)
  setChunk(c) { const k = c.x + ',' + c.y; if (c.treeList) this.chunks.set(k, { x: c.x, y: c.y, list: c.treeList }); else this.chunks.delete(k); this.at = null; this.farAt = null; }
  // the hero (scene position): the lists made again after a walk of 25 m (near) or 90 m (far)
  update(p, force = false) {
    const O = this.world.origin;
    if (!force && this.at && this.at.distanceToSquared(p) < 25 * 25 && this.farAt && this.farAt.distanceToSquared(p) < 90 * 90 && this.O === O.x + ',' + O.y) return;
    const doFar = force || !this.farAt || this.farAt.distanceToSquared(p) >= 90 * 90 || this.O !== O.x + ',' + O.y;
    this.at = p.clone(); if (doFar) this.farAt = p.clone(); this.O = O.x + ',' + O.y;
    const nR2 = this.nearR * this.nearR, fR2 = this.farR * this.farR;
    // the trees nearest him are drawn by the built tiles' real tree models (world.js NearTrees), the rest here
    const NT = this.world.near, realR = NT && NT.ready ? NT.near + (this.phone ? 8 : 30) : 0, rR2 = realR * realR;
    this.realList = [];
    const lists = DIM.map(() => []); const far = [];
    this.solid.clear(); this.crowns.clear();
    for (const ch of this.chunks.values()) {
      if (this.world.tileAt(ch.x + 0.5, ch.y + 0.5)) continue;
      const ox = (ch.x - O.x) * 1000, oz = -(ch.y - O.y) * 1000;
      // the whole chunk too far: skipped
      const cx = Math.max(ox, Math.min(p.x, ox + 1000)), cz = Math.max(oz - 1000, Math.min(p.z, oz));
      const dc = (cx - p.x) ** 2 + (cz - p.z) ** 2; if (dc > fR2) continue;
      const L = ch.list;
      for (let i = 0; i < L.length; i += 6) {
        const x = ox + L[i], z = oz + L[i + 2], d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (d2 > fR2) continue;
        const kind = L[i + 5] | 0;
        if (d2 < 60 * 60) { const key = Math.floor(x / 4) + ',' + Math.floor(z / 4); let a = this.solid.get(key); if (!a) this.solid.set(key, (a = [])); a.push(x, z, TRUNK_R[kind] * L[i + 3]); this.crown(x, L[i + 1], z, kind, L[i + 3] * SCALE[kind]); }
        if (d2 < rR2 && REAL[kind] >= 0 && (this.realList.length < this.realMax || d2 < this.realFar)) {
          const k = 0.62 * L[i + 3] * SCALE[kind], w = WIDE[kind];
          _p.set(x, L[i + 1] - 0.1, z); _q.setFromAxisAngle(_up, L[i + 4]); _s.set(k * w[0], k * w[1], k * w[0]);
          this.realList.push({ m: new THREE.Matrix4().compose(_p, _q, _s), model: REAL[kind], shade: 0.8 + ((i * 7) % 9) / 22, d2, x, y: L[i + 1], z, kind, i, sc: L[i + 3] * SCALE[kind], yaw: L[i + 4] });
          continue;
        }
        if (d2 < nR2) {
          const list = lists[kind];
          if (list.length < this.maxNear * 7) list.push(x, L[i + 1], z, L[i + 3] * SCALE[kind], L[i + 4], kind, i);      // (7 numbers a tree)
          // (its trunk is solid: above)
        } else if (doFar && far.length < this.maxFar * 6) far.push(x, L[i + 1], z, L[i + 3] * SCALE[kind], kind, i);
      }
    }
    this.fill(p, O, lists);
    // the real models are heavy (thousands of triangles a tree): only the nearest ones; the rest as the shapes
    if (this.realList.length > this.realMax) {
      this.realList.sort((a, b) => a.d2 - b.d2);
      for (const t of this.realList.splice(this.realMax)) { const list = lists[t.kind]; if (list.length < this.maxNear * 7) list.push(t.x, t.y, t.z, t.sc, t.yaw, t.kind, t.i); }
    }
    let nn = 0; const B = this.batch, ids = B.userData.ids;
    this.low = [];
    lists.forEach((list, kd) => {
      const [h1, w1, mid, half] = DIM[kd];
      for (let i = 0; i < list.length && nn < this.maxAll; i += 7, nn++) {
        const k = 0.62 * list[i + 3], d2 = (list[i] - p.x) ** 2 + (list[i + 2] - p.z) ** 2;
        _p.set(list[i], list[i + 1] - 0.15, list[i + 2]); _q.setFromAxisAngle(_up, list[i + 4]); _s.set(k, k, k);
        B.setGeometryIdAt(nn, ids[kd * 2 + (d2 < FINE2 ? 0 : 1)]); B.setMatrixAt(nn, _m.compose(_p, _q, _s)); B.setVisibleAt(nn, true);
        const cols = COLS[kd]; this.tone(_c.setHex(cols[Math.abs(list[i + 6] / 6) % cols.length | 0]).multiplyScalar(0.85 + (Math.abs(list[i + 6] * 7) % 10) / 30), list[i], list[i + 2], O, kd);
        B.setColorAt(nn, _c);
        // a bush or a low crown within 40 m: taken away while it stands at his side or between him and the camera
        if (d2 < 40 * 40 && h1 * k * (mid - half) < 3.2) this.low.push({ n: nn, x: list[i], y: list[i + 1], z: list[i + 2], r: w1 * k * 0.42, top: list[i + 1] + h1 * k, c: _c.clone(), hidden: false });
      }
    });
    for (let i = nn; i < this.used; i++) B.setVisibleAt(i, false);
    this.used = nn; B.visible = nn > 0;
    this.counts.near = nn;
    if (doFar) {
      const F = this.farMesh, at = F.geometry.attributes.atlas; let n = 0;
      for (let i = 0; i < far.length; i += 6) {
        const kind = far[i + 4], w = 0.62 * far[i + 3] * FAR_SIZE[kind];
        _p.set(far[i], far[i + 1] - 0.2, far[i + 2]); _q.setFromAxisAngle(_up, far[i + 5] * 0.37); _s.set(w, w, w);
        F.setMatrixAt(n, _m.compose(_p, _q, _s)); at.setX(n, kind);
        const cols = COLS[kind]; this.tone(_c.setHex(cols[(far[i + 5] / 6) % cols.length | 0]).multiplyScalar(2.1 * (0.85 + ((far[i + 5] * 7) % 10) / 30)), far[i], far[i + 2], O, kind); F.setColorAt(n, _c); n++;
      }
      F.count = n; F.visible = n > 0; F.instanceMatrix.needsUpdate = true; at.needsUpdate = true; F.instanceColor.needsUpdate = true;
      this.counts.far = n;
    }
    this.counts.real = this.realList.length;
    this.world.nearAt = null;          // the real models are placed again (world.updateTrees)
  }
  // the leaves of the region it stands in (region_look.js); c: its colour, x, z: where (scene)
  tone(c, x, z, O, kind) { const K = this.fn && this.fn.looks; if (!K) return c; K.leaf(O.x + x / 1000, O.y - z / 1000, _l); if (kind === 9) return c.multiplyScalar(_l[3]); c.r *= _l[0]; c.g *= _l[1]; c.b *= _l[2]; return c; }
  // The deep forests close round him: the chunks' trees (11 m apart) and, near him, many more between them (5 m apart
  // on a desktop, 6.5 on a phone): young trees, sal and neem poles, bushes, so that one sees 40 to 60 m among the trunks.
  // Only where the forest is deep (the chunk's forest weight), never on a road or track, in a town, in water, on a built
  // tile or within 35 m of a mission's place (its glade).  The same shapes and materials as the other trees.
  fill(p, O, lists) {
    const T = this.terrain; if (!T || !this.fn) return;
    const R = this.phone ? 70 : 115, cell = this.phone ? 6.5 : 5, km = this.world.toWorldKm(p), PX = km.x * 1000, PY = km.y * 1000;
    let added = 0, logs = 0;
    for (let gy = Math.floor((PY - R) / cell); gy <= Math.ceil((PY + R) / cell); gy++) for (let gx = Math.floor((PX - R) / cell); gx <= Math.ceil((PX + R) / cell); gx++) {
      const x = (gx + 0.15 + hash2(gx, gy, 81) * 0.7) * cell, y = (gy + 0.15 + hash2(gx, gy, 82) * 0.7) * cell, d2 = (x - PX) ** 2 + (y - PY) ** 2;
      if (d2 > R * R) continue;
      const c = T.chunks.get(Math.floor(x / 1000) + ',' + Math.floor(y / 1000)); if (!c || !c.data || !c.data.aux) continue;
      const D = c.data, N = D.segs + 1, st = D.size / D.segs, i = Math.min(D.segs, Math.round((x / 1000 - D.x0) / st)), j = Math.min(D.segs, Math.round((y / 1000 - D.y0) / st)), k = (j * N + i) * 4;
      const forest = D.aux[k + 1] / 255; if (forest < 0.6 || D.aux[k + 2] > 40 || D.aux[k + 3] > 60) continue;
      const r = hash2(gx, gy, 83); if (onSite(this.fn, x / 1000, y / 1000, 2)) continue;          // (a roadside scene: sites.js)
      // (now and then a fallen trunk instead, 3 to 8 m long, lying where it fell)
      if (r > 0.97 && logs < this.logMax && this.fn.clearDist(x / 1000, y / 1000) > 0.035 && !this.world.tileAt(x / 1000, y / 1000)) {
        const h0 = gridHeight(D, x / 1000, y / 1000); if (h0 < WATER_Y + 0.4) continue;
        const len = 3 + hash2(gx, gy, 86) * 5, yaw = hash2(gx, gy, 87) * 6.283, th = 0.7 + hash2(gx, gy, 88) * 0.6, sx = x - O.x * 1000, sz = -(y - O.y * 1000);
        _p.set(sx, h0 + 0.18 * th, sz); _q.setFromAxisAngle(_up, yaw); _s.set(len, th, th); this.logs.setMatrixAt(logs++, _m.compose(_p, _q, _s));
        if (d2 < 60 * 60) for (let u = -len / 2 + 0.4; u < len / 2; u += 0.7) { const lx = sx + Math.cos(yaw) * u, lz = sz - Math.sin(yaw) * u, key = Math.floor(lx / 4) + ',' + Math.floor(lz / 4); let a = this.solid.get(key); if (!a) this.solid.set(key, (a = [])); a.push(lx, lz, 0.3 * th); }
        continue;
      }
      if (r > (forest - 0.55) * 2.4) continue;
      const h = gridHeight(D, x / 1000, y / 1000); if (h < WATER_Y + 0.4) continue;
      if (this.world.tileAt(x / 1000, y / 1000) || this.fn.clearDist(x / 1000, y / 1000) < 0.035 || this.fn.spotDist(x / 1000, y / 1000) < 0.006) continue;
      const q = hash2(gx, gy, 84), own = q < 0.3 || !this.fn.looks ? -1 : this.fn.looks.tree(x / 1000, y / 1000, (q - 0.3) / 0.7, 0.5, 0), kind = q < 0.3 ? 4 : own >= 0 && own !== 1 && own !== 0 ? own : q < 0.65 ? 6 : q < 0.85 ? 3 : 2, sc = kind === 4 ? 0.35 + r * 0.3 : 0.55 + hash2(gx, gy, 85) * 0.5;
      const sx = x - O.x * 1000, sz = -(y - O.y * 1000), list = lists[kind]; if (list.length >= this.maxNear * 7) continue;
      list.push(sx, h, sz, sc * SCALE[kind], q * 40, kind, gx * 7 + gy);
      if (d2 < 60 * 60) { if (kind !== 4) { const key = Math.floor(sx / 4) + ',' + Math.floor(sz / 4); let a = this.solid.get(key); if (!a) this.solid.set(key, (a = [])); a.push(sx, sz, TRUNK_R[kind] * sc); } this.crown(sx, h, sz, kind, sc * SCALE[kind]); }
      added++;
    }
    this.counts.fill = added; this.counts.logs = logs;
    this.logs.count = logs; this.logs.visible = logs > 0; this.logs.instanceMatrix.needsUpdate = true;
  }
  // a tree's crown for the camera (an ellipsoid: middle, across, up), kept in 8 m cells
  crown(x, y, z, kind, sc) {
    const k = 0.62 * sc, D = DIM[kind], h = D[0] * k, w = D[1] * k;
    const c = { x, z, y: y + h * D[2], rh: w * 0.42, rv: h * D[3] };
    const key = Math.floor(x / 8) * 4096 + Math.floor(z / 8); let a = this.crowns.get(key); if (!a) this.crowns.set(key, (a = [])); a.push(c);
  }
  // the camera's distance along back from pivot (scene) kept out of the land's tree crowns (as mountcollide.js does
  // on the built tiles): the nearest crown it would enter, less 0.3 m, else d
  crownLimit(pivot, back, d) {
    if (!this.crowns.size) return d;
    let best = d; const seen = new Set();
    for (const t of [0, d * 0.5, d]) {
      const qx = pivot.x + back.x * t, qz = pivot.z + back.z * t;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = this.crowns.get((Math.floor(qx / 8) + dx) * 4096 + Math.floor(qz / 8) + dy); if (!a) continue;
        for (const c of a) {
          if (seen.has(c)) continue; seen.add(c);
          const px = (pivot.x - c.x) / c.rh, py = (pivot.y - c.y) / c.rv, pz = (pivot.z - c.z) / c.rh, vx = back.x / c.rh, vy = back.y / c.rv, vz = back.z / c.rh;
          const A = vx * vx + vy * vy + vz * vz, B = 2 * (px * vx + py * vy + pz * vz), C = px * px + py * py + pz * pz - 1;
          if (C < 0) continue; const disc = B * B - 4 * A * C; if (disc < 0) continue;
          const tt = (-B - Math.sqrt(disc)) / (2 * A); if (tt > 0 && tt < best) best = tt;
        }
      }
    }
    return best < d ? Math.max(0.6, best - 0.3) : d;
  }
  // the crowns round a scene point, as mountcollide.js crownsNear gives those of a built tile (for the leaves beside the lens)
  crownsNear(p, km, out = []) {
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) for (const c of this.crowns.get((Math.floor(p.x / 8) + i) * 4096 + Math.floor(p.z / 8) + j) || []) out.push({ ...c, X: km.x * 1000 + c.x - p.x, Z: km.y * 1000 - c.z + p.z });
    return out;
  }
  // every frame: the bushes and low crowns near him that stand within 4 m of him or across the line from the camera to
  // him are hidden (scaled to nothing), the others shown; only the few within 40 m are looked at
  hideNear(hero, cam) {
    if (!this.low || !this.low.length) return;
    const ax = cam.x, az = cam.z, bx = hero.x, bz = hero.z, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    for (const t of this.low) {
      const hx = t.x - bx, hz = t.z - bz; let hide = hx * hx + hz * hz < (t.r + 3) ** 2;          // (its edge within 3 m of him)
      if (!hide) {
        const u = Math.max(0, Math.min(1, ((t.x - ax) * dx + (t.z - az) * dz) / L2)), qx = ax + dx * u - t.x, qz = az + dz * u - t.z;
        hide = qx * qx + qz * qz < (t.r + 0.6) ** 2 && Math.min(cam.y, hero.y + 1.6) < t.top;
      }
      if (hide === t.hidden) continue;
      t.hidden = hide; if (hide) _c.setScalar(-1); else _c.copy(t.c); this.batch.setColorAt(t.n, _c);
    }
  }
  // a trunk at a scene point (widened by pad m), or null
  // the trunks within w metres of the line a -> b (scene), also far from the hero: [x, z, radius]
  trunksAlong(a, b, w) {
    const O = this.world.origin, L = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, out = [];
    for (const c of this.chunks.values()) { if (this.world.tileAt(c.x + 0.5, c.y + 0.5)) continue; const ox = (c.x - O.x) * 1000 - a.x, oz = -(c.y - O.y) * 1000 - a.z, l = c.list;
      for (let i = 0; i < l.length; i += 6) { const x = ox + l[i], z = oz + l[i + 2], t = x * ux + z * uz; if (t > -w && t < L + w && Math.abs(x * uz - z * ux) < w) out.push([x + a.x, z + a.z, TRUNK_R[l[i + 5] | 0] * l[i + 3]]); } }
    return out;
  }
  treeAt(p, pad = 0) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = this.solid.get((Math.floor(p.x / 4) + i) + ',' + (Math.floor(p.z / 4) + j)); if (!a) continue;
      for (let k = 0; k < a.length; k += 3) if ((a[k] - p.x) ** 2 + (a[k + 1] - p.z) ** 2 < (a[k + 2] + pad) ** 2) return 'tree';
    }
    return null;
  }
}
