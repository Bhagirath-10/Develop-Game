// Many teams at once for a phone (docs/design/28-endings.md, package E11): eight chariots race, and each one of the page's own rivals is two whole
// horses with bones of their own, a car and its wheels (46,000 triangles and some fourteen draws a team, a mixer for each horse).  Here all the
// cars are ONE instanced mesh, all wheels one, all horses one a material: the game's own horse (its light form, horse.glb LOD1) in twelve moments of
// its trot and one of standing, kept as rows of a small picture of numbers that the shader reads and mixes.  So seven teams cost about six draws.
//   Teams   set(i, { x, y, z, yaw, v, show }) each frame, tick(dt)        drivers far off: one more mesh, the baked man of the army's cars
//   Crowd   plain figures that stand, sit or cheer: one draw for all of them
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadHorse, makeChariot, CHARIOT } from './player/mount.js';
import { bakedMan } from './army_men.js';
import { part } from './prop_plain.js';
import { RQ } from '../render/quality.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), POSES = 12, COATS = [0xffffff, 0xb9a48c, 0xfff3df, 0x8f7c6c, 0xe6cfae, 0xa88f78, 0xd9d2c8];
let horseSrc = null, horseNow = null, manNow = null;          // (…Now: what is loaded stands there from the first picture on)
// the horse's light form in its poses: [{ geo (with aVert), mat, tex }]; rows: pose k's corners at 2k, their normals at 2k + 1; the last pose: he stands
export function horsePoses(hc) {
  if (horseSrc) return horseSrc;
  horseSrc = loadHorse(hc.base, hc.world).then((g) => {
    const o = cloneSkinned(g.scene), mixer = new THREE.AnimationMixer(o), box = new THREE.Box3().setFromObject(o), clip = (n) => THREE.AnimationClip.findByName(g.animations, n), trot = clip('trot') || clip('walk'), idle = clip('idle'); let all = []; o.traverse((c) => { if (c.isMesh) all.push(c); });
    let L = all.filter((c) => /_LOD1(_\d+)?$/.test(c.name)); if (!L.length) L = all.filter((c) => !/_LOD[2-9]/.test(c.name));
    const P = L.map((m) => { const n = m.geometry.attributes.position.count; return { m, n, data: new Float32Array(n * 4 * 2 * (POSES + 1)) }; }), a = V(), b = V(), p = V(), nn = V();
    for (let k = 0; k <= POSES; k++) {
      mixer.stopAllAction(); const c = k < POSES ? trot : idle; if (c) { const act = mixer.clipAction(c); act.reset().play(); mixer.setTime(k < POSES ? c.duration * k / POSES : 0); } o.updateMatrixWorld(true); o.traverse((x) => { if (x.isSkinnedMesh) x.skeleton.update(); });
      for (const q of P) { const at = q.m.geometry.attributes, M = q.m.matrixWorld, sk = q.m.isSkinnedMesh; for (let i = 0; i < q.n; i++) { p.fromBufferAttribute(at.position, i); nn.fromBufferAttribute(at.normal, i); a.copy(p); b.copy(p).addScaledVector(nn, 0.01); if (sk) { q.m.applyBoneTransform(i, a); q.m.applyBoneTransform(i, b); } a.applyMatrix4(M); b.applyMatrix4(M).sub(a).normalize(); const r0 = (k * 2 * q.n + i) * 4, r1 = ((k * 2 + 1) * q.n + i) * 4; q.data[r0] = a.x; q.data[r0 + 1] = a.y; q.data[r0 + 2] = a.z; q.data[r1] = b.x; q.data[r1 + 1] = b.y; q.data[r1 + 2] = b.z; } }
    }
    mixer.stopAllAction(); const minZ = box.min.z;
    return { minZ, parts: P.map((q) => {
      const src = q.m.geometry, geo = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) if (src.attributes[k]) geo.setAttribute(k, src.attributes[k]); if (src.index) geo.setIndex(src.index); geo.setAttribute('aVert', new THREE.BufferAttribute(new Float32Array(q.n).map((_, i) => i), 1));
      const tex = new THREE.DataTexture(q.data, q.n, 2 * (POSES + 1), THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true; return { geo, tex, mat: Array.isArray(q.m.material) ? q.m.material[0] : q.m.material };
    }) };
  });
  horseSrc.then((H) => { horseNow = H; }).catch(() => { horseSrc = null; }); return horseSrc;
}
const theMan = (g) => bakedMan(g, RQ.phone ? 620 : 900, 'car').then((r) => (manNow = r || null));
// before the race begins: so that nobody's horses come a moment after his car
export function readyTeams(g) { const hc = g.c && g.c.heroControls; if (hc && hc.base && hc.world) { horsePoses(hc); theMan(g).catch(() => {}); } }
// the shader takes a horse's corners from the picture of poses: aGait = (moment of the trot 0..1, how much he goes 0..1)
function posed(part) {
  const mat = part.mat.clone(); if (part.mat.defines) mat.defines = { ...part.mat.defines }; mat.onBeforeCompile = (s) => {
    s.uniforms.uPose = { value: part.tex };
    s.vertexShader = 'attribute float aVert; attribute vec2 aGait; uniform highp sampler2D uPose;\nvec3 e11row(int r){ return texelFetch(uPose, ivec2(int(aVert + 0.5), r), 0).xyz; }\nvec3 e11mix(int o){ float f = fract(aGait.x) * ' + POSES.toFixed(1) + '; int a = int(floor(f)); int b = a + 1 >= ' + POSES + ' ? 0 : a + 1; return mix(e11row(' + (POSES * 2) + ' + o), mix(e11row(a * 2 + o), e11row(b * 2 + o), fract(f)), aGait.y); }\n' + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(e11mix(1));').replace('#include <begin_vertex>', 'vec3 transformed = e11mix(0);');
  }; mat.customProgramCacheKey = () => 'e11-horse-' + (part.mat.name || ''); return mat;
}
// his side's cloth in his colour, the rest as it is
const clothMat = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }); m.onBeforeCompile = (s) => { s.vertexShader = 'attribute float aCloth;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.xyz = color.xyz * mix(vec3(1.0), instanceColor.xyz, aCloth);\n#endif'); }; m.customProgramCacheKey = () => 'e11-cloth'; return m; };
const blobTex = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,0.62)'); g.addColorStop(0.6, 'rgba(0,0,0,0.36)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = V(), _s = V(1, 1, 1), NIL = new THREE.Matrix4().makeScale(0, 0, 0), _c = new THREE.Color();
export class Teams {
  // look: [{ cloth }] of each team
  constructor(g, look) {
    this.g = g; this.n = look.length; this.look = look; this.S = look.map((_, i) => ({ show: false, x: 0, y: 0, z: 0, yaw: 0, v: 0, a: i * 1.3, gait: [i * 0.37 % 1, (i * 0.37 + 0.46) % 1], go: 0, tilt: 0 })); this.grp = new THREE.Group(); this.grp.name = 'e11_teams'; g.root.add(this.grp); this.gone = false;
    const C = makeChariot(), [body, wheel] = [C.g.children[0], C.g.children[1]], inst = (geo, mat, n, name) => { const m = new THREE.InstancedMesh(geo, mat, n); m.name = name; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; for (let i = 0; i < n; i++) m.setMatrixAt(i, NIL); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.grp.add(m); return m; }; this.inst = inst;
    this.body = inst(body.geometry, body.material, this.n, 'e11_cars'); this.wheels = inst(wheel.geometry, body.material, this.n, 'e11_wheels');
    const P = [], tri = new THREE.BufferGeometry().setFromPoints([V(-0.5, 3.34, -0.43), V(-0.5, 2.76, -0.43), V(0.32, 3.05, -0.43), V(-0.5, 2.76, -0.44), V(-0.5, 3.34, -0.44), V(0.32, 3.05, -0.44)]); tri.computeVertexNormals(); part(P, tri, 0xffffff); part(P, new THREE.BoxGeometry(1.1, 0.16, 0.03), 0xffffff, 0, CHARIOT.deck + 0.46, 0.485); const flag = mergeGeometries(P); this.flags = inst(flag, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), this.n, 'e11_flags'); look.forEach((l, i) => this.flags.setColorAt(i, _c.set(l.cloth || 0xb8361f)));
    const sh = new THREE.PlaneGeometry(3.0, 6.6).rotateX(-Math.PI / 2).translate(0, 0.05, 1.3); this.shade = inst(sh, new THREE.MeshBasicMaterial({ map: this.blob = blobTex(), transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), this.n, 'e11_shade'); this.shade.receiveShadow = false; this.shade.renderOrder = 1;
    this.horses = []; this.men = null; const hc = g.c && g.c.heroControls;
    const take = (H) => { if (this.gone) return; this.minZ = H.minZ; for (const q of H.parts) { const geo = q.geo.clone(), ga = new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 2); ga.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aGait', ga); const m = inst(geo, posed(q), this.n * 2, 'e11_horses'); for (let i = 0; i < this.n * 2; i++) m.setColorAt(i, _c.set(COATS[(i >> 1) % COATS.length])); this.horses.push(m); } }, man = (r) => { if (this.gone || !r) return; this.men = inst(r.geo, clothMat(), this.n, 'e11_drivers'); this.men.receiveShadow = false; look.forEach((l, i) => this.men.setColorAt(i, _c.set(l.cloth || 0xb8361f))); };
    if (horseNow) take(horseNow); else if (hc && hc.base && hc.world) horsePoses(hc).then(take).catch((e) => { this.why = String(e); }); if (manNow) man(manNow); else theMan(g).then(man).catch(() => {});
  }
  // man: 0 nobody of the baked ones stands in it (a real person does, or it is empty)
  set(i, o) { Object.assign(this.S[i], o); }
  tick(dt) {
    const at = (m, i, x, y, z, ex, ey, ez) => m.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(ex, ey, ez, 'YXZ')), _s));
    this.S.forEach((S, i) => {
      if (!S.show) { for (const m of [this.body, this.wheels, this.flags, this.shade, this.men]) if (m) m.setMatrixAt(i, NIL); for (const m of this.horses) { m.setMatrixAt(i * 2, NIL); m.setMatrixAt(i * 2 + 1, NIL); } return; }
      const s = Math.sin(S.yaw), c = Math.cos(S.yaw), v = Math.abs(S.v); S.a += S.v * dt / CHARIOT.wheelR; S.t = (S.t || i) + dt; const rock = Math.min(1, v / 8) * 0.014 * Math.sin(S.t * 9 + i * 2), lean = S.tilt || 0;
      at(this.body, i, S.x, S.y, S.z, rock, S.yaw, lean); at(this.flags, i, S.x, S.y, S.z, rock, S.yaw, lean); at(this.wheels, i, S.x, S.y + CHARIOT.wheelR, S.z, S.a, S.yaw, 0); at(this.shade, i, S.x, S.y, S.z, 0, S.yaw, 0); if (this.men) { if (S.man === false) this.men.setMatrixAt(i, NIL); else at(this.men, i, S.x, S.y + CHARIOT.deck, S.z, 0.06 * Math.min(1, v / 8), S.yaw, lean); }
      S.go += ((v > 0.3 ? 1 : 0) - S.go) * Math.min(1, dt * 5);
      for (const k of [0, 1]) { const ox = k ? CHARIOT.horseX : -CHARIOT.horseX, oz = CHARIOT.horseZ - (this.minZ || 0), j = i * 2 + k; S.gait[k] = (S.gait[k] + dt * Math.min(2.5, 0.35 + v * 0.19) * (1 + 0.03 * k)) % 1; for (const m of this.horses) { at(m, j, S.x + c * ox + s * oz, S.y, S.z - s * ox + c * oz, v > 8 ? 0.03 * Math.sin(S.t * 11 + j) : 0, S.yaw, 0); m.geometry.attributes.aGait.setXY(j, S.gait[k], S.go); } }
    });
    for (const m of [this.body, this.wheels, this.flags, this.shade, this.men, ...this.horses]) if (m) m.instanceMatrix.needsUpdate = true; for (const m of this.horses) m.geometry.attributes.aGait.needsUpdate = true;
  }
  drop() { this.gone = true; this.g.root.remove(this.grp); for (const m of [this.flags, this.shade, this.men, ...this.horses]) if (m) { m.geometry.dispose(); m.material.dispose(); } for (const m of this.grp.children) if (m.dispose) m.dispose(); this.blob.dispose(); }
}

// ---- people who look on: plain figures, each a few round shapes with cloth, hair and a shawl or a turban.  kind: 0 stands, 1 sits; one draw for all
let figures = null;
function figure() {
  if (figures) return figures; const P = [], W = 0xffffff, skin = 0x7a4a2e, put = (g, c, x, y, z, cloth, rx = 0) => { const n = P.length; part(P, g, c, x, y, z, rx); P[n].setAttribute('aCloth', new THREE.BufferAttribute(new Float32Array(P[n].attributes.position.count).fill(cloth), 1)); };
  put(new THREE.CylinderGeometry(0.15, 0.25, 0.92, 8, 1), W, 0, 0.47, 0, 1); put(new THREE.CylinderGeometry(0.17, 0.15, 0.5, 8, 1), skin, 0, 1.17, 0, 0.35); put(new THREE.SphereGeometry(0.19, 8, 4, 0, 6.3, 0, 1.4), skin, 0, 1.33, 0, 0.35); put(new THREE.SphereGeometry(0.105, 8, 6).scale(0.92, 1.15, 1), skin, 0, 1.63, 0.01, 0); put(new THREE.SphereGeometry(0.125, 8, 5, 0, 6.3, 0, 1.75).scale(1, 0.95, 1.05), 0x1d1510, 0, 1.665, -0.012, 0.55);
  for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.036, 0.045, 0.56, 5).translate(0, -0.26, 0), skin, s * 0.2, 1.38, 0, 0.2 + s * 0.0001);
  return (figures = mergeGeometries(P));
}
const ROBES = [0xd9cdb2, 0xb5541c, 0x8d3a2a, 0xc79a3c, 0x54683f, 0x7d6a8a, 0xe2dccb, 0x4f6a86, 0xa8783f];
export class Crowd {
  // at: [{ x, y, z, yaw, sit }]; seed: who they are
  constructor(g, at, o = {}) {
    this.g = g; this.at = at; this.U = { uT: { value: 0 }, uJoy: { value: 0 } }; const geo = figure().clone(), n = Math.max(1, at.length), K = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); geo.setAttribute('aWho', K); const mat = o.dark ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.U); s.vertexShader = 'attribute float aCloth; attribute vec2 aWho; uniform float uT; uniform float uJoy;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nvColor.xyz = color.xyz * mix(vec3(1.0), instanceColor.xyz, aCloth > 0.9 ? 1.0 : aCloth > 0.5 ? step(0.5, aWho.x) * 0.9 : aCloth * step(0.3, aWho.x));\n#endif')
      .replace('#include <begin_vertex>', `vec3 transformed = position; float e11j = clamp(uJoy * 1.6 - aWho.x * 0.6, 0.0, 1.0); bool e11arm = aCloth > 0.19 && aCloth < 0.21; if (e11arm) { float sg = sign(position.x); vec3 q = transformed - vec3(sg * 0.2, 1.38, 0.0); float a = e11j * (2.5 + 0.35 * sin(uT * 7.0 + aWho.x * 20.0)) * (aWho.x > 0.72 && sg > 0.0 ? 0.25 : 1.0); float co = cos(a), si = sin(a); q = vec3(q.x, co * q.y + si * q.z, co * q.z - si * q.y); transformed = q + vec3(sg * 0.2, 1.38, 0.0); } if (aWho.y > 0.5) { transformed.y = transformed.y < 0.9 ? transformed.y * 0.28 : transformed.y - 0.66; if (position.y < 0.5) transformed.xz *= 1.5; } transformed.y += e11j * max(0.0, sin(uT * (5.0 + aWho.x * 3.0) + aWho.x * 40.0)) * 0.1 * (1.0 - aWho.y); transformed.x += 0.02 * sin(uT * 0.9 + aWho.x * 50.0) * position.y;`); }; mat.customProgramCacheKey = () => 'e11-crowd' + (o.dark ? 'd' : '');
    const m = this.mesh = new THREE.InstancedMesh(geo, mat, n); m.name = 'e11_crowd'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; const rnd = (i) => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5; return s - Math.floor(s); };
    at.forEach((p, i) => { const h = 0.9 + 0.16 * rnd(i) * (p.child ? 0.4 : 1) - (p.child ? 0.3 : 0); m.setMatrixAt(i, _m.compose(_p.set(p.x, p.y, p.z), _q.setFromAxisAngle(UP, p.yaw || 0), V(h, h, h))); m.setColorAt(i, _c.set(ROBES[Math.floor(rnd(i * 7 + 1) * ROBES.length)]).multiplyScalar(o.dim || 1)); K.setXY(i, rnd(i * 13 + 5), p.sit ? 1 : 0); }); m.count = o.count ?? at.length; g.root.add(m);
  }
  tick(dt, joy) { this.U.uT.value += dt; if (joy !== undefined) this.U.uJoy.value += (joy - this.U.uJoy.value) * Math.min(1, dt * 2.5); }
  show(n) { this.mesh.count = Math.max(0, Math.min(this.at.length, Math.round(n))); }
  drop() { this.g.root.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}
