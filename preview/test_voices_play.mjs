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
const LONG = lines.find((l) => l.lang === 'en' && l.where === 'ch01_school_of_arms c_intro' && l.text.startsWith('You are the new boy')), GONE = lines.find((l) => l.lang === 'en' && l.text.startsWith('Walk with me. Keep your eyes'));
const secsOf = (l) => (l === LONG ? 9 : 0.4 + l.say.join(' ').length * 0.06);
function wav(s) {          // syllables: a tone that swells five times a second
  const n = Math.round(s * 24000), b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(9000 * Math.sin((i / 24000) * 2 * Math.PI * 140) * Math.max(0.05, Math.sin((i / 24000) * Math.PI * 5) ** 2)), 44 + i * 2);
  return b;
}
const asked = [];
async function voices(page) {
  await page.route('**/assets/voice/**', (r) => {
    const f = new URL(r.request().url()).pathname; asked.push(f);
    if (REAL) { const p = path.join(REAL, f); return fs.existsSync(p) ? r.fulfill({ path: p }) : r.fulfill({ status: 404, body: '' }); }
    if (f.endsWith('voices.json')) return r.fulfill({ json: { parts: [{ id: 'voice_en_1', lang: 'en', index: 'voice/en_1.json' }, { id: 'voice_hi_1', lang: 'hi', index: 'voice/hi_1.json' }] } });
    const m = /\/(en|hi)_1\.json$/.exec(f); if (m) return r.fulfill({ json: { lines: Object.fromEntries(M1.filter((l) => l.lang === m[1]).map((l) => { const s = secsOf(l), all = l.say.reduce((q, t) => q + t.length, 0); let at = 0; return [l.key, [0, ...l.say.map((t) => { at += t.length; return Math.round((at / all) * s * 100); })]]; })) } });
    const l = byKey.get(path.basename(f, '.ogg')); return l && l !== GONE ? r.fulfill({ body: wav(secsOf(l)), contentType: 'audio/ogg' }) : r.fulfill({ status: 404, body: '' });
  });
}

const server = await serve(0), port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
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
  await E(() => window.__preview.game.campaign().start('ch01_school_of_arms'));
  v = await until('the first line is said aloud', (x) => x.speaking && x.now && x.now.how === 'file' && x.now.said > 0.2, 60); const t0 = Date.now();
  check('the first line is said aloud with its own recording', v.now && v.now.key === LONG.key && v.sub === LONG.text, { now: v.now, sub: v.sub });
  const at = v.now && v.now.at, npc = await E(() => { const n = window.__preview.game._game.npcByMission('npc_o_armoury_master'); if (!n) return null; const q = n.pos.clone().add(window.__preview.game._game.root.position); return [q.x, q.y, q.z]; });
  check('it comes from where he stands', at && npc && Math.hypot(at[0] - npc[0], at[2] - npc[2]) < 1, { at, npc });
  v = await until('the music and the crowd step back', (x) => x.duck.music < 0.2 && x.duck.amb < 0.5 && x.duck.sfx < 0.7, 10); check('the music, the crowd and the clatter step back', v.duck.music < 0.2 && v.duck.amb < 0.5 && v.duck.sfx < 0.7, v.duck);
  let jaw = 0; for (let i = 0; i < 25; i++) { jaw = Math.max(jaw, (await V()).jaw || 0); if (jaw > 0.3) break; await sleep(60); }
  await shot('1_speaks'); check('his mouth moves', jaw > 0.2, jaw);
  // the made-up recording is 9 s, the time to read the line about 4: it stands until he is done
  if (!REAL) { v = await until('the line stands until he is done', (x) => x.sub !== LONG.text, 25); const s = (Date.now() - t0) / 1000; check('the line stands as long as his voice needs (9 s), and not much longer', s > 7.5 && s < 9.5 + 3 * SLOW, s); }
  // ---------------------------------------------------------------- 2. the player taps on
  v = await until('the hero answers', (x) => x.line >= 1 && x.speaking); const before = v.now.key;
  check('the hero himself speaks from close by (no place in the world)', v.now.who === 'p_sainik' ? v.now.at === null : true, v.now);
  const cut = await E((k) => { const d = window.__preview.game._game.runner.dialogue; d.nextLine(); const s = window.__preview.audio.voice; return { still: !!(s.now && s.now.key === k && s.now.speaking), was: k }; }, before); check('a tap ends the voice at once', !cut.still, cut);
  // ---------------------------------------------------------------- 3. a recording that is not there: the text goes on alone
  if (!REAL) { v = await until('the line without a recording is shown', (x) => x.sub && x.sub.startsWith('Walk with me')); await sleep(400); v = await V(); check('no recording and no voice of the phone: the text alone, nobody waits', v.sub && !v.speaking && v.now && v.now.how === 'text', { now: v.now, n: v.n });
    v = await until('the talk goes on by itself', (x) => !x.sub || !x.sub.startsWith('Walk with me'), 14); check('the talk goes on by itself', !v.sub || !v.sub.startsWith('Walk with me'), v.sub); }
  await until('the first talk is over', async () => !(await E(() => window.__preview.game._game.runner.dialogue.current)), 40);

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
  // the settings: two rows in simple words
  await E(() => { window.__preview.ui.open ? window.__preview.ui.open('settings') : null; });
  check('no errors in the page', report.errors.length === 0, report.errors.slice(0, 5)); report.last = await V();
} catch (e) { check('the test ran to its end', false, String(e && e.stack || e).slice(0, 600)); }
report.asked = asked.length; fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1)); await browser.close(); server.close();
console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
