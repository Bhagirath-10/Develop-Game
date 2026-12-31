// Chance meetings on the road (doc 18 CU2, GTA VI / RDR2 style): short scenes of free roam that the world shows by
// sound and sight, never by a map icon.  A cue first: a shout, a scream, cows lowing, drums, a bell, from a spot 60 to
// 120 m to the side of the hero's way and out of view, with a column of smoke or dust over some of them; a faint dot on
// the mini-map only once he is within 40 m.  Close by, the people call to him (a subtitle); "Talk" opens two answers.
// Each answer changes Dharma, gold (g.purse), standing with the city, sometimes the wanted level (a `Crime`), and is a
// deed in the log (g.echoes).  Walking off from people who asked for help counts as walking past (like campaign.js).
//
// The scenes (period-true, the Mahabharata age): a cattle raid on a Brahmin's cows; an old man asking for a gift (a
// test, like Indra before Karna); pilgrims who are dacoits; wild dogs at a boy's goats; a wrestler's open challenge; a
// cobra at a village well; a quarrel over a boundary stone; a hay fire; a bard singing the hero's deeds wrongly; a
// wedding party on the road; bandits at a merchant's cart.
//
// It shares one slot with the chance meetings of the mission files (campaign.js random events): never both at once,
// and the campaign's own cooldown is held while a scene runs.  Its own rules: one scene at a time; none in a mission,
// a scene, a choice, a side activity, at wanted level 2 or more, or at night for a daytime scene; 2.5 to 4 minutes of
// free roam between two.  Phone-cheap: at most three people (the built bodies in other clothes), four animals of the
// village herds, two props and eight sprites, a step every half second, the plume and the animals every frame.
// The test hooks: testApi() (window.__preview.game.encounters(), test_encounters.mjs).
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { inHours } from './mission.js';
import { onSite } from '../land/sites.js';
import { NAMES } from './text.js';
import { ENC_W } from './encounters_words.js';
import { makeSnake } from './acting.js';
import { gltfLoader } from '../gltf.js';
import { audio } from '../audio/audio.js';
import { spoken } from '../audio/spoken.js';      // (a line stands until its voice is through)
import { registerBlipKind } from '../ui/radar_kinds.js';
import { dull } from '../render/burning.js';
import { trackHorse } from '../render/crowd.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const rnd = (a, b) => a + Math.random() * (b - a);
const r1 = (x) => Math.round(x * 10) / 10;
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

registerBlipKind('stir', { shape: 'dot', color: '#e8dcc0', size: 5, edge: false, label: { en: ENC_W.en.stir, hi: ENC_W.hi.stir } });

// the people: a built body in the scene's clothes (linear colours of the cloth materials)
const LOOK = {
  brahmin: { body: 'kripa', cloth: { Dhoti: [0.78, 0.76, 0.68], Uttariya: [0.78, 0.76, 0.68], Sash: [0.55, 0.36, 0.08] } },
  raider: { body: 'o_bahu', cloth: { Dhoti: [0.07, 0.05, 0.04], Uttariya: [0.22, 0.05, 0.02], Sash: [0.05, 0.05, 0.05] } },
  old_man: { body: 'vyasa', cloth: { Dhoti: [0.3, 0.26, 0.19], Uttariya: [0.26, 0.22, 0.16], Sash: [0.2, 0.17, 0.13] } },
  pilgrim: { body: 'o_armoury_master', cloth: { Dhoti: [0.68, 0.42, 0.12], Uttariya: [0.66, 0.3, 0.04], Sash: [0.5, 0.28, 0.08] } },
  herd_boy: { body: 'ekalavya', cloth: { Dhoti: [0.6, 0.55, 0.42], Uttariya: [0.35, 0.22, 0.1], Sash: [0.35, 0.22, 0.1] } },
  wrestler: { body: 'jarasandha', cloth: { Dhoti: [0.45, 0.06, 0.02], Uttariya: [0.45, 0.06, 0.02], Sash: [0.3, 0.2, 0.05] } },
  woman: { body: 'o_gauri' },
  farmer: { body: 'o_bahu', cloth: { Dhoti: [0.62, 0.58, 0.48], Uttariya: [0.4, 0.3, 0.15], Sash: [0.3, 0.2, 0.1] } },
  farmer2: { body: 'o_armoury_master', cloth: { Dhoti: [0.58, 0.55, 0.45], Uttariya: [0.12, 0.2, 0.3], Sash: [0.12, 0.2, 0.3] } },
  bard: { body: 'kripa', cloth: { Dhoti: [0.7, 0.62, 0.4], Uttariya: [0.08, 0.3, 0.32], Sash: [0.6, 0.4, 0.05] } },
  groom: { body: 'o_armoury_master', cloth: { Dhoti: [0.82, 0.6, 0.1], Uttariya: [0.6, 0.04, 0.04], Sash: [0.82, 0.6, 0.1] } },
  dancer: { body: 'o_shona' },
  merchant: { body: 'o_armoury_master', cloth: { Dhoti: [0.72, 0.68, 0.55], Uttariya: [0.3, 0.1, 0.25], Sash: [0.6, 0.45, 0.1] } },
  bandit: { body: 'o_bahu', cloth: { Dhoti: [0.1, 0.08, 0.05], Uttariya: [0.08, 0.08, 0.08], Sash: [0.3, 0.04, 0.02] } },
  onlooker: { body: 'o_bahu', cloth: { Dhoti: [0.6, 0.56, 0.46], Uttariya: [0.45, 0.35, 0.2], Sash: [0.45, 0.35, 0.2] } },
};
for (const r of Object.keys(LOOK)) NAMES['npc_x_enc_' + r] = { en: ENC_W.en.names[r], hi: ENC_W.hi.names[r] };

// The scenes.  hours: [from, to) or null (any hour); cue: [sound, gain, rate]; plume: smoke | dust | null;
// people: [role, [right, toward the hero] m] (the first speaks first); animals / props: [id, [right, toward] m];
// kind: help (walking off after they asked counts as walking past) | trap | contest | choice;
// a, b: what each answer does:  fight (the foes: roles) | spar (the role) | turn (the trap springs) | now;
//   fx (on a win, or at once): dharma, money (+ earned, − paid), standing, deed (echoes), crime, item, heal, line;
//   lose (a fight or bout lost);  away: the walk-past effects (help scenes)
export const SCENES = {
  raiders: {
    hours: [6, 19], cue: [['moo_cow', 1, 1], ['shout_halt', 0.8, 1]], plume: 'dust', kind: 'help',
    away: -2, people: [['brahmin', [0, 3]], ['raider', [-3, -3]], ['raider', [3, -4]]], animals: [['cow', [-1, -5]], ['cow', [2.5, -6.5]]],
    a: { do: 'fight', foes: ['raider'], fx: { dharma: 3, money: 1, standing: 1, deed: 'helped' }, herd: 'home' },
    b: { do: 'now', fx: { dharma: -2, deed: 'ignored' }, herd: 'away', leave: ['raider'] },
  },
  old_man: {
    hours: [6, 20], cue: [['call_trader', 0.7, 0.8]], plume: null, kind: 'help',
    people: [['old_man', [0, 0]]],
    a: { do: 'now', fx: { give: 1, dharma: 4, deed: 'helped', heal: true }, vanish: true },
    b: { do: 'now', fx: { dharma: -1 }, leave: ['old_man'] },
  },
  pilgrims: {
    hours: [6, 18], cue: [['ghanta', 0.6, 1], ['ghanta', 0.5, 1.2]], plume: null, kind: 'trap',
    people: [['pilgrim', [0, 0]], ['pilgrim', [-1.8, -1.2]], ['pilgrim', [1.8, -1.4]]],
    a: { do: 'turn', foes: ['pilgrim'], fx: { money: 2, dharma: 2, standing: 1, deed: 'ambush' } },
    b: { do: 'now', fx: {}, leave: ['pilgrim'] },
  },
  dogs: {
    hours: [6, 19], cue: [['bark', 0.9, 1], ['bleat', 0.7, 1]], plume: null, kind: 'help',
    people: [['herd_boy', [0, 2]]], animals: [['goat', [-2, -1]], ['goat', [1.5, -2]], ['dog', [-4, -5]], ['dog', [3, -6]]],
    a: { do: 'now', fx: { dharma: 2, standing: 1, deed: 'helped' }, herd: 'dogs_run' },
    b: { do: 'now', fx: { dharma: -1, deed: 'ignored' }, herd: 'goat_lost' },
  },
  wrestler: {
    hours: [8, 18], cue: [['dhol_dagga', 0.8, 1], ['dhol_tilli', 0.6, 1]], plume: null, kind: 'contest',
    people: [['wrestler', [0, 0]], ['onlooker', [-3.5, 1]], ['onlooker', [3.5, 1.5]]],
    a: { do: 'spar', foe: 'wrestler', fx: { money: 2, standing: 2, deed: 'win' }, lose: { standing: -1 } },
    b: { do: 'now', fx: { standing: -1 } },
  },
  snake: {
    hours: [6, 19], cue: [['scream', 0.6, 1.15], ['gasp', 0.6, 1]], plume: null, kind: 'help',
    people: [['woman', [-2.2, 1.6]]], props: [['well', [0, -1]], ['snake', [0, -1]]],
    a: { do: 'now', fx: { dharma: 3, standing: 1, deed: 'helped' }, snake: 'free' },
    b: { do: 'now', fx: { dharma: -2, standing: 1 }, snake: 'dead' },
  },
  quarrel: {
    hours: [6, 21], cue: [['shout_halt', 0.7, 0.9], ['shout_halt', 0.6, 1.1]], plume: null, kind: 'choice',
    people: [['farmer', [-1.1, 0]], ['farmer2', [1.1, 0]]], props: [['stone', [0, -1.5]]],
    a: { do: 'now', fx: { dharma: 2, standing: 1, deed: 'helped' } },
    b: { do: 'now', fx: { money: 1, dharma: -3, deed: 'choice' } },
  },
  fire: {
    hours: null, cue: [['fire', 0.9, 1], ['scream', 0.5, 0.95]], plume: 'smoke', kind: 'help', away: -2,
    people: [['farmer', [2.2, 1]]], props: [['straw_heap', [0, -2.5]], ['flames', [0, -2.5]]],
    a: { do: 'now', fx: { dharma: 3, standing: 2, deed: 'helped' }, fire: 'out' },
    b: { do: 'now', fx: { dharma: -2, deed: 'ignored' } },
  },
  bard: {
    hours: [10, 20], cue: [['vina', 0.7, 1]], plume: null, kind: 'choice',
    people: [['bard', [0, 0]], ['onlooker', [-2.5, 1.5]]],
    a: { do: 'now', fx: { dharma: 1, standing: 1 } },
    b: { do: 'now', fx: { pay: 0.5, standing: 2, dharma: -1 } },
  },
  wedding: {
    hours: [9, 18], cue: [['dhol_dagga', 0.9, 1.1], ['tabla_dha', 0.7, 1]], plume: null, kind: 'choice',
    people: [['groom', [0, 0]], ['dancer', [-2, 1]], ['dancer', [2, 1.2]]],
    a: { do: 'now', fx: { standing: 2, dharma: 1, item: 'item_apupa' } },
    b: { do: 'now', fx: { standing: -2, dharma: -1 }, leave: ['groom', 'dancer'] },
  },
  merchant: {
    hours: [6, 18], cue: [['scream', 0.6, 0.9], ['shout_halt', 0.8, 1]], plume: 'dust', kind: 'help',
    people: [['merchant', [-1.6, 1]], ['bandit', [1.6, -0.6]], ['bandit', [2.6, -3]]], props: [['cart_solid', [0, -2.5]]],
    a: { do: 'fight', foes: ['bandit'], fx: { money: 3, dharma: 2, standing: 2, deed: 'helped' } },
    b: { do: 'now', fx: { money: 2, dharma: -5, crime: 'theft' }, leave: ['bandit', 'merchant'] },
  },
};
export const SCENE_IDS = Object.keys(SCENES);
const DEED_W = { choice: -3 };

const FIRST_S = 60;                 // free roam before the first scene
const COOL = [150, 240];            // free roam between two scenes
const CHECK_S = 4, CHANCE = 0.35;
const NEAR_M = [60, 120], HINT_M = 40, MEET_M = 16, TALK_M = 4.2, AWAY_M = 60, GIVEUP_M = 200, GIVEUP_S = 200;

// ------------------------------------------------------------ cheap shared things: the props and animals, the plume
const cache = new Map();
function loadGlb(url) { if (!cache.has(url)) { const p = new Promise((ok, no) => gltfLoader().load(url, ok, undefined, no)); cache.set(url, p); p.catch(() => cache.delete(url)); } return cache.get(url); }
let puffTex = null;
function puffTexture() {
  if (puffTex) return puffTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  puffTex = new THREE.CanvasTexture(c); return puffTex;
}
// a column of smoke (dark, tall) or dust (tan, low): eight sprites rising and fading in turn
function makePlume(kind) {
  const smoke = kind === 'smoke'; const grp = new THREE.Group(); grp.name = 'enc_plume';
  const n = 8; const sprites = [];
  for (let i = 0; i < n; i++) {
    const m = dull(new THREE.SpriteMaterial({ map: puffTexture(), color: smoke ? 0x4a4440 : 0xb8a07a, transparent: true, depthWrite: false, opacity: 0, fog: false }));
    const s = new THREE.Sprite(m); s.userData.p = i / n; grp.add(s); sprites.push(s);
  }
  return { grp, sprites, smoke, h: smoke ? 26 : 7, w: smoke ? 7 : 5, k: 1 };
}
function stepPlume(P, dt) {
  for (const s of P.sprites) {
    let p = s.userData.p + dt / (P.smoke ? 9 : 4); if (p > 1) p -= 1; s.userData.p = p;
    const drift = p * p * (P.smoke ? 6 : 2);
    s.position.set(drift + Math.sin(p * 7 + s.id) * 0.6, 0.6 + p * P.h, Math.cos(p * 5 + s.id) * 0.6);
    const sc = (1.5 + p * P.w) * (0.6 + 0.4 * P.k); s.scale.set(sc, sc, sc);
    s.material.opacity = Math.sin(p * Math.PI) * (P.smoke ? 0.55 : 0.4) * P.k;
  }
}
function makeFlames() {
  const grp = new THREE.Group(); const fl = [];
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: i % 2 ? 0xffa030 : 0xff6a10, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85, fog: false }));
    s.position.set((i - 1.5) * 0.5, 0.9, (i % 2) * 0.4 - 0.2); s.scale.setScalar(1.6); grp.add(s); fl.push(s);
  }
  grp.userData.flames = fl; return grp;
}
// the boundary stone of a field: a rough upright slab, wider at the foot, with a rounded top, leaning a little, with two
// smaller stones wedged at its foot and a red mark of worship on its face (it was a plain grey box)
export function makeStone() {
  const g = new THREE.Group(), hash = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v) - 0.5; };
  const rough = (w, h, d, amp, seed) => {
    const G = new THREE.SphereGeometry(0.5, 14, 12), P = G.attributes.position, C = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v) * 2, 0.55) / 2;      // (between a ball and a block)
      const kx = Math.round(x * 50), ky = Math.round(y * 50), kz = Math.round(z * 50), n = hash(kx + seed, ky, kz), m = hash(Math.round(x * 5) + seed, Math.round(y * 6), Math.round(z * 5));
      x = sq(x); y = sq(y); z = sq(z); const foot = 1.12 - 0.34 * (y + 0.5), k = 1 + amp * (n * 0.8 + m);
      P.setXYZ(i, x * w * foot * k, (y + 0.5) * h * (1 + amp * n * 0.4) - 0.06, z * d * foot * k);
      const mark = seed === 3 && Math.abs(z) > 0.25 && Math.hypot(x / 0.2, (y - 0.237) / 0.13) < 1, t = 0.82 + 0.3 * (m + 0.5) * (0.55 + 0.45 * Math.min(1, (y + 0.5) * 2.5)) + n * 0.12;      // (darker at the damp foot)
      C[i * 3] = mark ? 0.3 : 0.135 * t; C[i * 3 + 1] = mark ? 0.035 : 0.118 * t; C[i * 3 + 2] = mark ? 0.018 : 0.092 * t;
    }
    G.setAttribute('color', new THREE.BufferAttribute(C, 3)); const F = G.toNonIndexed(); F.computeVertexNormals(); G.dispose();      // (flat faces: hewn, not cast)
    const o = new THREE.Mesh(F, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); o.castShadow = o.receiveShadow = true; g.add(o); return o;
  };
  const s = rough(0.4, 0.84, 0.24, 0.16, 3); s.rotation.set(0.05, 0, 0.07);
  rough(0.26, 0.2, 0.22, 0.24, 11).position.set(0.27, 0, 0.1); rough(0.2, 0.15, 0.24, 0.24, 19).position.set(-0.26, 0, 0.05);
  return g;
}

export class Encounters {
  constructor(g) {
    this.g = g; this.live = null; this.menu = null; this.seq = 0;
    this.on = !navigator.webdriver || (g.params && g.params.get('encounters') === '1');
    this.freeT = 0; this.nextAt = FIRST_S; this.checkT = 0; this.recent = [];
    this.log = []; this.results = []; this.cues = 0; this.lastCue = null; this.lastSpawn = null; this.lastRefusal = null;
    this.subLeft = 0;
    const b = g.bus;
    b.on('MissionStarted', () => { if (this.live) this.end('mission'); });
    b.on('PlayerDied', () => { const L = this.live; if (L && L.phase === 'act') this.resolve(false); });
    // the chance meetings of the mission files are heard too: a call from their place when they come up
    if (g.campaign) g.campaign.on('EventSpawned', (e) => { const p = e.mission && e.mission.place && g.location(e.mission.place); if (p) this.cue(g.onGround(g.kmToF0(p)), e.colour === 'red' ? ['shout_halt', 0.8, 1] : ['scream', 0.5, 1.1]); });
  }
  get hc() { return this.g.c.heroControls || null; }
  get lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(id, k) { const L = ENC_W[this.lang], E = ENC_W.en; return (id ? (L[id] && L[id][k]) ?? E[id][k] : L[k] ?? E[k]) ?? k; }
  reset() { if (this.live) this.end('reset'); this.freeT = 0; this.nextAt = FIRST_S; this.recent = []; this.results = []; }

  // ------------------------------------------------------------ may a scene start now?  (null: yes; else the reason)
  blocked() {
    const g = this.g;
    if (g.runner.busy || g.cine || g.inputLocked() || g.coldOpen || g.endingRunning || g.passResult || g.bigChoice) return 'busy';
    if ((g.heat?.level || 0) >= 2) return 'wanted';
    if (g.jobs && g.jobs.run) return 'busy';
    if (g.campaign && g.campaign.live) return 'event';
    const h = this.hc; if (h && h.moves && h.moves.swim) return 'busy';
    return null;
  }
  refusal(id, opts = {}) {
    if (this.live) return 'active';
    const b = this.blocked(); if (b) return b;
    if (!opts.anyTime && this.freeT < this.nextAt) return 'cooldown';
    const S = SCENES[id]; if (!S) return 'unknown';
    if (!opts.anyHour && S.hours && !inHours(this.g.hour, S.hours[0], S.hours[1])) return 'hours';
    return null;
  }

  // ------------------------------------------------------------ every logic step (game.step)
  tick(dt) {
    const g = this.g; const L = this.live;
    if (!this.blocked()) this.freeT += dt;
    if (L) {
      this.frame(L, dt);
      if (g.campaign) g.campaign.lastEventT = g.campaign.freeT;          // the campaign's chance meetings wait for this one
      L.acc += dt; if (L.acc >= 0.5) { const s = L.acc; L.acc = 0; this.slow(L, s); }
    } else if (this.on) {
      this.checkT += dt;
      if (this.checkT >= CHECK_S) { this.checkT = 0; if (Math.random() < CHANCE) this.attempt(); }
    }
    if (this.subLeft > 0 && !(this.subLeft <= dt && spoken.holds()) && (this.subLeft -= dt) <= 0) this.clearSub();
  }
  // a natural start: a scene that may run now, not one of the last few
  attempt() {
    const ids = SCENE_IDS.filter((id) => !this.recent.includes(id) && !this.refusal(id));
    if (!ids.length) { this.lastRefusal = this.refusal(SCENE_IDS[0]) || 'none'; return null; }
    if (this.g.offers && !this.g.offers.may('encounter')) { this.lastRefusal = 'offer_clock'; return null; }     // one clock for the world's offers (comings.js)
    const id = this.start(ids[Math.floor(Math.random() * ids.length)]);
    if (id && this.g.offers) this.g.offers.took('encounter');
    return id;
  }

  // ------------------------------------------------------------ a scene starts: its spot, people, animals, props, cue
  // the spot: 60-120 m to one side of the way he goes (not ahead, not behind), out of the camera's view, on open ground
  pickSpot() {
    const g = this.g, st = g.state; const hero = g.heroF0();
    const way = st.speed > 0.6 ? st.yaw : (st.camYaw ?? st.yaw);
    const sides = Math.random() < 0.5 ? [1, -1] : [-1, 1];
    let fallback = null;
    for (const off of [95, 75, 115, 60, 130]) for (const side of sides) for (const d of [rnd(75, 105), 68, 112]) {
      const a = way + side * THREE.MathUtils.degToRad(off);
      const p = hero.clone().add(V(Math.sin(a) * d, 0, Math.cos(a) * d));
      if (g.world.heightAt(g.sceneOf(p), false) === null) continue;            // off the built land
      const q = g.free(p, 12, 4.5);            // room for the scene's people and props
      { const W = g.world, w = g.sceneOf(q); if (W.land && W.land.fn && onSite(W.land.fn, W.origin.x + w.x / 1000, W.origin.y - w.z / 1000, 6)) continue; }       // not in a roadside scene
      const dq = flatD(q, hero); if (dq < NEAR_M[0] || dq > NEAR_M[1]) continue;
      const cand = { at: q, d: dq, off: Math.abs(THREE.MathUtils.radToDeg(Math.atan2(Math.sin(yawTo(hero, q) - way), Math.cos(yawTo(hero, q) - way)))), inView: this.inView(q) };
      if (!cand.inView) return cand;
      if (!fallback && !g.lineOfSight(g.camera.position.clone(), g.sceneOf(q).setY(g.sceneOf(q).y + 1.5))) fallback = cand;      // in the picture, but behind a house
    }
    return fallback;
  }
  inView(p, h = 1.5) {
    const g = this.g; const v = _v.copy(p).add(g.root.position); v.y += h; v.project(g.camera);
    return v.z < 1 && v.z > -1 && Math.abs(v.x) <= 1.02 && Math.abs(v.y) <= 1.02;
  }
  start(id, opts = {}) {
    const g = this.g, S = SCENES[id]; if (!S) return null;
    const why = this.refusal(id, opts); if (why) { this.lastRefusal = why; return null; }
    const spot = opts.at ? { at: opts.at.clone(), d: flatD(opts.at, g.heroF0()), off: 0, inView: this.inView(opts.at) } : this.pickSpot();
    if (!spot) { this.lastRefusal = 'nospot'; return null; }
    const at = spot.at; const yaw = yawTo(at, g.heroF0());
    const L = this.live = { id, S, n: ++this.seq, at, yaw, phase: 'cue', age: 0, acc: 0.5, cueT: 0.5, cueI: 0, people: [], animals: [], props: [], plume: null,
      said: 0, sayT: 0, met: false, hint: false, choice: null, act: null, afterT: 0, result: null, spawn: { d: r1(spot.d), off: Math.round(spot.off), inView: spot.inView } };
    this.lastSpawn = { id, ...L.spawn };
    this.recent.push(id); if (this.recent.length > 4) this.recent.shift();
    for (const [role, off] of S.people) L.people.push(this.spawnPerson(L, role, off));
    for (const [aid, off] of S.animals || []) this.spawnAnimal(L, aid, off);
    for (const [pid, off] of S.props || []) this.spawnProp(L, pid, off);
    if (S.plume) { L.plume = makePlume(S.plume); L.plume.grp.position.copy(this.local(L, S.plume === 'smoke' ? [0, -2.5] : [0, -4])); g.root.add(L.plume.grp); stepPlume(L.plume, 0); }
    this.note(`${id}: at ${r1(spot.d)} m, ${Math.round(spot.off)}° off the way, ${spot.inView ? 'in view' : 'out of view'}`);
    g.bus.emit('EncounterStarted', { id, at: g.f0ToKm(at), dist: spot.d });
    return id;
  }
  // a point of the scene: [m to the scene's right, m toward the hero]
  local(L, off) {
    const f = V(Math.sin(L.yaw), 0, Math.cos(L.yaw)), r = V(Math.cos(L.yaw), 0, -Math.sin(L.yaw));
    return this.g.onGround(L.at.clone().addScaledVector(r, off[0]).addScaledVector(f, off[1]));
  }
  spawnPerson(L, role, off) {
    const g = this.g, look = LOOK[role]; const sys = g.sys; const orig = sys.specFor;
    sys.specFor = () => ({ char: null, fallback: { char: look.body, colours: look.cloth || null } });
    let id; try { id = g.spawnNpc({ npcId: 'npc_x_enc_' + role, model: 'enc_' + role, location: null, entityId: `enc_${L.n}_${role}_${L.people.length}` }); } finally { sys.specFor = orig; }
    const n = g.npcs.get(id); n.standIn = false; n.enc = role;
    const p = this.local(L, off); g.placeNpc(n, p); n.home = p.clone();
    n.yaw = role === 'raider' || role === 'bandit' ? L.yaw + Math.PI : L.yaw; n.obj.rotation.y = n.yaw;
    return n;
  }
  spawnAnimal(L, aid, off) {
    const g = this.g; const A = { id: aid, o: null, mixer: null, acts: {}, pos: this.local(L, off), goal: null, speed: 0, yaw: L.yaw + Math.PI, gone: false };
    L.animals.push(A);
    const have = g.world.animals && g.world.animals.src && g.world.animals.src.get(aid);
    (have ? Promise.resolve(have.g) : loadGlb(g.c.base + 'animals/' + aid + '.glb')).then((src) => {
      if (this.live !== L || A.gone) return;
      const o = cloneSkinned(src.scene);
      o.traverse((c) => { if (c.isMesh) { c.frustumCulled = false; c.castShadow = true; if (/_LOD1(_\d+)?$/.test(c.name)) c.visible = false; } });
      trackHorse(o);        // (on a phone the light model farther off, nothing of it behind the camera)
      A.o = o; A.mixer = new THREE.AnimationMixer(o);
      for (const k of ['idle', 'walk', 'trot', 'graze', 'sniff']) { const c = THREE.AnimationClip.findByName(src.animations, k); if (c) A.acts[k] = A.mixer.clipAction(c); }
      this.animClip(A, aid === 'dog' ? 'sniff' : aid === 'cow' || aid === 'goat' ? 'graze' : 'idle');
      o.position.copy(A.pos); o.rotation.y = A.yaw; g.root.add(o);
    }).catch(() => { A.gone = true; });
  }
  animClip(A, k) {
    const act = A.acts[k] || A.acts.walk || A.acts.idle; if (!act || A.clip === act) return;
    if (A.clip) A.clip.fadeOut(0.3); act.reset().fadeIn(0.3).play(); A.clip = act;
  }
  spawnProp(L, pid, off) {
    const g = this.g; const P = { id: pid, o: null }; L.props.push(P);
    const put = (o) => { o.position.copy(this.local(L, off)); o.rotation.y = L.yaw; g.root.add(o); P.o = o; };
    if (pid === 'snake') { const o = new THREE.Group(); const s = makeSnake(); s.position.set(0.45, 0.78, 0); o.add(s); put(o); P.snake = s; return; }
    if (pid === 'flames') { put(makeFlames()); return; }
    if (pid === 'stone') { put(makeStone()); return; }
    loadGlb(g.c.base + 'props/' + pid + '.glb').then((src) => {
      if (this.live !== L) return;
      const node = src.scene.getObjectByName(pid + '_LOD0') || src.scene; const o = new THREE.Group(); const c = node.clone(true); c.position.set(0, 0, 0); o.add(c);
      o.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
      put(o);
    }).catch(() => {});
  }
  // the cue: a sound from the scene's spot (positional, heard far: its loudness at 100 m is about a fifth)
  cue(at, c) {
    const g = this.g; this.cues++; this.lastCue = c[0];
    const p = _w.copy(at).add(g.root.position); p.y += 1.6;
    audio.play(c[0], { pos: p.clone(), gain: c[1], rate: c[2] || 1, ref: 22, roll: 1, prio: 2, as: 'enc_cue' });
  }

  // ------------------------------------------------------------ every frame: the plume, the animals
  frame(L, dt) {
    if (L.plume) {
      if (L.plume.fade) { L.plume.k = Math.max(0, L.plume.k - dt / 6); }
      stepPlume(L.plume, dt);
    }
    for (const P of L.props) if (P.o && P.o.userData.flames) for (const s of P.o.userData.flames) { const k = P.out ? Math.max(0, s.material.opacity - dt) : 0.7 + 0.3 * Math.sin(performance.now() / 90 + s.id); s.material.opacity = k; s.scale.setScalar(1.3 + 0.4 * k); }
    const g = this.g;
    for (const A of L.animals) {
      if (!A.o) continue;
      if (A.goal) {
        const to = _v.copy(A.goal).sub(A.pos).setY(0); const d = to.length();
        if (d < 0.6) { A.goal = null; this.animClip(A, 'idle'); if (A.hideAtGoal) { A.o.visible = false; } }
        else { const c = g.sys.ways.turn(A, A.pos, A.goal, dt); if (c) to.copy(c).sub(A.pos).setY(0); const l = to.length(); if (l > 1e-3 && c !== null) A.pos.addScaledVector(to.multiplyScalar(1 / l), Math.min(l, A.speed * dt)); g.onGround(A.pos); A.yaw = Math.atan2(to.x, to.z); }
      }
      A.o.position.copy(A.pos); A.o.rotation.y = A.yaw;
      if (flatD(A.pos, g.heroF0()) < 90) A.mixer.update(dt);
    }
  }
  herd(L, what) {
    const away = (A, k, speed, run) => { A.goal = this.local(L, [rnd(-6, 6), -40 - rnd(0, 10)]); A.speed = speed; A.hideAtGoal = true; this.animClip(A, run ? 'trot' : 'walk'); };
    for (const A of L.animals) {
      if (what === 'away') away(A, 0, 1.2, false);
      else if (what === 'home') { A.goal = this.local(L, [rnd(-2, 2), 1 + rnd(0, 2)]); A.speed = 1.1; this.animClip(A, 'walk'); }
      else if (what === 'dogs_run' && A.id === 'dog') away(A, 0, 4.5, true);
      else if (what === 'goat_lost' && (A.id === 'dog' || A === L.animals.find((x) => x.id === 'goat'))) away(A, 0, 2.6, true);
    }
  }

  // ------------------------------------------------------------ twice a second: distances, the hint, the talk, the outcome
  slow(L, s) {
    const g = this.g; L.age += s; const hero = g.heroF0(); const d = flatD(hero, L.at);
    // a mission, a scene or the wanted level before he came: the scene goes quietly
    if (L.phase === 'cue' && this.blocked()) {
      const h = this.hc;       // (what stopped it, for the state and the test's report)
      this.end('blocked', { by: this.blocked(), mission: g.runner.busy ? g.runner.state : null, cine: !!g.cine, choice: !!g.choice, fail: !!g.failInfo, pass: !!g.passShown, heat: g.heat?.level || 0, job: !!(g.jobs && g.jobs.run), event: !!(g.campaign && g.campaign.live), swim: !!(h && h.moves && h.moves.swim) }); return;
    }
    // the hint on the mini-map, only close
    const hint = d < HINT_M && L.phase !== 'after';
    if (hint !== L.hint) { L.hint = hint; if (hint) g.hud.setBlip('enc:stir', { pos: g.f0ToKm(L.at), kind: 'stir' }); else g.hud.clearBlip('enc:stir'); }
    if (L.phase === 'cue') {
      L.cueT -= s;
      if (L.cueT <= 0 && d > 10) { const c = L.S.cue[L.cueI++ % L.S.cue.length]; this.cue(L.at, c); L.cueT = d > 50 ? rnd(4.5, 6.5) : rnd(6, 9); }
      if (d < MEET_M) { L.phase = 'meet'; L.met = true; L.sayT = 0; }
      else if (L.age > GIVEUP_S || d > GIVEUP_M) { this.end('missed'); return; }
    }
    if (L.phase === 'meet') {
      for (const n of L.people) if (!n.gone && !this.isFoeRole(L, n)) n.faceTarget = hero.clone();
      L.sayT -= s;
      if (L.said < L.S.people.length && L.sayT <= 0) {
        const line = this.w(L.id, 'say')[L.said];
        if (line) { const n = L.people.find((x) => x.enc === line[0]) || L.people[0]; this.say(n, line[1]); L.sayT = 3; } else L.said = 99;
        L.said++;
      }
      if (d > AWAY_M) { this.walkedPast(L); return; }
    }
    if (L.phase === 'act') this.stepAct(L, s, d);
    if (L.phase === 'after') {
      L.afterT += s;
      if ((L.afterT > 8 && !this.inView(L.at)) || L.afterT > 40 || d > 90 || L.quick) this.end('done');
    }
  }
  isFoeRole(L, n) { const a = L.S.a; return a.do === 'fight' && a.foes.includes(n.enc); }
  say(n, text) {
    const g = this.g; if (g.runner.dialogue && g.runner.dialogue.current) return;
    g.hud.showSubtitle(n ? n.npcId : 'narrator', text, 0, { kind: 'enc' });
    this.subLeft = Math.max(3.5, Math.min(7, text.length / 12));
    const hc = this.hc; if (hc && n && hc.social && hc.social.bubbles) hc.social.bubbles.set(hc.actorFor('mission', n).id, { a: hc.actorFor('mission', n), text, until: performance.now() + 4000 });
    this.lastLine = { who: n ? n.enc : null, text };
  }
  clearSub() { const s = this.g.hud.render.sub; if (s && s.info && s.info.kind === 'enc') this.g.hud.showSubtitle(null, null); this.subLeft = 0; }
  speaker(L) { return L.people.find((n) => !n.gone) || null; }

  // ------------------------------------------------------------ the prompt, the two answers
  near(L = this.live) {
    if (!L || L.phase !== 'meet') return false;
    const sp = this.speaker(L); const hero = this.g.heroF0();
    return !!sp && flatD(sp.pos, hero) < TALK_M;
  }
  wantsInteract() { return !!(this.near() && !this.blockedTalk()); }
  blockedTalk() { const g = this.g; return g.runner.busy || g.inputLocked(); }
  // '' hides the mission's greeting over our people while the answers are open or a fight runs; null: none of ours
  promptText() {
    const L = this.live; if (!L) return null;
    if (this.menu) return this.w(null, 'close');          // (the round button shuts the answers: it said "Use")
    if (L.phase === 'act' && flatD(this.g.heroF0(), L.at) < 30) return '';
    if (!this.wantsInteract()) return null;
    const sp = this.speaker(this.live); return `${this.w(null, 'prompt')}: ${this.g.hud.name(sp.npcId)}`;
  }
  interact() {
    if (this.menu) { this.closeMenu(); return true; }
    if (!this.wantsInteract()) return false;
    const h = this.hc; if (h && (h.mount.riding || h.mount.driving)) { this.g.hud.toast(this.w(null, 'dismount'), 2); return true; }
    this.openMenu(); return true;
  }
  openMenu() {
    const L = this.live; const list = [{ id: 'a', label: this.w(L.id, 'a') }, { id: 'b', label: this.w(L.id, 'b') }];
    // what was asked stands over the answers ("Judge / Bribe" with the words gone from the screen: of what?)
    const sp = this.speaker(L), said = this.w(L.id, 'say')[0];
    this.menu = { list }; this.g.hud.choices(list, (id) => this.pick(id), { q: `${this.w(null, 'names')[said[0]] || ''}: "${said[1]}"` });
    if (sp) sp.lookUntil = performance.now() + 4000;
  }
  closeMenu() { if (!this.menu) return; this.menu = null; if (!this.g.choice) this.g.hud.choices(null); }
  key(e) {
    if (this.menu && /^Digit[12]$/.test(e.code)) { this.pick(this.menu.list[Number(e.code.slice(5)) - 1].id); return true; }
    return false;
  }
  back() { if (this.menu) { this.closeMenu(); return true; } return false; }
  // an answer: what it does now, or the fight / bout / trap it starts
  pick(which) {
    const L = this.live; if (!L || L.phase !== 'meet') return false;
    const O = L.S[which]; if (!O) return false;
    if (O.fx.pay && !this.canPay(O.fx.pay)) { this.g.hud.toast(this.w(null, 'not_enough'), 1.5); return false; }
    this.closeMenu(); this.clearSub(); L.choice = which; this.g.hud.clearBlip('enc:stir'); L.hint = false;
    if (O.do === 'now') { this.outcome(L, which, true); return true; }
    L.phase = 'act'; L.act = { do: O.do, t: 0, foes: [] };
    if (O.do === 'fight') this.startFight(L, O.foes);
    else if (O.do === 'turn') { const sp = this.speaker(L); if (sp) { const km = this.g.f0ToKm(this.local(L, [0, -12])); sp.task = 'walk_to'; sp.taskArgs = { x_km: km.x, y_km: km.y }; sp.faceTarget = null; } }
    else if (O.do === 'spar') { this.startSpar(L, O.foe); this.g.hud.toast(this.w(L.id, 'ta'), 2.2); }
    return true;
  }
  startFight(L, roles) {
    for (const n of L.people) if (roles.includes(n.enc) && !n.gone) { n.task = 'fight_player'; n.hp = 60; n.faceTarget = null; L.act.foes.push(n); }
  }
  startSpar(L, role) {
    const h = this.hc; const n = L.people.find((x) => x.enc === role); if (!h || !n) { this.outcome(L, 'b', true); return; }
    const a = h.actorFor('mission', n); h.melee.startSpar(a); L.act.actor = a; this.say(n, this.w(L.id, 'ra'));
  }
  stepAct(L, s, d) {
    const A = L.act; A.t += s; const h = this.hc;
    if (A.do === 'turn' && !A.sprung && A.t > 2.5) {
      A.sprung = true; const foes = L.people.slice(1).filter((n) => !n.gone);
      this.say(L.people[1] || L.people[0], this.w(L.id, 'ra'));
      for (const n of foes) { n.task = 'fight_player'; n.hp = 60; n.faceTarget = null; A.foes.push(n); }
      const lead = L.people[0]; if (lead && !lead.gone) { lead.task = 'flee'; lead.faceTarget = null; }
      this.g.bus.emit('Commotion', { pos: this.g.sceneOf(L.at), radius: 20, kind: 'ambush' });
      this.g.hud.toast(this.w(L.id, 'ta'), 2.5);
    }
    if (A.do === 'fight' || (A.do === 'turn' && A.sprung)) {
      if (A.foes.length && A.foes.every((n) => n.gone || n.down || n.dead || n.fled)) { this.resolve(true); return; }
      if (d > AWAY_M + 10) this.resolve(false);
    } else if (A.do === 'spar') {
      const sp = h && A.actor && h.melee.spars.get(A.actor.id);
      if (!sp) { this.resolve(false); return; }
      if (sp.over) this.resolve(sp.hp <= 0);
    }
  }
  // a fight, trap or bout ended: won (the answer's effects) or lost (they get away; a bout lost costs a little standing)
  resolve(won) {
    const L = this.live; if (!L || L.phase !== 'act') return;
    const O = L.S[L.choice];
    if (won) { this.outcome(L, L.choice, true); return; }
    const sp = L.act.actor && this.hc && this.hc.melee.spars.get(L.act.actor.id); if (sp && !sp.over) this.hc.melee.endSpar(sp, false);
    for (const n of L.act.foes) if (!n.gone && !n.down && !n.dead) { n.task = null; this.walkOff(L, n, true); }
    if (O.herd === 'home') this.herd(L, 'away');
    this.apply(L, O.lose || {}, 'why_b');
    const t = O.do === 'spar' ? this.w(L.id, 'lost') : this.w(null, 'they_left');
    this.g.hud.toast(t, 2.5); this.finishWith(L, L.choice, false, t);
  }
  outcome(L, which, won) {
    const O = L.S[which]; const fx = { ...O.fx };
    // the words after it: thanks (help, a fight won), the other answer's reply; a trap or bout said its own at the start
    let line = which === 'b' ? this.w(L.id, 'rb') : O.do === 'now' || O.do === 'fight' ? this.w(L.id, 'ra') : null;
    if (fx.give != null) {                 // the old man: what the hero has, up to the gift
      const have = Math.max(0, Math.min(fx.give, this.g.money)); fx.money = -have;
      if (have < 0.01) { fx.dharma = 2; line = this.w(L.id, 'ra0'); }
    }
    if (fx.pay) fx.money = -fx.pay;
    const by = L.people.find((n) => !n.gone && !n.down && !this.isFoeRole(L, n)) || this.speaker(L);
    if (line && by) this.say(by, line);
    this.apply(L, fx, which === 'a' ? (O.do === 'spar' ? 'why_won' : 'why_a') : 'why_b');
    // what the people and animals do then
    if (O.herd) this.herd(L, O.herd);
    if (O.leave) for (const n of L.people) if (O.leave.includes(n.enc)) this.walkOff(L, n, false);
    if (O.vanish) L.vanish = true;
    if (O.snake) { const P = L.props.find((p) => p.snake); if (P) { if (O.snake === 'dead') P.snake.rotation.z = Math.PI / 2; else P.o.visible = false; } }
    if (O.fire === 'out') { if (L.plume) L.plume.fade = true; for (const P of L.props) if (P.o && P.o.userData.flames) P.out = true; }
    if (O.do !== 'now') for (const n of L.people) if (!n.gone && !n.down && n.task !== 'fight_player' && n.task !== 'flee') n.faceTarget = this.g.heroF0();
    const t = O.do === 'turn' || O.do === 'spar' ? this.w(L.id, 'won') : this.w(L.id, which === 'a' ? 'ta' : 'tb');
    this.g.hud.toast(t, 2.5);
    this.finishWith(L, which, won, t);
  }
  walkOff(L, n, run) {
    const away = V(n.pos.x - L.at.x, 0, n.pos.z - L.at.z); if (away.lengthSq() < 0.01) away.set(Math.sin(L.yaw + Math.PI), 0, Math.cos(L.yaw + Math.PI));
    const q = n.pos.clone().addScaledVector(away.normalize(), 45); const km = this.g.f0ToKm(q);
    n.faceTarget = null; n.task = 'walk_to'; n.taskArgs = { x_km: km.x, y_km: km.y, run };
  }
  finishWith(L, which, won, toast) {
    L.phase = 'after'; L.afterT = 0; L.result = { choice: which, won: !!won, toast };
    if (L.vanish) { const n = L.people[0]; if (n) setTimeout(() => { if (this.live === L && !n.gone) { this.g.despawnNpc(n.id); } }, 2500); }
    this.results.push({ id: L.id, choice: which, won: !!won }); if (this.results.length > 30) this.results.shift();
    this.note(`${L.id}: ${which}${won ? '' : ' (lost)'}`);
    this.g.bus.emit('EncounterEnded', { id: L.id, choice: which, won: !!won });
  }
  // he came, they asked, and he walked on: the walk-past effects (a help scene) and the scene ends
  walkedPast(L) {
    const S = L.S; this.closeMenu();
    if (S.kind === 'help') {
      this.apply(L, { dharma: S.away ?? -1, deed: 'ignored' }, 'why_away');
      if (S.b.herd) this.herd(L, S.b.herd);
    }
    L.phase = 'after'; L.afterT = 0; L.result = { choice: 'away', won: false };
    this.results.push({ id: L.id, choice: 'away', won: false });
    this.note(`${L.id}: walked past`);
    this.g.bus.emit('EncounterEnded', { id: L.id, choice: 'away', won: false });
  }

  // ------------------------------------------------------------ the effects: Dharma, gold, standing, the wanted level, the deed
  canPay(n) { const g = this.g; return g.purse ? g.purse.can(n) : g.money >= n - 1e-9; }
  apply(L, fx, whyKey) {
    const g = this.g; const title = { en: ENC_W.en[L.id].t, hi: ENC_W.hi[L.id].t };
    const why = whyKey === 'why_away' ? this.w(null, 'why_away') : ENC_W[this.lang][L.id][whyKey] || ENC_W.en[L.id][whyKey] || this.w(L.id, 't');
    const applied = { dharma: 0, money: 0, standing: 0 };
    if (fx.money) {
      const n = Math.round(fx.money * 100) / 100;
      if (n > 0) { if (g.purse) g.purse.earn(n, 'encounter: ' + L.id); else g.money = Math.round((g.money + n) * 100) / 100; }
      else if (g.purse) g.purse.spend(-n, 'encounter: ' + L.id); else g.money = Math.round((g.money + n) * 100) / 100;
      applied.money = n;
    }
    if (fx.dharma) {
      g.progress.dharma = Math.max(-100, Math.min(100, g.progress.dharma + fx.dharma)); applied.dharma = fx.dharma;
      if (g.campaign) g.campaign.lastReason = { kind: 'deed', text: why }; else g.hud.toast(`Dharma ${fx.dharma > 0 ? '+' : ''}${fx.dharma}`, 1.5);
      g.bus.emit('DharmaChanged', { amount: fx.dharma, reason: 'encounter' });
    }
    if (fx.standing) {
      g.progress.standing.city = (g.progress.standing.city || 0) + fx.standing; applied.standing = fx.standing;
      if (g.campaign && !g.campaign.lastReason) g.campaign.lastReason = { kind: 'deed', text: why };
    }
    if (fx.crime) {
      const victim = L.people.find((n) => n.enc === 'merchant');
      const h = this.hc; g.bus.emit('Crime', { kind: fx.crime, pos: g.sceneOf(L.at), victimId: victim && h ? h.actorFor('mission', victim).id : null, witnessed: true });
      g.bus.emit('Commotion', { pos: g.sceneOf(L.at), radius: 25, kind: fx.crime });
    }
    if (fx.item) { const h = this.hc; try { if (h && h.satchel) h.satchel.give(fx.item, 1); else g.hub.inventory.give(fx.item, 1); } catch { /* no satchel */ } }
    if (fx.heal) { const h = this.hc; if (h) h.heal(100); }
    // the deed log (echoes.js) and the campaign's count of chance meetings helped / walked past
    const E = g.echoes, C = g.campaign;
    if (fx.deed && E) {
      if (fx.deed === 'choice') E.add('choice', { title, what: { en: ENC_W.en[L.id].b, hi: ENC_W.hi[L.id].b }, w: DEED_W.choice, m: 'enc_' + L.id });
      else E.add(fx.deed, { title, m: 'enc_' + L.id });
      if (fx.deed === 'helped') E.schedule('gift', { title });
    }
    if (C && fx.deed === 'helped') C.st.helped++;
    if (C && fx.deed === 'ignored') C.st.ignored++;
    L.applied = { ...applied, deed: fx.deed || null, crime: fx.crime || null, item: fx.item || null };
    return applied;
  }

  // ------------------------------------------------------------ the end: everything taken away, the cooldown
  end(why, detail = null) {
    const L = this.live; if (!L) return;
    const g = this.g; this.live = null; this.closeMenu();
    const h = this.hc;
    if (L.act && L.act.actor && h) { const sp = h.melee.spars.get(L.act.actor.id); if (sp && !sp.over) h.melee.endSpar(sp, false); }
    for (const n of L.people) if (!n.gone) g.despawnNpc(n.id);
    for (const A of L.animals) { A.gone = true; if (A.o) { g.root.remove(A.o); A.mixer.stopAllAction(); } }
    for (const P of L.props) if (P.o) g.root.remove(P.o);
    if (L.plume) { g.root.remove(L.plume.grp); for (const s of L.plume.sprites) s.material.dispose(); }
    g.hud.clearBlip('enc:stir'); this.clearSub();
    // the next one: after the cooldown (a scene he never came to: sooner)
    this.nextAt = this.freeT + (why === 'missed' || why === 'blocked' ? rnd(60, 90) : rnd(COOL[0], COOL[1]));
    this.lastEnd = { id: L.id, why, result: L.result, ...detail };
    this.note(`${L.id}: ended (${why})`);
  }
  note(s) { this.log.push(s); if (this.log.length > 40) this.log.shift(); this.g.hub.log('encounter ' + s); }

  // ------------------------------------------------------------ the test hooks (test_encounters.mjs)
  testApi() {
    const e = this, g = this.g;
    return {
      ids: () => SCENE_IDS.slice(),
      def: (id) => { const S = SCENES[id]; return S ? JSON.parse(JSON.stringify({ kind: S.kind, away: S.away ?? -1, hours: S.hours, a: S.a, b: S.b, people: S.people.length })) : null; },
      // turn the hero and the camera toward the scene (the pictures)
      look: () => { const L = e.live; if (!L) return false; const y = yawTo(g.heroF0(), L.at); g.state.yaw = y; g.state.camYaw = y; return true; },
      state: () => {
        const L = e.live; const hero = g.heroF0();
        return {
          on: e.on, freeT: r1(e.freeT), nextAt: r1(e.nextAt), cues: e.cues, lastCue: e.lastCue, lastSpawn: e.lastSpawn, lastRefusal: e.lastRefusal, lastEnd: e.lastEnd || null,
          results: e.results.slice(), log: e.log.slice(-8), menu: e.menu ? e.menu.list.map((x) => x.label) : null, prompt: g.hud.lastPrompt, sub: g.hud.render.sub ? g.hud.render.sub.text : null,
          hint: g.hud.blips.has('enc:stir'), blips: [...g.hud.blips.keys()].filter((k) => k.startsWith('enc')),
          money: Math.round(g.money * 100) / 100, dharma: g.progress.dharma, standing: g.progress.standing.city || 0, heat: g.heat ? g.heat.level || 0 : 0,
          deeds: g.echoes ? g.echoes.st.deeds.slice(-3).map((d) => d.k) : null, npcs: [...g.npcs.keys()].filter((k) => k.startsWith('enc_')).length,
          root: g.root.children.filter((o) => o.name === 'enc_plume').length,
          live: L ? { id: L.id, phase: L.phase, dist: r1(flatD(hero, L.at)), people: L.people.filter((n) => !n.gone).length, animals: L.animals.filter((a) => a.o).length, props: L.props.filter((p) => p.o).length,
            plume: !!L.plume, met: L.met, said: L.said, result: L.result, applied: L.applied || null, foes: L.act ? L.act.foes.filter((n) => !n.down && !n.dead && !n.gone).length : 0, spawn: L.spawn } : null,
        };
      },
      on: (v) => { e.on = !!v; return e.on; },
      force: (id, opts) => e.start(id, { anyTime: true, ...(opts || {}) }),
      refusal: (id, opts) => e.refusal(id, opts || {}),
      attempt: () => e.attempt(),
      roam: (s) => { e.freeT += s; return r1(e.freeT); },
      // stand by the one who speaks (or d m from the spot, on the side the scene faces)
      goTo: (d) => { const L = e.live; if (!L) return false; const sp = e.speaker(L); const base = d == null && sp ? sp.pos : L.at; const dd = d == null ? 2.6 : d;
        const q = g.free(base.clone().add(V(Math.sin(L.yaw) * dd, 0, Math.cos(L.yaw) * dd)), 3, 0.4); g.onGround(q); g.placeHero(q, yawTo(q, base)); return r1(flatD(q, L.at)); },
      away: (m = 90) => { const L = e.live; if (!L) return false; const q = g.free(L.at.clone().add(V(Math.sin(L.yaw) * m, 0, Math.cos(L.yaw) * m)), 8, 0.5); g.onGround(q); g.placeHero(q); return true; },
      pick: (w) => e.pick(w),
      downFoes: (lethal = false) => { const L = e.live; if (!L || !L.act) return 0; let k = 0; for (const n of L.act.foes) if (!n.down && !n.dead && !n.gone) { g.sys.damage(n, 500, true, lethal); k++; } return k; },
      spar: (win = true) => { const L = e.live, h = e.hc; if (!L || !L.act || !L.act.actor || !h) return false; const sp = h.melee.spars.get(L.act.actor.id); if (!sp || sp.over) return false;
        if (win) h.melee.hitSpar(sp, 500, { kind: 'heavy', weapon: 'fists' }); else h.melee.endSpar(sp, false); return true; },
      // let the scene go now (the people out of sight)
      finish: () => { const L = e.live; if (!L) return false; if (L.phase === 'after') L.quick = true; else e.end('test'); return true; },
      tick: (s) => { for (let t = 0; t < s; t += 0.25) g.step(0.25); },
      inView: () => (e.live ? e.inView(e.live.at) : null),
    };
  }
}
