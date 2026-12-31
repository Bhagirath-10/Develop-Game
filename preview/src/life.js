// Street life near the walker: village props (pipeline/props.py) placed by pipeline/life_plan.py into each tile's
// placements (place.life). Only props within `far` metres are drawn, as instanced copies of each prop model:
// the full model (<id>_LOD0) within `lod0` metres, the light one (<id>_LOD1) beyond. Rebuilt with the near trees
// (every 8 m of movement). Animals are NearAnimals below.
// On phones each kind is a draw, a second one for its light model, and thirty kinds stand in every street: a thing ends
// there where it is too small to be missed (`ends`: metres for every metre of its size; quality.js nearGoods), not nearer
// than 20 m, and comes 3 m before it goes; carts, stalls, wells and sheds stay as far as before.  In a scene and through
// a lens all of them stand: its eye may be far from the hero.  And a kind of which no copy is in the picture is not drawn.
import { plainAll } from './render/plain.js';
import * as THREE from 'three';
import { cutout, RQ } from './render/quality.js';
import { memory, letGo } from './render/memory.js';
import { gltfLoader, lineLost } from './gltf.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { animalView, crowd } from './render/crowd.js';
import { beastsDrawn } from './render/beasts_drawn.js';
import { sightCut } from './render/sightcut.js';
import { footOf, stillShade, shadeUnder } from './render/ground_shade.js';
import { content } from './ui/content.js';

const gltf = gltfLoader();
const loadGLB = (url) => new Promise((ok, fail) => gltf.load(url, ok, undefined, fail));
const CAP = 400;                    // most copies of one prop model per LOD drawn at once

export class NearProps {
  // manifest.life.props = { dir, catalogue: [{ id, ... }] }; opts: { shadows, far, lod0 }
  constructor(manifest, base, opts = {}) {
    this.group = new THREE.Group(); this.group.name = 'near_props';
    this.far = opts.far ?? 120; this.ends = opts.ends || 0; this.whole = false; this.had = new Set(); this.lod0 = opts.lod0 ?? 35; this.shadows = !!opts.shadows;
    this.models = new Map();          // id -> { lod: [[{ im, local }], [{ im, local }]] }
    this.ready = false; this.shown = 0; this.blockers = [];
    const lib = manifest.life && manifest.life.props;
    if (!lib) { this.loading = Promise.resolve(); return; }
    this.base = base + lib.dir; this.known = new Set(lib.catalogue.map((p) => p.id)); this.asked = new Map(); this.used = new Map();
    // On a phone a kind is read when one of it comes near (fetch below), and let go when none has been near for a while on one with little memory:
    // all of them at the start were 30 files and 60 MB of pictures, half of them for a market he had not come to yet
    this.lazy = RQ.phone; if (this.lazy) { this.loading = Promise.resolve(); this.ready = true; letGo('goods', (hard) => this.forget(hard ? 0 : 5000)); return; }
    // (a model still to come in the phone app's download is added when it is in: onLate, World.startLife)
    this.loading = Promise.all(lib.catalogue.map((p) => this.fetch(p.id))).then(() => { this.ready = true; });
  }
  fetch(id, late = false) {
    if (this.asked.has(id)) return this.asked.get(id); if (!this.known || !this.known.has(id)) return Promise.resolve(null);
    const url = this.base + id + '.glb', here = content.has(url);
    // (lost with the line: every half minute again, ten times; the jars and baskets of that kind were missing in every street)
    const get = (n) => loadGLB(url).then(async (g) => { if (this.warm) await this.warm(g.scene); this.add(id, g); if ((late || !here || n) && this.onLate) this.onLate(); }).catch((e) => { if (lineLost(e) && n < 10) setTimeout(() => get(n + 1), 30000); return null; });
    const one = get(0), out = here ? one : Promise.resolve(null); this.asked.set(id, out); return out;
  }
  // a kind near him that is not in: asked for, the nearest first, two at a time (four where one of it should stand in the picture already: set down in a town)
  want(id, now, most = 2) { this.used.set(id, now); if (this.asked.has(id) || (this.busy = this.busy || 0) >= most) { if (!this.asked.has(id)) this.more = true; return; } this.busy++; this.fetch(id, true).finally(() => { this.busy--; if (this.more) { this.more = false; if (this.onLate) this.onLate(); } }); }
  // the kinds that nobody has been near for so long (ms); -> how many went
  forget(ms) {
    const now = performance.now(); let n = 0;
    for (const [id, md] of [...this.models]) {
      if (now - (this.used.get(id) || 0) <= ms || [...md.lod[0], ...md.lod[1]].some(({ im }) => im.count)) continue;
      this.models.delete(id); this.asked.delete(id); n++; const all = new Set([...md.lod[0], ...md.lod[1]].map((x) => x.im));
      for (const im of all) { this.group.remove(im); im.geometry.dispose(); const m = im.material; for (const v of Object.values(m)) if (v && v.isTexture) v.dispose(); m.dispose(); im.dispose(); }
    }
    return n;
  }

  add(id, g) {
    g.scene.updateMatrixWorld(true);
    const lod = [0, 1].map((n) => {
      const node = g.scene.getObjectByName(`${id}_LOD${n}`); const parts = [];
      if (!node) return parts;
      node.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        if (/^stall_|^cloth_line/.test(id)) sightCut(m);           // the follow camera sees through a stall's awning (render/sightcut.js)
        cutout(m); for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 4;
        const im = new THREE.InstancedMesh(o.geometry, m, CAP);
        // the bounds are made again with every update(), so a model whose copies are all behind the camera is not drawn
        im.count = 0; im.frustumCulled = true; im.receiveShadow = true; im.castShadow = this.shadows && n === 0;
        im.name = `${id}_LOD${n}`; const b = o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere); im.userData.round = (b.radius + b.center.length()) * o.matrixWorld.getMaxScaleOnAxis() + 0.5; this.group.add(im); parts.push({ im, local: o.matrixWorld.clone() });
      });
      return parts;
    });
    if (!lod[1].length) lod[1] = lod[0];
    const whole = g.scene.getObjectByName(`${id}_LOD0`);
    // its size as the eye has it: the side of a square as large as its face (a pot 0.4 m, a cot 1.1, a stall 3.1)
    const b = new THREE.Box3(); for (const { im, local } of lod[0]) { im.geometry.computeBoundingBox(); b.union(im.geometry.boundingBox.clone().applyMatrix4(local)); }
    // the sacks' model hangs 17 cm over its own ground, their shadow beside them: set down (only they; another thing may hang on purpose)
    const down = new THREE.Matrix4().makeTranslation(0, id === 'sacks' ? -b.min.y : 0, 0); if (id === 'sacks') for (const l of new Set(lod)) for (const x of l) x.local.premultiply(down);
    const d = b.getSize(new THREE.Vector3()); this.models.set(id, { lod, foot: whole && !/^cloth_line|mat$|drying/.test(id) ? footOf(whole) : null, node: whole ? whole.matrixWorld.clone().premultiply(down) : null, size: Math.sqrt(d.y * Math.max(d.x, d.z)) || 0 });
  }

  // world: the World (tiles, each with group and place); centre: walker position (three.js, relative to the origin)
  update(world, centre) {
    if (!this.ready) return;
    const t0 = performance.now(); if (this.lazy && memory.row.dropMs <= 20000 && t0 - (this.lookedAt || 0) > 15000) { this.lookedAt = t0; this.forget(memory.row.dropMs < 20000 ? 40000 : 90000); }          // (a phone of 4 GB too, later: each kind is 4 MB there, and it kept all 39 it had ever passed)
    const counts = new Map(); const pm = new THREE.Matrix4(), wm = new THREE.Matrix4(), q = new THREE.Quaternion();
    const p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
    const wants = new Map(), lacks = this.lazy ? (id, d2) => { const w = wants.get(id); if (w === undefined || d2 < w) wants.set(id, d2); } : null;
    const near2 = this.lod0 * this.lod0, had = this.had, now = new Set(), short = this.ends > 0 && !this.whole; let shown = 0; const dark = [] /* the soft patches under them, render/ground_shade.js */; this.at = centre.clone();
    for (const md of this.models.values()) md.end = short && md.size < 1.6 ? Math.min(this.far, Math.max(20, md.size * this.ends)) : this.far;
    for (const e of world.tiles.values()) {
      const life = e.place.life || []; const ox = e.group.position.x, oz = e.group.position.z;
      for (const t of life) {
        if (t.type !== 'prop') continue;
        const dx = ox + t.pos[0] - centre.x, dz = oz - t.pos[1] - centre.z, d2 = dx * dx + dz * dz;
        if (d2 > this.far * this.far) { if (lacks && d2 < (this.far + 60) ** 2) lacks(t.id, d2); continue; }
        if (lacks) lacks(t.id, d2);
        const md = this.models.get(t.id); if (!md) continue;
        if (md.end < this.far && d2 > (had.has(t) ? md.end + 3 : md.end) ** 2) continue;
        const n = d2 < near2 || md.lod[1] === md.lod[0] ? 0 : 1; const key = t.id + n; const c = counts.get(key) || 0;
        if (c >= CAP) continue;
        p.set(t.pos[0], t.z ?? 0, -t.pos[1]); q.setFromAxisAngle(up, t.rot || 0);
        pm.copy(e.group.matrixWorld).multiply(wm.compose(p, q, one));
        for (const { im, local } of md.lod[n]) im.setMatrixAt(c, wm.multiplyMatrices(pm, local));
        if (md.foot && d2 < 1600) dark.push({ matrix: pm.clone().multiply(md.node), foot: md.foot });
        counts.set(key, c + 1); shown++; now.add(t);
      }
    }
    this.had = now; if (wants.size) for (const [id, d2] of [...wants].sort((a, b) => a[1] - b[1])) this.want(id, t0, d2 < this.far * this.far ? 4 : 2);
    for (const [id, md] of this.models) md.lod.forEach((parts, n) => {
      if (n === 1 && parts === md.lod[0]) return;              // no LOD1: LOD0 serves every distance
      // (a kind that lies as it lay is not sent again and does not count as laid out anew; `born`: how often one came where none was, or all went.  A kind that comes late,
      // read one after the other on a phone, brought back all the houses the look had hidden in the middle of a scene, render/town_hidden.js: 117 pieces and 512,000 triangles instead of 99 and 315,000)
      for (const { im } of parts) {
        const had = im.count, u = im.userData; im.count = counts.get(id + n) || 0; im.visible = im.count > 0; if (!im.count) { if (had) u.born = (u.born || 0) - 1; u.lay = 0; continue; }
        const M = im.instanceMatrix.array, B = new Uint32Array(M.buffer, M.byteOffset, im.count * 16); let lay = im.count; for (let i = 0; i < B.length; i++) lay = Math.imul(lay ^ B[i], 16777619) + 1 | 0; if (had === im.count && u.lay === lay) continue; u.lay = lay; if (!had) u.born = (u.born || 0) + 1;
        im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, im.count * 16); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
      }
    });
    stillShade(dark);
    this.blockers = [];               // the close props (full models) the follow camera keeps out of
    for (const md of this.models.values()) for (const { im } of md.lod[0]) if (im.count) this.blockers.push(im);
    this.shown = shown;
  }

  // every picture on a phone: the light models of a kind are drawn only while one of them is in the picture (three.js asks for
  // the ball round all of them, and that one lies round the hero).  The full ones, near him, stay: they throw shadows.
  look(camera) {
    if (!this.ready) return; camera.updateMatrixWorld(); this.group.updateWorldMatrix(true, false);
    _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.group.matrixWorld));
    for (const md of this.models.values()) if (md.lod[1] !== md.lod[0]) for (const { im } of md.lod[1]) {
      if (!im.count) continue; const e = im.instanceMatrix.array; let any = false; _s.radius = im.userData.round;
      for (let i = 0; i < im.count && !any; i++) { _s.center.fromArray(e, i * 16 + 12); any = _f.intersectsSphere(_s); }
      im.visible = any;
    }
  }
}
const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere();

// Animals near the walker (pipeline/animals.py): the closest `max` animals in place.life within `far` metres are
// skinned copies playing their clip (idle, graze, peck, sniff; a walker paces up and down a few metres). Copies are
// reused as the walker moves; the rest are not drawn. tick(dt) runs every frame, update() with the near props.

// the animals of the streets, loaded at the start; every other one of the catalogue (elephants, deer, birds: about 1 to 2 MB
// each) only when a tile has one near the walker or somebody asks for it: need(id)
export const STREET_ANIMALS = new Set(['cow', 'bullock', 'calf', 'goat', 'dog', 'chicken', 'horse']);

const TUFT = /hair|feather/i;
export class NearAnimals {
  // manifest.life.animals = { dir, catalogue: [{ id, clips }] }; opts: { shadows, far, max }
  constructor(manifest, base, opts = {}) {
    this.group = new THREE.Group(); this.group.name = 'near_animals';
    this.far = opts.far ?? 80; this.max = opts.max ?? 24; this.shadows = !!opts.shadows;
    this.src = new Map(); this.live = new Map(); this.free = new Map(); this.ready = false; this.shown = 0;
    const lib = manifest.life && manifest.life.animals;
    if (!lib || !this.max) { this.loading = Promise.resolve(); return; }
    letGo('animals', () => this.forget()); this.base = base + lib.dir; this.list = new Map(lib.catalogue.map((a) => [a.id, a])); this.asked = new Map();
    this.loading = Promise.all(lib.catalogue.filter((a) => STREET_ANIMALS.has(a.id)).map((a) => {
      const here = content.has(this.base + a.id + '.glb'), one = this.need(a.id, !here);
      return here ? one : null;
    })).then(() => { this.ready = true; });
  }

  // the model of an animal: { g, clips } when it is in, null when there is none.  late: tell the world when it comes
  need(id, late = true) {
    const a = this.list && this.list.get(id); if (!a) return Promise.resolve(null);
    if (!this.asked.has(id)) this.asked.set(id, loadGLB(this.base + id + '.glb').then((g) => {
      // (a model of two materials comes as a group: its parts are <id>_LOD1_1, <id>_LOD1_2; both models used to be drawn)
      g.scene.traverse((o) => { if (o.isMesh && /_LOD1(_\d+)?$/.test(o.name)) o.visible = false; });
      plainAll(g.scene);
      this.src.set(id, { g, clips: a.clips || {} });
      if (late && this.onLate) this.onLate();
      return this.src.get(id);
    }).catch(() => { setTimeout(() => this.asked.delete(id), 20000); return null; }));          // (it did not come: the next who wants one after a while asks again)
    return this.asked.get(id);
  }

  // the models as their copies are drawn (for making their shaders before the first copy is shown)
  models() {
    const scenes = [...this.src.values()].map((s) => s.g.scene);
    for (const sc of scenes) sc.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    return { traverse: (fn) => { for (const sc of scenes) sc.traverse(fn); } };
  }

  take(id) {
    const pool = this.free.get(id); if (pool && pool.length) return pool.pop();
    const s = this.src.get(id); const o = cloneSkinned(s.g.scene);
    const full = [], simple = [];                                  // (the tufts of mane and tail and a hen's feathers lie on the body's own shadow: a draw each for nothing)
    o.traverse((c) => { if (c.isMesh) { c.userData.casts = this.shadows && !TUFT.test((c.material && c.material.name) || ''); c.castShadow = c.userData.casts; c.receiveShadow = true; c.frustumCulled = false; (/_LOD1(_\d+)?$/.test(c.name) ? simple : full).push(c); } });
    return { o, mixer: new THREE.AnimationMixer(o), id, full, simple, far: false };
  }

  update(world, centre) {
    if (!this.ready) return;
    const near = [];
    for (const e of world.tiles.values()) {
      const life = e.place.life || []; const ox = e.group.position.x, oz = e.group.position.z;
      for (let i = 0; i < life.length; i++) {
        const t = life[i]; if (t.type !== 'animal') continue;          // (known by its entry, not its number: the list gets shorter when houses give way, land/open_ground.js yardsLeft)
        const x = ox + t.pos[0], z = oz - t.pos[1], d2 = (x - centre.x) ** 2 + (z - centre.z) ** 2;
        if (this.keepOut && this.keepOut(x, z)) continue;            // (no cattle on the sand of the arena or in a stall: scene_places.js)
        if (!this.src.has(t.id)) { if (d2 < this.far * this.far) this.need(t.id); continue; }
        if (d2 < this.far * this.far) near.push({ key: t, t, x, z, y: (t.z ?? 0) + e.group.position.y, d2 });
      }
    }
    near.sort((a, b) => a.d2 - b.d2); const keep = beastsDrawn(near, this.live, this.max, (n) => animalView(this.live.get(n.key).o.position).seen);          // (never one that he sees: render/beasts_drawn.js)
    for (const [key, a] of this.live) if (!keep.has(key)) {                // gone out of range: back to the pool
      this.group.remove(a.o); a.mixer.stopAllAction(); this.live.delete(key);
      if (!this.free.has(a.id)) this.free.set(a.id, []); this.free.get(a.id).push(a);
    }
    for (const [key, n] of keep) {
      if (this.live.has(key)) continue;
      const a = this.take(n.t.id); const s = this.src.get(n.t.id);
      const want = n.t.clip || 'idle'; const clip = THREE.AnimationClip.findByName(s.g.animations, want) || THREE.AnimationClip.findByName(s.g.animations, 'idle') || s.g.animations[0];
      a.mixer.stopAllAction(); const act = a.mixer.clipAction(clip); act.time = ((n.x * 7.31 + n.z * 3.17) % 1 + 1) % 1 * clip.duration; act.play();
      const sp = (s.clips[want] && s.clips[want].speed) || 0;
      a.base = { x: n.x, y: n.y, z: n.z, rot: n.t.rot || 0 }; a.pace = sp > 0 && /walk|trot/.test(want) ? { speed: sp, len: 3 + (n.d2 % 3), s: 0, dir: 1 } : null;
      a.o.position.set(n.x, n.y, n.z); a.o.rotation.set(0, a.base.rot, 0);
      this.group.add(a.o); shadeUnder(a.o); this.live.set(key, a);
    }
    this.shown = this.live.size;
  }
  // the spare copies, and the models of kinds of which none is about; -> how many
  forget() {
    let n = 0; for (const L of this.free.values()) { for (const a of L) { a.mixer.uncacheRoot(a.o); a.o.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); }); n++; } L.length = 0; }
    return n;
  }

  // a walker's forward in three.js: the head points to glTF +Z (Blender -Y), so forward(rot) = (sin rot, 0, cos rot).
  // On the phone tier (src/render/crowd.js) an animal out of view is not drawn and steps now and then, a far one every
  // other or fourth frame (the time it missed is made up in its next step).
  tick(dt, world) {
    for (const a of this.live.values()) {
      a.acc = (a.acc || 0) + dt;
      if (crowd.on) {
        const v = animalView(a.o.position); a.o.visible = v.seen;
        a.wait = ((a.wait ?? Math.floor(Math.random() * 4)) + 1) % v.k;
        if (a.wait !== 0) continue;
      } else a.o.visible = true;
      // a few steps away its simple version does (a third of the triangles)
      if (a.simple.length) {
        const far = a.o.position.distanceTo(crowd.cam) > (crowd.on ? 10 : 26) - (a.far ? 1.5 : 0);
        if (far !== a.far) { a.far = far; for (const c of a.full) c.visible = !far; for (const c of a.simple) c.visible = far; if (far) a.bare = false; }
        // (and from where a tuft is not two dots of the picture any more, it goes without: a draw for each beast)
        if (crowd.on && a.far) { const d = a.o.position.distanceTo(crowd.cam), bare = d > (a.id === 'chicken' ? 34 : 48) - (a.bare ? 2 : 0); if (bare !== a.bare) { a.bare = bare; for (const c of a.simple) if (TUFT.test(c.material.name)) c.visible = !bare; } }
      }
      // the phone's sun shadow reaches 26 m each way from the hero (quality.js sunShadow.box): an animal farther off was drawn into it for nothing
      if (crowd.on && this.shadows) { const cast = a.o.position.distanceTo(crowd.cam) < 33; if (cast !== a.cast) { a.cast = cast; for (const c of a.full) c.castShadow = cast && c.userData.casts; for (const c of a.simple) c.castShadow = cast && c.userData.casts; } }
      const step = Math.min(a.acc, 0.3); a.acc = 0;
      a.mixer.update(step);
      const p = a.pace; if (!p) continue;
      p.s += p.dir * p.speed * step; if (Math.abs(p.s) > p.len) { p.s = Math.sign(p.s) * p.len; p.dir = -p.dir; }
      const r = a.base.rot + (p.dir > 0 ? 0 : Math.PI);
      const fx = Math.sin(a.base.rot), fz = Math.cos(a.base.rot);
      a.o.position.set(a.base.x + fx * p.s, a.base.y, a.base.z + fz * p.s); a.o.rotation.y = r;
      if (world) { const h = world.heightAt(a.o.position, false); if (h !== null) a.o.position.y = h; }
    }
  }
}
