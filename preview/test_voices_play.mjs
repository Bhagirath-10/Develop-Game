// The lines are spoken aloud (src/audio/spoken.js), in the real page: a line of the first mission is said as it is shown, from where
// its speaker stands, with his mouth moving, while the music steps back; it stays up as long as the voice needs and ends when the
// player taps on; the pause menu holds it; Hindi speaks Hindi; "Voices" off is quiet; a line without a recording is said by the
// phone's own voice (a stand-in for the app's window.RathayugaVoice), and with neither the text goes on as before.
//   node preview/test_voices_play.mjs            (after: npm run build)
// VOICE_DIR=<folder with assets/voice/...>: real recordings (pack_voices.py's site); without it made-up sounds of the right length.
// Writes preview/out/voices_play/ (pictures, report.json); exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
import { allLines } from './voice_lines.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'voices_play'), REAL = process.env.VOICE_DIR;
fs.mkdirSync(OUT, { recursive: true });
const report = { checks: [], errors: [], real: !!REAL }; let failed = false; const SLOW = process.env.CI ? 3 : 1, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const check = (what, ok, detail) => { report.checks.push({ name: what, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 700) : ''}`); };

// ---------------------------------------------------------------- the recordings
const { lines } = await allLines(), M1 = lines.filter((l) => l.where.startsWith('ch01_school_of_arms') || /^(cold|intro)/.test(l.where)), byKey = new Map(M1.map((l) => [l.key, l]));
const LONG = lines.find((l) => l.lang === 'en' && l.where === 'ch01_school_of_arms c_order' && l.text.startsWith('You are the new boy')), GONE = lines.find((l) => l.lang === 'en' && l.text.startsWith('Walk with me. Keep your eyes'));
const secsOf = (l) => (l === LONG ? 9 : l.text === 'Yes, master.' ? 12 : 0.4 + l.say.join(' ').length * 0.06);
function wav(s) {          // syllables: a tone that swells five times a second
  const n = Math.round(s * 24000), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(9000 * Math.sin((i / 24000) * 2 * Math.PI * 140) * Math.max(0.05, Math.sin((i / 24000) * Math.PI * 5) ** 2)), 44 + i * 2);
  return b;
}
const asked = [];
async function voices(page) {
  await page.route(/\/assets\/(voice\/|game\/voice_parts)/, (r) => {
    const f = new URL(r.request().url()).pathname; asked.push(f);
    if (REAL) { const p = path.join(REAL, f); return fs.existsSync(p) ? r.fulfill({ path: p }) : r.fulfill({ status: 404, body: '' }); }
    if (f.endsWith('voice_parts.json')) return r.fulfill({ json: { parts: [{ id: 'voice_en_1', lang: 'en', index: 'voice/en_1.json' }, { id: 'voice_hi_1', lang: 'hi', index: 'voice/hi_1.json' }] } });
    const m = /\/(en|hi)_1\.json$/.exec(f); if (m) return r.fulfill({ json: { lines: Object.fromEntries(M1.filter((l) => l.lang === m[1]).map((l) => { const s = secsOf(l), all = l.say.reduce((q, t) => q + t.length, 0); let at = 0; return [l.key, [0, ...l.say.map((t) => { at += t.length; return Math.round((at / all) * s * 100); })]]; })) } });
    const l = byKey.get(path.basename(f, '.ogg')); return l && l !== GONE ? r.fulfill({ body: wav(secsOf(l)), contentType: 'audio/ogg' }) : r.fulfill({ status: 404, body: '' });
  });
}

const server = await serve(0), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  { const p = (await (await fetch(`http://127.0.0.1:${port}/assets/game/voice_parts.json`)).json()).parts; check('without recordings the list is there and empty (no 404 on every start)', Array.isArray(p) && !p.length, p); }
  const page = await browser.newPage({ viewport: { width: 1100, height: 620 } }); page.setDefaultTimeout(240000);
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) report.errors.push(m.text()); });
  await voices(page);
  await page.goto(`http://127.0.0.1:${port}/?q=low`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 });
  const E = (fn, a) => page.evaluate(fn, a), V = () => E(() => ({ ...window.__preview.audio.spoken(), sub: (window.__preview.game.state().subtitle || {}).text || null, line: window.__preview.game.state().line, duck: window.__preview.audio.voice.s.duckNow, hero: (() => { const p = window.__preview.hero._h.state.pos; return [p.x, p.y, p.z]; })() }));
  const until = async (what, fn, s = 30) => { const end = Date.now() + s * 1000 * SLOW; for (;;) { const v = await V(); let ok = false; try { ok = await fn(v); } catch { ok = false; } if (ok) return v; if (Date.now() > end) { check(what, false, v); return v; } await sleep(60); } };
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') });
  await page.keyboard.press('KeyQ');
  let v = await until('the table and the list of recordings are read', (x) => x.table && x.lines > 10);
  check('the table of voices and the list of recordings are read', v.table && v.lines > 10, { parts: v.parts, in: v.in, lines: v.lines });
  await until('the sound runs', async () => (await E(() => window.__preview.audio.state().context)) === 'running');

  // ---------------------------------------------------------------- 1. a talk of the first mission
  await E(() => { window.__seen = []; setInterval(() => { const s = window.__preview.audio.voice, w = s.now, r = window.__preview.game._game.hud.render.sub; window.__seen.push({ jaw: s.state().jaw, t: performance.now(), sub: r && r.text, who: w && w.who, said: w && w.src ? s.s.ctx.currentTime - w.t0 : null, speaking: !!(w && w.speaking), at: !!(w && w.pan) }); }, 50); });
  await E(() => window.__preview.game.campaign().start('ch01_school_of_arms'));
  v = await until('the first line is said aloud', (x) => x.speaking && x.now && x.now.how === 'file' && x.now.said > 0.2, 60);
  check('the first line is said aloud with its own recording', v.now && v.now.key === LONG.key && v.sub === LONG.text, { now: v.now, sub: v.sub });
  const at = v.now && v.now.at, npc = await E(() => { const n = window.__preview.game._game.npcByMission('npc_o_armoury_master'); if (!n) return null; const q = n.pos.clone().add(window.__preview.game._game.root.position); return [q.x, q.y, q.z]; });
  check('it comes from where he stands', at && npc && Math.hypot(at[0] - npc[0], at[2] - npc[2]) < 1, { at, npc });
  v = await until('the music and the crowd step back', (x) => x.duck.music < 0.2 && x.duck.amb < 0.5 && x.duck.sfx < 0.7, 10); check('the music, the crowd and the clatter step back', v.duck.music < 0.2 && v.duck.amb < 0.5 && v.duck.sfx < 0.7, v.duck);
  let jaw = 0; for (let i = 0; i < 100; i++) { const x = await V(); jaw = Math.max(jaw, x.jaw || 0); if (jaw > 0.3 || (!x.speaking && i > 25)) break; await sleep(60); }      // (it opens from picture to picture: a slow machine draws two in a second)
  await shot('1_speaks'); check('his mouth moves', jaw > 0.2, jaw);
  // ---------------------------------------------------------------- 2. the player taps on (the made-up answer of the hero is 12 s)
  if (!REAL) { await until('the hero answers', (x) => x.speaking && x.now.who === 'p_sainik' && x.now.said > 0.1, 60);
    { let own = 0, x = null; for (let i = 0; i < 90 && own <= 0.1; i++) { x = await V(); if (!x.speaking || (x.now && x.now.said > 6) || !x.now || x.now.who !== 'p_sainik') break; own = Math.max(own, x.jaw || 0); await sleep(60); } check('his own mouth moves with his voice', own > 0.1, { own, jaw: x && x.jaw, said: x && x.now && x.now.said }); }
    const cut = await E(() => { const d = window.__preview.game._game.runner.dialogue, s = window.__preview.audio.voice, k = s.now && s.now.key, was = !!(s.now && s.now.speaking); d.nextLine(); return { was, still: !!(s.now && s.now.key === k && s.now.speaking), k }; }); check('a tap ends the voice at once', cut.was && !cut.still, cut);
    v = await until('and the next line comes', (x) => x.sub === GONE.text, 20); check('and the next line comes', v.sub === GONE.text, v.sub); }
  // ---------------------------------------------------------------- 3. the talk goes on by itself, as long as each voice needs; one line has no recording
  const seen = async () => E(() => window.__seen); v = await until('the first talk is over', async () => (await E(() => window.__preview.game._game.runner.dialogue.current)) !== 'c_intro', 90);
  const log = await seen(), of = (k) => log.filter((x) => x.sub === k), first = of(LONG.text), hero = log.find((x) => x.who === 'p_sainik' && x.said > 0);
  check('the hero himself speaks from close by (no place in the world)', hero && !hero.at, hero);
  if (!REAL) {
    const s = (first.at(-1).t - first[0].t) / 1000, cutOff = first.at(-1).speaking && first.at(-1).said < 8.7; check('the line stands until his voice (9 s) is done; to read it takes 4', s > 8 && !cutOff, { s, last: first.at(-1) });
    const g = of(GONE.text); check('no recording and no voice of the phone: the text alone, and the talk goes on', g.length > 0 && g.every((x) => !(x.said > 0)) && log.at(-1).sub !== GONE.text, g.slice(-1));
  }
  // ---------------------------------------------------------------- 4. by hand: Hindi, the pause, off, the phone's own voice
  const show = (who, text, info) => E(([w, t, i]) => window.__preview.game._game.hud.showSubtitle(w, t, 0, i), [who, text, info]);
  const N = lines.find((l) => l.lang === 'hi' && l.key && l.en === LONG.key), I = lines.find((l) => l.where === 'intro.2' || (l.who === 'narrator' && l.lang === 'en' && /^intro/.test(l.where)));
  await show('narrator', I.text); v = await until('the storyteller speaks', (x) => x.now && x.now.said > 0.1); check('the storyteller has a voice of his own and no place', v.now.key === I.key && v.now.at === null, v.now);
  await E(() => window.__preview.ui.pause && window.__preview.ui.pause()); await until('the pause holds the voice', async (x) => (await E(() => window.__preview.ui.mode())) !== 'play' && x.now && x.now.said === null, 8); v = await V(); const held = v.now && v.now.key; await sleep(1200); await E(() => window.__preview.ui.resume && window.__preview.ui.resume());
  v = await until('the voice goes on after the pause', (x) => x.now && x.now.said > 0.1, 12); check('the pause menu holds the voice and it goes on where it was', held === I.key && v.now && v.now.key === I.key, v.now);
  await show(null, null); v = await V(); check('nothing on the screen: nobody speaks', !v.speaking, v.now);
  await E(() => window.__preview.ui.profiles.setSetting('language', 'hi')); v = await until('the Hindi recordings are read', (x) => x.lang === 'hi' && x.lines > 10);
  await show('npc_o_armoury_master', N.text); v = await until('he speaks Hindi', (x) => x.now && x.now.said > 0.1); check('in Hindi he speaks Hindi, with the same voice', v.now.key === N.key && N.voice === LONG.voice, v.now); await shot('2_hindi');
  await E(() => window.__preview.ui.profiles.setSetting('voices', false)); v = await V(); check('"Voices" off: quiet at once', !v.speaking && !v.on, v.now); await show('npc_o_armoury_master', N.text); await sleep(400); check('"Voices" off: and it stays quiet', !(await V()).speaking);
  await E(() => { window.__said = []; let on = false; window.RathayugaVoice = { say: (...a) => { window.__said.push(a); on = true; setTimeout(() => { on = false; }, 1500); return true; }, stop: () => { window.__said.push('stop'); on = false; }, state: () => JSON.stringify({ ready: true, speaking: on }) }; window.__preview.ui.profiles.setSetting('voices', true); window.__preview.ui.profiles.setSetting('language', 'en'); });
  await until('English again', (x) => x.lang === 'en' && x.on && x.lines > 10);
  await show('npc_karna', '(from the gate) A line nobody has recorded.'); await sleep(250); v = await V(); let said = await E(() => window.__said.slice());
  check('no recording: the phone\'s own voice says it, without the direction in brackets', v.now && v.now.how === 'phone' && v.speaking && said.length === 1 && said[0][0] === 'A line nobody has recorded.' && said[0][1] === 'en' && said[0][2] < 1, said);
  v = await until('the phone\'s voice ends', (x) => !x.speaking, 12); check('the game learns when the phone\'s voice is done', !v.speaking);
  await show('npc_karna', '(He nods.)'); await sleep(200); said = await E(() => window.__said.slice()); check('only a direction in brackets: nobody reads it out', said.filter((x) => x !== 'stop').length === 1 && !(await V()).speaking, said);
  await E(() => { delete window.RathayugaVoice; }); await show(null, null);
  // the town: somebody in the street says a line over his head
  const b = await E(() => { const h = window.__preview.hero._h, g = window.__preview.game._game, n = [...g.npcs.values()].find((x) => !x.gone && x.obj) ; if (!n) return null; const a = h.actorFor('mission', n), s = window.__preview.audio.voice; n.pos.copy(h.state.pos).sub(g.root.position); n.pos.x += 3; const secs = s.bubble(a, 'Namaskara. Be well.'); return { secs, now: s.now && { voice: s.now.info.voice, bubble: !!s.now.info.bubble, at: !!s.now.at } }; });
  check('a line over somebody\'s head has a voice of the street, from there', b && b.now && b.now.bubble && b.now.at && /^(man|woman)/.test(b.now.voice), b);
  // the app fetches the chosen language only; the settings say in simple words what there is
  await E(() => { window.__asked = []; const P = (id, got, bytes, state) => ({ id, got, bytes, state }); window.RathayugaContent = { state: () => '{"online":true,"packs":[]}', voices: (l) => window.__asked.push(l), voicesMobile: (y) => { window.__mobile = y; }, voiceState: () => JSON.stringify({ online: !!window.__mobile, packs: [P('voice_en_1', 20e6, 20e6, 'ready'), P('voice_en_2', 5e6, 12e6, 'downloading'), P('voice_hi_1', 0, 20e6, 'waiting')] }) };
    const u = window.__preview.ui.profiles; u.setSetting('language', 'hi'); });
  await until('the app is told the language', async () => (await E(() => window.__asked.length)) > 0, 10); await E(() => window.__preview.ui.profiles.setSetting('language', 'en')); await until('and the next', async () => (await E(() => window.__asked.length)) > 1, 10); await E(() => window.__preview.ui.profiles.setSetting('voices', false)); await sleep(200);
  const told = await E(() => window.__asked.slice()); check('the app is asked for the chosen language only, and for none when the voices are off', JSON.stringify(told) === '["hi","en",""]', told); await E(() => window.__preview.ui.profiles.setSetting('voices', true));
  await E(() => window.__preview.ui.pause('settings')); await sleep(600);
  const S = await E(() => { const r = document.querySelector('[data-ui="set_voices"]'), q = document.querySelector('[data-ui="set_voice_volume"]'); if (!r || !q) return null; r.scrollIntoView({ block: 'center' }); r.focus(); return { a: r.innerText.trim(), b: q.innerText.trim(), note: document.querySelector('.set-note').textContent }; });
  await sleep(300); await shot('3_settings'); check('two rows in the settings, and how much is on the phone', S && /^Voices/.test(S.a) && /^Voice volume/.test(S.b) && /25 of 32 MB/.test(S.note), S);
  check('on mobile data the voices wait, and the settings say so', S && /comes on Wi-Fi/.test(S.note), S && S.note);
  const M = await E(() => { const r = document.querySelector('[data-ui="set_voices_mobile"]'), was = window.__mobile; window.__preview.ui.profiles.setSetting('voices_mobile', true); return { row: r && r.innerText.trim(), was, now: window.__mobile, note: null }; }); await sleep(300); if (M) M.note = await E(() => { const r = document.querySelector('[data-ui="set_voices"]'); r.blur(); r.focus(); return document.querySelector('.set-note').textContent; });
  check('till the player lets them come over mobile data', M && /^Voices on mobile data/.test(M.row || '') && !M.was && M.now === true && !/Wi-Fi/.test(M.note), M);
  check('no errors in the page', report.errors.length === 0, report.errors.slice(0, 5)); report.last = await V();
} catch (e) { check('the test ran to its end', false, String(e && e.stack || e).slice(0, 600)); }
report.asked = asked.length; fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1)); await browser.close(); server.close();
console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
