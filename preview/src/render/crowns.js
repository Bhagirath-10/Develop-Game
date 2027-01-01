// The trees that are not the near models: every tree of the open land past the nearest few, and a town's trees past the
// near ones (world.js, land/flora.js).  A trunk with a few limbs and a crown of 20 to 50 leaf sprays, each a small
// picture that always turns to the camera, so the crown has a broken leafy outline with gaps of sky from every side.
// The sprays stand where the near models (assets/trees/trees.glb) have their leaves, so a tree keeps its outline when
// it goes from one to the other.  One picture sheet, one material, one draw for all of them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sightCut } from './sightcut.js';
import { leafLight, farCalm } from './feel_look.js';

const TAU = Math.PI * 2;
function rand(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

// ---------------------------------------------------------------- the picture sheet
// 4 x 2 pictures of 256 points, painted pale: a tree gives them its colour.  Row 0 of the data is the lower edge.
const NEEM = 0, BROAD = 1, SAL = 2, NEEDLE = 3, FAN = 4, THORN = 5, BARK = 6, NEEM2 = 7;
const S = 256, W = 1024, H = 512, CUT = 0.4;
const cellUv = (k, u, v) => { const e = 3; return [((k % 4) * S + e + u * (S - 2 * e)) / W, ((k >> 2) * S + e + v * (S - 2 * e)) / H]; };

function sheet() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true }), R = rand(1201), A = (a, b) => a + (b - a) * R();
  g.lineCap = 'round';
  const tone = (l, warm = 0) => `rgb(${Math.min(255, l * (238 + 40 * warm)) | 0},${Math.min(255, l * 246) | 0},${Math.min(255, l * (205 - 60 * warm)) | 0})`, twig = (l) => `rgb(${l * 150 | 0},${l * 118 | 0},${l * 88 | 0})`;
  const cell = (k, f) => { g.save(); g.beginPath(); g.rect((k % 4) * S + 1, (k >> 2) * S + 1, S - 2, S - 2); g.clip(); g.translate((k % 4) * S + S / 2, (k >> 2) * S + S / 2); f(); g.restore(); };
  // one leaf: from (x, y) along the angle a, `len` long and `w` wide; its midrib a little darker
  const leaf = (x, y, a, len, w, l, warm) => {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = tone(l, warm);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.35, w, len, 0); g.quadraticCurveTo(len * 0.35, -w, 0, 0); g.fill();
    if (w > 5) { g.strokeStyle = tone(l * 0.8, warm); g.lineWidth = 1.2; g.beginPath(); g.moveTo(len * 0.08, 0); g.lineTo(len * 0.85, 0); g.stroke(); }
    g.restore();
  };
  // a round mass of sprays: the back ones first and darker; `reach` how far they go, unevenly, so no edge is a circle
  const mass = (n, reach, spray) => {
    for (let i = 0; i < n; i++) {
      const t = i / n, a = i * 2.39996 + A(-0.3, 0.3), out = Math.sqrt(R()) * 74 * (1 - t * 0.25), x = Math.cos(a) * out, y = Math.sin(a) * out;
      spray(x, y, a + A(-1.3, 1.3), reach * A(0.55, 1), 0.34 + 0.6 * t + A(-0.08, 0.08), y / 128);
    }
  };
  // a stalk with leaves in pairs (neem: long and narrow)
  const pinnate = (len0, w0, pairs) => (x, y, a, len, l) => {
    const bend = A(-0.35, 0.35); let px = x, py = y, b = a; g.strokeStyle = twig(l * 0.8); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y);
    const at = []; for (let i = 0; i < pairs; i++) { b += bend / pairs; px += Math.cos(b) * len / pairs; py += Math.sin(b) * len / pairs; g.lineTo(px, py); at.push([px, py, b]); } g.stroke();
    const warm = A(0, 0.55);
    at.forEach(([qx, qy, qb], i) => { const k = 1 - 0.35 * Math.abs(i / pairs - 0.45); for (const s of [-1, 1]) leaf(qx, qy, qb + s * A(0.75, 1.15), len0 * k * A(0.8, 1.15), w0, l * A(0.82, 1.12), warm); });
    leaf(px, py, b, len0, w0, l * 1.05, warm);
  };
  // broad leaves set round a twig
  const bunch = (len0, w0, n, droop = 0) => (x, y, a, len, l) => {
    g.strokeStyle = twig(l * 0.8); g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); const warm = A(0, 0.5);
    for (let i = 0; i < n; i++) { const t = (i + 0.6) / n; let b = a + (i % 2 ? 1 : -1) * A(0.5, 1.2) * (1 - t * 0.6); if (droop) b += Math.sin(-Math.PI / 2 - b) * droop; leaf(x + Math.cos(a) * len * t, y + Math.sin(a) * len * t, b, len0 * A(0.8, 1.15), w0 * A(0.85, 1.1), l * A(0.8, 1.12), warm); }
  };
  for (const k of [NEEM, NEEM2]) cell(k, () => mass(36, 58, pinnate(10, 2.7, 8)));
  cell(BROAD, () => mass(44, 42, bunch(12.5, 6.2, 7)));
  cell(SAL, () => mass(36, 50, bunch(17.5, 5.6, 7, 0.55)));
  // a pine's bough: it grows from the lower edge up, needles along it
  cell(NEEDLE, () => { for (let i = 0; i < 26; i++) { const t = i / 26, y0 = -118 + t * 190, s = i % 2 ? 1 : -1, len = (1 - t * 0.62) * 92 * A(0.75, 1), a = Math.PI / 2 - s * A(0.75, 1.15); const x1 = Math.cos(a) * len, y1 = y0 + Math.sin(a) * len * 0.75; g.strokeStyle = twig(0.6); g.lineWidth = 2; g.beginPath(); g.moveTo(0, y0); g.lineTo(x1, y1); g.stroke();
    for (let q = 0; q < 18; q++) { const u = A(0.1, 1.05), b = a + A(-1, 1) * 0.85, l = A(0.35, 1); g.strokeStyle = tone(l, 0); g.lineWidth = 2.1; g.beginPath(); g.moveTo(x1 * u, y0 + (y1 - y0) * u); g.lineTo(x1 * u + Math.cos(b) * 20, y0 + (y1 - y0) * u + Math.sin(b) * 20); g.stroke(); } } });
  // a palm's frond, from its stalk at the lower edge to its tip: narrow blades in pairs along the rib, sky between them
  cell(FAN, () => {
    for (let i = 0; i < 44; i++) for (const s of [-1, 1]) { const t = (i + (s > 0 ? 0.5 : 0)) / 44, y = -96 + t * 200, len = 122 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)), 0.62) * A(0.86, 1), a = Math.PI / 2 - s * (1.05 - 0.55 * t + A(-0.07, 0.07)), l = A(0.6, 1.05);
      g.save(); g.translate(0, y); g.rotate(a); g.fillStyle = tone(l, 0.3); g.beginPath(); g.moveTo(0, -3); g.quadraticCurveTo(len * 0.4, -6.4, len, A(-3, 3)); g.quadraticCurveTo(len * 0.4, 4.4, 0, 3); g.fill(); g.restore(); }
    g.strokeStyle = tone(0.95, 0.9); g.lineWidth = 6; g.beginPath(); g.moveTo(0, -128); g.lineTo(0, 96); g.stroke();
  });
  // thorn trees: thin crooked twigs, tiny leaves in small sprays, much sky between
  cell(THORN, () => mass(24, 74, (x, y, a, len, l) => { let px = x, py = y, b = a; const warm = A(0.2, 0.8); for (let i = 0; i < 7; i++) { b += A(-0.55, 0.55); const qx = px + Math.cos(b) * len / 7, qy = py + Math.sin(b) * len / 7; g.strokeStyle = twig(0.75); g.lineWidth = 2.4 - i * 0.2; g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); px = qx; py = qy; for (let q = 0; q < 5; q++) leaf(px, py, b + A(-1.7, 1.7), A(9, 17), 4.2, l * A(0.8, 1.15), warm); } }));
  cell(BARK, () => { g.fillStyle = 'rgb(150,150,150)'; g.fillRect(-S / 2, -S / 2, S, S); for (let i = 0; i < 260; i++) { const l = A(70, 235) | 0, x = A(-S / 2, S / 2), y = A(-S / 2, S / 2), h = A(14, 60); g.strokeStyle = `rgba(${l},${l},${l},0.55)`; g.lineWidth = A(1.5, 5); for (const d of [0, S, -S]) { g.beginPath(); g.moveTo(x + d, y); g.quadraticCurveTo(x + d + A(-7, 7), y + h / 2, x + d + A(-3, 3), y + h); g.stroke(); } } });
  // (the clear points get the leaves' own colour: the smaller copies of the sheet then have no dark rim)
  const im = g.getImageData(0, 0, W, H), D = im.data;
  for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 12) { D[i] = 176; D[i + 1] = 182; D[i + 2] = 146; }
  const t = new THREE.DataTexture(new Uint8Array(D.buffer), W, H); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return { t, cv, im };
}
const SHEET = typeof document !== 'undefined' ? sheet() : null;

// ---------------------------------------------------------------- where the leaves are
// Of each model of world.js TREE_MODELS its leaves gathered in 48 groups: x, height, z and spread, one letter each, in
// an order in which the first n of them are spread over the whole crown for any n (worked out from trees.glb).
const GROUPS = [
  "BNb5^B=97M;3LjT8oXU3G9V7PMK6XLn6LJ:9OW_7_BL;6?`1?IK6UW<;>dW3DQp4WWR4nML21Mb2JEU9ASC3H:c3TCJ9OB@2eKB9:>Q5dQR9DXf6I_U9HOY4JVK4JPc58J^6EHj7<Pj6SOW4YJ76WPG7hCU/BF]5KNB8h?I5b[P0T\\K1kTK1G/`-J4Y0<RD4",
  "WCU8G/62WU9:FdY27>_6AOP5F7S4fT_6R;d8O=A6]GH89CC5jGT6MQ`5QLB5T_Q5]Fl5D>d1_JV4<T]8A7H8=DR8WM\\2C1^4ZDb5<9Q6STN4lE`0DYM3F>80LNQ1GAF8D>S4T4_6gRU5F:[3j<W,O;H7O:97bDZ4>E<1T:[4GSP1HOZ/G723;Bh)G3<4SI;.",
  "QJX3I:?.`;A.R7_0@JM1NWL.T@N3U5E/VV[0_EX+ROd2WEA.MJK0@<K,ECH2T?W3DNZ/JGZ2QF_0YMW.\\1A/EIR1NCH2Z=F-Q;G/KPG0JMU0F;J.A7F,RHO3O<^.VMR0_6E/K;E/V1?,NON/@AO0?CF-RSX-R6f/PEe,[BW-:JN.V=B.^OW-T6[,^AV-U2I-",
  "I?N.bLV.MVN-JG\\-Y?S-L4=,JB@/\\JG-VLS/;AW.G:\\/T6\\/JIJ1WG^.@8G-`E\\.H@V/>BK1[HW/L>G-OFP/GOZ-\\AY.RRV/QMG+G9E.GCO0MFX/S<X/RHU/THL.VCY.MB\\.ABV/a@U.C@K/OBS/KKW.RWT*MQR.L9I/^MR,IAG-K<W.[AP-N7@/F7H,YHM*",
  "SI^5H<B5dKF/S_O3:Oa2MTk0QM9._>X6dVe.H7W2WJQ4;FS1XMh4NFE5eRU,T9b.\\O]4GOf2NKU5SS]5\\Q@0aJS3B?O2N_V8OCg3N@U3YGH1BBA5PUS9]Aj/N?;-^TP2U:W4IBL2AO[1X`U5^LM0dM^4gQK6YBV48SY-=Ia2=:N0B:[/Z?d0KTf4[TH+YKJ/",
  "fDX0DCM/Q]\\,OCd,R4C1URN.[DE.W6h.XDX.JJY.SQ_1^=Q-L@A.QBP0T7Y-XWV/QIB.M9M,cK]0NWR1_FR.U:H.IIN1NG_.J9E-U:c0?HI-TAI/RVZ,FDW.R0^,VHe+[?V,O;G.fJU.U@X.T>f,_KN/KG?+T6_,dGQ-Y6V.P\\T,]LT)QHd,U1i+CJH*G7C)",
  "I8L+_8T*Q:Y*OJN'V:L*I:T)U2T)_@J'FAF(B;O(NAN(W4]'W:T)G6E)J2S)Q7G(S?F'SDO(G;F)J?J(E7P)S=O*H4I)K4W)[7P'R8K*H;L*PDL(\\:U)Z;L)S6](W6U'E9D(K4L(V<U(G9P)D:Q)\\;R)T6H)T9U(PCO)G?G(W7^'K2J(Z7R'OHN']?K'S=G'",
  "Q+M)[+N(S%S(P0W'T2P(M)Q(V(N)N2N)T0G(S+Q(Q'L)P,V*M,K'O'V(X+K)N)N(Y/L'X%P(X-P(T.Q)Q(Q'Q,Q)Q1L(S.M(U'O)Q/U)R-H(N+P(K(O(R(V)O)K)T+M(P.N(N)U*M/O(Y-L(Q$Q(T.J'N'S'N&P(V%R(U,P'X(Q(S-K'V'L(R(P(O1V'P2X&"
];
const at = (s, i, lo, hi) => lo + ((s.charCodeAt(i) - 35) / 91) * (hi - lo);
// [x, y, z, size] of the groups of model k; size: half the width of its picture
const groups = (k) => { const s = GROUPS[k], out = []; for (let i = 0; i < s.length; i += 4) out.push([at(s, i, -8, 8), at(s, i + 1, 0, 16), at(s, i + 2, -8, 8), at(s, i + 3, 0, 4)]); return out; };

// ---------------------------------------------------------------- the shapes
// One tree: `leaves` [x, y, z, half width] , n of them used; cells: their pictures; trunk [radius at the floor, height
// of the fork]; limbs: how many go up from the fork into the crown; roots: aerial roots hanging from the crown.
function build({ leaves, n, cells, trunk, limbs = 4, roots = 0, seed = 5, grow = 1, out = false, flat = 1, sides = 5, bare = false, culms = null, fronds = null }) {          // (fronds: a palm's, each a strip of leaf that bends over: [turn, how steep it goes up, its length, its roll]; bare: no leaves, its wood takes the tree's own colour; culms: canes [x0, z0, x1, y1, z1] from the ground, no trunk)
  const R = rand(seed * 7919 + 11), pos = [], nrm = [], uv = [], leaf = [], idx = [];
  const all = leaves, L = leaves.slice(0, n), k = grow * Math.pow(all.length / L.length, 0.36);
  let lo = 1e9, hi = -1e9, mx = 0, mz = 0, wide = 0.1; for (const c of all) { lo = Math.min(lo, c[1]); hi = Math.max(hi, c[1]); mx += c[0] / all.length; mz += c[2] / all.length; } for (const c of all) wide = Math.max(wide, Math.hypot(c[0] - mx, c[2] - mz));
  const tall = Math.max(0.5, hi - lo);
  const vert = (p, q, u, v, a, b, shade, kind) => { pos.push(...p); nrm.push(...q); uv.push(u, v); leaf.push(a, b, shade, kind); return pos.length / 3 - 1; };
  // a round limb from a to b, open at the ends
  const limb = (a, b, r0, r1, m, v0 = 0, v1 = 1, kind = 1) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), s = new THREE.Vector3(1, 0, 0.3).cross(d).normalize(), t = d.clone().cross(s), base = pos.length / 3;
    for (let i = 0; i <= m; i++) { const w = (i / m) * TAU, c = Math.cos(w), e = Math.sin(w), x = s.x * c + t.x * e, y = s.y * c + t.y * e, z = s.z * c + t.z * e;
      for (const [p, r, v] of [[a, r0, v0], [b, r1, v1]]) vert([p[0] + x * r, p[1] + y * r, p[2] + z * r], [x, y * 0.8 + 0.2, z], ...cellUv(BARK, i / m, v), 0, 0, 1, kind); }
    for (let i = 0; i < m; i++) { const q = base + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  };
  if (culms) for (const [x0, z0, x1, y1, z1] of culms) { const m = [x0 + (x1 - x0) * 0.3, y1 * 0.62, z0 + (z1 - z0) * 0.3]; limb([x0, -0.2, z0], m, 0.1, 0.08, 3, 0, 1, 0.6); limb(m, [x1, y1, z1], 0.08, 0.03, 3, 0, 1, 0.6); }
  if (trunk) {
    const W0 = bare ? 0.6 : 1, W1 = bare ? 0.6 : 0.75, [r, fork] = trunk, top = [mx * 0.25, fork, mz * 0.25];
    if (n > 30) { limb([0, -0.2, 0], [0, 0.9, 0], r * 1.7, r, sides, 0, 0.2, W0); limb([0, 0.9, 0], top, r, r * 0.68, sides, 0.2, 1, W0); } else limb([0, -0.2, 0], top, r * 1.35, r * 0.68, sides, 0, 1, W0);
    // (to the groups farthest apart, the highest first)
    const up = L.slice(0, Math.max(limbs * 2, 8)).filter((c) => c[1] > fork + tall * 0.12).sort((a, b) => b[1] - a[1]).slice(0, limbs);
    up.forEach((c, i) => limb([top[0], fork - 0.25 - i * 0.12, top[2]], [c[0], c[1], c[2]], r * (0.55 - i * 0.05), r * 0.1, 3, 0, 1, W1));
    const low = all.slice(0, 44).filter((c) => Math.hypot(c[0], c[2]) > wide * 0.35).sort((a, b) => a[1] - b[1]);
    for (let i = 0; i < roots && i < low.length; i++) { const c = low[i], x = c[0] * A2(R, 0.75, 0.95), z = c[2] * A2(R, 0.75, 0.95); limb([x + A2(R, -0.15, 0.15), -0.2, z], [x, c[1], z], r * 0.13, r * 0.08, 3, 0, 1, 0.75); }
  }
  if (!bare) L.forEach((c, i) => {
    const h = (c[1] - lo) / tall, d = Math.min(1, Math.hypot((c[0] - mx) / wide, (h - 0.45) * 1.5, (c[2] - mz) / wide)), q = new THREE.Vector3((c[0] - mx) / wide, (h - 0.38) * 1.7 * flat, (c[2] - mz) / wide).normalize();
    // the light on it: the top and the outside bright, the underside and the inside of the crown dark
    const shade = (0.58 + 0.42 * h) * (0.66 + 0.34 * d) * A2(R, 0.9, 1.12), s = c[3] * k * A2(R, 0.92, 1.1), a = out ? 0 : R() * TAU, ca = Math.cos(a) * s, sa = Math.sin(a) * s, cell = cells[i % cells.length], m = !out && R() < 0.5 ? 1 : 0, b = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const x = u * 2 - 1, y = v * 2 - 1; vert([c[0], c[1], c[2]], [q.x, q.y, q.z], ...cellUv(cell, m ? 1 - u : u, v), x * ca - y * sa, x * sa + y * ca, shade, out ? -1 : 0); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  // (0.4: it stands where it is, no picture that turns to the camera; both sides of it have a leaf)
  if (fronds) { const top = trunk[1]; for (const [turn, up, len, roll, fold] of fronds) { const c = Math.cos(turn), e = Math.sin(turn), M = fold ? 3 : 2, R0 = [], half = 0.92; let x = 0.12, y = top - 0.12, a = up;
    for (let i = 0; i <= M; i++) { const t = i / M, low = Math.cos(a) * 0.32 * fold, sh = (0.62 + 0.38 * Math.max(0, Math.sin(up))) * (0.8 + 0.25 * t), P = (w, h) => [c * x - e * w, y + h + w * roll, e * x + c * w], N = (w) => new THREE.Vector3(-Math.sin(a) * c - e * w * 0.5, Math.cos(a) + 0.35, -Math.sin(a) * e + c * w * 0.5).normalize().toArray(), one = [];
      for (const w of fold ? [-1, 0, 1] : [-1, 1]) one.push(vert(P(w * half, w ? -low : 0), N(w), ...cellUv(FAN, 0.5 + w * 0.5, t), 0, 0, sh, 0.4)); R0.push(one); const step = len / M; a -= 0.62 + 0.28 * (up > 0.6); x += Math.cos(a + 0.3) * step; y += Math.sin(a + 0.3) * step; }
    for (let i = 0; i < M; i++) for (let q = 0; q < R0[0].length - 1; q++) { const A = R0[i][q], B = R0[i][q + 1], C = R0[i + 1][q + 1], D = R0[i + 1][q]; idx.push(A, B, C, A, C, D, A, C, B, A, D, C); } } }
  const g = new THREE.BufferGeometry();
  for (const [name, a, w] of [['position', pos, 3], ['normal', nrm, 3], ['uv', uv, 2], ['leaf', leaf, 4]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), w));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); g.computeBoundingSphere(); g.userData.pad = fronds ? 0.3 : Math.max(...L.map((c) => c[3])) * k * 1.3; g.boundingSphere.radius += g.userData.pad;
  return g;
}
const A2 = (R, a, b) => a + (b - a) * R();

// the groups of a model with the size of their pictures; [narrower, taller] for a tree drawn from another's shape
const spread = (k, size, sx = 1, sy = 1) => groups(k).map(([x, y, z, r]) => [x * sx, y * sy, z * sx, (r * 1.1 + size) * Math.sqrt(sx * sy)]);
// a thorn tree (khejri, babul): a crooked trunk, a flat open umbrella of fine leaves
function thornLeaves() { const R = rand(77), o = []; for (let i = 0; i < 40; i++) { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 40) * 4.3; o.push([Math.cos(a) * r, 5.6 + (1 - (r / 4.3) ** 2) * 1.2 + A2(R, -0.7, 0.35), Math.sin(a) * r, A2(R, 1.05, 1.45)]); } return shuffle(o, R); }
// a palm (the date and the coconut palm): a tall thin trunk, at its top a tuft of long fronds, the young ones up, the old ones hanging.  (It was a ball of fans on a stick.)
function palmLeaves() { return [[0, 11.4, 0, 1], [2.9, 12.6, 0, 1], [-2.9, 10.2, 0, 1], [0, 13.6, 2.9, 1]]; }
function palmFronds(n, fold) { return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return [i * 2.39996, 1.25 - 1.75 * t, 4.3 - 0.9 * Math.abs(t - 0.45), 0.22 * Math.sin(i * 4.1), fold ? 1 : 0]; }); }
// a hill pine: boughs in rounds, shorter toward the top
function pineLeaves() { const o = []; for (let i = 0; i < 46; i++) { const t = i / 45, r = 0.35 + (1 - t) * 2.7, a = i * 2.39996; o.push([Math.cos(a) * r * 0.62, 3.6 + t * 9.6, Math.sin(a) * r * 0.62, 0.75 + (1 - t) * 1.25]); } return even(o); }
// a dead or burnt tree: where its bare limbs end
function deadLimbs() { return [[2.6, 8.6, 0.6, 1], [-1.9, 10.4, 1.2, 1], [0.5, 12, -0.7, 1], [-2.7, 7.4, -1.1, 1], [1.2, 9.6, -2.2, 1], [-0.6, 8, 2.5, 1], [2.1, 11, -0.5, 1], [-1.1, 6.6, -2.4, 1]]; }
// a clump of bamboo: a dozen canes that lean out and hang over, thin leaves on their upper half
function bamboo() { const R = rand(91), culms = [], leaves = []; for (let i = 0; i < 12; i++) { const a = i * 2.39996 + A2(R, -0.3, 0.3), h = A2(R, 9, 13), o = A2(R, 1.6, 3.7), r = A2(R, 0.15, 0.75), c = Math.cos(a), s = Math.sin(a); culms.push([c * r, s * r, c * o, h, s * o]); for (const t of [0.5, 0.68, 0.85, 1]) { const q = t < 0.62 ? t / 0.62 * 0.3 : 0.3 + (t - 0.62) / 0.38 * 0.7; leaves.push([c * (r + (o - r) * q) + A2(R, -0.3, 0.3), h * t - (t === 1 ? 0.5 : 0), s * (r + (o - r) * q) + A2(R, -0.3, 0.3), 1.15 - t * 0.35]); } } return { culms, leaves: even(leaves) }; }
// a mango: a round dome of dark leaves, close and low, on a short trunk
function mangoLeaves() { const o = []; for (let i = 0; i < 44; i++) { const y = 1 - (i + 0.5) / 44 * 1.62, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, k = 0.86 + 0.14 * Math.sin(i * 3.7); o.push([Math.cos(a) * r * 5.3 * k, 6.9 + y * 4 * k, Math.sin(a) * r * 5.3 * k, 1.55]); } return even(o); }
// (any first part of the list is spread over the whole of it)
function even(o) { return o.map((c, i) => [(i * 0.61803) % 1, c]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
function shuffle(o, R) { for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }

// a town's tree k (world.js TREE_MODELS); far: about half the sprays, larger
const TOWN = [[0.42, 4.6, [NEEM, NEEM2]], [0.45, 3.6, [BROAD]], [0.26, 3.6, [NEEM, NEEM2]], [0.27, 3.8, [BROAD]], [0.38, 4.2, [NEEM, NEEM2]], [0.3, 3.2, [NEEM, NEEM2]], [0.15, 2.4, [NEEM2, NEEM]], null];
export function townTree(k, far = false) {
  const T = TOWN[k], n = far ? 22 : 44;
  if (!T) return build({ leaves: spread(7, 0.4), n: far ? 12 : 26, cells: [BROAD, THORN, BROAD], trunk: null, seed: 60 });
  return build({ leaves: spread(k, k === 6 ? 0.36 : k === 0 || k === 4 ? 0.62 : 0.52), n, cells: T[2], trunk: [T[0], T[1]], limbs: far ? 3 : 5, seed: 20 + k, roots: k === 1 ? (far ? 3 : 7) : 0 });
}
// the open land's kinds (land/build.js buildTrees): 0 big neem, 1 banyan, 2 neem, 3 small neem, 4 bush, 5 pine, 6 sal,
// 7 fan palm, 8 thorn tree, 9 a dead trunk, 10 bamboo, 11 mango (the regions' own: land/region_look.js).  WIDE: how much wider and taller than the town's model a kind stands (the near model too).
export const LAND_KINDS = 12, WIDE = [[1, 1], [1.22, 1], [1, 1], [1, 1], [1, 1], [1, 1], [0.98, 1.5], [1, 1], [1, 1], [1, 1], [1, 1], [1, 1]];
export function landTree(k, far = false) {
  const n = far ? 22 : 44, limbs = far ? 3 : 5;
  switch (k) {
    case 0: return townTree(0, far);
    case 1: return build({ leaves: spread(1, 0.52, ...WIDE[1]), n, cells: [BROAD], trunk: [0.55, 3.6], limbs, seed: 21, roots: far ? 3 : 7 });
    case 2: return townTree(4, far);
    case 3: return townTree(6, far);
    case 4: return townTree(7, far);
    case 5: return build({ leaves: pineLeaves(), n: far ? 24 : 46, cells: [NEEDLE], trunk: [0.3, 12.5], limbs: 0, seed: 31, out: true, flat: 0.5 });
    case 6: return build({ leaves: spread(2, 0.45, ...WIDE[6]), n, cells: [SAL], trunk: [0.24, 5.6], limbs, seed: 32 });
    case 7: return build({ leaves: palmLeaves(), n: 0, cells: [FAN], trunk: [0.2, 11.6], limbs: 0, seed: 33, fronds: palmFronds(far ? 9 : 14, !far) });
    case 9: return build({ leaves: deadLimbs(), n: 8, cells: [BARK], trunk: [0.36, 4.6], limbs: far ? 5 : 7, seed: 35, bare: true });
    case 10: { const B = bamboo(); return build({ leaves: B.leaves, n: far ? 22 : 48, cells: [SAL, NEEM], trunk: null, culms: far ? B.culms.filter((_, i) => !(i % 2)) : B.culms, seed: 36 }); }
    case 11: return build({ leaves: mangoLeaves(), n, cells: [BROAD, SAL], trunk: [0.5, 3.6], limbs, seed: 37 });
    default: return build({ leaves: thornLeaves(), n: far ? 20 : 40, cells: [THORN], trunk: [0.22, 3.2], limbs, seed: 34 });
  }
}

// ---------------------------------------------------------------- the material
// `leaf`: a spray's corner from its middle (x, y as the camera sees it), its light, and what it is: 1 the trunk, 0.75 a
// limb or a hanging root, 0 a spray, -1 a spray that points away from the crown's middle (palm, pine).  An instance
// colour below 0: not drawn (a low crown the camera has to see past).
const BARK_COLOUR = 'vec3(0.105, 0.075, 0.052)';
export const TREE_MAT = new THREE.MeshStandardMaterial({ map: SHEET && SHEET.t, alphaTest: CUT, roughness: 0.92 }); TREE_MAT.defines = { ...TREE_MAT.defines, FAR_KEEP: 1, FAR_SHRINK: '' };          // (on a hill: out of the haze with it, phone.js)
const corner = (lit) => /* glsl */`#include <project_vertex>
      {
        float leafK = 1.0;
        #ifdef USE_BATCHING
        leafK = length(batchingMatrix[1].xyz);
        #elif defined(USE_INSTANCING)
        leafK = length(instanceMatrix[1].xyz);
        #endif
        #if ${lit ? 1 : 0} && (defined(USE_INSTANCING_COLOR) || defined(USE_BATCHING_COLOR))
        if (vColor.r < 0.0) { leafK = 0.0; mvPosition.xyz = vec3(0.0, 0.0, 1.0); }
        #endif
        if (leaf.w < 0.5) {
          vec2 lo = leaf.xy, ln = ${lit ? 'vNormal.xy' : 'vec2(0.0)'}; if (leaf.w < -0.5) { ln = normalize(ln + vec2(0.0, 0.02)); lo = vec2(ln.y * lo.x + ln.x * lo.y, ln.y * lo.y - ln.x * lo.x); }
          mvPosition.xy += lo * leafK;
          ${lit ? `// (each spray rounded a little by itself, and turned up and to the eye: the shaded side has the light that comes
          // through the leaves)
          vNormal = normalize(vNormal + vec3(lo * 0.3, 0.3) + 0.45 * normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));` : ''}
        }
        gl_Position = projectionMatrix * mvPosition;
      }`;
// (the sheet's smaller copies lose their thin leaves: made up for, so a crown keeps its fullness far away)
const FULL = (uv) => /* glsl */`{ vec2 lx = dFdx(${uv}) * vec2(${W}.0, ${H}.0), ly = dFdy(${uv}) * vec2(${W}.0, ${H}.0); diffuseColor.a *= 1.0 + 0.22 * max(0.0, 0.5 * log2(max(max(dot(lx, lx), dot(ly, ly)), 1e-6))); }`;
TREE_MAT.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 leaf;\nvarying vec2 vLeaf;')
    .replace('#include <project_vertex>', 'vLeaf = leaf.zw;\n' + corner(true));
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLeaf;')
    .replace('#include <map_fragment>', `vec4 lt = texture2D(map, vMapUv); diffuseColor.a = lt.a; ${FULL('vMapUv')}`)
    .replace('#include <color_fragment>', `if (vLeaf.y > 0.5) { diffuseColor.rgb = ${BARK_COLOUR} * (0.45 + lt.r); diffuseColor.a = 1.0;
        #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR) || defined(USE_BATCHING_COLOR)
        if (vLeaf.y < 0.7) diffuseColor.rgb = vColor * (0.38 + 0.8 * lt.r);          // (dead wood, green canes)
        #endif
      }
      else {
        vec3 lc = vec3(0.08);
        #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR) || defined(USE_BATCHING_COLOR)
        lc = vColor;
        #endif
        lc = mix(lc, lc * vec3(1.22, 1.08, 0.72), smoothstep(0.75, 1.0, vLeaf.x * lt.g)); diffuseColor.rgb = lc * lt.rgb * (1.95 * vLeaf.x);
      }`);
  farCalm(sh, { leaf: 'vLeaf.y < 0.5', normal: 'if ( farK > 0.0 && vLeaf.y < 0.5 ) normal = normalize( mix( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz + vec3( 0.0, 0.0, 0.35 ) ), 0.7 * farK ) );' });
};
TREE_MAT.customProgramCacheKey = () => 'trees';
leafLight(TREE_MAT);
sightCut(TREE_MAT, 'vLeaf.y < 0.5');                          // the follow camera sees through a crown between it and the hero
// their shadow: the sprays turned to the sun
const TREE_SHADOW = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: SHEET && SHEET.t, alphaTest: CUT });
TREE_SHADOW.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 leaf;').replace('#include <project_vertex>', corner(false)); };
TREE_SHADOW.customProgramCacheKey = () => 'trees-shadow';

// many trees of several shapes in one draw, each left out while it is not in view
export function treeBatch(count, geos, name) {
  let v = 0, i = 0; for (const g of geos) { v += g.attributes.position.count; i += g.index.count; }
  const b = new THREE.BatchedMesh(count, v, i, TREE_MAT); b.name = name; b.sortObjects = false; b.frustumCulled = false; b.customDepthMaterial = TREE_SHADOW;
  b.userData.ids = geos.map((g) => { const id = b.addGeometry(g), s = b.getBoundingSphereAt(id, new THREE.Sphere()); if (s) b._bounds[id].sphere.radius = s.radius + g.userData.pad; return id; });
  return b;
}

// The far pictures of the land's trees (land/flora.js atlas): the same crowns, painted flat, on a canvas x at (cx, floor)
// with `px` points a metre
// (`g`: the shape; mirrored so that the picture's first row is the floor)
export function farSheet() {
  const N = 128, cv = document.createElement('canvas'); cv.width = N * FAR_CELLS; cv.height = N;
  const x = cv.getContext('2d', { willReadFrequently: true });
  for (let k = 0; k < LAND_KINDS; k++) { const px = N / FAR_SIZE[k]; x.save(); x.beginPath(); x.rect(k * N + 1, 1, N - 2, N - 2); x.clip(); x.translate(0, N); x.scale(1, -1); paintTree(x, k, k * N + N / 2, N, px); x.restore(); }
  const D = x.getImageData(0, 0, cv.width, N).data; for (let i = 0; i < D.length; i += 4) if (D[i + 3] < 12) { D[i] = 150; D[i + 1] = 152; D[i + 2] = 118; }
  const t = new THREE.DataTexture(new Uint8Array(D.buffer), cv.width, N); t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return t;
}
// metres across (and high) of each far picture
export const FAR_CELLS = 12, FAR_SIZE = [16, 18, 14, 9, 6, 15, 18, 16, 12, 13, 14, 15];
// the hanging roots of the near model of the banyan, for its trunk's mesh (world.js NearTrees): where the far one has them
export function withRoots(trunk) {
  const r = build({ leaves: spread(1, 0.52), n: 44, cells: [BROAD], trunk: [0.55, 3.6], limbs: 0, seed: 21, roots: 7 }), l = r.attributes.leaf, I = r.index.array, keep = []; for (let i = 0; i < I.length; i += 3) if (l.getW(I[i]) === 0.75) keep.push(I[i], I[i + 1], I[i + 2]);
  const plain = (g) => { const o = new THREE.BufferGeometry(); for (const [k, w] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = g.attributes[k], f = new Float32Array(a.count * w); for (let i = 0; i < a.count; i++) for (let c = 0; c < w; c++) f[i * w + c] = a.getComponent(i, c); o.setAttribute(k, new THREE.BufferAttribute(f, w)); } o.setIndex([...(g.index.array)]); return o; };
  r.setIndex(keep); return mergeGeometries([plain(trunk), plain(r)]);
}
export function paintTree(x, s, cx, floor, px) {
  if (!SHEET) return;
  const g = landTree(s, false), p = g.attributes.position, l = g.attributes.leaf, u = g.attributes.uv, n = p.count;
  x.save();
  // the trunk and limbs: each round's outline as lines
  const I = g.index.array; x.fillStyle = 'rgb(116,96,78)';
  for (let i = 0; i < I.length; i += 3) if (l.getW(I[i]) > 0.5) { x.beginPath(); for (let k = 0; k < 3; k++) x.lineTo(cx + p.getX(I[i + k]) * px, floor - p.getY(I[i + k]) * px); x.closePath(); x.fill(); }
  // (a palm's fronds: their rib and the blades that hang from it)
  if (s === 7) { x.lineWidth = Math.max(0.7, px * 0.09); for (let i = I.findIndex((k) => l.getW(k) < 0.5); i < I.length; i += 12) { const A = I[i], B = I[i + 1], C = I[i + 2], D = I[i + 5], r = Math.abs(u.getX(A) % 0.25 - 0.125) < 0.02 ? [A, D, B, C] : [B, C, A, D], X = (k) => cx + p.getX(k) * px, Y = (k) => floor - p.getY(k) * px, sh = Math.min(1.1, l.getZ(A) * 1.2) * 190 | 0; x.strokeStyle = `rgb(${sh},${sh},${sh * 0.8 | 0})`;
    x.beginPath(); for (let q = 0; q < 5; q++) { const f = (q + 0.5) / 5, e = Math.min(1, f + 0.3), w = 0.35 + 0.6 * Math.sin(Math.PI * Math.min(1, 0.15 + (u.getY(r[0]) * 2 % 1 + f / 3) * 0.8)); const ax = X(r[0]) + (X(r[1]) - X(r[0])) * f, ay = Y(r[0]) + (Y(r[1]) - Y(r[0])) * f, bx = X(r[2]) + (X(r[3]) - X(r[2])) * e, by = Y(r[2]) + (Y(r[3]) - Y(r[2])) * e; x.moveTo(ax, ay); x.lineTo(ax + (bx - ax) * w, ay + (by - ay) * w); } x.stroke(); } x.restore(); return; }
  const cards = []; for (let i = 0; i < n; i++) if (l.getW(i) < 0.5) { cards.push(i); i += 3; }
  cards.sort((a, b) => p.getZ(a) - p.getZ(b));
  const tmp = document.createElement('canvas'); tmp.width = tmp.height = 64; const t = tmp.getContext('2d');
  for (const i of cards) {
    const c = Math.floor(Math.min(u.getX(i), u.getX(i + 1)) * 4) + Math.floor(u.getY(i) * 2) * 4, half = Math.hypot(l.getX(i), l.getY(i)) / Math.SQRT2 * px, li = Math.round(Math.min(1.25, l.getZ(i) * 1.25) * 200);
    t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, 64, 64); t.drawImage(SHEET.cv, (c % 4) * S, (c >> 2) * S, S, S, 0, 0, 64, 64); t.globalCompositeOperation = 'multiply'; t.fillStyle = `rgb(${li},${li},${li})`; t.fillRect(0, 0, 64, 64); t.globalCompositeOperation = 'destination-in'; t.drawImage(SHEET.cv, (c % 4) * S, (c >> 2) * S, S, S, 0, 0, 64, 64);
    let a = Math.atan2(l.getY(i + 1) - l.getY(i), l.getX(i + 1) - l.getX(i)); if (l.getW(i) < -0.5) a = -Math.atan2(g.attributes.normal.getX(i), g.attributes.normal.getY(i));
    x.save(); x.translate(cx + p.getX(i) * px, floor - p.getY(i) * px); x.scale(1, -1); x.rotate(a); x.drawImage(tmp, -half, -half, half * 2, half * 2); x.restore();
  }
  x.restore();
}
