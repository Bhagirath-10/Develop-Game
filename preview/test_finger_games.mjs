// The small games won and lost by a finger only, in their own missions, on two phones held sideways: "Say it back", the dice, the
// forge, the restless horses, the paw prints.  Every press is a touch sent to the browser at the middle of what is seen there (the
// page is only read, to know which answer is right and when the beat comes).  Each is won once; then it is lost once, and the way
// on must be there: "Try again" on the fail card, tapped, and won after it, or the story that goes on by itself.
//   FINGER_ONLY=say,dice,forge,horses,prints    FINGER_VP=800,640 (800 x 360 in English, 640 x 360 in Hindi)    pictures: out/finger_games
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs'; import { awake, RETRY } from './awake.mjs'; import { knownParts } from './part_names.mjs';
const GAMES = { say: ['side_courier_palace', 'learn_message', 'hear', 'npc_s_old_chamberlain'], dice: ['side_w_gambler', 'play', 'throws', 'npc_x_dhanaka_winner', 'bargain'], forge: ['ch01_iron_for_the_smith', 'forge', 'beat_heads', 'npc_s_karmara'],
  horses: ['ch12_the_northern_raid', 'the_conch', 'hold_horses', '', 'next'], prints: ['ch01_ekalavya', 'dog_runs', 'track_dog', ''] };
knownParts('FINGER_ONLY', Object.keys(GAMES)); knownParts('FINGER_VP', ['800', '640']); const ONLY = (process.env.FINGER_ONLY || Object.keys(GAMES).join(',')).split(','), SIZES = (process.env.FINGER_VP || '800,640').split(',').map(Number), SLOW = process.env.CI ? 3 : 1;
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out', 'finger_games'); fs.mkdirSync(OUT, { recursive: true });
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), T0 = Date.now(); let bad = 0, n = 0; const check = (what, ok, info) => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} [${Math.round((Date.now() - T0) / 1000)} s] ${what}${info !== undefined ? ' ' + JSON.stringify(info).slice(0, 500) : ''}`); return !!ok; };
// the fail card's tip for every small game of the missions: its own, seven words at most, in both languages
{ const { lostTip } = await import('./src/game/smallgames/words.js'), { planOf } = await import('./src/game/smallgames/plan.js'), D = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game/missions'), no = new Set();
  for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.json'))) { const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')); for (const o of m.stages.flatMap((s) => s.objectives)) { const p = o.params || {}, k = o.minigame || p.minigame || p.kind; if (o.type !== 'minigame' || /archery/.test(k)) continue;
    const plan = planOf(k, p, `${m.id}/${o.id}`); for (let i = 0; i < 5; i++) for (const x of plan(i)) for (const l of ['en', 'hi']) { const t = lostTip(l, x.play === 'pick' ? 'q_' + x.theme : `${x.play}_${x.scene || ''}`); if (!t || t.split(/\s+/).length > 7) no.add(`${m.id}/${o.id} ${x.play}: ${t}`); } } }
  for (const g of ['recite', 'q_dog', 'q_run', 'q_fresh', 'q_away', 'q_pin', 'q_strap', 'q_spoke']) for (const l of ['en', 'hi']) { const t = lostTip(l, g); if (!t || t.split(/\s+/).length > 7) no.add(`${g}: ${t}`); }
  check('every small game has a tip of its own for the fail card, seven words at most', !no.size, [...no]); }
const server = await serve(Number(process.env.PORT || 0)), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

for (const w of SIZES) {
  const lang = w === 800 ? 'en' : 'hi', name = `${w} ${lang}`, ctx = await b.newContext({ viewport: { width: w, height: 360 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: pw.devices['Pixel 7 landscape'].userAgent }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  page.setDefaultTimeout(120000 * SLOW); page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', String(e).slice(0, 300)); }); const E = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&encounters=0&dynres=0&draw=demand&lang=${lang}`); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 * SLOW });
  const shot = async (f) => { const k = await E(() => { const W = window.__preview; W.draw(3); return W.drawn; }); await page.waitForFunction((k) => window.__preview.drawn >= k + 2, k).catch(() => {}); await page.screenshot({ path: path.join(OUT, `${w}_${f}.jpg`), type: 'jpeg', quality: 80, timeout: 300000 }); };
  // a finger: down at the middle of the thing, if that is what lies there; up
  const send = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 3 }] }); let faults = new Set();
  const at = async (sel) => { const p = await E((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, o = document.elementFromPoint(x, y); return { x, y, w: Math.round(r.width), h: Math.round(r.height), hit: !!o && e.contains(o), over: o ? o.className || o.tagName : 'nothing', text: e.textContent.trim().slice(0, 30) }; }, sel);
    if (!p) return null; if (!p.hit) faults.add(`${p.text || sel}: something lies over it (${p.over})`); if (p.h < 40 || p.w < 44) faults.add(`a button of ${p.w} x ${p.h}`); return p; };
  const tap = async (sel) => { const p = await at(sel); if (!p) return false; await send('touchStart', p.x, p.y); await send('touchEnd'); return true; };
  await tap('body');
  // what is on the screen, and what a hand would do now (well, or badly)
  const see = (lose) => E((lose) => {
    const g = window.__preview.game._game, s = g.sys, mg = s.mg; if (!mg) return { gone: true, res: window.__res || (g.failInfo ? { success: false, id: g.failInfo.failId || 'the mission' } : null) }; if (s.mgHidden) return { wait: 'talk' };
    if (mg.kind === 'recite') { if (mg.learn) return { tap: '.g-minigame [data-w="0"]' }; const k = mg.options.findIndex((x) => (x === mg.words[mg.round]) !== lose); return { tap: `.g-minigame [data-w="${k}"]`, key: mg.round + ':' + mg.mistakes }; }
    const S = s.small, G = S.game, held = S.held; if (S.phase === 'ready') return { tap: '.sg-b [data-k="begin"]' }; if (S.phase === 'after') return { up: held }; const p = mg.play;
    if (p === 'pick') return { tap: `.sg-c [data-k="${lose ? (G.right + 1) % G.cards.length : G.right}"]` };
    if (p === 'dice') { const C = G.count; return C ? (!lose && C.cheatAt && C.t > C.cheatAt + 0.25 && !G.end ? { tap: '.sg-b [data-k="cheat"]' } : {}) : { tap: `.sg-spot[data-k="${lose ? (G.right + 1) % 3 : G.right}"]` }; }
    if (p === 'beat') { if (lose || G.end) return {}; const k = Math.floor(G.t / G.T + 0.5); return k >= 0 && k < G.n && G.hits[k] === null && G.t - G.beatAt(k) > -0.09 ? { tap: '.sg-b [data-k="hit"]', key: 'b' + k } : {}; }
    if (p === 'heave') return G.done ? { up: held } : held ? { up: G.v >= (lose ? 0.25 : G.at - 0.03) } : { down: G.called, sel: '.sg-b [data-k="hold"]' };
    if (p === 'steady') { const want = !lose && G.v + G.vy * 0.22 < G.mid; return want === held ? {} : want ? { down: true, sel: '.sg-b [data-k="hold"]' } : { up: true }; }
    return { unknown: p };
  }, lose);
  // one game to its end by touches; wrong: how many wrong answers a good player makes in "Say it back"
  const play = async (lose, wrong = 0) => {
    let taps = 0, last = '', t0 = Date.now(), misses = wrong; await E(() => { window.__res = null; window.__fail = null; });
    while (Date.now() - t0 < 120000 * SLOW) {
      const s = await see(lose || misses > 0); if (s.gone) { await send('touchEnd').catch(() => {}); return { taps, ...s.res, ...(s.res ? {} : { fail: await E(() => window.__fail) }) }; } if (s.unknown) return { taps, unknown: s.unknown };
      if (s.up) await send('touchEnd'); else if (s.down) { const p = await at(s.sel); if (p) { await send('touchStart', p.x, p.y); taps++; } }
      else if (s.tap && !(s.key && s.key === last)) { if (await tap(s.tap)) { taps++; if (s.key && misses > 0) misses--; last = s.key || ''; } if (!s.key) await sleep(120);
        // (he looks what came of his answer first: the third wrong word brings the fail card, and a fourth tap sent in the same moment fell on its Try again)
        else if (/^\d/.test(s.key)) { const f = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f + 3, f, { polling: 20 }).catch(() => {}); } }
      await sleep(8);
    }
    return { taps, stuck: true };
  };
  const talkOff = () => E(async () => { const g = window.__preview.game._game, heard = []; for (let i = 0; i < 300; i++) { if (document.body.classList.contains('hs-fly')) { await new Promise((r) => setTimeout(r, 100)); continue; }          /* (from one hero to the other: nothing can be pressed in the flight) */ const D = g.runner.dialogue, c = D.current || D.cur; if (g.sys.mg && !g.sys.mgHidden) break; if (g.failInfo) break; if (D.current) { const id = c.id || String(c); if (!heard.includes(id)) heard.push(id); g.bus.emit('SkipConversation', { conversation: D.current }); } else if (g.cine) g.endCine(true); await new Promise((r) => setTimeout(r, 100)); } return { heard, open: !!(g.sys.mg && !g.sys.mgHidden), stage: g.runner.ctx && g.runner.ctx.stageId }; });
  const begin = async (id, stage, npc) => { await E(async ([id, stage, npc]) => { const W = window.__preview, g = W.game._game; if (g.runner.busy) g.runner.quit(); g.hud.failScreen(null); g.failInfo = null; if (!window.__on) { window.__on = true; g.bus.on('MinigameResult', (e) => { window.__res = { success: e.success, id: e.objectiveId }; }); g.bus.on('MissionFailed', (e) => { window.__fail = { id: e.failId, at: Math.round(performance.now()) }; }); g.bus.on('MissionRetry', () => { if (window.__fail) window.__fail.retried_after_ms = Math.round(performance.now()) - window.__fail.at; }); }
    g.choice = null; g.hud.choices(null); W.game.campaign().jumpToMission(id, {}); await g.campaign.load(id); g.def = g.campaign.defs.get(id); if (g.ensureGiver) g.ensureGiver(g.def); W.game.teleport((g.def.trigger && g.def.trigger.location) || g.def.giver.location, 2); g.triggers.accept(id); if (g.runner.ctx.stageId !== stage) W.game.card.enterStage(stage); if (npc) W.game.teleport(npc); g.hud.card.click(); }, [id, stage, npc]); return talkOff(); };
  const fps = await E(async () => { const f = window.__preview.frames, t = performance.now(); await new Promise((r) => setTimeout(r, 2000)); return Math.round((window.__preview.frames - f) * 1000 / (performance.now() - t)); }), pace = fps > 25 ? 1 : fps > 12 ? 0.6 : 0.35;
  await E((k) => window.__preview.game.slow(k), pace); console.log(`${name}: ${fps} pictures of the page a second; the games run at ${pace} of their time`);
  for (const k of ONLY) {
    const [id, stage, obj, npc, after] = GAMES[k], where = `${name}, ${k} (${id}/${obj})`; faults = new Set();
    try {
      let o = await begin(id, stage, npc); if (!check(`${where}: its window is open`, o.open, o)) { await shot(`${k}_none`); continue; } await sleep(500); await shot(`${k}_1_open`);
      const r = await play(false, k === 'say' ? 1 : 0); check(`${where}: won by the finger${k === 'say' ? ', with one wrong answer' : ''}`, r.success && r.id === obj, r); await sleep(600);
      const done = await E((obj) => { const R = window.__preview.game._game.runner, c = R.ctx; return { done: !c || c.doneObjectives.has(obj) || R.state === 'passed', fail: !!window.__preview.game._game.failInfo }; }, obj); check(`${where}: the goal is done`, done.done && !done.fail, done); await shot(`${k}_2_won`);
      o = await begin(id, stage, npc); const l = await play(true); check(`${where}: lost by the finger`, l.success === false, l);
      if (after) { await sleep(1500); await talkOff(); const s = await E(() => { const g = window.__preview.game._game, R = g.runner; return { state: R.state, stage: R.ctx && R.ctx.stageId, goal: g.hud.obj ? g.hud.obj.textContent : '', fail: !!g.failInfo }; }); check(`${where}: the story goes on after it`, s.state === 'stage' && s.stage !== stage && !s.fail && (after === 'next' || s.stage === after), s); await shot(`${k}_3_lost`); }
      else {
        const card = await page.waitForSelector('.g-screen.on.sf [data-action="retry"]', { timeout: 30000 * SLOW }).then(() => true, () => false); await sleep(900); await shot(`${k}_3_lost`); const words = await E(() => { const s = document.querySelector('.g-screen.on.sf'); return s ? s.innerText.replace(/\s+/g, ' ').trim() : ''; });
        check(`${where}: the fail card says why and offers Try again`, card && words.length > 12 && !/Try a new way|Follow the mark|दूसरा उपाय/.test(words), words); await awake(page, RETRY); await tap(RETRY); await sleep(600); if (npc) await E((npc) => window.__preview.game.teleport(npc), npc); const a = await talkOff(); check(`${where}: Try again opens it again`, a.open && a.stage === stage, a);
        const r2 = await play(false); check(`${where}: and won after it`, r2.success && r2.id === obj, r2);
      }
    } catch (e) { check(`${where}: ${String(e.message).slice(0, 200)}`, false); await shot(`${k}_error`).catch(() => {}); }
    check(`${where}: every button lies free and is large enough for a thumb`, !faults.size, faults.size ? [...faults] : undefined);
  }
  await ctx.close();
}
await b.close(); server.close?.(); console.log(bad ? `FAILED: ${bad} of ${n}` : `PASSED: ${n} checks`); process.exit(bad ? 1 : 0);
