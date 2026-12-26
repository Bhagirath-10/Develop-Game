// Shaders made in small slices (main.js precompile, and each part that streams in behind the title).
//
// renderer.compile(scene) sends every new shader of a scene off to the GPU side at once.  Where the browser makes them
// one after the other (software graphics such as SwiftShader in the Android emulator, many phones), the first question
// the page then asks about any of them (three.js asks when the shader is first used) waits for ALL of them: one task
// of tens of seconds on a slow phone, with nothing drawn and no input taken.  Here the scene is gone through one object
// at a time: an object whose material needs a new shader has it made (with KHR_parallel_shader_compile a few side by
// side, polled without waiting), waited for, and the page gets a frame before the next one.  The total work is the
// same; no single task is longer than one shader.
//
// The objects are compiled against a small stand-in of the scene (copies of its lights, its fog and environment):
// three.js otherwise walks the whole scene for its lights at every compile call.  The shaders are the same ones the
// real frame asks for (three.js keys them by what they need: the numbers of lights and shadows, fog, environment ...),
// so the real frame finds them made.  Where the frame is drawn into a picture first (the image chain of the computer
// tiers), the compile does the same, so the shaders made are the ones the frame uses (not screen variants of them).
//
// The first DRAW with a shader costs again: the graphics driver makes the machine code for that shader with the drawing
// state it is used in (measured in software graphics: 0.3 s each, 41 of them in the first frame of the start: one wait
// of 8 to 10 s).  So each new shader is also drawn with once, one a frame, with a single triangle of the object, just
// before the real picture is made (tick(), main.js), and the GPU is let finish before the next one.
import * as THREE from 'three';
import { span } from './perf.js';

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class ShaderWarmer {
  // renderer, scene, camera; target(): the render target the scene is drawn into (or null: the screen)
  // live(): frames are being drawn (the first draws then wait for tick(); before that they are made at once)
  constructor({ renderer, scene, camera, target = () => null, live = () => false }) {
    Object.assign(this, { renderer, scene, camera, target, live });
    this.drawn = new WeakSet();            // programs drawn with once
    this.waiting = []; this.missed = 0; this.later = []; this.idle = []; this.turn = 0; this.off = false; this.slow = false; this.frustum = new THREE.Frustum(); this.vp = new THREE.Matrix4();
    this.known = new WeakSet(); this.asked = new WeakSet();            // things in the world looked at by hold(), and by ahead()
    const gl = renderer.getContext();
    this.parallel = !!gl.getExtension('KHR_parallel_shader_compile');
    this.seen = new WeakSet();             // programs waited for
    this.done = new Set();                 // object + material keys compiled (the object, its material, its version)
    this.stats = { calls: 0, programs: 0, waitMs: 0, slices: 0, firstDraws: 0, firstDrawMs: 0 };
  }

  // a stand-in scene with copies of the real one's lights (as many, of the same kinds, casting shadows the same way),
  // its fog and its environment; made again when those change
  stage() {
    const lights = [];
    this.scene.traverseVisible((o) => { if (o.isLight && o.layers.test(this.camera.layers)) lights.push(o); });
    const sc = this.scene;
    const key = lights.map((l) => `${l.type}${l.castShadow ? 's' : ''}`).join(',') + `|${sc.fog ? sc.fog.uuid : ''}|${sc.environment ? sc.environment.uuid : ''}`;
    if (this.stageKey !== key) {
      const st = new THREE.Scene();
      for (const l of lights) { const c = l.clone(false); c.castShadow = l.castShadow; st.add(c); if (c.target) st.add(c.target); }
      this.stageScene = st; this.stageKey = key;
    }
    const st = this.stageScene;
    st.fog = sc.fog; st.environment = sc.environment; st.environmentIntensity = sc.environmentIntensity;
    return st;
  }

  // what decides an object's shader besides its material (three.js WebGLPrograms.getParameters)
  static key(o, m) {
    const g = o.geometry, a = g ? g.attributes : {};
    return `${m.id}:${m.version}:${o.isInstancedMesh ? 'i' + (o.instanceColor ? 'c' : '') : ''}${o.isSkinnedMesh ? 's' : ''}${o.isBatchedMesh ? 'b' : ''}` +
      `${o.receiveShadow ? 'r' : ''}${o.isPoints ? 'p' : o.isLine ? 'l' : o.isSprite ? 'S' : ''}:${a.color ? a.color.itemSize : 0}${a.tangent ? 't' : ''}` +
      `${g && g.morphAttributes && g.morphAttributes.position ? 'm' + g.morphAttributes.position.length : ''}`;
  }

  // the objects under root whose shaders are not made yet, one per kind
  todo(root) {
    const out = [], keys = new Set();
    root.traverse((o) => {
      if (o.userData.chunked || o.userData.inJoined) return;                      // a mesh drawn as its pieces (world.js chunkMesh)
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m || m.visible === false) continue;           // never drawn (the walking colliders)
        const k = ShaderWarmer.key(o, m);
        if (this.done.has(k) || keys.has(k)) continue;
        keys.add(k); out.push({ o, k });
      }
    });
    return out;
  }

  // makes the shaders under root; pause(): the caller's break (a frame when its time slice is used up).  One call at a
  // time: a second waits for the first.
  warm(root, pause) {
    const run = (this.queue || Promise.resolve()).then(() => this.run(root, pause));
    this.queue = run.catch(() => null);
    return run;
  }
  async run(root, pause = () => null, soon = false, one = false) {
    if (!root) return;
    const r = this.renderer, list = this.todo(root);
    if (!list.length) return;
    const st = this.stage();
    const batch = this.parallel && !one ? 3 : 1;       // made side by side where the GPU side can
    let fresh = [], objs = [];
    const drawing = [];                        // first draws under way: they go on while the next shaders are made
    for (let i = 0; i < list.length; i++) {
      const { o, k } = list[i];
      const n0 = r.info.programs.length, t = performance.now();
      const rt = r.getRenderTarget(), want = this.target();
      try {
        if (want !== rt) r.setRenderTarget(want);
        r.compile(o, this.camera, st);
      } catch (e) { console.warn('compile', e); } finally { if (want !== rt) r.setRenderTarget(rt); }
      this.done.add(k); this.stats.calls++; objs.push(o);
      span('shader_queue', performance.now() - t);
      for (const p of r.info.programs.slice(n0)) if (!this.seen.has(p)) fresh.push(p);
      if (fresh.length >= batch || (i === list.length - 1 && fresh.length)) { await this.settle(fresh); drawing.push(this.firstDraws(objs, soon)); fresh = []; objs = []; await pause(); }
    }
    await Promise.all(drawing);
    if (!this.live()) await this.gpuDone();      // (in a running game that would be a whole frame's wait for each thing loaded)
  }

  // waits for the given programs: polled between short sleeps where the browser can tell without waiting, then asked
  // for (three.js checks them and reads their uniforms once, here rather than in the middle of a frame)
  async settle(list) {
    const t = performance.now();
    try { this.renderer.getContext().flush(); } catch { /* lost context */ }
    if (this.parallel) {
      for (let k = 0; k < 2000 && list.some((p) => !p.isReady()); k++) await sleep(k < 10 ? 4 : 16);
    }
    for (const p of list) { this.seen.add(p); try { p.getUniforms(); } catch (e) { console.warn('program', e); } }
    const ms = performance.now() - t;
    span('shader_wait', ms); this.stats.programs += list.length; this.stats.waitMs += ms; this.stats.slices++;
  }

  // One draw with each program of these objects that was not drawn with yet: in a running game one a frame.  Before the
  // first frame they are only noted (later): drawView() draws those in the first picture, drawRest() the others behind
  // the title.
  async firstDraws(objs, soon = false) {
    const todo = [];
    for (const o of objs) for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const p = this.renderer.properties.get(m).currentProgram;
      if (p && !this.drawn.has(p)) { this.drawn.add(p); todo.push(o); break; }
    }
    const t = performance.now();
    if (!this.live()) { this.later.push(...todo); return; }
    if (this.slow) { for (const o of todo) this.forget(o); return; }
    {
      // (what the camera does not see waits in the idle queue and keeps nobody waiting)
      const far = todo.filter((o) => !this.inView(o)); for (const o of far) { this.forget(o); this.idle.push({ o, done: () => null }); }
      await Promise.all(todo.filter((o) => !far.includes(o)).map((o) => new Promise((done) => {
        if (this.missed > 1) { done(); return; }           // no frames are drawn now (a menu, a test that draws on demand)
        const job = { o, done }; if (soon) this.waiting.unshift(job); else this.waiting.push(job); this.stats.firstDraws++;
      })));
    }
    if (todo.length) { const ms = performance.now() - t; this.stats.firstDrawMs += ms; this.stats.idle = this.idle.length; span('first_draw', ms); }
  }
  // under the loading screen: those the first picture shows, fourteen at once (the driver makes several side by side), so
  // the wait for them is cut in pieces
  async drawView() {
    this.camera.updateMatrixWorld();
    const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    const seen = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return !o.frustumCulled || o.isBatchedMesh || f.intersectsObject(o); };
    const now = this.later.filter(seen); this.later = this.later.filter((o) => !now.includes(o)); let n = 0;
    for (const o of now) { this.drawOne(o); this.stats.firstDraws++; if (++n % 14 === 0) await this.gpuDone(); }
    await this.gpuDone();
  }
  // the others: every third frame one, and only when nothing else waits (they are behind him: what comes near him goes
  // first, and the first seconds after the title keep their frames)
  async drawRest() {
    const list = this.later.splice(0); for (const o of list) this.forget(o);
    await Promise.all(list.map((o) => new Promise((done) => this.idle.push({ o, done }))));
  }
  // Once a frame: what came into the world since (a horse, a cart, a pot) with a shader that is not made yet is left out
  // of the picture until it is (a frame or a few, one second at most), instead of the picture standing still for it.
  hold(root) {
    const visit = (o) => {
      // (the light body of a person, hidden while the whole one is drawn: its shader is asked for as soon as he is there, or he stays whole for the first pictures of a scene and changes before one's eyes)
      if (!o.visible && o.name === 'far_body' && !this.known.has(o)) { this.known.add(o); if (!this.done.has(ShaderWarmer.key(o, o.material))) this.run({ traverse: (f) => f(o) }).catch(() => null); }
      if (!o.visible || o.isBone) return; if (o.userData.facePart && !o.layers.mask && !this.known.has(o) && !this.asked.has(o)) { this.asked.add(o); this.run({ traverse: (f) => f(o) }).catch(() => null); }          // (the brows of one who shows his back: asked for now, not when he turns round)
      if (o.material && o.layers.mask && !this.known.has(o)) {
        this.known.add(o);
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (mats.some((m) => m && m.visible !== false && !this.done.has(ShaderWarmer.key(o, m)))) {
          const mask = o.layers.mask, back = () => { if (o.layers.mask === 0) o.layers.mask = mask; if (o.userData.coming) { o.userData.coming = false; this.holding--; } };
          o.layers.mask = 0; o.userData.coming = true; this.holding = (this.holding || 0) + 1; this.stats.held = (this.stats.held || 0) + 1; setTimeout(back, 1000);
          this.run({ traverse: (f) => f(o) }, undefined, true).catch(() => null).then(back);
        }
      }
      for (const c of o.children) visit(c);
    };
    visit(root);
  }
  // The whole bodies of a scene's people while they stand there with the light one: their shaders are made one after the other in the background, or the first picture of a new speaker
  // showed him as a doll until they were (hold keeps the old body so long)
  ahead(rig) {
    if (this.asked.has(rig.far)) return; this.asked.add(rig.far); const L = [...rig.far.hide, ...(rig.detail || [])].filter((o) => o && o.material && !this.known.has(o)), rest = () => sleep(16), make = () => this.run({ traverse: (f) => L.forEach(f) }, rest, false, true).catch(() => null).then(() => { rig.made = true; }).then(rest);
    if (rig.soon === 'first') make(); else this.line = (this.line || Promise.resolve()).then(make);          // (a pause for a picture after each new shader and each person; who speaks first waits for nobody)
  }
  // in a frame, before its picture is made (the picture clears what is drawn here): the next waiting draw
  tick(frameMs = 0) {
    this.missed = 0; this.slow = this.off || frameMs > 400;
    // Where a frame takes most of a second anyway (a computer without a graphics card) one draw a frame hides nothing
    // and keeps the loading waiting: there a thing is simply drawn when it is seen, as without all this.
    if (this.slow) { for (const j of [...this.waiting.splice(0), ...this.idle.splice(0)]) { this.forget(j.o); j.done(); } return; }
    const now = this.waiting.splice(0, 1);
    if (!now.length && this.idle.length && ++this.turn % 3 === 0) { const j = this.idle.shift(); if (this.fresh(j.o)) { now.push(j); this.stats.firstDraws++; } else j.done(); }
    for (const j of now) { this.drawOne(j.o); j.done(); }
  }
  // (a frame that is not drawn: after a few of them nobody is kept waiting)
  noFrame() { if ((this.waiting.length || this.idle.length) && ++this.missed > 5) for (const j of [...this.waiting.splice(0), ...this.idle.splice(0)]) j.done(); }
  // does the camera see it?  (a person not placed yet, or a mesh that is never culled: said to be seen)
  inView(o) {
    if (!o.frustumCulled || o.isBatchedMesh || o.isSkinnedMesh) return true;
    let root = o; while (root.parent) root = root.parent; if (root !== this.scene && !o.parent) return true;
    o.updateWorldMatrix(true, false); this.camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    return this.frustum.intersectsObject(o);
  }
  // its shaders are noted as drawn when they are queued: not so for one that only waits for a quiet frame
  forget(o) { for (const m of Array.isArray(o.material) ? o.material : [o.material]) { const p = this.renderer.properties.get(m).currentProgram; if (p) this.drawn.delete(p); } }
  // for the performance display: is the first draw of new shaders spread over frames now?  (?warm=0: never)
  pacing() { return { state: this.off ? 'off' : this.slow ? 'not paced, slow frames' : 'paced', waiting: this.waiting.length + this.idle.length, first: this.stats.firstDraws || 0, held: this.stats.held || 0 }; }
  // has it a shader nothing was drawn with yet?
  fresh(o) { return (Array.isArray(o.material) ? o.material : [o.material]).some((m) => { const p = this.renderer.properties.get(m).currentProgram; return p && !this.drawn.has(p); }); }
  // one triangle of an object, in the stand-in scene, into what the frame is drawn into
  drawOne(o) {
    const r = this.renderer, st = this.stage(), g = o.geometry; if (!g) return;
    const was = { vis: o.visible, cull: o.frustumCulled, start: g.drawRange.start, count: g.drawRange.count, n: o.count, clear: r.autoClear, sm: r.shadowMap.autoUpdate, need: r.shadowMap.needsUpdate, kids: o.children, mask: o.layers.mask };
    const rt = r.getRenderTarget(), want = this.target();
    st.children.push(o);                                   // (his real parent stays: only this one draw goes through the stand-in)
    try {
      o.visible = true; o.frustumCulled = false; o.children = []; o.layers.mask = this.camera.layers.mask;
      if (!Array.isArray(o.material)) g.setDrawRange(was.start, Math.min(3, was.count));
      if (o.isInstancedMesh) o.count = Math.min(1, o.instanceMatrix.count);
      r.autoClear = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
      if (want !== rt) r.setRenderTarget(want);
      r.render(st, this.camera);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) { const p = r.properties.get(m).currentProgram; if (p) this.drawn.add(p); }
    } catch (e) { console.warn('first draw', e); } finally {
      const i = st.children.indexOf(o); if (i >= 0) st.children.splice(i, 1);
      o.visible = was.vis; o.frustumCulled = was.cull; o.children = was.kids; o.layers.mask = was.mask; g.setDrawRange(was.start, was.count); if (o.isInstancedMesh) o.count = was.n;
      r.autoClear = was.clear; r.shadowMap.autoUpdate = was.sm; r.shadowMap.needsUpdate = was.need;
      if (want !== rt) r.setRenderTarget(rt);
    }
  }
  // until the GPU has done what it was sent, without blocking the page
  async gpuDone(max = 4000) {
    const gl = this.renderer.getContext(); if (!gl.fenceSync || gl.isContextLost()) return;
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush();
    for (const t = performance.now(); performance.now() - t < max;) {
      await sleep(4);
      if (gl.isContextLost() || gl.clientWaitSync(f, 0, 0) !== gl.TIMEOUT_EXPIRED) break;
    }
    gl.deleteSync(f);
  }

  // programs made elsewhere (a frame drawn) count as waited for
  markAll() { for (const p of this.renderer.info.programs) { this.seen.add(p); if (!this.later.length) this.drawn.add(p); } }
}
