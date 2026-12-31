// People and horses from near are no plastic (src/render/people_look.js, skin_picture.js): skin has pores and fine lines, cloth a weave, leather and wood a grain, a horse hair.
//   rules     (no browser) the picture they come from: as light as dark, so that nobody changes colour where it runs out; it goes on over its edges; how much memory it takes
//   page      a man, a woman, a child, a dark man, cloth, a belt and a horse stand close before the camera on a phone's real points: how much fine detail there is (as it was, most of
//             them fail), a woman's and a child's skin finer than a man's, and nobody's colour changed by it
//   node preview/test_skin.mjs      Env: SKIN_ONLY=rules|page, SKIN_STEP=0|1|2, SITE_DIR=<built site>.  Pictures: out/skin/*.png
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
import { knownParts } from './part_names.mjs'; knownParts('SKIN_ONLY', ['rules', 'page'], true);
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'skin'); fs.mkdirSync(OUT, { recursive: true });
const ONLY = process.env.SKIN_ONLY || '', part = (p) => !ONLY || ONLY.split(',').includes(p), STEP = Number(process.env.SKIN_STEP || 0);
let bad = 0; const check = (t, ok, x) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${t}${x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 600)}`); if (!ok) bad++; };

if (part('rules')) {
  let make = null; try { make = (await import('./src/render/skin_picture.js')).skinData; } catch { /* the old build has none */ }
  check('there is a fine picture for skin, cloth and leather', !!make);
  if (make) for (const N of [512, 256, 128]) {
    const d = make(N), m = [0, 0, 0, 0], v = [0, 0, 0, 0]; for (let i = 0; i < d.length; i++) m[i & 3] += d[i] / (N * N); for (let i = 0; i < d.length; i++) v[i & 3] += (d[i] - m[i & 3]) ** 2 / (N * N);
    check(`${N}: in the middle each of the four is 128 (or skin and cloth would change colour where it runs out)`, m.every((x) => Math.abs(x - 127.6) < 1.2), m.map((x) => +x.toFixed(1)));
    check(`${N}: and it is not empty`, v.every((x) => Math.sqrt(x) > 12), v.map((x) => +Math.sqrt(x).toFixed(1)));
    // over its edge the step from point to point is no greater than inside
    let inside = 0, over = 0; for (let y = 0; y < N; y++) for (let c = 0; c < 4; c++) { const at = (x) => d[(y * N + ((x + N) % N)) * 4 + c]; over += Math.abs(at(-1) - at(0)); for (const x of [16, 48, 80, 112]) inside += Math.abs(at(x - 1) - at(x)) / 4; }
    check(`${N}: no seam where it begins again`, over < inside * 1.5, { over: +(over / N).toFixed(1), inside: +(inside / N).toFixed(1) });
  }
  const mb = (N) => (N * N * 4 * 4) / 3 / 1048576; check('graphics memory: at most 3 MB more on a strong phone, a tenth of one on the smallest', mb(512) < 3 && mb(128) < 0.1, [mb(512), mb(256), mb(128)].map((x) => +x.toFixed(2)));
}
if (!part('page')) { console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0); }

const require = createRequire(import.meta.url); let playwright; try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const sharp = require('sharp'), { serve } = await import('./serve.mjs'), server = await serve(0), browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width: 440, height: 411 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625 })).newPage(), errs = []; page.setDefaultTimeout(600000); page.on('pageerror', (e) => errs.push(String(e).slice(0, 300))); page.on('console', (m) => { if (/THREE.WebGLProgram: Shader Error/.test(m.text())) errs.push(m.text().slice(0, 600)); });
await page.goto(`http://127.0.0.1:${server.address().port}/?q=phone&step=${STEP}&aa=1&hd=1&title=0&events=0&townlife=0&auto=0&dynres=0&draw=demand`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__preview && (window.__preview.ready || window.__preview.errors.length), null, { polling: 500 }); await page.waitForFunction(() => !window.__preview.streaming && window.__preview.game && window.__preview.game._game, null, { polling: 500 });
const E = (f, a) => page.evaluate(f, a), drawn = async (n) => { const f = await E((k) => { const P = window.__preview; P.draw(k); return P.drawn; }, n); await page.waitForFunction((x) => window.__preview.drawn >= x, f + n, { polling: 50 }); };
await page.addStyleTag({ content: 'body > *:not(#view) { display: none !important; }' });
await E(() => {
  const P = window.__preview, g = P.game._game, V = P.three.camera.position.constructor; P.ui.skipToPlay(); P.setTime(0); P.placeKm(8.68, 9.28, null, 0); P.setView('follow'); let cam = null; const kept = new Map(), hero = P.hero._h;
  g.cameraUpdate = () => { const c = P.three.camera; if (cam) { c.fov = 40; c.near = 0.05; c.updateProjectionMatrix(); c.position.copy(cam[0]); c.lookAt(cam[1]); } return true; };
  // (who stands there is seen whatever the crowd's rules say: he belongs to nobody)
  const stays = (k, o) => Object.defineProperty(o, 'visible', { get: () => k.want, set() {}, configurable: true });
  window.stand = async (ids, dist, turn, high) => {
    for (const k of kept.values()) k.want = false; let k = null, id = null;
    for (id of ids) { if ((k = kept.get(id))) break;
      if (id === 'horse') { const at = await P.hero.rides.spawn('tether', 8), R = hero.rides.list.find((x) => x.id === at), o = R.x.H.o; hero.rides.update = () => {}; P.three.scene.attach(o); k = { o, height: 1.9, foot: 0 }; o.traverse((c) => { if (c.isMesh) Object.defineProperty(c, 'visible', { get: () => /LOD0/.test(c.name), set() {} }); }); } else { const c = g.c.manifest.characters.find((x) => x.id === id); if (!c || !c.glb) continue; const r = await g.c.loadCharacter(g.c.base + c.glb, c.colours); r.isHero = true; k = { o: r.root, height: r.height, foot: r.footY, r }; P.three.scene.add(k.o); }
      kept.set(id, k); k.want = true; stays(k, k.o); await new Promise((r) => setTimeout(r, 1500)); break; }
    if (!k) return null; const at = hero.state.pos.clone(); at.x += 6; at.z += 2; at.y = g.onGround(at).y; k.want = true; k.o.position.set(at.x, at.y - k.foot, at.z); const sun = g.c.looks.sunDir, a = Math.atan2(sun.x, sun.z) + 0.9, q = a + turn; k.o.rotation.y = a; k.o.updateMatrixWorld(true);
    let y = at.y + k.height * high; if (high === 'face') { y = k.r.bones['DEF-spine.006'].getWorldPosition(new V()).y + 0.06; } cam = [new V(at.x + Math.sin(q) * dist, y + 0.03 * dist, at.z + Math.cos(q) * dist), new V(at.x, y, at.z)]; hero.hero.obj.visible = false;
    let skin = null; k.o.traverse((o) => { if (o.isMesh && /human\.body/i.test(o.material.name || '')) skin = o.material; }); return { id, rough: skin && skin.roughness };
  };
});
// the mean difference of a point and its two neighbours, in hundredths of how light it is there; and the mean colour
const measure = async (file, [left, top, width, height]) => { const { data } = await sharp(file).extract({ left, top, width, height }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); let s = 0, m = 0; const c = [0, 0, 0], L = (i) => 0.3 * data[i * 3] + 0.6 * data[i * 3 + 1] + 0.1 * data[i * 3 + 2]; for (let y = 0; y < height - 1; y++) for (let x = 0; x < width - 1; x++) { const i = y * width + x, v = L(i); m += v; s += Math.abs(2 * v - L(i + 1) - L(i + width)); for (let k = 0; k < 3; k++) c[k] += data[i * 3 + k]; } const n = (width - 1) * (height - 1); return { fine: +((100 * s) / m).toFixed(2), colour: c.map((x) => +(x / n).toFixed(1)) }; };
const shot = async (n) => { await drawn(3); const f = path.join(OUT, `${n}.png`); await page.screenshot({ path: f }); return f; };
const one = async (name, ids, dist, turn, high, box) => { const k = await E((a) => window.stand(...a), [ids, dist, turn, high]); if (!k) return null; const r = { ...k, ...(await measure(await shot(name), box)) }; console.log(`      ${name}: ${JSON.stringify(r)}`); return r; };
const plain = (on) => E((x) => { const T = window.__people_tune; if (!T[3]) return false; window.__fine ||= { ...T[3] }; Object.assign(T[3], x ? { x: 0, y: 0, z: 0 } : window.__fine); return true; }, on);

const LEAST = [{ man: 2.2, dark: 2.2, cloth: 4, belt: 9, horse: 2.6 }, { man: 2.2, dark: 2.2, cloth: 4, belt: 9, horse: 2.6 }, { man: 2, dark: 2, cloth: 3, belt: 8, horse: 2.4 }][STEP];
const BROW = [500, 490, 85, 48];          // the forehead: no hair, no brow, no beard whoever it is
const man = await one('man', ['o_dridha', 'o_bahu', 'p_bhanu'], 0.6, 0.1, 'face', BROW), dark = await one('dark', ['krishna', 'arjuna'], 0.6, 0.1, 'face', BROW), woman = await one('woman', ['b_townswoman_1', 'p_vasanti'], 0.6, 0.1, 'face', BROW), child = await one('child', ['b_boy_small', 'b_girl'], 0.6, 0.1, 'face', BROW);
check('a man\'s forehead has pores and lines (it was as smooth as plastic)', man.fine >= LEAST.man, man); if (dark) check('a dark man\'s too', dark.fine >= LEAST.dark, dark);
if (woman) check('a woman\'s skin is finer than a man\'s, and is no plastic either', woman.fine < man.fine * 0.8 && woman.rough > 0.62, { woman: woman.fine, man: man.fine }); if (child) check('a child\'s too: no child has wrinkles', child.fine < man.fine * 0.8 && child.rough > 0.62, { child: child.fine, man: man.fine });
const CLOTH = ['b_farmer', 'o_bahu', 'p_sainik'], cloth = await one('cloth', CLOTH, 0.6, 0.3, 0.38, [440, 440, 260, 200]), belt = await one('belt', ['o_dridha', 'p_sainik'], 0.6, 0.3, 0.58, [400, 835, 350, 50]), horse = await one('horse', ['horse'], 1.3, 1.4, 0.6, [430, 430, 300, 220]);
check('leather has a grain, and no deep cracks on any phone', belt.fine >= LEAST.belt && belt.fine < 28, belt); check('cloth has a weave', cloth.fine >= LEAST.cloth, cloth); check('a horse has hair', horse.fine >= LEAST.horse, horse);
// the same with the fine picture held flat: only the detail goes, the colour stays (both pictures one after the other: the sun moves meanwhile)
if (await plain(true)) {
  for (const [name, was, args] of [['man', man, [['o_dridha', 'o_bahu', 'p_bhanu'], 0.6, 0.1, 'face', BROW]], ['dark', dark, [['krishna', 'arjuna'], 0.6, 0.1, 'face', BROW]], ['cloth', cloth, [CLOTH, 0.6, 0.3, 0.38, [440, 440, 260, 200]]]]) { if (!was) continue; const f = await one(name + '_flat', ...args); await plain(false); const now = await one(name + '_again', ...args); await plain(true); const off = Math.max(...f.colour.map((c, i) => Math.abs(c - now.colour[i]))); check(`${name}: the detail changes no colour (4 of 255 at most)`, off <= 4 && f.fine < was.fine * 0.85, { off: +off.toFixed(1), fine: [f.fine, was.fine] }); }
  await plain(false);
} else check('the detail can be held flat', false);
check('no page error, no shader that fails', !errs.length && !(await E(() => window.__preview.errors.length)), errs.slice(0, 3));
await browser.close(); server.close(); console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
