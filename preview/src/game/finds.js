// The high places, the secrets and the small finds of the open land, the living part (plan 27, section 7; package M12): where: finds_spots.js; what they look like:
// finds_kit.js; the words: finds_words.js.  They are made, shown, laid on the ground and given back by the roadside scenes' own class (land/sites_live.js Sites), only from
// farther off (a tall mark must be seen from 400 m) and with a paint that comes out of the haze by its height.
//  - a high place: "Look out": the picture turns once round, the map is painted 2.5 km about, up to three rumours lie on it as soft circles
//  - a secret: "Look": a short scene of two to four lines (a tap goes on), then what it gives; from then on it has its sign on the map
//  - a small find: "Take"; a region's card on the map says how many of its things are found, never where the rest is
// Kept in the save as flags of its own, finds:<id> (1; a question answered: 2; a high place: the ids of its rumours, "r,s04,lost_river").  An old save has none of them.
import * as THREE from 'three';
import { Sites } from '../land/sites_live.js';
import { sitesNear, sitePoint } from '../land/sites.js';
import { Scene } from '../land/sites_kit.js';
import { RQ } from '../render/quality.js';
import { access } from '../ui/access.js';
import { registerBlipKind } from '../ui/radar_kinds.js';
import { FIND_SPOTS } from './finds_spots.js';
import { FIND_WORDS, fw } from './finds_words.js';
import { FINDS, SIGN, SITE_SIGN } from './finds_kit.js';

// how far off they are made, shown and given back (m): a good phone or a computer, one step lower, the weakest
const REACH = [[500, 450, 580], [470, 420, 540], [390, 350, 450]], step = () => (RQ.lite ? 2 : RQ.low ? 1 : 0);
export const PAINT_KM = 2.5, TURN_S = 12, RUMOUR_M = 260;
// a mark is drawn larger the farther off it is (from 55 m on, at 240 m and more 1 + GROW times), about its own foot: on a phone's small picture a seven metre thing is else a few dots at 200 m.  He comes near and it keeps its size in the picture
export const GROW = 1.1;
const GOLD_SMALL = 0.3, GOLD_REGION = 3, GOLD_SET = 10, KEY = 'finds:', ITEMS = { arrowhead: 'item_col_old_arrowhead', feather: 'item_col_peacock_feather', bowl: 'item_col_grey_bowl' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, hyp = Math.hypot, ease = (k) => k * k * (3 - 2 * k);
const BY = new Map(FIND_SPOTS.map((s) => [s.id, s])), OF = {}; for (const s of FIND_SPOTS) (OF[s.reg] ||= []).push(s);
registerBlipKind('find', { shape: 'disc', color: '#7a3f8c', glyph: 'leaf', size: 10, edge: false, label: { en: 'Secret', hi: 'रहस्य' } });

// how many of a region's things are found: has(id) -> true or false
export const countOf = (reg, has) => { const l = OF[reg] || []; return { n: l.filter((s) => has(s.id)).length, m: l.length }; };
// the three rumours a high place tells of: the nearest secrets first, then other things that nobody has found yet
export function rumoursOf(s, at, has) {
  const d = (q) => hyp(q.at[0] - at[0], q.at[1] - at[1]), l = FIND_SPOTS.filter((q) => q.at && q.id !== s.id && q.set !== 'high' && !has(q.id) && d(q) < (q.set === 'secret' ? 6 : 3.5)); return l.sort((a, b) => d(a) - (a.set === 'secret' ? 2 : 0) - d(b) + (b.set === 'secret' ? 2 : 0)).slice(0, 3).map((q) => q.id);
}
// the middle of a rumour's circle: not the thing itself, but the thing lies in it
export function circleOf(id) { const s = BY.get(id); if (!s || !s.at) return null; let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973; const a = h * 0.61, r = RUMOUR_M * (0.35 + (h % 40) / 100) / 1000; return { x: +(s.at[0] + Math.cos(a) * r).toFixed(4), y: +(s.at[1] + Math.sin(a) * r).toFixed(4), r: RUMOUR_M }; }

// ---- the three small things, larger than they are, so that a phone shows them
const paint = (g, c, k = 1) => { const n = g.index ? g.toNonIndexed() : g, C = new THREE.Color(c), a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = C.r * k; a[i + 1] = C.g * k; a[i + 2] = C.b * k; } n.setAttribute('color', new THREE.BufferAttribute(a, 3)); n.deleteAttribute('uv'); return n; };
function join(l) { const n = l.reduce((a, g) => a + g.attributes.position.count, 0), out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of l) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return out; }
const MAKE = {
  arrowhead: () => join([paint(new THREE.CylinderGeometry(0.004, 0.11, 0.34, 4, 1).scale(1, 1, 0.34).translate(0, 0.32, 0), 0x8f8a80), paint(new THREE.CylinderGeometry(0.11, 0.03, 0.1, 4, 1).scale(1, 1, 0.34).translate(0, 0.1, 0), 0x7d7568), paint(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 5).translate(0, 0.02, 0), 0x6b4a2c)]).rotateZ(0.35),
  feather: () => { const l = [paint(new THREE.CylinderGeometry(0.006, 0.01, 0.75, 4).translate(0, 0.36, 0), 0xd8cfae)]; const eye = (r, c, z, y = 0.68) => l.push(paint(new THREE.CircleGeometry(r, 12).scale(0.8, 1.15, 1).translate(0, y, z), c), paint(new THREE.CircleGeometry(r, 12).scale(0.8, 1.15, 1).rotateY(PI).translate(0, y, -z), c)); eye(0.15, 0x3f7a3a, 0.004); eye(0.105, 0xb08a2e, 0.008); eye(0.075, 0x1f8f8a, 0.012); eye(0.042, 0x1c2560, 0.016, 0.665); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) l.push(paint(new THREE.BoxGeometry(0.12, 0.012, 0.004).rotateZ(e * 0.7).translate(e * 0.055, 0.14 + i * 0.045, 0), i % 2 ? 0x4f8a3f : 0x3f7440)); return join(l).rotateZ(-0.3).rotateX(-0.2); },
  bowl: () => join([paint(new THREE.LatheGeometry([[0.02, 0.01], [0.12, 0.02], [0.2, 0.09], [0.23, 0.18], [0.215, 0.18], [0.18, 0.09], [0.1, 0.04], [0.01, 0.035]].map(([x, y]) => new THREE.Vector2(x, y)), 14), 0x8f9294), paint(new THREE.TorusGeometry(0.205, 0.006, 3, 14).rotateX(PI / 2).translate(0, 0.13, 0), 0x3c4042)]).rotateZ(0.12),
};

export function make(o) { return o.spec && FIND_SPOTS.length ? new Finds(o) : null; }
class Finds extends Sites {
  constructor(o) { super(o); this.group.name = 'land_finds'; this.list = FIND_SPOTS.filter((s) => s.kind !== 'none').map((s) => ({ ...s })); this.word = 'find'; this.grow = GROW; this.show_ = null; this.bt = 0; this.geo = {}; this.sig = ''; this.noted = new Set(); if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => { if (!(e.target && e.target.closest && e.target.closest('button, .ui-pausebtn'))) this.tap(); }, true); }
  // ---- how the scenes' class makes them: other places, seen from farther, another paint
  reach() { return REACH[step()]; }
  around(km, r) { return this.list.filter((s) => s.at && Math.abs(s.at[0] - km.x) < r && hyp(s.at[0] - km.x, s.at[1] - km.y) < r); }
  // (on a built square of the first city its own ground counts, and it must be in)
  ground(x, y) { if (this.world.tileAt(x, y)) { const h = this.world.heightAt(this.world.toLocal(x, y, 0), false); if (h !== null && h !== undefined) return h; } return super.ground(x, y); }
  onBuilt(s) { const [x, y] = s.at, T = this.land.towns; return !!(T && T.builtSquare && T.builtSquare(x, y)) && !this.world.tileAt(x, y); }
  async lay(s, fine, gap) { const S = new Scene(s.v, fine); S.kind = s.kind; for (const _ of FINDS[s.kind](S)) { void _; await gap(); } return S; }
  material(m) { m.defines = { ...m.defines, FAR_KEEP: 3 }; const was = m.onBeforeCompile; m.onBeforeCompile = (sh) => { was(sh); sh.vertexShader = sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\nvFogKeep = 0.94 * smoothstep( 0.3, 3.4, position.y );\n#endif').replace('#include <project_vertex>', `{ float fd = length( ( modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz ); transformed *= 1.0 + ${GROW.toFixed(2)} * smoothstep( 55.0, 240.0, fd ); }\n#include <project_vertex>`); }; m.customProgramCacheKey = () => 'road-find'; m.name = 'find'; return m; }
  has(id) { const g = this.o.game(); return !!(g && g.flags && g.flags.get(KEY + id)); }
  set(id, v = 1) { const g = this.o.game(); if (g && g.flags) g.flags.set(KEY + id, v); this.sig = ''; }
  count(reg) { return countOf(reg, (id) => this.has(id)); }
  // the line on the region's card (ui/map_page.js)
  card(reg, lang) { const c = this.count(reg); return c.m ? fw(lang, 'card', c) : ''; }
  get busyNow() { return !!this.show_; }

  update(f) { super.update(f); const g = this.o.game(); if (!g || !g.flags || !g.hud) return; this.thing(); this.tick(f.dt); this.bt -= f.dt || 0.016; if (this.bt <= 0) { this.bt = 0.7; this.marks(g); } }
  // the small thing itself: one draw, for the nearest that is still there
  thing() {
    let best = null, d = 90; for (const L of this.live.values()) if (L.s.item && L.mesh && L.S && L.S.lies && L.show > 0.5 && L.dist < d && !this.has(L.s.id)) { d = L.dist; best = L; } if (!best) { if (this.one) this.one.visible = false; return; }
    if (!this.one) { this.one = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1, emissive: 0xffd890, emissiveIntensity: 0 })); this.one.name = 'find_thing'; this.group.add(this.one); }
    const k = best.s.item, p = best.S.lies, a = best.s.at, m = this.one; if (m.userData.of !== best.s.id + k || m.userData.y0 !== best.y0 || m.userData.O !== best.O) { m.geometry = this.geo[k] ||= MAKE[k](); const [kx, ky] = sitePoint(a, p[0], p[2]); m.position.copy(best.root.position).add(V(p[0], 0, p[2]).applyAxisAngle(V(0, 1, 0), a[2])); m.position.y = this.ground(kx, ky) + p[1]; m.rotation.y = a[2]; m.userData = { of: best.s.id + k, y0: best.y0, O: best.O }; }
    m.visible = true; const t = performance.now() / 1000; m.material.emissiveIntensity = access.calm ? 0.12 : 0.05 + 0.3 * Math.max(0, Math.sin(t * 2.4)) ** 6;
  }

  // ---- what there is to do
  // (one of the first city's own towers: he climbs its ladder, curio.js; only where the city has its walls)
  high() { const p = this.o.state && this.o.state.pos; if (!p) return null; for (const s of FIND_SPOTS) { const c = s.top; if (!c) continue; const q = this.world.toLocal(c[0] / 1000, c[1] / 1000, 0); if (hyp(p.x - q.x, p.z - q.z) < 3 && Math.abs(p.y - c[2]) < 1.6) return s; } return null; }
  at() { const L = this.here(); return L ? L.s : this.high(); }
  here() { const p = this.o.state && this.o.state.pos; if (!p) return null; for (const L of this.live.values()) { if (!L.S || !L.S.use || !L.mesh || L.show < 0.8 || L.dist > 30) continue; const a = L.s.at, c = Math.cos(a[2]), s = Math.sin(a[2]), X = p.x - L.root.position.x, Z = p.z - L.root.position.z, u = L.S.use; if (hyp(X * c - Z * s - u[0], X * s + Z * c - u[1]) < u[2]) return L; } return null; }
  quiet() { const g = this.o.game(); return super.quiet() || !!this.show_ || !!g.cine || !!g.failInfo || !!g.choice || !!g.camOverride || !!g.bigChoice; }
  word_(s) { const D = FIND_WORDS.secret[s.id], v = this.o.game().flags.get(KEY + s.id); if (s.set === 'high') return 'look_out'; if (s.set === 'small') return v ? null : 'take'; return !v ? D.act : D.ask && v !== 2 ? 'answer' : null; }
  promptText() { const s = this.at(); if (!s || this.quiet()) return null; const k = this.word_(s); return k ? fw(this.o.lang(), k) : null; }
  interact() {
    const s = this.at(); if (!s || this.quiet()) return false; const k = this.word_(s); if (!k) return false; const g = this.o.game(), h = g.c.heroControls; if (h && h.mount && (h.mount.riding || h.mount.driving)) { g.hud.toast(fw(this.o.lang(), 'off'), 2); return true; }
    if (s.set === 'small') this.take(s); else if (s.set === 'high') this.turn(s); else this.look(s); return true;
  }
  earn(n) { const g = this.o.game(); if (g.purse) g.purse.earn(n, 'finds'); else g.money = Math.round(((g.money || 0) + n) * 100) / 100; }
  give(id) { const h = this.o.game().c.heroControls; try { if (h && h.satchel) h.satchel.give(id, 1); } catch { /* no bag yet */ } }
  // after any find: how many of the region; all of them: gold
  done_(s) {
    const g = this.o.game(), lang = this.o.lang(), c = this.count(s.reg), r = this.name(s.reg, lang); g.hud.consequence(`<b>✦</b> ${fw(lang, 'region', { r, ...c })}`, 'info', 5, 'finds'); if (c.n === c.m && !this.has('all:' + s.reg)) { this.set('all:' + s.reg); this.earn(GOLD_REGION); g.hud.consequence(`<b>✦</b> ${fw(lang, 'all', { r })}`, 'good', 6, 'finds'); }
    if (g.bus) g.bus.emit('FindFound', { id: s.id, set: s.set, region: s.reg });
  }
  name(reg, lang) { const g = this.o.game(), ui = g.c && g.c.heroControls && g.c.heroControls.c && g.c.heroControls.c.ui, R = this.regions ||= (ui && ui.data && ui.data.map && ui.data.map.regions) || null, r = R && R.find((q) => q.id === reg); return r ? (lang === 'hi' ? r.name.hi || r.name.en : r.name.en) : reg.replace(/_/g, ' '); }
  take(s) {
    const g = this.o.game(), lang = this.o.lang(); this.set(s.id); this.give(ITEMS[s.item]); this.earn(GOLD_SMALL); const l = FIND_SPOTS.filter((q) => q.item === s.item), n = l.filter((q) => this.has(q.id)).length; g.hud.toast(fw(lang, 'got', { a: fw(lang, s.item), n, m: l.length }), 2.5); if (n === l.length && !this.has('set:' + s.item)) { this.set('set:' + s.item); this.earn(GOLD_SET); g.hud.consequence(fw(lang, 'set', { m: l.length }), 'good', 6); } this.done_(s);
  }
  // ---- the picture turns once round him; the map is painted; the rumours
  begin(o) { const g = this.o.game(), s = this.o.state; this.show_ = { t: 0, ...o, yaw: s.camYaw, pitch: s.camPitch, far: s.camFar, pos: s.pos.clone(), O: this.world.origin, ctx: g.runner && g.runner.ctx }; s.speed = 0; g.hud.prompt(null); g.hud.letterboxOn(true); }
  turn(s) { this.begin({ s, kind: 'turn', dur: TURN_S }); this.o.game().hud.showSubtitle('narrator', FIND_WORDS.high[s.id][this.o.lang() === 'hi' ? 'hi' : 'en'], 3, { kind: 'finds' }); }
  // the short scene: the picture comes from over the thing down to it; a tap goes to the next line
  look(s) {
    const g = this.o.game(), D = FIND_WORDS.secret[s.id], hi = this.o.lang() === 'hi', v = g.flags.get(KEY + s.id), l = v ? [] : [...(hi ? D.hi : D.en)]; if (!v && D.from && (g.progress ? g.progress.chapter : 1) >= D.from) l.push(hi ? D.hi2 : D.en2); const L = this.live.get(s.id); this.begin({ s, kind: 'look', lines: l, i: -1, D, L, lt: 0 }); const q = this.show_; q.over = g.camOverride = () => this.camera(); this.next();
  }
  tap() { const q = this.show_; if (!q || q.t < 0.4) return false; if (q.kind === 'turn') { if (q.t < 1.5) return false; q.t = Math.max(q.t, q.dur * 0.88); return true; } if (q.asked) return false; if (q.lt < 0.5) return false; this.next(); return true; }
  next() {
    const q = this.show_, g = this.o.game(); q.i++; q.lt = 0; if (q.i < q.lines.length) { const t = q.lines[q.i]; q.hold = Math.max(2.6, 1.4 + t.split(/\s+/).length * 0.33); g.hud.showSubtitle('narrator', t, q.hold, { kind: 'finds' }); return; }
    if (q.D.ask && !q.asked) return this.ask(q); this.end(true);
  }
  // one question; the right one gives what the place gives, a wrong one may be tried again
  ask(q) {
    const g = this.o.game(), lang = this.o.lang() === 'hi' ? 'hi' : 'en', l = FIND_WORDS.ask[q.D.ask], n = this.asked = (this.asked ?? Math.floor(Math.random() * l.length)) + 1, Q = l[n % l.length], list = Q.a.map((a, i) => ({ id: String(i), label: a[lang] })), k = (n * 7) % 3; q.asked = true; g.hud.showSubtitle(null, null); for (let i = 0; i < k; i++) list.push(list.shift()); this.set(q.s.id, 1);
    g.hud.choices(list, q.pick = (id) => { if (this.show_ !== q) return; g.hud.choices(null); q.right = id === '0'; q.lines = [fw(lang, q.right ? 'right' : 'wrong')]; q.i = -1; this.next(); }, { q: Q.q[lang] });
  }
  camera() {
    const q = this.show_; if (!q || q.kind !== 'look' || !q.L || !q.L.mesh) return null; const L = q.L, a = L.s.at, k = access.calm ? 1 : ease(Math.min(1, q.t / 4.5)), top = Math.min(9, Math.max(2.4, L.top || 3)), d = 8.2 + (1 - k) * 3 + Math.max(0, L.s.R - 6), out = (x, z, y) => { const p = V(x, 0, z).applyAxisAngle(V(0, 1, 0), a[2]).add(L.root.position), km = sitePoint(a, x, z); p.y = Math.max(L.y0 + y, this.ground(km[0], km[1]) + 1.5); return p; };
    const u = L.S.use || [0, 1], pos = out(u[0] * 0.5 + 3.0 - 1.4 * k, u[1] + d, 3.3 - 0.9 * k), look = V(u[0] * 0.35, 0, -1.2).applyAxisAngle(V(0, 1, 0), a[2]).add(L.root.position); look.y = L.y0 + top * 0.72 * (1 - k) + 1.75 * k; return { pos, look };
  }
  tick(dt) {
    const q = this.show_; if (!q) return; const g = this.o.game(), s = this.o.state; dt = Math.min(0.1, dt || 0); if (g.failInfo || g.cine || (g.runner && g.runner.ctx !== q.ctx) || (g.heat && g.heat.level > 0) || q.O !== this.world.origin || s.pos.distanceTo(q.pos) > 3) return this.end(false); q.t += dt; s.speed = 0; s.pos.x = q.pos.x; s.pos.z = q.pos.z;
    if (q.kind === 'turn') { const k = Math.min(1, q.t / q.dur), e = k < 0.12 ? k / 0.12 : k > 0.88 ? (1 - k) / 0.12 : 1; s.camFar = 1 + (q.s.top ? 1.5 : 2) * e; s.camPitch = q.pitch + ((q.s.top ? -0.12 : -0.23) - q.pitch) * e;          // (on a hill from a little higher: over his own bushes down on the plain)
      s.camYaw = q.yaw + 2 * PI * ease(k); if (k >= 1) this.end(true); return; }
    q.lt += dt; if (!q.asked || q.right !== undefined) { if (q.lt > q.hold) this.next(); } if (q.asked && q.right === undefined && q.lt > 60) this.end(false);
  }
  end(ok) {
    const q = this.show_, g = this.o.game(), s = this.o.state, lang = this.o.lang(); if (!q) return; this.show_ = null; if (q.over && g.camOverride === q.over) g.camOverride = null; if (!g.cine && !g.bigChoice) g.hud.letterboxOn(false); if (q.asked && q.right === undefined) g.hud.choices(null); if (!g.cine) g.hud.showSubtitle(null, null); s.camFar = q.far; s.camPitch = q.pitch; s.camYaw = q.yaw; if (!ok) return; const id = q.s.id, first = !this.has(id);
    if (q.kind === 'turn') {
      const km = this.world.toWorldKm(s.pos), E = this.land.explore; if (E) E.reveal(km.x, km.y, PAINT_KM); g.hud.toast(fw(lang, 'painted'), 2.5); if (first) { const l = rumoursOf(q.s, [km.x, km.y], (i) => this.has(i)); this.set(id, ['r', ...l].join(',')); if (l.length) g.hud.consequence(`<b>✦</b> ${fw(lang, l.length > 1 ? 'rumours' : 'rumour1', { n: l.length })}`, 'info', 6); this.marks(g); this.done_(q.s); } return;
    }
    const D = q.D; if (first) this.set(id, 1); if (D.ask) { if (!q.right) { this.done1(q.s, first); return; } this.set(id, 2); this.gift(D); this.done1(q.s, true); return; } if (first) { this.gift(D); this.done_(q.s); }
  }
  done1(s, say) { if (say && !this.noted.has(s.id)) { this.noted.add(s.id); this.done_(s); } }
  gift(D) { const g = this.o.game(), h = g.c.heroControls; if (D.gold) this.earn(D.gold); if (D.item) { this.give(D.item); try { g.hud.toast('+ ' + g.hud.item(D.item), 2.5); } catch { /* no name */ } } if (D.heal && h && h.heal) h.heal(100); if (D.dharma && g.progress) { g.progress.dharma = Math.max(-100, Math.min(100, (g.progress.dharma || 0) + D.dharma)); if (g.bus) g.bus.emit('DharmaChanged', { amount: D.dharma, reason: 'finds' }); } }
  // ---- the map: a high place and a secret that he has found have their sign, a rumour its circle until the thing is found
  marks(g) {
    const lang = this.o.lang() === 'hi' ? 'hi' : 'en', sig = FIND_SPOTS.map((s) => g.flags.get(KEY + s.id) || '').join('|') + lang; const lost = g.hud.blips && this.first && !g.hud.blips.has(this.first); if (sig === this.sig && !lost) return; this.sig = sig; this.first = null; const put = (id, b) => { g.hud.setBlip('finds:' + id, b); this.first ||= 'finds:' + id; }, want = new Set();
    for (const s of FIND_SPOTS) { const v = g.flags.get(KEY + s.id); if (!v) continue; const at = this.placeOf(s); if (s.set === 'secret' && at) { put(s.id, { pos: { x: at[0], y: at[1] }, kind: 'find', seen: true, label: FIND_WORDS.secret[s.id].name[lang] }); want.add(s.id); } if (s.set === 'high') { if (at) { put(s.id, { pos: { x: at[0], y: at[1] }, kind: 'view', label: FIND_WORDS.high[s.id][lang] }); want.add(s.id); } for (const r of String(v).split(',').slice(1)) { const c = !g.flags.get(KEY + r) && circleOf(r); if (c) { const w = FIND_WORDS.secret[r]; put('r:' + r, { pos: { x: c.x, y: c.y }, kind: 'rumour', area: c.r, seen: false, note: w ? w.hint[lang] : fw(lang, 'small') }); want.add('r:' + r); } } } }
    for (const id of this.had || []) if (!want.has(id)) g.hud.clearBlip('finds:' + id); this.had = want;
  }
  placeOf(s) { return s.at || (s.top && [s.top[0] / 1000, s.top[1] / 1000]); }
  // ---- what hangs over them in the air, seen from far off: smoke, birds, a light by night (render/farworld.js draws them with its own, no new draw)
  air(km, put, H, same) {
    for (const s of this.list) { const l = SIGN[s.kind]; if (!l) continue; const d = hyp(s.at[0] - km.x, s.at[1] - km.y); if (d > 3 || !same(s.at[0], s.at[1])) continue; s.h ??= H(s.at[0], s.at[1]); for (const q of l) if (d < (q.k === 2 ? 1.3 : 3) && (q.k || d > 0.1)) put.push({ k: q.k, x: s.at[0], y: s.at[1], h: s.h + q.h, w: q.w, d }); }
    if (!this.spec.sites) return; for (const s of sitesNear(this.fn, km.x, km.y, 1.2)) { const l = SITE_SIGN[s.kind]; if (!l) continue; const d = hyp(s.at[0] - km.x, s.at[1] - km.y); s.h0 ??= H(s.at[0], s.at[1]); for (const q of l) if (q.k || d > 0.26) put.push({ k: q.k, x: s.at[0], y: s.at[1], h: s.h0 + q.h, w: q.w, d: d + 0.3 }); }
  }
  testApi() {
    const q = super.testApi(); return { ...q, spots: () => FIND_SPOTS, has: (id) => this.has(id), count: (r) => this.count(r), card: (r) => this.card(r, this.o.lang()), at: () => { const s = this.at(); return s && s.id; }, look: () => this.show_ && { id: this.show_.s.id, kind: this.show_.kind, i: this.show_.i, t: this.show_.t, asked: !!this.show_.asked }, tap: () => this.tap(), pick: (id) => { const q = this.show_; if (q && q.pick) q.pick(id); }, circle: circleOf, off: (v) => { this.none = v; }, all: () => FIND_SPOTS.length, kinds: () => Object.keys(FINDS), find: null, stretch: null, avenues: null, near: null,
      use: (id) => { const L = this.live.get(id); return L && L.S && L.S.use ? sitePoint(L.s.at, L.S.use[0], L.S.use[1]) : null; }, act: () => this.interact(), one: () => this.one && this.one.visible, tops: () => [...this.live.values()].map((L) => [L.s.id, L.top]) };
  }
}
