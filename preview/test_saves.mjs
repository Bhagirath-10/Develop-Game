// Saves that do not lose the player's game (docs/design/21-open-world-bugs.md P4; src/ui/saves_safe.js, saves.js),
// tested with saves broken on purpose:
//   M1  the newest save broken: Continue opens its copy (.bak); both broken: the save before it; the player is told;
//   M3  a load that breaks half way: back to the title, every save unchanged, no autosave after it;
//   M2  the storage full: the save says "Not saved", the old save stays whole;
//   M4  a newer save with an older clock time is still the one Continue takes (the running number);
//   M8  a save of the first format (no version) opens; one of a newer game is refused with a word;
//   M7  five minutes of quiet free play: an autosave;
//   M9, D14  the mace on his back and the horse he rode come back with the save;
//   M6  all saves to a file and back; a foreign, broken, changed, too big or newer file and a full storage change no
//       save; a header with page code in it is cleaned; the Android app's file bridge (SaveFiles.java) is called;
//   27  a saved height that lies deep under the ground of today (a new hill: docs/design/27-better-map.md) is dropped;
//   O7  a load that hangs: Back to title on the loading screen.
//   cd preview && npm run build && node test_saves.mjs        (CI=1: slow-runner waits)
// Writes preview/out/saves/report.json and pictures; exits 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out', 'saves');
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const SLOW = process.env.CI ? 3 : 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
const report = { checks: [], shots: [] }; let failed = false;
const check = (name, ok, detail) => { report.checks.push({ name, ok: !!ok, detail }); if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 400) : ''}`); };
const say = (s) => console.log(`  [${Math.round((Date.now() - T0) / 1000)} s] ${s}`);

const server = await serve(0); const port = server.address().port;
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];

async function run(name, ctxOpts) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage(); page.setDefaultTimeout(240000 * SLOW);
  page.on('pageerror', (e) => errors.push(`${name}: ${e}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  const E = (fn, a) => page.evaluate(fn, a);
  const S = () => E(() => window.__preview.ui.saves2.state());
  const mode = () => E(() => window.__preview.ui.mode());
  const waitMode = (m) => page.waitForFunction((x) => window.__preview.ui.mode() === x, m, { timeout: 180000 * SLOW });
  const money = () => E(() => window.__preview.game._game.money);
  const setMoney = (v) => E((x) => { window.__preview.game._game.money = x; }, v);
  const save = (slot) => E((s) => window.__preview.ui.saveTo(s), slot);
  const raw = (slot) => E((s) => window.__preview.ui.saves2.raw(s), slot);
  const keys = () => E(() => window.__preview.ui.saves2.keys());
  const edit = (slot, fn) => E(([s, f]) => { const k = Object.keys(localStorage).find((x) => x.endsWith('rathayuga.save.' + s)); const v = JSON.parse(localStorage.getItem(k)); new Function('v', f)(v); localStorage.setItem(k, JSON.stringify(v)); }, [slot, fn]);
  const shot = async (file, note) => {
    await E((k) => window.__preview.draw(k), 2); await page.waitForFunction(() => window.__preview.drawLeft === 0, null, { timeout: 240000 * SLOW });
    const f = path.join(OUT, `${name}_${file}.png`); await page.screenshot({ path: f }); report.shots.push({ file: path.relative(HERE, f), note }); say(path.basename(f));
  };
  // to the title and Continue (Enter on the title continues when a save exists)
  const toTitle = async () => { await E(() => window.__preview.ui._quit()); await waitMode('title'); await sleep(400); };
  const cont = async () => { await E(() => document.querySelector('.ui-modal [data-ui="modal_no"], .ui-modal [data-ui="modal_yes"]')?.click()); await page.keyboard.press('Enter'); await page.waitForFunction(() => ['play', 'title', 'menu'].includes(window.__preview.ui.mode()) && !document.querySelector('.ui-fade.on'), null, { timeout: 180000 * SLOW }); await sleep(800); };

  await page.goto(`http://127.0.0.1:${port}/?q=low&draw=demand&autosave=1&title=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__preview && window.__preview.ui && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 300000 * SLOW });
  check(`${name}: page loaded`, (await E(() => window.__preview.errors.length)) === 0);
  await E(() => window.__preview.ui.skipToPlay());
  await waitMode('play');
  await E(() => { const r = window.__preview.game._game.runner; if (r.ctx) { r.dialogue.stopAll(); r.quit(); } });

  // three saves: manual_01 (11), manual_02 twice (22, then 33: its copy keeps 22)
  await setMoney(11); await save('manual_01');
  await setMoney(22); await save('manual_02');
  await setMoney(33); const okSave = await save('manual_02');
  const seqs = await E(() => ['manual_01', 'manual_02'].map((s) => window.__preview.ui.saves().find((x) => x.slot === s)?.header.seq));
  check(`${name}: saves carry a running number`, okSave && seqs[0] > 0 && seqs[1] > seqs[0], seqs);
  await E(() => window.__preview.ui.saves2.hold());
  // M4: the newest save with an older clock time is still the newest
  await edit('manual_02', "v.header.saved_at = '2001-01-01T00:00:00.000Z';");
  check(`${name}: M4 a newer save with an older clock time is still the one Continue takes`, (await E(() => window.__preview.ui.saves2.pickContinue()))?.slot === 'manual_02');

  // M1: the newest broken: its copy; both broken: the one before it
  await edit('manual_02', 'v.body.heroes.p_sainik.purse.nishka = 999;');
  await toTitle(); await cont();
  let st = await S();
  check(`${name}: M1 the newest save broken: Continue opens its copy and says so`, (await mode()) === 'play' && (await money()) === 22 && st.lastLoad && st.lastLoad.slot === 'manual_02' && st.lastLoad.opened === 'copy', { money: await money(), load: st.lastLoad });
  await shot('opened_copy', 'Continue on a broken save: its copy opened, the toast says so');
  await E(() => window.__preview.ui.saves2.hold());
  await edit('manual_02.bak', 'v.body.heroes.p_sainik.purse.nishka = 998;');
  await toTitle(); await cont();
  st = await S();
  check(`${name}: M1 the save and its copy broken: Continue opens the save before it`, (await mode()) === 'play' && (await money()) === 11 && st.lastLoad && st.lastLoad.slot === 'manual_01' && st.lastLoad.opened === 'older', { money: await money(), load: st.lastLoad });

  // M3: a load that breaks half way: the title, all saves as they were, no autosave
  await E(() => window.__preview.ui.saves2.hold());
  const before = await E(() => Object.fromEntries(window.__preview.ui.saves2.keys().map((k) => [k, localStorage.getItem(k)])));
  await toTitle();
  await E(() => window.__preview.ui.saves2.breakNextLoad());
  await cont();
  await page.waitForFunction(() => window.__preview.ui.mode() === 'title' && !!document.querySelector('.ui-modal'), null, { timeout: 120000 * SLOW }).catch(() => {});
  st = await S();
  const modal = await E(() => document.querySelector('.ui-modal p')?.textContent || '');
  await shot('load_failed', 'a load that broke half way: back on the title, "Your saves are kept"');
  await E(() => window.__preview.ui.saves2.autosave()); await sleep(1500);
  const after = await E(() => Object.fromEntries(window.__preview.ui.saves2.keys().map((k) => [k, localStorage.getItem(k)])));
  const same = JSON.stringify(Object.keys(before).sort()) === JSON.stringify(Object.keys(after).sort()) && Object.keys(before).every((k) => before[k] === after[k]);
  check(`${name}: M3 a load that breaks half way goes back to the title and says so`, st.mode === 'title' && /could not be opened/.test(modal) && st.noAutosave, { mode: st.mode, modal, st });
  check(`${name}: M3 every save is as it was, and no autosave is written after it`, same, { before: Object.keys(before), after: Object.keys(after) });

  // M8: a save of a newer game is refused with a word; one with no version (the first format) opens
  await E(() => document.querySelector('.ui-modal [data-ui="modal_no"], .ui-modal [data-ui="modal_yes"]')?.click());
  await edit('manual_01', 'v.format_version = 99;');
  await E(() => window.__preview.ui.loadSlot('manual_01')); await sleep(600);
  const m8 = await E(() => ({ mode: window.__preview.ui.mode(), modal: document.querySelector('.ui-modal p')?.textContent || '', buttons: [...document.querySelectorAll('.ui-modal button')].map((b) => b.textContent) }));
  check(`${name}: what is only said has one button, OK`, m8.buttons.join() === 'OK', m8.buttons);
  check(`${name}: M8 a save of a newer game is not opened, and the player is told`, m8.mode === 'title' && /newer game/.test(m8.modal), m8);
  await E(() => document.querySelector('.ui-modal [data-ui="modal_no"], .ui-modal [data-ui="modal_yes"]')?.click());
  await edit('manual_01', 'delete v.format_version;');
  await E(() => window.__preview.ui.loadSlot('manual_01')); await waitMode('play'); await sleep(500);
  check(`${name}: M8 a save of the first format (no version) opens`, (await mode()) === 'play' && (await money()) === 11, { money: await money() });

  // M2: the storage full: told, the old save whole
  const m01 = await raw('manual_01');
  await E(() => { window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }; });
  const okFull = await save('manual_01');
  st = await S();
  await shot('not_saved', 'the storage full: "Not saved. Free some space." under the wheel');
  await E(() => { Storage.prototype.setItem = window.__realSet; });
  check(`${name}: M2 a save that does not fit: false, "Not saved" shown, the old save whole`, okFull === false && st.savingBad && /Not saved/.test(st.savingText) && (await raw('manual_01')) === m01, { okFull, st });

  // M7: quiet free play: an autosave every five minutes
  await E(() => window.__preview.ui.saves2.setQuiet(299.5));          // (waited for, not slept: a slow machine draws one picture a second)
  await page.waitForFunction(() => { const l = window.__preview.ui.saves2.state().lastSave; return l && /^auto_/.test(l.slot); }, null, { timeout: 90000 }).catch(() => {});
  st = await S();
  check(`${name}: M7 five minutes of quiet free play: an autosave`, st.lastSave && /^auto_/.test(st.lastSave.slot) && st.lastSave.ok, st.lastSave);

  // M9 and D14: the mace on his back, the horse he rode
  await E(async () => { const h = window.__preview.hero._h; if (!h.mount.horse) await h.mount.spawnHorse(); const x = h.mount.horse; x.pos.copy(h.state.pos).add({ x: 1.5, y: 0, z: 0 }); x.state = 'waiting'; h.mount.mount();
    const w = h.weapons; w.horseCarries = ['spear', 'bow']; w.back = 'mace'; w.selected = 'mace'; w.refresh(); h.satchel.quick = ['item_saktu', null, 'item_water_skin', null]; });
  const kit0 = await E(() => window.__preview.ui.saves2.kit());
  await save('manual_05');
  await E(() => { const h = window.__preview.hero._h; h.mount.dismount(true); const w = h.weapons; w.back = 'bow'; w.horseCarries = ['spear', 'mace']; w.selected = 'sword'; w.refresh(); h.satchel.quick = ['item_apupa', 'item_meal_odana', 'item_water_skin', 'item_herb_paste']; h.mount.horse.pos.x += 400; });
  await E(() => window.__preview.ui.loadSlot('manual_05')); await waitMode('play'); await sleep(800);
  const kit1 = await E(() => { const h = window.__preview.hero._h; return { ...window.__preview.ui.saves2.kit(), d: h.mount.horse ? h.mount.horse.pos.distanceTo(h.state.pos) : null }; });
  check(`${name}: M9 the weapon on his back and the quick slots come back with the save`, kit0.back === 'mace' && kit1.back === 'mace' && kit1.selected === 'mace' && JSON.stringify(kit1.quick) === JSON.stringify(kit0.quick), { kit0, kit1 });
  check(`${name}: D14 the horse he rode is under him again after the load`, kit1.riding && kit1.d !== null && kit1.d < 4, kit1);
  await shot('kit_back', 'after the load: on his horse, the mace on his back');
  // D14 on Retry: the horse left far behind comes to stand beside him
  const hb = await E(() => { const h = window.__preview.hero._h; h.mount.dismount(true); h.mount.horse.pos.x += 200; const ok = window.__preview.ui.saves2.horseBack(); return { ok, d: h.mount.horse.pos.distanceTo(h.state.pos) }; });
  check(`${name}: D14 after a Retry his horse, left far behind, stands beside him`, hb.ok && hb.d < 4, hb);

  // plan 27: a save made before a hill was put there: its height lies deep under the ground of today.  He is put on the ground, in the town, by its
  // houses and out on the land; a height that is only a little lower (a step, a floor) still holds
  {
    const low = await E(() => {
      const P = window.__preview, st = P.state(), out = { n: 0, deep: [], near: null }, X = st.x_km, Y = st.y_km;
      const at = []; for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) at.push([X + i * 0.043, Y + j * 0.039]);
      for (const [x, y] of [[8.35, 3.05], [8.2, 3.1], [2.1, 2.2], [18.7, 7.9], ...at]) {
        const g = P.heightAtKm(x, y); if (g === null) continue;
        for (const d of [2.2, 3, 9]) { P.placeKm(x, y, g - d, 0); const q = P.state(); out.n++; if (q.y < g - 0.6) out.deep.push([+x.toFixed(3), +y.toFixed(3), d, +(q.y - g).toFixed(2)]); }
      }
      const g = P.heightAtKm(X, Y); P.placeKm(X, Y, g + 0.05, 0); out.near = +(P.state().y - g).toFixed(2); return out;
    });
    check(`${name}: a saved height deep under the ground of today is dropped: he stands on the ground`, low.n > 300 && !low.deep.length && Math.abs(low.near) < 0.6, low);
  }

  // M6: all saves to a file, the browser's storage cleared, the file read back: the same game
  {
    const file = await E(async () => JSON.stringify(await window.__preview.ui.saves2.file()));
    const n0 = (await keys()).length;
    await E(() => { for (const k of window.__preview.ui.saves2.keys()) localStorage.removeItem(k); });
    await page.keyboard.press('Escape'); await waitMode('pause');
    await page.click('[data-ui="load"]'); await page.waitForSelector('[data-ui="saves_from_file"]', { timeout: 30000 * SLOW });
    await shot('load_file', 'Load: To file / From file under the saves');
    await page.setInputFiles('.sv-file input[type="file"]', { name: 'rathayuga-saves.json', mimeType: 'application/json', buffer: Buffer.from(file) });
    await page.waitForSelector('.ui-modal [data-ui="modal_yes"]', { timeout: 30000 * SLOW }); await page.click('.ui-modal [data-ui="modal_yes"]'); await sleep(500);
    const n1 = (await keys()).filter((k) => !k.endsWith('.bak') && !k.endsWith('seq')).length;
    await E(() => window.__preview.ui.loadSlot('manual_05')); await waitMode('play'); await sleep(500);
    const k5 = await E(() => window.__preview.ui.saves2.kit());
    check(`${name}: M6 the saves written to a file and read back after the storage was cleared: the same game`, n0 > 0 && n1 >= 3 && k5 && k5.back === 'mace', { n0, n1, k5 });
    // files that are not good: told, and every save stays as it is
    const all = () => E(() => JSON.stringify(window.__preview.ui.saves2.keys().map((k) => [k, localStorage.getItem(k)])));
    const openLoad = async () => { await page.keyboard.press('Escape'); await waitMode('pause'); await page.click('[data-ui="load"]'); await page.waitForSelector('[data-ui="saves_from_file"]', { timeout: 30000 * SLOW }); };
    const modal = async () => { await page.waitForSelector('.ui-modal p', { timeout: 60000 * SLOW }); return E(() => document.querySelector('.ui-modal p').textContent); };
    const yes = async () => { await page.click('.ui-modal [data-ui="modal_yes"]'); await sleep(300); };
    const give = (text) => page.setInputFiles('.sv-file input[type="file"]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    const J = () => JSON.parse(file); const str = JSON.stringify;
    const changed = J(); for (const v of Object.values(changed.saves)) v.body.economy_test = 1;
    const noSum = J(); for (const v of Object.values(noSum.saves)) delete v.checksum;
    const newer = J(); newer.format_version = 9;
    const names = J(); names.saves = { '../x': names.saves.manual_05, manual_99: names.saves.manual_05 };
    await openLoad(); const b0 = await all(); const out = {};
    for (const [k, text, want] of [['foreign', '{"name":"a","version":2}', /No good save/], ['not json', '\u0000\u0001PK junk', /No good save/], ['empty', '', /No good save/], ['cut off', file.slice(0, file.length >> 1), /No good save/],
      ['changed', str(changed), /No good save/], ['no checksum', str(noSum), /No good save/], ['other slots', str(names), /No good save/], ['newer', str(newer), /newer game/], ['too big', ' '.repeat(17 * 1024 * 1024), /too big/]]) {
      await give(text); const m = await modal(); await yes(); out[k] = want.test(m) && (await all()) === b0 ? 'ok' : m;
    }
    check(`${name}: M6 a file that is not good is refused with a word, and every save stays as it is`, Object.values(out).every((v) => v === 'ok'), out);
    // the storage full: all or nothing
    await give(file); await modal();
    await E(() => { window.__realSet = Storage.prototype.setItem; let n = 0; Storage.prototype.setItem = function (k, v) { if (k.includes('rathayuga.save.') && !window.__room && ++n % 3 === 0) { window.__fails = (window.__fails || 0) + 1; if (window.__fails >= 2) window.__room = true; throw new DOMException('full', 'QuotaExceededError'); } return window.__realSet.call(this, k, v); }; });
    await yes(); const full = await modal(); await E(() => { Storage.prototype.setItem = window.__realSet; }); await yes();
    check(`${name}: M6 the storage is full half way: every save is as it was, and the player is told`, /No space/.test(full) && (await E(() => window.__fails)) === 2 && (await all()) === b0, { full });
    // one broken save among good ones, and a header with page code in it (the header has no checksum)
    const part = J(); const m5 = part.saves.manual_05; part.saves.manual_06 = { ...m5, body: { ...m5.body, x: 1 } }; part.saves.chapter_01 = m5; part.story = { reached: 3, endings: ['kuru', 'x'] };
    m5.header = { ...m5.header, thumbnail: 'x" onerror="window.__evil=1', mission: '<img src=x onerror="window.__evil=1">', seq: 1e300 };
    const r = await E((t) => window.__preview.ui.saves2.readFile(t), str(part));
    await give(str(part)); await modal(); await yes(); const partSaid = await modal(); await yes(); await sleep(500);
    const h5 = r.headers.find((h) => h.slot === 'manual_05');
    const now = await E(() => ({ evil: window.__evil || 0, six: !!window.__preview.ui.saves2.raw('manual_06'), ch: !!window.__preview.ui.saves2.raw('chapter_01') }));
    check(`${name}: M6 the good saves of a partly broken file are read, page code in a header is not`, r.left === 1 && !r.slots.includes('manual_06') && h5 && h5.thumbnail === null && !('mission' in h5) && !('seq' in h5) && /Some were broken/.test(partSaid)
      && r.story.reached === 3 && str(r.story.endings) === '["kuru"]' && now.evil === 0 && !now.six && now.ch, { left: r.left, slots: r.slots, h5: h5 && { ...h5, place_name: undefined }, partSaid, now });
    // the Android app: its bridge gets the text, its word comes back to the player
    await E(() => { window.RathayugaFiles = { save: (n, t) => { window.__gave = { n, saves: Object.keys(JSON.parse(t).saves).length }; return 'asked'; } }; });
    await page.click('[data-ui="saves_to_file"]'); await page.waitForFunction(() => window.__gave, null, { timeout: 30000 * SLOW });
    const gave = await E(() => window.__gave); await E(() => window.__rathayugaFile('saved')); const said = await modal(); await shot('file_saved', 'the app wrote the file'); await yes();
    await E(() => window.__rathayugaFile('cancelled')); const quiet = await E(() => !document.querySelector('.ui-modal'));
    await E(() => { delete window.RathayugaFiles; });
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 * SLOW }), page.click('[data-ui="saves_to_file"]')]);
    const text = fs.readFileSync(await dl.path(), 'utf8'); const back = await E((t) => window.__preview.ui.saves2.readFile(t), text);
    check(`${name}: M6 in the app the file goes to its picker, in a browser it is a download; both hold the saves`, /^rathayuga-saves-\d{4}-\d\d-\d\d\.json$/.test(gave.n) && gave.saves >= 3 && /in the file/.test(said) && quiet && back.slots.length === gave.saves && back.left === 0, { gave, said, quiet, dl: dl.suggestedFilename(), back: back.slots });
    await page.keyboard.press('Escape'); await sleep(300); await page.keyboard.press('Escape'); await waitMode('play').catch(() => {});
  }
  // O7: a load that hangs: Back to title
  await E(() => { window.__preview.ui.saves2.stuckAfter(3); window.__preview.ui.saves2.hangNextLoad(); });
  E(() => window.__preview.ui.loadSlot('manual_05')).catch(() => {});
  await page.waitForSelector('[data-ui="load_back"]', { timeout: 60000 * SLOW }).catch(() => {});
  const hang = !!(await page.$('[data-ui="load_back"]'));
  const lie = await E(() => { const v = [...document.querySelectorAll('#loading .ls-tip, #loading .ls-stuck, #loading .bar, #loadtext')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => [e.className || e.id, e.getBoundingClientRect()]); return v.flatMap(([a, p], i) => v.slice(0, i).filter(([, q]) => p.height && q.height && p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom).map(([b]) => a + ' on ' + b)); });
  check(`${name}: O7 its words lie on nothing else of the loading screen`, hang && !lie.length, lie);
  if (hang) { await shot('load_hang', 'a load that hangs: "Still loading…" and Back to title'); await page.click('[data-ui="load_back"]'); await waitMode('title').catch(() => {}); }
  check(`${name}: O7 a load that hangs offers Back to title, and it works`, hang && (await mode()) === 'title', { hang, mode: await mode() });
  await ctx.close();
}

try { await run('desktop', { viewport: { width: 1280, height: 720 } }); } catch (e) { check('the test ran to its end', false, String(e && e.stack || e).slice(0, 600)); }
check('no page errors', errors.length === 0, errors.slice(0, 6));
await browser.close(); server.close();
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
const n = report.checks.filter((c) => c.ok).length;
console.log(`SAVES: ${failed ? 'FAILED' : 'ALL PASSED'} (${n}/${report.checks.length}, ${Math.round((Date.now() - T0) / 1000)} s)`);
process.exit(failed ? 1 : 0);
