// What the people's shader (people_look.js) has to know of each corner of a body: made once for a body, in a worker
// (src/workers/marks.worker.js; people_work.js sends it there), or on the page in small pieces where there is no worker.
import { BufferAttribute, Matrix3, Matrix4, Vector3 } from 'three';

const THREE = { BufferAttribute, Matrix3, Matrix4, Vector3 };
export const KIND = { skin: 1, cloth: 2, hair: 3, metal: 4, coat: 5, other: 6, feather: 7, leather: 8, joined: 9, wood: 10 };
// pl, 4 bytes a corner: x skin: how red; wood: which way it lies; hair: how light most of its picture is; y: at an open edge of the piece; skin: how
// near the hair's edge; z: in a hollow (skin: over a half; under it, how much it shines); w: what it is; skin: how light the
// hair there is; hair: how it is combed.  (Lightness as its root, 8 bits are few.)
const SOME = 64;
export const nameOf = (b) => (b.userData && b.userData.name) || b.name;
// places and edges: a table of whole numbers (three times as fast as a Map)
class Table {
  constructor(n) { let k = 1024; while (k < n * 2) k *= 2; this.mask = k - 1; this.at = new Int32Array(k); this.K = new Int32Array(n * 3 + 3); this.n = 0; }
  id(a, b, c) { const K = this.K; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)); h = (h ^ (h >>> 15)) & this.mask; for (;;) { const q = this.at[h] - 1; if (q < 0) { const i = this.n++; K[i * 3] = a; K[i * 3 + 1] = b; K[i * 3 + 2] = c; this.at[h] = i + 1; return i; } if (K[q * 3] === a && K[q * 3 + 1] === b && K[q * 3 + 2] === c) return q; h = (h + 1) & this.mask; } }
}
function* cornersOf(geo, bind, kind, red, tone) {
  if (geo.attributes.pl || !geo.index) return null;
  const P = geo.attributes.position, Q = geo.attributes.normal, I = geo.index.array, n = P.count, out = new Uint8Array(n * 4), v = new THREE.Vector3(), w = new THREE.Vector3();
  // (corners at one place are one: a seam of the picture is no edge)
  const at = new Table(n), id = new Uint32Array(n), X = new Float32Array(n * 3); yield;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(bind); X[i * 3] = v.x; X[i * 3 + 1] = v.y; X[i * 3 + 2] = v.z; id[i] = at.id(Math.round(v.x * 4000), Math.round(v.y * 4000), Math.round(v.z * 4000)); if (i % SOME === 0) yield; }
  const m = at.n, S = new Float32Array(m * 3), C = new Uint16Array(m), L = new Float32Array(m), E = new Table(I.length), times = new Uint8Array(I.length), open = new Uint8Array(m); yield;
  for (let t = 0; t < I.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const i = I[t + e], j = I[t + ((e + 1) % 3)], a = id[i], b = id[j]; if (a === b) continue; const dx = X[j * 3] - X[i * 3], dy = X[j * 3 + 1] - X[i * 3 + 1], dz = X[j * 3 + 2] - X[i * 3 + 2], l = Math.hypot(dx, dy, dz);
      S[a * 3] += dx; S[a * 3 + 1] += dy; S[a * 3 + 2] += dz; C[a]++; L[a] += l; S[b * 3] -= dx; S[b * 3 + 1] -= dy; S[b * 3 + 2] -= dz; C[b]++; L[b] += l; const k = E.id(Math.min(a, b), Math.max(a, b), 0); if (times[k] < 2) times[k]++;
    }
    if (t % (3 * SOME) === 0) yield;
  }
  for (let k = 0; k < E.n; k++) { if (k % (16 * SOME) === 0) yield; if (times[k] === 1) { open[E.K[k * 3]] = 1; open[E.K[k * 3 + 1]] = 1; } }
  yield;
  // (a long beard is all strands, each corner on an edge: it is not cut again)
  const line = [], into = []; if (kind === KIND.hair) { const got = new Uint8Array(m); let c = 0; for (let i = 0; i < n; i++) if (open[id[i]] && !got[id[i]]) { got[id[i]] = 1; c++; const a = id[i]; line.push(new THREE.Vector3(X[i * 3], X[i * 3 + 1], X[i * 3 + 2])); into.push(new THREE.Vector3(S[a * 3], S[a * 3 + 1], S[a * 3 + 2]).normalize()); } if (c > m * 0.3) open.fill(0); else line.into = into; }          // (into: the way from its edge into the piece; none for loose strands)
  // which way a bow or a shaft lies on the standing body (from upright, as he is seen from before): its grain runs along it
  if (kind === KIND.wood) { let mx = 0, my = 0, a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { mx += X[i * 3] / n; my += X[i * 3 + 1] / n; } for (let i = 0; i < n; i++) { const x = X[i * 3] - mx, y = X[i * 3 + 1] - my; a += x * x; b += x * y; c += y * y; } tone = 0.5 + Math.atan2(2 * b, c - a) / 2 / Math.PI; }
  const nm = new THREE.Matrix3().getNormalMatrix(bind), skin = kind === KIND.skin;
  for (let i = 0; i < n; i++) {
    const a = id[i]; let h = 0; if (Q) w.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize(); if (Q && C[a] && !open[a]) { h = (w.x * S[a * 3] + w.y * S[a * 3 + 1] + w.z * S[a * 3 + 2]) / Math.max(1e-6, L[a]); }
    v.set(X[i * 3], X[i * 3 + 1], X[i * 3 + 2]); out[i * 4] = 255 * Math.min(1, skin && red ? red(v) : tone); out[i * 4 + 1] = open[a] && !skin ? 255 : 0; h = Math.min(1, Math.max(0, h * 2.6 - 0.08)); if (skin) { const q = red && red.shade ? red.shade(v, w) : 0; if (red && red.less) h *= red.less(v); h = q < 0 && h < 0.05 ? 0.5 + 0.5 * q : 0.5 + 0.5 * Math.min(1, h + Math.max(0, q)); } out[i * 4 + 2] = 255 * h; out[i * 4 + 3] = kind;
    if (i % SOME === 0) yield;
  }
  geo.setAttribute('pl', new THREE.BufferAttribute(out, 4, true)); return line;
}
// The hair and the beard are caps cut out of the head's own corners: their edge ran in hard steps over the skin.
//   a beard, a moustache, and the hair under the nose's height (face): the skin itself is hairy round that edge, for 1.4 cm, and
//     8 mm downward, on the neck
//   the hair of the head: the steps are drawn to one soft line (the middle of the edge within 2.8 cm).  On the hair's side of it the
//     skin is hair, on the other it is bare; and the cap ends at the same line
// Written in each corner: how far it is inside that line (a half: on it; 0 and 1: 4 cm outside and inside), so that the line runs
// true between corners that lie 3 cm apart; the strands' picture makes it uneven by 4 mm
// Not the ears, the nose and the lips.  Only where the hair lies on the skin (8 mm): what hangs free, a long beard over the
// chest, leaves no shadow of hair there
const LINE_M = 0.025, ON_M = 0.008, MIDDLE_M = 0.028, FAR_M = 0.06, SIGNED_M = 0.04;
function* hairline(skin, lines, face, thin) {
  const P = skin.geometry.attributes.position, A = skin.geometry.attributes.pl, v = new THREE.Vector3(), cell = (x) => Math.floor(x / LINE_M), key = (x, y, z) => (x + 500) * 1e6 + (y + 500) * 1e3 + z + 500, grid = new Map(), X = []; let low = Infinity;
  for (const l of lines) for (const p of l.at) low = Math.min(low, p.y); low -= LINE_M; if (!(low < Infinity)) return;
  for (let i = 0; i < P.count; i++) { if (i % SOME === 0) yield; v.fromBufferAttribute(P, i).applyMatrix4(skin.bindMatrix); if (v.y < low) continue; const q = { i, x: v.x, y: v.y, z: v.z, d: LINE_M, t: 0, e: FAR_M * FAR_M, s: -1, u: 0 }; X.push(q); const k = key(cell(v.x), cell(v.y), cell(v.z)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
  const about = new Map(), round = (p) => { const x = cell(p.x), y = cell(p.y), z = cell(p.z), k = key(x, y, z); let l = about.get(k); if (!l) { l = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const g = grid.get(key(x + a, y + b, z + c)); if (g) l.push(...g); } about.set(k, l); } return l; };
  for (const l of lines) {
    // (the edge of the head's hair, one point for every 8 mm: four shells of hair lie over each other there)
    const soft = [], edge = new Map(); if (l.at.into && l.scalp) for (let j = 0; j < l.at.length; j++) { const p = l.at[j]; if (p.y <= face) continue; const k = `${Math.round(p.x / 0.008)},${Math.round(p.y / 0.008)},${Math.round(p.z / 0.008)}`, e = edge.get(k); if (e) e[1].add(l.at.into[j]); else edge.set(k, [p, l.at.into[j].clone()]); }
    let j = 0; for (const [p] of edge.values()) {
      if (++j % 4 === 0) yield; let on = false; for (const q of round(p)) if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2 < (ON_M * 1.5) ** 2) { on = true; break; } if (!on) continue;
      const m = new THREE.Vector3(), g = new THREE.Vector3(); let n = 0; for (const [o, into] of edge.values()) { const d = p.distanceTo(o); if (d >= MIDDLE_M) continue; const w = 1 - d / MIDDLE_M; m.addScaledVector(o, w); g.addScaledVector(into, w / (into.length() || 1)); n += w; } if (g.length() > 0.2 * n) soft.push([m.divideScalar(n), g.normalize()]);
    }
    // (under a beard the skin is hairy all over, not at its edge alone: between the hairs of its picture bare skin shone, light specks in a black beard)
    const on_ = [...l.at]; { const H = l.o.geometry.attributes.position; for (let i = 0; i < H.count; i++) { if (i % SOME === 0) yield; const p = new THREE.Vector3().fromBufferAttribute(H, i).applyMatrix4(l.o.bindMatrix); if (p.y < face) on_.push(p); } }
    const had = new Set(), nq = [], nw = []; let some = 0; for (let j = 0; j < on_.length; j++) {          // (a beard's strands stand close: one for every 4 mm)
      const p = on_[j]; if (edge.size && p.y > face) continue; const c = (Math.round(p.x / 0.004) + 500) * 1e6 + Math.round(p.y / 0.004) * 1e3 + Math.round(p.z / 0.004) + 500; if (had.has(c)) continue; had.add(c); let on = Infinity, near = 0; if (++some % 4 === 0) yield;
      for (const q of round(p)) { const d = Math.sqrt((q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2); if (d < on) on = d; const w = p.y < face ? d * (q.y < p.y ? 3 : 1.8) : d * thin; if (w < q.d) { nq[near] = q; nw[near++] = w; } }
      if (on < ON_M * 1.5) for (let i = 0; i < near; i++) { nq[i].d = nw[i]; nq[i].t = l.tone; }
    }
    if (!soft.length) continue;
    // (the temples: before the ears and above the eyes, his hair is thin there)
    { let k = 0; for (const q of X) { if (q.y < face - 0.05) continue; if (++k % 12 === 0) yield; for (const [m, g] of soft) { const d = (q.x - m.x) ** 2 + (q.y - m.y) ** 2 + (q.z - m.z) ** 2; if (d < q.e) { q.e = d; q.s = (q.x - m.x) * g.x + (q.y - m.y) * g.y + (q.z - m.z) * g.z - 0.003 * Math.min(1, Math.max(0, (Math.abs(m.x) - 0.035) / 0.02)) * Math.min(1, Math.max(0, m.z / 0.03)); q.u = l.tone; } } if (q.s < 0 && q.s > -1) q.s -= 0.8 * Math.max(0, Math.sqrt(Math.max(0, q.e - q.s * q.s)) - 0.013); } }          // (a corner beside the end of a bent line is not at the line: a tuft of hair stood alone on the temple)
    const H = l.o.geometry.attributes.position, B = l.o.geometry.attributes.pl; for (let i = 0; i < H.count; i++) { if (i % 12 === 0) yield; v.fromBufferAttribute(H, i).applyMatrix4(l.o.bindMatrix); let e = LINE_M * 1.6, s = 0; for (const [m, g] of soft) { const d = v.distanceTo(m); if (d < e) { e = d; s = (v.x - m.x) * g.x + (v.y - m.y) * g.y + (v.z - m.z) * g.z; } } if (e < LINE_M * 1.6) B.array[i * 4 + 1] = 255 * Math.min(1, Math.max(0, 1 - s / 0.012)); }
  }
  for (const q of X) { const b = q.d < LINE_M ? 0.007 - q.d / 1.8 : -1, s = Math.max(b, q.s), y = 0.5 + s / (2 * SIGNED_M) - 0.4 * (A.array[q.i * 4] / 255); if (y > 0) { A.array[q.i * 4 + 1] = 255 * Math.min(1, y); A.array[q.i * 4 + 3] = 255 * Math.min(1, Math.sqrt(b > q.s ? q.t : q.u)); } }
}
// where his skin is redder: round the elbows, knees, knuckles and heels, the nose and the ears.  X: the skin's corners on the
// standing body.  -> [spots, how high his nose is]
function redOf(o, X) {
  const inv = o.skeleton.boneInverses, m = new THREE.Matrix4(), spots = [], V = (x, y, z) => new THREE.Vector3(x, y, z); let head = null, nose = null; const eyes = [], arms = [];
  o.skeleton.bones.forEach((b, i) => { const n = nameOf(b), p = V().setFromMatrixPosition(m.copy(inv[i]).invert()); if (/^DEF-(forearm|shin)\.[LR]$/.test(n)) spots.push([p, 0.07, 0.75]); else if (/^DEF-f_\w+\.0[12]\.[LR]$/.test(n)) spots.push([p, 0.022, 0.8]); else if (/^DEF-foot\.[LR]$/.test(n)) spots.push([p, 0.08, 0.6]); else if (/^DEF-hand\.[LR]$/.test(n)) spots.push([p, 0.09, 0.35]); else if (n === 'DEF-spine.006') head = p; else if (/^DEF-eye/.test(n)) eyes.push(p); else if (/^DEF-upper_arm\.[LR]$/.test(n)) arms.push(p); });
  if (head) {
    for (let i = 0; i < X.length; i += 3) if (Math.abs(X[i]) < 0.02 && X[i + 1] > head.y - 0.02 && X[i + 1] < head.y + 0.16 && (!nose || X[i + 2] > nose.z)) nose = V(X[i], X[i + 1], X[i + 2]);
    if (nose) { spots.push([nose, 0.035, 0.35], [V(0, nose.y - 0.042, nose.z - 0.014), 0.024, 0.7]); for (const s of [1, -1]) { spots.push([V(s * 0.045, nose.y - 0.005, nose.z - 0.035), 0.035, 0.22]); let ear = null; for (let i = 0; i < X.length; i += 3) if (Math.abs(X[i + 1] - nose.y - 0.01) < 0.05 && X[i + 2] < nose.z - 0.06 && X[i] * s > 0 && (!ear || X[i] * s > ear.x * s)) ear = V(X[i], X[i + 1], X[i + 2]); if (ear) spots.push([ear, 0.04, 0.6]); } }
  }
  // darker: beside the nose, under the lip and the chin (up to a tenth); and where skin shines a little: the forehead, the nose, the cheeks, the shoulders
  const deep = [], oil = arms.map((p) => [p, 0.12, 0.75]); if (nose) { for (const s of [1, -1]) { deep.push([V(s * 0.02, nose.y - 0.008, nose.z - 0.023), 0.015, 0.07]); oil.push([V(s * 0.043, nose.y + 0.014, nose.z - 0.036), 0.024, 0.5]); } deep.push([V(0, nose.y - 0.062, nose.z - 0.02), 0.013, 0.1]); oil.push([V(0, nose.y + 0.072, nose.z - 0.028), 0.055, 0.8], [nose, 0.02, 0.8]); }
  const most = (L, p) => { let r = 0; for (const [c, d, k] of L) { const x = Math.abs(p.x - c.x), y = Math.abs(p.y - c.y); if (x > d || y > d) continue; const q = p.distanceTo(c) / d; if (q < 1) r = Math.max(r, k * (1 - q * q)); } return r; };
  const shade = (p, n) => { let d = most(deep, p); if (nose && p.y < nose.y - 0.055 && p.y > nose.y - 0.15 && n.y < -0.15) d = Math.max(d, 0.07 * Math.min(1, -1.3 * n.y)); return d || -most(oil, p) * Math.min(1, Math.max(0, n.y + 0.6)); };
  // the hollows of the body itself, how much of them: under half on the neck (its sinews were dark spots, like dirt), a quarter round the eyes (they sank into a dark face)
  const pits = eyes.map((e) => V(e.x, e.y, e.z + 0.012)), less = (p) => { if (!nose || p.y < nose.y - 0.34) return 1; let k = 0.45 + 0.55 * Math.min(1, Math.max(0, Math.max((p.y - nose.y + 0.09) / 0.03, (nose.y - 0.28 - p.y) / 0.05))); for (const e of pits) { const d = p.distanceTo(e); if (d < 0.045) k = Math.min(k, 0.25 + 0.75 * Math.max(0, (d - 0.028) / 0.017)); } return k; };
  return [(p) => { let r = 0; for (const [c, d, k] of spots) { const x = Math.abs(p.x - c.x), y = Math.abs(p.y - c.y); if (x > d || y > d) continue; const q = p.distanceTo(c) / d; if (q < 1) r = Math.max(r, k * (1 - q * q)); } return r; }, nose ? nose.y : -Infinity, shade, less];
}
// list: { o: the mesh (or what stands for it in the worker), k: what it is, middle: how light most of a hair's picture is, light: how
// light its colour is, pic: has a picture }.  Writes the attribute pl of each; rests wherever it says yield
export function* marks(list, woman) {
  const lines = [], v = new THREE.Vector3(), one = new THREE.Matrix4(); let skin = null, nose = -Infinity, dark = 1; for (const { k, middle } of list) if (k === 'hair') dark = Math.min(dark, middle);
  for (const { o, k, middle, light, pic } of list) {
    let red = null, tone = 0; if (k === 'hair') { tone = middle; if (tone < 0.08) tone = dark; }          // (all dark hair of a man is one colour; white hair stays)
    if (k === 'skin' && o.isSkinnedMesh) { const P = o.geometry.attributes.position, X = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).toArray(X, i * 3); if (i % SOME === 0) yield; } const [f, y, shade, less] = redOf(o, X); red = (p) => (woman ? 0.45 : 1) * f(p); red.shade = shade; red.less = less; if (pic) { skin = o; nose = y; } yield; }
    const at = yield* cornersOf(o.geometry, o.isSkinnedMesh ? o.bindMatrix : one, KIND[k], red, Math.sqrt(tone));
    if (k === 'hair' && o.isSkinnedMesh && at && at.length) lines.push({ o, at, tone: tone * light });
  }
  // (a woman's skin is smoother, and her hair is combed back: a fine edge of 1.2 cm, no fringe)
  if (skin) { for (let i = 0, A = skin.geometry.attributes.pl.array; i < A.length; i += 4) { A[i + 3] = 0; if (woman && A[i + 2] > 128) A[i + 2] = 128 + (A[i + 2] - 128) * 0.55; }
    // how far hair is combed (100 and up, so that a joined piece still tells it from the kinds): the middle not at all (a beard; what hangs lower than the nose), 100 a man's, 255 a woman's
    for (const { o, k } of list) { if (k !== 'hair') continue; const P = o.geometry.attributes.position, A = o.geometry.attributes.pl, Y = new Float32Array(P.count), Z = new Float32Array(P.count); if (!A) continue; let top = -Infinity; for (let i = 0; i < P.count; i++) { if (i % SOME === 0) yield; v.fromBufferAttribute(P, i); if (o.isSkinnedMesh) v.applyMatrix4(o.bindMatrix); Y[i] = v.y; Z[i] = v.z; top = Math.max(top, v.y); } const scalp = top > nose + 0.06; for (const l of lines) if (l.o === o) l.scalp = scalp; const S = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a))); for (let i = 0; i < P.count; i++) A.array[i * 4 + 3] = 100 + 155 * (0.5 + (scalp ? (woman ? 0.5 * S(Z[i], -0.07, -0.01) : -0.5) * S(Y[i], nose - 0.03, nose + 0.02) : 0)); yield; }
    if (lines.length) yield* hairline(skin, lines, nose + 0.01, woman ? 2.1 : 1); }
}
