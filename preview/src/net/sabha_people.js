// Everyone and everything of the Sabha drawn in the world (docs/design/19-multiplayer.md): the other players' Sainiks,
// the bandits of the co-op work, the carts and the grain store, the bird, the race's line and post, and the names over
// heads.  sabha_play.js keeps the rules, the messages and the HUD: it makes one SabhaPeople, tells it the server's
// events (event) and calls update once a frame.
import * as THREE from 'three';
import * as R from '../../../server/sabha/rules.js';
import { pose } from '../people.js';
import { MOVES, track, applyPose } from '../game/player/body.js';
import { makeWeaponMesh } from '../game/player/weapons.js';

const BODY = 'chars/p_sainik/p_sainik.glb';
const DASYU = { Uttariya: [0.07, 0.06, 0.05], Dhoti: [0.22, 0.18, 0.12], Sash: [0.28, 0.05, 0.03], Choli: [0.2, 0.05, 0.03] };
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const tagEl = (cls, parent, text) => { const e = document.createElement('div'); e.className = cls; e.textContent = text; parent.appendChild(e); return e; };

export class SabhaPeople {
  constructor(play) {
    this.S = play; this.g = play.g; this.net = play.net; this.world = play.world; this.phone = play.phone;
    this.loadChar = play.loadChar; this.base = play.base; this.manifest = play.manifest; this.layer = play.hudLayer;
    this.avatars = new Map(); this.dasyus = new Map(); this.group = new THREE.Group(); this.group.name = 'sabha'; play.scene.add(this.group);
    this.marks = { bird: null, post: null, start: null, thing: null };
  }
  update(dt) {
    const seen = new Set();
    for (const [id, buf] of this.net.buf) if (id !== this.net.id) { seen.add(id); this.drawOther(id, buf, dt); }
    for (const id of [...this.avatars.keys()]) if (!seen.has(id)) this.drop(id);
    this.drawDasyus(dt);
    this.drawMarks();
    this.drawTags();
  }
  dropAll() { for (const id of [...this.avatars.keys()]) this.drop(id); }
  clear() {
    this.dropAll();
    for (const [id, d] of this.dasyus) { this.group.remove(d.obj); d.tag.remove(); this.dasyus.delete(id); freeGeometry(d.obj); }
    for (const k of Object.keys(this.marks)) if (this.marks[k]) { this.group.remove(this.marks[k]); this.marks[k] = null; }
  }
  // for the automatic tests (sabha_play.js testApi)
  others() { return [...this.avatars.values()].map((a) => ({ id: a.id, rig: !!a.rig, at: a.last ? a.last.p : null, st: a.last ? a.last.st : null })); }
  drawn(id) { const a = this.avatars.get(id); if (!a) return null; const km = this.world.toWorldKm(a.obj.position); return { x: km.x * 1000, y: km.y * 1000, rig: !!a.rig, visible: !!a.rig && a.obj.visible }; }

  // ---------------------------------------------------------------- the other players' Sainiks
  avatarFor(id) {
    let a = this.avatars.get(id); if (a) return a;
    const info = this.net.players.get(id) || { name: '?', kingdom: 'kuru' };
    const K = R.KINGDOMS.find((k) => k.id === info.kingdom) || R.KINGDOMS[0];
    a = { id, obj: new THREE.Group(), rig: null, loading: true, tag: tagEl('sb-tag', this.layer, info.name), weapon: null, wid: '', move: '', moveT: 0, react: null, phase: Math.random() };
    a.obj.name = 'sabha_' + id; this.group.add(a.obj);
    a.tag.style.setProperty('--k', `rgb(${K.a.map((x) => Math.round(x * 255)).join(',')})`);
    this.avatars.set(id, a);
    const c = this.manifest.characters.find((x) => x.glb === BODY) || { colours: {} };
    this.loadChar(this.base + BODY, { ...c.colours, Uttariya: K.a, Sash: K.b }).then((rig) => {
      a.loading = false; if (!this.avatars.has(id) || !rig) return;
      a.rig = rig; a.obj.add(rig.root); rig.root.position.y = -rig.footY;
      a.hand = rig.bones.socket_hand_R || rig.bones['DEF-hand.R'];
    }).catch(() => { a.loading = false; });
    this.g.hud.setBlip('sabha:p:' + id, { pos: { x: 0, y: 0 }, kind: 'ally' });
    return a;
  }
  drop(id) {
    const a = this.avatars.get(id); if (!a) return;
    this.group.remove(a.obj); a.tag.remove(); this.avatars.delete(id); this.g.hud.clearBlip('sabha:p:' + id); freeGeometry(a.obj);
  }
  drawOther(id, buf, dt) {
    const a = this.avatarFor(id), s = this.net.sample(buf); if (!s) return;
    this.S.toScene(s.p, a.obj.position);
    a.obj.rotation.y = s.yaw;
    a.last = s;
    const bl = this.g.hud.blips.get('sabha:p:' + id); if (bl) bl.pos = this.S.km(s.p);
    if (!a.rig) return;
    pose(a.rig, 0, 1, a.phase);
    a.rig.root.rotation.x = s.st === 'down' ? -1.35 : 0;
    a.rig.root.position.y = s.st === 'down' ? -a.rig.footY + 0.25 : -a.rig.footY;
    // the weapon in his hand
    const wid = s.dr && s.w !== 'fists' && s.w !== 'bow' ? s.w : '';
    if (wid !== a.wid && a.hand) {
      if (a.weapon) a.hand.remove(a.weapon);
      a.weapon = wid ? makeWeaponMesh(wid) : null; a.wid = wid;
      if (a.weapon) { a.hand.add(a.weapon); a.weapon.rotation.set(0, 0, -Math.PI / 2); a.hand.updateWorldMatrix(true, false); a.hand.getWorldScale(_w); a.weapon.scale.setScalar(1 / Math.max(1e-3, _w.x)); }
    }
    // his strike, guard, roll: the same body moves the hero makes (body.js MOVES)
    if (s.at && s.at !== a.move) { a.move = s.at; a.moveT = 0; }
    if (!s.at && a.moveT > 0.6) a.move = '';
    a.moveT += dt;
    const keys = a.move && MOVES[a.move];
    if (keys && Array.isArray(keys)) applyPose(a.rig, a.obj, track(keys, Math.min(1, a.moveT / 0.6)));
    else if (s.bk) applyPose(a.rig, a.obj, MOVES.guardBlade);
    if (a.react && (a.react.t -= dt) > 0) applyPose(a.rig, a.obj, a.react.kind === 'yield' ? MOVES.namaste : MOVES.flinch);
  }
  // what the server said happened, for the bodies to show (sabha_play.js event())
  event(m) {
    if (m.e === 'left' || m.e === 'away') this.drop(m.id);
    else if (m.e === 'hit' && m.to !== this.net.id) this.react(m.to, m.st === 'yielded' ? 'yield' : 'flinch');
  }
  react(id, kind) { const a = this.avatars.get(id) || this.dasyus.get(id); if (a) a.react = { kind, t: 0.45 }; }

  // the bandits of the co-op work, the carts or the grain store
  drawDasyus(dt) {
    const max = this.phone ? 4 : 6, me = this.S.myMetres();
    const list = [...this.net.bandits.values()].map((b) => ({ b, s: this.net.sample(b.buf) })).filter((x) => x.s)
      .sort((x, y) => R.dist2(me, x.s.p) - R.dist2(me, y.s.p)).slice(0, max);
    const keep = new Set(list.map((x) => x.b.id));
    for (const [id, d] of this.dasyus) if (!keep.has(id)) { this.group.remove(d.obj); d.tag.remove(); this.dasyus.delete(id); this.g.hud.clearBlip('sabha:b:' + id); freeGeometry(d.obj); }
    for (const { b, s } of list) {
      let d = this.dasyus.get(b.id);
      if (!d) {
        d = { id: b.id, obj: new THREE.Group(), rig: null, tag: tagEl('sb-tag dasyu', this.layer, ''), react: null, phase: Math.random() };
        this.group.add(d.obj); this.dasyus.set(b.id, d);
        const c = this.manifest.characters.find((x) => x.glb === BODY) || { colours: {} };
        this.loadChar(this.base + BODY, { ...c.colours, ...DASYU }).then((rig) => {
          if (!this.dasyus.has(b.id) || !rig) return; d.rig = rig; d.obj.add(rig.root); rig.root.position.y = -rig.footY;
          const hand = rig.bones.socket_hand_R || rig.bones['DEF-hand.R'];
          if (hand) { const wpn = makeWeaponMesh(b.id.charCodeAt(1) % 2 ? 'spear' : 'sword'); hand.add(wpn); wpn.rotation.set(0, 0, -Math.PI / 2); hand.updateWorldMatrix(true, false); hand.getWorldScale(_w); wpn.scale.setScalar(1 / Math.max(1e-3, _w.x)); d.wpn = wpn; }
        }).catch(() => {});
      }
      this.S.toScene(s.p, d.obj.position); const gy = this.world.heightAt(d.obj.position, false); if (gy !== null) d.obj.position.y = gy;
      d.obj.rotation.y = s.yaw; d.st = b.st;
      d.tag.textContent = b.st === 'yielded' ? '🙏' : ''; d.tag.style.display = b.st === 'yielded' ? '' : 'none';
      this.g.hud.setBlip('sabha:b:' + b.id, { pos: this.S.km(s.p), kind: b.st === 'fight' ? 'enemy' : 'npc' });
      if (!d.rig) continue;
      pose(d.rig, 0, 1, d.phase);
      if (d.wpn) d.wpn.visible = b.st === 'fight';
      const down = b.st === 'down' || b.st === 'bound';
      d.rig.root.rotation.x = down ? -1.35 : 0; d.rig.root.position.y = -d.rig.footY + (down ? 0.25 : b.st === 'yielded' ? -0.35 : 0);
      if (b.st === 'yielded') applyPose(d.rig, d.obj, MOVES.namaste);
      else if (b.st === 'fight' && Date.now() + (this.net.offset || 0) - b.hitT < 500) applyPose(d.rig, d.obj, MOVES.strike);
      if (d.react && (d.react.t -= dt) > 0) applyPose(d.rig, d.obj, MOVES.flinch);
    }
    // the carts or the grain store
    const th = this.net.thing;
    if (th && !this.marks.thing) { this.marks.thing = th.kind === 'cart' ? cartMesh() : storeMesh(); this.group.add(this.marks.thing); }
    if (!th && this.marks.thing) { this.group.remove(this.marks.thing); this.marks.thing = null; this.g.hud.clearBlip('sabha:thing'); }
    if (th) {
      const v = this.S.toScene([th.p[0], th.p[1], 0], this.marks.thing.position); const gy = this.world.heightAt(v, false); if (gy !== null) v.y = gy;
      this.g.hud.setBlip('sabha:thing', { pos: this.S.km(th.p), kind: 'objective' });
    }
  }
  // the bird of the archery, the turning post and the start line of the race (shown while they run)
  drawMarks() {
    const V = this.net.venues; if (!V) return;
    const want = { bird: !!this.S.arch, post: !!this.S.race, start: !!this.S.race };
    for (const k of ['bird', 'post', 'start']) {
      if (want[k] && !this.marks[k]) { this.marks[k] = k === 'bird' ? birdMesh() : postMesh(k === 'start'); this.group.add(this.marks[k]); }
      else if (!want[k] && this.marks[k]) { this.group.remove(this.marks[k]); this.marks[k] = null; }
      const m = this.marks[k]; if (!m) continue;
      // placed again each frame: the world's origin moves under a far ride (world.recentre)
      const p = k === 'bird' ? V.arena.bird : k === 'post' ? V.race.post : V.race.start;
      this.S.toScene([p[0], p[1], 0], m.position); const gy = this.world.heightAt(m.position, false); m.position.y = gy ?? this.S.state.pos.y;
    }
  }
  drawTags() {
    const cam = this.S.camera, W = innerWidth, H = innerHeight;
    const put = (a, y) => {
      if (!a.tag) return;
      _v.copy(a.obj.position); _v.y += y; const d = _v.distanceTo(cam.position); _v.project(cam);
      const show = _v.z < 1 && _v.z > -1 && Math.abs(_v.x) < 1.05 && Math.abs(_v.y) < 1.05 && d < 70;
      if (!show) { a.tag.style.visibility = 'hidden'; return; }
      a.tag.style.visibility = ''; a.tag.style.transform = `translate(${((_v.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-_v.y * 0.5 + 0.5) * H).toFixed(1)}px) translate(-50%, -100%)`;
    };
    for (const a of this.avatars.values()) put(a, 2.05);
    for (const d of this.dasyus.values()) if (d.st === 'yielded') put(d, 1.6);
  }
}

// a body that leaves: its own meshes' geometry back to the GPU (its pictures may be shared with others: kept)
function freeGeometry(obj) { obj.traverse((o) => { if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); }
function cartMesh() {
  const g = new THREE.Group(); g.name = 'sabha_cart';
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.8 }), cloth = new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.9 });
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 2.4), wood); bed.position.y = 0.75; g.add(bed);
  const load = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 1.8), cloth); load.position.y = 1.15; g.add(load);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 12), wood); w.rotation.z = Math.PI / 2; w.position.set(s * 0.78, 0.55, 0); g.add(w); }
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 2.0), wood); pole.position.set(0, 0.7, 2.1); g.add(pole);
  return g;
}
function storeMesh() {
  const g = new THREE.Group(); g.name = 'sabha_store';
  const straw = new THREE.MeshStandardMaterial({ color: 0xc8a25a, roughness: 0.95 }), mud = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.95 });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 1.8, 14), mud); wall.position.y = 0.9; g.add(wall);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.6, 14), straw); roof.position.y = 2.6; g.add(roof);
  return g;
}
function birdMesh() {
  // the wooden bird on its pole (Drona's test): a body, a head with a painted eye, two wings
  const g = new THREE.Group(); g.name = 'sabha_bird';
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.8 }), paint = new THREE.MeshStandardMaterial({ color: 0x2f7a4a, roughness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.5, 6), wood); pole.position.y = 2.25; g.add(pole);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), paint); body.scale.set(1, 0.8, 1.6); body.position.y = 4.5; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), paint); head.position.set(0, 4.62, 0.26); g.add(head);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffe08a })); eye.position.set(0.07, 4.65, 0.3); g.add(eye);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.18), paint); w.position.set(s * 0.25, 4.55, 0); w.rotation.z = s * 0.3; g.add(w); }
  return g;
}
function postMesh(line) {
  const g = new THREE.Group(); g.name = line ? 'sabha_line' : 'sabha_post';
  const m = new THREE.MeshStandardMaterial({ color: line ? 0xe8d9b0 : 0xb3302a, roughness: 0.7 });
  if (line) { for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3, 8), m); p.position.set(s * 22, 1.5, 0); g.add(p); } const rope = new THREE.Mesh(new THREE.BoxGeometry(44, 0.05, 0.05), m); rope.position.y = 0.05; g.add(rope); }
  else { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 5, 10), m); p.position.y = 2.5; g.add(p); }
  return g;
}
