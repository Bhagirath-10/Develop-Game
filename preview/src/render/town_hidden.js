// In a scene of the story, while the picture is too heavy for a phone: the parts of the town that stand behind other parts of it are not drawn.
// Before the palace of Hastinapura 110,000 to 145,000 of the town's 150,000 to 225,000 triangles in the picture were behind the walls, in every shot.
// The town lies in pieces (world.js chunkMesh).  When the shot begins, the solid ones are drawn once, small and each in a colour of its own; a piece
// without a single dot in it is left out as long as the shot lasts.  The view is taken wider than the shot, and while the camera goes on it is looked at
// again: whatever comes out from behind a wall is drawn from then on.  Outside scenes, where the player turns the camera himself, nothing of this is done.
import * as THREE from 'three';
const W = 422, H = 195, WIDE = 1.2, CUT = [0.6, 0.35], AGAIN = [0.12, 0.02], EVERY = 3, LOST = [0.9, 0.08];          // (dots; how much wider; metres and radians: since the last picture for a cut, since the last look for a new one, and without a new one too many; pictures between two looks)
const FLAT = /^(road|street|river|water|moat|yard|crop|sand)/;
// a piece that may stand before others and be left out itself: solid, closed, and without a shadow of its own in the picture
const solid = (c) => { const m = c.material; return !!c.isBatchedMesh && !c.userData.isGround && m && !Array.isArray(m) && !m.transparent && !m.alphaTest && !m.alphaMap && !FLAT.test(m.name || ''); };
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

export class TownHidden {
  constructor(renderer) {
    this.r = renderer; this.on = false; this.mats = {}; this.busy = 0; this.turn = 0; this.wait = 0; this.stats = { looks: 0, hidden: 0, off: null };
    this.pos = new THREE.Vector3(0, 1e9, 0); this.dir = new THREE.Vector3(); this.pos0 = this.pos.clone(); this.zoom = 0; this.dir0 = new THREE.Vector3(); this.d = new THREE.Vector3();
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false;
  }
  // every picture, after world.cull.  want: a scene runs and its picture is heavy (once begun it stays until the scene ends, or it would come and go with the weight)
  update(world, camera, scene, heavy) {
    if (this.stats.off) return;
    if (!scene) { if (this.on) { this.on = false; this.show(world, camera); } return; }
    camera.getWorldDirection(this.d); const p = camera.getWorldPosition(this.now || (this.now = new THREE.Vector3())), step = p.distanceTo(this.pos0), bend = this.d.angleTo(this.dir0), begun = !this.on;
    this.pos0.copy(p); this.dir0.copy(this.d); if (!this.on && !heavy) return; this.on = true; this.wait--;
    const zoom = camera.projectionMatrix.elements[0], gone = p.distanceTo(this.pos), bent = this.d.angleTo(this.dir), cut = begun || step > CUT[0] || bend > CUT[1] || zoom < this.zoom * 0.95;          // (a lens grown wider shows what nobody has looked at)
    if (cut) this.look(world, camera, true); else if (this.wait <= 0 && !this.busy && (gone > AGAIN[0] || bent > AGAIN[1])) this.look(world, camera, false); else if ((gone > LOST[0] || bent > LOST[1]) && this.any) this.show(world, camera);
  }
  show(world, camera) { this.turn++; this.busy = 0; this.any = false; this.stats.hidden = 0; for (const e of world.tiles.values()) for (const c of e.pieces || []) c.userData.hid = null; world.cullAt = null; world.cull(camera.position); }
  pieces(world) { const l = []; for (const e of world.tiles.values()) if (e.group.visible) for (const c of e.pieces || []) if (c.visible && solid(c)) l.push(c); return l; }
  // cut: a new shot, read at once (the picture that follows is the first of it); else what has come into view since, read when it is ready
  look(world, camera, cut) {
    const was = new Map(); for (const e of world.tiles.values()) for (const c of e.pieces || []) { was.set(c, c.userData.hid); c.userData.hid = null; } world.cullAt = null; world.cull(camera.position);
    const list = this.pieces(world), base = []; let n = 1; for (const c of list) { base.push(n); n += c.userData.boxes.length; }
    this.pos.copy(this.now); this.dir.copy(this.d); this.wait = EVERY; this.zoom = camera.projectionMatrix.elements[0]; const turn = ++this.turn; this.stats.looks++;
    const seen = (px) => {
      const see = new Uint8Array(n); for (let i = 0; i < px.length; i += 4) { const id = px[i] + px[i + 1] * 256 + px[i + 2] * 65536; if (id < n) see[id] = 1; }
      const fresh = cut || !this.any; let hid = 0; list.forEach((c, k) => { if (c.castShadow) return; const m = c.userData.boxes.length, h = fresh || !c.userData.hid ? new Uint8Array(m).fill(fresh ? 1 : 0) : c.userData.hid; for (let i = 0; i < m; i++) { if (see[base[k] + i]) h[i] = 0; hid += h[i]; } c.userData.hid = h; });
      this.any = hid > 0; this.stats.hidden = hid; world.cullAt = null; world.cull(camera.position);
    };
    try {
      this.draw(list, base, camera); const px = this.px || (this.px = new Uint8Array(W * H * 4));
      if (cut) { this.busy = 0; this.r.readRenderTargetPixels(this.rt, 0, 0, W, H, px); seen(px); return; }
      for (const [c, h] of was) c.userData.hid = h; world.cullAt = null; world.cull(camera.position); this.busy = turn;
      this.r.readRenderTargetPixelsAsync(this.rt, 0, 0, W, H, px).then(() => { if (this.busy === turn && this.on) seen(px); if (this.busy === turn) this.busy = 0; }).catch((e) => this.fault(e, world, camera));
    } catch (e) { this.fault(e, world, camera); }
  }
  fault(e, world, camera) { this.stats.off = String(e).slice(0, 120); this.on = false; this.show(world, camera); console.warn('town_hidden: off', e); }
  draw(list, base, camera) {
    const r = this.r, cam = this.cam, R = r.info.render, was = [R.calls, R.triangles, R.points, R.lines], auto = r.info.autoReset, target = r.getRenderTarget(), back = r.getClearColor(this.col || (this.col = new THREE.Color())).clone(), alpha = r.getClearAlpha(), clear = r.autoClear, mats = list.map((c) => c.material);
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    camera.updateMatrixWorld(); cam.matrixWorld.copy(camera.matrixWorld); cam.matrixWorldInverse.copy(camera.matrixWorldInverse); cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrix.elements[0] /= WIDE; cam.projectionMatrix.elements[5] /= WIDE; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    list.forEach((c, k) => { const s = c.material.side, key = s + ' ' + k, m = this.mats[key] || (this.mats[key] = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { base: { value: 0 } }, side: s })); m.uniforms.base.value = base[k]; c.updateWorldMatrix(true, false); c.material = m; });
    this.scene.children = list;          // (they stay the town's: only this one picture is taken of them)
    try { r.info.autoReset = false; r.autoClear = true; r.setClearColor(0xffffff, 1); r.setRenderTarget(this.rt); r.render(this.scene, cam); }
    finally { list.forEach((c, k) => { c.material = mats[k]; }); this.scene.children = []; r.setRenderTarget(target); r.setClearColor(back, alpha); r.autoClear = clear; r.info.autoReset = auto; [R.calls, R.triangles, R.points, R.lines] = was; }
  }
}
