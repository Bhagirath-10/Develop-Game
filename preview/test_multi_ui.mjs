// Playing together on small phones (docs/design/19-multiplayer.md): every screen, button and line of the Sabha at 640 x 360
// and 800 x 360, in English and Hindi.  One real page in a real room (server/sabha) with seven more players (plain
// connections with the longest names); the moments of a bout, a race, the riddles and the work are put to the page as the
// server's messages, so each can be measured: nothing off the screen, no word cut, nothing of the Sabha on a touch
// button, on the stick or on another box of the Sabha.
//   node preview/test_multi_ui.mjs     (after npm run build; SITE_DIR=<folder> for another built page)
// Pictures and report.json in preview/out/multi_ui/; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/sabha/server.js';
import { connect } from '../server/sabha/test/client.mjs';
import { loadVenues } from '../server/sabha/venues.js';
import { PROTO } from '../server/sabha/rules.js';
import { RIDDLES } from '../server/sabha/riddles.js';

const require = createRequire(import.meta.url);
let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'multi_ui');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { checks: [], errors: [], screens: [] }; let failed = false; const t0 = Date.now();
const check = (what, ok, d) => { report.checks.push({ name: what, ok: !!ok, detail: d }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 700) : ''}`); };

const server = await startServer({ port: 0, host: '127.0.0.1', siteDir: process.env.SITE_DIR || path.join(HERE, 'site'), dev: true });
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const page = await ctx.newPage(); page.setDefaultTimeout(300000);
page.on('pageerror', (e) => { report.errors.push(String(e)); console.log('PAGE ERROR ' + e); });
// the phone app's first start: the ground under the Sabha is still to download (src/ui/content.js); then the whole world
let part = true;
await page.route('**/assets/manifest.json*', async (r) => { const a = await r.fetch(), m = await a.json(); if (part) m.content = 'content.json'; else delete m.content; await r.fulfill({ response: a, json: m }); });
await page.route('**/assets/content.json*', (r) => r.fulfill({ json: { version: 1, packs: [{ id: 'world', bytes: 1, files: 1 }], rest: { 'assets/tiles/t_09_09/t_09_09_terrain.glb': 'world' } } }));
const load = async () => {
  await page.goto(`http://127.0.0.1:${server.port}/?q=phone&draw=demand`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && window.__preview.ready && window.__preview.ui.mode() === 'play', null, { timeout: 600000 });
};
await load();
{
  const r = await page.evaluate(() => window.__preview.sabha.enter('make', { name: 'Bala', kingdom: 'kuru', server: '' }));
  check('no room while the ground of the Sabha is still to download', !r.ok && r.why === 'world' && !(await page.evaluate(() => window.__preview.sabha.state().on)), r);
  for (const l of ['en', 'hi']) {
    await page.evaluate((x) => window.__preview.game.lang(x), l);
    await page.tap('.ui-pausebtn'); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause'); await page.tap('[data-ui="together"]'); await page.waitForSelector('.sb-p');
    await page.tap('[data-ui="sabha_make"]'); await sleep(400);
    const t = await page.evaluate(() => { const e = [...document.querySelectorAll('.sb-p *')].find((x) => !x.children.length && /still downloading|डाउनलोड हो रही/.test(x.textContent)); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { text: e.textContent, in: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth }; });
    await page.screenshot({ path: path.join(OUT, `wait_640_${l}.png`) }); check(`he reads why (${l})`, t && t.in, t);
    for (let i = 0; i < 8 && await page.evaluate(() => window.__preview.ui.mode()) !== 'play'; i++) { await page.keyboard.press('Escape'); await sleep(300); }
  }
  await page.evaluate(() => window.__preview.game.lang('en'));
}
part = false; await load();
await page.evaluate(() => { const g = window.__preview.game._game; try { g.runner.dialogue.stopAll(); if (g.runner.state === 'stage') g.runner.quit(); } catch { /* none */ } g.hud.failScreen(null); g.failInfo = null; });
console.log(`page ready in ${Math.round((Date.now() - t0) / 1000)} s`);
const E = (fn, a) => page.evaluate(fn, a);

// what is wrong with the screen now: boxes of the Sabha (and of the panel) against the edges, each other and the touch buttons
const measure = () => E(() => {
  const vis = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (s.visibility === 'hidden' || r.width < 2 || r.height < 2) return null; let o = 1; for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none') return null; o *= +c.opacity; } return o > 0.15 ? r : null; };
  const out = [], box = (sel, name) => [...document.querySelectorAll(sel)].map((e) => ({ e, r: vis(e), n: name || (e.dataset.ui || e.className) + ':' + (e.textContent || '').slice(0, 24) })).filter((x) => x.r);
  const hit = (a, b, m = 2) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
  const panel = box('.sb-p').length > 0;
  const mine = panel ? box('.sb-p button, .sb-p input, .sb-code, .sb-lab, .sb-h, .sb-note, .sb-pl') : box('.sb-chip, .sb-bar.on, .sb-acts .sb-btn, .sb-ask.on, .sb-riddle.on, .sb-judge.on, .sb-banner.on, .sb-tally.on, .sb-job');
  for (const x of mine) if (x.r.left < -1 || x.r.right > innerWidth + 1 || (!panel && (x.r.top < -1 || x.r.bottom > innerHeight + 1))) out.push('off the screen: ' + x.n);
  for (const x of panel ? box('.sb-p button, .sb-pl span, .sb-lab, .sb-h') : box('.sb-btn, .sb-t, .sb-hp span, .sb-rq, .sb-n, .sb-banner.on, .sb-ask-t, .sb-job, .sb-ty-t, .sb-ty-h div, .sb-ty-l .n, .sb-ty-l .p')) if (x.e.scrollWidth > x.e.clientWidth + 2 && getComputedStyle(x.e).display !== 'inline' && !x.e.matches('.sb-pl span, .sb-hp span')) out.push('words cut: ' + x.n);
  if (panel) { const b = box('.sb-p button, .sb-p input'); for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (!b[i].e.contains(b[j].e) && hit(b[i].r, b[j].r)) out.push(`over: ${b[i].n} / ${b[j].n}`); for (const x of b) if (x.r.height < 30) out.push('too small to touch: ' + x.n); return out; }
  const solid = mine.filter((x) => !x.e.matches('.sb-banner')); const riddle = solid.some((x) => x.e.matches('.sb-riddle'));
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) { const pair = [solid[i], solid[j]]; if (pair.some((x) => x.e.matches('.sb-riddle, .sb-tally')) && pair.some((x) => x.e.matches('.sb-chip, .sb-judge'))) continue; if (hit(solid[i].r, solid[j].r)) out.push(`over: ${solid[i].n} / ${solid[j].n}`); }
  if (!riddle) for (const t of box('.hc-btn.on, .ui-pausebtn, .g-btn, .g-stick, .hc-stick, #stick')) for (const x of solid) if (!x.e.contains(t.e) && hit(x.r, t.r, 4)) out.push(`on a touch control: ${x.n} / ${t.n}`);
  for (const x of box('.sb-btn')) if (x.r.height < 32) out.push('too small to touch: ' + x.n);
  return out;
});
const SIZES = [[640, 360], [800, 360]], LANGS = ['en', 'hi'];
async function shoot(n, l) {
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await E((x) => { const g = window.__preview.game._game, S = g.sabha; g.hud.setLang(x); S.actKey = null; S.drawAsk(); S.drawRiddle(); S.drawHud(); }, l);
    await E(() => window.__preview.draw(2)); await page.waitForFunction(() => window.__preview.drawLeft === 0); await sleep(300);
    const bad = await measure(), st = await E(() => ({ mode: window.__preview.ui.mode(), btns: document.querySelectorAll('#hero-ui .hc-btn.on').length }));
    if (st.mode !== 'play' || (!st.btns && !/riddle/.test(n))) bad.push('not in play: ' + JSON.stringify(st));
    const file = `${n}_${w}_${l}.png`; await page.screenshot({ path: path.join(OUT, file) }); report.screens.push({ file, bad });
    check(`${n} ${w}x${h} ${l}`, bad.length === 0, bad.length ? bad : undefined);
  }
}
const toPlay = async () => { for (let i = 0; i < 8 && await E(() => window.__preview.ui.mode()) !== 'play'; i++) { const r = await page.$('[data-ui="resume"]'); if (r && await r.isVisible()) await r.tap(); else await page.keyboard.press('Escape'); await sleep(300); } return E(() => window.__preview.ui.mode()); };
const put = (m) => E((x) => { const n = window.__preview.game._game.sabha.net; for (const y of [].concat(x)) n.message({ t: 'ev', ...y }); }, m);
const wipe = () => E(() => { const g = window.__preview.game._game, S = g.sabha; S.bout = null; S.race = null; S.arch = null; S.work = null; S.riddle = null; S.ask = null; S.again = null; S.call = null; S.near = { t: 0, id: null }; S.net.thing = null; S.net.jobs.clear(); S.net.duel = null; S.net.bandits.delete('c1'); S.hands.clear(); S.drawAsk(); S.drawRiddle(); S.judge.classList.remove('on'); S.bannerEl.classList.remove('on'); S.drawHud(); });

// ---------------------------------------------------------------- the door, the room
const openPanel = async () => { await page.tap('.ui-pausebtn'); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause'); await page.tap('[data-ui="together"]'); await page.waitForSelector('.sb-p'); };
const panelShots = async (n, sizes = SIZES) => { for (const [w, h] of sizes) for (const l of LANGS) {
  await page.setViewportSize({ width: w, height: h }); await E((x) => window.__preview.game.lang(x), l); await E(() => { const u = window.__preview.game._game.sabha; void u; }); await sleep(200);
  await toPlay();
  await openPanel(); await sleep(250);
  const parts = await E(() => { const b = document.querySelector('.sb-p'); let s = b; while (s && s.scrollHeight <= s.clientHeight + 4) s = s.parentElement; return s ? Math.ceil(s.scrollHeight / s.clientHeight) : 1; });
  const bad = await measure();
  for (let i = 0; i < Math.min(4, parts); i++) { await E((k) => { const b = document.querySelector('.sb-p'); let s = b; while (s && s.scrollHeight <= s.clientHeight + 4) s = s.parentElement; if (s) s.scrollTop = k * s.clientHeight * 0.9; }, i); await sleep(100); const file = `${n}_${w}_${l}_${i}.png`; await page.screenshot({ path: path.join(OUT, file) }); report.screens.push({ file, bad: i ? [] : bad }); }
  check(`${n} ${w}x${h} ${l} (${parts} screens long)`, bad.length === 0, bad.length ? bad : undefined);
} check(`${n}: back to play`, await toPlay() === 'play'); };
await panelShots('door', [[640, 360], [760, 360], [800, 360], [1280, 720]]);          // (760: two columns begin there, the kingdoms' names have the least room)
{
  // the places he is sent to (server/sabha/venues.js): built, dry ground, and no house, wall or tree in the way
  const V = loadVenues(), at = (f) => fetch(`http://127.0.0.1:${server.port}/assets/${f}`).then((r) => r.json()), solid = [];
  for (const t of (await at('manifest.json')).tiles) {
    const p = await at(`tiles/${t.id}/${t.id}_placements.json`), E0 = t.x * 1000, N0 = t.y * 1000;
    for (const b of p.buildings) { const [x0, y0, x1, y1] = b.box || [b.pos[0] - 6, b.pos[1] - 6, b.pos[0] + 6, b.pos[1] + 6]; if (b.kind !== 'palace' && b.kind !== 'gate') solid.push([x0 + E0, y0 + N0, x1 + E0, y1 + N0]); }
    for (const q of p.trees) solid.push([q.pos[0] + E0, q.pos[1] + N0, q.pos[0] + E0, q.pos[1] + N0]);
  }
  const free = ([x, y]) => Math.min(...solid.map(([a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d))));
  const line = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  const R = V.escort.route, places = { sabha: [[V.sabha.at], 10], arena: [[V.arena.at, V.arena.line, V.arena.bird], 40], race: [line(V.race.start, V.race.post), 25], school: [[V.school.at], 30], raid: [[V.raid.at], 40], defend: [[V.defend.at], 40], escort: [R.slice(1).flatMap((p, i) => line(R[i], p)), 9] };
  for (const [id, [pts, m]] of Object.entries(places)) {
    const low = await E((a) => { const w = window.__preview.game._game.sabha.world; return a.map(([x, y]) => w.heightAt(w.toLocal(x / 1000, y / 1000), false)).map((h) => (h === null ? 'not built' : h < 1 ? 'water' : null)).find((x) => x) || null; }, pts);
    const d = Math.min(...pts.map(free)); check(`the ground at ${id} is built, dry and open`, !low && d >= m, { low, free_m: Math.round(d), want_m: m });
  }
}
const made = await E(() => window.__preview.sabha.enter('make', { name: 'Veerabhadra Vira', kingdom: 'kuru', server: '' })); check('a room', made.ok, made);
const NAMES = ['Mrigankamouli Va', 'Vishwanathan Ram', 'वीरभद्र सिंह', 'Bala', 'Chandrashekharan', 'शिवनारायण', 'Om'], friends = [];
for (const [i, name] of NAMES.entries()) { const c = await connect(server.port); c.send({ t: 'join', code: made.code, name, kingdom: ["panchala","matsya","vrishni","magadha","gandhara","madra","kashi"][i], proto: PROTO }); const w = await c.next((m) => m.t === 'welcome' || m.t === 'no'); if (w.t !== 'welcome') check('joined: ' + name, false, w.why); c.w = w; c.p = [9000 + i * 1.5 - 5, 9455, 4.3]; c.seq = 0; c.send({ t: 'st', seq: ++c.seq, p: w.you.p, yaw: 0, mv: 'foot', w: 'fists', dr: 0 }); friends.push(c); }
const beat = setInterval(() => { for (const c of friends) { try { c.msgs.length = 0; c.send({ t: 'st', seq: ++c.seq, p: c.w.you.p, yaw: 0, mv: 'foot', w: 'fists', dr: 0 }); } catch { /* gone */ } } }, 500);
await page.waitForFunction(() => window.__preview.sabha.state().players.length === 8);
await panelShots('room');

// ---------------------------------------------------------------- the moments of play
const me = made.id, F = friends.map((c) => c.w.id), now = Date.now();
const moments = {
  arrive: async () => E(() => { const S = window.__preview.game._game.sabha; S.lines.length = 0; S.say('sabha', 'line_sabha', 'judge_kripa'); }),
  ask: () => put({ e: 'duel_ask', id: 'd1', from: F[0], kind: 'wrestle' }),
  bout: () => put([{ e: 'duel_on', id: 'd1', a: me, b: F[0], kind: 'wrestle', bout: true, ring: { at: [9000, 9452], r: 5 }, win: 2 }]),
  round: () => put([{ e: 'duel_on', id: 'd1', a: me, b: F[0], kind: 'sword', bout: true, ring: null, win: 2 }, { e: 'round', id: 'd1', win: F[0], lose: me, why: 'fall', wins: { [me]: 1, [F[0]]: 1 }, n: 3, s: 6 }]),
  come_back: () => put([{ e: 'duel_on', id: 'd1', a: me, b: F[0], kind: 'sword', bout: true, ring: null, win: 2 }, { e: 'take_arms', left: 5 }]),
  again: () => put([{ e: 'duel_on', id: 'd1', a: me, b: F[0], kind: 'mace', bout: true, ring: null, win: 2 }, { e: 'duel_end', id: 'd1', win: me, lose: F[0], why: 'fall', kind: 'mace', bout: true, wins: { [me]: 2, [F[0]]: 1 } }]),
  race_lobby: () => put({ e: 'race_lobby', ents: [me, ...F.slice(0, 3)], cls: 'chariot' }),
  race_run: () => put([{ e: 'race_count', ents: [me, ...F], goAt: now, cls: 'chariot' }, { e: 'race_go' }, { e: 'race_pos', order: [F[0], F[1], me, ...F.slice(2)] }]),
  archery: () => put([{ e: 'archery_go', ents: [me, F[0]], arrows: 9 }, { e: 'arrow', by: me, pts: 7, score: 27, left: 6 }]),
  call: () => put({ e: 'contract_on', kind: 'escort', team: F, at: [9000, 9452], of: 3 }),
  riddle: async () => { const long = [...RIDDLES].sort((a, b) => (b.en.length + b.hi.length + b.a.flat().join('').length) - (a.en.length + a.hi.length + a.a.flat().join('').length))[0]; await put([{ e: 'riddle_lobby', ents: [me, ...F] }, { e: 'riddle_q', n: 4, of: 7, en: long.en, hi: long.hi, a: long.a, until: Date.now() + 14000 }, { e: 'riddle_in', id: F[0] }]); },
  riddle_answer: async () => { const r = RIDDLES[0]; await put([{ e: 'riddle_lobby', ents: [me, ...F] }, { e: 'riddle_q', n: 5, of: 7, en: r.en, hi: r.hi, a: r.a, until: Date.now() + 14000 }]); await E(() => window.__preview.sabha.answerRiddle(1)); await put({ e: 'riddle_a', n: 5, right: 0, got: Object.fromEntries([[me, 0], ...F.map((x) => [x, 13])]), score: Object.fromEntries([[me, 38], ...F.map((x, i) => [x, 60 - i])]) }); },
  work: async () => { await put([{ e: 'contract_on', kind: 'defend', team: [me, ...F], at: [9400, 9452], of: 5 }, { e: 'wave', n: 5, of: 5, chief: true, torch: true, from: 'sw' }]); await E(() => { const S = window.__preview.game._game.sabha; S.net.thing = { p: [9400, 9452], hp: 63, kind: 'store' }; S.net.snap = () => {}; }); },
  bind: async () => { await put([{ e: 'contract_on', kind: 'raid', team: [me, ...F], at: [9000, 9452], of: 5 }, { e: 'wave', n: 2, of: 5, chief: false, torch: false, from: 'ne' }]); await E(() => { const S = window.__preview.game._game.sabha; S.near = { t: 0, id: 'b1', kind: 'raise', sent: true }; S.closeBy = () => {}; }); },
  // the work of hands and the chief's call (src/net/sabha_work.js), with the longest names
  called: async () => { await atWork('raid'); await put([{ e: 'call', id: 'c1', to: me, s: 12 }]); await duel(me, false); },
  hold: async () => { await atWork('raid'); await duel(F[1], true); await put([{ e: 'call_on', id: 'c1', to: F[1] }]); },
  call_lost: async () => { await atWork('raid'); await duel(F[1], true); await put([{ e: 'call_lost', id: F[1], why: 'ring' }]); await E(() => { window.__preview.game._game.sabha.net.duel = null; }); },
  fire: async () => { await atWork('defend'); await jobs([['j1', 'well', -5, 9, 0], ['j2', 'fire', 4, 10, 0]], 'j1'); await put([{ e: 'fire', by: 'b1', n: 1 }]); },
  wheel: async () => { await atWork('escort'); await jobs([['j1', 'wheel', 1, 8, 46]], 'j1'); await put([{ e: 'jam' }]); },
  herdsman: async () => { await atWork('raid'); await jobs([['j1', 'free', 0, 8, 62]], 'j1'); await put([{ e: 'captive', n: 2, s: 75 }]); },
  tally: async () => { await atWork('defend'); await put([{ e: 'contract_end', kind: 'defend', won: true, why: 'held', caps: 14, s: 312, pays: { [me]: 14 }, honours: ['word', 'mercy'], all: ['word', 'mercy', 'whole'], tally: [[me, 'water', 3], [F[0], 'duel', 1], [F[1], 'raised', 4], [F[2], 'hands', 2], [F[3], 'bound', 11], [F[4], 'beat', 17], [F[5], 'stood', 0], [F[6], 'beat', 9]] }]); },
  tally_lost: async () => { await atWork('escort'); await put([{ e: 'contract_end', kind: 'escort', won: false, why: 'cart', caps: 2, s: 201, pays: { [me]: 0 }, honours: [], all: ['word', 'mercy', 'whole'], tally: [[me, 'beat', 3], [F[1], 'stood', 0]] }]); },
};
// taken as it comes while the pictures are made: no word of the server's in between, he stands where he is
const atWork = async (kind) => { await put([{ e: 'contract_on', kind, team: [me, ...F], at: [9000, 9452], of: 5 }]); await E(() => { const S = window.__preview.game._game.sabha; S.net.snap = () => { S.net.snaps++; }; S.closeBy = () => {}; S.bannerEl.classList.remove('on'); }); };
const duel = (to, on) => E(([x, y]) => { const S = window.__preview.game._game.sabha, p = S.myMetres(); S.net.bandits.set('c1', { id: 'c1', hp: 190, st: 'fight', kind: 'chief', act: '', hitT: 0, buf: [{ t: 0, p: [p[0], p[1] + 5, p[2]], yaw: 3.14 }] }); S.net.duel = { chief: 'c1', to: x, on: y, at: [p[0], p[1] + 4], r: 6, left: 9 }; }, [to, on]);
const jobs = (l, near) => E(([list, id]) => { const S = window.__preview.game._game.sabha, p = S.myMetres(), a = S.state.camYaw, f = [Math.sin(a), -Math.cos(a)]; S.net.jobs.clear(); for (const [i, kind, x, y, k] of list) S.net.jobs.set(i, { id: i, kind, p: [p[0] + f[0] * y - f[1] * x, p[1] + f[1] * y + f[0] * x], k: k / 100, n: k ? 1 : 0, left: 62 }); S.near = { t: 0, id, kind: 'help', sent: true }; }, [l, near]);
const only = (process.env.UI_ONLY || '').split(',').filter(Boolean);       // e.g. UI_ONLY=race_run,ask
for (const [n, fn] of Object.entries(moments)) for (const l of LANGS) {
  if (only.length && !only.includes(n)) continue;
  await wipe(); await E((x) => window.__preview.game._game.hud.setLang(x), l); await fn();
  await E(() => { const S = window.__preview.game._game.sabha; clearTimeout(S.judgeT); clearTimeout(S.bannerT); });       // the lines stay for the picture
  await shoot(n, l);
}
clearInterval(beat); for (const c of friends) c.close();
check('no page error', report.errors.length === 0, report.errors);
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(`${failed ? 'FAILED' : 'PASSED'}: ${report.checks.filter((c) => c.ok).length}/${report.checks.length} in ${Math.round((Date.now() - t0) / 1000)} s`);
await browser.close(); await server.close(); process.exit(failed ? 1 : 0);
