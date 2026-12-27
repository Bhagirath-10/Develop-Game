// The three heroes: the rules without the picture (docs/design/03 Part 2, 08 C2, 11 C1.6, C10 and C11.5; the numbers of
// game/ui/ui.json `heroes`, `homes`, `switch`, checked by preview/test_heroes_rules.mjs).  Pure functions and tables,
// no page and no three.js, so node can test them.  What the design leaves open and we chose is marked OURS.

export const HEROES = ['p_sainik', 'p_bhanu', 'p_vasanti'];
export const FIRST = 'p_sainik';
export const HERO = {
  p_sainik: { hex: '#E3A72F', shape: 'square', chapter: 1, slot: 'left', key: 'F5' },
  p_bhanu: { hex: '#3DAA5C', shape: 'circle', chapter: 2, slot: 'top', key: 'F6' },
  p_vasanti: { hex: '#3C7BD9', shape: 'diamond', chapter: 4, slot: 'right', key: 'F7' },
};
export const SWITCH = { wheelTime: 0.2, near: 250, far: 500, nearKm: 3, up: 1.2, panPerKm: 0.4, panMax: 3, down: 1.2, holdMaxPhone: 8, clockMin: 0.5, clockMax: 6 };
// OURS: a mission that starts where the hero stands does not need the whole sky: the camera goes up over the roofs only
export const HERE_M = 46;

// 'npc_p_bhanu' (the same man as a person of a mission) and 'p_bhanu' are one hero; null for anybody else
export function heroOf(id) { const s = String(id || '').replace(/^npc_/, ''); return HEROES.includes(s) ? s : null; }
// who plays a mission: the hero its file names; "hero", nothing or an unknown id: whoever is played now
export function missionHero(def, now) {
  const s = def ? (def.player && def.player.start_as) || def.hero || null : null;      // (def.hero: the index in ui_data.json)
  return heroOf(s) || now;
}
export const isUnlocked = (id, chapter) => !!HERO[id] && (chapter || 1) >= HERO[id].chapter;
// a mission's blip: the colour and the shape of its hero, white in the shape of the hero played now for "any hero"
export function blipLook(def, now) {
  const s = def ? heroOf((def.player && def.player.start_as) || def.hero) : null;
  return s ? { color: HERO[s].hex, shape: HERO[s].shape, hero: s } : { color: '#ffffff', shape: HERO[now] ? HERO[now].shape : 'square', hero: null };
}
export function waiting(list) { const n = { p_sainik: 0, p_bhanu: 0, p_vasanti: 0 }; for (const m of list || []) { const h = missionHero(m, null); if (h) n[h]++; } return n; }

// ---------------------------------------------------------------- may he change now?  null = yes, else the word of the reason
// n: { chapter, active, mission, locked, heat, foes, swim, air, mount, boat, job, room, travelling, battleDay }
export function whyNot(id, n) {
  if (!HERO[id]) return 'not_here';
  if (!isUnlocked(id, n.chapter)) return 'not_met';
  if (id === n.active) return 'is_you';
  if (n.room) return 'not_in_room';
  if (n.mission || n.locked || n.travelling || n.flying) return 'busy_story';
  if (n.job) return 'busy_job';
  if (n.heat || n.foes) return 'danger';
  if (n.mount) return 'get_off';
  if (n.boat || n.swim || n.air) return 'not_now';
  return null;
}

// ---------------------------------------------------------------- the way over the sky (doc 11: the hero wheel)
export function skyPlan(km, up = SWITCH.up, down = SWITCH.down) {
  const d = Math.max(0, km || 0);
  if (d < 0.03) return { km: d, height: HERE_M, up, pan: 0, down };
  return { km: d, height: d < 0.3 ? HERE_M * 2 : d <= SWITCH.nearKm ? SWITCH.near : SWITCH.far, up, pan: Math.min(SWITCH.panMax, Math.max(0.4, d * SWITCH.panPerKm)), down };
}
// how the camera goes up from him and comes down to him, k 0 (at him) to 1 (above): not the straight way, that leads backwards
// through the house or the thatch behind him in a narrow lane, but bent in over his own head, OVER_M up, where the sky is open.
// low, high: { x, y, z } of the way's ends, him: where he stands; writes to out
export const OVER_M = 14;
export function overHim(low, high, him, k, out) {
  const a = (1 - k) * (1 - k), b = 2 * k * (1 - k), c = k * k;
  out.x = low.x * a + him.x * b + high.x * c; out.y = low.y * a + (him.y + OVER_M) * b + high.y * c; out.z = low.z * a + him.z * b + high.z * c; return out;
}
// the clock: real minutes since this hero was last played / 10, at least half an hour, at most six (hours of the game)
export function clockJump(minutes) { return Math.max(SWITCH.clockMin, Math.min(SWITCH.clockMax, (Number(minutes) || 0) / 10)); }

// ---------------------------------------------------------------- where the ones who are not played are
// Left a short time ago: where they were left.  Longer, or never played: at the home of doc 11 C11.2 (ui.json homes) for the
// chapter, or in Hastinapura; of these the one nearest to where the player left him, so nobody is found far from his work
// (OURS).  Bhanu by day in the royal stables and at night in the sutas' lane, Vasanti by day at the palace gate, in the
// morning on the river steps (OURS).  '@id' is a settlement of the land (src/land), found at its gate or on its road.
export const STAYS_MIN = 10;
const camp = (c, side) => (c <= 17 ? (side === 'kaurava' && c <= 16 ? '@kaurava_camp' : side === 'kaurava' ? null : '@pandava_camp') : null);
export function homesOf(id, chapter = 1, hour = 12, side = null) {
  const night = hour >= 19 || hour < 6, c = chapter;
  if (id === 'p_bhanu') {
    const town = night ? ['loc_suta_quarter', 'loc_royal_stables'] : ['loc_royal_stables', 'loc_suta_quarter'];
    const away = c === 3 ? '@levy_camp' : c === 5 ? '@kampilya' : c === 11 ? '@kaurava_cattle_camp' : c >= 13 && c <= 16 ? '@kaurava_camp' : null;
    return away ? [...town, away] : town;
  }
  if (id === 'p_vasanti') return [...(!night && hour < 10 ? ['loc_hastina_steps', 'loc_hastinapura_palace_gate'] : ['loc_hastinapura_palace_gate', 'loc_hastina_steps']), ...(c === 4 ? ['@varanavata'] : [])];
  const away = c === 3 ? '@levy_camp' : c === 4 ? '@varanavata' : c === 5 ? '@kampilya' : c === 6 ? '@settlers_grama' : c === 11 ? (side === 'kaurava' ? '@kaurava_cattle_camp' : '@exile_ashrama') : c === 12 ? '@viratanagara'
    : c === 13 && side !== 'kaurava' ? '@upaplavya' : c >= 13 ? camp(c, side) : null;
  return [c >= 7 ? '@indraprastha' : null, away, c === 13 ? camp(c, side) : null, 'loc_sainik_lodging', 'loc_hastinapura_west_gate'].filter(Boolean);
}
// of these places [{ x, y, ... }] the first, or the one nearest to where he was left (km)
export function homeFrom(places, left) {
  if (!left || !Number.isFinite(left.x) || !places.length) return places[0] || null;
  let best = null, bd = 1e9; for (const p of places) { const d = Math.hypot(p.x - left.x, p.y - left.y); if (d < bd - 0.2) { bd = d; best = p; } }
  return best;
}

// ---------------------------------------------------------------- what is each one's own (doc 11 C11.1, decision "one body, three heroes")
// Own: Dharma, respect, skills, xp and level, grade, king's men, purse, bag, weapons, horse, health, place.  Shared: the
// clock, the chapter, the story's flags, the missions passed, the map, the finds, the letters.
export const OWN = ['dharma', 'standing', 'skill', 'xp', 'level', 'grade', 'kingsMen'];
export const FOOD0 = { item_meal_odana: 2, item_apupa: 2, item_saktu: 1, item_fruit_jujube: 3, item_water_skin: 1, item_herb_paste: 1, item_honey: 1 };
// weapons: own = small ones at the waist nobody takes away (weapons.js), arms = what economy.js calls the kit (bought and
// sold), back = the long one carried.  The Sainik's is the preview's outfit of doc 08 C5.6; Bhanu's and Vasanti's from
// doc 08 C2 (goad and whip, dagger; dagger, bare hands, stones).  A light bow for the two is not in the preview (no mesh on
// their backs: only the Sainik's body has the bow), so none is given.
export const KIT = {
  p_sainik: { own: [], back: 'bow', selected: 'sword', arms: { swords: ['item_sword_copper'], long: ['item_spear', 'item_mace'], shields: ['item_shield_hide'], arrows: 24 } },
  p_bhanu: { own: ['goad', 'dagger'], back: null, selected: 'dagger', arms: { swords: [], long: [], shields: [], arrows: 0 } },
  p_vasanti: { own: ['dagger'], back: null, selected: 'dagger', arms: { swords: [], long: [], shields: [], arrows: 0 } },
};
// OURS: the purse each starts with (the design gives none; a driver and an attendant are paid a little)
const PURSE0 = { p_sainik: 0, p_bhanu: 1, p_vasanti: 1 };
export function startRecord(id) {
  const k = KIT[id] || KIT.p_sainik;
  return { place: null, left: null, items: { ...FOOD0, ...(id === 'p_bhanu' ? { item_fodder_green: 2 } : {}) }, money: PURSE0[id] || 0,
    dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0,
    hp: 100, bala: 100, dhyana: 100, water: 5, arms: JSON.stringify(k.arms),
    kit: { back: k.back, horseCarries: k.arms.long.map((x) => x.replace('item_', '')), selected: k.selected, shieldOn: false, quick: ['item_apupa', 'item_meal_odana', 'item_water_skin', 'item_herb_paste'], horse: false, riding: false } };
}

// ---------------------------------------------------------------- how each one plays (doc 08 C2, C6.3, C8.2; doc 09 C12)
// The Sainik is the measure (every fight of the preview was tuned with him).  Vasanti: her knock-outs take 1.2 s instead of
// 1.8 s (design); seen from 25 % less far, slower noticed and heard, by her start skill gudha 25; Bhanu: calmer horses and
// tighter turns by his start skills ashva 20 and ratha 25, and the Sarathya focus (half speed for up to 8 s in the saddle
// or on the car).  Both are weak in open fights (design): OURS 10 % less given, 10 % more taken.
export const START_SKILLS = { p_sainik: { dhanus: 10, shakti: 10 }, p_bhanu: { ratha: 25, ashva: 20 }, p_vasanti: { gudha: 25, malla: 10 } };
const pc = (n) => n / 100;
export const PLAY = {
  p_sainik: { hit: 1, hurt: 1, choke: 1.8, seen: 1, noise: 1, horseTire: 1, horseTurn: 1, carTurn: 1, focus: false },
  p_bhanu: { hit: 0.9, hurt: 1.1, choke: 1.8, seen: 1, noise: 1, horseTire: 1 - pc(20), horseTurn: 1 + pc(20), carTurn: 1 + pc(25), focus: true },
  p_vasanti: { hit: 0.9, hurt: 1.1, choke: 1.2, seen: 1 - pc(25), noise: 1 - pc(25), horseTire: 1, horseTurn: 1, carTurn: 1, focus: false },
};
export const FOCUS = { time: 0.5, secs: 8, fillKmh: 35, fillPerS: 1 };

// ---------------------------------------------------------------- the saves (doc 11 C11.5: body.heroes.<id>, header.active_hero)
// format_version stays 1: the entries were always part of it, the preview only wrote one.  Read with care: an entry that
// is broken, unknown or of a hero not met yet never breaks a load; what is wrong in it is left out.
const num = (v, d, lo = -1e9, hi = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const str = (v, d) => (typeof v === 'string' && v.length < 400 ? v : d);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const numbers = (v) => { const o = {}; for (const [k, n] of Object.entries(obj(v) || {})) if (typeof n === 'number' && Number.isFinite(n)) o[k] = n; return o; };
export const purseOf = (money) => { const m = Math.max(0, money || 0), n = Math.floor(m + 1e-9); return { nishka: n, krishnala: Math.round((m - n) * 100) }; };
export const moneyOf = (p) => num(obj(p) && p.nishka, 0, 0) + num(obj(p) && p.krishnala, 0, 0) / 100;

// one hero's entry of the save from his record; place: { region, x_km, y_km, z_m, heading_deg } or null (never played yet)
export function toEntry(id, rec, chapter) {
  const e = { unlocked: isUnlocked(id, chapter), name: null, position: rec.place || null, purse: purseOf(rec.money),
    inventory: Object.entries(rec.items || {}).filter(([, n]) => n > 0).map(([k, count]) => ({ id: k, count })),
    xp: rec.xp, level: rec.level, grade: rec.grade, dharma: rec.dharma, standing: { ...rec.standing }, skills: { ...rec.skill }, kings_men: rec.kingsMen || 0,
    prana: Math.round(rec.hp), bala: Math.round(rec.bala), dhyana: Math.round(rec.dhyana), water: rec.water };
  if (rec.kit) e.kit = rec.kit;
  if (rec.arms) e.arms = rec.arms;
  if (rec.left != null) e.left_at = rec.left;
  return e;
}
export function placeOf(p) {
  const o = obj(p); if (!o || typeof o.x_km !== 'number' || typeof o.y_km !== 'number' || !Number.isFinite(o.x_km) || !Number.isFinite(o.y_km)) return null;
  return { region: str(o.region, null), x_km: o.x_km, y_km: o.y_km, z_m: typeof o.z_m === 'number' && Number.isFinite(o.z_m) ? o.z_m : null, heading_deg: num(o.heading_deg, 0) };
}
export function fromEntry(id, e0) {
  const e = obj(e0), r = startRecord(id); if (!e) return null;
  r.place = placeOf(e.position); r.left = typeof e.left_at === 'number' && Number.isFinite(e.left_at) ? e.left_at : null;
  if (Array.isArray(e.inventory)) { r.items = {}; for (const it of e.inventory) { const o = obj(it); const k = o && (o.id || o.item); if (typeof k === 'string' && num(o.count, 0) > 0) r.items[k] = (r.items[k] || 0) + Math.round(num(o.count, 0, 0, 9999)); } }
  if (obj(e.purse)) r.money = moneyOf(e.purse);
  r.dharma = num(e.dharma, 0); r.standing = numbers(e.standing); r.skill = numbers(e.skills);
  r.xp = num(e.xp, 0, 0); r.level = Math.round(num(e.level, 1, 1, 50)); r.grade = str(e.grade, 'padati'); r.kingsMen = num(typeof e.kings_men === 'number' ? e.kings_men : 0, 0, 0, 1000);
  r.hp = num(e.prana, 100, 30, 100); r.bala = num(e.bala, 100, 0, 100); r.dhyana = num(e.dhyana, 100, 0, 100); r.water = num(e.water, 5, 0, 5);
  r.armsKept = typeof e.arms === 'string';           // (an old save has his weapons in the story's flags: heroes.js fromSave)
  if (r.armsKept) { try { if (obj(JSON.parse(e.arms))) r.arms = e.arms; } catch { /* the start weapons */ } }
  if (obj(e.kit)) r.kit = { ...r.kit, ...e.kit };
  return r;
}
// the heroes of a save: { active, recs }.  An old save has the Sainik alone and is his.
export function readHeroes(save) {
  const b = obj(save && save.body) || {}, H = obj(b.heroes) || {}, recs = {};
  const chapter = num(obj(b.world) && b.world.chapter, 1, 1, 18);
  for (const id of HEROES) { const r = fromEntry(id, H[id]); if (r) recs[id] = r; }
  let active = heroOf(obj(save && save.header) && save.header.active_hero) || FIRST;
  // the one named is not there, or not met yet in this chapter: the first whole one
  if (!recs[active] || !recs[active].place || !(isUnlocked(active, chapter) || (H[active] && H[active].unlocked === true))) active = HEROES.find((id) => recs[id] && recs[id].place) || FIRST;
  if (!recs[active]) recs[active] = startRecord(active);
  return { active, recs };
}
// the entry of the hero a save was made with, as it stands (the title's Journey, the player card)
export function activeEntry(save) {
  const H = (save && save.body && obj(save.body.heroes)) || {}; const id = heroOf(save && save.header && save.header.active_hero);
  return obj(H[id]) || obj(H[FIRST]) || HEROES.map((k) => obj(H[k])).find(Boolean) || {};
}
