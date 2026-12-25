// Many figures or trees of one shape are one draw, and the graphics card is given all of them, also those behind the camera: of a phone's 100,000
// triangles for the far armies, and of the trees round the hero, most were never on the picture.  Here such a mesh stays the list that its owner writes
// (the ranks of army.js, the trees of world.js) and is not drawn itself; a second one beside it, with the same shape and material, draws those that the
// camera can see.  Nobody appears or goes on the picture by this: whoever is in view, or within some degrees and metres of it, is in the list.
import * as THREE from 'three';

const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _w = new THREE.Vector3(), _d = new THREE.Vector3(), _c = new THREE.Vector3();
const TURN = Math.cos(4 * Math.PI / 180), MOVE_M = 1.5, WIDE = 0.1, SLACK_M = 0.5;      // (the list is made again after a turn of 4 degrees or 1.5 m, o.step; in it is whoever is within that, half a metre and a tenth of his distance of the view)
const all = new Set(), more = new Set();
export const inView = { off: false };      // (off: everything drawn as before, to compare; test_fight_load.mjs)

// the owner puts it away with the group it is in
export function unseen(src) { for (const s of all) if (s.src === src) { if (s.view) { s.view.removeFromParent(); s.view.dispose(); } all.delete(s); } }
// src: an InstancedMesh.  radius: metres round an instance's place that may be drawn on.  o.shift(i, out): how far he stands from his place in the list,
// or null when he is not drawn at all; o.key(): a text that changes whenever that does.  o.first(): so many of the list are always drawn (they throw a shadow).
// o.far: metres beyond which none of them is drawn (small things that are a point or two high there).  o.step: metres the camera may go before the list is made again (long lists of things that stand still)
export function seenOnly(src, radius, o = {}) { const s = { src, radius, o, view: null, geo: null, colour: null, ver: '', cam: null, dir: new THREE.Vector3(), proj: '' }; src.layers.mask = 0; all.add(s); if (src.parent) make(s); return s; }

function make(s) {
  const src = s.src, G = src.geometry, own = Object.values(G.attributes).some((a) => a.isInstancedBufferAttribute), g = own ? new THREE.BufferGeometry() : G, n = src.instanceMatrix.count;      // (a shape without lists of its own is used as it is)
  if (s.view) { s.view.removeFromParent(); s.view.dispose(); }
  s.own = []; if (own) { g.setIndex(G.index); g.boundingBox = G.boundingBox; g.boundingSphere = G.boundingSphere; }
  if (own) for (const [k, a] of Object.entries(G.attributes)) if (a.isInstancedBufferAttribute) { const b = new THREE.InstancedBufferAttribute(new a.array.constructor(a.array.length), a.itemSize, a.normalized); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); s.own.push([a, b]); } else g.setAttribute(k, a);
  const v = s.view = new THREE.InstancedMesh(g, src.material, n); v.name = src.name + '_seen'; v.frustumCulled = false; v.count = 0;
  v.instanceMatrix.setUsage(THREE.DynamicDrawUsage); s.own.push([src.instanceMatrix, v.instanceMatrix]);
  if (src.instanceColor) { v.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(src.instanceColor.array.length), 3); v.instanceColor.setUsage(THREE.DynamicDrawUsage); s.own.push([src.instanceColor, v.instanceColor]); }
  s.geo = src.geometry; s.colour = src.instanceColor; s.ver = '';
  for (const k of ['onBeforeShadow', 'onAfterShadow']) if (Object.hasOwn(src, k)) v[k] = src[k];
  src.parent.add(v);
}

// others that draw only what the camera looks at (land/terrain.js, the far hills): fn(camera, off)
export function onLook(fn) { more.add(fn); return () => more.delete(fn); }
// at the start of every picture, whichever camera it is taken with (look.js puts it to the scene)
export function stepInView(camera) {
  for (const fn of more) fn(camera, inView.off);
  if (!all.size) return;
  camera.getWorldDirection(_d); const cam = _c.setFromMatrixPosition(camera.matrixWorld), P = camera.projectionMatrix.elements, proj = P[0] + ' ' + P[5]; let ready = false;
  for (const s of all) {
    const src = s.src, o = s.o, step = o.step || MOVE_M;
    if (!src.parent) { if (s.view) { s.view.removeFromParent(); s.view.dispose(); } all.delete(s); continue; }
    let up = src.parent; while (up && up.visible && !up.isScene) up = up.parent; if (!up || !up.isScene) continue;      // (its place is not drawn now)
    if (!s.view || s.geo !== src.geometry || s.colour !== src.instanceColor || s.view.parent !== src.parent) make(s);
    const v = s.view; src.layers.mask = inView.off ? 1 : 0; v.visible = !inView.off && src.visible && src.count > 0; if (!v.visible) { s.ver = ''; continue; }
    v.material = src.material; v.castShadow = src.castShadow; v.receiveShadow = src.receiveShadow; v.renderOrder = src.renderOrder; v.customDepthMaterial = src.customDepthMaterial;
    v.position.copy(src.position); v.quaternion.copy(src.quaternion); v.scale.copy(src.scale); src.updateWorldMatrix(true, false); v.matrix.copy(src.matrix); v.matrixWorld.copy(src.matrixWorld); const W = src.matrixWorld.elements;
    let ver = src.count + ' ' + W[12].toFixed(1) + ' ' + W[14].toFixed(1) + ' ' + (o.key ? o.key() : ''); for (const [a] of s.own) ver += ' ' + a.version;
    if (ver === s.ver && proj === s.proj && s.cam && s.cam.distanceToSquared(cam) < step * step && s.dir.dot(_d) > TURN) continue;
    s.ver = ver; s.proj = proj; (s.cam || (s.cam = new THREE.Vector3())).copy(cam); s.dir.copy(_d);
    if (!ready) { ready = true; _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    const M = src.instanceMatrix.array, first = o.first ? Math.min(o.first(), src.count) : 0, off = { x: 0, y: 0, z: 0 }; let n = 0;
    for (let i = 0; i < src.count; i++) {
      const e = i * 16; if (M[e] === 0 && M[e + 5] === 0 && M[e + 10] === 0) continue;
      off.x = off.y = off.z = 0; if (o.shift && o.shift(i, off) === null) continue;
      if (i >= first) {
        _w.set(M[e + 12] + off.x, M[e + 13] + off.y, M[e + 14] + off.z).applyMatrix4(src.matrixWorld);
        const dist = _w.distanceTo(cam); if (dist > (o.far || Infinity)) continue; const r = s.radius + step + SLACK_M + dist * WIDE; let out = false; for (const p of _f.planes) if (p.distanceToPoint(_w) < -r) { out = true; break; } if (out) continue;
      }
      for (const [a, b] of s.own) { const z = a.itemSize, A = a.array, B = b.array; for (let k = 0; k < z; k++) B[n * z + k] = A[i * z + k]; }
      n++;
    }
    v.count = n; v.visible = n > 0; v.userData.nShadow = first;
    for (const [a, b] of s.own) { a.clearUpdateRanges(); b.clearUpdateRanges(); if (n) { b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; } }
  }
}
