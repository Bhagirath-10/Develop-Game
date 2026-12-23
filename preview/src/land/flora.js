// The land's trees (src/land): forests of neem, fig, sal and the hill pines, lone trees over the open land, all
// streamed with the chunks (their places come from the land worker with each chunk, build.js buildTrees).  Near the
// hero the tree shapes of the built tiles (world.js), each kind one instanced mesh; farther out each tree is two
// crossed pictures (one draw for all of them); past that the forest is the darker ground of the chunks.  The lists are
// made again when the hero has moved some way, not every frame.  The trunks near him are solid (treeAt).
import * as THREE from 'three';
import { hash2 } from './noise.js';
import { gridHeight } from './build.js';
import { sightCut } from '../render/sightcut.js';
import { WATER_Y } from './spec.js';
import { TREE_MODELS, treeGeometries, TRUNK_MAT, LEAF_MAT, TREE_MAT_PHONE, LEAF_COLOURS } from '../world.js';

// the kinds of build.js buildTrees: 0 big neem, 1 fig, 2 neem, 3 small neem, 4 bush, 5 pine, 6 sal
const SHAPE = [0, 1, 0, 0, 2, 3, 4];                 // -> the shapes below
const SCALE = [1.0, 1.0, 0.85, 0.6, 1.0, 1.0, 1.0];
const REAL = [0, 1, 4, 6, 7, 5, 2];                 // -> the built tiles' tree models (world.js TREE_MODELS) near him
const ATLAS = [0, 1, 0, 0, 2, 3, 4];                 // -> the far pictures
const TRUNK_R = [0.45, 0.5, 0.4, 0.3, 0.2, 0.3, 0.32];
const COLS = [LEAF_COLOURS.neem, LEAF_COLOURS.fig, LEAF_COLOURS.neem, LEAF_COLOURS.neem, LEAF_COLOURS.bush, [0x24361e, 0x2b3d22, 0x1f3019], [0x3a4c20, 0x445624, 0x33441c]];

// a hill pine: a trunk and three lumpy cones
function pineGeometry(low) {
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.18, 0.32, 9, low ? 5 : 7, 1, true); trunk.translate(0, 4.5, 0); parts.push([trunk, 1]);
  for (let i = 0; i < 3; i++) {
    const r = 3.4 - i * 0.9, h = 5.2 - i * 0.8, y = 4.2 + i * 2.9;
    const c = new THREE.ConeGeometry(r, h, low ? 6 : 9, 1, true); c.translate(0, y + h / 2, 0);
    const p = c.attributes.position;
    for (let k = 0; k < p.count; k++) { const s = 1 + Math.sin(k * 2.7 + i) * 0.08; p.setX(k, p.getX(k) * s); p.setZ(k, p.getZ(k) * s); }
    c.computeVertexNormals(); parts.push([c, 0]);
  }
  return mergeBark(parts);
}
// a sal: tall and slim (the neem shape drawn narrower and taller)
function salGeometry(low) {
  const g = treeGeometries(TREE_MODELS[4], 77 + 4 * 31, low);
  const st = (x) => x && x.clone().scale(0.72, 1.45, 0.72);
  return { trunk: st(g.trunk), leaves: st(g.leaves) };
}
// pieces into one mesh; `bark` 1 on the trunk's corners (the phone's one-draw trees, world.js TREE_MAT_PHONE)
function mergeBark(parts) {
  let n = 0; for (const [g] of parts) n += (g.index ? g.index.count : g.attributes.position.count);
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), bark = new Float32Array(n); let k = 0;
  for (const [g, b] of parts) {
    const ng = g.index ? g.toNonIndexed() : g, p = ng.attributes.position, q = ng.attributes.normal;
    for (let i = 0; i < p.count; i++, k++) { pos[k * 3] = p.getX(i); pos[k * 3 + 1] = p.getY(i); pos[k * 3 + 2] = p.getZ(i); nrm[k * 3] = q.getX(i); nrm[k * 3 + 1] = q.getY(i) * 0.8 + 0.2; nrm[k * 3 + 2] = q.getZ(i); bark[k] = b; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('bark', new THREE.BufferAttribute(bark, 1));
  return { trunk: null, leaves: g, merged: true };
}
function shapes(low) {
  const m = (i) => treeGeometries(TREE_MODELS[i], 77 + i * 31, low);
  return [m(0), m(1), m(7), pineGeometry(low), salGeometry(low)];
}

// the far pictures: five trees side by side on a canvas (neem, fig, bush, pine, sal), drawn as leafy masses
function atlas() {
  const S = 128, cv = document.createElement('canvas'); cv.width = S * 5; cv.height = S;
  const x = cv.getContext('2d');
  let seed = 9; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const crown = (cx, cy, rx, ry, n, dark, light) => {
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, d = Math.sqrt(R()), px = cx + Math.cos(a) * rx * d, py = cy + Math.sin(a) * ry * d, r = 6 + R() * 12;
      const lit = (cy - py) / ry * 0.5 + 0.5;            // lighter at the top
      x.fillStyle = lit > 0.55 ? light : dark; x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
    }
  };
  const trunk = (cx, top, w) => { x.fillStyle = '#3a2a1c'; x.fillRect(cx - w / 2, top, w, S - top); };
  // neem
  trunk(64, 70, 7); crown(64, 52, 46, 34, 150, '#5d6f55', '#a5b38c');
  // fig / banyan: wider, lower
  trunk(S + 64, 74, 10); crown(S + 64, 56, 56, 32, 170, '#55684d', '#98aa82');
  // bush
  crown(2 * S + 64, 96, 40, 26, 110, '#6b7356', '#b1b48e');
  // pine: layered triangles
  trunk(3 * S + 64, 40, 5);
  for (let i = 0; i < 4; i++) { const y0 = 110 - i * 24, w = 46 - i * 9; x.fillStyle = i % 2 ? '#3f5340' : '#4a6049'; x.beginPath(); x.moveTo(3 * S + 64 - w, y0); x.lineTo(3 * S + 64 + w, y0); x.lineTo(3 * S + 64, y0 - 46); x.closePath(); x.fill(); }
  // sal: tall narrow crown on a long trunk
  trunk(4 * S + 64, 60, 6); crown(4 * S + 64, 40, 30, 36, 130, '#5a6c4e', '#a2b086');
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2;
  return t;
}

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

const _zero = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();

export class LandFlora {
  // o: { world, group (the land's), phone, shadows }
  constructor(o) {
    Object.assign(this, { world: o.world, phone: !!o.phone, terrain: o.terrain, fn: o.fn });
    this.group = new THREE.Group(); this.group.name = 'land_trees'; o.group.add(this.group);
    this.nearR = this.phone ? 120 : 280; this.farR = this.phone ? 560 : 1250;
    this.maxNear = this.phone ? 500 : 4500; this.maxFar = this.phone ? 3500 : 26000; this.realMax = this.phone ? 4 : 90;
    // (the follow camera sees through a crown between it and the hero, as with the tiles' trees: render/sightcut.js)
    // (the phone's material runs the leaves' own hook first, the cut with it: its key told so, no second cut)
    sightCut(LEAF_MAT); if (!TREE_MAT_PHONE.userData.sight) { TREE_MAT_PHONE.userData.sight = true; TREE_MAT_PHONE.customProgramCacheKey = () => 'far-trees-phone|sight'; TREE_MAT_PHONE.needsUpdate = true; }
    const geos = shapes(this.phone);
    this.near = geos.map((g) => {
      const parts = [];
      if (g.trunk) { const t = new THREE.InstancedMesh(g.trunk, TRUNK_MAT, this.maxNear); parts.push(t); }
      const l = new THREE.InstancedMesh(g.leaves, g.trunk && !g.merged ? LEAF_MAT : TREE_MAT_PHONE, this.maxNear);
      l.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.maxNear * 3).fill(1), 3);
      parts.push(l);
      for (const m of parts) { m.count = 0; m.frustumCulled = false; m.castShadow = !!o.shadows && !this.phone; m.receiveShadow = true; m.name = 'land_tree'; this.group.add(m); }
      return { parts, leaves: l };
    });
    // fallen trunks on the forest floor (the trees' own bark material): one draw
    this.logMax = this.phone ? 40 : 160;
    this.logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 1, 7, 1).rotateZ(Math.PI / 2), TRUNK_MAT, this.logMax);
    this.logs.count = 0; this.logs.frustumCulled = false; this.logs.castShadow = !!o.shadows && !this.phone; this.logs.receiveShadow = true; this.logs.name = 'land_logs'; this.group.add(this.logs);
    // the far pictures: one draw
    const mat = new THREE.MeshStandardMaterial({ map: atlas(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float atlas;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = vec2((uv.x + atlas) / 5.0, uv.y);\n#endif');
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
    const lists = this.near.map(() => []); const far = [];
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
        if (d2 < rR2 && (this.realList.length < this.realMax || d2 < this.realFar)) {
          const k = 0.62 * L[i + 3] * SCALE[kind] * (kind === 6 ? 1.2 : 1);
          _p.set(x, L[i + 1] - 0.1, z); _q.setFromAxisAngle(_up, L[i + 4]); _s.set(k, k * (kind === 6 ? 1.3 : 1), k);
          this.realList.push({ m: new THREE.Matrix4().compose(_p, _q, _s), model: REAL[kind], shade: 0.8 + ((i * 7) % 9) / 22, d2, x, y: L[i + 1], z, kind, i });
          continue;
        }
        if (d2 < nR2) {
          const s = SHAPE[kind], list = lists[s];
          if (list.length < this.maxNear * 7) list.push(x, L[i + 1], z, L[i + 3] * SCALE[kind], L[i + 4], kind, i);      // (7 numbers a tree)
          // (its trunk is solid: above)
        } else if (doFar && far.length < this.maxFar * 6) far.push(x, L[i + 1], z, L[i + 3] * SCALE[kind], kind, i);
      }
    }
    this.fill(p, O, lists);
    // the real models are heavy (thousands of triangles a tree): only the nearest ones; the rest as the shapes
    if (this.realList.length > this.realMax) {
      this.realList.sort((a, b) => a.d2 - b.d2);
      for (const t of this.realList.splice(this.realMax)) { const list = lists[SHAPE[t.kind]]; if (list.length < this.maxNear * 7) list.push(t.x, t.y, t.z, L0scale(t), 0, t.kind, t.i); }
    }
    let nn = 0;
    this.low = [];
    lists.forEach((list, s) => {
      const T = this.near[s]; let n = 0;
      for (let i = 0; i < list.length; i += 7) {
        const k = 0.62 * list[i + 3];
        _p.set(list[i], list[i + 1] - 0.15, list[i + 2]); _q.setFromAxisAngle(_up, list[i + 4]); _s.set(k, k, k);
        _m.compose(_p, _q, _s);
        for (const m of T.parts) m.setMatrixAt(n, _m);
        // a bush or a low crown within 40 m: taken away while it stands at his side or between him and the camera
        const kd = list[i + 5];
        if ((list[i] - p.x) ** 2 + (list[i + 2] - p.z) ** 2 < 40 * 40) {
          const hgt = (kd === 5 ? 17 : kd === 6 ? 16 : kd === 4 ? 4 : 14) * k, w = (kd === 5 ? 8 : kd === 6 ? 8 : kd === 4 ? 6 : kd === 1 ? 17 : 15) * k;
          const bottom = kd === 4 ? 0 : hgt * 0.66 - hgt * 0.3;
          if (bottom < 3.2) this.low.push({ s, n, x: list[i], y: list[i + 1], z: list[i + 2], r: w * 0.42, top: list[i + 1] + hgt, m: _m.clone(), hidden: false, bush: kd === 4 });
        }
        const cols = COLS[list[i + 5]]; _c.setHex(cols[(list[i + 6] / 6) % cols.length | 0]).multiplyScalar(0.85 + ((list[i + 6] * 7) % 10) / 30);
        T.leaves.setColorAt(n, _c); n++;
      }
      for (const m of T.parts) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
      if (T.leaves.instanceColor) T.leaves.instanceColor.needsUpdate = true;
      nn += n;
    });
    this.counts.near = nn;
    if (doFar) {
      const F = this.farMesh, at = F.geometry.attributes.atlas; let n = 0;
      // (the picture's size: a tree of the model's height and crown at its scale)
      for (let i = 0; i < far.length; i += 6) {
        const kind = far[i + 4], sc = 0.62 * far[i + 3], h = (kind === 5 ? 17 : kind === 6 ? 16 : kind === 4 ? 4 : kind === 1 ? 14 : 14) * sc, w = (kind === 5 ? 8 : kind === 6 ? 8 : kind === 4 ? 6 : kind === 1 ? 17 : 15) * sc;
        _p.set(far[i], far[i + 1] - 0.2, far[i + 2]); _q.setFromAxisAngle(_up, far[i + 5] * 0.37); _s.set(w, h, w);
        F.setMatrixAt(n, _m.compose(_p, _q, _s)); at.setX(n, ATLAS[kind]);
        _c.setScalar(0.75 + ((far[i + 5] * 13) % 10) / 25); F.setColorAt(n, _c); n++;
      }
      F.count = n; F.visible = n > 0; F.instanceMatrix.needsUpdate = true; at.needsUpdate = true; F.instanceColor.needsUpdate = true;
      this.counts.far = n;
    }
    this.counts.real = this.realList.length;
    this.world.nearAt = null;          // the real models are placed again (world.updateTrees)
  }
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
      const r = hash2(gx, gy, 83);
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
      const q = hash2(gx, gy, 84), kind = q < 0.3 ? 4 : q < 0.65 ? 6 : q < 0.85 ? 3 : 2, sc = kind === 4 ? 0.35 + r * 0.3 : 0.55 + hash2(gx, gy, 85) * 0.5;
      const sx = x - O.x * 1000, sz = -(y - O.y * 1000), list = lists[SHAPE[kind]]; if (list.length >= this.maxNear * 7) continue;
      list.push(sx, h, sz, sc * SCALE[kind], q * 40, kind, gx * 7 + gy);
      if (d2 < 60 * 60) { if (kind !== 4) { const key = Math.floor(sx / 4) + ',' + Math.floor(sz / 4); let a = this.solid.get(key); if (!a) this.solid.set(key, (a = [])); a.push(sx, sz, TRUNK_R[kind] * sc); } this.crown(sx, h, sz, kind, sc * SCALE[kind]); }
      added++;
    }
    this.counts.fill = added; this.counts.logs = logs;
    this.logs.count = logs; this.logs.visible = logs > 0; this.logs.instanceMatrix.needsUpdate = true;
  }
  // a tree's crown for the camera (an ellipsoid: middle, across, up), kept in 8 m cells
  crown(x, y, z, kind, sc) {
    const k = 0.62 * sc, h = (kind === 5 ? 17 : kind === 6 ? 16 : kind === 4 ? 4 : 14) * k, w = (kind === 5 ? 8 : kind === 6 ? 8 : kind === 4 ? 6 : kind === 1 ? 17 : 15) * k;
    const c = { x, z, y: y + (kind === 4 ? h * 0.5 : h * 0.66), rh: w * 0.42, rv: kind === 4 ? h * 0.55 : h * 0.3 };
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
  // every frame: the bushes and low crowns near him that stand within 4 m of him or across the line from the camera to
  // him are hidden (scaled to nothing), the others shown; only the few within 40 m are looked at
  hideNear(hero, cam) {
    if (!this.low || !this.low.length) return;
    const ax = cam.x, az = cam.z, bx = hero.x, bz = hero.z, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const dirty = new Set();
    for (const t of this.low) {
      const hx = t.x - bx, hz = t.z - bz; let hide = hx * hx + hz * hz < (t.r + 3) ** 2;          // (its edge within 3 m of him)
      if (!hide) {
        const u = Math.max(0, Math.min(1, ((t.x - ax) * dx + (t.z - az) * dz) / L2)), qx = ax + dx * u - t.x, qz = az + dz * u - t.z;
        hide = qx * qx + qz * qz < (t.r + 0.6) ** 2 && Math.min(cam.y, hero.y + 1.6) < t.top;
      }
      if (hide === t.hidden) continue;
      t.hidden = hide; const T = this.near[t.s];
      // (a tree keeps its trunk, only the low crown goes; a bush, or the phone's one-piece tree, goes whole)
      for (const m of T.parts) if (m === T.leaves || t.bush || T.parts.length === 1) m.setMatrixAt(t.n, hide ? _zero : t.m);
      dirty.add(t.s);
    }
    for (const s of dirty) for (const m of this.near[s].parts) m.instanceMatrix.needsUpdate = true;
  }
  // a trunk at a scene point (widened by pad m), or null
  treeAt(p, pad = 0) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const a = this.solid.get((Math.floor(p.x / 4) + i) + ',' + (Math.floor(p.z / 4) + j)); if (!a) continue;
      for (let k = 0; k < a.length; k += 3) if ((a[k] - p.x) ** 2 + (a[k + 1] - p.z) ** 2 < (a[k + 2] + pad) ** 2) return 'tree';
    }
    return null;
  }
}
// (a real-model tree given back to the shapes: its scale from its matrix)
const L0scale = (t) => { const e = t.m.elements; return Math.hypot(e[0], e[1], e[2]) / 0.62; };
