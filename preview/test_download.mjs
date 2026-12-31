// Small first download, stream the rest (doc 18 MO4), on a desktop browser as the Android app plays it:
//   PHONE_SITE=/tmp/site_phone node test_download.mjs        (a phone pack of mobile_pack.mjs; default: site/, the desktop page)
// 1. pack_split.mjs splits the phone pack (with this commit's code) into the APK's first pack and the download packs;
//    the first pack's size as an APK is measured (a phone pack must be under 21 MB; 1 MB of it are the sharp ground pictures of the full-HD picture).
// 2. The app is played by the test: one server is the app's private address (MainActivity.serve: the first pack, then
//    the packs that are in, from the files folder); the app's real downloader (android/ ContentPacks.java, compiled here
//    with javac) runs on the desktop JVM (android/test/ContentPacksRun.java); a second server is the release that holds
//    the packs (HTTP Range, it can drop a connection half way, and be "offline"); window.RathayugaContent.state() asks
//    the downloader as the app's bridge does.
//    A  first run with no network: the title shows "More world when online"; New game, the cold open at the gate,
//       chapter 1 played to its end by the test autopilot, all on the first pack: the mission's people in their own
//       bodies, no request for a file still to come, no error.
//    B  the network comes: the downloader fetches both packs while the hero plays on (the first connection of each pack
//       is dropped half way and resumed with a Range request), checks them and unpacks them; the chip on the pause
//       screen shows how far; then the big tiles, the tree models, every prop and animal come into the world.
//    C  offline afterwards, a new launch: everything is there from the start, the release is never asked.
// Pictures: preview/out/download/*.png; report: preview/out/download/report.json. Exits 1 on a failed check.
// Env: PHONE_SITE; DOWNLOAD_Q=low (the default).  Not DOWNLOAD_Q=phone: the phone's tier reads a tile only when he is nearer to it than it draws and
// 150 m more (tileNeeded, main.js), so the two checks of the big tiles near him, which count the whole square round him, fail there without a fault.
// Needs java and javac (the downloader is the app's own Java code) and Playwright's Chromium.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { thinPhone } from './thin_phone.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'out', 'download');
fs.mkdirSync(OUT, { recursive: true });
const PHONE = path.resolve(process.env.PHONE_SITE || path.join(HERE, 'site'));
const STREET = new Set(['cow', 'bullock', 'calf', 'goat', 'dog', 'chicken', 'horse']);      // loaded at the start (src/life.js); the others when needed
const Q = process.env.DOWNLOAD_Q || 'low';
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'ry-download-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
const log = (s) => console.log(`[${Math.round((Date.now() - T0) / 1000)} s] ${s}`);
const report = { started: new Date().toISOString(), phone_site: PHONE, checks: [], shots: [] };
let failed = false;
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); return !!ok; };

// ------------------------------------------------------------------ 1. the phone page with this commit's code, split
log(`phone pack: ${PHONE}`);
const SITE = path.join(HERE, 'site');
let phone = path.join(WORK, 'phone');
if (PHONE === SITE) phone = thinPhone(SITE, WORK);                 // the whole built page: made small and packed for the phone first
else fs.cpSync(PHONE, phone, { recursive: true, dereference: true, filter: (f) => !f.endsWith('.map') });
if (PHONE !== SITE) {
  fs.writeFileSync(path.join(phone, 'app.js'), fs.readFileSync(path.join(SITE, 'app.js'), 'utf8').replace(/\n\/\/# sourceMappingURL=\S+\s*$/, '\n'));
  fs.copyFileSync(path.join(SITE, 'index.html'), path.join(phone, 'index.html'));
  fs.rmSync(path.join(phone, 'assets/game'), { recursive: true, force: true });
  fs.cpSync(path.join(SITE, 'assets/game'), path.join(phone, 'assets/game'), { recursive: true });
}
const isPhonePack = !!JSON.parse(fs.readFileSync(path.join(phone, 'assets/manifest.json'), 'utf8')).phone_pack;

// the release (asset host): HTTP Range; drops the first connection of each pack half way; offline: refuses
// (a GitHub runner draws a frame in seconds: there the release is slower, so the page's looks and the hero's steps
// have time to happen while it downloads)
const host = { online: false, requests: [], ranges: [], dropped: new Set(), refused: 0, bps: process.env.CI ? 0.25e6 : 0.6e6 };
const hostServer = http.createServer((req, res) => {
  if (!host.online) { host.refused++; req.socket.destroy(); return; }
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1);
  const f = path.join(WORK, 'split', 'packs', name);
  host.requests.push({ name, range: req.headers.range || null });
  if (!/^rathayuga-[a-z0-9]+-[0-9a-f]{12}\.zip$/.test(name) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  const size = fs.statSync(f).size;
  let start = 0, end = size - 1, code = 200;
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (m) { start = Number(m[1]); end = m[2] ? Number(m[2]) : size - 1; code = 206; host.ranges.push({ name, start }); }
  if (start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return; }
  const h = { 'Content-Type': 'application/zip', 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes' };
  if (code === 206) h['Content-Range'] = `bytes ${start}-${end}/${size}`;
  res.writeHead(code, h);
  const drop = !host.dropped.has(name) && start === 0 ? Math.floor(size * 0.45) : Infinity;   // the network drops half way, once
  if (drop !== Infinity) host.dropped.add(name);
  const s = fs.createReadStream(f, { start, end, highWaterMark: 64 * 1024 });
  // (a full socket's "drain" does not end the pause of the pace: a 64 kB chunk always fills it, and the drain used to
  // resume the file at once, so the pace was not kept and both packs came in a few seconds)
  let sent = 0, full = false, paced = false; const t0 = Date.now();
  const go = () => { if (!full && !paced) s.resume(); };
  s.on('data', (chunk) => {
    if (sent + chunk.length > drop) { res.write(chunk.subarray(0, drop - sent)); s.destroy(); setTimeout(() => req.socket.destroy(), 50); return; }
    sent += chunk.length;
    if (!res.write(chunk)) { full = true; s.pause(); }
    const ahead = sent / host.bps * 1000 - (Date.now() - t0);      // about half a MB a second, like a phone on a slow network
    if (ahead > 0) { paced = true; s.pause(); setTimeout(() => { paced = false; go(); }, ahead); }
  });
  res.on('drain', () => { full = false; go(); });
  s.on('end', () => res.end());
});
await new Promise((ok) => hostServer.listen(0, '127.0.0.1', ok));
const hostPort = hostServer.address().port;

const split = spawnSync(process.execPath, [path.join(HERE, 'pack_split.mjs'), phone, path.join(WORK, 'split'), '--url-base', `http://127.0.0.1:${hostPort}/`, '--report', path.join(WORK, 'split_report.json')], { encoding: 'utf8' });
console.log(split.stdout); if (split.status) { console.error(split.stderr); process.exit(1); }
const sp = JSON.parse(fs.readFileSync(path.join(WORK, 'split_report.json'), 'utf8'));
report.split = sp;
const BASE = path.join(WORK, 'split', 'base');
const content = JSON.parse(fs.readFileSync(path.join(BASE, 'assets/content.json'), 'utf8'));
check('the split makes the first pack and the download packs', content.packs.length >= 1 && sp.packs.every((p) => fs.existsSync(path.join(WORK, 'split', 'packs', p.file))), sp.packs.map((p) => `${p.file} ${p.mb} MB`));
if (isPhonePack) check(`the first pack as an APK is under 21 MB (${sp.first_pack.apk_estimate_mb} MB; downloaded later: ${sp.total_download_mb} MB)`, sp.first_pack.apk_estimate_mb < 21, sp.first_pack);
else log(`(not a phone pack: the first pack would be ${sp.first_pack.apk_estimate_mb} MB; give PHONE_SITE for the real sizes)`);
const restOf = (pack) => Object.entries(content.rest).filter(([, id]) => id === pack).map(([r]) => r);
const laterTiles = sp.tiles.filter((t) => !t.first).map((t) => t.id);
check('the people of the cold open and chapter 1 are in the first pack', ['p_sainik', 'arjuna', 'drona', 'kripa', 'o_armoury_master'].every((c) => sp.characters_first.includes(c)), sp.characters_first);

// ------------------------------------------------------------------ 2. the app: its downloader (Java) and its address
const classes = path.join(WORK, 'classes');
const jc = spawnSync('javac', ['-nowarn', '-d', classes, path.join(REPO, 'android/app/src/main/java/com/rathayuga/preview/ContentPacks.java'), path.join(REPO, 'android/test/ContentPacksRun.java')], { encoding: 'utf8' });
if (jc.status) { console.error(jc.stderr); check('the app\'s downloader compiles (javac)', false, jc.stderr.slice(0, 400)); process.exit(1); }
const FILES = path.join(WORK, 'files'), FLAG = path.join(WORK, 'online');
let java = null; const jst = { fake: null, state: '{"online":false,"packs":[]}', done: false, lines: [] };
function startJava() {
  jst.done = false;
  java = spawn('java', ['-cp', classes, 'ContentPacksRun', path.join(BASE, 'assets/content.txt'), FILES, FLAG], { stdio: ['ignore', 'pipe', 'pipe'] });
  let buf = '';
  java.stdout.on('data', (d) => {
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i); buf = buf.slice(i + 1);
      if (l.startsWith('STATE ')) jst.state = l.slice(6); else { jst.lines.push(l); if (l === 'DONE') jst.done = true; if (l.startsWith('LOG')) log('  app: ' + l.slice(4)); }
    }
  });
  java.stderr.on('data', (d) => { const s = String(d); if (!/Picked up/.test(s)) jst.lines.push('ERR ' + s.trim()); });
  return new Promise((ok) => { const t = setInterval(() => { if (jst.state.includes('"packs":[{')) { clearInterval(t); ok(); } }, 100); });
}
const stopJava = () => new Promise((ok) => { if (!java || java.exitCode !== null) return ok(); java.once('exit', ok); java.kill(); });

// MainActivity.serve: the APK's files, then the packs that are in; and the bridge's answer for the page
const appReq = [];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const appServer = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/__bridge/content') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(jst.fake ? jst.fake(JSON.parse(jst.state)) : jst.state); return; }
  const rel = p === '/' ? 'index.html' : p.slice(1);
  if (rel.includes('..')) { res.writeHead(403); res.end(); return; }
  let f = path.join(BASE, rel), from = 'apk';
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) {
    f = null; from = null;
    for (const d of fs.existsSync(FILES) ? fs.readdirSync(FILES) : []) {
      const g = path.join(FILES, d, rel);
      if (fs.existsSync(path.join(FILES, d, '.done')) && fs.existsSync(g) && fs.statSync(g).isFile()) { f = g; from = d; break; }
    }
  }
  appReq.push({ rel, from, t: Date.now() });
  if (!f) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Content-Length': fs.statSync(f).size, 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((ok) => appServer.listen(0, '127.0.0.1', ok));
const appPort = appServer.address().port;

const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// the app's bridge: window.RathayugaContent.state() answers at once, as the Java one does (here: from the test server)
const BRIDGE = () => {
  window.RathayugaContent = { state() { const x = new XMLHttpRequest(); x.open('GET', '/__bridge/content', false); x.send(); return x.responseText; } };
};
async function open(name, query, ctxOpts = { viewport: { width: 1280, height: 720 } }) {
  const ctx = await browser.newContext(ctxOpts);
  await ctx.addInitScript(BRIDGE);
  const page = await ctx.newPage();
  page.setDefaultTimeout(240000);
  const errors = [];
  page.on('pageerror', (e) => { errors.push(`${name} page: ${e}`); console.log('  page error:', String(e).slice(0, 300)); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${name} HTTP ${r.status()}: ${r.url()}`); });
  const from = appReq.length;
  await page.goto(`http://127.0.0.1:${appPort}/?q=${Q}&${query}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 400000 });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const frames = async (n) => { const f0 = await E(() => window.__preview.frames); await page.waitForFunction((f) => window.__preview.frames >= f, f0 + n, { timeout: 120000 }); };
  const shot = async (file, note, still = false) => {
    if (!still) await frames(2);
    const f = path.join(OUT, `${name}_${file}.png`);
    await page.screenshot({ path: f, timeout: 300000 });
    report.shots.push({ file: path.relative(HERE, f), note }); log(`  picture ${path.basename(f)}`);
  };
  const requests = () => appReq.slice(from);
  return { ctx, page, E, frames, shot, errors, requests, close: () => ctx.close() };
}
const C = (P) => P.E(() => window.__preview.content());
const restAsked = (P) => P.requests().filter((r) => content.rest[r.rel] && r.from === null).map((r) => r.rel);

try {
  // ------------------------------------------------------------------ A. first run, no network
  log('A: first run, no network');
  await startJava();
  let P = await open('a_first', 'title=1');
  let { E, page } = P;
  let c = await C(P);
  check('A: the game loads from the first pack alone', (await E(() => window.__preview.ready)) && (await E(() => window.__preview.errors.length)) === 0, await E(() => window.__preview.errors.slice(0, 3)));
  check('A: the page knows the rest is still to come and that there is no network', c.split && c.bridge && !c.ready && !c.online && c.packs.every((p) => p.state === 'waiting'), { split: c.split, bridge: c.bridge, ready: c.ready, online: c.online, packs: c.packs });
  check('A: only the tiles of the first pack are loaded (the others wait for their pack)', laterTiles.every((t) => !c.world.tiles.includes(t)) && c.world.tiles.length >= 1, { loaded: c.world.tiles, later: laterTiles });
  const chipA = await E(() => { const b = document.querySelector('.ct-chip'); return b && { on: b.classList.contains('on'), text: b.textContent }; });
  check('A: the title shows the small chip "More world when online"', chipA && chipA.on && /online/i.test(chipA.text), chipA);
  await P.shot('01_title_offline', 'first run without a network: the title, the chip says the rest comes when online', true);
  // New game: the cold open at the gate, then chapter 1
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__preview.ui.mode() === 'menu');
  await page.waitForSelector('[data-ui="new_game"]', { state: 'visible' });
  await page.click('[data-ui="new_game"]');
  await page.waitForFunction(() => window.__preview.ui.fight().on, null, { timeout: 240000 });
  await sleep(800);
  await P.shot('02_cold_open', 'the cold open at the west gate, on the first pack');
  const coldBodies = await E(() => [...window.__preview.game._game.npcs.values()].map((n) => ({ id: n.npcId, char: n.charId, standIn: !!n.standIn, loaded: !!n.loaded })));
  await E(() => window.__preview.ui.skipFight());
  await page.waitForFunction(() => window.__preview.ui.mode() === 'intro', null, { timeout: 120000 });
  await page.waitForFunction(() => !!document.querySelector('.in-years') || window.__preview.ui.mode() === 'play', null, { timeout: 300000, polling: 200 });
  if ((await E(() => window.__preview.ui.mode())) !== 'play') { await page.keyboard.down('Space'); await sleep(1800); await page.keyboard.up('Space'); }
  await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 180000 });
  await page.waitForFunction(() => window.__preview.game.state().mission === 'stage', null, { timeout: 180000 });
  await page.waitForFunction(() => [...window.__preview.game._game.npcs.values()].every((n) => n.loaded), null, { timeout: 120000 }).catch(() => {});
  const ch01 = await E(() => ({ def: window.__preview.game._game.runner.ctx.def.id, npcs: [...window.__preview.game._game.npcs.values()].map((n) => ({ id: n.npcId, char: n.charId, standIn: !!n.standIn, loaded: !!n.loaded })) }));
  c = await C(P);
  const standInsOf = (list) => list.filter((n) => n.char && c.standIns.some((s) => s.want === n.char));
  check('A: the cold open\'s people in their own bodies (first pack)', coldBodies.length >= 1 && coldBodies.every((n) => !n.standIn) && standInsOf(coldBodies).length === 0, coldBodies);
  check('A: chapter 1 begins; its people in their own bodies, none borrowed', ch01.def === 'ch01_school_of_arms' && ch01.npcs.length >= 3 && ch01.npcs.every((n) => n.loaded && !n.standIn) && standInsOf(ch01.npcs).length === 0, ch01);
  await P.shot('03_ch01', 'chapter 1 at the school of arms, on the first pack');
  // chapter 1 to its end (the test autopilot in the campaign, as test_opening.mjs roam)
  await E(() => { const a = window.__preview.game.autopilot({ campaign: true, simPerFrame: 3 }); a.configure({ campaign: true, count: 1, on: true }); const g = window.__preview.game._game; g.autopilot.status = 'between'; g.autopilot.played = []; });
  let t0 = Date.now(); let a;
  for (;;) {
    await sleep(2000); a = await E(() => window.__preview.game.autopilot().status());
    if (['failed', 'softlock', 'done', 'reached'].includes(a.status) || Date.now() - t0 > 1200000) break;
    if ((Date.now() - t0) % 60000 < 2100) log(`  ch01: ${a.stage} ${Math.round(a.simSeconds)} s ${a.why || ''}`);
  }
  await E(() => window.__preview.game.autopilot().configure({ on: false }));
  check('A: chapter 1 plays to its end with no network (autopilot)', a.played[0] === 'ch01_school_of_arms' && a.status === 'reached', { status: a.status, played: a.played, why: a.why });
  check('A: the pass lends the master\'s horse', await E(() => !!window.__preview.game._game.flags.get('ch01.horse_lent')));
  await page.waitForSelector('.g-screen.pass [data-action="continue"]', { timeout: 30000 }).then(() => page.click('.g-screen.pass [data-action="continue"]')).catch(() => {});
  check('A: no file still to come was asked for, no error', restAsked(P).length === 0 && P.errors.length === 0, { asked: restAsked(P).slice(0, 5), errors: P.errors.slice(0, 4) });
  report.a = { standIns: c.standIns, requests: P.requests().length, hostRefused: host.refused };

  // ------------------------------------------------------------------ B. the network comes, play goes on
  log('B: the network comes');
  host.online = true; fs.writeFileSync(FLAG, '1');
  // the hero walks about while it downloads (a key at a time: one way may be blocked by a person or a wall)
  const KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD']; let k = 0, held = 'KeyW';
  let last = await E(() => window.__preview.state());
  await page.keyboard.down(held);
  let sawGetting = null, movedWhile = false, pauseShot = false, framesWhile = 0, walked = 0;
  const f0 = await E(() => window.__preview.frames);
  let keyF = f0, keyM = 0;          // the frame the key went down, the metres walked since
  t0 = Date.now();
  for (;;) {
    await sleep(700);
    c = await C(P);
    const p = c.packs.find((x) => x.state === 'downloading');
    // (a software-drawn frame takes seconds here: the page's once-a-second look may miss a short "downloading"; the
    // bytes so far it shows are the proof it follows the download)
    if ((p || (c.fraction > 0 && c.fraction < 1)) && !sawGetting) sawGetting = { id: p ? p.id : null, got: c.got, bytes: c.bytes, fraction: +c.fraction.toFixed(2) };
    if (!c.ready) {
      const s = await E(() => window.__preview.state()); const d = Math.hypot(s.x_km - last.x_km, s.y_km - last.y_km) * 1000;
      walked += d; keyM += d; last = s; movedWhile = walked > 0.3;      // (a step a frame, at a few seconds a frame in software)
      // another way only when this one gave nothing in 6 frames (a slow runner draws one frame between two looks: the
      // hero, starting off, had not stepped yet, and the key changed every look)
      const fr = await E(() => window.__preview.frames);
      if (keyM < 0.3 && fr - keyF >= 6) { await page.keyboard.up(held); held = KEYS[++k % 4]; await page.keyboard.down(held); keyF = fr; keyM = 0; }
    }
    if (!pauseShot && c.got > 0 && !c.ready) {
      pauseShot = true; await page.keyboard.up(held);
      await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__preview.ui.mode() === 'pause', null, { timeout: 60000 }).catch(() => {});
      await sleep(900);
      const chip = await E(() => { const b = document.querySelector('.ct-chip'); return b && { on: b.classList.contains('on'), text: b.textContent }; });
      report.b_chip = chip;
      check('B: the pause screen shows the chip with how far the download is and how big it is', chip && chip.on && /\d+% of \d+ MB/.test(chip.text), chip);
      await P.shot('04_pause_downloading', 'the network came: the pause screen\'s chip shows the download', true);
      // the phone is full (Android's words, as ContentPacks.stateJson lets them through): the chip says so, and stops saying it when it goes on
      jst.fake = (s) => { for (const p of s.packs) if (p.state !== 'ready') { p.state = 'waiting'; p.error = 'write failed: ENOSPC No space left on device'; } return JSON.stringify(s); };
      const chipSays = (re) => page.waitForFunction((r) => { const b = document.querySelector('.ct-chip'); return b && b.classList.contains('on') && new RegExp(r).test(b.textContent) ? b.textContent : null; }, re, { timeout: 60000 }).then((h) => h.jsonValue()).catch(() => null);
      const full = await chipSays('No space on the phone'); if (full) await P.shot('04b_pause_no_space', 'no room on the phone: the chip says so', true);
      jst.fake = null; const on = await chipSays('% of|World ready');
      check('B: a phone without room is told, and no longer when the download goes on', full && on, { full, on });
      await page.keyboard.press('Escape'); await page.waitForFunction(() => window.__preview.ui.mode() === 'play', null, { timeout: 60000 }).catch(() => {});
      last = await E(() => window.__preview.state());
      await page.keyboard.down(held);
    }
    if (c.ready || Date.now() - t0 > 600000) break;
  }
  await page.keyboard.up(held);
  framesWhile = (await E(() => window.__preview.frames)) - f0;
  check('B: every pack comes in (downloaded, checked by SHA-256, unpacked)', c.ready && jst.done && c.packs.every((p) => p.state === 'ready'), { packs: c.packs, java: jst.lines.slice(-4) });
  check('B: the page followed the download (bytes so far, or the state "downloading")', !!sawGetting || c.packs.every((p) => p.seen.includes('downloading')), { sample: sawGetting, seen: c.packs.map((p) => p.id + ': ' + p.seen.join(' > ')) });
  check('B: a connection dropped half way was resumed with a Range request', host.dropped.size >= 1 && host.ranges.length >= 1 && host.ranges.every((r) => r.start > 0), { dropped: [...host.dropped], ranges: host.ranges });
  check('B: play went on while it downloaded (frames, the hero walked)', framesWhile >= 3 && movedWhile, { frames: framesWhile, walked_m: +walked.toFixed(1) });
  // the world fills in: the big tiles near the hero (stream()), every prop and animal model, the near trees
  await page.waitForFunction((later) => { const w = window.__preview.content().world; return later.every((t) => w.tiles.includes(t)) && w.trees; }, laterTiles.filter((t) => sp.tiles.find((x) => x.id === t)), { timeout: 300000, polling: 1000 }).catch(() => {});
  await sleep(3000);
  // (on a phone a kind of goods is read when one of it comes near, life.js: here each is asked for, so that all of them are proven to come)
  await E(async () => { const W = window.__preview.game._game.world.props; if (W && W.lazy) await Promise.all([...W.known].map((id) => W.fetch(id))); });
  c = await C(P);
  const man = JSON.parse(fs.readFileSync(path.join(BASE, 'assets/manifest.json'), 'utf8'));
  const nProps = man.life && man.life.props ? man.life.props.catalogue.length : 0, nAnimals = man.life && man.life.animals ? man.life.animals.catalogue.filter((a) => STREET.has(a.id)).length : 0;
  const st = await E(() => window.__preview.state());
  const near = laterTiles.filter((id) => { const t = man.tiles.find((x) => x.id === id); return t && Math.abs(t.x - Math.floor(st.x_km)) <= 1 && Math.abs(t.y - Math.floor(st.y_km)) <= 1; });
  check('B: the big tiles near the hero come into the world', near.every((t) => c.world.tiles.includes(t)), { near, loaded: c.world.tiles });
  check('B: every prop and animal model and the near trees come in', c.world.props === nProps && c.world.animals === nAnimals && c.world.trees, { props: `${c.world.props}/${nProps}`, animals: `${c.world.animals}/${nAnimals}`, trees: c.world.trees });
  const later = ['people1', 'people2', 'town'].flatMap(restOf)[0];
  const got = later ? await E(async (u) => { const r = await fetch(u); const b = new Uint8Array(await r.arrayBuffer()); return { status: r.status, glb: String.fromCharCode(...b.subarray(0, 4)) }; }, later) : null;
  check('B: a character of the download is served from the app\'s files', !later || (got.status === 200 && got.glb === 'glTF'), { file: later, ...got });
  await page.waitForFunction(() => /World ready/.test(document.querySelector('.g-toastline')?.textContent || '') || window.__preview.content().ready, null, { timeout: 20000 }).catch(() => {});
  await P.shot('05_world_in', 'the download is in: the palace quarter and the tree models in the world');
  check('B: no error while the rest came in', P.errors.length === 0, P.errors.slice(0, 4));
  report.b = { requests: host.requests, files: fs.readdirSync(FILES) };
  await P.close();
  await stopJava();

  // ------------------------------------------------------------------ C. offline afterwards: a new launch
  log('C: offline, a new launch');
  host.online = false; fs.rmSync(FLAG, { force: true });
  const asked0 = host.requests.length, refused0 = host.refused;
  await startJava();
  P = await open('c_offline', 'title=0&events=0');
  ({ E, page } = P);
  await E(async () => { const W = window.__preview.game._game.world.props; if (W && W.lazy) await Promise.all([...W.known].map((id) => W.fetch(id))); });
  c = await C(P);
  check('C: everything is there from the start, offline', (await E(() => window.__preview.ready)) && c.ready && c.packs.every((p) => p.state === 'ready'), { ready: c.ready, packs: c.packs });
  const startNear = laterTiles.filter((id) => { const t = man.tiles.find((x) => x.id === id); return t && Math.abs(t.x - Math.floor(man.start.x_km)) <= 1 && Math.abs(t.y - Math.floor(man.start.y_km)) <= 1; });
  check('C: the big tiles round the start load with the rest of the start area', startNear.every((t) => c.world.tiles.includes(t)), { want: startNear, loaded: c.world.tiles });
  check('C: every prop and animal model and the near trees, no borrowed bodies', c.world.props === nProps && c.world.animals === nAnimals && c.world.trees && c.standIns.length === 0, { props: c.world.props, animals: c.world.animals, trees: c.world.trees, standIns: c.standIns });
  const chipC = await E(() => !!document.querySelector('.ct-chip.on'));
  check('C: no chip (nothing to download)', !chipC);
  check('C: the release was never asked (no network needed)', host.requests.length === asked0 && host.refused === refused0, { asked: host.requests.length - asked0, refused: host.refused - refused0 });
  check('C: no error', P.errors.length === 0, P.errors.slice(0, 4));
  await P.shot('06_offline_after', 'offline after the download: a new launch has the whole world');
  await P.close();
} catch (e) {
  failed = true; console.error('FAIL', e); report.crash = String(e && e.stack || e);
} finally {
  await stopJava();
  report.passed = !failed; report.seconds = Math.round((Date.now() - T0) / 1000);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
  await browser.close(); appServer.close(); hostServer.close();
  if (!process.env.DOWNLOAD_KEEP) fs.rmSync(WORK, { recursive: true, force: true }); else log(`work folder kept: ${WORK}`);
  console.log(`${failed ? 'FAILED' : 'PASSED'}: ${report.checks.filter((c) => c.ok).length}/${report.checks.length} checks in ${report.seconds} s`);
  process.exit(failed ? 1 : 0);
}
