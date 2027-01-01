// What the last missions "One Last Door" and "The Night of the River" need and nothing else has (docs/design/28-endings.md, package E13).
// A goal of type minigame with params.e13 { kind }: a small bar at the foot of the screen.  It is no window: the stick stays free, she walks
// while it is open, and nothing of the game stands still.  The C# runtime waits for the same MinigameResult and needs none of it.
//   locks   go to a door, find its key among three, lock it: { doors: [0..4], by: "sign" | "ear", dark: true, count_flag }.  by ear: the keys
//           show only how they ring (she has learnt it);  dark: the lamp of a locked door goes out
//   hunt    a man is shut in the long corridor behind the five doors and looks for a way out.  He goes to an open door, climbs over the low bars
//           in it and is free, if she has not locked it first: { who, from, tells_who_first, clean_flag, lost_flag }
//   seek    one man among several: { name, men: [{ who, at, has, sees, says }], look: "walk" | "song" | "scar", clean_flag }.  Near each of them
//           she sees (or hears) his sign; then she calls the name, or goes on
// What stands there while the missions run is told by flags:
//   keys.doors  "01101": which leaves are shut (1)     keys.lamps  "11111": which lamps burn
//   river.risen "none" | "rise" | "on" | "go"          river.lamps "0110": the lamps at the edge of the water      river.lamp true: she holds one
// Any goal: params.river_is (sets river.risen as it begins), river_lamp n, river_flag (when it is done), comes id (walks with her from now on),
//   params.walks_lame [ids]: who drags his left foot (to and fro at his place)   params.paces [ids]: who walks to and fro
// Cost: leaves 1 draw, lamps 2, the risen crowd 1 (26 people, about 11,000 triangles), their light 1, the lamp in her hand 2.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { audio } from '../audio/audio.js';
import { part, plainMat } from './prop_plain.js';
import { onlookers } from './onlookers.js';
import { burns } from '../render/burning.js';
import { MOVES } from './player/body.js';
import { DOORS, WALL_Z, LEAF_W, LAMPS, KEYS_ID, NAMES_ID } from './scene_places_e13.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), P = (d, k) => (d && d.params ? d.params[k] : undefined), len2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const KINDS = new Set(['locks', 'hunt', 'seek']);
export const WORDS = {
  ring: [{ en: 'two small bells', hi: 'दो छोटी घंटियाँ' }, { en: 'quick, like rain', hi: 'तेज़, बारिश जैसी' }, { en: 'one deep note', hi: 'एक गहरा सुर' }, { en: 'bright, like bronze', hi: 'उजली, काँसे जैसी' }, { en: 'dry, like old leaves', hi: 'सूखी, पत्तों जैसी' }],
  door: [{ en: 'the lotus door', hi: 'कमल वाला दरवाज़ा' }, { en: 'the fish door', hi: 'मछली वाला दरवाज़ा' }, { en: 'the moon door', hi: 'चाँद वाला दरवाज़ा' }, { en: 'the sun door', hi: 'सूरज वाला दरवाज़ा' }, { en: 'the leaf door', hi: 'पत्ते वाला दरवाज़ा' }],
  go_door: { en: 'Go to {door}.', hi: '{door}: वहाँ जाइए।' }, which: { en: 'Which key has the same sign?', hi: 'किस चाबी पर यही निशान है?' }, which_ear: { en: 'It is dark. Which ring is {door}?', hi: 'अँधेरा है। {door}: कौन-सी आवाज़?' },
  shut: { en: 'Locked: {door}.', hi: 'बंद: {door}।' }, wrong: { en: 'Wrong key. It sticks!', hi: 'ग़लत चाबी। अटक गई!' }, wrong_ear: { en: 'No. That one is {door}.', hi: 'नहीं। वह है {door}।' },
  listens: { en: 'He stands still and listens.', hi: 'वह रुककर सुनता है।' }, goes: { en: 'He goes to <b>{door}</b>. Lock it!', hi: 'वह जा रहा है: <b>{door}</b>। बंद कीजिए!' }, climbs: { en: 'He climbs over the bars! <b>{door}</b>!', hi: 'वह सलाखें लाँघ रहा है! <b>{door}</b>!' }, shakes: { en: 'He shakes the door. It holds.', hi: 'वह दरवाज़ा झकझोरता है। वह नहीं खुलता।' }, face: { en: 'Shut in his face!', hi: 'उसके मुँह पर बंद!' },
  near: { en: 'Go close. Hold the lamp to him.', hi: 'पास जाइए। दीया उसकी ओर कीजिए।' }, hear: { en: 'Stand still beside him. Listen.', hi: 'उसके पास रुकिए। सुनिए।' }, call: { en: 'Call: {name}!', hi: 'पुकारिए: {name}!' },
};
export const levelNow = () => { const s = typeof document !== 'undefined' && document.body ? document.body.dataset.difficulty || '' : ''; return /easy|katha/i.test(s) ? 0 : /hard|maha/i.test(s) ? 2 : 1; };

// ---------------------------------------------------------------- the rules, without a picture (preview/test_last_missions_e13.mjs)
// The man in the corridor.  He is never faster than she can be: before he goes he listens as long as it takes that she, running at RUN and
// turning the key in KEY_S, has MARGIN times the time she needs
export const RUN = 4.2, KEY_S = 3.4, CLIMB_S = [3.4, 2.8, 2.4], MARGIN = [2.0, 1.55, 1.28], LISTEN_S = [2.6, 1.9, 1.3], SHAKE_S = 1.7, JAM_S = [1.3, 1.9, 2.4], PACE = [1.1, 3.0];
export class Hunt {
  constructor(o = {}) { this.level = o.level ?? 1; this.seed = o.seed ?? 1; this.open = new Set(o.open || [0, 1, 2, 3, 4]); this.x = o.x ?? 0; this.state = 'listen'; this.t = LISTEN_S[this.level] + 0.8; this.target = -1; this.v = 0; this.n = 0; this.over = null; }
  need(i, hero) { return Math.abs(DOORS[i] - hero) / RUN + KEY_S; }
  // the next door: far from her, but never the one he stands at if there is another
  choose(hero) { let best = -1, b = -1e9; for (const i of this.open) { const w = Math.abs(DOORS[i] - hero) * 0.7 - Math.abs(DOORS[i] - this.x) * 0.35 + 9 * rnd(this.seed * 7 + this.n * 3 + i) - (Math.abs(DOORS[i] - this.x) < 2 ? 14 : 0); if (w > b) { b = w; best = i; } } return best; }
  tick(dt, hero) {
    if (this.over) return null; this.t -= dt; const was = this.state;
    if (this.state === 'listen') { if (this.t > 0) return null; if (this.target < 0) { const i = this.target = this.choose(hero); this.n++; const d = Math.abs(DOORS[i] - this.x), all = this.need(i, hero) * MARGIN[this.level], left = Math.max(0.4, all - CLIMB_S[this.level]); this.v = clamp(d / left, PACE[0], PACE[1]); this.t = Math.max(0, left - d / this.v); this.state = 'walk'; return 'goes'; } }
    if (this.state === 'walk') { if (this.t > 0) return null; const d = DOORS[this.target] - this.x, s = this.v * dt; if (Math.abs(d) > s) { this.x += Math.sign(d) * s; return null; } this.x = DOORS[this.target]; if (this.open.has(this.target)) { this.state = 'climb'; this.t = CLIMB_S[this.level]; return 'climbs'; } this.state = 'shake'; this.t = SHAKE_S; return 'shakes'; }
    if (this.state === 'climb' && this.t <= 0) { this.over = 'out'; return 'out'; }
    if (this.state === 'shake' && this.t <= 0) { this.state = 'listen'; this.target = -1; this.t = LISTEN_S[this.level]; return this.open.size ? 'listens' : null; }
    return was === this.state ? null : this.state;
  }
  get walking() { return this.state === 'walk' && this.t <= 0; }
  // she has locked one
  lock(i) { if (!this.open.delete(i)) return null; if (!this.open.size) { this.over = 'caught'; return 'caught'; } if (this.target === i && this.state === 'climb') { this.state = 'shake'; this.t = SHAKE_S; return 'face'; } return 'shut'; }
}
// three keys, the right one among them; never in the same place twice in a row
export function keysFor(door, n = 0) { const o = [0, 1, 2, 3, 4].filter((i) => i !== door).sort((a, b) => rnd(a * 5 + n * 11 + door) - rnd(b * 5 + n * 11 + door)).slice(0, 2), at = (Math.floor(rnd(door * 3 + 1) * 3) + n) % 3; o.splice(at, 0, door); return o; }
export class Seek {
  constructor(c) { this.men = c.men.map((m) => ({ ...m, asked: false, seen: 0 })); this.look = c.look; this.wrong = 0; this.need = { walk: 0.5, song: 1.7, scar: 1.3 }[c.look] || 0.8; this.at = -1; this.over = false; }
  tick(dt, near, still) { if (near !== this.at) { this.at = near; if (near >= 0 && !this.men[near].known) this.men[near].seen = 0; } if (near < 0) return false; const m = this.men[near]; if (m.known || this.over) return false; if (still || this.look === 'walk') m.seen += dt; if (m.seen < this.need) return false; m.known = true; return true; }
  get ready() { return this.at >= 0 && !this.over && !!this.men[this.at].known && !this.men[this.at].asked; }
  call() { if (!this.ready) return null; const m = this.men[this.at]; m.asked = true; if (m.has) { this.over = true; return 'right'; } this.wrong++; return 'wrong'; }
}
// how he who drags his left foot goes: quick on the right one, slow on the left, and his body dips (speed, lean in rad)
export const lame = (t) => { const k = (t * 0.95) % 1; return k < 0.42 ? { v: 1.35, lean: 0.16 * Math.sin(k / 0.42 * Math.PI) } : { v: 0.3, lean: -0.05 * Math.sin((k - 0.42) / 0.58 * Math.PI) }; };
// how far one of the risen is out of the water (0 to 1), when u of the time has gone: one here, one there, never in a row
export const upAt = (u, seed) => { const a = clamp((u - seed * 0.55) / 0.45); return a * a * (3 - 2 * a); };

// ---------------------------------------------------------------- the picture
const ICON = ['<path d="M12 4c3 4 3 8 0 12-3-4-3-8 0-12z"/><path d="M4 9c4 0 7 3 8 8-5 0-8-3-8-8zM20 9c-4 0-7 3-8 8 5 0 8-3 8-8z"/>', '<path d="M3 12c4-6 11-6 14 0-3 6-10 6-14 0zM16 12l5-4v8z"/>', '<path d="M15 3a9 9 0 1 0 5 14A8 8 0 0 1 15 3z"/>', '<circle cx="12" cy="12" r="4.4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" stroke="currentColor" stroke-width="2"/>', '<path d="M12 3c6 4 6 10 0 14-6-4-6-10 0-14zM11.3 14h1.4v7h-1.4z"/>'], icon = (i) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${ICON[i]}</svg>`;
const CSS = `#game-ui .e13 { display: none; position: fixed; left: 50%; bottom: calc(var(--sa-b, 0px) + 10px); transform: translateX(-50%); width: min(47vw, 430px); min-width: 296px; z-index: 6; pointer-events: none; font-size: 14px; line-height: 1.3; color: #f1e3c4; text-shadow: 0 1px 2px #000; }
#game-ui .e13.on { display: block; animation: gfade 0.25s; } #game-ui .e13 .row { display: flex; gap: 8px; justify-content: center; } #game-ui .e13 .say { margin: 6px auto; padding: 6px 12px; border-radius: 6px; background: rgba(10,6,3,0.78); text-align: center; } #game-ui .e13 .say b { color: #ffd873; } #game-ui .e13 .say:empty { display: none; }
#game-ui .e13 button { flex: 1; min-height: 52px; padding: 4px 6px; border: 1px solid rgba(227,173,74,0.75); border-radius: 8px; background: rgba(20,13,7,0.86); color: #ffd873; font: 600 13px/1.15 inherit; font-family: inherit; pointer-events: auto; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; } #game-ui .e13 button span { display: block; color: #e8d7b0; font-weight: 400; font-size: 12px; } #game-ui .e13 button.no { opacity: 0.4; } #game-ui .e13 button svg { display: block; margin: 0 auto 1px; } #game-ui .e13.call button { flex: 0 1 260px; font-size: 16px; }
#game-ui .e13 .d { flex: 1; position: relative; height: 38px; border-radius: 6px; background: rgba(10,6,3,0.74); border: 1px solid rgba(227,173,74,0.35); color: #e8d7b0; display: flex; align-items: center; justify-content: center; } #game-ui .e13 .d.shut { opacity: 0.5; background: rgba(60,40,20,0.8); } #game-ui .e13 .d.to { border: 2px solid #ff8a5c; color: #ffb08c; animation: e13b 0.7s infinite alternate; } #game-ui .e13 .way { position: relative; height: 12px; margin-top: 3px; } #game-ui .e13 .way i { position: absolute; top: 0; width: 12px; height: 12px; margin-left: -6px; border-radius: 50%; } #game-ui .e13 .way .he { background: #e0533a; } #game-ui .e13 .way .me { background: #8fd6ff; }
@keyframes e13b { to { background: rgba(120,40,16,0.8); } } @media (orientation: portrait) { #game-ui .e13 { bottom: calc(var(--sa-b, 0px) + 168px); width: min(92vw, 430px); } }
#game-ui.cine .e13, body.ui-on .e13, body.hc-modal .e13, body:has(#game-ui .g-choices.on) .e13 { display: none !important; }`;
MOVES.e13_lamp = { armL: [0.25, -0.35, 0.75, -0.1, 0.15, 0.95, 1] };
let dot = null; function dotTex() { if (dot) return dot; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (dot = new THREE.CanvasTexture(c)); }
const points = (n, size, color, opacity, name) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3).fill(-999), 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: dotTex(), size, color, transparent: true, opacity, depthWrite: false, sizeAttenuation: true, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.name = name; m.raycast = () => {}; return m; };
const put = (m, i, x, y, z) => { m.geometry.attributes.position.setXYZ(i, x, y, z); m.geometry.attributes.position.needsUpdate = true; };
let flameG = null; const flameGeo = () => flameG || (flameG = new THREE.SphereGeometry(0.05, 7, 6).scale(1, 2.3, 1).translate(0, 0.09, 0));
let leafG = null; function leafGeo() { if (leafG) return leafG; const Q = [], W = LEAF_W; for (let i = 0; i < 5; i++) part(Q, new THREE.BoxGeometry(W / 5 - 0.012, 2.12, 0.06), i % 2 ? 0x6b4a2c : 0x755233, (i + 0.5) * W / 5, 1.1, 0); for (const y of [0.35, 1.1, 1.85]) part(Q, new THREE.BoxGeometry(W - 0.04, 0.13, 0.1), 0x3f2a19, W / 2, y, 0); for (let i = 0; i < 9; i++) part(Q, new THREE.SphereGeometry(0.028, 6, 4), 0xc9973a, 0.2 + (i % 3) * (W - 0.4) / 2, 0.35 + Math.floor(i / 3) * 0.75, 0.06); part(Q, new THREE.BoxGeometry(0.16, 0.22, 0.13), 0xc9973a, W - 0.16, 1.28, 0); return (leafG = mergeGeometries(Q)); }

const WATER = 0.65, UP_S = 13, GO_S = 15;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = V(), _one = V(1, 1, 1), Y = V(0, 1, 0);
export class LastMissionsE13 {
  constructor(sys) {
    this.sys = sys; this.g = sys.g; this.o = null; this.M = null; this.el = null; this.t = 0; this.counts = { keys: 0, calls: 0 }; const b = this.g.bus;
    b.on('ObjectiveStarted', (e) => this.begin(e.def)); for (const k of ['ObjectiveEnded', 'ObjectiveCompleted']) b.on(k, (e) => this.end(e.objectiveId)); b.on('ObjectiveCompleted', (e) => this.done(e.objectiveId)); for (const k of ['MissionEnded', 'MissionRetry', 'MissionSkipped']) b.on(k, () => { this.end(null); this.clear(); });
  }
  word(w, v = {}) { const t = typeof w === 'string' ? WORDS[w] : w; if (!t) return ''; const L = this.g.hud.lang; return Object.entries(v).reduce((x, [a, c]) => x.replace(`{${a}}`, typeof c === 'object' ? c[L] || c.en : c), t[L] || t.en || ''); }
  flag(f, v = true) { const c = this.sys.ctx; if (f && c) c.setFlag(f, v); }
  is(f) { const c = this.sys.ctx; return c ? c.getFlag(f) : undefined; }
  one(id) { const n = this.sys.entities(id)[0]; return n && !n.gone ? n : null; }
  quiet() { const g = this.g; return !!(g.cine || this.sys.dark || (g.runner && g.runner.state !== 'stage') || (g.inputLocked && g.inputLocked())); }
  court() { const o = this.g.locF0('loc_kh_court'); return o; }
  mark(pos) { const id = this.o && 'obj:' + this.o.id; if (!id) return; if (!pos) { if (this.marked) { this.g.hud.clearBlip(id); this.marked = null; } return; } const key = Math.round(pos.x * 2) + ' ' + Math.round(pos.z * 2); if (this.marked === key) return; this.marked = key; this.g.hud.setBlip(id, { pos: this.g.f0ToKm(pos), kind: 'objective', radius: 1.6 }); }
  begin(d) {
    if (!d) return; if (P(d, 'river_is')) this.flag('river.risen', P(d, 'river_is')); if (P(d, 'river_is') === 'rise') this.sound('river_voices', null, { gain: 0.9 }); if (P(d, 'comes')) this.comes(P(d, 'comes')); if (P(d, 'walks_lame') || P(d, 'paces')) this.W = { id: d.id, lame: [].concat(P(d, 'walks_lame') || []), all: [].concat(P(d, 'walks_lame') || [], P(d, 'paces') || []), t: 0, home: new Map() };
    const c = P(d, 'e13'); if (!c || !KINDS.has(c.kind)) return; this.o = d; this.c = c; this.kind = c.kind; this.t = 0; this.rest = 0; this.said = ''; this.saidT = 0; this.key = ''; this.shown = false; this.at = -1; this.turn = 0; this.wrong = 0; this.marked = null; const L = levelNow();
    if (c.kind === 'locks') this.M = { left: c.doors.slice(), ear: c.by === 'ear' };
    else if (c.kind === 'hunt') { const s = String(this.is('keys.doors') || '00000'), o = this.court(), f = this.g.locF0(c.from); this.M = new Hunt({ level: clamp(L + (this.is('keys.slow') ? -1 : 0), 0, 2), seed: 1 + Math.floor((this.g.simT || 0) * 10) % 97, open: [0, 1, 2, 3, 4].filter((i) => s[i] !== '1'), x: f && o ? f.x - o.x : 0 }); if (this.is('keys.warned')) this.M.t = 1; }
    else this.M = new Seek(c);
    this.build();
  }
  // a goal is done: its lamp at the water burns, its flag is set (params.river_lamp, params.river_flag)
  done(id) {
    const s = this.sys.ctx && this.sys.ctx.stage, d = ((s && s.objectives) || []).find((o) => o.id === id); if (!d) return; const f = P(d, 'river_flag'), l = P(d, 'river_lamp'); if (f) this.flag(f);
    if (l !== undefined) { const a = [...String(this.is('river.lamps') || '0000')]; a[l] = '1'; this.flag('river.lamps', a.join('')); }
  }
  // one who walks with her from now on
  comes(id) { const c = this.sys.ctx, e = c && c.cleanup.find((x) => x.localId === id); if (e) { this.g.hub.npcs.setTask(e.entityId, 'follow_player', {}); e.lastTaskAction = { do: 'set_npc_task', id, task: 'follow_player' }; } }
  end(id) {
    if (this.W && (id === null || this.W.id === id)) { for (const a of this.W.all) { const n = this.one(a); if (n) { n.ai = null; n.obj.rotation.z = 0; } } this.W = null; }
    if (this.o && (id === null || this.o.id === id)) { this.mark(null); this.o = this.M = null; if (this.el) this.el.classList.remove('on'); }
  }
  finish(ok, score = 0) { const d = this.o; this.end(d.id); this.g.bus.emit('MinigameResult', { minigame: d.minigame ?? P(d, 'kind'), objectiveId: d.id, success: ok, score }); }
  build() {
    if (typeof document === 'undefined' || !this.g.hud || !this.g.hud.bottom) return; if (this.el) return; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); const el = (this.el = document.createElement('div')); el.className = 'e13'; el.innerHTML = '<div class="row top"></div><div class="way"><i class="he"></i><i class="me"></i></div><div class="say"></div><div class="row btn"><button type="button" data-e13="0"></button><button type="button" data-e13="1"></button><button type="button" data-e13="2"></button></div>'; (this.g.hud.bottom.parentElement || document.body).append(el);
    this.ui = { top: el.querySelector('.top'), way: el.querySelector('.way'), he: el.querySelector('.he'), me: el.querySelector('.me'), say: el.querySelector('.say'), row: el.querySelector('.btn'), b: [...el.querySelectorAll('button')] };
    this.ui.b.forEach((b, i) => { b.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.preventDefault(); e.stopPropagation(); this.press(i); }); b.addEventListener('contextmenu', (e) => e.preventDefault()); });
    window.addEventListener('keydown', (e) => { const i = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[e.code]; if (!this.o || i === undefined || e.repeat || this.quiet() || !this.buttons()) return; e.preventDefault(); e.stopImmediatePropagation(); this.press(i); }, true);
  }
  pad() { let p = null; try { p = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find((x) => x && x.buttons && x.buttons.length > 15); } catch { /* none */ } const b = p ? [14, 12, 15].map((k) => p.buttons[k].pressed) : []; b.forEach((v, i) => { if (v && !(this.padWas || [])[i]) this.press(i); }); this.padWas = b; }
  sound(name, pos, o = {}) { try { audio.play(name, { ...(pos ? { pos: this.g.sceneOf(pos) } : {}), gain: 1, ref: 8, prio: 2, ...o }); } catch { /* no sound */ } }
  tell(t, s = 3) { this.said = t; this.saidT = s; }

  // ================================================================ the doors
  doorPos(i) { return this.g.locF0('loc_kh_d' + (i + 1)); }
  openDoor(i) { return this.kind === 'hunt' ? this.M.open.has(i) : this.M.left.includes(i); }
  nearDoor(hero) { for (let i = 0; i < 5; i++) { const p = this.openDoor(i) && this.doorPos(i); if (p && len2(p, hero) < 1.95) return i; } return -1; }
  buttons() { if (!this.M) return null; if (this.kind === 'seek') return this.M.ready ? ['call'] : null; return this.at >= 0 && !(this.rest > 0) ? keysFor(this.at, this.turn) : null; }
  press(i) {
    const B = !this.quiet() && this.buttons(); if (!B || B[i] === undefined) return;
    if (this.kind === 'seek') { this.calls(); return; }
    const k = B[i], d = this.at, hero = this.g.heroF0(), name = WORDS.door; this.sound('house_key', hero, { i: k }); this.counts.keys++;
    if (k !== d) { this.wrong++; this.turn++; this.rest = this.M.ear ? 1.6 : JAM_S[levelNow()]; this.tell(this.word(this.M.ear ? 'wrong_ear' : 'wrong', { door: name[k] }), 2.4); setTimeout(() => this.sound('house_shake', hero, { gain: 0.5 }), 180); return; }
    this.turn++; this.shutDoor(d); this.rest = 0.5; const r = this.kind === 'hunt' ? this.M.lock(d) : (this.M.left.splice(this.M.left.indexOf(d), 1), this.M.left.length ? 'shut' : 'caught');
    this.tell(r === 'face' ? this.word('face') : this.word('shut', { door: name[d] }), 2.2); const ctl = this.g.c.heroControls; if (ctl && ctl.heroGesture) ctl.heroGesture('e13_lamp', 0.7);
    if (this.c.dark) this.lamp(d, false); if (r === 'caught') { if (!this.wrong) this.flag(this.c.clean_flag); this.doneIn = this.kind === 'hunt' ? 1.4 : 0.9; }
  }
  shutDoor(i) { const s = [...String(this.is('keys.doors') || '00000')]; s[i] = '1'; this.flag('keys.doors', s.join('')); setTimeout(() => this.sound('house_bolt', this.doorPos(i)), 260); }
  lamp(i, on) { const s = [...String(this.is('keys.lamps') || '11111')]; s[i] = on ? '1' : '0'; this.flag('keys.lamps', s.join('')); }
  doors(dt, hero) {
    const at = this.nearDoor(hero); if (at !== this.at) { this.at = at; if (at >= 0) this.turn++; } this.rest = Math.max(0, this.rest - dt); this.saidT -= dt; const o = this.court(), M = this.M;
    if (this.doneIn > 0) { this.doneIn -= dt; if (this.doneIn <= 0) { this.finish(true, this.wrong ? 0 : 1); return; } }
    else if (this.kind === 'hunt' && o) {
      const e = M.tick(dt, hero.x - o.x); if (e === 'goes') this.stepT = 0; if (e === 'climbs') this.sound('hit_wood', this.doorPos(M.target), { rate: 0.7 }); if (e === 'shakes') this.sound('house_shake', this.doorPos(M.target)); if (e === 'out') { this.flag(this.c.lost_flag); this.finish(false); return; }
    }
    if (this.kind === 'hunt' && o) this.walkHim(dt, o);
    const to = this.kind === 'hunt' ? (M.target >= 0 && M.open.has(M.target) ? M.target : -1) : this.nextLock(hero); this.mark(to >= 0 && !(this.doneIn > 0) ? this.doorPos(to) : null); this.draw(hero, o, to);
  }
  nextLock(hero) { let b = -1, m = 1e9; for (const i of this.M.left) { const d = len2(this.doorPos(i), hero); if (d < m) { m = d; b = i; } } return b; }
  walkHim(dt, o) {
    const n = this.one(this.c.who), M = this.M; if (!n) return; if (!n.e13) { n.e13 = true; n.ai = () => true; } const climb = M.state === 'climb', door = climb || M.state === 'shake', z = o.z + WALL_Z + (door ? 0.85 - (climb ? 0.35 * (1 - M.t / CLIMB_S[M.level]) : 0) : 1.9), p = V(o.x + M.x, 0, z); this.hz = this.hz === undefined ? z : this.hz + clamp(z - this.hz, -dt * 1.4, dt * 1.4); p.z = this.hz;
    this.sys.moveThing(n, this.g.onGround(p)); n.speed = M.walking ? M.v : 0; const yaw = door ? Math.PI : M.walking ? (DOORS[M.target] > M.x ? Math.PI / 2 : -Math.PI / 2) : n.yaw; n.yaw += Math.atan2(Math.sin(yaw - n.yaw), Math.cos(yaw - n.yaw)) * Math.min(1, dt * 7);
    if (M.walking) { this.stepT = (this.stepT || 0) - dt * M.v; if (this.stepT <= 0) { this.stepT = 0.72; this.sound('hit_wood', p, { gain: 0.35, rate: 0.45, ref: 9 }); } }
  }
  draw(hero, o, to) {
    if (!this.ui) return; const M = this.M, h = this.kind === 'hunt', B = this.buttons(), nm = WORDS.door; let say = '';
    if (this.saidT > 0) say = this.said; else if (B) say = M.ear ? this.word('which_ear', { door: nm[this.at] }) : this.word('which'); else if (h) say = M.target < 0 || M.state === 'listen' ? this.word('listens') : this.word(M.state === 'climb' ? 'climbs' : M.state === 'shake' ? 'shakes' : 'goes', { door: nm[M.target] }); else if (to >= 0) say = this.word('go_door', { door: nm[to] });
    if (h && B && !(this.saidT > 0) && M.state === 'climb') say = this.word('climbs', { door: nm[M.target] });
    const top = h ? [0, 1, 2, 3, 4].map((i) => `<div class="d${M.open.has(i) ? '' : ' shut'}${i === to ? ' to' : ''}">${icon(i)}</div>`).join('') : '', btn = B ? B.map((k) => (M.ear ? '' : icon(k)) + `<span>${this.word(WORDS.ring[k])}</span>`) : null;
    this.paint(top, say, btn, h); if (h && o) { const f = (x) => clamp((x - DOORS[0]) / (DOORS[4] - DOORS[0])) * 80 + 10; this.ui.he.style.left = f(M.x).toFixed(1) + '%'; this.ui.me.style.left = f(hero.x - o.x).toFixed(1) + '%'; }
  }
  paint(top, say, btn, way) { if (!this.ui) return; const key = top + '|' + say + '|' + (btn || []).join('~') + (this.shown ? 1 : 0); if (key === this.key) return; this.key = key; const U = this.ui; U.top.innerHTML = top; U.way.style.display = way ? 'block' : 'none'; U.say.innerHTML = say; U.row.style.display = btn ? 'flex' : 'none'; U.b.forEach((b, i) => { b.style.display = btn && btn[i] !== undefined ? '' : 'none'; if (btn && btn[i] !== undefined) b.innerHTML = btn[i]; }); this.el.classList.toggle('call', this.kind === 'seek'); this.el.classList.toggle('on', this.shown && !!(top || say || btn)); }

  // ================================================================ one man among many
  manNear(hero) { let b = -1, m = this.M.look === 'walk' ? 3.6 : 2.7; this.M.men.forEach((x, i) => { const n = this.one(x.who); if (n) { const d = len2(n.pos, hero); if (d < m) { m = d; b = i; } } }); return b; }
  calls() {
    const M = this.M, i = M.at, r = M.call(); if (!r) return; this.counts.calls++; const m = M.men[i], n = this.one(m.who), ctl = this.g.c.heroControls; if (ctl && ctl.heroGesture) ctl.heroGesture('namaste', 1);
    if (n) { const h = this.g.heroF0(); n.ai = null; n.faceTarget = h.clone(); if (this.g.acting) this.g.acting.perform(n.id, r === 'right' ? 'namaste' : 'point', { seconds: 2.6 }); }
    if (r === 'right') { if (!M.wrong) this.flag(this.c.clean_flag); this.sound('chime_gold', n && n.pos, { gain: 0.6 }); this.doneIn = 1.5; this.tell('', 0); } else this.tell(this.word(m.says), 4.5);
  }
  seeking(dt, hero) {
    const M = this.M; this.saidT -= dt; if (this.doneIn > 0) { this.doneIn -= dt; if (this.doneIn <= 0) { this.finish(true, M.wrong ? 0 : 1); return; } this.paint('', '', null, false); return; }
    const near = this.manNear(hero), still = (this.g.state.speed || 0) < 0.6; M.tick(dt, near, still);
    if (M.look === 'song') { this.humT = (this.humT || 0) - dt; if (this.humT <= 0) { this.humT = 3.9; M.men.forEach((m, i) => { const n = this.one(m.who); if (n && len2(n.pos, hero) < 26) this.sound('river_hum', n.pos, { i: m.hums ?? i, gain: 1, ref: 2.6, prio: 2 }); }); } }
    // the mark: the nearest whom she has not asked; it stands on the man himself
    let b = null, d = 1e9; for (const m of M.men) { const n = !m.asked && !(m.known && !m.has && this.past(m, hero)) && this.one(m.who); if (n) { const q = len2(n.pos, hero); if (q < d) { d = q; b = n; } } } this.mark(b ? b.pos : null);
    const m = near >= 0 && M.men[near]; let say = this.saidT > 0 ? this.said : m && m.known ? this.word(m.sees) : this.word(M.look === 'song' ? 'hear' : 'near'); if (this.ui) this.paint('', say, M.ready && !(this.saidT > 0) ? [this.word('call', { name: this.c.name })] : null, false);
  }
  // one whose sign is known and who is not the one: the mark goes on as soon as she turns away
  past(m, hero) { const n = this.one(m.who); return !!n && len2(n.pos, hero) > 3; }

  // ================================================================ what stands there
  clear() { for (const k of ['C', 'R']) if (this[k]) { const X = this[k]; X.gone = true; for (const m of X.all) { m.removeFromParent(); if (m.isPoints) m.geometry.dispose(); if (m.userData) m.userData.gone = true; m.traverse((x) => { if (x.name === 'onlookers' && x.geometry) x.geometry.dispose(); }); } this[k] = null; } if (this.L) { this.L.removeFromParent(); this.L = null; } }
  mine() { const r = this.g.runner, id = r && r.state !== 'idle' && this.g.def && this.g.def.id; return id === KEYS_ID ? 'keys' : id === NAMES_ID ? 'names' : null; }
  house(dt) {
    const o = this.court(); if (!o) return; if (!this.C) {
      const leaves = new THREE.InstancedMesh(leafGeo(), plainMat, 5), fire = new THREE.InstancedMesh(flameGeo(), new THREE.MeshBasicMaterial({ color: 0xffd07a }), 6), glow = points(6, 1.5, 0xff9a3c, 0.5, 'e13_glow'); leaves.name = 'e13_leaves'; leaves.receiveShadow = true; fire.name = 'e13_fire'; leaves.frustumCulled = fire.frustumCulled = false; leaves.raycast = fire.raycast = () => {};
      this.C = { all: [leaves, fire, glow], leaves, fire, glow, a: DOORS.map(() => null), t: 0, lit: DOORS.map(() => burns(new THREE.Object3D(), 'room')), his: burns(new THREE.Object3D(), 'torch') }; this.g.root.add(leaves, fire, glow);
      this.C.posts = DOORS.map((x) => this.g.onGround(V(o.x + x + 1.35, 0, o.z + WALL_Z - 0.55)).setComponent(1, this.g.onGround(V(o.x + x + 1.35, 0, o.z + WALL_Z - 0.55)).y + 1.54)); this.C.feet = DOORS.map((x) => this.g.onGround(V(o.x + x - LEAF_W / 2, 0, o.z + WALL_Z)));
    }
    const C = this.C, D = String(this.is('keys.doors') || '00000'), L = String(this.is('keys.lamps') || '11111'); C.t += dt; let move = false;
    DOORS.forEach((x, i) => { const to = D[i] === '1' ? 0 : 2.85; if (C.a[i] === null) { C.a[i] = to; move = true; } else if (C.a[i] !== to) { C.a[i] += clamp(to - C.a[i], -dt * 6.5, dt * 6.5); move = true; } });
    if (move) { DOORS.forEach((x, i) => C.leaves.setMatrixAt(i, _m.compose(_v.copy(C.feet[i]).add(V(0, 0, C.a[i] > 1 ? -0.16 : 0)), _q.setFromAxisAngle(Y, C.a[i]), _one))); C.leaves.instanceMatrix.needsUpdate = true; }
    const him = this.one('kanaka'), his = him && this.is('keys.his_lamp') ? him.pos : null, flame = (i, p, obj) => { if (p) { const k = 1 + 0.14 * Math.sin(C.t * 11 + i * 2) + 0.08 * Math.sin(C.t * 23 + i); C.fire.setMatrixAt(i, _m.compose(_v.set(p.x, p.y, p.z), _q.identity(), V(k, k, k))); put(C.glow, i, p.x, p.y + 0.12, p.z); obj.position.copy(p); if (!obj.parent) this.g.root.add(obj); } else { C.fire.setMatrixAt(i, _m.makeScale(0, 0, 0)); put(C.glow, i, 0, -999, 0); if (obj.parent) obj.removeFromParent(); } };
    DOORS.forEach((x, i) => flame(i, L[i] === '1' ? C.posts[i] : null, C.lit[i])); flame(5, his ? V(his.x + Math.sin(him.yaw) * 0.34 + Math.cos(him.yaw) * 0.2, his.y + 1.05, his.z + Math.cos(him.yaw) * 0.34 - Math.sin(him.yaw) * 0.2) : null, C.his); C.fire.instanceMatrix.needsUpdate = true;
  }
  river(dt) {
    const o = this.g.locF0('loc_nr_bank'); if (!o) return; const want = String(this.is('river.risen') || 'none'), lamps = String(this.is('river.lamps') || '0000');
    if (!this.R) {
      const fire = new THREE.InstancedMesh(flameGeo(), new THREE.MeshBasicMaterial({ color: 0xffd07a }), 4), glow = points(4, 1.7, 0xff9a3c, 0.55, 'e13_glow'), halo = points(40, 3.2, 0x8fa6d8, 0, 'e13_halo'), who = new THREE.Group(); who.name = 'e13_risen'; fire.frustumCulled = false; fire.raycast = () => {};
      this.R = { all: [fire, glow, halo, who], fire, glow, halo, who, t: 0, u: want === 'on' || want === 'go' ? 1 : 0, was: want, seats: null, lit: LAMPS.map(() => burns(new THREE.Object3D(), 'room')), U: { e13Up: { value: 0 }, e13Fade: { value: 1 }, e13T: { value: 0 } } }; this.g.root.add(fire, glow, halo, who);
      this.R.at = LAMPS.map(([x, z]) => { const p = this.g.onGround(V(o.x + x, 0, o.z + z)); p.y += 0.3; return p; });
    }
    const R = this.R; R.t += dt; R.U.e13T.value = R.t; if (want !== R.was) { if (want === 'rise') R.u = 0; if (want === 'on') R.u = Math.max(R.u, 0.999); R.was = want; }
    if (want === 'rise' && !this.sys.dark) R.u = Math.min(1, R.u + dt / UP_S); if (want === 'on') R.u = 1; if (want === 'go') R.u = Math.max(0, R.u - dt / GO_S); if (want === 'none') R.u = 0;
    R.U.e13Up.value = R.u; R.who.visible = R.u > 0.001; if (want !== 'none' && !R.seats) this.raise(R, o);
    LAMPS.forEach((q, i) => { const p = lamps[i] === '1' ? R.at[i] : null, k = p ? 1.25 + 0.15 * Math.sin(R.t * 10 + i * 2) : 0; R.fire.setMatrixAt(i, p ? _m.compose(p, _q.identity(), V(k, k, k)) : _m.makeScale(0, 0, 0)); put(R.glow, i, p ? p.x : 0, p ? p.y + 0.14 : -999, p ? p.z : 0); const b = R.lit[i]; if (p) { b.position.copy(p).y += 0.5; if (!b.parent) this.g.root.add(b); } else if (b.parent) b.removeFromParent(); }); R.fire.instanceMatrix.needsUpdate = true;
    // the soft light behind each of them, and behind those of the story who came out of the water (their ids begin with m_)
    let n = 0; for (const s of R.seats || []) { const u = upAt(R.u, s.seed); if (u > 0.02 && n < 28) put(R.halo, n++, o.x + s.x, o.y + s.y + 1.15 * u, o.z + s.z); } for (const e of this.dead()) if (n < 40) put(R.halo, n++, e.pos.x, e.pos.y + 1.15, e.pos.z); for (let i = n; i < (R.n || 0); i++) put(R.halo, i, 0, -999, 0); R.n = n; R.halo.material.opacity = 0.2 * (want === 'none' ? 0 : want === 'rise' ? R.u : want === 'go' ? 0.3 + 0.7 * R.u : 1);
  }
  dead() { const c = this.sys.ctx, out = []; for (const e of (c && c.cleanup) || []) if (/^m_/.test(e.localId || '')) { const n = this.one(e.localId); if (n) out.push(n); } return out; }
  // twenty-six who stand in the water as it takes them to the knees; where the story's people stand nobody of them is
  raise(R, o) {
    const S = (R.seats = []), busy = CLEAR.map((id) => this.g.locF0('loc_nr_' + id)).filter(Boolean); for (let i = 0; i < 90 && S.length < 26; i++) { const x = -33 + 17 * rnd(i * 3 + 1), z = -30 + 62 * rnd(i * 7 + 2), p = V(o.x + x, 0, o.z + z); if (busy.some((b) => len2(b, p) < 2.3) || S.some((s) => Math.hypot(s.x - x, s.z - z) < 1.5)) continue; const g = this.g.ground(p), y = Math.max(g === null ? -9 : g, WATER - 0.72) - o.y; S.push({ x, y, z, yaw: Math.PI / 2 + (rnd(i * 5) - 0.5) * 1.5, act: i % 7 === 3 ? 'namaste' : i % 5 === 2 ? 'talk' : 'idle', woman: false, seed: rnd(i * 11 + 4) }); }
    const mat = risenMat(R.U), G = R.who; G.position.copy(o); onlookers(this.g, G, S, mat, { bodies: 5, tris: 420, turns: true }).then(() => { G.traverse((m) => { if (!m.isMesh || !m.userData.who) return; const a = m.geometry.attributes.position, seed = new Float32Array(a.count), foot = new Float32Array(a.count), ix = m.geometry.index.array; for (const [j, f, t] of m.userData.who) for (let k = f; k < t; k++) { const v = ix[k]; seed[v] = S[j].seed; foot[v] = S[j].y; } m.geometry.setAttribute('e13seed', new THREE.BufferAttribute(seed, 1)); m.geometry.setAttribute('e13foot', new THREE.BufferAttribute(foot, 1)); m.receiveShadow = false; m.renderOrder = 3; m.frustumCulled = false; m.raycast = () => {}; }); }).catch(() => {});
  }
  // the lamp in her hand
  hold(dt) {
    const c = this.g.c, h = c && c.hero && c.hero.obj, on = !!h && !!this.is('river.lamp') && this.mine() === 'names'; if (!on) { if (this.L) { this.L.removeFromParent(); this.L = null; } return; }
    if (!this.L) { const G = (this.L = new THREE.Group()), Q = []; part(Q, new THREE.CylinderGeometry(0.085, 0.035, 0.05, 10), 0x9a5b3a, 0, 0, 0); part(Q, new THREE.CylinderGeometry(0.07, 0.07, 0.01, 10), 0xd9a63a, 0, 0.022, 0); const m = new THREE.Mesh(mergeGeometries(Q), plainMat), f = new THREE.Mesh(flameGeo(), new THREE.MeshBasicMaterial({ color: 0xffd78a })); f.position.y = 0.01; m.raycast = f.raycast = () => {}; const g = points(1, 0.8, 0xff9a3c, 0.55, 'e13_hand'); put(g, 0, 0, 0.12, 0); G.add(m, f, g, burns(new THREE.Object3D(), 'room')); G.name = 'e13_lamp'; G.position.set(0.24, 1.2, 0.44); }
    if (this.L.parent !== h) h.add(this.L); const ctl = c.heroControls; this.beat = (this.beat || 0) - dt; if (this.beat <= 0 && ctl && ctl.heroGesture && !this.g.cine && !(ctl.gesture && !/^e13/.test(ctl.gesture.kind))) { this.beat = 0.6; ctl.heroGesture('e13_lamp', 1); }
  }
  // who walks to and fro at his place, one of them lame
  pacing(dt) {
    const W = this.W; W.t += dt; W.all.forEach((id, i) => { const n = this.one(id); if (!n) return; let h = W.home.get(id); if (!h) { h = { p: n.pos.clone(), dir: 1, rest: i * 0.7 }; W.home.set(id, h); n.ai = () => true; } if (n.ai === null) { n.obj.rotation.z = 0; return; } const L = W.lame.includes(id), k = L ? lame(W.t) : { v: i % 2 ? 1.15 : 0.8, lean: 0 }; h.rest -= dt; const e = V(0, 0, h.dir * 3.1).add(h.p).sub(n.pos); e.y = 0; if (h.rest > 0) { n.speed = 0; return; } if (e.length() < 0.25) { h.dir *= -1; h.rest = 1.6; return; } const yaw = Math.atan2(e.x, e.z), a = Math.atan2(Math.sin(yaw - n.yaw), Math.cos(yaw - n.yaw)); n.yaw += a * Math.min(1, dt * 4); if (Math.abs(a) > 0.8) { n.speed = 0; return; } n.speed = Math.max(0.5, k.v); n.obj.rotation.z = k.lean; this.sys.moveThing(n, this.g.onGround(n.pos.clone().addScaledVector(e.normalize(), k.v * dt))); });
  }

  // ================================================================ every step
  update(dt) {
    const w = this.mine(); if (w === 'keys') this.house(dt); else if (w === 'names') this.river(dt); else if (this.C || this.R) this.clear(); this.hold(dt); if (this.W && !this.quiet()) this.pacing(dt);
    if (!this.o || !this.M) return; if (this.quiet()) { if (this.kind === 'hunt') { const o = this.court(); if (o) this.walkHim(0, o); } return; } this.t += dt; const H = this.g.hud; if (!this.shown && (this.t > 9 || !(H.render && H.render.sub)) && this.t > 0.3) { this.shown = true; this.key = ''; } if (!this.shown && this.kind === 'hunt') { const o = this.court(); if (o) this.walkHim(dt, o); return; }
    this.pad(); const a = this.g.autopilot; if (a && a.on) this.auto(dt); if (!this.o || !this.M) return; const h = this.g.heroF0(); if (this.kind === 'seek') this.seeking(dt, h); else this.doors(dt, h);
  }
  // where she should stand now and which button is right: for the test's robot and the thumb test; nothing of the game reads it
  testApi() {
    const M = this.M; if (!M) return { next: null, press: null }; if (this.kind === 'seek') { const m = M.men.find((x) => x.has), n = m && this.one(m.who); return { next: n ? n.pos : null, stop: 2, press: M.ready && M.men[M.at].has && !(this.saidT > 0) ? 0 : null }; }
    const h = this.g.heroF0(), to = this.kind === 'hunt' ? (M.target >= 0 && M.open.has(M.target) ? M.target : this.at >= 0 ? this.at : -1) : this.nextLock(h), B = this.at === to && this.buttons(); return { next: to >= 0 ? this.doorPos(to) : null, press: B ? B.indexOf(this.at) : null, run: this.kind === 'hunt' };
  }
  auto(dt) { const T = this.testApi(); if (T.press === null) { this.wait = 0; return; } this.wait = (this.wait || 0) + dt; if (this.wait > 1.3) { this.wait = 0; this.press(T.press); } }
}
// places of the story's people in the water: none of the crowd stands there
const CLEAR = ['w_1', 'w_2', 'w_3', 'w_1b', 'w_3b', 'm_1', 'm_2', 'm_3', 'c_1', 'c_2', 'c_3', 'k_duryodhana', 'k_duhshasana', 'k_vikarna', 'k_me', 'q_karna', 'q_me', 'p_two_a', 'p_two_b', 'f_1', 'f_2', 'f_father', 'j_man', 'o_go', 'o_own', 'g_deep', 'g_father', 'g_father_2', 'vyasa_w', 'p_look', 'p_two_me', 'g_hand'];
function risenMat(U) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, emissive: 0x5a6076, emissiveIntensity: 0.55 }); m.name = 'e13_risen';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = 'attribute float e13seed;\nattribute float e13foot;\nuniform float e13Up;\nuniform float e13T;\nvarying float vE13;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat e13h = transformed.y - e13foot; float e13a = clamp( ( e13Up - e13seed * 0.55 ) / 0.45, 0.0, 1.0 ); e13a = e13a * e13a * ( 3.0 - 2.0 * e13a );\ntransformed.y += ( e13a - 1.0 ) * 1.95; transformed.x += sin( e13T * 0.7 + e13seed * 40.0 ) * 0.03 * e13h; vE13 = smoothstep( 0.25, 1.15, e13h ) * smoothstep( 0.0, 0.5, e13a );'); s.fragmentShader = 'varying float vE13;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= 0.18 + 0.72 * vE13; outgoingLight = mix( outgoingLight, vec3( dot( outgoingLight, vec3( 0.33 ) ) ) * vec3( 0.92, 1.0, 1.15 ), 0.3 );\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'e13_risen'; return m;
}
