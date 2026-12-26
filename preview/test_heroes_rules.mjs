// The three heroes without the picture: the rules, the words and the saves (src/game/heroes_rules.js, heroes_words.js).
//   node preview/test_heroes_rules.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as R from './src/game/heroes_rules.js';
const root = fileURLToPath(new URL('..', import.meta.url));
const J = (p) => JSON.parse(readFileSync(root + p, 'utf8'));
let bad = 0, n = 0; const ok = (c, t) => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${t}`); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- the design's own numbers
const U = J('game/ui/ui.json');
for (const h of U.heroes) { const x = R.HERO[h.id]; ok(x && x.hex.toLowerCase() === h.hex.toLowerCase() && x.shape === h.shape && x.chapter === h.first_chapter && x.slot === h.wheel_slot, `${h.id}: colour, shape, chapter, place on the wheel as in ui.json`); }
const S = U.switch; ok(S.wheel_time_scale === R.SWITCH.wheelTime && S.sky_height_m_near === R.SWITCH.near && S.sky_height_m_far === R.SWITCH.far && S.up_s === R.SWITCH.up && S.down_s === R.SWITCH.down && S.clock_jump_h_min === R.SWITCH.clockMin && S.clock_jump_h_max === R.SWITCH.clockMax && S.pan_s_max === R.SWITCH.panMax, 'the way over the sky as in ui.json');
const items = J('game/items/items.json').items; const it = (id) => items.find((x) => x.id === id);
ok(it('item_dagger').stats.damage_light === 14 && it('item_goad').stats.reach_m === 1.5 && it('item_dagger').heroes.includes('p_vasanti') && it('item_goad').heroes.includes('p_bhanu'), 'their weapons are theirs in items.json');
for (const id of R.HEROES) for (const a of Object.values(R.KIT[id].arms).flat()) if (typeof a === 'string') ok(!!it(a), `${id}: ${a} is an item`);
const locs = new Set(J('game/world/locations.json').locations.map((l) => l.id));
const towns = new Set(); const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.id && o.pos_km) towns.add(o.id); Object.values(o).forEach(walk); } }; walk(J('game/world/regions.json'));
let none = 0; for (const id of R.HEROES) for (let c = 1; c <= 18; c++) for (const side of [null, 'pandava', 'kaurava']) for (const hr of [2, 7, 12, 22]) for (const l of R.homesOf(id, c, hr, side)) if (l[0] === '@' ? !towns.has(l.slice(1)) : !locs.has(l)) { none++; console.log('     ', id, c, l); }
ok(!none, 'the places of the others are on the map');
{ // where the design has a home for the chapter, he can be there (ui.json homes)
  const miss = []; for (const h of U.homes) for (const id of h.heroes) for (let c = Math.max(h.from_chapter, R.HERO[id].chapter); c <= h.to_chapter; c++) { if (h.features.includes('paid') || h.features.includes('guest')) continue; const L = ['pandava', 'kaurava'].flatMap((s) => R.homesOf(id, c, 12, s)); if (h.place !== 'hastinapura' && h.place !== 'raja_nivesana' && !L.includes('@' + h.place)) miss.push(`${id} ${c} ${h.id}`); }
  ok(!miss.length, `the homes of the design by chapter ${miss}`);
  ok(R.homeFrom([{ x: 5, y: 7 }, { x: 9, y: 9 }], { x: 8, y: 9 }).x === 9 && R.homeFrom([{ x: 5, y: 7 }, { x: 9, y: 9 }], null).x === 5 && R.homeFrom([], { x: 1, y: 1 }) === null, 'of his homes the one nearest to where he was left'); }

// ---- whose mission
const count = {}; let odd = [];
for (const f of readdirSync(root + 'game/missions')) { if (!f.endsWith('.json')) continue; const d = J('game/missions/' + f); if (!d.stages) continue; const s = d.player && d.player.start_as; const h = R.missionHero(d, 'NOW'); count[h] = (count[h] || 0) + 1; if (s && s !== 'hero' && !R.heroOf(s)) odd.push(d.id); if (h !== 'NOW' && (d.chapter || 18) < R.HERO[h].chapter) odd.push(d.id + ' too early'); }
ok(!odd.length && count.p_bhanu >= 50 && count.p_vasanti >= 45, `every mission has a hero who is there by its chapter (${JSON.stringify(count)}) ${odd}`);
ok(R.missionHero({ player: { start_as: 'hero' } }, 'p_bhanu') === 'p_bhanu' && R.missionHero({}, 'p_vasanti') === 'p_vasanti' && R.missionHero({ hero: 'p_bhanu' }, 'p_sainik') === 'p_bhanu', '"hero" or nothing: whoever is played');
ok(R.heroOf('npc_p_bhanu') === 'p_bhanu' && R.heroOf('npc_drona') === null && R.heroOf(null) === null, 'a hero as a person of a mission is the same hero');
ok(R.blipLook({ player: { start_as: 'p_vasanti' } }, 'p_sainik').shape === 'diamond' && R.blipLook({}, 'p_bhanu').color === '#ffffff' && R.blipLook({}, 'p_bhanu').shape === 'circle', 'the blip of a mission: its hero\'s colour and shape, white for any');

// ---- when he may change
const F = { chapter: 5, active: 'p_sainik' };
ok(R.whyNot('p_bhanu', F) === null && R.whyNot('p_vasanti', { ...F, chapter: 3 }) === 'not_met' && R.whyNot('p_bhanu', { ...F, chapter: 1 }) === 'not_met' && R.whyNot('p_sainik', F) === 'is_you', 'met in chapters 1, 2 and 4');
for (const [k, w] of [['mission', 'busy_story'], ['locked', 'busy_story'], ['heat', 'danger'], ['foes', 'danger'], ['mount', 'get_off'], ['swim', 'not_now'], ['air', 'not_now'], ['room', 'not_in_room'], ['job', 'busy_job']]) ok(R.whyNot('p_bhanu', { ...F, [k]: true }) === w, `not while: ${k} (${w})`);
ok(R.clockJump(0) === 0.5 && R.clockJump(30) === 3 && R.clockJump(999) === 6 && R.clockJump(undefined) === 0.5, 'the clock: a tenth of the minutes, 0.5 to 6 hours');
ok(R.skyPlan(0).height === R.HERE_M && R.skyPlan(1).height === 250 && R.skyPlan(5).height === 500 && R.skyPlan(50).pan === 3, 'how high and how long the camera goes');
{ // the way up and down beside a house: a wall 2.4 m behind him, 5 m high; the camera stands 2 m behind him, the way ends 14 m behind and 47 m above
  const him = { x: 0, y: 0, z: 0 }, low = { x: 0, y: 2, z: -2 }, high = { x: 0, y: 47, z: -13.8 }, at = (k) => R.overHim(low, high, him, k, {}), inWall = (p) => p.z < -2.4 && p.y < 5, all = Array.from({ length: 101 }, (_, i) => i / 100);
  const straight = (k) => ({ x: 0, y: low.y + (high.y - low.y) * k, z: low.z + (high.z - low.z) * k }); const h = { x: 3, y: 2, z: -2 };
  ok(!all.some((k) => inWall(at(k))) && all.some((k) => inWall(straight(k))) && at(0).z === -2 && at(1).y === 47, 'a change in a lane: the camera does not go through the house behind him');
  ok(all.every((k) => !k || at(k).y > at(k - 0.01).y) && R.overHim(h, high, him, 0, {}).x === 3, 'it only rises, and begins where the picture was');
}

// ---- the saves
const old = { header: { active_hero: 'p_sainik' }, body: { world: { chapter: 6, flags: {} }, heroes: { p_sainik: { unlocked: true, position: { region: 'x', x_km: 8.7, y_km: 9.3, z_m: 2, heading_deg: 90 }, purse: { nishka: 7, krishnala: 25 },
  inventory: [{ id: 'item_apupa', count: 3 }], xp: 40, level: 3, grade: 'rathi', dharma: 12, standing: { npc_drona: 2 }, skills: { dhanus: 4 } } } } };
{
  const r = R.readHeroes(old), s = r.recs.p_sainik;
  ok(r.active === 'p_sainik' && same(Object.keys(r.recs), ['p_sainik']), 'an old save: the Sainik, the others not begun');
  ok(s.money === 7.25 && same(s.items, { item_apupa: 3 }) && s.dharma === 12 && s.xp === 40 && s.level === 3 && s.grade === 'rathi' && s.standing.npc_drona === 2 && s.skill.dhanus === 4 && s.place.x_km === 8.7 && s.place.heading_deg === 90, 'an old save: nothing of his is lost');
}
{
  const rec = { ...R.startRecord('p_bhanu'), place: { region: null, x_km: 1, y_km: 2, z_m: 3, heading_deg: 4 }, left: 77, money: 2.4, items: { item_honey: 2, gone: 0 }, dharma: -3, hp: 61, standing: { a: 1 }, skill: { ratha: 2 } };
  const e = JSON.parse(JSON.stringify(R.toEntry('p_bhanu', rec, 5))), b = R.fromEntry('p_bhanu', e);
  ok(b.money === 2.4 && same(b.items, { item_honey: 2 }) && b.dharma === -3 && b.hp === 61 && b.left === 77 && same(b.place, rec.place) && same(b.kit, rec.kit) && b.arms === rec.arms && b.skill.ratha === 2 && e.unlocked, 'a new entry comes back as it was');
  const s = { header: { active_hero: 'p_bhanu' }, body: { world: { chapter: 5 }, heroes: { p_sainik: old.body.heroes.p_sainik, p_bhanu: e } } };
  const r = R.readHeroes(s); ok(r.active === 'p_bhanu' && r.recs.p_sainik.money === 7.25 && R.activeEntry(s) === e, 'a new save: on the hero it was made with, the other kept');
}
for (const [t, change] of [['no entry of the active one', (s) => { s.header.active_hero = 'p_vasanti'; }], ['an unknown hero', (s) => { s.header.active_hero = 'p_nobody'; s.body.heroes.p_nobody = { position: 3 }; }],
  ['a broken entry', (s) => { s.header.active_hero = 'p_bhanu'; s.body.heroes.p_bhanu = 'rubbish'; }], ['an entry without a place', (s) => { s.header.active_hero = 'p_bhanu'; s.body.heroes.p_bhanu = { unlocked: true, position: { x_km: 'a' } }; }],
  ['a hero not met yet', (s) => { s.header.active_hero = 'p_vasanti'; s.body.world.chapter = 2; s.body.heroes.p_vasanti = { position: { x_km: 1, y_km: 1 } }; }], ['null', (s) => { s.header.active_hero = null; s.body.heroes.p_bhanu = null; }]]) {
  const s = JSON.parse(JSON.stringify(old)); change(s); let r = null; try { r = R.readHeroes(s); } catch (e) { r = { active: e.message, recs: {} }; }
  ok(r.active === 'p_sainik' && r.recs.p_sainik.money === 7.25, `${t}: the Sainik, his things whole`);
}
{ const r = R.fromEntry('p_bhanu', { inventory: [null, 5, { id: 'item_honey', count: 'x' }, { id: 'item_apupa', count: 2 }], purse: 'no', dharma: 'x', prana: NaN, kit: 7, arms: '{bad', standing: [1], skills: { a: 'b', c: 3 }, xp: -4, level: 900 });
  ok(same(r.items, { item_apupa: 2 }) && r.dharma === 0 && r.hp === 100 && r.xp === 0 && r.level === 50 && same(r.skill, { c: 3 }) && same(r.standing, {}) && r.arms === R.startRecord('p_bhanu').arms && r.kit.selected === 'dagger', 'an entry with broken parts: the whole parts are kept'); }
ok(R.readHeroes({}).active === 'p_sainik' && R.readHeroes(null).recs.p_sainik.items.item_apupa === 2 && same(R.activeEntry(null), {}), 'an empty save reads as a new Sainik');

// ---- the words: both languages, short
const { HERO_WORDS, HERO_NAMES, PLACE_WORD } = await import('./src/game/heroes_words.js').catch((e) => { console.log('     (words not read: ' + e.message + ')'); return {}; });
if (HERO_WORDS) {
  ok(same(Object.keys(HERO_WORDS.en).sort(), Object.keys(HERO_WORDS.hi).sort()), 'every word in English and Hindi');
  for (const l of ['en', 'hi']) for (const [k, v] of Object.entries(HERO_WORDS[l])) if (v.split(/\s+/).length > 12) ok(false, `${l}.${k}: over 12 words`);
  ok(R.HEROES.every((id) => HERO_NAMES[id].hi && HERO_WORDS.en['who_' + id] && HERO_WORDS.hi['how_' + id]), 'each hero says who he is');
  ok(Object.values(PLACE_WORD).every((k) => HERO_WORDS.en[k]), 'the places have words');
}
// ---- his body comes later than the change (a retry, a check that plays by itself: no camera goes up): dark until it is on, never the
// other hero in the first picture of a scene; 3 s at most; a change seen from above, or his own body, needs no dark
{ const { build } = await import('esbuild'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), { pathToFileURL } = await import('node:url');
  const out = join(tmpdir(), `heroes_${process.pid}.mjs`); await build({ stdin: { contents: "export { Heroes as H } from './src/game/heroes.js'; export { isDark } from './src/game/dark.js';", resolveDir: root + 'preview' }, bundle: true, format: 'esm', platform: 'node', loader: { '.txt': 'text' }, outfile: out, logLevel: 'error' });
  globalThis.document = globalThis.document || { createElement: () => ({ getContext: () => null, style: {} }), body: {}, addEventListener() {} }; globalThis.window = globalThis.window || globalThis; const M = await import(pathToFileURL(out)); (await import('node:fs')).unlinkSync(out);
  const wear = async (late, o = {}) => { let body; const there = new Promise((r) => { body = r; }), old = { root: {} }, rig = { root: { position: {} }, footY: 0, height: 1.7 }; const g = { hud: {}, c: { base: '', loadCharacter: () => there, hero: { rig: old, obj: { add() {}, remove() {} } } } };
    const t = Object.assign(Object.create(M.H.prototype), { g, h: { weapons: { letGo() {}, init() {} } }, tok: 0, active: 'p_vasanti', body0: 'hero', bodyId: 'hero', flight: null, charOf: () => ({ glb: 'x' }), note() {} }, o); const p = t.wearBody(o.gate ? Promise.resolve() : null), first = M.isDark(g); await new Promise((r) => setTimeout(r, late)); const then = M.isDark(g); body(rig); await p.catch(() => {}); await new Promise((r) => setTimeout(r, 0)); return [first, then, M.isDark(g)].map(Number).join(''); };
  const r = [await wear(50), await wear(3200), await wear(10, { gate: true }), await wear(10, { flight: {} }), await wear(10, { bodyId: 'p_vasanti' })];
  ok(r.join() === '110,100,000,000,000', `the other hero's body is read: dark until it is on, 3 s at most; not under a flight, nor for his own body (${r})`); }
console.log(`\n${n - bad} of ${n} ok`); process.exit(bad ? 1 : 0);
