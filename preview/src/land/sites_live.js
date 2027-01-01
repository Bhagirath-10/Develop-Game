// The roadside scenes near the hero (sites.js: where; sites_kit.js: what; sites_folk.js: who).  One is made at a time, in small steps, while it is
// still far; it comes out of the haze slowly, never at once; it stops him where it is solid; one button does what there is to do.
// A scene is one mesh (its things, people and animals; the people move in the shader) and, where something burns, one of fire and smoke.
import * as THREE from 'three';
import { sitesNear, sitePoint, KINDS } from './sites.js';
import { SCENES, Scene, HOME, HOME_TOO } from './sites_kit.js';
import { figure, beast, bodyOf, folkKept } from './sites_folk.js';
import { SITE_DO, sw, landName } from './sites_words.js';
import { PLACE_HI } from './words.js';
import { plainMat } from '../game/prop_plain.js';
import { makeFire } from '../game/big_scenes.js';
import { stuffMat } from '../render/room_look.js';
import { burns } from '../render/burning.js';
import { gaps, span } from '../render/perf.js';
import { RQ } from '../render/quality.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), PI = Math.PI;
// how far off they are made, shown and given back (m): a good phone or a computer, one step lower, the weakest
const FAR = [[260, 200, 330], [215, 160, 280], [170, 125, 230]];
// a person and an animal of a scene (triangles, at most)
const FOLK = [900, 560, 380], HERD = [1, 0.7, 0.55];
const step = () => (RQ.lite ? 2 : RQ.low ? 1 : 0);

// the colours of the border flags: whose land it is (game/world/kingdoms.json regions, primary colour; test_sites compares them)
export const OWNER = { hastinapura: 'kuru', kuru_hunting_forest: 'kuru', kurujangala: 'kuru', kurukshetra: 'kuru', varanavata: 'kuru', doab_villages: 'kuru', sarasvati_banks: 'kuru', dvaita: 'kuru', kamyaka: 'kuru', panchala_south: 'panchala', panchala_terai: 'panchala', matsya: 'matsya', matsya_hills: 'matsya', anarta: 'vrishni', surasena: 'vrishni', magadha: 'magadha', gandhara: 'gandhara', trigarta_hills: 'trigarta', nishada_forest: 'nishada', charmanvati_ravines: 'nishada', hidimba_forest: 'rakshasa', gangadvara: 'sages', himavat_foothills: 'sages' };
// (three lands change hands in the story)
export const ownerOf = (id, ch) => (id === 'north_panchala' ? (ch < 3 ? 'panchala' : 'kuru') : id === 'indraprastha' ? ((ch >= 6 && ch <= 10) || ch >= 18 ? 'indraprastha' : 'kuru') : id === 'khandava' ? (ch < 6 ? 'naga' : ch <= 10 || ch >= 18 ? 'indraprastha' : 'kuru') : OWNER[id] || null);
export const FLAG = { kuru: 0x9e141f, indraprastha: 0xf0ebdb, panchala: 0xed8c21, matsya: 0x5c9438, vrishni: 0xebc726, magadha: 0x21296b, gandhara: 0x6b4729, trigarta: 0x737378, nishada: 0x8c6e4d, rakshasa: 0x141417, naga: 0x1a6b6b, sages: 0xed8c21 };

// ---------------------------------------------------------------- the look: the plain things' own material, its corners carried from one moment to the other
const TIME = { value: 0 };
function siteMat() {
  const m = stuffMat(plainMat.clone()), u = { uSiteT: TIME, uSiteShow: { value: 0 }, uSiteDay: { value: 1 } }; m.name = 'site'; m.userData.u = u; m.side = THREE.FrontSide;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 sway;\nattribute vec4 beat;\nuniform float uSiteT, uSiteDay;\nvarying vec3 vSiteP;')
      // (the colours are kept as their roots, eight bits each; the fourth: how solid it is there, and who goes home fades with the evening)
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= vColor.rgb; vColor.a *= mix( 1.0, uSiteDay, beat.w );')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSiteP = position;\n{ float k = 0.5 - 0.5 * cos( 6.2832 * ( uSiteT * beat.y * 2.0 + beat.x ) ); transformed += sway.xyz * 32.0 * ( k * k * ( 3.0 - 2.0 * k ) ); }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSiteShow;\nvarying vec3 vSiteP;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ( vColor.a * uSiteShow < 0.995 ) {\n  float d = fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) );\n  if ( d >= uSiteShow ) discard;\n'
        // (a mark's edge wears away in grains and crumbs of the ground, not in the dots of the screen)
        + '  vec3 q = vSiteP * 9.0; float n = 0.5 + 0.25 * sin( q.x + 2.0 * sin( q.z * 0.61 ) ) * sin( q.z * 1.17 + 1.7 * sin( q.x * 0.53 ) ) + 0.25 * sin( q.x * 3.3 + q.y * 5.0 + sin( q.z * 2.9 ) ) * sin( q.z * 3.7 - q.y * 4.0 );\n  if ( n * 0.7 + d * 0.3 >= vColor.a ) discard;\n}');
  };
  m.customProgramCacheKey = () => 'road-site'; return m;
}
const q8 = (v) => Math.max(-127, Math.min(127, Math.round(v * 127))), sw16 = (m) => Math.max(-32767, Math.min(32767, Math.round(m / 32 * 32767))), c8 = (v) => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255)));

// ---------------------------------------------------------------- what is held: it goes with the hand (or the head) from the one moment to the other
// -> [{ g (geometry round the place it is held at), col, at: [first, second] (figure space), q: [first, second] }]
function held(what, f) {
  if (!what || !f.hands.R[0]) return []; const R = f.hands.R, L = f.hands.L[0] ? f.hands.L : R, H = f.head[0] ? f.head : [V(0, 1.5, 0), V(0, 1.5, 0)], out = [], I = new THREE.Quaternion();
  const put = (g, col, at, q = [I, I]) => out.push({ g, col, at, q }), way = (k, up, on) => { const d = f.arms.R[k] ? R[k].clone().sub(f.arms.R[k]).normalize() : V(0, 0, 1); return new THREE.Quaternion().setFromUnitVectors(UP, d.multiplyScalar(on).addScaledVector(UP, up).normalize()); }, both = (up, on) => [way(0, up, on), way(1, up, on)], cyl = (a, b, h, y = 0, n = 5) => new THREE.CylinderGeometry(b, a, h, n).translate(0, y + h / 2, 0);
  const mid = [0, 1].map((k) => R[k].clone().add(L[k]).multiplyScalar(0.5)), stand = (h, r, col) => { put(cyl(r, r * 0.85, h), col, R.map((p) => V(p.x, 0, p.z))); };
  if (what === 'headpot') { put(new THREE.LatheGeometry([[0.02, 0], [0.13, 0.03], [0.19, 0.14], [0.15, 0.25], [0.09, 0.29], [0.13, 0.34]].map(([x, y]) => new THREE.Vector2(x, y)), 9), 0x9a5b3a, H.map((p) => V(p.x, p.y + 0.2, p.z))); put(new THREE.TorusGeometry(0.1, 0.035, 4, 8).rotateX(PI / 2), 0xb09468, H.map((p) => V(p.x, p.y + 0.2, p.z))); }
  else if (what === 'spear') { stand(2.15, 0.02, 0x9a7a52); put(new THREE.ConeGeometry(0.045, 0.28, 4), 0x5c5a58, R.map((p) => V(p.x, 2.27, p.z))); }
  else if (what === 'staff') stand(1.65, 0.022, 0x6b4a2c); else if (what === 'pole') stand(3.1, 0.026, 0x9a7a52);
  else if (what === 'hammer' || what === 'axe') { const q = both(0.75, 0.6), t = what === 'axe' ? 0.6 : 0.38; put(cyl(0.02, 0.018, t + 0.1, -0.1), 0x6b4a2c, R, q); put(what === 'axe' ? new THREE.BoxGeometry(0.05, 0.13, 0.24).translate(0, t, 0.07) : new THREE.BoxGeometry(0.09, 0.09, 0.2).translate(0, t, 0), 0x5c5a58, R, q); }
  else if (what === 'torch') { const q = both(1, 0.35); put(cyl(0.022, 0.03, 0.7, -0.15), 0x4a321e, R, q); put(cyl(0.05, 0.06, 0.16, 0.5, 6), 0x2b2622, R, q); }
  else if (what === 'fork') { const q = both(-0.15, 1); put(cyl(0.02, 0.018, 1.7, -0.7), 0x9a7a52, R, q); for (const s of [-0.1, 0, 0.1]) put(cyl(0.014, 0.008, 0.36, 0.98, 3).translate(s, 0, 0), 0x9a7a52, R, q); put(new THREE.BoxGeometry(0.24, 0.03, 0.03).translate(0, 1.0, 0), 0x9a7a52, R, q); }
  else if (what === 'sickle') { const q = both(0.1, 1); put(cyl(0.02, 0.02, 0.16, -0.04), 0x6b4a2c, R, q); put(new THREE.TorusGeometry(0.16, 0.014, 3, 7, PI).rotateZ(PI / 2).translate(0.0, 0.26, 0), 0x77746f, R, q); }
  else if (what === 'flute') { const q = [0, 1].map((k) => new THREE.Quaternion().setFromUnitVectors(UP, R[k].clone().sub(H[k]).setY(0.02).normalize())); put(cyl(0.013, 0.013, 0.46, -0.08), 0xb8954e, H.map((p, k) => V(p.x, Math.max(R[k].y, L[k].y) + 0.02, p.z + 0.13)), q); }
  else if (what === 'stick') put(cyl(0.012, 0.01, 0.8, -0.05, 4), 0x6b4a2c, R, both(0.1, 1));
  else if (what === 'log') put(new THREE.CylinderGeometry(0.12, 0.13, 1.7, 7).rotateX(PI / 2), 0x5d4630, H.map((p) => V(p.x - 0.23, p.y - 0.12, p.z)));
  else if (what === 'basket' || what === 'tray') { put(new THREE.CylinderGeometry(what === 'tray' ? 0.3 : 0.25, 0.17, what === 'tray' ? 0.08 : 0.2, 9), 0xa07c48, mid.map((p) => V(p.x, p.y + 0.06, p.z + 0.08))); put(new THREE.CylinderGeometry(what === 'tray' ? 0.25 : 0.2, 0.2, 0.05, 8), what === 'tray' ? 0xd2b15e : 0xc98a1e, mid.map((p) => V(p.x, p.y + 0.14, p.z + 0.08))); }
  else if (what === 'wet') put(new THREE.CylinderGeometry(0.07, 0.05, 0.75, 6), 0x2c3f78, mid.map((p) => V(p.x, p.y - 0.22, p.z + 0.03)));
  return out;
}

// all of a scene as one geometry.  ground(x, z): the height there over the middle's
export async function bake(S, folk, herd, ground, gap) {
  const N = { v: 0, i: 0 }, geos = S.P, extra = [];
  for (const [i, f] of folk.entries()) if (f) for (const h of held(S.folk[i].held, f)) { const g = h.g.index ? h.g.toNonIndexed() : h.g; extra.push({ ...h, g, i }); N.v += g.attributes.position.count; N.i += g.attributes.position.count; }
  for (const p of geos) { N.v += p.g.attributes.position.count; N.i += p.g.attributes.position.count; } for (const f of [...folk, ...herd]) if (f) { N.v += f.p.length / 3; N.i += f.i.length; }
  const pos = new Float32Array(N.v * 3), nrm = new Int8Array(N.v * 4), col = new Uint8Array(N.v * 4).fill(255), stf = new Int16Array(N.v * 4), swy = new Int16Array(N.v * 4), bt = new Uint8Array(N.v * 4), ix = N.v > 65535 ? new Uint32Array(N.i) : new Uint16Array(N.i); let v = 0, k = 0;
  let home = 0; const beat = (ph, s) => { bt[v * 4 + 3] = home; bt[v * 4] = Math.round((((ph % 1) + 1) % 1) * 255); bt[v * 4 + 1] = Math.max(1, Math.min(255, Math.round(255 / s / 2))); };
  for (const p of geos) {
    const a = p.g.attributes, P = a.position, n = P.count, up = p.drape ? 0 : ground(p.ax, p.az), w = p.wind;
    for (let i = 0; i < n; i++, v++) {
      let x = P.getX(i), y = P.getY(i), z = P.getZ(i), dx = 0, dy = 0, dz = 0, ph = p.ph;
      if (w === 'flag') { const t = Math.min(1, Math.hypot(x - p.ax, z - p.az) / 1.5); dx = -(z - p.az) * 0.45 * t; dz = (x - p.ax) * 0.45 * t; dy = 0.12 * t; ph -= t * 0.45; }
      else if (Array.isArray(w)) { const t = Math.max(0, Math.min(1.3, (w[0] - y) / w[1])), s = w[2] * t * Math.sqrt(t); dz = s; dx = s * 0.35; ph -= x * 0.05 + t * 0.12; }
      else if (w) { const Y = y - w.y, Z = z - w.z, c = Math.cos(w.a), q = Math.sin(w.a); dy = 0; dz = -2 * Y * q; y = w.y + Y * c + Z * q; z = w.z + Z * c + Y * q; dy = -2 * Z * q; }
      if (Array.isArray(w) || w === 'flag') { x -= dx / 2; y -= dy / 2; z -= dz / 2; }
      const g = p.drape ? ground(x, z) : up; pos[v * 3] = x; pos[v * 3 + 1] = y + g; pos[v * 3 + 2] = z; nrm[v * 4] = q8(a.normal.getX(i)); nrm[v * 4 + 1] = q8(a.normal.getY(i)); nrm[v * 4 + 2] = q8(a.normal.getZ(i));
      col[v * 4] = c8(a.color.getX(i)); col[v * 4 + 1] = c8(a.color.getY(i)); col[v * 4 + 2] = c8(a.color.getZ(i)); if (a.soft) col[v * 4 + 3] = Math.round(a.soft.getX(i) * 255); if (a.stuff) for (let q = 0; q < 4; q++) stf[v * 4 + q] = a.stuff.array[i * 4 + q]; swy[v * 4] = sw16(dx); swy[v * 4 + 1] = sw16(dy); swy[v * 4 + 2] = sw16(dz); beat(ph, p.s); ix[k++] = v;
    } await gap();
  }
  const body = async (f, o, ph) => {
    if (!f) return; const c = Math.cos(o.yaw) * o.s, s = Math.sin(o.yaw) * o.s, up = ground(o.ax ?? o.x, o.az ?? o.z) + (o.y || 0), v0 = v, w = o.swing; for (let i = 0; i < f.p.length; i += 3, v++) {
      let A = [f.p[i], f.p[i + 1] * o.s, f.p[i + 2]], B = [A[0] + f.d[i], A[1] + f.d[i + 1] * o.s, A[2] + f.d[i + 2]]; const turn = (q) => [o.x + q[0] * c + q[2] * s, q[1] + (o.y || 0), o.z - q[0] * s + q[2] * c]; A = turn(A); B = turn(B);
      if (w) { const go = (q, a) => { const Y = q[1] - w.y, Z = q[2] - w.z, C = Math.cos(a), Q = Math.sin(a); return [q[0], w.y + Y * C + Z * Q, w.z + Z * C - Y * Q]; }; A = go(A, -w.a); B = go(B, w.a); }
      pos[v * 3] = A[0]; pos[v * 3 + 1] = A[1] + up - (o.y || 0); pos[v * 3 + 2] = A[2]; swy[v * 4] = sw16(B[0] - A[0]); swy[v * 4 + 1] = sw16(B[1] - A[1]); swy[v * 4 + 2] = sw16(B[2] - A[2]); beat(ph, o.per || f.s);
      const nx = f.n[i] / 127, nz = f.n[i + 2] / 127, cc = Math.cos(o.yaw), ss = Math.sin(o.yaw); nrm[v * 4] = q8(nx * cc + nz * ss); nrm[v * 4 + 1] = f.n[i + 1]; nrm[v * 4 + 2] = q8(-nx * ss + nz * cc); col[v * 4] = c8(f.c[i]); col[v * 4 + 1] = c8(f.c[i + 1]); col[v * 4 + 2] = c8(f.c[i + 2]);
    } for (const q of f.i) ix[k++] = v0 + q; await gap();
  };
  const phase = (i) => (S.folk[i].swing ? 0 : (i * 0.37 + S.v * 0.13) % 1);
  const goes = (i) => S.folk[i].day || HOME.has(S.kind), beastGoes = HOME_TOO.has(S.kind);
  const p0 = V(), p1 = V(), n0 = V(), C = new THREE.Color(), hold = (h) => {
    const o = S.folk[h.i], a = h.g.attributes, c = Math.cos(o.yaw), s = Math.sin(o.yaw), up = ground(o.ax ?? o.x, o.az ?? o.z) + (o.y || 0); C.set(h.col); for (let i = 0; i < a.position.count; i++, v++) {
      p0.fromBufferAttribute(a.position, i).applyQuaternion(h.q[0]).add(h.at[0]); p1.fromBufferAttribute(a.position, i).applyQuaternion(h.q[1]).add(h.at[1]).sub(p0); n0.fromBufferAttribute(a.normal, i).applyQuaternion(h.q[0]);
      pos[v * 3] = o.x + p0.x * c + p0.z * s; pos[v * 3 + 1] = p0.y + up; pos[v * 3 + 2] = o.z - p0.x * s + p0.z * c; swy[v * 4] = sw16(p1.x * c + p1.z * s); swy[v * 4 + 1] = sw16(p1.y); swy[v * 4 + 2] = sw16(-p1.x * s + p1.z * c); nrm[v * 4] = q8(n0.x * c + n0.z * s); nrm[v * 4 + 1] = q8(n0.y); nrm[v * 4 + 2] = q8(-n0.x * s + n0.z * c); col[v * 4] = c8(C.r); col[v * 4 + 1] = c8(C.g); col[v * 4 + 2] = c8(C.b); beat(phase(h.i), folk[h.i].s); ix[k++] = v;
    }
  };
  // (those who go home come last: at night the mesh ends before them)
  let stay = 0; for (const day of [0, 1]) { home = day * 255; for (const [i, f] of folk.entries()) if (+goes(i) === day) await body(f, S.folk[i], phase(i)); for (const [i, f] of herd.entries()) if (+beastGoes === day) await body(f, S.herd[i], (i * 0.29 + 0.1) % 1); for (const h of extra) if (+goes(h.i) === day) hold(h); if (!day) stay = k; }
  const g = new THREE.BufferGeometry(), set = (n, a, s, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, s, norm)); set('position', pos, 3); set('normal', nrm, 4, true); set('color', col, 4, true); set('stuff', stf, 4); set('sway', swy, 4, true); set('beat', bt, 4, true); g.setIndex(new THREE.BufferAttribute(ix, 1));
  g.computeBoundingSphere(); g.boundingSphere.radius += 1; g.userData.stay = stay; g.userData.bytes = pos.byteLength + nrm.byteLength + col.byteLength + stf.byteLength + swy.byteLength + bt.byteLength + ix.byteLength; return g;
}
// the fires and the smoke of a scene, one draw
const NIGHT = { value: 0 };          // 0 by day, 1 by night
function fireOf(S, ground, lite) {
  const F = S.fires, M = S.smokes || []; if (!F.length && !M.length) return null; const k = lite ? 0.6 : 1, big = F.filter((f) => f[3] >= 0.3), all = [];
  for (const f of F) { const h = f[3], y = f[1] + ground(f[4], f[5]), n = Math.max(2, Math.round((h < 0.3 ? 3 : 10 + h * 8) * k)), m = makeFire([[f[0], y, f[2], h * 0.32, h * 0.26, h, 1]], { flames: n, smoke: h >= 0.3 && !M.length ? Math.round(5 * k) : 0, sparks: h >= 0.4 ? Math.round(5 * k) : 0, rise: 5, glow: h >= 0.3 ? [[f[0], f[2], 1.2 + h * 2.4]] : [], seed: S.v * 13 + all.length + 3 }), a = m.geometry.attributes; for (let i = 0; i < a.how.count; i++) { if (a.how.getW(i) < 0.5) a.how.setZ(i, h < 0.3 ? h * 0.8 : 0.1 + h * 0.42); else if (a.how.getW(i) > 2.5) a.at.setY(i, ground(f[4], f[5]) + 0.1); else if (a.how.getW(i) < 1.5) a.how.setZ(i, 0.5 + h * 0.5); } all.push(m); }
  for (const s of M) { const m = makeFire([[s[0], s[1] + ground(s[6], s[7]), s[2], s[3] * 0.6, s[3] * 0.6, 0.5, 1]], { flames: 0, sparks: 0, smoke: Math.round(s[4] * 2.6 * k), rise: s[5], glow: [], seed: S.v * 7 + all.length }), a = m.geometry.attributes; for (let i = 0; i < a.how.count; i++) a.how.setZ(i, 0.6 + s[3] * 1.9); all.push(m); }
  const m = all[0], g = m.geometry; for (const n of ['at', 'how', 'more']) { const L = all.map((q) => q.geometry.attributes[n].array), a = new Float32Array(L.reduce((x, y) => x + y.length, 0)); let o = 0; for (const x of L) { a.set(x, o); o += x.length; } g.setAttribute(n, new THREE.InstancedBufferAttribute(a, n === 'how' ? 4 : 3)); } g.instanceCount = g.attributes.at.count; for (const q of all.slice(1)) { q.geometry.dispose(); q.material.dispose(); }
  // (the great fires' smoke is black as from a burning house: here it is the grey of a hearth, it begins at the fire, and by day its light lies faint on the ground)
  const M0 = m.material, V0 = M0.vertexShader, F0 = M0.fragmentShader; M0.uniforms.dark = NIGHT; M0.vertexShader = V0.replace('sqrt(life) * 0.6 + life * 0.4', 'sqrt(life) * 0.2 + life * 0.8').replace('0.6 + 1.5 * life', '0.4 + 1.7 * life');
  M0.fragmentShader = F0.replace('uniform float power, cover;', 'uniform float power, cover, dark;').replace('mix(vec3(0.07, 0.064, 0.062), vec3(0.2, 0.185, 0.17), life)', 'mix(vec3(0.3, 0.285, 0.27), vec3(0.56, 0.56, 0.57), life) * (1.0 - 0.8 * dark)').replace('vec3(0.42, 0.14, 0.03) * g', 'vec3(0.42, 0.14, 0.03) * (0.25 + 0.75 * dark) * g').replace('smoothstep(0.0, 0.18, life)', 'smoothstep(0.0, 0.07, life)'); M0.name = 'site_fire';
  m.name = 'site_fire'; m.userData.most = g.attributes.at.count; m.geometry.instanceCount = 0; m.userData.big = big.length; return m;
}

export function make(o) { return o.spec && o.spec.sites && o.spec.sites.length ? new Sites(o) : null; }
// (game/finds.js makes the finds of the open land with the same class: its own places, reach and paint)
export class Sites {
  constructor(o) { Object.assign(this, { o, land: o.land, world: o.world, fn: o.fn, spec: o.spec }); this.live = new Map(); this.t = 0; this.busy = null; this.done = new Map(); this.failed = new Set(); this.log = []; this.group = new THREE.Group(); this.group.name = 'land_sites'; (o.group || o.scene).add(this.group); this.roofMat = new THREE.MeshBasicMaterial();}
  reach() { return FAR[step()]; }
  around(km, r) { return sitesNear(this.fn, km.x, km.y, r); }
  material(m) { return m; }
  ground(x, y) { return this.land.terrain ? this.land.terrain.drawnHeightKm(x, y) : this.fn.height(x, y); }
  // a built square has its own ground and its own things: no scene on it, nor where the land bends to meet it
  onBuilt(s) { const [x, y] = s.at, T = this.land.towns, m = 0.02 + s.R / 1000; for (const a of [-m, 0, m]) for (const b of [-m, 0, m]) if ((T && T.builtSquare && T.builtSquare(x + a, y + b)) || this.world.tileAt(x + a, y + b)) return true; return false; }
  put(L) { const O = this.world.origin, [x, y, rot] = L.s.at; L.root.position.set((x - O.x) * 1000, L.y0, -(y - O.y) * 1000); L.root.rotation.y = rot; L.root.updateMatrixWorld(true); L.O = O; }
  update(f) {
    if (typeof performance === 'undefined') return; TIME.value = (performance.now() / 1000) % 3600; const g = this.o.game(), km = f.hero || f.km; if (!g || !g.c || !g.manifest || !km) return; this.km = km; this.t -= f.dt || 0.016; const [make, show, drop] = this.reach();
    { const h = g.hour ?? 12; NIGHT.value = Math.max(0, Math.min(1, h > 12 ? (h - 17.5) / 2 : (6.5 - h) / 1.5)); }
    for (const L of this.live.values()) {
      if (L.O !== this.world.origin) this.put(L); const d = Math.hypot(L.s.at[0] - km.x, L.s.at[1] - km.y) * 1000; L.dist = d; if (!L.mesh) continue;
      const on = d < show + (L.on ? 25 : 0); L.on = on; L.show = Math.max(0, Math.min(1, L.show + (on ? 1 : -1) * Math.min(0.1, f.dt || 0.016) / (d < 60 ? 0.6 : 1.8))); L.mesh.visible = L.show > 0; const u = L.mesh.material.userData.u; u.uSiteShow.value = L.show; { const n = this.night(g), to = n ? 0 : 1, d1 = u.uSiteDay; if (L.night !== n) { L.night = n; if (L.day === undefined) L.day = to; } L.day = Math.max(0, Math.min(1, L.day + (to ? 1 : -1) * (L.show < 0.05 ? 1 : Math.min(0.1, f.dt || 0.016) / 2.5))); d1.value = L.day; const G = L.mesh.geometry; G.setDrawRange(0, L.day > 0 ? Infinity : G.userData.stay); } if (L.fire) { L.fire.visible = L.show > 0; L.fire.geometry.instanceCount = Math.round(L.fire.userData.most * L.show); }
    }
    if (this.none) { for (const [id, L] of this.live) if (!L.working) this.drop(id); return; }          // (the test rides the same road without them)
    if (this.t > 0) return; this.t = 0.3; const near = this.around(km, make / 1000);
    for (const [id, L] of this.live) if (L.dist > drop || L.step !== step()) if (!L.working) this.drop(id);
    if (this.busy) return; let best = null, bd = 1e9; for (const s of near) { if (this.failed.has(s.id)) continue; const d = Math.hypot(s.at[0] - km.x, s.at[1] - km.y), L = this.live.get(s.id); if (L && !(L.mesh && d < 0.17 && this.moved(L))) continue; if (d < bd && !(L ? false : this.onBuilt(s))) { bd = d; best = s; } }
    if (best) this.busy = this.build(best).catch((e) => { this.failed.add(best.id); console.error(`${this.word || 'roadside scene'} ${best.kind}`, e); }).then(() => { this.busy = null; });
  }
  night(g) { const h = g.hour ?? 12; return h >= 19.5 || h < 5.5; }
  // the ground came in finer (or was made anew): the scene is laid on it again
  moved(L) { return L.tried !== undefined && L.marks.some(([x, y, h]) => Math.abs(this.ground(x, y) - h) > 0.05); }
  lay(s, fine) { const S = new Scene(s.v, fine); S.kind = s.kind; SCENES[s.kind](S, s); return S; }
  async build(s) {
    const g = this.o.game(), t0 = performance.now(), fine = RQ.lite || RQ.low ? 0 : RQ.phone ? 1 : 2, st = step(), gap = gaps(4), had = this.live.get(s.id), L = had || { s, show: 0, on: false, step: st, tried: 0, root: new THREE.Group(), dist: 1e9 }; L.working = true; this.live.set(s.id, L);
    try {
      await new Promise((ok) => setTimeout(ok, 0)); if (!this.live.has(s.id)) return;          // (not on top of the picture's own work)
      if (!L.S) { const ch = this.o.chapter ? this.o.chapter() : 1; if (s.kind === 'border') s.flags = [s.from, s.to].map((id) => FLAG[ownerOf(id, ch)] ?? 0xe6dcc4); L.S = await this.lay(s, fine, gap); await gap(); } else if (!L.S.P.length) L.S = await this.lay(s, fine, gap);
      const S = L.S, folk = [], herd = []; for (const p of S.folk) { const ch = bodyOf(g, p.who); let f = null; if (ch) try { f = await figure(g, ch, p.act, FOLK[st]); } catch (e) { console.warn('roadside figure', p.who, e); } folk.push(f); await gap(); }
      for (const b of S.herd) { let f = null; try { f = await beast(g, b.kind, Math.round(b.tris * HERD[st]), b.clips); } catch (e) { console.warn('roadside animal', b.kind, e); } herd.push(f); await gap(); }
      if (!this.live.has(s.id)) return; if (!S.lit) { S.lit = 1; S.folk.forEach((p, i) => { const f = folk[i]; if (p.held === 'torch' && f && f.hands.R[0]) { const h = f.hands.R[0], c = Math.cos(p.yaw), q = Math.sin(p.yaw); S.fires.push([p.x + h.x * c + (h.z + 0.18) * q, h.y + 0.62, p.z - h.x * q + (h.z + 0.18) * c, 0.32, p.x, p.z]); } }); } const a = s.at, y0 = this.ground(a[0], a[1]), gr = (x, z) => { const [kx, ky] = sitePoint(a, x, z); return this.ground(kx, ky) - y0; }, geo = await bake(S, folk, herd, gr, gap); if (!this.live.has(s.id)) { geo.dispose(); return; }
      L.y0 = y0; geo.computeBoundingBox(); if (this.grow) { const b = geo.boundingSphere; b.radius += (b.radius + b.center.length()) * this.grow; } L.top = geo.boundingBox.max.y; L.marks = [[0, 0], [s.R * 0.6, 0], [-s.R * 0.6, 0], [0, s.R * 0.6], [0, -s.R * 0.6]].map(([x, z]) => { const [kx, ky] = sitePoint(a, x, z); return [kx, ky, this.ground(kx, ky)]; });
      if (L.mesh) { L.mesh.geometry.dispose(); L.mesh.geometry = geo; } else { L.mesh = new THREE.Mesh(geo, this.material(siteMat())); L.mesh.name = 'road_site'; L.mesh.receiveShadow = true; L.mesh.castShadow = !!this.o.shadows && !RQ.low; L.mesh.visible = false; L.root.add(L.mesh); L.root.name = 'site_' + s.kind; this.group.add(L.root); }
      if (L.fire) { L.fire.removeFromParent(); L.fire.geometry.dispose(); L.fire.material.dispose(); for (const b of L.burn) b.removeFromParent(); } L.fire = fireOf(S, gr, st > 0); L.burn = []; if (L.fire) { L.fire.visible = false; L.root.add(L.fire); for (const f of S.fires) if (f[3] >= 0.1) { const b = new THREE.Object3D(); b.position.set(f[0], f[1] + gr(f[4], f[5]) + f[3] * 0.6, f[2]); L.root.add(burns(b, f[3] >= 0.6 ? 'fire' : f[3] >= 0.3 ? 'hearth' : 'hand')); L.burn.push(b); } }
      L.roofs = S.roofs.map(([x, z, w, h, d, y, ry]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), this.roofMat); m.position.set(x, y + gr(x, z), z); m.rotation.y = ry; m.layers.set(0); m.visible = false; L.root.add(m); return m; });
      if (had) for (const m of L.old || []) m.removeFromParent(); L.old = L.roofs;
      const c = Math.cos(a[2]), q = Math.sin(a[2]); L.solids = S.solids.map(([x, z, r]) => [x * c + z * q, -x * q + z * c, r]).map((q, i) => { const w = S.solids[i][3]; if ((w === 'man' && HOME.has(s.kind)) || (w === 'beast' && HOME_TOO.has(s.kind))) q.push(1); return q; }); this.put(L); L.ms = Math.round(performance.now() - t0); L.tris = geo.index.count / 3; L.bytes = geo.userData.bytes; L.people = folk.filter(Boolean).length; L.sit = Math.max(0, ...folk.filter((f) => f && f.sits && f.head[0]).map((f) => f.head[0].y)); L.missing = folk.filter((f) => !f).length + herd.filter((f) => !f).length; L.tried++; L.night = undefined; for (const p of S.P) p.g.dispose(); S.P = [];          // (made again if the ground changes: its loose pieces are as large as the scene)
      if (this.log.length < 200) this.log.push({ id: s.id, kind: s.kind, ms: L.ms, tris: L.tris, bytes: L.bytes, people: L.people });
    } finally { L.working = false; }
  }
  drop(id) { const L = this.live.get(id); this.live.delete(id); if (!L) return; if (L.mesh) { L.mesh.geometry.dispose(); L.mesh.material.dispose(); } if (L.fire) { L.fire.geometry.dispose(); L.fire.material.dispose(); } for (const m of L.roofs || []) m.geometry.dispose(); L.root.removeFromParent(); }
  // ---- what stops him
  hit(p, pad) { for (const L of this.live.values()) { if (!L.solids || L.dist > 60) continue; const x = p.x - L.root.position.x, z = p.z - L.root.position.z; if (x * x + z * z > 400) continue; for (const b of L.solids) if (!(b[3] && L.day < 0.5) && (x - b[0]) ** 2 + (z - b[1]) ** 2 < (b[2] + pad) ** 2) return [L, b]; } return null; }
  bump(p, pad = 0) {
    const h = this.hit(p, pad); if (!h) return null; const me = this.o.state && this.o.state.pos; if (!me) return 'solid';
    // (he stands in it already, set down there or it was made round him: every step that leads out is free)
    const [L, b] = h, X = L.root.position.x + b[0], Z = L.root.position.z + b[1], d0 = Math.hypot(me.x - X, me.z - Z); if (d0 < b[2] + pad - 0.02 && Math.hypot(p.x - X, p.z - Z) > d0) return null; return 'solid';
  }
  blockers() { const out = []; for (const L of this.live.values()) if (L.roofs && L.dist < 40) out.push(...L.roofs); return out; }
  // ---- what there is to do
  here() {
    const g = this.o.game(), p = this.o.state && this.o.state.pos; if (!g || !p) return null; for (const L of this.live.values()) { if (!L.S || !L.mesh || L.show < 0.8 || L.dist > 30 || (L.day < 0.5 && HOME.has(L.s.kind) && !/drink|bow/.test(SITE_DO[L.s.kind].act))) continue; const a = L.s.at, c = Math.cos(a[2]), s = Math.sin(a[2]), X = p.x - L.root.position.x, Z = p.z - L.root.position.z, x = X * c - Z * s, z = X * s + Z * c; for (const u of [L.S.use, L.S.useB]) if (u && Math.hypot(x - u[0], z - u[1]) < u[2]) return L; } return null;
  }
  quiet() { const g = this.o.game(), h = g.c.heroControls; return (g.heat && g.heat.level > 0) || (h && h.melee && h.melee.foes().length > 0) || (h && h.acts && h.acts.busy); }
  said(L) { return performance.now() - (this.done.get(L.s.id + '@') || -1e9) < 9000; }
  promptText() { const L = this.here(); if (!L || this.quiet() || this.said(L)) return null; return sw(this.o.lang(), SITE_DO[L.s.kind].act); }
  interact() {
    const L = this.here(); if (!L || this.quiet() || this.said(L)) return false; const g = this.o.game(), D = SITE_DO[L.s.kind], lang = this.o.lang(), h = g.c.heroControls, up = h && h.mount && (h.mount.riding || h.mount.driving), k = L.s.id;
    if (up && (D.heal || D.gold)) { g.hud.toast(sw(lang, 'off'), 2); return true; } this.done.set(k + '@', performance.now());
    if (L.s.kind === 'border') { g.hud.toast(sw(lang, 'lands', { a: landName(L.s.from, lang), b: landName(L.s.to, lang) }), 4); return true; }
    let line = lang === 'hi' ? D.hi : D.en; if (D.way) { const w = this.wayOn(L.s, lang); if (w) line += ' ' + w; } g.hud.toast(line, 4.5); const first = !this.done.has(k); this.done.set(k, 1);
    if (!up && h && h.acts && h.acts.gesture && (D.bow || D.act === 'talk')) h.acts.gesture('g_namaste'); if (D.heal && h && h.heal) h.heal(100);
    if (first && !this.given(k)) { if (D.gold) { if (g.purse) g.purse.earn(D.gold, 'road'); else g.money = Math.round((g.money + D.gold) * 100) / 100; } if ((D.bow || D.gold) && g.progress) { g.progress.dharma = Math.max(-100, Math.min(100, (g.progress.dharma || 0) + 1)); g.bus.emit('DharmaChanged', { amount: 1, reason: 'road' }); } if (D.gold || D.bow) this.give(k); }
    return true;
  }
  // (each gives its thanks once in a game: a flag of its own, an old saved game simply has none)
  given(k) { const g = this.o.game(); return !!(g.flags && g.flags.get && g.flags.get('road.' + k)); }
  give(k) { const g = this.o.game(); if (g.flags && g.flags.set) g.flags.set('road.' + k, true); }
  // the next place down the road that has a name
  wayOn(s, lang) { const r = this.spec.roads.find((q) => q.id === s.road); if (!r) return ''; let best = null; for (const q of this.spec.settlements) { if (!q.name) continue; const d = Math.hypot(q.x - s.at[0], q.y - s.at[1]); if (d < 0.6) continue; if (r.pts.some((p) => Math.hypot(p[0] - q.x, p[1] - q.y) < q.size * 0.5 + 0.35) && (!best || d < best.d)) best = { q, d }; } if (!best) return ''; return sw(lang, 'way', { p: lang === 'hi' ? PLACE_HI[best.q.id] || best.q.name : best.q.name, n: Math.max(1, Math.round(best.d)) }); }
  testApi() {
    return {
      all: () => this.spec.sites.length, kinds: () => Object.keys(KINDS), avenues: () => this.spec.avenues, find: (kind, n = 0) => { const l = this.spec.sites.filter((s) => s.kind === kind && !(s.at === null) && (sitesNear(this.fn, s.alts[0][0], s.alts[0][1], 0.1), s.at) && !this.onBuilt(s)); const s = l[n % l.length]; return s ? { id: s.id, kind, v: s.v, x: s.at[0], y: s.at[1], rot: s.at[2], R: s.R, road: s.road } : null; },
      live: () => [...this.live.values()].map((L) => ({ id: L.s.id, kind: L.s.kind, x: L.s.at[0], y: L.s.at[1], show: L.show, dist: Math.round(L.dist), tris: L.tris || 0, bytes: L.bytes || 0, ms: L.ms, people: L.people, day: L.day, sit: L.sit, missing: L.missing, fire: !!L.fire, working: !!L.working, use: L.S && L.S.use && sitePoint(L.s.at, L.S.use[0], L.S.use[1]), folk: L.S && L.S.folk.map((p) => [p.who, p.act]), y0: L.y0 })), kept: folkKept, log: () => this.log, prompt: () => this.promptText(), use: () => this.interact(), busy: () => !!this.busy, failed: () => [...this.failed], near: (x, y, r) => sitesNear(this.fn, x, y, r).map((s) => ({ id: s.id, kind: s.kind, x: s.at[0], y: s.at[1], built: this.onBuilt(s) })), bumpAt: (x, y) => this.bump(this.world.toLocal(x, y, 0), 0.2),
      off: (v) => { this.none = v; }, stretch: (n = 6) => { const by = {}; for (const s of this.spec.sites) if (s.alts[0]) (by[s.road] ||= []).push(s); let best = null; for (const [road, l] of Object.entries(by)) { l.sort((a, b) => a.d - b.d); for (let i = 0; i + n <= l.length; i++) { const w = l.slice(i, i + n), len = w[n - 1].d - w[0].d; if (len < 1.2 || (best && len >= best.len)) continue; for (const s of w) sitesNear(this.fn, s.alts[0][0], s.alts[0][1], 0.05); if (w.every((s) => s.at && !this.onBuilt(s))) best = { road, len, d0: w[0].d - 0.35, d1: w[n - 1].d + 0.25, kinds: w.map((s) => s.kind) }; } } if (!best) return null; const r = this.spec.roads.find((q) => q.id === best.road), pts = []; let d = 0; for (let i = 0; i + 1 < r.pts.length; i++) { const p = r.pts[i], q = r.pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let t = 0; t < l; t += 0.05) if (d + t >= best.d0 && d + t <= best.d1) pts.push({ x: p[0] + (q[0] - p[0]) * t / l, y: p[1] + (q[1] - p[1]) * t / l }); d += l; } return { ...best, pts }; },
      show: (id, on) => { const L = this.live.get(id); if (L) L.root.visible = on; }, solids: (id) => { const L = this.live.get(id); return L && L.solids; },
    };
  }
}
