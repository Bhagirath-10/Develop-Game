// A character file seen without a browser: his clip at a moment, drawn by a small rasteriser with one flat label per
// material (skin, blouse, skirt ...).  Seconds instead of minutes; test_cast.mjs finds the places where skin comes
// through the cloth with it.   node preview/cloth_view.mjs <file.glb> <clip> <out.ppm>   writes four views
import fs from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { lapCloth } from './src/render/lap.js';
import { markBody, depthOf, farOf, nearOf, PUSH, onFeet, legOf } from './src/render/under_cloth.js';
globalThis.self = globalThis.self || globalThis;
export const PARTS = [[/^Human\.body/, 'skin', [190, 120, 90]], [/^(Dhoti|Sari|Lungi|Antariya)/, 'skirt', [60, 140, 90]], [/^Sash/, 'sash', [200, 60, 50]], [/^(Choli|Kavacha)/, 'blouse', [90, 90, 200]], [/^Uttariya|^Shawl/, 'upper cloth', [230, 200, 120]], [/^Human\.high-poly|cornea|Lash|Brow/i, null], [/./, 'other', [70, 60, 60]]];

export async function loadBody(file) {          // (the pictures are left out: node has none)
  const b = fs.readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + n)); delete j.images; delete j.textures; delete j.samplers;
  for (const m of j.materials) for (const k of Object.keys(m)) if (k !== 'name') delete m[k];
  let s = JSON.stringify(j); while (Buffer.byteLength(s) % 4) s += ' '; const jb = Buffer.from(s), h = Buffer.alloc(20), bin = b.subarray(20 + n);
  h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + jb.length + bin.length, 8); h.writeUInt32LE(jb.length, 12); h.write('JSON', 16); const all = Buffer.concat([h, jb, bin]);
  const g = await new Promise((ok, no) => new GLTFLoader().parse(all.buffer.slice(all.byteOffset, all.byteOffset + all.length), '', ok, no)); lapCloth(g.scene, g.animations); { const s = markBody(g.scene); let r = s.next(); while (!r.done) r = s.next(); g.under = r.value; } return g;
}
// his triangles in the pose of a clip at a moment: [{ part, colour, at: x y z ..., index }]
export function posed(g, clip, time) {
  const c = g.animations.find((x) => x.name === clip); if (!c) return null;
  const m = new THREE.AnimationMixer(g.scene); m.clipAction(c).play(); m.update(time); g.scene.updateMatrixWorld(true); const out = [], v = new THREE.Vector3();
  g.scene.traverse((o) => { if (!o.isMesh) return; const p = PARTS.find(([r]) => r.test(o.material.name)); if (!p[1]) return; const P = o.geometry.attributes.position, a = new Float32Array(P.count * 3); if (o.isSkinnedMesh) o.skeleton.update();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); a.set([v.x, v.y, v.z], i * 3); } const u = o.geometry.attributes.under; const leg = u && legOf(o.skeleton); const cloth = !!u && u.getX(0) < -0.75, flat = cloth ? new Float32Array(P.count * 2) : null; if (cloth) for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix); flat[i * 2] = v.x; flat[i * 2 + 1] = v.z; }
    out.push({ cloth, flat, feet: leg ? onFeet(leg) : 0, rest: u ? Float32Array.from({ length: P.count }, (_, i) => v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).y) : null, under: u ? Float32Array.from({ length: P.count }, (_, i) => u.getX(i)) : null, part: p[1], colour: p[2], at: a, index: o.geometry.index.array }); });
  m.stopAllAction(); m.uncacheRoot(g.scene); return out;
}
// how much deeper than it is a corner is drawn (render/under_cloth.js): the legs under the skirt, the skin under a blouse
function back(t, i, y, d, push) {
  if (t.cloth) return t.feet * Math.min(farOf(-(t.flat[i * 2] * d.x + t.flat[i * 2 + 1] * d.z) / Math.hypot(d.x, d.z), push), 0.8 * Math.max(0, y));
  return t.under[i] < 0 ? Math.min(nearOf(t.under[i]), 0.8 * Math.max(0, y)) : t.feet * depthOf(t.under[i], y, t.rest[i], push);
}
// a picture: from the direction az (0 = his front) and el (up), H pixels for `high` metres round the height y
export function view(T, { az = 0, el = 0.1, y = 0.9, high = 1.9, W = 300, H = 420, push = PUSH, inner = true } = {}) {
  const d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), r = new THREE.Vector3(d.z, 0, -d.x).normalize(), u = new THREE.Vector3().crossVectors(d, r), k = H / high;
  const Z = new Float32Array(W * H).fill(-1e9), ZS = new Float32Array(W * H).fill(-1e9), U = new Float32Array(W * H), ZT = new Float32Array(W * H).fill(-1e9), part = new Int8Array(W * H).fill(-1), rgb = Buffer.alloc(W * H * 3, 215);
  T.forEach((t, ti) => {
    const a = t.at, n = a.length / 3, X = new Float32Array(n), Y = new Float32Array(n), D = new Float32Array(n), DT = new Float32Array(n);
    for (let i = 0; i < n; i++) { const px = a[i * 3], py = a[i * 3 + 1] - y, pz = a[i * 3 + 2]; X[i] = W / 2 + (px * r.x + pz * r.z) * k; Y[i] = H / 2 - (px * u.x + py * u.y + pz * u.z) * k; DT[i] = px * d.x + py * d.y + pz * d.z; D[i] = DT[i] - (t.under && push ? back(t, i, a[i * 3 + 1], d, push) : 0); }
    for (let q = 0; q < t.index.length; q += 3) { const A = t.index[q], B = t.index[q + 1], C = t.index[q + 2], e = (X[B] - X[A]) * (Y[C] - Y[A]) - (X[C] - X[A]) * (Y[B] - Y[A]); if (Math.abs(e) < 1e-7 || (t.part === 'skin' && inner && e > 0)) continue;
      const x0 = Math.max(0, Math.floor(Math.min(X[A], X[B], X[C]))), x1 = Math.min(W - 1, Math.ceil(Math.max(X[A], X[B], X[C]))), y0 = Math.max(0, Math.floor(Math.min(Y[A], Y[B], Y[C]))), y1 = Math.min(H - 1, Math.ceil(Math.max(Y[A], Y[B], Y[C]))); let sh = 0; const near = t.flat ? (t.flat[A * 2] + t.flat[B * 2] + t.flat[C * 2]) * d.x + (t.flat[A * 2 + 1] + t.flat[B * 2 + 1] + t.flat[C * 2 + 1]) * d.z : 1;
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const s = ((xx + 0.5 - X[A]) * (Y[C] - Y[A]) - (X[C] - X[A]) * (yy + 0.5 - Y[A])) / e, w = ((X[B] - X[A]) * (yy + 0.5 - Y[A]) - (xx + 0.5 - X[A]) * (Y[B] - Y[A])) / e; if (s < 0 || w < 0 || s + w > 1) continue;
        const z = D[A] + s * (D[B] - D[A]) + w * (D[C] - D[A]), i = yy * W + xx; if (t.part === 'skirt' && near > 0 && z > ZS[i]) ZS[i] = z; if (z <= Z[i]) continue; Z[i] = z; part[i] = ti; ZT[i] = DT[A] + s * (DT[B] - DT[A]) + w * (DT[C] - DT[A]); U[i] = t.under ? t.under[A] + s * (t.under[B] - t.under[A]) + w * (t.under[C] - t.under[A]) : 0;
        if (!sh) { const ax = a[B * 3] - a[A * 3], ay = a[B * 3 + 1] - a[A * 3 + 1], az_ = a[B * 3 + 2] - a[A * 3 + 2], bx = a[C * 3] - a[A * 3], by = a[C * 3 + 1] - a[A * 3 + 1], bz = a[C * 3 + 2] - a[A * 3 + 2], nx = ay * bz - az_ * by, ny = az_ * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1; sh = 0.4 + 0.6 * Math.abs((nx * (d.x * 0.7 + r.x * 0.3) + ny * 0.6 + nz * (d.z * 0.7 + r.z * 0.3)) / l); if (sh > 1) sh = 1; }
        for (let c = 0; c < 3; c++) rgb[i * 3 + c] = t.colour[c] * sh; } } });
  return { W, H, rgb, part, k, ZS, U, ZT };
}
// islands of skin with nothing but one garment round them: there the skin comes through it.  [{ part, mm2, x, y }]
export function holes(T, im, least = 60) {
  const { W, H, part, k } = im, seen = new Uint8Array(W * H), out = []; const name = (i) => (part[i] < 0 ? 'air' : T[part[i]].part);
  for (let i0 = 0; i0 < W * H; i0++) { if (seen[i0] || name(i0) !== 'skin') continue; const st = [i0], round = new Set(); seen[i0] = 1; let n = 0, sx = 0, sy = 0;
    while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; n++; sx += x; sy += y; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= W || b >= H) { round.add('air'); continue; } const q = b * W + a, p = name(q); if (p !== 'skin') round.add(p); else if (!seen[q]) { seen[q] = 1; st.push(q); } } }
    const mm2 = Math.round(n / (k * k) * 1e6); if (round.size === 1 && !round.has('air') && !round.has('other') && mm2 >= least) out.push({ part: [...round][0], mm2, x: Math.round(sx / n), y: Math.round(sy / n) }); }
  return out;
}
// skin of the legs that lies under the lower garment on the standing body and is seen before that half of it which hangs between
// him and the camera (its far half may well be behind a leg): mm2 in the picture, an island in the cloth or joined to the hem
export function legsOver(T, im) { let n = 0; for (let i = 0; i < im.part.length; i++) if (im.part[i] >= 0 && T[im.part[i]].part === 'skin' && im.U[i] > 0.97 && im.ZS[i] > -1e8) n++; return Math.round(n / (im.k * im.k) * 1e6); }
// skin that shows another place of the skin than it does without the depth (the inside of the leg, the other leg): mm2
export function skinMixed(T, im, plain) { let n = 0; const skin = (m, i) => m.part[i] >= 0 && T[m.part[i]].part === 'skin'; for (let i = 0; i < im.part.length; i++) if (skin(im, i) && skin(plain, i) && Math.abs(im.ZT[i] - plain.ZT[i]) > 0.02) n++; return Math.round(n / (im.k * im.k) * 1e6); }
export function writePpm(file, ims, across) { const W = ims[0].W, H = ims[0].H, rows = Math.ceil(ims.length / across), F = Buffer.alloc(W * across * H * rows * 3, 215); ims.forEach((im, i) => { const r = Math.floor(i / across), c = i % across; for (let y = 0; y < H; y++) im.rgb.copy(F, ((r * H + y) * W * across + c * W) * 3, y * W * 3, (y + 1) * W * 3); }); fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W * across} ${H * rows} 255\n`), F])); }
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop()) && process.argv[2]) {
  const g = await loadBody(process.argv[2]), T = posed(g, process.argv[3] || 'idle', 0.4), ims = [0, 1.57, 3.14, 4.71].map((az) => view(T, { az })); for (const im of ims) console.log(JSON.stringify(holes(T, im))); if (process.argv[4]) writePpm(process.argv[4], ims, 4);
}
