// Money and the market (doc 10 C11, C15, C16; doc 02 B7): the purse, and a market lane of stalls in Hastinapura where
// keepers sell food, medicine, weapons, arrows and horse fodder, buy what the hero carries for less, can be haggled
// with once a day, and can be robbed while they look away.
//   g.purse = { earn(n, why), spend(n, why) -> bool, can(n) }: the one way to change g.money (nishka; 0.01 = 1 krishnala),
//     with a toast ("+2 krishnala") and g.bus 'MoneyChanged' { amount, reason, total }.
//   The stalls: four keepers (roster ambient types a_cook, a_physician, s_karmara, a_horse_trader, shown by built
//     characters as stand-ins) are mission people of game.js (g.npcs: they can be talked to, struck, shot), spawned when
//     the hero comes within 120 m of the market and let go past 200 m; the stalls are small made meshes (one draw each).
//     The context button (F / the touch button / Y) opens the stall's panel (src/ui/shop.js), held for a second it
//     steals from the stall: g.bus 'Crime' { kind: 'theft' } (witnessed when the keeper saw it), the keeper shouts.
//   Prices are those of game/items/items.json (test_economy.mjs checks them) times the Dharma band (doc 02 B7), the
//     king's men (level 1: +10 %, 2+: no trade), a haggle of the day (-10 % / +5 %); selling gives 70 %, used gear 50 %.
//   The weapons the hero owns (sword, spear, mace, shield, arrows) are kept in the flag 'econ.kit' (a JSON string), so
//     the save, a checkpoint and New game keep or reset them with everything else.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RQ } from '../render/quality.js';
import { sightCut } from '../render/sightcut.js';
import { bandOf } from './campaign.js';
import { WEAPONS } from './player/weapons.js';
import { BLOCK } from './player/melee.js';
import { FOOD } from './player/satchel.js';
import { W, ITEM } from './player/words.js';
import { installWords, fmtMoney, ew } from './economy_words.js';
import { ShopPanel } from '../ui/shop.js';
import { drawIcon } from '../ui/map.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
const round2 = (n) => Math.round(n * 100) / 100;
const DAY_S = 24 * 60;                          // a game day of the preview's daily limits (real seconds, as social.js)
const BAN_MIN_S = 10 * 60;                      // a seen theft: no trade with that keeper for at least ten minutes
const CTX = ['k:KeyF', 't:context', 'p:3'];      // the context button: F, the touch button, Y
const TAP_S = 0.34, STEAL_S = 1.0;               // shorter than TAP_S: trade; held STEAL_S: steal
const NEAR_M = 2.9;                              // the hero is at a stall (from its middle)
const SPAWN_M = 120, LEAVE_M = 200;

// what the stalls sell: price_nishka for `unit` pieces and the first chapter, as game/items/items.json
export const CAT = {
  item_meal_odana: { p: 0.05, kind: 'food' }, item_apupa: { p: 0.03, kind: 'food' }, item_saktu: { p: 0.02, kind: 'food' },
  item_milk: { p: 0.01, kind: 'food' }, item_curd: { p: 0.02, kind: 'food' }, item_honey: { p: 0.04, kind: 'food' }, item_fruit_jujube: { p: 0.01, kind: 'food' },
  item_herb_paste: { p: 0.1, kind: 'medicine' }, item_bandage: { p: 0.02, kind: 'medicine' }, item_calm_draught: { p: 0.15, kind: 'medicine', ch: 3 },
  item_sword_copper: { p: 6, kind: 'weapon', slot: 'swords', dmg: [20, 34] }, item_sword_iron: { p: 15, kind: 'weapon', slot: 'swords', ch: 3, dmg: [28, 44] },
  item_spear: { p: 15, kind: 'weapon', slot: 'long', w: 'spear' }, item_mace: { p: 12, kind: 'weapon', slot: 'long', w: 'mace', ch: 2 },
  item_shield_hide: { p: 3, kind: 'weapon', slot: 'shields', cut: 0.15 }, item_shield_studded: { p: 12, kind: 'weapon', slot: 'shields', ch: 5, cut: 0.1 },
  item_arrow_reed: { p: 0.2, unit: 20, kind: 'arrows' },
  item_fodder_green: { p: 0.03, kind: 'feed' }, item_barley_measure: { p: 0.05, kind: 'feed' }, item_barley_ball: { p: 0.2, kind: 'feed', ch: 2 },
};
// how many of one thing the first bag holds (doc 10 C4, bag level 1); fodder rides on the horse
const CAP = { food: 4, medicine: 3, feed: 10 };
const ids = (k) => Object.keys(CAT).filter((i) => CAT[i].kind === k);
export const STALLS = [
  { id: 'food', npc: 'npc_a_cook', cloth: 0xb0522c, goods: 'food', sells: ids('food'), buys: ['food'] },
  { id: 'healer', npc: 'npc_a_physician', cloth: 0x557a46, goods: 'healer', sells: ids('medicine'), buys: ['medicine'] },
  { id: 'smith', npc: 'npc_s_karmara', cloth: 0x4c4038, goods: 'smith', sells: [...ids('weapon'), 'item_arrow_reed'], buys: ['weapon', 'arrows'] },
  { id: 'horse', npc: 'npc_a_horse_trader', cloth: 0x9a7d34, goods: 'horse', sells: ids('feed'), buys: ['feed'] },
];
const DHARMA_F = { cruel: 1.5, crooked: 1.2, ordinary: 1.0, upright: 0.9, righteous: 0.75 };
const HAGGLE_B = { cruel: -0.25, crooked: -0.12, ordinary: 0, upright: 0.12, righteous: 0.25 };
const QUIVER = 24;            // arrows in a full quiver
const DEFAULT_KIT = () => ({ swords: ['item_sword_copper'], long: ['item_spear', 'item_mace'], shields: ['item_shield_hide'], arrows: 24 });

// ---- the stall: a counter, four poles and a cloth awning, the goods on the counter (one merged mesh, vertex colours)
let MAT = null;
function paint(g, hex) {
  const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (!['position', 'normal'].includes(k)) x.deleteAttribute(k);
  const c = new THREE.Color(hex); const n = x.attributes.position.count; const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  x.setAttribute('color', new THREE.BufferAttribute(a, 3)); return x;
}
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); return g; };
// Where stall i stands: its place in the row, on the nearest open ground, and in none that stands already (each looked for open ground
// by itself: the healer's counter and awning stood in the smith's).  c: the lane's middle; others: the places taken
const STALL_M = 3.4;          // (the awning is 2.3 m wide, and a man goes between)
export function stallPlace(g, c, side, front, i, others) {
  let best = null, far = -1;
  for (const [a, b] of [[0, 0], [2, 0], [-2, 0], [0, 4], [0, -4], [4, 0], [-4, 0], [4, 4], [-4, -4], [4, -4], [-4, 4], [8, 0], [-8, 0], [0, 8], [0, -8], [12, 0], [-12, 0]]) {
    const p = g.onGround(g.free(c.clone().addScaledVector(side, (i - 1.5) * 4.6 + a).addScaledVector(front, b), 14, 1.9)), d = Math.min(1e3, ...others.map((o) => Math.hypot(o.x - p.x, o.z - p.z)));
    if (d >= STALL_M) return p; if (d > far) { far = d; best = p; }
  }
  return best;
}
export function makeStall(kind, cloth) {
  const WOOD = 0x6a4a2c, POLE = 0x5a3d22, POT = 0x8c4a2a, CANE = 0x9c7d4d;
  const P = [];
  const add = (g, c) => P.push(paint(g, c));
  add(at(new THREE.BoxGeometry(1.9, 0.82, 0.66), 0, 0.41, 0), WOOD);                         // the counter (front +z)
  add(at(new THREE.BoxGeometry(2.0, 0.04, 0.78), 0, 0.84, 0.02), cloth);                     // a cloth on it
  for (const [x, z, h] of [[-0.95, 0.42, 2.3], [0.95, 0.42, 2.3], [-0.95, -0.9, 2.05], [0.95, -0.9, 2.05]]) add(at(new THREE.CylinderGeometry(0.035, 0.04, h, 5), x, h / 2, z), POLE);
  add(at(new THREE.BoxGeometry(2.3, 0.035, 1.75), 0, 2.2, -0.24, -0.15), cloth);             // the awning, sloping back
  add(at(new THREE.BoxGeometry(2.3, 0.22, 0.03), 0, 2.21, 0.64), cloth);                     // its front flap
  const top = 0.86;
  if (kind === 'food') {
    for (const [x, s] of [[-0.65, 1], [-0.32, 0.8]]) add(at(new THREE.SphereGeometry(0.13 * s, 8, 6), x, top + 0.12 * s, 0.05), POT);
    add(at(new THREE.CylinderGeometry(0.24, 0.18, 0.11, 10), 0.15, top + 0.055, 0.05), CANE);
    for (let i = 0; i < 5; i++) add(at(new THREE.SphereGeometry(0.05, 6, 4), 0.07 + (i % 3) * 0.08, top + 0.13, -0.03 + Math.floor(i / 3) * 0.09), 0xc9822a);
    add(at(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), 0.62, top + 0.03, 0.05), 0xd9c9a0);   // a stack of cakes
  } else if (kind === 'healer') {
    for (let i = 0; i < 4; i++) add(at(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 7), -0.6 + i * 0.22, top + 0.07, 0.05), i % 2 ? POT : 0x7a6a4a);
    for (let i = 0; i < 3; i++) add(at(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 5), 0.35 + i * 0.13, top + 0.05, 0.02, 0, 0, Math.PI / 2), 0x4f7a32);
  } else if (kind === 'smith') {
    for (let i = 0; i < 3; i++) add(at(new THREE.BoxGeometry(0.6, 0.012, 0.05), -0.35, top + 0.015 + i * 0.014, -0.12 + i * 0.12), 0xa0643a);       // blades
    add(at(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12), 0.45, top + 0.02, 0.05), 0x8a6a45);                                              // a shield
    add(at(new THREE.CylinderGeometry(0.015, 0.018, 2.0, 5), 1.02, 1.0, 0.25, 0, 0, -0.12), 0x9b8452);                                       // a spear leaned
    add(at(new THREE.BoxGeometry(0.5, 0.5, 0.4), -0.6, 0.25, -0.85), 0x3a3430);                                                                  // the anvil block behind
  } else {
    for (let i = 0; i < 3; i++) add(at(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 7), -0.5 + i * 0.3, top + 0.12, 0.02, 0, 0, Math.PI / 2), 0x6f8a3a);
    add(at(new THREE.SphereGeometry(0.22, 8, 6), 0.55, top + 0.15, 0.02), 0xb8a070);                                                            // a barley sack
  }
  if (!MAT) MAT = sightCut(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05, name: 'market_stall' }));   // the camera sees through an awning (render/sightcut.js)
  const m = new THREE.Mesh(mergeGeometries(P, false), MAT); m.name = 'stall_' + kind; m.castShadow = !RQ.phone; m.receiveShadow = true;
  return m;
}

// the cloth over the counter of a closed stall: laid over the goods, hanging down before them
export function makeCover(cloth) {
  const g = new THREE.BoxGeometry(2.02, 0.62, 0.84, 10, 3, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (y > 0.2) p.setY(i, y - 0.1 + 0.07 * Math.sin(x * 5.3 + z * 4) + (Math.abs(z) > 0.3 ? -0.05 : 0.03)); else p.setZ(i, z * (1.02 + 0.05 * Math.sin(x * 9 + y * 3))); }
  g.computeVertexNormals(); at(g, 0, 0.98, 0.02);
  const c = new THREE.Color(cloth).lerp(new THREE.Color(0x6b5a44), 0.55); const m = new THREE.Mesh(paint(g, c.getHex()), MAT); m.name = 'stall_cover'; m.castShadow = !RQ.phone; m.receiveShadow = true; return m;
}

export function attachEconomy(g, h) {
  installWords();
  const e = new Economy(g, h); g.economy = e; return e;
}

export class Economy {
  constructor(g, h) {
    this.g = g; this.h = h || null;
    this.stalls = STALLS.map((s) => ({ ...s, pos: null, yaw: 0, mesh: null, npc_: null, away: false, lookT: 4, forced: null, deal: 1, haggleDay: -1, dealDay: -1, bannedDay: -1, bannedTill: -1, noticeT: 0, lastLine: '' }));
    this.built = false; this.centreKm = null; this.near = null; this.pending = null; this.tick = 0;
    this.shop = null; this.tab = 'buy'; this.sel = 0; this.log = []; this.crimes = []; this.rand = Math.random;
    this.kit = null; this.kitStr = null;
    this.makePurse();
    g.bus.on('Crime', (c) => { this.crimes.push({ kind: c.kind, witnessed: c.witnessed, victimId: c.victimId }); });
    if (!this.h) return;
    this.watchQuiver();
    this.panel = new ShopPanel(this.h.ui.root, { row: (i) => this.rowTap(i), tab: (t) => this.setTab(t), haggle: () => this.haggle(), close: () => this.closeShop() });
    // the mission's prompt over a keeper says Trade (and hold: steal); E with the shop open closes it
    const up = g.updatePrompt.bind(g); g.updatePrompt = () => { up(); this.prompt(); };
    const inter = g.interact.bind(g); g.interact = () => { if (this.h.shopOpen) { this.closeShop(); return true; } return inter(); };
  }
  lang() { return this.g.hud.lang || 'en'; }
  t(k) { return ew(this.lang(), k); }
  line(k) { const v = this.t(k); return Array.isArray(v) ? v[Math.floor(this.rand() * v.length) % v.length] : v; }
  money(n) { return fmtMoney(n, this.lang()); }
  day() { return Math.floor(performance.now() / 1000 / DAY_S); }
  // a keeper who saw a theft will not trade for the rest of the day, and never for less than BAN_MIN_S (a theft just
  // before the day turned was forgiven at once: on a slow computer even before the keeper's shout had faded)
  banned(s) { return s.bannedDay === this.day() || performance.now() / 1000 < s.bannedTill; }

  // ------------------------------------------------------------------ the purse (the contract of the GTA wave)
  makePurse() {
    const g = this.g, e = this;
    const change = (n, why) => {
      g.money = round2(g.money + n);
      g.hud.toast(`${n > 0 ? '+' : '−'}${e.money(Math.abs(n))}`, 1.6);
      g.bus.emit('MoneyChanged', { amount: n, reason: why || null, total: g.money });
      e.log.push(`money ${n > 0 ? '+' : ''}${n} ${why || ''} = ${g.money}`);
    };
    g.purse = {
      can: (n) => g.money + 1e-9 >= round2(n),
      earn: (n, why) => { n = round2(n); if (!(n > 0)) return false; change(n, why); return true; },
      spend: (n, why) => { n = round2(n); if (!(n > 0)) return true; if (!g.purse.can(n)) return false; change(-n, why); return true; },
    };
  }

  // ------------------------------------------------------------------ the weapons the hero owns (flag 'econ.kit')
  syncKit() {
    const g = this.g, h = this.h; if (!h) return;
    const f = g.flags.get('econ.kit');
    if (f == null) { this.kit = DEFAULT_KIT(); this.writeKit(); this.applyKit(); return; }
    if (f !== this.kitStr) { try { this.kit = { ...DEFAULT_KIT(), ...JSON.parse(f) }; } catch { this.kit = DEFAULT_KIT(); } this.kitStr = f; this.applyKit(); return; }
    if (h.weapons.arrows !== this.kit.arrows) { this.kit.arrows = h.weapons.arrows; this.writeKit(); }
  }
  // (at the first stage after the start or Retry: the hero is the mission's then, and the checkpoint's numbers are back)
  watchQuiver() {
    const b = this.g.bus; let due = false;
    for (const e of ['MissionStarted', 'MissionRetry']) b.on(e, () => { due = true; });
    b.on('StageStarted', () => { if (due) { due = false; this.fillQuiver(this.g.runner.ctx && this.g.runner.ctx.def); } });
  }
  // a mission that gives him arrows (its loadout) begins, or is tried again: the quiver is full.  Who bought more keeps more.
  // (the 24 of the first day were all he ever had: a fight took 17 to 20, the next one began with five)
  fillQuiver(def) {
    const load = (def && def.player && def.player.loadout) || []; if (!load.some((i) => /_arrows?(_|$)/.test(i))) return false;
    this.syncKit(); const w = this.h.weapons; if (w.arrows >= QUIVER) return false;
    w.arrows = this.kit.arrows = QUIVER; this.writeKit(); return true;
  }
  writeKit() { this.kitStr = JSON.stringify(this.kit); this.g.flags.set('econ.kit', this.kitStr); }
  bestOf(list, a, b) { return list.includes(b) ? b : list.includes(a) ? a : null; }
  applyKit() {
    const w = this.h.weapons, k = this.kit;
    // the sword at the waist: the better one carried (the wheel's word for it follows)
    const sw = this.bestOf(k.swords, 'item_sword_copper', 'item_sword_iron');
    if (sw) { WEAPONS.sword.dmg = CAT[sw].dmg.slice(); WEAPONS.sword.item = sw; for (const l of ['en', 'hi']) if (W[l] && ITEM[sw]) W[l].sword = ITEM[sw][l]; }
    w.waist = sw ? 'sword' : null;
    // the long weapons: on the back or on the horse
    for (const id of ['item_spear', 'item_mace']) {
      const wid = CAT[id].w; const own = k.long.includes(id);
      if (own && w.back !== wid && !w.horseCarries.includes(wid)) w.horseCarries.push(wid);
      if (!own) {
        w.horseCarries = w.horseCarries.filter((x) => x !== wid);
        if (w.back === wid) { w.back = w.own.length ? null : 'bow'; w.horseCarries = w.horseCarries.filter((x) => x !== 'bow'); }
        if (w.selected === wid) { w.selected = w.main; w.drawn = false; }
      }
    }
    const sh = this.bestOf(k.shields, 'item_shield_hide', 'item_shield_studded');
    w.hasShield = !!sh; if (!sh) w.shieldOn = false; BLOCK.shieldCut = sh ? CAT[sh].cut : 0.15;
    w.arrows = k.arrows;
    w.refresh();
  }
  owns(id) { const c = CAT[id]; return c.kind === 'weapon' ? this.kit[c.slot].includes(id) : false; }
  carried(id) {
    const c = CAT[id]; if (!c) return 0;
    if (c.kind === 'weapon') return this.owns(id) ? 1 : 0;
    if (c.kind === 'arrows') return Math.floor(this.h.weapons.arrows / 20);
    return this.h.satchel.count(id);
  }

  // ------------------------------------------------------------------ prices
  factor(s) {
    const g = this.g; const band = bandOf(g.progress.dharma || 0).id; const heat = g.heat?.level || 0;
    return (DHARMA_F[band] || 1) * (heat === 1 ? 1.1 : 1) * (s && s.dealDay === this.day() ? s.deal : 1) * (g.memory ? g.memory.priceF() : 1);     // what the town saw (memory.js)
  }
  // in krishnala, whole
  priceK(id, s) { return Math.max(1, Math.round(CAT[id].p * 100 * this.factor(s))); }
  sellK(id) {
    const c = CAT[id]; const band = bandOf(this.g.progress.dharma || 0).id;
    return Math.max(1, Math.floor(c.p * 100 * (DHARMA_F[band] || 1) * (c.kind === 'weapon' ? 0.5 : 0.7)));
  }
  chapterOk(id) { return (CAT[id].ch || 1) <= (this.g.progress.chapter || 1); }
  haggleChance(s) {
    const g = this.g; const band = bandOf(g.progress.dharma || 0).id; const st = (g.progress.standing || {})[s.npc] || 0;
    return Math.max(0.05, Math.min(0.9, 0.4 + (HAGGLE_B[band] || 0) + Math.max(-0.2, Math.min(0.2, st * 0.04)) - 0.1 * (g.heat?.level || 0)));
  }

  // ------------------------------------------------------------------ the market in the world
  marketKm() {
    if (this.centreKm) return this.centreKm;
    const raw = this.g.rawLocation('loc_market_lane', 0); if (!raw) return null;
    this.centreKm = raw; return raw;
  }
  build() {
    const g = this.g; if (this.built) return;
    const raw = this.marketKm(); if (!raw || !g.world.tileAt(raw.x, raw.y)) return;
    const c = g.locF0('loc_market_lane'); if (!c) return;
    // the stalls in a row, their counters facing the way from the school of arms (where the hero comes from)
    const st = g.kmToF0({ x: this.g.manifest.start.x_km, y: this.g.manifest.start.y_km });
    const front = V(st.x - c.x, 0, st.z - c.z); if (front.lengthSq() < 1) front.set(-1, 0, 0); front.normalize();
    const side = V(-front.z, 0, front.x); const yaw = Math.atan2(front.x, front.z);
    this.stalls.forEach((s, i) => {
      const p = stallPlace(g, c, side, front, i, this.stalls.slice(0, i).map((o) => o.pos));
      s.pos = p; s.yaw = yaw; s.front = front.clone(); s.side = side.clone();
      s.mesh = makeStall(s.goods, s.cloth); s.mesh.position.copy(p); s.mesh.rotation.y = yaw; g.root.add(s.mesh); s.cover = makeCover(s.cloth); s.cover.visible = false; s.mesh.add(s.cover);
      s.keeperAt = p.clone().addScaledVector(front, -0.75);
    });
    this.built = true;
    this.log.push('market built');
  }
  // The stall closes at nine and opens at six: the four stood at their closed stalls all night long.  They walk home (comings.js:
  // the one who is seen goes off, the other is gone), a cloth lies over the goods, and in the morning they are back
  hours(s) {
    const g = this.g, open = this.open(s), n = this.keeper(s); if (s.cover) s.cover.visible = !open && !n;
    if (open) { if (!n) this.spawnKeeper(s); return; }
    if (!n || n.fright || n.tac || n.task || this.shop === s) return;
    if (n.loaded && this.h && this.near === s) this.say(s, this.t('l_closed'));
    s.npc_ = null; n.trader = null; g.leavers.retire(n.id); this.log.push('home ' + s.id);
  }
  shut(s) { return !this.open(s) && !this.keeper(s); }
  spawnKeeper(s) {
    const g = this.g; if (g.npcs.has('econ_' + s.id)) g.despawnNpc('econ_' + s.id);          // (still on his way home, and a night went by at once)
    const id = g.spawnNpc({ npcId: s.npc, model: 'trader', localId: 'econ_' + s.id, entityId: 'econ_' + s.id });
    const n = g.npcs.get(id); if (!n) return;
    g.placeNpc(n, g.onGround(s.keeperAt.clone())); n.home = n.pos.clone(); n.yaw = s.yaw; n.obj.rotation.y = s.yaw; n.trader = s.id;
    s.npc_ = n; s.away = false; s.lookT = 3 + this.rand() * 3;
  }
  keeper(s) { const n = s.npc_; return n && !n.gone && this.g.npcs.get(n.id) === n ? n : null; }
  keeperUp(s) { const n = this.keeper(s); return n && n.loaded && !n.down && !n.dead && !n.fright ? n : null; }
  traderOf(a) { if (!a || a.kind !== 'mission') return null; return this.stalls.find((s) => this.keeper(s) === a.ref) || null; }
  scenePos(s, out = _a) { return out.copy(s.pos).add(this.g.root.position); }
  open(s) { const hr = this.g.hour ?? 12; return hr >= 6 && hr < 21; }

  // ------------------------------------------------------------------ every frame (hero.js update)
  update(dt) {
    const g = this.g, h = this.h; if (!h) return;
    this.tick += dt;
    if (this.tick > 0.25) {
      this.tick = 0; this.syncKit();
      const km = this.marketKm();
      if (km && !g.hud.blips.has('econ:market')) g.hud.setBlip('econ:market', { pos: { x: km.x, y: km.y }, kind: 'shop' });
      if (km) {
        const me = g.f0ToKm(g.heroF0()); const d = Math.hypot(me.x - km.x, me.y - km.y) * 1000;
        if (d < SPAWN_M) { this.build(); for (const s of this.stalls) if (s.pos) this.hours(s); }
        else if (d > LEAVE_M) for (const s of this.stalls) { const n = this.keeper(s); if (n) { g.despawnNpc(n.id); s.npc_ = null; } }
      }
    }
    if (!this.built) { this.near = null; return; }
    const hp = h.state.pos; let near = null, nd = NEAR_M;
    for (const s of this.stalls) {
      const p = this.scenePos(s); const d = Math.hypot(p.x - hp.x, p.z - hp.z);
      if (d < nd && Math.abs(p.y - hp.y) < 2) { nd = d; near = s; }
      if (d < 3.5) this.pushOut(s, p);
      if (d < 18) this.watch(s, dt);
    }
    if (near && near !== this.near && this.shut(near)) h.toast(this.t('l_closed'), 2);
    this.near = near;
    if (this.shop && (!near || near !== this.shop || g.inputLocked() || (h.c.ui && h.c.ui.mode !== 'play'))) this.closeShop();
    // the context button held at a stall: a tap trades, a hold of a second steals
    if (this.pending) {
      const p = this.pending; const down = CTX.some((n) => h.input.down(n)); p.held = performance.now() / 1000 - p.t0;
      if (!near || near !== p.s) this.pending = null;
      // a press let go within two frames is a tap however long they took (a slow computer; as input.js)
      else if (!down) { this.pending = null; if (p.held < TAP_S || p.quick || h.input.frameNo - p.f0 <= 2) this.openShop(p.s); }
      else if (p.held >= STEAL_S && h.input.frameNo - p.f0 > 2) { this.pending = null; this.steal(p.s); }
    }
    if (this.shop) this.render();
  }
  // the keeper looks at the hero, then away at his goods for a while (the moment to steal), never while he serves nor in
  // the first 4 s after somebody has come to his counter; he turns to the side the hero is not on, so one sees his face
  // from the side and not his back
  watch(s, dt) {
    const n = this.keeper(s); if (!n || n.down || n.dead || n.task || n.fright) return;        // a keeper in a fight (struck) has other things to do
    if (s.noticeT > 0) { s.noticeT -= dt; if (s.noticeT <= 0 && this.keeperUp(s)) this.say(s, this.t('l_who_took')); }
    const angry = this.banned(s);
    s.lookT -= dt;
    const p = this.g.sceneOf(n.pos), hx = this.h.state.pos.x - p.x, hz = this.h.state.pos.z - p.z, by = hx * hx + hz * hz < 9;
    if (by && !s.by) { s.away = false; s.lookT = Math.max(s.lookT, 4); } s.by = by;
    if (s.lookT <= 0) { s.away = !s.away; s.lookT = s.away ? 2.5 + this.rand() * 2 : 4 + this.rand() * 4; s.turned = 0; }
    const away = s.forced != null ? s.forced : (s.away && this.shop !== s && !angry) || !this.open(s);
    if (away && !s.turned) {          // 115 degrees off his counter, away from the hero (he sees 60 to each side)
      const c = Math.cos(s.yaw), sn = Math.sin(s.yaw); s.turned = hx * c - hz * sn > 0 ? -1 : 1; const a = s.yaw + s.turned * 2; s.sideAt = s.keeperAt.clone().add(new THREE.Vector3(Math.sin(a) * 4, 0, Math.cos(a) * 4));
    } else if (!away) s.turned = 0;
    n.faceTarget = away ? s.sideAt : null;
    s.looking = !away;
  }
  // the hero cannot walk through a counter
  pushOut(s, p) {
    const hp = this.h.state.pos; const dx = hp.x - p.x, dz = hp.z - p.z;
    const c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
    const lx = dx * c - dz * sn, lz = dx * sn + dz * c;          // the stall's own frame (x along the counter, z to the front)
    const hx = 0.95 + 0.32, hz = 0.33 + 0.32;
    if (Math.abs(lx) >= hx || Math.abs(lz) >= hz) return;
    let nx = lx, nz = lz; if (hx - Math.abs(lx) < hz - Math.abs(lz)) nx = Math.sign(lx || 1) * hx; else nz = Math.sign(lz || 1) * hz;
    hp.x = p.x + nx * c + nz * sn; hp.z = p.z - nx * sn + nz * c;
  }
  // does the keeper see the hero now (facing him, within 60 degrees)
  sees(s) {
    const n = this.keeperUp(s); if (!n || !this.open(s) || s.forced === true) return false;
    const p = this.g.sceneOf(n.pos); const to = _b.copy(this.h.state.pos).sub(p).setY(0); if (to.lengthSq() < 1e-4) return true;
    to.normalize(); return to.x * Math.sin(n.yaw) + to.z * Math.cos(n.yaw) > Math.cos(THREE.MathUtils.degToRad(60));
  }

  // ------------------------------------------------------------------ the hero's buttons (hero.js)
  contextAction() { const w = this.g.heat; return this.h && this.near && !this.shut(this.near) && !this.h.shopOpen && !(w && w.parley) ? 'trade' : null; }          // (not while a guard waits for the answer)
  contextPress() {
    const s = this.near; if (!s) return false;
    const h = this.h; const down = CTX.some((n) => h.input.down(n));
    this.pending = { s, t0: performance.now() / 1000, held: 0, quick: !down, f0: h.input.frameNo };
    this.log.push('press ' + s.id);
    return true;
  }
  // keys and the gamepad while the panel is open (P = pressed this frame)
  keys(P) {
    if (!this.shop) return;
    if (P('k:ArrowUp') || P('k:KeyW') || P('p:12')) this.move(-1);
    if (P('k:ArrowDown') || P('k:KeyS') || P('p:13')) this.move(1);
    if (P('k:ArrowLeft') || P('k:KeyA') || P('p:4') || P('p:14')) this.setTab('buy');
    if (P('k:ArrowRight') || P('k:KeyD') || P('p:5') || P('p:15')) this.setTab('sell');
    if (P('k:Enter') || P('k:Space') || P('p:0')) this.confirm();
    if (P('k:KeyH') || P('p:2')) this.haggle();
    for (let i = 1; i <= 9; i++) if (P('k:Digit' + i)) { this.sel = i - 1; this.confirm(); }
    if (P('k:KeyF') || P('k:Escape') || P('p:1') || P('p:3')) this.closeShop();
  }
  prompt() {
    const g = this.g, h = this.h, s = this.near;
    if (!s || this.shut(s) || g.inputLocked() || g.triggers.offered || g.droppedNear() || (g.tales && g.tales.telling)) return;     // the suta telling a tale (tales.js)
    if (h.mount.riding || h.mount.driving || h.social.menu) return;     // on horseback the context button gets off (no trade from the saddle); a talk menu open has its own Trade row
    if (h.shopOpen) { g.hud.prompt(null); return; }
    const n = this.keeper(s);
    const p = this.pending;
    const text = p && p.held > TAP_S ? `${this.t('stealing')} ${Math.min(100, Math.round((p.held / STEAL_S) * 100))}%`
      : `${this.t('trade')}: ${n ? g.hud.name(s.npc) : this.t('stall_' + s.id)} · ${this.t(this.sees(s) ? 'watching' : 'steal')}`;     // one short line: "Seen" while the keeper looks, "Hold: steal" when he looks away
    if (g.hud.lastPrompt !== text) g.hud.prompt('F', text);
  }

  // ------------------------------------------------------------------ the panel
  openShop(s) {
    const g = this.g, h = this.h; if (!s) return false;
    const n = this.keeperUp(s);
    if (!n) { h.toast(this.t('no_trader'), 1.8); return false; }
    if (!this.open(s)) { this.say(s, this.t('l_closed')); return false; }
    if ((g.heat?.level || 0) >= 2) { this.say(s, this.t('l_wanted')); return false; }
    if (this.banned(s)) { this.say(s, this.t('l_banned')); return false; }
    if (g.echoes && g.echoes.refuses(h.actorFor('mission', n))) { this.say(s, g.echoes.refusal(h.actorFor('mission', n))); this.log.push('refused ' + s.id); return false; }      // wronged (echoes.js)
    if (h.social.menu) h.social.close();
    this.shop = s; this.tab = 'buy'; this.sel = 0; h.shopOpen = true;
    s.lastLine = (g.memory && g.memory.keeperLine()) || this.line('l_hello_' + s.id); this.say(s, s.lastLine);
    n.faceTarget = null; h.social.face(h.actorFor('mission', n));
    this.log.push('open ' + s.id);
    g.bus.emit('ShopOpened', { stall: s.id });
    this.render();
    return true;
  }
  closeShop() {
    const s = this.shop; if (!s) return;
    this.shop = null; this.h.shopOpen = false; this.panel.hide();
    this.log.push('close ' + s.id);
  }
  setTab(t) { if (!this.shop || this.tab === t) return; this.tab = t; this.sel = 0; this.render(); }
  move(d) { const n = this.rows().length; if (!n) return; this.sel = (this.sel + d + n) % n; this.render(); }
  rowTap(i) { if (i === this.sel) this.confirm(); else { this.sel = i; this.render(); } }
  confirm() {
    const r = this.rows()[this.sel]; if (!r) return false;
    return this.tab === 'buy' ? this.buy(r.id) : this.sell(r.id);
  }
  // the rows of the open tab: { id, name, note, price, off }
  rows() {
    const s = this.shop; if (!s) return [];
    const h = this.h;
    if (this.tab === 'buy') return s.sells.map((id) => {
      const c = CAT[id]; const ok = this.chapterOk(id); const own = c.kind === 'weapon' && this.owns(id);
      const have = c.kind === 'weapon' ? 0 : c.kind === 'arrows' ? h.weapons.arrows : this.carried(id);
      const note = !ok ? this.t('locked_ch').replace('{n}', c.ch) : own ? this.t('owned') : [this.effect(id), have ? `${this.t('you_have')} ${have}` : ''].filter(Boolean).join(' · ');
      return { id, name: h.itemName(id), note, price: this.money(this.priceK(id, s) / 100), off: !ok || own };
    });
    const out = [];
    for (const id of Object.keys(CAT)) {
      const c = CAT[id]; if (!s.buys.includes(c.kind)) continue;
      const n = this.carried(id); if (!n) continue;
      const lastBlade = c.slot === 'swords' && this.kit.swords.length < 2;
      out.push({ id, name: h.itemName(id), note: `${this.t('you_have')} ${c.kind === 'arrows' ? h.weapons.arrows : n}`, price: this.money(this.sellK(id) / 100), off: lastBlade });
    }
    return out;
  }
  effect(id) {
    const c = CAT[id], f = FOOD[id];
    if (c.kind === 'weapon') return c.dmg ? `${this.t('e_damage')} ${c.dmg[0]}/${c.dmg[1]}` : c.cut ? this.t('e_block') : c.w && WEAPONS[c.w] ? `${this.t('e_damage')} ${WEAPONS[c.w].dmg[0]}/${WEAPONS[c.w].dmg[1]}` : '';
    if (c.kind === 'arrows') return this.t('e_arrows');
    if (!f) return '';
    return ['prana', 'bala', 'dhyana', 'horse'].filter((k) => f[k]).map((k) => `${this.t('e_' + k)} +${f[k]}`).join(', ');
  }
  render() {
    const s = this.shop; if (!s || !this.panel) return;
    const g = this.g, h = this.h; const rows = this.rows(); if (this.sel >= rows.length) this.sel = Math.max(0, rows.length - 1);
    const today = s.dealDay === this.day() && s.deal !== 1;
    const dev = h.input.device;
    this.panel.show({
      title: g.hud.name(s.npc), place: this.t('stall_' + s.id), purseLabel: this.t('purse'), purse: this.money(g.money),
      deal: today ? { text: s.deal < 1 ? `${this.t('deal')} −${Math.round((1 - s.deal) * 100)}%` : `${this.t('dearer')} +${Math.round((s.deal - 1) * 100)}%`, bad: s.deal > 1 } : null,
      tabs: [{ id: 'buy', label: this.t('buy'), sel: this.tab === 'buy' }, { id: 'sell', label: this.t('sell'), sel: this.tab === 'sell' },
        { id: 'haggle', label: this.t('haggle'), off: s.haggleDay === this.day() }],
      rows, sel: this.sel, empty: this.t('nothing_to_sell'), line: s.lastLine, why: g.memory ? g.memory.priceWhy() : null, act: dev === 'touch' ? this.t(this.tab === 'sell' ? 'sell' : 'buy') : null,
      help: this.t(dev === 'touch' ? 'shop_help_touch' : dev === 'pad' ? 'shop_help_pad' : 'shop_help'),
    });
  }
  say(s, text) {
    s.lastLine = text; const n = this.keeper(s);
    if (n && this.h) this.h.social.say(this.h.actorFor('mission', n), text);
    this.log.push(`${s.id} says: ${text}`);
  }

  // ------------------------------------------------------------------ buy, sell, haggle, steal
  room(id) { const c = CAT[id]; const cap = CAP[c.kind]; return cap == null || this.h.satchel.count(id) < cap; }
  give(id) {
    const c = CAT[id], h = this.h;
    if (c.kind === 'weapon') {
      this.kit[c.slot].push(id); this.writeKit(); this.applyKit();
      if (c.slot === 'long') h.toast(`${h.itemName(id)}: ${this.t('tied_to_horse')}`, 2);
    } else if (c.kind === 'arrows') { h.weapons.arrows += c.unit; this.kit.arrows = h.weapons.arrows; this.writeKit(); }
    else h.satchel.give(id, 1);
  }
  buy(id, s = this.shop) {
    const g = this.g, h = this.h, c = CAT[id]; if (!s || !c || !s.sells.includes(id)) return false;
    if (!this.chapterOk(id)) { this.say(s, this.t('l_locked')); return false; }
    if (c.kind === 'weapon' && this.owns(id)) { this.say(s, this.t('l_have')); return false; }
    if (!this.room(id)) { this.say(s, this.t('l_full')); return false; }
    const k = this.priceK(id, s);
    if (!g.purse.spend(k / 100, 'buy ' + id)) { this.say(s, this.t('l_poor')); this.render(); return false; }
    this.give(id);
    this.say(s, this.line('l_bought'));
    try { h.sound('pickup'); } catch { /* */ }
    g.bus.emit('ItemBought', { item: id, price: k / 100, stall: s.id });
    this.log.push(`bought ${id} ${k}`);
    this.render();
    return true;
  }
  sell(id, s = this.shop) {
    const g = this.g, h = this.h, c = CAT[id]; if (!s || !c || !s.buys.includes(c.kind) || !this.carried(id)) return false;
    if (c.slot === 'swords' && this.kit.swords.length < 2) { this.say(s, this.t('l_last_blade')); return false; }
    if (c.kind === 'weapon') { this.kit[c.slot] = this.kit[c.slot].filter((x) => x !== id); this.writeKit(); this.applyKit(); }
    else if (c.kind === 'arrows') { h.weapons.arrows -= c.unit; this.kit.arrows = h.weapons.arrows; this.writeKit(); }
    else h.satchel.take(id, 1);
    const k = this.sellK(id);
    g.purse.earn(k / 100, 'sell ' + id);
    this.say(s, this.line('l_sold'));
    g.bus.emit('ItemSold', { item: id, price: k / 100, stall: s.id });
    this.log.push(`sold ${id} ${k}`);
    if (this.sel >= this.rows().length) this.sel = Math.max(0, this.rows().length - 1);
    this.render();
    return true;
  }
  // once a keeper a day: won, the prices of the day fall 10 %; lost, they rise 5 % and he is cross (doc 10 C15)
  haggle(s = this.shop) {
    const g = this.g, h = this.h; if (!s) return null;
    const day = this.day();
    if (s.haggleDay === day) { this.say(s, this.t('l_haggle_done')); this.render(); return null; }
    s.haggleDay = day; s.dealDay = day;
    const win = this.rand() < this.haggleChance(s);
    s.deal = win ? 0.9 : 1.05;
    this.say(s, this.line(win ? 'l_haggle_win' : 'l_haggle_fail'));
    const n = this.keeper(s); if (!win && n) h.addStanding(h.actorFor('mission', n), -1);
    g.bus.emit('Haggled', { stall: s.id, won: win });
    this.log.push(`haggle ${s.id} ${win ? 'won' : 'lost'}`);
    this.render();
    return win;
  }
  // grab something from the counter: a Crime; seen by the keeper, he shouts and will not trade today
  steal(s) {
    const g = this.g, h = this.h; if (!s) return false;
    const id = s.sells.find((x) => CAT[x].kind !== 'weapon' && this.chapterOk(x) && this.room(x) && this.rand() < 0.6) || s.sells.find((x) => CAT[x].kind !== 'weapon' && this.chapterOk(x) && this.room(x));
    if (!id) { h.toast(this.t('l_full'), 1.5); return false; }
    const seen = this.sees(s);
    this.give(id);
    try { h.sound('pickup'); } catch { /* */ }
    h.toast(`${this.t('stole')}: ${h.itemName(id)}`, 1.8);
    const n = this.keeper(s); const pos = this.scenePos(s, V());
    g.bus.emit('Crime', { kind: 'theft', pos, victimId: n ? n.id : null, witnessed: seen ? true : undefined });
    h.addDharma(-5, 'theft');
    if (n) h.addStanding(h.actorFor('mission', n), -3);
    if (seen) {
      s.bannedDay = this.day(); s.bannedTill = performance.now() / 1000 + BAN_MIN_S;
      this.say(s, this.line('l_thief'));
      g.bus.emit('Commotion', { pos: pos.clone(), radius: 18, kind: 'shout' });
    } else s.noticeT = 3;
    this.log.push(`stole ${id} from ${s.id} ${seen ? 'seen' : 'unseen'}`);
    return { id, seen };
  }

  // ------------------------------------------------------------------ hooks for the automatic test (test_economy.mjs)
  testApi() {
    const e = this, g = this.g;
    return {
      state: () => ({ money: g.money, built: e.built, near: e.near ? e.near.id : null, shop: e.shop ? e.shop.id : null, tab: e.tab, sel: e.sel, rows: e.shop ? e.rows().map((r) => ({ id: r.id, price: r.price, off: r.off })) : null,
        kit: e.kit ? JSON.parse(JSON.stringify(e.kit)) : null, flag: g.flags.get('econ.kit') ?? null, arrows: e.h ? e.h.weapons.arrows : null, waist: e.h ? e.h.weapons.waist : null, horseCarries: e.h ? e.h.weapons.horseCarries.slice() : null, hasShield: e.h ? e.h.weapons.hasShield : null, swordDmg: WEAPONS.sword.dmg.slice(),
        keepers: e.stalls.map((s) => { const n = e.keeper(s); return { id: s.id, keeper: !!n, loaded: !!(n && n.loaded), looking: !!s.looking, sees: e.h ? e.sees(s) : false, banned: e.banned(s), deal: s.dealDay === e.day() ? s.deal : 1 }; }),
        crimes: e.crimes.slice(), log: e.log.slice(-20), blip: g.hud.blips.get('econ:market') || null, shopOpen: !!(e.h && e.h.shopOpen), line: e.shop ? e.shop.lastLine : null, prompt: g.hud.lastPrompt || null,
        dharma: g.progress.dharma }),
      earn: (n, why = 'test') => g.purse.earn(n, why), spend: (n, why = 'test') => g.purse.spend(n, why), can: (n) => g.purse.can(n),
      catalogue: () => JSON.parse(JSON.stringify(CAT)),
      priceK: (id, stall) => e.priceK(id, e.stalls.find((s) => s.id === stall)), sellK: (id) => e.sellK(id),
      // stand in front of a stall's counter, facing its keeper
      goTo: (id) => {
        const s = e.stalls.find((x) => x.id === id); if (!s || !s.pos) return false;
        const p = e.scenePos(s, V()).addScaledVector(s.front, 1.25); const gy = g.world.heightAt(p, false); if (gy !== null) p.y = gy;
        e.h.state.pos.copy(p); e.h.state.yaw = e.h.state.camYaw = Math.atan2(-s.front.x, -s.front.z); return true;
      },
      marketKm: () => e.marketKm(),
      look: (id, away) => { const s = e.stalls.find((x) => x.id === id); if (s) { s.forced = away == null ? null : !!away; s.lookT = 99; } return !!s; },
      setRand: (v) => { e.rand = v == null ? Math.random : () => v; },
      setChapter: (n) => { g.progress.chapter = n; },
      buy: (id) => e.buy(id), sell: (id) => e.sell(id), haggle: () => e.haggle(), close: () => e.closeShop(), open: (id) => e.openShop(e.stalls.find((s) => s.id === id)),
      haggleChance: (id) => e.haggleChance(e.stalls.find((s) => s.id === id)),
    };
  }
}

// the market's sign on the minimap (game.js drawMinimap) and the big map (ui/map.js): a balance for weighing gold
export function drawShopBlip(ctx, x, y) { ctx.save(); ctx.translate(x, y); drawIcon(ctx, 'shop', 1.1); ctx.restore(); }
