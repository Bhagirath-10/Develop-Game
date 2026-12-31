// Karna has no crown and no king's gold before Duryodhana makes him king of Anga (disguise.js crownless, townsfolk.js kingly), and has them from
// that moment on: in the scene itself, after a reload, and in later chapters.  Looked at from 2, 5, 14 and 30 metres, the whole body and the
// simple one; what he was born with (his armour, his earrings) and his bow stay on.   (the rule for all missions, without a browser: test_disguise.mjs)
//   cd preview && npm run build && node test_karna_crown.mjs     Pictures: out/karna_crown/
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';
const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'karna_crown'); fs.mkdirSync(OUT, { recursive: true }); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0; const check = (name, ok, more) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${more === undefined ? '' : ' ' + JSON.stringify(more).slice(0, 800)}`); };
const server = await serve(0), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let page, E; const errors = [];
const open = async (mission) => {
  if (page) await page.context().close(); const ctx = await browser.newContext({ viewport: { width: 800, height: 400 }, isMobile: true, hasTouch: true }); page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 300))); E = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:${port}/?q=phone&mission=${mission}`, { waitUntil: 'load' }); await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { timeout: 600000 });
  await E(async (m) => { const G = window.__preview.game, g = G._game; for (let i = 0; i < 90 && !g.runner.ctx; i++) { G.army().start(m); await new Promise((r) => setTimeout(r, 1000)); }
    window.__karna = () => [...g.npcs.values()].find((n) => n.npcId === 'npc_karna' && !n.gone && n.rig);
    window.__wears = () => { const n = window.__karna(); if (!n) return null; const o = { crown: 0, armlet: 0, kavacha: 0, earring: 0, bow: 0 }; n.rig.root.traverse((x) => { if (!x.isMesh || x.name === 'far_body' || x.userData.joined || x.userData.away || !x.parent) return; const s = (x.userData && x.userData.name) || x.name; for (const [k, re] of [['crown', /^mukuta/], ['armlet', /^armlet/], ['kavacha', /kavacha/], ['earring', /^earring/], ['bow', /^bow/]]) if (re.test(s)) o[k]++; });
      const f = n.rig.far && n.rig.far.mesh, runs = f && f.geometry.userData.runs, A = f && f.geometry.index && f.geometry.index.array; o.simple = runs ? runs.filter((r) => /^mukuta|^armlet/.test(r.name) && A.some((v) => v >= r.v0 && v < r.v1)).length : null; o.model = n.model; o.stage = g.runner.ctx && g.runner.ctx.stageId; return o; };
    // he before the lens, m metres off; simple: his light body, else the one the game would take
    window.__draw = (m, simple) => { const P = window.__preview, T = P.three, C = T.crowd, cam = T.camera, n = window.__karna(), p = n.obj.getWorldPosition(cam.position.clone()), q0 = cam.quaternion.clone(), p0 = cam.position.clone(), y = n.obj.rotation.y + 0.45, was = []; for (const x of g.npcs.values()) if (x !== n && x.obj && x.obj.visible) { was.push(x.obj); x.obj.visible = false; } const hero = P.hero.obj, hv = hero && hero.visible; if (hero) hero.visible = false;
      cam.position.set(p.x + Math.sin(y) * m, p.y + 1.55, p.z + Math.cos(y) * m); cam.lookAt(p.x, p.y + (m < 4 ? 1.35 : 1), p.z); cam.updateMatrixWorld(); const s = C.staged; C.staged = false; C.force = simple ? 'all' : false; for (let i = 0; i < 3; i++) T.updateCrowd(cam); n.obj.updateMatrixWorld(true); for (let i = 0; i < 2; i++) T.look.render(0, p, 0); const url = T.renderer.domElement.toDataURL('image/png'), whole = n.rig.detailOn !== false;
      C.force = false; C.staged = s; for (const o of was) o.visible = true; if (hero) hero.visible = hv; cam.position.copy(p0); cam.quaternion.copy(q0); return { url, whole }; }; }, mission);
};
const jump = async (stage, line) => { await E((s) => window.__preview.game.army().jump(s), stage); const end = Date.now() + 240000; for (;;) { const ok = await E((l) => { const g = window.__preview.game._game, n = window.__karna(), D = g.runner.dialogue; if (!n || !n.loaded) return false; if (l == null) return true; return !!D.cur && D.cur.conv.id === 'c_consecration' && D.line >= l; }, line); if (ok) break; if (Date.now() > end) { console.log('  (waited in vain for ' + stage + ')'); break; } await sleep(100); } await sleep(400); };
const shots = async (name) => { const out = {}; for (const [m, simple] of [[2.2, false], [5, false], [5, true], [14, false], [30, false]]) { const r = await E(([m, s]) => window.__draw(m, s), [m, simple]), f = `${name}_${m}m_${r.whole ? 'whole' : 'simple'}.png`; out[f] = 1; fs.writeFileSync(path.join(OUT, f), Buffer.from(r.url.split(',')[1], 'base64')); } console.log('  ' + Object.keys(out).join(' ')); };
const bare = (w) => !!w && w.crown === 0 && w.armlet === 0 && w.kavacha > 0 && w.earring > 0 && w.bow > 0 && w.simple === 0, king = (w) => !!w && w.crown > 0 && w.armlet > 0 && w.kavacha > 0 && w.simple > 0;

await open('ch02_crowd_guard'); await jump('the_stranger'); let w = await E(() => window.__wears()); check('chapter 2, the stranger steps out of the crowd: no crown, no armlets; armour, earrings and bow', bare(w), w); await shots('1_stranger');
await open('ch02_karnas_challenge'); await jump('challenge'); w = await E(() => window.__wears()); check('he challenges Arjuna: no crown', bare(w), w); await shots('2_challenge');
// (as his part would look with it on: the pictures side by side)
await jump('consecration', 0); w = await E(() => window.__wears()); check('the priest speaks: not yet', bare(w), w);
// (the words go on by themselves: what he wears is read in the page with every line)
w = await E(async () => { const g = window.__preview.game._game, end = Date.now() + 200000; for (;;) { const D = g.runner.dialogue; if (D.cur && D.cur.conv.id === 'c_consecration' && D.line >= 1) { await new Promise((r) => setTimeout(r, 60)); return window.__wears(); } if (Date.now() > end || g.runner.ctx.stageId !== 'consecration') return { late: g.runner.ctx.stageId }; await new Promise((r) => setTimeout(r, 40)); } }); if (w && w.stage !== 'consecration') w = null; check('"What can I give you in return for a kingdom?": crowned before everybody', king(w), w); await shots('3_crowned');
await jump('find_adhiratha'); w = await E(() => window.__wears()); check('king of Anga at the arena', king(w), w); await shots('4_king');
await E(() => { const g = window.__preview.game._game; g.runner.failMission('the_test', { en: 'The test fails here.', hi: '-' }, true); g.runner.retry && g.runner.retry(); }); await sleep(2500); { const end = Date.now() + 120000; for (;;) { w = await E(() => window.__wears()); if (w || Date.now() > end) break; await sleep(500); } } check('he tries again from that place: still king', king(w), w);
await open('ch03_karnas_charge'); { const end = Date.now() + 200000; for (;;) { w = await E(() => window.__wears()); if (w || Date.now() > end) break; await sleep(500); } } check('chapter 3: king', king(w), w); await shots('5_chapter3');
check('no page errors', !errors.length, errors); await browser.close(); server.close(); console.log(bad ? `FAILED: ${bad}` : 'all checks passed'); process.exit(bad ? 1 : 0);
