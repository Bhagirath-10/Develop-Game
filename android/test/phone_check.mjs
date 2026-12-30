// Phone test of the Android preview app, run by .github/workflows/android.yml on an Android emulator after the app
// was installed and started (android/test/phone_test.sh). It talks to the page inside the app through the WebView's
// devtools socket (debug builds only) with plain CDP over Node's built-in WebSocket, and drives the game with real
// touch input (adb shell input), the way a player's finger would.
//
// The saves go to a file and come back through Android's own file pickers, tapped as a player taps them (doc 21 M6).
//
// Checks: the app starts; the page loads with no errors; it picked the phone quality tier itself; frames keep coming;
// a drag on the left half of the screen walks the hero; the hero's Sneak button crouches him (or RUN runs, ?controls=0); the app did not crash. Pictures of the phone screen and
// report.json go to the folder given as the first argument.
// Load times: the page's own marks (window.__preview.perf.marks: ms to the title, to play, to everything loaded) go to
// report.json (load); Settings > Show performance is switched on with real taps, so the later pictures carry the
// performance readout (FPS, frame time, tier, draws, GPU, load times).
import { execSync } from 'node:child_process';
import fs from 'node:fs';

const OUT = process.argv[2] || 'phone';
const APP = process.env.APP_ID || 'com.rathayuga.preview';          // the store build has its own id (release.yml)
const START = `${APP}/com.rathayuga.preview.MainActivity`;
const WHOLE = process.env.WHOLE === '1';                             // the store build: every file came with the app
fs.mkdirSync(OUT, { recursive: true });
const sh = (c) => execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the emulator can put its own "Pixel is starting" screen (shown while the home app is off) over the game: bring the
// game back to the front whenever another window has the focus
const front = () => {
  // the activity that is really in front (the window focus can still name a home app that was switched off)
  let top = '';
  try { top = sh(`adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'`); } catch { /* none */ }
  if (top && !top.includes(APP)) {
    console.log(`  another app is in front (${top.trim()}): bringing the game back`);
    try { sh(`adb shell am start -n ${START}`); } catch { /* retried next time */ }
    return false;
  }
  return true;
};
const t0 = Date.now(); const secs = () => Math.round((Date.now() - t0) / 1000);
const checks = []; const shots = [];
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${detail === undefined ? '' : JSON.stringify(detail)}`); };
const shot = (name, note) => { front(); execSync(`adb exec-out screencap -p > ${OUT}/${name}.png`); shots.push({ file: `${name}.png`, note }); console.log(`  [${secs()} s] ${name}.png`); };
const finish = (extra = {}) => {
  const ok = checks.length > 0 && checks.every((c) => c.ok);
  fs.writeFileSync(`${OUT}/report.json`, JSON.stringify({ ok, seconds: secs(), checks, shots, ...extra }, null, 1));
  console.log(ok ? 'PHONE TEST OK' : 'PHONE TEST FAILED');
  process.exit(ok ? 0 : 1);
};

// 1. the app is running and its WebView's devtools socket is up
let sock = '';
for (let i = 0; i < 90 && !sock; i++) {
  try { sock = sh(`adb shell cat /proc/net/unix | grep -o 'webview_devtools_remote_[0-9]*' | head -1`); } catch { /* not yet */ }
  if (!sock) await sleep(2000);
}
let pid = ''; try { pid = sh(`adb shell pidof ${APP}`); } catch { /* not running */ }
check('the app starts (process and WebView up)', pid && sock, { pid, sock });
if (!sock) { try { shot('00_no_webview', 'the screen when the WebView did not come up'); } catch { /* no screen */ } finish(); }
sh(`adb forward tcp:9222 localabstract:${sock}`);
for (const c of ['svc power stayon true', 'settings put system screen_off_timeout 2147483647', 'input keyevent KEYCODE_WAKEUP', 'wm dismiss-keyguard']) { try { sh(`adb shell ${c}`); } catch { /* older Android */ } }

// the slow emulator can take a minute or more before the WebView has its page; once in a while the WebView never
// offers one: then the app is started afresh once (as a player would), and the wait begins again
let pages = []; let lastErr = ''; let restarted = false;
const findSock = () => { try { return sh(`adb shell cat /proc/net/unix | grep -o 'webview_devtools_remote_[0-9]*' | head -1`); } catch { return ''; } };
for (let i = 0; i < 135 && !pages.some((p) => p.url.includes('appassets.androidplatform.net')); i++) {
  if (i % 5 === 0) front();
  try { pages = (await (await fetch('http://127.0.0.1:9222/json')).json()).filter((p) => p.type === 'page'); lastErr = ''; } catch (e) { lastErr = String(e && (e.cause || e.message || e)); }
  if (i % 15 === 14) console.log(`  [${secs()} s] waiting for the page: ${pages.length} page(s) ${JSON.stringify(pages.map((p) => p.url))}${lastErr ? ' / ' + lastErr : ''}`);
  if (i === 45 && !restarted && !pages.some((p) => p.url.includes('appassets.androidplatform.net'))) {
    restarted = true;
    console.log(`  [${secs()} s] no game page after 90 s: starting the app afresh`);
    try { shot('00_before_restart', 'the screen when the page had not come after 90 s'); } catch { /* no screen */ }
    try { sh(`adb shell am force-stop ${APP}`); await sleep(2000); sh(`adb shell am start -W -n ${START}`); } catch (e) { console.log('  restart failed: ' + e); }
    let s2 = ''; for (let k = 0; k < 30 && !s2; k++) { s2 = findSock(); if (!s2) await sleep(2000); }
    if (s2) { try { sh('adb forward --remove tcp:9222'); } catch { /* none */ } sh(`adb forward tcp:9222 localabstract:${s2}`); }
  }
  await sleep(2000);
}
const pg = pages.find((p) => p.url.includes('appassets.androidplatform.net')) || pages[0];
check('the game page is open in the app', pg && pg.url.includes('appassets.androidplatform.net'), { seconds: secs(), url: pg && pg.url, restarted, error: lastErr || undefined });
if (!pg) { shot('00_no_page', 'the screen when the game page did not open'); finish(); }

// The devtools connection to the page. On the slow emulator it can drop or point at a page the WebView has since
// replaced, so a call that gets no answer reconnects to the current game page and tries again.
let ws = null; let nid = 0; const pend = new Map(); let reconnects = 0;
const connect = async () => {
  try { if (ws) ws.close(); } catch { /* already closed */ }
  let list = [];
  try { list = (await (await fetch('http://127.0.0.1:9222/json')).json()).filter((p) => p.type === 'page'); } catch { /* not yet */ }
  const t = list.find((p) => p.url.includes('appassets.androidplatform.net'));
  if (!t) { console.log(`  [${secs()} s] no game page in the devtools list: ${JSON.stringify(list.map((p) => p.url))}`); ws = null; return false; }
  const w = new WebSocket(t.webSocketDebuggerUrl);
  const ok = await new Promise((res) => { w.onopen = () => res(true); w.onerror = () => res(false); setTimeout(() => res(false), 20000); });
  if (!ok) { console.log(`  [${secs()} s] devtools connection failed`); ws = null; return false; }
  w.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
  w.onclose = () => { if (ws === w) { console.log(`  [${secs()} s] devtools connection closed`); ws = null; } };
  ws = w; return true;
};
const ev1 = (expr, ms) => new Promise((ok) => {
  if (!ws) return ok({ lost: true });
  const id = ++nid; const timer = setTimeout(() => { pend.delete(id); ok({ lost: true }); }, ms);
  pend.set(id, (d) => {
    clearTimeout(timer);
    if (d.result && d.result.exceptionDetails) console.log(`  [${secs()} s] page error in a test call: ${JSON.stringify(d.result.exceptionDetails).slice(0, 300)}`);
    ok({ value: d.result && d.result.result ? d.result.result.value : undefined });
  });
  try { ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true, awaitPromise: true } })); } catch { clearTimeout(timer); pend.delete(id); ok({ lost: true }); }
});
const ev = async (expr) => {
  for (let k = 0; k < 3; k++) {
    const r = await ev1(expr, 60000);
    if (!r.lost) return r.value;
    reconnects++; console.log(`  [${secs()} s] no answer from the page: reconnecting (${reconnects})`);
    await connect();
  }
  return undefined;
};
if (!(await connect())) { await sleep(5000); await connect(); }
const status = () => ev(`(() => { const p = window.__preview; return p ? { ready: !!p.ready, frames: p.frames, errors: (p.errors || []).slice(0, 5) } : null; })()`);

// 2. the page loads (assets from inside the APK) with no errors
let st = null;
const deadline = Date.now() + 12 * 60 * 1000;
while (Date.now() < deadline) {
  front();
  st = await status();
  console.log(`  [${secs()} s] loading: ${JSON.stringify(st)}`);
  if (st && (st.ready || st.errors.length)) break;
  await sleep(5000);
}
check('the game loads inside the app', st && st.ready, { seconds: secs(), ...(st || {}) });
// time to the title and to everything loaded, as the page counted them (the title comes first, the rest streams in)
const marks = await ev('window.__preview.perf ? { ...window.__preview.perf.marks } : null');
const load = marks ? { title_ms: marks.title ?? null, all_ms: marks.all ?? null, marks } : null;
check('time to the title recorded (before everything was loaded)', load && typeof load.title_ms === 'number' && load.title_ms <= (load.all_ms ?? Infinity), load);
check('no errors while loading', st && !st.errors.length, st && st.errors);
// the APK holds the first pack; the rest is listed for the app's downloader, and the page asks the app how far it is
// (window.RathayugaContent, ContentBridge.java). phone_test.sh turns the network off: the first run is played offline.
const cs = await ev(`(() => { const c = window.__preview.content && window.__preview.content(); return c && { split: c.split, bridge: c.bridge, ready: c.ready, online: c.online, packs: c.packs.map((p) => p.id + ':' + p.state), tiles: c.world && c.world.tiles }; })()`);
if (WHOLE) check('the whole game came with the app: nothing is left to download', cs && !cs.split && cs.packs.length === 0, cs);
else check('the first pack plays; the page asks the app about the rest (offline: it waits)', cs && cs.split && cs.bridge && cs.packs.length > 0, cs);
if (!st || !st.ready) { shot('01_not_loaded', 'the screen when the game did not load'); finish(); }

// 3. frames keep coming (the game is running, not frozen)
const f0 = (await status()).frames; await sleep(20000); const s1 = await status();
const q = await ev('window.__preview.quality()');
const touch = await ev(`({ coarse: matchMedia('(pointer: coarse)').matches, maxTouchPoints: navigator.maxTouchPoints, help: getComputedStyle(document.getElementById('help')).display })`);
check('the phone layout is on (touch buttons, no keyboard help)', touch && touch.help === 'none', touch);
check('frames keep coming (not frozen)', s1.frames > f0 + 5, { frames_in_20s: s1.frames - f0, fps: q && q.fps, tier: q && q.tier, why: q && q.why });
// what players get: the page chose the phone tier by itself (no ?q= in the app), drawn straight to the screen, 30 frames a
// second at most (about 1100 px across here: the emulator has no graphics chip; a real phone gets full HD)
check('the page picked the phone tier by itself', q && q.tier === 'phone' && q.auto === true && q.cap === 30, q && { tier: q.tier, auto: q.auto, why: q.why, cap: q.cap, buffer: q.buffer, pixelRatio: q.pixelRatio });
shot('01_loaded', 'the app just after the game loaded');

// screen size in the units adb input uses (the app is full screen and landscape)
const scr = await ev('({ w: Math.round(innerWidth * devicePixelRatio), h: Math.round(innerHeight * devicePixelRatio), dpr: devicePixelRatio })');
const W = scr.w, H = scr.h;
const state = () => ev('window.__preview.state()');
const dist = (a, b) => Math.hypot((a.x_km - b.x_km) * 1000, (a.y_km - b.y_km) * 1000);

// close any system box (e.g. "isn't responding") that would swallow the touches
// the emulator's screen awake and unlocked: a screen that went dark (or the lock screen after a System UI restart)
// takes every touch and shows black in the pictures, while the game runs on behind it
const screenOn = () => { try { return /mWakefulness=Awake/.test(sh('adb shell dumpsys power | grep -m1 mWakefulness')); } catch { return null; } };
const wake = () => {
  for (const c of ['svc power stayon true', 'settings put system screen_off_timeout 2147483647', 'input keyevent KEYCODE_WAKEUP', 'wm dismiss-keyguard']) { try { sh(`adb shell ${c}`); } catch { /* older Android */ } }
};
const closeDialogs = () => { wake(); front(); try { sh('adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS'); } catch { /* none */ } };
console.log(`  screen awake before the touch checks: ${screenOn()}`);
closeDialogs();
console.log(`  screen awake after waking it: ${screenOn()}`);
// before every touch: the game must be the app in front (the emulator's "Pixel is starting" screen comes and goes);
// returns true when another screen had to be pushed away, so a touch check can be tried once more
const inFront = async () => {
  let pushed = false;
  if (screenOn() === false) { console.log('  the screen had gone dark: waking it'); wake(); await sleep(2000); pushed = true; }
  for (let k = 0; k < 20; k++) {
    if (front()) { if (pushed) { await sleep(3000); await ev('1'); } return pushed; }
    pushed = true; await sleep(3000);
  }
  return pushed;
};

// 3a. first launch on a phone: "Who is playing?" (the name is filled in): a real tap on Play makes the player
const whoMode = await ev('window.__preview.ui ? window.__preview.ui.mode() : null');
if (whoMode === 'who') {
  await inFront();
  let pb = null;
  for (let k = 0; k < 20 && !pb; k++) { pb = await ev(`(() => { const e = document.querySelector('[data-ui="who_play"]'); if (!e) return null; const r = e.getBoundingClientRect(); if (r.width < 1) return null; return { x: (r.left + r.width / 2) * devicePixelRatio, y: (r.top + r.height / 2) * devicePixelRatio }; })()`); if (!pb) await sleep(1000); }
  if (pb) { sh(`adb shell input tap ${Math.round(pb.x)} ${Math.round(pb.y)}`); await sleep(3000); }
  const after = await ev('window.__preview.ui.mode()');
  check('first launch: a tap on Play on "Who is playing?" goes to the title', after === 'title', { button: !!pb, after });
  shot('01a_who', 'first launch: who is playing');
}
// 3b. the title screen (preview/src/ui) answers a real tap with the main menu; then straight into play for the touch checks
const ui0 = await ev('window.__preview.ui ? window.__preview.ui.mode() : null');
if (ui0 === 'title') {
  await inFront();
  sh(`adb shell input tap ${Math.round(W / 2)} ${Math.round(H / 2)}`);
  await sleep(2500);
  const ui1 = await ev('window.__preview.ui.mode()');
  check('a tap on the title opens the main menu', ui1 === 'menu', { before: ui0, after: ui1 });
  // the menu rows fade in: wait until "New game" is fully shown on screen before the picture (the emulator draws
  // about one frame a second), and check that it really is there to tap
  const seen = `(() => { const e = document.querySelector('[data-ui="new_game"]'); if (!e) return null; const r = e.getBoundingClientRect();
    let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return { shown: false }; o *= Number(cs.opacity); }
    return { shown: o > 0.95 && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight, opacity: +o.toFixed(2), text: e.textContent.trim() }; })()`;
  let row = null; const tm = Date.now();
  for (let k = 0; k < 20 && !(row && row.shown); k++) { row = await ev(seen); if (!(row && row.shown)) await sleep(1000); }
  check('the main menu rows are on screen ("New game" shown)', row && row.shown, { ...(row || {}), waited_s: Math.round((Date.now() - tm) / 1000) });
  shot('01b_menu', 'the main menu after a tap on the title');
  // Settings > Show performance with real taps; the readout stays on for the rest of the pictures
  const at = (sel) => ev(`(() => { const e = document.querySelector('${sel}'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: (r.left + r.width / 2) * devicePixelRatio, y: (r.top + r.height / 2) * devicePixelRatio }; })()`);
  const tapAt = async (p) => { await inFront(); sh(`adb shell input tap ${Math.round(p.x)} ${Math.round(p.y)}`); };
  const sb = await at('[data-ui="settings"]');
  if (sb) { await tapAt(sb); await sleep(3000); }
  const tg = await at('[data-ui="set_show_perf"] .set-ctl');
  if (tg) { await sleep(1000); const tg2 = await at('[data-ui="set_show_perf"] .set-ctl'); await tapAt(tg2 || tg); await sleep(3000); }
  const pfo = await ev(`(() => { const b = document.querySelector('.perf-box'); return { on: window.__preview.ui.settings().show_perf, shown: !!b && getComputedStyle(b).display !== 'none', text: b ? b.textContent : '' }; })()`);
  check('Settings > Show performance shows the readout (FPS, tier, draws, GPU, load times)', pfo && pfo.on === true && pfo.shown && /FPS/.test(pfo.text) && /load: title/.test(pfo.text), pfo && { on: pfo.on, shown: pfo.shown, text: pfo.text });
  shot('01c_perf', 'Settings with the performance readout switched on');
  await ev('window.__preview.ui.skipToPlay()');
  await sleep(2000);
}

// 4. a finger held and pushed up on the left half walks the hero (tried once more if another screen came in front)
const x = Math.round(W * 0.2), y0 = Math.round(H * 0.72), y1 = Math.round(H * 0.5);
let a, b;
for (let attempt = 0; attempt < 2; attempt++) {
  await inFront();
  a = await state();
  sh(`adb shell input motionevent DOWN ${x} ${y0}`);
  for (let k = 1; k <= 4; k++) { sh(`adb shell input motionevent MOVE ${x} ${Math.round(y0 + (y1 - y0) * k / 4)}`); await sleep(150); }
  await sleep(6000);
  if (attempt === 0) shot('02_walking', 'walking: a finger held on the left half of the screen');
  await sleep(4000);
  sh(`adb shell input motionevent UP ${x} ${y1}`);
  await sleep(1500);
  b = await state();
  const ok = a && b && dist(a, b) > 1;
  if (ok || !(await inFront())) break;
  console.log('  another screen covered the game during the walk: walking again');
}
check('a drag on the left half walks the hero', a && b && dist(a, b) > 1, a && b ? { moved_m: +dist(a, b).toFixed(2), from: [a.x_km, a.y_km], to: [b.x_km, b.y_km], fps: b.fps } : { a, b });

// 5. a drag on the right half turns the camera (the view changes, the hero stays put)
const yawOf = 'window.__preview.state().camYaw';
const rx = Math.round(W * 0.7), ry = Math.round(H * 0.45);
let turn = null;
for (let attempt = 0; attempt < 2; attempt++) {
  closeDialogs(); await inFront();
  const c0 = await ev(yawOf);
  // a slow finger: at under 1 frame a second the WebView merges quick moves into one, so move in steps and hold
  sh(`adb shell input motionevent DOWN ${rx} ${ry}`);
  for (let k = 1; k <= 6; k++) { sh(`adb shell input motionevent MOVE ${Math.round(rx - W * 0.04 * k)} ${ry}`); await sleep(1500); }
  sh(`adb shell input motionevent UP ${Math.round(rx - W * 0.24)} ${ry}`);
  await sleep(2000);
  const c1 = await ev(yawOf);
  turn = (typeof c0 === 'number' && typeof c1 === 'number') ? Math.abs(Math.atan2(Math.sin(c1 - c0), Math.cos(c1 - c0))) : null;
  if ((turn !== null && turn > 0.05) || !(await inFront())) break;
  console.log('  another screen covered the game during the camera drag: dragging again');
}
check('a drag on the right half turns the camera', turn !== null && turn > 0.05, { turned_rad: turn === null ? null : +turn.toFixed(3) });
shot('03_looked', 'after turning the camera with a drag on the right half');

// 6. the hero's touch buttons (src/ui/controls.js): the Sneak button crouches the hero and stands him up again; without
// the hero's controls (?controls=0) the old RUN button switches to running
const heroCtl = await ev('!!(window.__preview && window.__preview.hero)');
if (heroCtl) {
  const where = `(() => { const e = document.querySelector('#hero-ui .hc-btn[data-hc="second"].on'); if (!e) return null; const s = getComputedStyle(e); const rc = e.getBoundingClientRect(); return { shown: s.display !== 'none' && s.visibility !== 'hidden' && rc.width > 0, x: (rc.left + rc.width / 2) * devicePixelRatio, y: (rc.top + rc.height / 2) * devicePixelRatio }; })()`;
  const tapBtn = async (b) => { closeDialogs(); await inFront(); sh(`adb shell input tap ${Math.round(b.x)} ${Math.round(b.y)}`); await sleep(3000); };
  const crouched = () => ev('window.__preview.hero.state().crouch');
  let b = await ev(where); for (let k = 0; k < 10 && !(b && b.shown); k++) { await sleep(1000); b = await ev(where); }
  b = await ev(where);
  check('the hero\'s touch buttons are on screen (Sneak)', b && b.shown, b);
  if (b && b.shown) {
    await tapBtn(b); const c1 = await crouched();
    shot('03b_sneak', 'the hero sneaking after a tap on Sneak');
    b = await ev(where); if (b && b.shown) await tapBtn(b); const c2 = await crouched();
    check('tapping Sneak crouches the hero, tapping again stands him up', c1 === true && c2 === false, { after_first_tap: c1, after_second_tap: c2 });
  }
} else {
  const r = await ev(`(() => { const e = document.getElementById('run'); const s = getComputedStyle(e); const rc = e.getBoundingClientRect(); return { shown: s.display !== 'none', x: (rc.left + rc.width / 2) * devicePixelRatio, y: (rc.top + rc.height / 2) * devicePixelRatio, text: e.textContent }; })()`);
  check('the RUN button is on screen', r && r.shown, r);
  if (r && r.shown) {
    closeDialogs(); await inFront();
    sh(`adb shell input motionevent DOWN ${Math.round(r.x)} ${Math.round(r.y)}`); await sleep(1200);
    sh(`adb shell input motionevent UP ${Math.round(r.x)} ${Math.round(r.y)}`);
    await sleep(4000);
    const t = await ev(`document.getElementById('run').textContent`);
    check('tapping RUN switches to running', t === 'WALK', { before: r.text, after: t });
  }
}

// 6b. all saves to a file and back through Android's own pickers (SaveFiles.java, preview/src/ui/saves_safe.js).  The
// picker is another app: its buttons are found in the window list Android keeps (uiautomator) and tapped.
{
  const topApp = () => { try { return sh(`adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'`); } catch { return ''; } };
  const node = (re) => {               // the first node whose text or label fits, and its middle
    let x = ''; try { sh('adb shell uiautomator dump /sdcard/window.xml'); x = sh('adb shell cat /sdcard/window.xml'); } catch { return null; }
    for (const m of x.matchAll(/<node [^>]*>/g)) {
      const at = (k) => (m[0].match(new RegExp(`${k}="([^"]*)"`)) || [])[1] || '';
      const b = at('bounds').match(/\d+/g); if (!b || !(re.test(at('text')) || re.test(at('content-desc')))) continue;
      return { x: (Number(b[0]) + Number(b[2])) / 2, y: (Number(b[1]) + Number(b[3])) / 2, text: at('text') };
    }
    return null;
  };
  const until = async (fn, s) => { for (let k = 0; k < s / 2; k++) { const r = await fn(); if (r) return r; await sleep(2000); } return null; };
  const inPicker = () => until(() => /documentsui/i.test(topApp()), 60);
  const tapNode = async (re, s = 60) => { const n = await until(() => node(re), s); if (n) sh(`adb shell input tap ${Math.round(n.x)} ${Math.round(n.y)}`); return n; };
  const onPage = (sel) => ev(`(() => { const e = document.querySelector('${sel}'); if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return r.width < 1 ? null : { x: (r.left + r.width / 2) * devicePixelRatio, y: (r.top + r.height / 2) * devicePixelRatio }; })()`);
  const tapPage = async (sel) => { const p = await until(() => onPage(sel), 40); if (!p) return false; await inFront(); const q2 = (await onPage(sel)) || p; sh(`adb shell input tap ${Math.round(q2.x)} ${Math.round(q2.y)}`); return true; };
  const modalText = (re) => until(async () => { const t = await ev(`document.querySelector('.ui-modal p')?.textContent || ''`); return t && re.test(t) ? t : null; }, 90);
  const pic = (name, note) => { try { execSync(`adb exec-out screencap -p > ${OUT}/${name}.png`); console.log(`  [${secs()} s] ${name}.png (${note})`); } catch { /* no picture */ } };
  const saved = () => ev(`(() => { const r = window.__preview.ui.saves2.raw('manual_01'); return r ? JSON.parse(r).header.saved_at : null; })()`);
  closeDialogs(); await inFront();
  await ev(`window.__preview.ui.saveTo('manual_01')`); const at0 = await saved();
  await ev(`window.__preview.ui.pause('load')`); await sleep(3000);
  const t1 = await tapPage('[data-ui="saves_to_file"]'); const p1 = t1 && (await inPicker());
  const s1b = p1 ? await tapNode(/^save$/i) : null; pic('05_save_picker', 'Android asks where the saves go');
  const said = s1b ? await modalText(/in the file/) : null;
  let onDisk = ''; try { onDisk = sh(`adb shell "find /sdcard/ -name 'rathayuga-saves-*' -size +0 2>/dev/null"`); } catch { /* none */ }
  check('To a file: Android\'s own picker opens, and the saves are written where it says', at0 && said && /rathayuga-saves-/.test(onDisk), { saved_at: at0, button: t1, picker: !!p1, save: s1b, said, onDisk, top: said ? undefined : topApp().trim() });
  if (said) {
    await tapPage('.ui-modal [data-ui="modal_yes"]'); await sleep(1500);
    await ev(`(() => { for (const k of window.__preview.ui.saves2.keys()) localStorage.removeItem(k); })()`); const gone = await saved();
    const t2 = await tapPage('[data-ui="saves_from_file"]'); const p2 = t2 && (await inPicker());
    await sleep(2000); pic('05_open_picker', 'Android asks which file');
    let f = p2 ? await tapNode(/^rathayuga-saves-/, 30) : null;
    const ask = f ? await modalText(/Replace saves/) : null;
    if (ask) await tapPage('.ui-modal [data-ui="modal_yes"]');
    const done = ask ? await modalText(/read from the file/) : null; const back = await saved();
    if (done) { shot('05_saves_back', 'the saves came back from the file'); await tapPage('.ui-modal [data-ui="modal_yes"]'); }
    check('From a file: the file is picked in Android\'s own picker, and the deleted save is back', gone === null && done && back === at0, { gone, picker: !!p2, file: f, ask, done, back, top: done ? undefined : topApp().trim() });
  }
  if (!front()) await sleep(4000);
  await ev(`window.__preview.ui.resume()`); await sleep(2000);
}

// 7. still no errors and no crash
const lost = await ev('window.__preview.three.renderer.getContext().isContextLost()');
check('the 3D graphics are still running (WebGL context not lost)', lost === false, { lost });
const end = await status();
check('no errors while playing', end && !end.errors.length, end && end.errors);
let crash = ''; try { crash = sh('adb logcat -d -b crash'); } catch { /* none */ }
// only the game's own crashes count (the emulator's system screens crash now and then on their own); those are listed
const ours = crash.split(/(?=FATAL EXCEPTION|\*\*\* \*\*\* \*\*\*)/).filter((b) => b.includes(APP));
const others = [...new Set([...crash.matchAll(/Process: ([\w.:]+)/g)].map((m) => m[1]))].filter((p) => !p.startsWith(APP));
if (others.length) console.log(`  other apps crashed on the emulator (not counted): ${others.join(', ')}`);
check('the app did not crash', ours.length === 0, ours.length ? ours.join('').slice(0, 400) : (others.length ? { other_apps: others } : ''));
shot('04_end', 'the end of the test');
try { if (ws) ws.close(); } catch { /* closed */ }
const perfText = await ev(`(() => { const b = document.querySelector('.perf-box'); return b ? b.textContent : null; })()`);
const marksEnd = await ev('window.__preview.perf ? { ...window.__preview.perf.marks, long: { ...window.__preview.perf.long } } : null');
if (perfText) console.log('  performance readout at the end:\n' + perfText);
// 8. the problem report (preview/src/ui/report.js): the app is killed while it plays, as a crash would end it; after the
// new start the report knows of it, and Android's own word for the end is there (DeviceBridge.about)
{
  const about = await ev('window.RathayugaDevice.about()'); let a = null; try { a = JSON.parse(about); } catch { /* none */ }
  check('the report knows the phone and the app version', a && a.model && a.version && a.sdk > 0, about);
  const was = await ev('window.__preview.report.counts()'); await sleep(9000);          // (the page writes it every 5 s)
  sh(`adb shell am force-stop ${APP}`); await sleep(2500); sh(`adb shell am start -W -n ${START}`);
  let s2 = ''; for (let k = 0; k < 40 && !s2; k++) { s2 = findSock(); if (!s2) await sleep(2000); }
  if (s2) { try { sh('adb forward --remove tcp:9222'); } catch { /* none */ } sh(`adb forward tcp:9222 localabstract:${s2}`); }
  let now = null; for (let k = 0; k < 40 && !now; k++) { await sleep(3000); if (!ws && !(await connect())) continue; now = await ev('window.__preview && window.__preview.report ? { ...window.__preview.report.counts(), text: window.__preview.report.text().slice(0, 1500), about: window.RathayugaDevice.about() } : null'); }
  check('killed while playing: after the new start the report says so', was && now && now.crash === was.crash + 1, { was, now });
  if (now) console.log('  the report:\n' + now.text);
}
finish({ screen: scr, quality: q, reconnects, load: { ...(load || {}), end: marksEnd }, perf_readout: perfText });
