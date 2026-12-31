// The clothes of ordinary people in other colours: many people share one body (on the phone, before the downloads are
// in, all the women share two), and they must not look like copies.  Nobody gets a material or a picture of his own for
// it: only the colour of his own copies of the materials changes, and the vertex colours of his far body.
//   dyeRig(rig, dye, skin)     dye: { Dhoti: [r, g, b], Choli: ... } linear rgb by material name; skin: a factor
//   vary(g, n, id)             the dyes of the next person in this body: the ones fewest around him wear
import { lookAt } from '../render/pictures.js';
import * as THREE from 'three';
import { averageColour } from '../people.js';

const base = (m) => (m && m.name || '').replace(/_(glb|game)/g, '').replace(/\.\d+$/, '').replace(/_mat$/, '');
const SKIN = /^human\.body/i;
// dyes of the period (linear rgb): madder, indigo, turmeric, lac, leaf, saffron, ochre, and undyed cotton
const D = { madder: [0.36, 0.035, 0.025], indigo: [0.03, 0.06, 0.27], turmeric: [0.62, 0.36, 0.03], lac: [0.27, 0.02, 0.11], leaf: [0.05, 0.2, 0.05], saffron: [0.62, 0.17, 0.015], ochre: [0.42, 0.22, 0.07],
  cotton: [0.66, 0.6, 0.48], bark: [0.17, 0.09, 0.045], sky: [0.14, 0.3, 0.46], rose: [0.5, 0.13, 0.13], teal: [0.02, 0.18, 0.17], slate: [0.09, 0.1, 0.14] };
// (plant dyes on hand-spun cotton: never as clean as paint)
for (const k of Object.keys(D)) { const [r, g, b] = D[k], l = 0.3 * r + 0.55 * g + 0.15 * b; D[k] = [r, g, b].map((v) => 0.92 * (v + (l - v) * 0.2)); }
const woman = (skirt, choli, wrap, sash) => ({ Dhoti: D[skirt], Choli: D[choli], Uttariya: D[wrap], Veil: D[wrap], Sash: D[sash] });
const man = (dhoti, sash, wrap) => ({ Dhoti: D[dhoti], Sash: D[sash], Uttariya: D[wrap], Turban: D[wrap] });
const WOMEN = [woman('madder', 'turmeric', 'cotton', 'indigo'), woman('indigo', 'rose', 'turmeric', 'cotton'), woman('turmeric', 'lac', 'leaf', 'madder'), woman('cotton', 'indigo', 'saffron', 'madder'), woman('lac', 'ochre', 'sky', 'turmeric'),
  woman('sky', 'madder', 'cotton', 'saffron'), woman('bark', 'saffron', 'indigo', 'turmeric'), woman('teal', 'ochre', 'rose', 'cotton'), woman('saffron', 'leaf', 'cotton', 'lac'), woman('rose', 'slate', 'turmeric', 'leaf')];
const MEN = [man('cotton', 'madder', 'turmeric'), man('ochre', 'indigo', 'cotton'), man('sky', 'bark', 'saffron'), man('cotton', 'leaf', 'rose'), man('slate', 'ochre', 'cotton'), man('turmeric', 'lac', 'slate'), man('bark', 'saffron', 'sky'), man('cotton', 'teal', 'madder'), man('rose', 'slate', 'cotton'), man('leaf', 'cotton', 'ochre')];
// (a soldier keeps the colours of his house on the head and at the waist; his dhoti is older or newer)
const SOLDIERS = [{ Dhoti: D.cotton }, { Dhoti: D.ochre }, { Dhoti: [0.5, 0.42, 0.28] }, { Dhoti: [0.3, 0.25, 0.18] }, { Dhoti: [0.58, 0.5, 0.42] }];
// (the men of the woods and hills, and the Rakshasas: bark, ochre and leaf.  In the common list three dhotis of ten are undyed cotton,
// and by night a band in the wood stood there in white: 7.6 times as bright as the ground, 1.1 times by day)
const WILD = /forest|rakshasa|naga|nishada|kirata|hill_(warrior|archer)/, WOODS = [man('bark', 'ochre', 'slate'), man('ochre', 'bark', 'leaf'), man('slate', 'ochre', 'bark'), man('leaf', 'bark', 'ochre'), man('bark', 'leaf', 'ochre')];
const SKINS = [1, 0.86, 1.08, 0.78, 0.94, 1.02];
const FIXED = /widow|ascetic|brahmin|priest|vassal|noble|prince|bandit/;                   // white, ochre and gold are what they are
const TROOP = /padati|guard|archer|horseman/;

// a woven cloth: the colour that makes its picture come out as c on the whole (the picture's own colour taken out; the
// folds, the weave and the border stay)
export function underPicture(m, c) {
  m.color.setRGB(1, 1, 1); const a = averageColour(m); m.color.setRGB(...['r', 'g', 'b'].map((k, i) => Math.min(9, c[i] / Math.max(0.02, a[k]))));
}
// the picture of a cloth without its dyes: its weave and its folds in grey, the stripes and the border only a shade (cloth of bark is of one colour)
const _grey = new WeakMap();
function undyed(t) {
  const seen = lookAt(t); if (!seen) return t; let o = _grey.get(t); if (o) return o; o = t;
  try {
    const S = Math.min(256, seen.width || 256), cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(seen, 0, 0, S, S); const e = g.getImageData(0, 0, S, S), D = e.data; let sum = 0, n = 0;
    const l = (i) => 0.3 * D[i] + 0.55 * D[i + 1] + 0.15 * D[i + 2]; for (let i = 0; i < D.length; i += 4) if (l(i) > 10) { sum += l(i); n++; } const mean = n ? sum / n : 128;
    for (let i = 0; i < D.length; i += 4) { const v = l(i) > 10 ? 190 + Math.max(-34, Math.min(34, (l(i) - mean) * 0.22)) : 190; D[i] = D[i + 1] = D[i + 2] = v; D[i + 3] = 255; }
    g.putImageData(e, 0, 0); o = new THREE.CanvasTexture(cv); for (const k of ['flipY', 'wrapS', 'wrapT', 'colorSpace', 'channel', 'anisotropy', 'minFilter', 'magFilter']) o[k] = t[k]; o.repeat.copy(t.repeat); o.offset.copy(t.offset);
  } catch { /* a picture that cannot be read stays */ }
  _grey.set(t, o); return o;
}
// (dye.plain: cloth of one colour, whatever its picture shows)
export function dyeRig(rig, dye, skin = 1) {
  if (!rig || !rig.root || (!dye && skin === 1)) return rig;
  const far = [];
  const seen = new Set();
  rig.root.traverse((o) => {
    if (!o.isMesh || o.userData.joined) return; if (o.name === 'far_body') { far.push(o); return; }
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || !m.color || seen.has(m)) continue; seen.add(m); const n = base(m), c = dye && dye[n];
      if (SKIN.test(n)) { if (skin !== 1) m.color.multiplyScalar(skin); continue; }
      if (!c) continue;
      m.color.setRGB(c[0], c[1], c[2]);
      if (dye.plain && m.map) m.map = undyed(m.map);
      if (m.map) underPicture(m, c);
      if (m.sheenColor) m.sheenColor.setRGB(c[0], c[1], c[2]).lerp(_white, 0.35);
    }
  });
  // the far body's colours are in its corners: his own list of them, the rest shared
  for (const o of far) {
    const runs = o.geometry.userData.runs; if (!runs) continue;
    const s = o.geometry, g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(s.attributes)) g.setAttribute(k, a);
    g.setIndex(s.index); g.boundingBox = s.boundingBox; g.boundingSphere = s.boundingSphere; g.userData = s.userData;
    const from = s.attributes.color, col = new Float32Array(from.array); let any = false;
    for (const r of runs) {
      const c = dye && dye[r.mat], f = SKIN.test(r.mat) || (r.head && !r.sight) ? skin : 1; if (!c && f === 1) continue; any = true;
      for (let v = r.v0; v < r.v1; v++) for (let k = 0; k < 3; k++) col[v * 3 + k] = c && r.head ? (c[k] / Math.max(0.004, r.c[k])) * r.head[k] : c ? c[k] : col[v * 3 + k] * f;          // (r.head: these corners have their colours from the head's picture, render/face_picture.js)
    }
    // (a cloth of one colour: its corners without a place in the picture of the patterns, people.js farPicture; black and crimson stripes came back as he was drawn simply)
    const u = s.attributes.uv; if (dye && dye.plain && u) { const q = u.clone(); for (const r of runs) if (dye[r.mat] && !r.head) for (let v = r.v0; v < r.v1; v++) q.setXY(v, 0, 0); g.setAttribute('uv', q); any = true; }
    if (any) { g.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.geometry = g; }
  }
  return rig;
}
const _white = new THREE.Color(1, 1, 1);
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// worn: the people about; key: his name, so he looks the same when he comes back.  The look is kept on him (n.look)
export function dressOne(n, rig, body, key, worn) {
  n.look = null; const same = worn.filter((x) => x !== n && !x.gone).map((x) => ({ look: x.look || (x.rig && x.rig.look) })).filter((x) => x.look && x.look.body === body.id);
  n.look = rig.look = { body: body.id, ...choose(body.id, body.sex, key, same, n.model) };
  return dyeRig(rig, n.look.dye, n.look.skin);
}
export function choose(id, sex, key, worn, model = '') {
  if (id.startsWith('town_')) return { i: 0, dye: null, skin: 1 };             // (made for one person)
  if (FIXED.test(id)) return { i: 0, dye: null, skin: SKINS[(hash(key) >>> 4) % 2 ? 0 : 4] };
  const wild = sex !== 'female' && WILD.test(model), list = wild ? WOODS : TROOP.test(id) ? SOLDIERS : sex === 'female' ? WOMEN : MEN; const h = hash(key), n = list.length + 1;      // 0: as he was made
  const use = new Array(n).fill(0); for (const w of worn) if (w.look) use[w.look.i % n]++;
  let best = 0, bs = 1e9; for (let j = 0; j < n; j++) { const i = (h + j) % n; if (wild && !i) continue; if (use[i] < bs) { bs = use[i]; best = i; } }
  return { i: best, dye: best ? list[best - 1] : null, skin: SKINS[(h >>> 7) % SKINS.length] };
}
