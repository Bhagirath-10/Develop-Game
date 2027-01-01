// The city people's small things in two draws (city_life.js): every load, veil, shawl and rope in one batch, every soft
// patch under the feet in another.  Each of them was a draw of its own, two or three a person.  The meshes stay where they
// hang (they give the place), on no layer, so they are not drawn; the batch takes their places over just before it is
// drawn.  And on the phone tier only the few nearest wear the whole body, the others the far one of people.js (one draw).
import * as THREE from 'three';
import { crowd } from '../render/crowd.js';
import { thinMesh } from './city_look.js';

const THIN = 17, BEAST = 12, BEAST_TRIS = 2200, MAX = 96, WHITE = new THREE.Color(1, 1, 1), NONE = 0;
// position, normal, colour, index: what a batch wants of each piece alike
function plain(g, uv) {
  const n = g.attributes.position.count, o = new THREE.BufferGeometry(); const copy = (a, k) => { const f = new Float32Array(n * k); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) f[i * k + j] = a.getComponent(i, j); return new THREE.BufferAttribute(f, k); };
  o.setAttribute('position', copy(g.attributes.position, 3)); o.setAttribute('normal', copy(g.attributes.normal, 3));
  if (uv) o.setAttribute('uv', copy(g.attributes.uv, 2)); else o.setAttribute('color', g.attributes.color ? copy(g.attributes.color, 3) : new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  o.setIndex(g.index ? [...g.index.array] : Array.from({ length: n }, (_, i) => i)); return o;
}
class Batch {
  // fill(batch): called just before it is drawn, puts every thing there is with put()
  constructor(name, max, verts, idx, material, fill, uv = false) {
    const m = (this.mesh = new THREE.BatchedMesh(max, verts, idx, material)); m.name = name; m.frustumCulled = false; m.sortObjects = false; m.perObjectFrustumCulled = true; m.raycast = () => {}; m.receiveShadow = !uv; m.castShadow = false;
    this.max = max; this.uv = uv; this.ids = new Map(); this.made = 0; this.n = 0; this.was = 0; this.frame = -1; this.fill = fill;
    const draw = m.onBeforeRender, shade = m.onBeforeShadow, take = () => { this.n = 0; fill(this); for (let i = this.n; i < this.was; i++) m.setVisibleAt(i, false); this.was = this.n; };
    m.onBeforeRender = function (...a) { take(); draw.apply(this, a); }; m.onBeforeShadow = function (...a) { take(); shade.apply(this, a); };
  }
  id(g) { let k = this.ids.get(g); if (k === undefined) { try { k = this.mesh.addGeometry(plain(g, this.uv)); } catch { k = -1; } this.ids.set(g, k); } return k; }
  put(geo, matrix, colour) {
    const k = this.id(geo); if (k < 0 || this.n >= this.max) return; const m = this.mesh, i = this.n++;
    if (i >= this.made) { m.addInstance(k); this.made++; } else if (m.getGeometryIdAt(i) !== k) m.setGeometryIdAt(i, k);
    m.setMatrixAt(i, matrix); if (!this.uv) m.setColorAt(i, colour || WHITE); if (i >= this.was || !m.getVisibleAt(i)) m.setVisibleAt(i, true);
  }
  dispose() { if (this.mesh.parent) this.mesh.parent.remove(this.mesh); this.mesh.dispose(); this.mesh.material.dispose(); }
}

export class CityDraw {
  constructor(life) { this.life = life; this.things = null; this.feet = null; this.near = []; }
  // (the test's row of all of them, or those in the street)
  who() { return this.life.lined || this.life.live; }
  // (once there is somebody)
  make() {
    let top = this.life.world.root; while (top.parent) top = top.parent; const L = this.life;
    this.things = new Batch('city_things', MAX, 16000, 60000, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide, name: 'acting_props' }), (b) => {
      for (const n of this.who()) { if (!n.rig.root.visible || !n.obj.visible) continue; this.one(b, n.load.mesh); this.one(b, n.ward.veil); this.one(b, n.ward.mantle); this.one(b, n.ward.shawl); if (n.still && n.tl.post && n.toolM) for (const m of n.toolM) this.one(b, m); }
      for (const f of L.fallen) this.one(b, f.m); for (const q of L.beasts) if (q.rope && q.rope.visible) this.one(b, q.rope);
    });
    this.things.mesh.castShadow = !crowd.on; const c = this.who().find((n) => n.rig.contact); top.add(this.things.mesh);
    if (c) { this.feet = new Batch('city_feet', 72, 8, 12, c.rig.contact.material.clone(), (b) => { for (const n of this.who()) { const m = n.rig.contact; if (m && m.visible && n.rig.root.visible && n.obj.visible) { m.layers.mask = NONE; if (this.flat) b.put(this.flat, m.matrixWorld); } } if (this.flat) L.folk.feet((p) => { b.put(this.flat, _m.compose(_at.set(p.x - L.ox, p.g + 0.02, L.oy - p.y), _turn.setFromAxisAngle(UP, p.yaw), SOLE)); }); }, true); this.feet.mesh.renderOrder = -3; top.add(this.feet.mesh); }
  }
  one(b, m) { if (!m || !m.parent || m.visible === false) return; m.layers.mask = NONE; b.put(m.geometry, m.matrixWorld, m.material.vertexColors ? null : m.material.color); }
  know(m) { if (m) { m.layers.mask = NONE; this.things.id(m.geometry); } }
  // before the picture: what is not drawn by itself, who wears the whole body
  frame(most) {
    const L = this.life, W = this.who(); if (!this.things) { if (!W.length) return; this.make(); }
    this.things.mesh.visible = W.length > 0 || L.fallen.length > 0; if (this.feet) this.feet.mesh.visible = W.length > 0;
    // (a shape new to a batch goes in now: put in while three.js already draws it, its corners never reach the card)
    for (const n of W) { this.know(n.load.mesh); this.know(n.ward.veil); this.know(n.ward.mantle); this.know(n.ward.shawl); if (n.still && n.toolM) for (const m of n.toolM) this.know(m); const c = n.rig.contact; if (c) { c.userData.city = true; c.layers.mask = NONE; if (this.feet && !this.flat) this.feet.id(this.flat = c.geometry); } }
    for (const f of L.fallen) this.know(f.m); for (const q of L.beasts) this.know(q.rope);
    if (!crowd.on) return;
    // further off: a third of the far body's triangles, and of the led animal's (a step back before it is whole again)
    for (const n of W) { const d = n.obj.position.distanceTo(crowd.cam); n.ward.further(n.ward.thin ? d > THIN - 2 : d > THIN); }
    for (const b of L.beasts) {
      const d = b.pos.distanceTo(crowd.cam), on = b.thin ? d > BEAST - 1.5 : d > BEAST; if (on === !!b.thin) continue; b.thin = on;
      if (!b.a.whole) { b.a.whole = []; b.a.o.traverse((o) => { if (o.isMesh && o.geometry.index) b.a.whole.push([o, o.geometry]); }); }
      for (const [o, g] of b.a.whole) { o.geometry = on && !/hair/i.test(o.material.name || '') ? thinMesh(g, BEAST_TRIS) : g; }
    }
    // the nearest few in view keep the whole body (one who has it keeps it until another is a good step nearer)
    const l = this.near; l.length = 0; for (const n of W) if (n.rig.far && n.rig.root.visible && n.rig.detailOn !== false) { n.camD = n.obj.position.distanceTo(crowd.cam) - (n.whole ? 1.3 : 0); l.push(n); } else n.whole = false;
    if (l.length > 1) l.sort(byCam); for (let i = 0; i < l.length; i++) { const n = l[i], rig = n.rig; n.whole = i < most; if (n.whole) continue; rig.detailOn = false; for (const o of rig.detail || []) o.visible = false; for (const o of rig.far.hide) o.visible = false; rig.far.mesh.visible = true; }
  }
  dispose() { for (const b of [this.things, this.feet]) if (b) b.dispose(); this.things = this.feet = this.flat = null; }
}
const _m = new THREE.Matrix4(), _at = new THREE.Vector3(), _turn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), SOLE = new THREE.Vector3(0.75, 1, 0.62);
const byCam = (a, b) => a.camD - b.camD;
