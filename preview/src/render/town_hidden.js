// In a scene of the story, while the picture is too heavy for a phone: the parts of the town that stand behind other parts of it are not drawn.
// Before the palace of Hastinapura 104,000 to 144,000 of the town's 144,000 to 225,000 triangles in the picture were behind the walls, in every shot.
// The town lies in pieces (world.js chunkMesh).  Early in a shot, or when it has grown too heavy, the solid ones are drawn once, small and each in a colour
// of its own, from the camera and from half a metre to its left and its right and a step before it, a little wider than the shot; a piece without a single dot in the
// four is left out while the camera stays between them.  If it goes farther, or turns, all is drawn again at once, and it is looked at anew a little later.  The answer is
// read when the graphics card has it (nothing waits), one to three pictures later.  It is never the first picture of a shot: that one hands the shapes to the graphics card, and the shaders of the look are made long before (prepare).  Outside scenes, where the player turns the camera, nothing of this is done.
// The earth is looked at in the same way, with all its layers: a third of the picture in a closed hall, 18 pieces and 142,000 triangles under a floor.  So is the furniture of a dressed place and
// each kind of goods in the market: a draw each, for a few pots behind three walls.
// One look took 7.5 to 12.4 ms in the middle and 41.3 ms at the worst, once at a cut (the processor's part, on a computer without a graphics card; not measured on a phone).  After the APK: spread it over two pictures.
import * as THREE from 'three';
const W = 422, H = 195, WIDE = 1.2, AT = [[0, 0, 0, 0], [0.5, 0, 0.5, 0.5], [-0.5, 0, 0, 0.5], [0, 1.4, 0.5, 0]];          // (dots of each of the four; how much wider; metres to the right and forward, and parts of a dot to the side and up: the four lie between each other, or a far strip of ground two dots high, seen through a door, falls between the rows of all four)
const CUT = [0.6, 0.35], STAY = [0.45, 1.3, 0.85], CALM = 4, TRIES = 4, REST = 12, REST_MS = 400;          // (metres and radians from one picture to the next: a cut; how far to the side or up and forward it may go, and round: so much of what the look was wider; a camera that jumps in every picture runs: not looked at before it has stood so many pictures; how often one shot is looked at, at the most, and how many pictures lie between, or how much time where a picture takes long)
const FLAT = /^(road|street|river|water|moat|yard|crop|sand)/;
// a piece that may stand before others and be left out itself: solid, closed, and without a shadow of its own in the picture
const full = (m) => m && !Array.isArray(m) && !m.transparent && !m.alphaTest && !m.alphaMap;
const solid = (c) => !!c.isBatchedMesh && full(c.material) && (!!c.userData.isGround || !FLAT.test(c.material.name || ''));
// the furniture of a dressed place and the goods of the market (life.js): a kind is one draw, and is seen or not as one
const thing = (o) => (o.isMesh || o.isInstancedMesh) && !o.isSkinnedMesh && !o.isBatchedMesh && o.visible && o.layers.mask === 1 && !(o.isInstancedMesh && !o.count) && !o.userData.coming && !o.castShadow && full(o.material);
const parts = (c) => (c.isBatchedMesh ? c.userData.boxes.length : 1);
// The layers of the ground (grass, sand, paths) let light through and are not looked at: a piece of one goes out where every piece of the earth under it is out
const over = (a, b) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]) > 0.5 && Math.min(a[3], b[3]) - Math.max(a[2], b[2]) > 0.5;
export function layersOut(pieces) {
  let n = 0; const earth = pieces.filter((c) => c.userData.isGround && c.isBatchedMesh); if (!earth.some((c) => c.userData.hid)) return n;
  for (const c of pieces) {
    if (!c.isBatchedMesh || !c.userData.layer || c.userData.hid) continue; const B = c.userData.boxes, h = new Uint8Array(B.length);
    B.forEach((b, i) => { let under = 0, seen = 0; for (const g of earth) g.userData.boxes.forEach((q, k) => { if (over(b, q)) { under++; if (!g.userData.hid || !g.userData.hid[k]) seen++; } }); if (under && !seen) { h[i] = 1; n++; } });
    c.userData.hid = h;
  }
  return n;
}
const VERT = `#include <common>
#include <batching_pars_vertex>
uniform float base; flat varying vec3 vId;
void main() {
  #include <batching_vertex>
  float id = base;
  #ifdef USE_BATCHING
    id += getIndirectIndex( gl_DrawID );
  #endif
  vId = vec3( mod( id, 256.0 ), mod( floor( id / 256.0 ), 256.0 ), floor( id / 65536.0 ) ) / 255.0;
  vec3 transformed = position;
  #include <project_vertex>
}`, FRAG = 'flat varying vec3 vId; void main() { gl_FragColor = vec4( vId, 1.0 ); }';

const material = (side) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { base: { value: 0 } }, side });
// for the test: of the dots that are missing, how many of the largest spot touch each other; a line that is one dot high or wide is no spot (the edge of a far roof): it has no four dots in a square
export function holeOf(w, h, at) {
  const seen = new Uint8Array(w * h); let most = 0;
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !at(i)) continue; const L = [i]; seen[i] = 1; let square = false;
    for (let k = 0; k < L.length; k++) { const x = L[k] % w, y = L[k] / w | 0; if (x + 1 < w && y + 1 < h && at(L[k] + 1) && at(L[k] + w) && at(L[k] + w + 1)) square = true; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const u = x + a, v = y + b, j = v * w + u; if (u >= 0 && v >= 0 && u < w && v < h && !seen[j] && at(j)) { seen[j] = 1; L.push(j); } } }
    if (square) most = Math.max(most, L.length);
  }
  return most;
}

export class TownHidden {
  constructor(renderer) {
    this.r = renderer; this.on = false; this.turn = 0; this.age = 1e9; this.calm = 0; this.any = false; this.gone = []; this.fresh = 0; this.mats = {}; this.zoom = 0; this.form = 0; this.views = [];
    this.stats = { shots: 0, looks: 0, left: 0, hidden: 0, ms: [], off: null }; this.pos = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.pos0 = new THREE.Vector3(0, 1e9, 0); this.dir0 = new THREE.Vector3(0, 0, 1); this.now = new THREE.Vector3(); this.d = new THREE.Vector3(); this.v = new THREE.Vector3();
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false;
  }
  // every picture, after world.cull.  heavy: the picture weighs too much; once so, every shot of the scene is looked at (or it would come and go with the weight).
  // Returns true in the second picture after the houses have gone, and when they come back because the camera went on: the crowd may count again who has room to be whole (render/crowd.js)
  update(world, camera, scene, heavy) {
    if (this.stats.off) return false; this.prepare(camera); if (this.made === 1.5) { this.draw([this.first.pop()], [1], camera, [[0, 0]], 1); if (!this.first.length) this.made = 2; }
    if (!scene || this.talk !== this.talkWas) { this.views.length = 0; this.talkWas = this.talk; }          // (what it remembers is for this talk only)
    if (!scene) { if (this.on || this.any) this.show(world, camera); this.on = false; this.age = 1e9; return false; }
    camera.getWorldDirection(this.d); camera.getWorldPosition(this.now); const cut = this.now.distanceTo(this.pos0) > CUT[0] || this.d.angleTo(this.dir0) > CUT[1] || this.age > 1e8; this.pos0.copy(this.now); this.dir0.copy(this.d);
    if (cut) { this.show(world, camera); const back = this.recall(world, camera); this.stats.shots++; this.runs = this.age < CALM; this.age = 0; this.seen = back; this.tries = back ? 1 : 0; this.next = 1; this.nextT = Infinity; } else this.age++;
    this.on = this.on || !!heavy;
    if (this.on && this.made === 2 && !this.seen && !(this.runs && this.age < CALM) && (this.age >= this.next || performance.now() >= this.nextT) && this.tries < TRIES) { this.seen = true; this.tries++; this.look(world, camera); }
    if (this.any && this.beyond(world, camera)) { this.stats.left++; this.show(world, camera); this.seen = false; this.next = this.age + REST; this.nextT = performance.now() + REST_MS; return true; }
    return this.fresh > 0 && --this.fresh === 0;
  }
  // A talk goes to and fro between the same few pictures: what was left out when the camera stood there before (as near as a camera may glide, and nothing has changed since) is left out from the first picture on
  recall(world, camera) {
    if (!this.on || this.made !== 2) return false; const was = [this.pos.clone(), this.dir.clone(), this.zoom, this.bend, this.form];
    for (const v of this.views) {
      this.pos.copy(v.pos); this.dir.copy(v.dir); this.zoom = v.zoom; this.bend = v.bend; this.form = v.form; if (this.beyond(world, camera)) continue;
      for (const [c, h] of v.hid) c.userData.hid = h; for (const o of v.gone) if (o.layers.mask === 1) { o.layers.mask = 0; this.gone.push(o); }
      this.any = true; this.stats.hidden = v.n; this.stats.again = (this.stats.again || 0) + 1; world.cullAt = null; world.cull(camera.position); return true;
    }
    this.pos.copy(was[0]); this.dir.copy(was[1]); [, , this.zoom, this.bend, this.form] = was; return false;
  }
  keep(world, n) { const hid = []; for (const e of world.tiles.values()) for (const c of e.pieces || []) if (c.userData.hid) hid.push([c, c.userData.hid]); this.views.push({ pos: this.pos.clone(), dir: this.dir.clone(), zoom: this.zoom, bend: this.bend, form: this.form, hid, gone: this.gone.slice(), n }); if (this.views.length > 12) this.views.shift(); }
  // is this shot's look still to come, or have the houses gone in this very moment?  The crowd waits for it before it counts who has room to be whole
  get asks() { return this.on && this.made === 2 && !this.stats.off && !this.runs && this.tries < 2 && (!this.seen || this.asking || this.fresh > 0); }
  // the shaders of the look, before any scene needs them: three kinds of things, seen from one side or from both.  Made inside the first look they held the picture for 3.7 s on a slow computer.
  // 0 nothing yet, 1 they are being made, 2 ready.  (made for the target they are drawn into, else the graphics library makes them once more)
  prepare(camera) {
    if (this.made) return; this.made = 1; const r = this.r, g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), L = [];
    for (const side of [THREE.FrontSide, THREE.DoubleSide]) { const m = () => material(side), b = new THREE.BatchedMesh(1, 3, 3, m()); b.addInstance(b.addGeometry(g)); L.push(b, new THREE.InstancedMesh(g, m(), 1), new THREE.Mesh(g, m())); } for (const o of L) o.frustumCulled = false;
    const s = new THREE.Scene(); s.add(...L); const target = r.getRenderTarget(), rt = this.target(), done = () => { this.made = 2; }; let wait = null;
    try { r.setRenderTarget(rt); wait = r.compileAsync ? r.compileAsync(s, camera) : null; } catch (e) { wait = null; } finally { r.setRenderTarget(target); }
    this.kept = L; if (!wait) { done(); return; } wait.then(() => { this.first = L; this.made = 1.5; }, done);
  }
  target() { return this.rt || (this.rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false })); }
  // the camera is where nobody has looked from, or a house has been taken off the ground since
  beyond(world, camera) {
    const v = this.v.copy(this.now).sub(this.pos), ahead = v.dot(this.dir), side = Math.sqrt(Math.max(0, v.lengthSq() - ahead * ahead));
    return side > STAY[0] || ahead > STAY[1] || ahead < -STAY[0] || this.d.angleTo(this.dir) > this.bend || camera.projectionMatrix.elements[0] < this.zoom * 0.95 || this.formOf(world) !== this.form;
  }
  formOf(world) { let n = 0; for (const e of world.tiles.values()) { n += (e.group.id || 0) * 1009 + (e.dressed ? (e.dressed.root.id || 0) * 9973 + e.dressed.root.children.length : 0); for (const c of e.pieces || []) { const g = c.geometry; n += 1 + (g.index ? g.index.version : 0) + (g.attributes.position && g.attributes.position.version || 0); } } for (const o of world.props && world.props.group ? world.props.group.children : []) if (o.instanceMatrix) n += o.instanceMatrix.version; return n; }          // (or the goods of the street have been laid out anew: only the kinds that stand there get a new version, life.js)
  show(world, camera) { this.turn++; this.fresh = 0; if (!this.any) return; this.any = false; this.stats.hidden = 0; for (const e of world.tiles.values()) for (const c of e.pieces || []) c.userData.hid = null; for (const o of this.gone) o.layers.mask = 1; this.gone = []; world.cullAt = null; world.cull(camera.position); }
  // all that is looked at: the solid pieces of the houses and of the earth, and the things
  all(world) { const L = []; for (const e of world.tiles.values()) if (e.group.visible) { for (const c of e.pieces || []) if (c.visible && solid(c)) L.push(c); if (e.dressed) for (const o of e.dressed.root.children) if (thing(o)) L.push(o); } if (world.props && world.props.group) for (const o of world.props.group.children) if (thing(o)) L.push(o); return L; }
  // for the tests: the whole town for a moment; what it returns puts all back as it was
  whole(world, camera) { const hid = new Map(), gone = this.gone; for (const e of world.tiles.values()) for (const c of e.pieces || []) { hid.set(c, c.userData.hid); c.userData.hid = null; } for (const o of gone) o.layers.mask = 1; world.cullAt = null; world.cull(camera.position); return () => { for (const [c, h] of hid) c.userData.hid = h; for (const o of gone) o.layers.mask = 0; world.cullAt = null; world.cull(camera.position); }; }
  look(world, camera) {
    const t0 = performance.now(), list = this.all(world), base = []; if (!list.length) return;
    let n = 1; for (const c of list) { base.push(n); n += parts(c); }
    this.pos.copy(this.now); this.dir.copy(this.d); this.zoom = camera.projectionMatrix.elements[0]; const t = 1 / camera.projectionMatrix.elements[5]; this.bend = STAY[2] * (Math.atan(t * WIDE) - Math.atan(t)); this.form = this.formOf(world); const turn = ++this.turn, S = this.stats; S.looks++;
    try {
      this.draw(list, base, camera); const px = new Uint8Array(W * H * 4 * AT.length), wait = this.r.readRenderTargetPixelsAsync(this.rt, 0, 0, W * 2, H * 2, px); S.ms.push(performance.now() - t0); if (S.ms.length > 40) S.ms.shift();
      this.asking = turn; wait.then(() => {
        if (this.asking === turn) this.asking = 0;
        if (turn !== this.turn || !this.on) return;          // (another shot by now, or the camera has gone on)
        const t1 = performance.now(), see = new Uint8Array(n), q = new Uint32Array(px.buffer); let last = -1; for (let i = 0; i < q.length; i++) if (q[i] !== last) { last = q[i]; const id = last & 0xffffff; if (id < n) see[id] = 1; }
        let hid = 0; list.forEach((c, k) => { if (c.castShadow) return; if (!c.isBatchedMesh) { if (!see[base[k]] && c.layers.mask === 1) { c.layers.mask = 0; this.gone.push(c); hid++; } return; } const m = c.userData.boxes.length, h = new Uint8Array(m); for (let i = 0; i < m; i++) if (!see[base[k] + i]) { h[i] = 1; hid++; } c.userData.hid = h; });          // (one whose shadow is drawn stays: it may fall into the picture)
        for (const e of world.tiles.values()) hid += layersOut(e.pieces || []); this.any = hid > 0; S.hidden = hid; if (this.any) this.keep(world, hid); this.fresh = this.any && this.age < 8 ? 3 : 0; world.cullAt = null; world.cull(camera.position); S.ms[S.ms.length - 1] += performance.now() - t1;
      }).catch((e) => this.fault(e, world, camera));
    } catch (e) { this.fault(e, world, camera); }
  }
  // for the tests (test_town_seen.mjs): this very picture with the whole town in it, and how many of its dots belong to a piece that is left out just now: none may
  missing(world, camera) {
    const back = this.whole(world, camera), list = this.all(world), base = [], gone1 = new Set(this.gone); let n = 1, dots = 0, pieces = 0; for (const c of list) { base.push(n); n += parts(c); }
    if (list.length) this.draw(list, base, camera, [[0, 0]], 1); back(); if (!list.length) return { dots, pieces, hole: 0, seen: 0, hidden: 0 };
    const px = new Uint8Array(W * H * 16), count = new Uint32Array(n); this.r.readRenderTargetPixels(this.rt, 0, 0, W * 2, H * 2, px); for (let i = 0; i < px.length; i += 4) { const id = px[i] + px[i + 1] * 256 + px[i + 2] * 65536; if (id < n) count[id]++; }
    const gone = new Set(), what = []; list.forEach((c, k) => { const h = c.isBatchedMesh ? c.userData.hid : gone1.has(c) ? [1] : null; if (h) h.forEach((x, i) => { if (x && count[base[k] + i]) { dots += count[base[k] + i]; pieces++; gone.add(base[k] + i); what.push(`${c.name || (c.material && c.material.name)} ${i}: ${count[base[k] + i]}`); } }); });
    return { dots, pieces, hole: gone.size ? holeOf(W * 2, H * 2, (i) => gone.has(px[i * 4] + px[i * 4 + 1] * 256 + px[i * 4 + 2] * 65536)) : 0, seen: count.filter((x) => x).length, hidden: this.stats.hidden, what };
  }
  fault(e, world, camera) { this.asking = 0; this.stats.off = String(e).slice(0, 120); this.on = false; this.any = true; this.show(world, camera); console.warn('town_hidden: off', e); }
  draw(list, base, camera, at = AT, wide = WIDE) {
    const r = this.r, cam = this.cam, R = r.info.render, was = [R.calls, R.triangles, R.points, R.lines], auto = r.info.autoReset, target = r.getRenderTarget(), back = r.getClearColor(this.col || (this.col = new THREE.Color())).clone(), alpha = r.getClearAlpha(), clear = r.autoClear, mats = list.map((c) => c.material);
    this.target();
    camera.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrix.elements[0] /= wide; cam.projectionMatrix.elements[5] /= wide;
    list.forEach((c, k) => { const s = c.material.side, key = s + (c.isBatchedMesh ? ' ' : c.isInstancedMesh ? ' many ' : ' one ') + k, m = this.mats[key] || (this.mats[key] = material(s)); m.uniforms.base.value = base[k]; c.updateWorldMatrix(true, false); c.material = m; });
    this.scene.children = list;          // (they stay the town's: only this one picture is taken of them)
    try {
      r.info.autoReset = false; r.setClearColor(0xffffff, 1);
      at.forEach(([right, ahead, u = 0, v = 0], k) => {
        cam.projectionMatrix.elements[8] = camera.projectionMatrix.elements[8] / wide + 2 * u / W; cam.projectionMatrix.elements[9] = camera.projectionMatrix.elements[9] / wide + 2 * v / H; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
        const e = cam.matrixWorld.copy(camera.matrixWorld).elements; for (let a = 0; a < 3; a++) e[12 + a] += e[a] * right - e[8 + a] * ahead; cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
        if (at === AT) this.rt.viewport.set(k % 2 * W, (k >> 1) * H, W, H); else this.rt.viewport.set(0, 0, W * 2, H * 2); r.setRenderTarget(this.rt); r.autoClear = k === 0; r.render(this.scene, cam);
      });
    } finally { list.forEach((c, k) => { c.material = mats[k]; }); this.scene.children = []; r.setRenderTarget(target); r.setClearColor(back, alpha); r.autoClear = clear; r.info.autoReset = auto; [R.calls, R.triangles, R.points, R.lines] = was; }
  }
}
