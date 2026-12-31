// The first hour of a new player (30 December): what a man who played it like a new player saw, each as a check on the page's own code, without
// a browser.  Every check runs twice: as the code is, and with its repair taken out; then it must fail.
//   node preview/test_first_hour.mjs        ONLY=SERVANT,MARK  only these      PROVE=0  without the second part
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, 'src'), MISSIONS = path.join(HERE, '../game/missions'), none = () => {};
const warn = console.warn; console.warn = (...a) => { if (!/Multiple instances of Three/.test(a.join(' '))) warn(...a); };
let clock = 1e6; performance.now = () => clock;
const cls = () => { const s = new Set(); return { add: (c) => s.add(c), remove: (c) => s.delete(c), toggle: (c, on) => ((on ?? !s.has(c)) ? s.add(c) : s.delete(c)), contains: (c) => s.has(c) }; };
const el = () => { const kids = new Map(), on = {}; return { style: { setProperty: none }, dataset: {}, classList: cls(), children: [], isConnected: true, innerHTML: '', textContent: '', appendChild: none, append: none, prepend: none, after: none, insertBefore: none, setAttribute: none, remove() { this.isConnected = false; }, addEventListener: (k, f) => { on[k] = f; }, removeEventListener: none,
  click() { on.click({ stopPropagation: none, preventDefault: none }); }, querySelector(q) { if (!kids.has(q)) kids.set(q, el()); return kids.get(q); }, querySelectorAll: () => [], getBoundingClientRect: () => ({ width: 800, height: 360, left: 0, top: 0, right: 0, bottom: 0 }),
  getContext: () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 1 }) : () => ({ addColorStop: none })), set: (t, k, v) => ((t[k] = v), true) }) }; };
const G = globalThis; G.self = G; G.window = G; G.addEventListener = none; G.removeEventListener = none; G.innerWidth = 800; G.innerHeight = 360; G.matchMedia = () => ({ matches: false, addEventListener: none });
const made = []; G.document = { createElement: () => { const e = el(); made.push(e); return e; }, createElementNS: el, getElementById: () => null, addEventListener: none, querySelector: () => null, querySelectorAll: () => [], body: el(), head: el(), documentElement: el() };
G.location = { search: '', href: 'http://x/', hostname: 'x' }; G.localStorage = { getItem: () => null, setItem: none, removeItem: none }; G.requestAnimationFrame ??= () => 0;

async function code(cut) {
  const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'hour_')), out = path.join(dir, 'o.mjs'), done = new Set();
  await build({ stdin: { resolveDir: HERE, contents: `export * as THREE from 'three'; export { Game } from './src/game/game.js'; export { Hud } from './src/game/hud.js'; export { MissionRunner, Bus, textOf } from './src/game/mission.js'; export { comesUp } from './src/game/comes_up.js'; export { InArms, broughtBy, thingOf } from './src/game/in_arms.js';
    export { OneText } from './src/game/one_text.js'; export { GoalCard } from './src/ui/goal_card.js'; export { PauseMap, nameSpot } from './src/ui/map.js'; export { Patra } from './src/ui/patra.js'; export { JobPost } from './src/game/jobpost.js'; export { say } from './src/game/goal_say.js';` },
    outfile: out, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], loader: { '.txt': 'text' }, logLevel: 'error',
    plugins: [{ name: 'cut', setup(b) { b.onLoad({ filter: /\.js$/ }, (a) => { const f = path.relative(SRC, a.path), mine = (cut || []).filter((c) => c[0] === f); if (!mine.length) return undefined; let s = fs.readFileSync(a.path, 'utf8'); for (const [, now, was] of mine) { if (s.split(now).length !== 2) throw new Error(`the repair is not once in ${f}: ${now}`); s = s.replace(now, () => was); done.add(now); } return { contents: s, loader: 'js' }; }); } }] });
  if (cut && done.size !== cut.length) throw new Error('a repair to take out was not met');
  const M = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true }); return M;
}
const V = (M) => (x = 0, y = 0, z = 0) => new M.THREE.Vector3(x, y, z);
const mission = (id) => JSON.parse(fs.readFileSync(path.join(MISSIONS, id + '.json'), 'utf8'));
// the page's own Game without a world: 1 km = 1000 m of frame 0, x east, z south
function game(M, more = {}) {
  const v = V(M), g = Object.create(M.Game.prototype), ui = { mode: 'play', waypoint: null }; return Object.assign(g, { hero: v(), state: { pos: v(), yaw: 0, camYaw: 0 }, c: { heroControls: { c: { ui }, mount: {}, moves: {}, melee: { foes: () => [] } }, hero: { obj: new M.THREE.Group(), rig: null } }, root: new M.THREE.Group(), npcs: new Map(), props: new Map(), locs: new Map(), items: new Map(), flags: new Map(), markers: new Map(), simT: 0, cine: null,
    heroF0() { return this.hero.clone(); }, f0ToKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }), kmToF0: (k) => v(k.x * 1000, 0, -k.y * 1000), onGround: (p) => p, free: (p) => p, sceneOf: (p) => p, location: (id) => (id === 'loc_school_range' ? { x: -0.09, y: -0.02 } : id === 'loc_a' ? { x: 0.093, y: 0 } : null), blipPos: (b) => b.pos, world: { heightAt: () => 0 },
    hub: { world: { playerPosition() { return g.f0ToKm(g.hero); } }, log: none, lookup: () => null, missionLog: { passed: new Set() } }, ...more }, );
}
const hudOf = (M, o = {}) => Object.assign(Object.create(M.Hud.prototype), { lang: 'en', blips: new Map(), render: {}, nextBox: el(), archBox: el(), reticle: el(), feed: el(), hintBox: el(), chapterBox: el(), teaserBox: el(), top: el(), objBox: el(), card: el() }, o);

const CHECKS = {
  // ---- 1: the servant 21 m off
  SERVANT: { what: 'who has a question for the hero walks up to him first, and asks anyway when he cannot come', cut: [['game/mission.js', ' || this.walksUp()) return;', ') return;']],
    async run(M) {
      const v = V(M), ask = (stuck) => {
        const def = mission('ch01_school_of_arms'), g = game(M), bus = new M.Bus(), n = { id: 'n', npcId: 'npc_x_kaurava_retainer', pos: v(21, 0, 0), task: null, home: v(21, 0, 0) }; g.npcs.set('n', n);
        const hub = { bus, flags: new Map(), hud: new Proxy({}, { get: () => none }), log: none, lookup: () => null, progress: { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, kingsMen: 0 }, clock: { hour: 9, day: 1, setHour: none }, inventory: { count: () => 1, give: none, take: none, nishka: () => 9, addNishka: none },
          world: { heroId: 'p_sainik', playerPosition: () => g.f0ToKm(g.hero), resolveLocation: () => ({ x: 0, y: 0 }), position: (id) => (id === 'npc_x_kaurava_retainer' ? g.f0ToKm(n.pos) : null), spawnProp: () => 'p', despawn: none },
          npcs: { spawn: () => 'n', setTask: none, position: (id) => (id === 'n' ? g.f0ToKm(n.pos) : null), isDead: () => false, isDown: () => false, wasHurtByPlayer: () => false, exists: () => true, despawn: none, comesUp: () => M.comesUp(g, n) } };
        const s = def.stages.find((x) => x.id === 'report'), d2 = { ...def, start_stage: 'report', global_fail: [], stages: [{ ...s, objectives: s.objectives.filter((o) => o.type === 'choose') }, ...def.stages.filter((x) => x.id !== 'report')] };
        let at = null, t = 0; bus.on('DialogueStarted', () => { if (at === null) at = { t, m: n.pos.distanceTo(g.hero) }; }); const R = new M.MissionRunner(hub, { [def.id]: d2 }); R.start(def.id);
        for (; t < 25 && !at; t += 0.1) { g.simT += 0.1; R.tick(0.1); if (n.task === 'walk_to' && !stuck) { const to = g.kmToF0({ x: n.taskArgs.x_km, y: n.taskArgs.y_km }), way = to.sub(n.pos), m = way.length(); if (m <= (n.taskArgs.near || 1)) n.task = null; else n.pos.addScaledVector(way.normalize(), Math.min(m, 0.1 * (n.taskArgs.run ? 3.6 : 1.35))); } }
        return at; };
      const came = ask(false), stuck = ask(true); return [!!came && came.m < 4 && came.t < 12 && !!stuck && stuck.t > 10 && stuck.t < 17, `he asks from ${came && came.m.toFixed(1)} m after ${came && came.t.toFixed(1)} s; held back, after ${stuck && stuck.t.toFixed(1)} s`]; } },
  // ---- 2: the goal says the deed
  ANSWER: { what: 'every goal of chapters 1 to 3 that waits for an answer says the deed', data: true,
    async run(M, old) {
      const deed = /^(Answer|Tell|Decide|Let|Talk|Ask|Choose)\b|Stay or go|Talk to them/, all = [['old', { en: 'A servant asks what Drona said' }]].slice(old ? 0 : 1);
      for (const f of fs.readdirSync(MISSIONS).filter((x) => /^ch0[123]/.test(x))) for (const s of mission(f.slice(0, -5)).stages) for (const o of s.objectives) if (o.type === 'choose') all.push([f, o.hud]);
      const no = all.filter(([, h]) => !deed.test(h.en)); return [all.length >= 17 && !no.length, `${all.length} goals${no.length ? ', no deed: ' + no.map(([f, h]) => f + ' ' + h.en).join('; ') : ''}`]; } },
  // ---- 3: 123 m to report and 115 m back, after a saved game went on
  MASTER: { what: 'the armoury master is at the range to be reported to, also when a saved game goes on at the shooting', cut: [['game/game.js', "const AT_RANGE = new Set(['set_target', 'practice', 'the_test', 'report']);", "const AT_RANGE = new Set(['set_target']);"]],
    async run(M) {
      const v = V(M), out = []; for (const stage of ['set_target', 'practice', 'report']) {
        const heard = {}, m = { id: 'm', pos: v(26, 0, -16), home: v(26, 0, -16) }, g = game(M, { def: mission('ch01_school_of_arms'), hud: new Proxy({}, { get: () => none }), bus: { on: (k, f) => { (heard[k] = heard[k] || []).push(f); } }, placeNpc: (n, p) => n.pos.copy(p), runner: { ctx: null } });
        g.hero.copy(v(-90, 0, 20)); g.npcs.set(g.def.giver.npc, m); try { g.listen(); } catch { /* the rest of the page is not here */ } for (const f of heard.StageStarted || []) f({ stageId: stage }); out.push(m.pos.distanceTo(v(-90, 0, 20))); }
      return [out.every((d) => d < 15), `from the shooting line: ${out.map((d) => Math.round(d) + ' m').join(', ')}`]; } },
  // ---- 4: Hits 5 / 3
  HITS: { what: 'the count of hits never passes the number asked', cut: [['game/hud.js', 'Math.min(info.hits, info.need)', 'info.hits']],
    async run(M) { const h = hudOf(M), said = []; for (let i = 0; i <= 5; i++) { h.archery({ total: 5, left: 5 - i, hits: i, need: 3 }); said.push((h.archBox.innerHTML.match(/<b>(\d+) \/ (\d+)<\/b>/) || []).slice(1).join('/')); } return [said.join() === '0/3,1/3,2/3,3/3,3/3,3/3', said.join(' ')]; } },
  // ---- 5: the wooden bird
  BIRD: { what: 'the wooden bird is where his hand is, standing, walking and creeping', cut: [['game/in_arms.js', 'this.tidy(dt); toHand(g);', 'this.tidy(dt);']],
    async run(M) {
      const T = M.THREE, g = game(M, { hud: hudOf(M, { carryBox: el(), item: (x) => x, t: (x) => x }), bus: { on: none }, runner: {} }), obj = g.c.hero.obj, hand = new T.Bone(), far = []; obj.position.set(40, 2, 9); obj.rotation.y = 1.1; obj.add(hand); g.c.hero.rig = { bones: { 'DEF-hand.R': hand } };
      g.items.set('item_wooden_bird', 1); hand.position.set(0.3, 0.8, 0.1); g.onItems(); const A = Object.assign(Object.create(M.InArms.prototype), { g, sys: {}, left: [], want: () => null });
      for (const p of [[0.3, 0.8, 0.1], [0.35, 0.95, 0.4], [0.2, 0.45, 0.5]]) { hand.position.set(...p); A.update(0.1); obj.updateMatrixWorld(true); far.push(g.held.getWorldPosition(V(M)()).distanceTo(hand.getWorldPosition(V(M)()))); }
      return [far.every((d) => d < 0.02), `from his hand: ${far.map((d) => d.toFixed(2) + ' m').join(', ')}`]; } },
  CARRIED: { what: 'Drona\'s water pot and the measuring cord are in his arms on the way', cut: [['game/in_arms.js', "if (d && d.type === 'follow' && typeof P(d, 'item') === 'string') return P(d, 'item');", '']],
    async run(M) { const out = []; for (const [id, goal] of [['ch01_ekalavya', 'walk_before'], ['ch01_raising_the_arena', 'hold_cord'], ['ch01_school_of_arms', 'deliver_bows']]) { const d = mission(id).stages.flatMap((s) => s.objectives).find((o) => o.id === goal), n = M.broughtBy(d); out.push(`${goal}: ${n && M.thingOf(n)}`); } return [out.join() === 'walk_before: brass,hold_cord: rope,deliver_bows: null', out.join(', ') + ' (the bows are drawn by game.js)']; } },
  // ---- 6: two practice bows
  BOWS: { what: 'one practice bow is left after the mission, not two', data: true, async run(M, old) { const d = mission('ch01_school_of_arms'), all = JSON.stringify(d.stages).split('"do":"give_item","item":"item_practice_bow"').length - 1 + (d.rewards.items || []).concat(old ? ['item_practice_bow'] : []).filter((x) => x === 'item_practice_bow').length; return [all === 1, `${all} given`]; } },
  // ---- 9: the next mission's line stood beside the lent horse and beside the card that says the same (a look's stronger rule had won)
  ALONE: { what: 'the next mission\'s line, its how and its pin hide while the horse waits and while a card says the same', data: true, async run(M, old) { let css = fs.readFileSync(path.join(SRC, 'ui/goal_card.js'), 'utf8'); if (old) css = css.replace(/^body\.one-text .*$/m, '');
    const r = css.match(/^body\.one-text .*display: none; }$/m), R = r ? r[0] : ''; return [/one-text #game-ui :is\(\.g-next\.gg\.on, \.gg-how\)/.test(R) && /\.nx:not\(\.out\)\) #game-ui :is\(\.g-next\.gg\.on/.test(R) && /g-chapter\.on\) \.gg-pin/.test(R), R ? 'rule is there' : 'no rule']; } },
  // ---- 7: Ask Kshema
  KSHEMA: { what: '"Ask Kshema" says who that is till he has been met', cut: [['ui/patra.js', "sub: who || this.w('c_help_sub') }", "sub: this.w('c_help_sub') }"]],
    async run(M) { const g = game(M, { progress: { chapter: 1 } }), p = Object.assign(Object.create(M.Patra.prototype), { h: { mount: {}, c: {} } }); Object.defineProperty(p, 'g', { value: g }); p.lang = () => 'en';
      const line = () => p.contacts().find((x) => x.id === 'help').sub, before = line(); g.hub.missionLog.passed.add('ch01_ekalavya'); const after = line(); return [/friend/i.test(before) && !/friend/i.test(after), `before: "${before}", after: "${after}"`]; } },
  // ---- 8: the marked job
  MARK: { what: 'what the player marked leads the top line, the goal card and the arrow; without a mark the story does', cut: [['game/game.js', '    const mk = this.ownMark();', '    const mk = null;'], ['ui/goal_card.js', 'const mk = g.ownMark && g.ownMark();', 'const mk = null;']],
    async run(M) {
      const def = { id: 'm2', chapter: 1, title: { en: 'The Dog and the Archer' }, giver: { location: 'loc_a', blip: { letter: 'A' } } }, hud = hudOf(M, { dharma: none }), said = [], g = game(M, { hud, triggers: {}, runner: { busy: false, tracker: { active: [] } }, progress: { dharma: 0 }, campaign: { next: () => ({ id: 'm2', letter: 'A' }), defs: new Map([['m2', def]]) } }), ui = g.c.heroControls.c.ui; hud.setNext = (t) => { hud.said = t; if (t) hud.nextBox.classList.add('on'); }; hud.nextDistance = (m) => { hud.far = m; };
      const card = Object.assign(Object.create(M.GoalCard.prototype), { g, h: g.c.heroControls, pin: {} }), look = () => { g.nextT = 5; try { g.updateStoryHud(); } catch (e) { return 'threw ' + e.message; } const n = card.n = card.now(), at = n && card.place(n); return `${String(hud.said).replace(/^Next: /, '')} ${Math.round(hud.far)} | ${n && n.kind} ${n && n.title} ${at && Math.round(at.m)}${n && card.marks({ kind: 'waypoint' }) ? ' pin' : ''}`; };
      said.push(look()); const J = Object.assign(Object.create(M.JobPost.prototype), { g, log: [], w: () => '', close: none }); ui.setWaypoint = (km) => { ui.waypoint = km; }; hud.toast = none; J.pick({ id: 'j', title: 'Archery contest', km: { x: 0, y: 0.4 } }); said.push(look()); ui.waypoint = { x: -0.25, y: 0 }; said.push(look()); ui.waypoint = null; said.push(look());
      const story = 'The Dog and the Archer 93 | next The Dog and the Archer 93'; return [said[0] === story && said[1] === 'Archery contest 400 | mark Archery contest 400 pin' && said[2] === 'Your mark 250 | mark Your mark 250 pin' && said[3] === story, said.join('  //  ')]; } },
  // ---- 9: the notes of the first free minutes
  NOTES: { what: 'the first free minutes: the next mission first, one note at a time, a rest between two', cut: [['game/one_text.js', 'const E = this.early(), P', 'const E = false, P'], ['game/one_text.js', 'const o = this.g.opening, E = this.early()', 'const o = this.g.opening, E = false']],
    async run(M) {
      G.location.search = ''; const hud = hudOf(M), seen = []; let t = 0, left = 0; const line = el(); line.dataset = {}; hud.feed.querySelector = () => (left > 0 ? line : null); const show = (what, s) => { seen.push({ what, t }); left = s; };
      hud.consequence = (h, k, s) => show(h.replace(/<.*/, ''), s); hud.teaser = () => show('next mission', 7);
      const g = game(M, { hud, bus: { on: none }, params: new Map([['next', '1'], ['title', '1']]), campaign: { live: { started: false } }, opening: { step: 'town' }, runner: { busy: false, dialogue: { current: null } } }); g.hub.missionLog.passed.add('ch01_school_of_arms'); const O = new M.OneText(g); O.off = false;
      hud.consequence('+5 Dharma', 'good', 5, 'dharma'); hud.consequence('Respect +1', 'info up', 5, 'st:a'); hud.consequence('Level 2', 'info', 5, 'level'); hud.teaser({}); hud.consequence('Kirti 7%', 'info', 5, 'kirti'); O.tick(0.1); g.opening.step = 'done';
      hud.consequence('Rumour', 'info', 8); for (; t < 110; t += 0.1) { left -= 0.1; if (Math.abs(t - 9) < 0.05) hud.consequence('Work', 'info', 9); if (Math.abs(t - 30) < 0.05) hud.consequence('Help near', 'event_blue', 8); O.tick(0.1); }
      const rest = seen.slice(1).map((x, i) => x.t - seen[i].t); return [seen[0].what === 'next mission' && Math.min(...rest) >= 13 && !seen.some((x) => /Respect|Level|Kirti/.test(x.what)) && ['Rumour', 'Work', 'Help near', '+5 Dharma'].every((w) => seen.some((x) => x.what === w)), seen.map((x) => `${x.t.toFixed(0)} s ${x.what}`).join(', ')]; } },
  // ---- 10: the map
  RIDE: { what: 'a ride from the map\'s card asks once, the second tap goes', cut: [['ui/map.js', "if (!ride.dataset.sure) {", 'if (false) {']],
    async run(M) { let went = 0; const t = { id: 'x', x: 5, y: 5, kind: 'town' }, me = { x: 1, y: 1 }, E = { found: new Set(['x']), seenAt: () => true, travelPlaces: () => [t, { x: 1, y: 1, size: 1 }], rideMinutes: () => 5, canTravel: () => ({ ok: true }), travel: () => { went++; } }, m = Object.assign(Object.create(M.PauseMap.prototype), { ml: { land: { explore: E, spec: { settlements: [{ id: 'g', name: 'G', kind: 'town', x: 1, y: 1.45, walled: true, wallS: 0.4 }], pois: [] } }, nameOf: () => ['X', ''] }, host: el(), o: { lang: () => 'en', player: () => me, t: (k) => k, onWaypoint: none } });
      m.card(t, 10, 10); const b = m.cardEl.querySelector('[data-ui=map_ride]'); b.click(); const one = went, says = b.textContent; b.click(); return [one === 0 && went === 1 && says === 'go_sure', `after one tap ${one} rides ("${says}"), after two ${went}`]; } },
  BUTTON: { what: 'the button "Go there" asks once, the second tap goes', cut: [['game/game.js', 'if (!(now < (this.goSure || 0))) {', 'if (false) {']],
    async run(M) { let went = 0; const g = game(M, { hud: hudOf(M, { toast: none, t: (k) => k }), triggers: {}, droppedNear: () => null, nearestTalkable: () => null, travelNow: () => ({}), travel: () => { went++; return true; } }), n = []; for (const s of [0, 1000, 60000, 6000, 1000]) { clock += s; g.interact(); n.push(went); } return [n.join() === '0,1,1,1,2', `rides after each tap: ${n.join(' ')} (the third and the fourth are far apart)`]; } },
  NAMES: { what: 'the name of a town of the land stands where no icon lies on it', cut: [['ui/map.js', 'if (n < bn) { bn = n; best = [x + dx, y + dy]; } if (!n) break;', 'if (!best) best = [x + dx, y + dy];']],
    async run(M) { let n = 0, over = 0, moved = 0; const hw = 44, top = 10, low = 21; for (let a = 0; a < 12; a++) for (const r of [18, 26, 34, 44]) { const at = [300, 200], o = { x: 300 + Math.cos(a / 6 * Math.PI) * r, y: 200 + Math.sin(a / 6 * Math.PI) * r, r: 12 }, marks = [{ x: 300, y: 200, r: 12 }, o], [x, y] = M.nameSpot(at, 34, hw, top, low, marks); n++; if (y !== 166) moved++; if (marks.some((q) => q.x + q.r > x - hw && q.x - q.r < x + hw && q.y + q.r > y - top && q.y - q.r < y + low)) over++; }
      return [over === 0 && moved > 5 && moved < n, `${n} places of an icon next door: on the name ${over} times, the name went aside ${moved} times`]; } },
  // ---- 11: K, S, N, T
  LETTERS: { what: 'the job board says in words whose work the letters are', cut: [['game/jobpost.js', "${esc(this.w('h_' + h))} <u>", '<u>']],
    async run(M) { const B = { el: el(), all: [], at: 0, page: [] }, J = Object.assign(Object.create(M.JobPost.prototype), { board: B, g: { flags: new Map(), hud: { lang: 'en' } }, tokens: () => ({ kuru: 1, suta: 0, nishada: 0, temple: 0 }) }), rows = []; for (const lang of ['en', 'hi']) { J.g.hud.lang = lang; J.render(); const row = B.el.innerHTML.split('jp-tok')[1].split('jp-list')[0].replace(/title="[^"]*"/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '); rows.push(row); }
      return [['Kuru court', 'Sutas', 'Nishadas', 'Temple'].every((x) => rows[0].includes(x)) && ['कुरु सभा', 'सूत', 'निषाद', 'मंदिर'].every((x) => rows[1].includes(x)), rows.join(' // ').slice(0, 200)]; } },
  // ---- 13: beams in the title
  BEAMS: { what: 'no beam of light in the title and the opening pictures, and it is back in play', cut: [['game/game.js', '(ui && NO_MARKS.has(ui.mode))', 'false']],
    async run(M) { const g = game(M, { hud: { blips: new Map([['o', { kind: 'giver', pos: { x: 0.02, y: 0 }, radius: 3 }]]) }, campaign: null }), ui = g.c.heroControls.c.ui, on = {}; for (const m of ['play', 'title', 'menu', 'who', 'intro', 'play']) { ui.mode = m; g.updateMarkers(1); on[m] = [...g.markers.values()].some((x) => x.visible); }
      return [on.play && !on.title && !on.menu && !on.who && !on.intro, JSON.stringify(on)]; } },
};

const only = process.env.ONLY ? process.env.ONLY.split(',') : null; let bad = 0; const now = await code(null);
const run = async (C, M, old) => { try { return await C.run(M, old); } catch (e) { return [false, 'threw: ' + e.stack.split('\n').slice(0, 2).join(' ')]; } };
for (const [k, C] of Object.entries(CHECKS)) {
  if (only && !only.includes(k)) continue; const [ok, d] = await run(C, now, false); if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${k}: ${C.what}  (${d})`);
  if (process.env.PROVE === '0') continue; const [was, e] = await run(C, C.data ? now : await code(C.cut), true); const thrown = String(e).startsWith('threw'); if (was || thrown) bad++; console.log(`${was || thrown ? 'FAIL' : '     ok'} without the repair it fails  (${e})`);
}
console.log(bad ? `${bad} FAILED` : 'all as it should be'); process.exit(bad ? 1 : 0);
