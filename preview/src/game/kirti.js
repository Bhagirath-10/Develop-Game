// Kirti, fame: the completion of the whole game as one number and a compendium (docs/design/18-gta-research.md MS6,
// after RDR2's Compendium).  Ten groups, each counted from what the game already keeps:
//   story      story missions passed (journey.js journeyState: the mission log of the save)
//   side       side jobs, activities, wanderers and random events passed (the side tales not counted here)
//   tales      the suta's four tales, done when the tale's own mission is passed (tales_words.js TALES)
//   stones     the 27 star stones found (curio.js, the flag 'curio')
//   wild       the animals followed and the high places climbed (curio.js, the flag 'curio')
//   horses     the mounts ridden: his horse, a pack or war horse taken, a chariot, a bullock cart (noted here, below)
//   weapons    the weapons owned (economy.js, the flag 'econ.kit'; one sold still counts: noted here)
//   people     the great people of the story met: those in a mission passed (ui_data.json `cast`, make_data.mjs)
//   rumours    the rumours followed to the end (echoes.js state: rumours[id] === 'found')
//   gold       story missions won with every medal (medals.js tierOf)
//   strange    the strange things seen (mystery.js, the flag 'mystery'); weight 0: they give nothing, not even fame
// Kirti % = the groups' shares by weight (WEIGHT; the story is the biggest), shown as a whole percent.
// Only two things are new to keep, in the flag 'kirti' (a JSON string; flags go into every save of the player's
// profile and a new game clears them): the kinds of mount ridden, the weapons ever owned, and the highest whole
// percent already told (so the "Kirti 13%" toast comes once per percent).
import { CHAIN, SIDE } from './campaign.js';
import { tierOf } from './medals.js';
import { STONES, ANIMALS, CLIMBS } from './curio_spots.js';
import { MYSTERIES, readFound } from './mystery_spots.js';
import { TALES } from './tales_words.js';
import { RUMOURS } from './echoes_words.js';
import { journeyState } from '../ui/journey.js';
import { PEOPLE, MOUNTS, ARMS } from '../ui/kirti_words.js';

export const FLAG = 'kirti';
export const GROUPS = ['story', 'side', 'tales', 'stones', 'wild', 'horses', 'weapons', 'people', 'rumours', 'gold', 'strange'];
export const WEIGHT = { story: 35, side: 10, tales: 5, stones: 10, wild: 5, horses: 5, weapons: 5, people: 10, rumours: 5, gold: 10, strange: 0 };
const SIDE_KINDS = new Set([...SIDE, 'random_event']);
const TALE_MISSIONS = new Set(TALES.map((t) => t.mission));
const VIEWS = CLIMBS.filter((c) => c.view);
// the weapons a new game starts with (economy.js DEFAULT_KIT) and the bow he always carries
const START_KIT = ['item_sword_copper', 'item_spear', 'item_mace', 'item_shield_hide'];
const ARM_IDS = new Set(ARMS.map((a) => a[0]));

const parse = (s) => { if (s && typeof s === 'object') return s; try { const j = s ? JSON.parse(s) : null; return j && typeof j === 'object' ? j : null; } catch { return null; } };
const list = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []);
// the flag 'kirti' read (or a fresh one)
export function readFlag(f) {
  const j = parse(f) || {};
  return { v: 1, rode: list(j.rode), wp: list(j.wp), top: typeof j.top === 'number' ? j.top : null };
}
// the weapons in the kit flag of economy.js (the start kit when there is none yet)
export function kitOf(f) {
  const k = parse(f); if (!k) return START_KIT.slice();
  return [...list(k.swords), ...list(k.long), ...list(k.shields)];
}

// ---------------------------------------------------------------- the numbers
// D: ui_data.json; src: journey.js's source (passed, flag(k), ...) with `rumours` (echoes' state.rumours, or {})
// -> { pct, groups: { id: { done, total, entries? } } }
export function kirtiOf(D, src) {
  const J = journeyState(D, src);
  const passed = src.passed, flag = src.flag;
  const G = {};
  G.story = { done: J.story.done, total: J.story.total };
  const side = D.missions.filter((m) => SIDE_KINDS.has(m.kind) && !TALE_MISSIONS.has(m.id));
  G.side = { done: side.filter((m) => passed.has(m.id)).length, total: side.length };
  G.tales = ents(TALES.map((t) => ({ id: t.id, got: passed.has(t.mission), heard: !!flag(`tale.${t.id}.heard`) })));
  const c = parse(flag('curio')) || {};
  const s = Array.isArray(c.s) ? c.s : [], a = c.a && typeof c.a === 'object' ? c.a : {}, up = c.up && typeof c.up === 'object' ? c.up : {};
  G.stones = ents(STONES.map((x, i) => ({ id: String(i), i, got: s.includes(i) })));
  G.wild = ents([...ANIMALS.map((x) => ({ id: x.id, got: !!a[x.id] })), ...VIEWS.map((x) => ({ id: x.id, got: !!up[x.id] }))]);
  const k = readFlag(flag(FLAG));
  G.horses = ents(MOUNTS.map(([id]) => ({ id, got: k.rode.includes(id) })));
  const own = new Set(['item_practice_bow', ...kitOf(flag('econ.kit')), ...k.wp]);
  G.weapons = ents(ARMS.map(([id]) => ({ id, got: own.has(id) })));
  const met = new Set();
  for (const m of D.missions) if (m.cast && passed.has(m.id)) for (const p of m.cast) met.add(p);
  G.people = ents(PEOPLE.map(([id]) => ({ id, got: met.has(id) })));
  const R = src.rumours || {};
  G.rumours = ents(RUMOURS.map((r) => ({ id: r.id, got: R[r.id] === 'found', told: !!R[r.id] })));
  let gold = 0, golds = 0;
  for (const ch of J.chapters) for (const x of ch.missions) { if (!(x.max > 0)) continue; golds++; if (x.state === 'done' && !x.jump && tierOf(x.got, x.max) === 'gold') gold++; }
  G.gold = { done: gold, total: golds };
  const seen = readFound(flag('mystery'));
  G.strange = ents(MYSTERIES.map((x) => ({ id: x.id, got: seen.has(x.id) })));
  let pct = 0;
  for (const id of GROUPS) { const g = G[id]; if (g.total > 0) pct += (WEIGHT[id] * Math.min(g.done, g.total)) / g.total; }
  return { pct: Math.round(pct * 10) / 10, whole: Math.floor(pct + 1e-6), groups: G };
}
function ents(entries) { return { done: entries.filter((e) => e.got).length, total: entries.length, entries }; }

// the source for the numbers from a running game (cheap: no copies; journeyState only reads)
export function srcOfGame(g) {
  return { passed: g.hub.missionLog.passed, flag: (k) => g.flags.get(k), dharma: g.progress.dharma || 0, money: g.money || 0, playTime: 0, jobs: null, active: null, open: null,
    rumours: g.echoes ? g.echoes.st.rumours : {} };
}
// ... and from a save (the title's Journey): the same as journey.js srcFromSave, with the rumours of its echoes
export function srcOfSave(save, base) {
  return { ...base, rumours: (save && save.body && save.body.echoes && save.body.echoes.rumours) || {} };
}

// ---------------------------------------------------------------- what is noted: the mounts ridden, the weapons owned
// Looked at twice a second; writes the flag only when something new is seen.
export class KirtiTrack {
  constructor(g) { this.g = g; this.str = undefined; this.st = readFlag(null); this.acc = 0; this.log = []; this.loads = 0; }
  sync() {
    const f = this.g.flags.get(FLAG) ?? null;
    if (f !== this.str) { this.str = f; this.st = readFlag(f); this.loads++; }        // (changed under us: a load, a new game)
  }
  write() { this.str = JSON.stringify(this.st); this.g.flags.set(FLAG, this.str); }
  // the kind of mount he is on now, or null
  mountNow() {
    const h = this.g.c && this.g.c.heroControls; const m = h && h.mount; if (!m) return null;
    if (m.riding && m.horse && m.horse.elephant) return 'elephant';       // not his own horse (elephant.js)
    if (m.riding && m.horse) { const t = h.rides && h.rides.taken; return t && t.x === m.horse && t.kind !== 'cart' ? t.kind : 'own'; }
    if (m.driving && m.chariot) { const id = String(m.chariot.vehicleId || 'chariot'); return /cart|car$/.test(id) ? 'cart' : /boat|raft/.test(id) ? null : 'chariot'; }
    return null;
  }
  tick(dt) {
    this.acc += dt; if (this.acc < 0.5) return; this.acc = 0;
    this.sync();
    let changed = false;
    const k = this.mountNow();
    if (k && MOUNTS.some((x) => x[0] === k) && !this.st.rode.includes(k)) { this.st.rode.push(k); changed = true; this.log.push('rode ' + k); }
    const kit = this.g.flags.get('econ.kit');
    if (kit != null) for (const id of kitOf(kit)) if (ARM_IDS.has(id) && !this.st.wp.includes(id)) { this.st.wp.push(id); changed = true; this.log.push('owns ' + id); }
    if (changed) this.write();
  }
  // the highest whole percent already told
  top() { this.sync(); return this.st.top; }
  setTop(n) { this.sync(); if (this.st.top === n) return; this.st.top = n; this.write(); }
}
