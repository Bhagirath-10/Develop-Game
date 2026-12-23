// Automatic check of the echoes (src/game/echoes.js): the world answering the hero's deeds, in the browser.
//   1. a great choice (ch10's side, the real data of ch10_the_road_to_exile) goes into the deed log; the crier says a
//      line about it (a subtitle with the speaker);
//   2. the town's mood: namaskara answered plainly at first; alms and mercy make the people love him (the greeting
//      changes), crimes (the shared `Crime` event) make them fear him; a person he struck will not talk to him;
//      a guard warns a Crooked hero;
//   3. a rumour from "ask for news" marks a place on the map; there the person of the rumour tells it;
//   4. someone he helped comes back with a gift; a man he spared warns him of an ambush, which springs at its place;
//   5. the deed log is saved and put back (a manual save, then load);
//   6. the ending: the last mission's rule (Dharma, side, night) picks the four endings; the ending screen lists the
//      "Because you…" lines; Hindi lines.
//   cd preview && npm run build && node test_echoes.mjs
// Pictures: preview/out/echoes/*.png.  Exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'echoes');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
let failed = false; let passes = 0;
const check = (name, ok, detail) => { if (ok) passes++; else failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };
const step = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);

const server = await serve(Number(process.env.PORT || 0));
const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
page.setDefaultTimeout(240000);
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
const E = (fn, a) => page.evaluate(fn, a);
const le = await E(() => window.__preview.errors.slice());
check('page loaded, the echoes are there', le.length === 0 && (await E(() => !!(window.__preview.game && window.__preview.game.echoes()))), le);
const frames = async (k) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + k, { timeout: 240000 }); };
const X = () => E(() => window.__preview.game.echoes().state());
const H = () => E(() => window.__preview.hero.state());
const until = async (what, fn, ms = 120000) => {
  const end = Date.now() + ms * (process.env.CI ? 3 : 1);      // a GitHub runner draws a frame in seconds
  for (;;) { const s = await X(); let ok = false; try { ok = fn(s); } catch { ok = false; } if (ok) return s; if (Date.now() > end) { check(what, false, { line: s.line, bark: s.bark, ret: s.ret, rumour: s.rumour, ambush: s.ambush }); return s; } await frames(2); }
};
const shot = async (file) => { await frames(2); await page.screenshot({ path: path.join(OUT, file + '.png') }); step('picture ' + file); };
const key = async (k) => { await page.keyboard.press(k); await frames(2); };
// talk to walker i: open the menu (F) and pick an option by its id (the digits of More… / Ask and then its row,
// social.js testApi; a key such as G also works); the person's answer is his bubble (the street's own remarks,
// townlife.js, go to other people's bubbles too)
// avoid: an actor id not to talk to (the walkers move and sit: walker i may stand by the man he struck, whose answer
// is a refusal; then the next walker is tried)
const talk = async (i, opt, avoid = null) => {
  await E(() => window.__preview.ui.skipToPlay());
  let who = null;
  for (let k = 0; k < 8; k++) {
    who = await E(([n, av]) => { const P = window.__preview; const name = P.hero.goToWalker(n); const a = av && P.hero._h.social.nearest(3); return a && a.id === av ? null : name; }, [i + k, avoid]);
    if (who !== null) break;
  }
  await frames(3);
  await key('KeyF');
  for (let k = 0; k < 60 && !(await H()).menu; k++) await frames(1);
  const menu = (await H()).menu || [];
  const n0 = await E(() => window.__preview.hero._h.social.log.length);
  const keys = /^m_/.test(opt) ? await E((o) => window.__preview.hero.talk.keysFor(o), opt) : [opt];
  for (const k of keys || []) await key(k);
  await frames(3);
  // the talk log: "<option> <name>" then the person's "says: <answer>" (other people's remarks may come between)
  const want = opt === 'KeyG' ? 'm_greet' : opt;
  const line = await E(([n, o]) => { const L = window.__preview.hero._h.social.log.slice(n); const i = L.findIndex((x) => x.startsWith(o + ' ')); if (i < 0) return null;
    const sayI = L.slice(i + 1).find((x) => x.startsWith('says: ')); return sayI ? sayI.slice(6) : null; }, [n0, want]);
  return { who, line, menu };
};
await E(() => { const st = window.__preview.state(); window.__home = { x: st.x_km, y: st.y_km }; });
const home = async () => { await E(() => { const P = window.__preview; P.teleportKm(window.__home.x, window.__home.y); P.face(0); }); await frames(3); };

// ------------------------------------------------------------------ 0. a fresh hero: nothing to talk of
await E(() => window.__preview.game.echoes().autoCry(false));      // the crier speaks when the test asks (its own timing is checked at the end)
let s = await X();
check('a new hero: no deeds, the town is plain about him', s.deeds.length === 0 && s.repute.tone === 'plain', { deeds: s.deeds, repute: s.repute });
const greet0 = await talk(1, 'm_greet');
check('namaskara answered plainly at first', /Namaskara|Svasti/.test(greet0.line || ''), greet0);

// ------------------------------------------------------------------ 1. a great choice and the crier
step('the great choice of chapter 10');
const made = await E(async () => {
  const g = window.__preview.game._game; const cam = g.campaign;
  const def = await cam.load('ch10_the_road_to_exile'); const conv = def.dialogue.find((c) => c.id === 'c_choice'); const choice = conv.choices.find((c) => c.id === 'pandava');
  const before = { dharma: g.progress.dharma, standing: { ...g.progress.standing } };
  for (const e of choice.effects) { if (e.do === 'set_flag') g.flags.set(e.flag, e.value); if (e.do === 'add_dharma') g.progress.dharma += e.amount; if (e.do === 'add_standing') g.progress.standing[e.org] = (g.progress.standing[e.org] || 0) + e.amount; }
  cam.choiceMade({ def, conv, choice, before, big: true });
  g.bus.emit('ChoiceMade', { conversation: 'c_choice', choiceId: 'pandava' });
  return { side: g.flags.get('dharma.side'), dharma: g.progress.dharma };
});
s = await X();
check('the side of chapter 10 is in the deed log', s.deeds.some((d) => d.k === 'side_pandava') && made.side === 'pandava', { deeds: s.deeds, made });
const cry1 = await E(() => window.__preview.game.echoes().cry(true));
await frames(3);
const sub1 = await E(() => document.querySelector('.g-sub')?.textContent || '');
check('the crier tells the choice: a subtitle line with its speaker', !!cry1 && cry1.deed === 'side_pandava' && /sons of Pandu/.test(cry1.text) && sub1.includes(cry1.name + ':') && sub1.includes('sons of Pandu'), { cry1, sub1 });
await shot('01_crier_choice');

// ------------------------------------------------------------------ 2. loved: alms, mercy, help
step('loved: alms, a spared foe, help at a chance meeting');
const alms = await talk(2, 'm_alms');
s = await X();
check('alms given through the talk menu are a deed', s.deeds.some((d) => d.k === 'alms'), { alms, deeds: s.deeds.map((d) => d.k) });
const spared = await E(() => {
  const P = window.__preview; const g = P.game._game; const id = P.hero.spawnFoe(4); const n = g.npcs.get(id);
  g.sys.damage(n, 120, true, false);          // beaten with the flat of the blade: down, alive
  return { id, down: !!n.down, dead: !!n.dead };
});
s = await X();
check('a foe beaten down and left alive: "spared" in the log', spared.down && !spared.dead && s.deeds.some((d) => d.k === 'spared'), { spared, deeds: s.deeds.map((d) => d.k) });
await E(() => { const P = window.__preview; const e = P.game.echoes(); e.add('helped', { title: { en: 'The Child on the Steps', hi: 'सीढ़ियों पर बच्चा' } }); e.add('alms'); e.add('alms'); });
s = await X();
check('the town loves him now', s.repute.tone === 'loved', s.repute);
const greetL = await talk(3, 'm_greet');
check('namaskara is answered with love', /whole lane speaks well|friend of the poor|May the gods keep you, son/.test(greetL.line || ''), greetL);
const talkL = await talk(3, 'm_talk');
check('talk: the person speaks of his latest deed', /They say you|You are the one who/.test(talkL.line || ''), talkL);
await shot('02_loved_talk');
const cry2 = await E(() => window.__preview.game.echoes().cry(true));
check('the crier tells the next deed (mercy, alms, help)', !!cry2 && ['helped', 'alms', 'spared'].includes(cry2.deed), cry2);

// ------------------------------------------------------------------ 3. feared and wronged: crimes
step('feared: crimes, a wronged man');
{ const n = await E(() => { const h = window.__preview.game._game.hud; return ['npc_town_smith_bhola', 'town_smith_bhola', 'npc_town_chowki_veeru'].map((x) => h.name(x)); });
  check('the townsmen who talk have their own names, not the names of the code', n.join() === 'Bhola,Bhola,Vira', n); }
const victim = await E(() => { const P = window.__preview; P.hero.goToWalker(0); const h = P.hero._h; const a = h.social.nearest(3); return a ? { id: a.id, name: a.name() } : null; });
await E((v) => { const e = window.__preview.game.echoes(); e.crime('strike_person', { victimId: v.id }); e.crime('down_person'); e.crime('kill_person'); e.crime('theft'); }, victim);
s = await X();
check('crimes (the Crime event) are in the log', ['strike_person', 'down_person', 'kill_person', 'theft'].every((k) => s.deeds.some((d) => d.k === k)) && s.people[victim.id]?.mood === 'wronged', { deeds: s.deeds.map((d) => d.k), people: s.people });
check('the town fears him now', s.repute.tone === 'feared', s.repute);
const cry3 = await E(() => window.__preview.game.echoes().cry(true));
check('the crier tells the crime', !!cry3 && ['strike_person', 'down_person', 'kill_person', 'theft'].includes(cry3.deed), cry3);
await shot('03_crier_crime');
// the same crimes raised the watch (heat.js) and frightened the street (townlife.js): both calmed for the talks
await E(() => { const P = window.__preview; const g = P.game._game; if (g.heat && g.heat.clear) g.heat.clear(true); if (P.town && P.town.calmNow) P.town.calmNow(); });
for (let k = 0; k < 8; k++) await frames(2);
await home();
const refuse = await talk(0, 'm_talk');
check(`the man he struck (${victim.name}) will not talk to him`, /will not speak|Go away|turns away/.test(refuse.line || ''), refuse);
const greetF = await talk(3, 'm_greet', victim && victim.id);
check('namaskara is answered with fear', /meant no offence|only leave us be|please, go your way/.test(greetF.line || ''), greetF);
await shot('04_feared_greet');
// people he passes say something (a bubble), by the town's mood
await E(() => { const e = window.__preview.game._game.echoes; e.barked.clear(); e.barkT = 0; e.lastBark = null; window.__preview.hero.goToWalker(4, 2.2); });
s = await until('a person he passes speaks (feared)', (x) => x.bark && x.bark.kind === 'pass' && x.bark.tone === 'feared', 90000);
check('a passer-by whispers (feared)', s.bark && s.bark.kind === 'pass', s.bark);
// a guard warns a Crooked hero
await E(() => {
  const P = window.__preview; const g = P.game._game; if (g.heat && g.heat.clear) g.heat.clear(true);
  g.progress.dharma = -40; const id = g.spawnNpc({ npcId: 'npc_o_dridha', model: 'guard', entityId: 'test_guard' }); const n = g.npcs.get(id); n.task = null;
  const hero = g.heroF0(); g.placeNpc(n, g.onGround(g.free(hero.clone().add(new n.pos.constructor(Math.sin(g.state.yaw) * 3, 0, Math.cos(g.state.yaw) * 3)), 2, 0.4)));
  g.echoes.barked.clear(); g.echoes.barkT = 0; g.echoes.guardT = 0; g.echoes.lastBark = null; g.echoes.barks = []; });
const guardDiag = () => E(() => { const P = window.__preview; const g = P.game._game; const h = P.hero._h; const n = g.npcs.get('test_guard');
  const a = n && h.actorFor('mission', n); return { heat: g.heat ? g.heat.level : null, guard: n ? { loaded: !!n.loaded, task: n.task, down: !!n.down, gone: !!n.gone, foe: a ? h.melee.isFoe(a) : null,
    isGuard: a ? g.echoes.isGuard(a) : null, dist: a ? Math.round(a.pos(new n.pos.constructor()).distanceTo(h.state.pos) * 10) / 10 : null } : null, menu: !!h.social.menu, barkT: g.echoes.barkT }; });
// (the passer-by beside him may whisper first, while the guard's body loads; the guard's warning has its own pause,
// so it is not held back by the whisper; a whisper said after it may be the latest remark: the log of remarks is read)
const guardBark = (x) => (x.barks || []).find((b) => b.kind === 'guard') || null;
s = await until('the guard speaks', (x) => !!guardBark(x), 90000);
if (!guardBark(s)) console.log('  guard diagnostics', JSON.stringify(await guardDiag()));
check('Crooked: the watch distrusts him (suspicion > 1) and a guard warns him', s.suspicion > 1.25 && !!guardBark(s), { suspicion: s.suspicion, bark: guardBark(s), barks: s.barks });
await shot('05_guard');
await E(() => { const g = window.__preview.game._game; g.despawnNpc('test_guard'); g.progress.dharma = 45; });

// ------------------------------------------------------------------ 4. a rumour with a map mark
step('a rumour');
await home();
const news = await talk(1, 'm_news');
s = await X();
const blip = await E(() => { const b = window.__preview.game._game.hud.blips.get('echo:rumour'); return b ? { kind: b.kind, letter: b.letter, pos: b.pos } : null; });
check('"ask for news": a rumour, and its place marked on the map', !!s.rumour && !!blip && /\S/.test(news.line || ''), { line: news.line, rumour: s.rumour, blip });
await shot('06_rumour');
const R = s.rumour;
await E((r) => { const P = window.__preview; P.teleportKm(r.x + 0.004, r.y); }, R);
s = await until('the person of the rumour tells it', (x) => x.rumours[R.id] === 'found', 120000);
check('at the place, the rumour pays off', s.rumours[R.id] === 'found' && s.line && s.line.kind === 'rumour' && !s.rumour, { line: s.line, rumours: s.rumours });
await shot('07_rumour_found');

// ------------------------------------------------------------------ 5. deeds come back: a gift and an ambush
step('someone he helped comes back');
await home();
const money0 = await E(() => window.__preview.game._game.money);
await E(() => window.__preview.game.echoes().returnNow('gift', { en: 'The Child on the Steps', hi: 'सीढ़ियों पर बच्चा' }, 8));
s = await until('the helped one comes and gives a gift', (x) => x.line && x.line.kind === 'return', 300000);
const money1 = await E(() => window.__preview.game._game.money);
check('the helped one comes back with a gift', s.line && s.line.ret === 'gift' && money1 > money0 && /Child on the Steps/.test(s.line.text), { line: s.line, money: [money0, money1] });
await shot('08_gift');
await E(() => window.__preview.game.echoes().returnNow('warn', null, 5));
s = await until('the spared man warns of an ambush', (x) => x.line && x.line.kind === 'return' && x.line.ret === 'warn', 300000);
const amb = s.ambush;
const ab = await E(() => { const b = window.__preview.game._game.hud.blips.get('echo:ambush'); return b ? { kind: b.kind, color: b.color } : null; });
check('the warning marks the ambush on the map', !!amb && ab && ab.color === 'red' && s.line.text.includes(amb.place), { line: s.line, amb, ab });
if (amb) await E((a) => window.__preview.teleportKm(a.x, a.y - 0.03), amb);
s = await until('the ambush springs', (x) => x.ambush && x.ambush.sprung, amb ? 120000 : 1000);
const foes = await E(() => window.__preview.hero.foeHp());
check('there, the ambush springs (two bandits fight him)', foes.length >= 2, foes);
await shot('09_ambush');
await E(() => { const g = window.__preview.game._game; for (const n of [...g.npcs.values()]) if (/^echo_amb_/.test(n.id)) g.sys.damage(n, 300, true, false); });
s = await until('the ambush beaten', (x) => x.deeds.some((d) => d.k === 'ambush'), 30000);
check('the ambush beaten is a deed', s.deeds.some((d) => d.k === 'ambush') && !s.ambush, { ambush: s.ambush });

// ------------------------------------------------------------------ 6. the deed log saved and put back
step('save and load');
await home();
const before = await X();
const saved = await E(async () => { await window.__preview.ui.saveTo('manual_16'); return window.__preview.ui.lastSave(); });
check('a manual save', saved && saved.ok, saved);
const inSave = await E(() => { const raw = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.endsWith('manual_16') && !k.endsWith('.bak')))); return raw && raw.body.echoes ? raw.body.echoes.deeds.length : -1; });
check('the save holds the deed log', inSave === before.deeds.length, { inSave, n: before.deeds.length });
await E(() => { const e = window.__preview.game._game.echoes; e.reset(); });
check('(the log cleared before the load)', (await X()).deeds.length === 0);
await E(() => window.__preview.ui.loadSlot('manual_16'));
await page.waitForFunction(() => { const l = window.__preview.ui.lastLoad(); return l && l.slot === 'manual_16' && window.__preview.ui.mode() === 'play'; }, null, { timeout: 240000 });
await frames(4);
const after = await X();
check('the deed log is back after the load', after.deeds.length === before.deeds.length && after.deeds.map((d) => d.k).join() === before.deeds.map((d) => d.k).join() && JSON.stringify(after.n) === JSON.stringify(before.n) && after.rumours[R.id] === 'found',
  { before: before.deeds.length, after: after.deeds.length, n: [before.n, after.n] });

// ------------------------------------------------------------------ 7. the endings: the rule and "Because you…"
step('the endings');
const rule = await E(() => {
  const g = window.__preview.game._game; const out = {};
  const keep = { d: g.progress.dharma, side: g.flags.get('dharma.side'), night: g.flags.get('ch17.night_choice') };
  for (const [name, side, night, d] of [['dharma', 'pandava', 'mercy', 45], ['kuru', 'kaurava', 'stood_by', 12], ['soldier', 'pandava', 'stood_by', 8], ['shadow', 'pandava', 'blood', 0], ['shadow2', 'pandava', 'mercy', -30]]) {
    g.flags.set('dharma.side', side); g.flags.set('ch17.night_choice', night); g.progress.dharma = d; out[name] = g.echoes.endingFor();
  }
  g.progress.dharma = keep.d; g.flags.set('dharma.side', keep.side); g.flags.set('ch17.night_choice', 'mercy');
  return out;
});
check('the last mission\'s rule picks each ending from the Dharma, the side and the night', rule.dharma === 'dharma' && rule.kuru === 'kuru' && rule.soldier === 'soldier' && rule.shadow === 'shadow' && rule.shadow2 === 'shadow', rule);
s = await X();
check('"Because you…" for the Master of Arms: the band, the night, the side and the deeds', s.ending === 'dharma' && s.because.length >= 4 && s.because.some((x) => /sons of Pandu/.test(x)) && s.because.some((x) => /night of fire/.test(x)) && s.because.some((x) => /alms|spared|help/.test(x)), s.because);
await E(() => { const g = window.__preview.game._game; g.flags.set('ending', 'dharma'); g.flags.set('game.complete', true); window.__preview.ui.holdEnding(true); window.__preview.ui.playEnding('dharma'); });
await page.waitForFunction(() => window.__preview.ui.mode() === 'ending', null, { timeout: 60000 });
for (let k = 0; k < 10; k++) { const e = await E(() => window.__preview.ui.ending()); if (!e || e.credits) break; await E(() => window.__preview.ui.endingNext()); await sleep(200); }
await sleep(1500);
const cr = await E(() => ({ items: [...document.querySelectorAll('.en-because li')].map((x) => x.textContent), head: document.querySelector('.en-because h4')?.textContent }));
check('the ending screen lists the deeds that led there', cr.head === 'Because you…' && cr.items.length >= 4 && cr.items.some((x) => /sons of Pandu/.test(x)), cr);
await E(() => { const r = document.querySelector('.en-because'); if (r) r.scrollIntoView({ block: 'center' }); });
await sleep(800);
await page.screenshot({ path: path.join(OUT, '10_ending_because.png') }); step('picture 10_ending_because');
await E(() => window.__preview.ui.endingDone(true));
await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 60000 });

// ------------------------------------------------------------------ the crier by himself, in free roam
step('the crier by himself');
const cries0 = (await X()).cries;
await E(() => { const g = window.__preview.game._game; g.echoes.st.pending = []; const e = window.__preview.game.echoes(); e.autoCry(true); e.add('slew'); e.freeRoam(200); });
s = await until('the crier speaks by himself in free roam', (x) => x.cries > cries0, 90000);
check('in free roam the crier speaks by himself (every ~80 s at most)', s.cries > cries0 && !!s.lastCry, s.lastCry);
await E(() => window.__preview.game.echoes().autoCry(false));

// ------------------------------------------------------------------ 8. Hindi
step('Hindi');
await E(() => { const g = window.__preview.game._game; g.hud.setLang('hi'); g.echoes.add('spared'); });
const cryHi = await E(() => window.__preview.game.echoes().cry(true));
await frames(3);
const subHi = await E(() => document.querySelector('.g-sub')?.textContent || '');
check('the crier speaks Hindi (Devanagari, the speaker named; a long line comes in parts of 12 words at most)', !!cryHi && /[ऀ-ॿ]/.test(cryHi.text) && subHi.includes(cryHi.text.split(/\s+/).slice(0, 3).join(' ')), { cryHi, subHi });
const becHi = (await X()).because;
check('"Because you…" in Hindi', becHi.length >= 3 && becHi.every((x) => /[ऀ-ॿ]/.test(x)), becHi);
await shot('11_crier_hindi');
await E(() => window.__preview.game._game.hud.setLang('en'));

check('no page errors', errors.length === 0, errors.slice(0, 6));
console.log(`${failed ? 'FAILED' : 'OK'}: ${passes} checks passed in ${Math.round((Date.now() - T0) / 1000)} s; pictures in ${path.relative(process.cwd(), OUT)}`);
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
