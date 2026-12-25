// The faces of who speaks under the open sky by night, and in a dim hall by day, can be read (src/render/face_light.js): the first talks
// of missions that begin at night and Draupadi's question, on a phone: how bright the speaker's face is in the picture, with the light on it and without.
//   FACE_MISSIONS=<mission>[/<stage>/<who speaks>],... FACE_PARTS=rules,talks FACE_STEP=0 SITE_DIR=<built site> node preview/test_face_light.mjs
// Writes preview/out/face_light/<mission>_<with|without>.png; exits with 1 on a failed check or a page error.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const sharp = require('sharp'), HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'night_parts'); fs.mkdirSync(OUT, { recursive: true });
// Draupadi alone has a limit of her own (25 Dec 2026, decided by the picture): she is Krishnaa, the dark one; with 39.7 in the hall her eyes, mouth and look can be read,
// and more light would take her own skin from her.  Everybody else: LEAST
// The old armoury master 39 (25 Dec 2026, by the picture): his lamp stands behind him; with 42.6 his eyes, moustache and mouth can be read, and filled up to 48 he was
// of one tone, a man of clay.  Better a face with a dark side than a flat one
const OWN = { npc_draupadi: 37, npc_o_armoury_master: 39 };
// What the light may do by night (25 Dec 2026).  It is there because a face that cannot be read is the worst fault: no face ends below its floor.  But it gives
// only what is missing.  A face that the moon or a fire shows already (CLEAR or more without it) gets nothing: Yudhishthira with the moon before him was
// 72 and became 82, as if a lamp hung on the camera.  (3 at most: the number is the middle of his whole face, and from the side a bright face has a dark half
// that is filled a little: 64.0 -> 65.1 and Krishna 70.5 -> 72.1 on GitHub, no eye sees it; the old light gave 9 and 19 there.)  Between the floor and CLEAR it only fills the dark side, 8 at most.
const PARTS = (process.env.FACE_PARTS || 'rules,talks').split(','), IDS = (process.env.FACE_MISSIONS || 'ch02_the_dice_hall,ch12_deed_herds_of_matsya/muster/yudhishthira,ch10_the_doorkeeper/the_question/draupadi,ch13_the_plot_in_the_hall/the_vision/krishna,ch14_the_grandsires_secret_p/night/krishna,ch18_the_white_horse/release/arjuna/eye').split(','), LEAST = 48;          // (of 255: under it a face three metres off was a dark patch on a phone)
const CLEAR = 62; let needed = 0, failed = false; const check = (what, ok, detail) => { if (!ok) failed = true; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${detail !== undefined ? ' ' + JSON.stringify(detail).slice(0, 500) : ''}`); };

if (PARTS.includes('rules')) {
  // the rule itself, read out of the file (its imports need a page)
  const src = fs.readFileSync(path.join(HERE, 'src/render/face_light.js'), 'utf8').replace(/^import .*$/gm, '').replace(/export /g, ''), FACE = { at: {}, dir: {}, col: {} };
  const M = new Function('FACE', `${src}; return { sideOf, lightFace, lightHall, lightBack, roofAt, LEAST, MOST };`)(FACE), off = [];
  for (let e = -3; e <= 3; e += 0.5) for (let l = -3.1; l <= 3.1; l += 0.2) { const d = Math.abs(Math.atan2(Math.sin(M.sideOf(e, l) - e), Math.cos(M.sideOf(e, l) - e))); if (d < M.LEAST - 1e-6 || d > M.MOST + 1e-6) off.push([e, l, d]); }
  check('rules: the light never comes from the lens nor from behind him', !off.length, off.slice(0, 3));
  const at = { x: 0, y: 1.6, z: 0 }, eye = { x: 0, z: 3 }, moon = { x: 1, z: -1 };
  M.lightFace(at, eye, 1, { x: -5, z: -2, d: 5.4 }, moon); check('rules: a fire behind him on the left lights his left cheek, warm', FACE.dir.x < -0.4 && FACE.dir.z > 0 && FACE.col.x > FACE.col.z * 1.5, FACE);
  M.lightFace(at, eye, 1, null, moon); check('rules: with no fire the moon, from its side, cool', FACE.dir.x > 0.4 && FACE.dir.z > 0 && FACE.col.z > FACE.col.x, FACE);
  M.lightHall(at, eye, [Math.PI * 0.9, -2.2], null, 1); check('rules: in a hall by day the light comes from the open door, nearly white', FACE.dir.x < -0.4 && FACE.dir.z > 0 && FACE.col.z > 0.85, FACE);
  M.lightHall(at, eye, [], { x: 4, z: 1 }, 1); check('rules: with no door open, from the lamp, warm', FACE.dir.x > 0.4 && FACE.col.x > FACE.col.z * 1.5, FACE);
  { let asks = 0, roof = false, walls = true; const P = (x, z) => ({ x, y: 1.6, z, clone() { return P(this.x, this.z); } }), g = { lineOfSight: (a, b) => { asks++; return a.y > b.y + 10 ? !roof : !walls || Math.abs(a.x - b.x) < 1; } }, real = performance.now.bind(performance); let t = real(); performance.now = () => t;
    for (let i = 0; i < 300; i++) { t += 1000 / 60; M.roofAt(g, P(i % 2 ? 0 : 12, 0)); } check('rules: in the open field the roof is asked for at most once a second', asks <= 6, asks);
    roof = true; t += 1100; const R = M.roofAt(g, P(0, 0)); asks = 0; for (let i = 0; i < 300; i++) { t += 1000 / 60; M.roofAt(g, P(0, 0)); } check('rules: a hall that came in later is found, and then not asked for again', R.on && asks === 0, [R.on, asks]);
    walls = false; const T = M.roofAt(g, P(40, 0)); check('rules: under a tree or an awning, open round about, it is no hall', T.found && !T.on, [T.found, T.open.length]); performance.now = real; }
  M.lightBack(at, eye, { x: 0.3, z: -1 }, 1); check('rules: by day against the sun the light of the land lies on his face, from the side the sun is on', FACE.at.w > 0.4 && FACE.dir.x > 0.3 && FACE.dir.z > 0, FACE); M.lightBack(at, eye, { x: 0.3, z: 1 }, 0); check('rules: with the sun before him none', FACE.at.w === 0, FACE.at.w);
  M.lightFace(at, eye, 0, null, moon); check('rules: by day nothing of it', FACE.at.w === 0, FACE.at);
}
if (PARTS.includes('talks')) {
  const server = await serve(Number(process.env.PORT || 0)), port = server.address().port, browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const ID of IDS) { const [id, stage, who, eye] = ID.split('/');          // (a stage: that one, by day in a hall; eye: seen from his own height, where the scene looks down on his hair)
    const page = await (await browser.newContext({ viewport: { width: 800, height: 360 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })).newPage(), errors = []; page.setDefaultTimeout(240000); page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
    await page.goto(`http://127.0.0.1:${port}/?q=phone&step=${process.env.FACE_STEP || 0}&title=0&events=0&encounters=0&dynres=0&mission=${id}`); await page.waitForFunction(() => window.__preview && window.__preview.ready && window.__preview.game, null, { timeout: 300000 });
    await page.evaluate(async ([id, stage]) => {
      const P = window.__preview, g = window.G = P.game._game, wait = (ms) => new Promise((r) => setTimeout(r, ms)), R = g.runner, d = R.missions[id]; if (P.ui && P.ui.skipToPlay) P.ui.skipToPlay();
      const s = document.createElement('style'); s.textContent = 'body > *:not(canvas):not(#view) { opacity: 0 !important; }'; document.head.append(s);
      if (R.state === 'idle') { const at = g.locF0((d.giver || {}).location); if (at) g.placeHero(g.onGround(at)); await wait(500); if (R.state === 'idle') R.start(id); }
      if (stage) { await wait(1500); R.dialogue.stopAll(); g.endCine(true); R.enterStage(stage); const o = d.stages.find((x) => x.id === stage).objectives[0]; if (o && o.type === 'go_to') for (let k = 0; k < 12 && !(g.cine && g.cine.who); k++) { await wait(4000); if (!g.cine) g.placeHero(g.onGround(g.locF0(o.location))); } }          // (a scene that begins when he comes)
    }, [id, stage]);
    await page.waitForFunction(([day, who]) => { const w = window.G.cine && window.G.cine.who; return w && w.speaker && w.speaker !== 'hero' && w.way && (!who || String(w.speaker.npcId).includes(who)) && (day || window.G.c.looks.byDay < 0.5); }, [!!stage, who], { timeout: 240000 }).catch(() => {});
    await page.waitForTimeout(2500);
    const face = () => page.evaluate(() => {
      const g = window.G, w = g.cine && g.cine.who, x = window.WHO || (w && w.speaker); if (!x) return null; const c = g.camera, f = g.face(x); c.updateMatrixWorld(); const r = new f.constructor(1, 0, 0).applyQuaternion(c.quaternion).multiplyScalar(0.08).add(f).project(c), q = f.clone().project(c);
      let U = null; const M = window.__preview.three.renderer.properties; if (x.rig) x.rig.root.traverse((o) => { const u = o.material && !U && M.get(o.material).uniforms; if (u && u.phFaceAt) U = u.phFaceAt.value; }); window.FACE_AT = U;
      return { x: (q.x * 0.5 + 0.5) * innerWidth, y: (0.5 - q.y * 0.5) * innerHeight, r: Math.max(3, (r.x - q.x) * 0.5 * innerWidth), d: +c.position.distanceTo(f).toFixed(2), who: x.npcId, w: U && U.w, dir: U && [g.c.looks.byDay, g.hour] };
    });
    // The camera is held where the scene has it, and the picture with the light and the one without it are of the same moment (the scene went on between two
    // screenshots: another line, another camera).  By night he is looked at from two more sides: under the moon a face is dark from one and bright from the other
    const lum = async (f, b, name) => { fs.writeFileSync(path.join(OUT, `${id}_${name}.png`), b); const { data, info } = await sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true }), q = info.width / 800; let s = 0, n = 0;
      for (let y = Math.round((f.y - f.r) * q); y <= (f.y + f.r) * q; y++) for (let x = Math.round((f.x - f.r) * q); x <= (f.x + f.r) * q; x++) { if (x < 0 || y < 0 || x >= info.width || y >= info.height) continue; const o = (y * info.width + x) * 3; s += 0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]; n++; } return { ...f, lum: +(s / Math.max(1, n)).toFixed(1) }; };
    const hold = (turn) => page.evaluate(async (turn) => { const g = window.G, c = g.camera, x = window.WHO = window.WHO || g.cine.who.speaker, H = window.HOLD = window.HOLD || { pos: c.position.clone(), dir: c.getWorldDirection(c.position.clone()) }, f = g.face(x).clone(); g.setLens = () => {}; g.runner.dialogue.tick = () => {};
      const p = H.pos.clone(), look = p.clone().add(H.dir); if (turn) { const a = Math.atan2(p.x - f.x, p.z - f.z) + turn, r = Math.max(1.6, Math.min(3, Math.hypot(p.x - f.x, p.z - f.z))); p.set(f.x + Math.sin(a) * r, f.y + 0.1, f.z + Math.cos(a) * r); look.copy(f); }
      // (who stands between is left out: it is his face that is measured, not a horse's neck)
      g.root.children.forEach((o) => { let s = false, own = false; o.traverse((q) => { if (q.isSkinnedMesh) s = true; if (q === x.obj) own = true; }); if (!s || own) return; const q = o.getWorldPosition(p.clone()), dx = f.x - p.x, dz = f.z - p.z, l = dx * dx + dz * dz, t = ((q.x - p.x) * dx + (q.z - p.z) * dz) / l; if (o.userData.left) { o.visible = true; o.userData.left = false; } if (o.visible && t > -0.2 && t < 1 && Math.hypot(q.x - p.x - dx * t, q.z - p.z - dz * t) < 1.3) { o.visible = false; o.userData.left = true; } });
      g.camOverride = () => ({ pos: p, look }); await new Promise((r) => setTimeout(r, 1500)); }, turn);
    const both = () => page.evaluate(() => { const g = window.G, r = window.__preview.three.renderer, u = window.FACE_AT, shot = () => { r.render(g.c.scene, g.camera); return r.domElement.toDataURL('image/png').split(',')[1]; }; if (!u) return null; const a = shot(), w = u.w; u.w = 0; const b = shot(); u.w = w;
      const L = window.__people_look, x = window.WHO, skin = []; x.rig.root.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && /^human.body/i.test(o.material.name || '')) skin.push([o.material, o.material.color.clone()]); });
      const plain = (on) => skin.forEach(([m, c]) => { if (on) m.color.setScalar(1.8); else m.color.copy(c); }), V = {}; plain(true); V.colour_off = shot(); L.x = 0; V.both_off = shot(); plain(false); V.shader_off = shot(); L.x = 1; const lw = L.w; L.w = 0; V.no_cure = shot(); L.w = lw; { const hide = []; x.rig.root.traverse((o) => { if (o.isMesh && o.layers.mask && !(/^human.body/i.test((o.material && o.material.name) || '')) && o.name !== 'far_body') { hide.push([o, o.layers.mask]); o.layers.mask = 0; } }); V.skin_alone = shot(); L.x = 0; V.skin_alone_off = shot(); L.x = 1; for (const [o, m] of hide) o.layers.mask = m; } V.tone = [L.w, x.rig.bodyId, x.rig.detailOn, ...(skin[0] ? skin[0][1].toArray().map((q) => +(q / 1.8).toFixed(2)) : [])]; return [a, b, V]; });
    for (const turn of [0, -0.8, 0.8]) {
      await hold(turn || (eye ? 1e-6 : 0)); const at = turn ? (turn < 0 ? ' from his left' : ' from his right') : '', side = turn ? turn < 0 ? '_l' : '_r' : '', f = await face(), two = f && await both();
      if (two) { const o = {}; for (const k of ['colour_off', 'shader_off', 'both_off', 'no_cure', 'skin_alone', 'skin_alone_off']) o[k] = (await lum(f, Buffer.from(two[2][k], 'base64'), k + side)).lum; console.log('PARTS', ID + at, 'now', (await lum(f, Buffer.from(two[0], 'base64'), 'with' + side)).lum, JSON.stringify(o), JSON.stringify(two[2].tone)); }
      const lit = two && await lum(f, Buffer.from(two[0], 'base64'), 'with' + side), bare = two && await lum(f, Buffer.from(two[1], 'base64'), 'without' + side);
      check(`${id}${at}: somebody speaks`, !!(lit && bare), lit); if (!(lit && bare)) break; const night = lit.dir && lit.dir[0] < 0.5, least = OWN[lit.who] || LEAST;
      check(`${id}${at}: ${night ? 'by night' : 'by day under this roof or against the sun'} the light on his face is on`, lit.w > 0.2 || (!night && bare.lum >= least), lit.w);
      check(`${id}${at}: his face can be read (its floor)`, lit.lum >= least, [bare.lum, lit.lum, least]); if (bare.lum < least - 4 && lit.lum >= least) needed++;
      if (night) { const most = bare.lum >= CLEAR ? bare.lum + 3 : bare.lum >= LEAST ? bare.lum + 8 : CLEAR; check(`${id}${at}: by night only what is missing (${bare.lum >= CLEAR ? 'he is seen already: next to nothing, 3 at most' : bare.lum >= LEAST ? 'he can be read already: 8 at most' : 'up to ' + CLEAR})`, lit.lum <= most, [bare.lum, lit.lum, +most.toFixed(1)]); }
      if (!night) break;
    }
    check(`${id}: no error in the page`, !errors.length, errors); await page.context().close();
  }
  if (!process.env.FACE_MISSIONS) check('one of these faces at least could not be read without the light (else this list proves nothing)', needed > 0, needed);
  await browser.close(); server.close();
}
console.log(failed ? 'FAILED' : 'PASSED'); process.exit(failed ? 1 : 0);
