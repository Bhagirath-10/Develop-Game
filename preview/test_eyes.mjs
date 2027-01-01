// What the pictures once showed (docs/design/20-visual-bugs.md) and a rule can ask without a browser: the game's own
// functions run on small made-up things.  About three seconds.  Run: node test_eyes.mjs
// It proves itself: each repair is taken out once and its check has to fail (PROVE=0 leaves that out).
import { readFileSync, readdirSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import * as THREE from 'three';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, 'src'), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const src = (f) => readFileSync(path.join(SRC, f), 'utf8');
const any = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? undefined : any), set: () => true, apply: () => any, construct: () => any });
globalThis.window ??= globalThis; globalThis.self ??= globalThis; globalThis.navigator ??= { webdriver: true }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.location ??= { search: '', href: 'http://x/' }; globalThis.addEventListener ??= () => {}; globalThis.innerWidth ??= 1280; globalThis.innerHeight ??= 720; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.document ??= { hidden: false, body: any, head: any, documentElement: { lang: 'en' }, createElement: () => ({ getContext: () => any, style: {} }), createElementNS: () => any, getElementById: () => null, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] };

const ENTRY = `export { plainClothes, BARK_CLOTHES } from './src/game/townsfolk.js'; export { dyeRig } from './src/game/dye.js'; export { plainKind, plainProp, MUGGER_DEEP } from './src/game/prop_plain.js'; export { makeGharial, swimsAt } from './src/game/acting_animals.js'; export { Acting } from './src/game/acting.js'; export { propLook } from './src/game/prop_looks.js'; export { MissionWorld as SYS_W } from './src/game/systems.js'; export { isWhite, whiten } from './src/game/white_coat.js'; export { Mount, loadHorse } from './src/game/player/mount.js'; export { horsemanGeometry, chariotGeometry, soldierGeometry, eyeStep, armyUniforms } from './src/game/army_look.js'; export { openYaw } from './src/game/openview.js'; export { Hud } from './src/game/hud.js'; export { Game } from './src/game/game.js';
export { Tactics } from './src/game/player/tactics.js'; export { seenOnly, stepInView } from './src/render/in_view.js'; export { holdMesh, drawHeld } from './src/render/held.js'; export { LandTerrain as LAND } from './src/land/terrain.js'; export { crowd as CROWD, speaks, track, trackHorse, castSimple, drawFeet, updateCrowd, setCrowdPhone } from './src/render/crowd.js'; export { Economy } from './src/game/economy.js'; export { shotFault } from './src/game/scene_shot.js'; export { Activities } from './src/game/activities.js'; export { Feet } from './src/game/autopilot_walk.js'; export { TIERS } from './src/render/quality.js'; export { Patra } from './src/ui/patra.js'; export { declutter } from './src/ui/label_declutter.js'; export { geometry } from './src/ui/touch_layout.js'; export { Feel } from './src/game/feel.js';`;
mkdirSync(path.join(HERE, 'out', 'eyes'), { recursive: true });
let no = 0;
// the game's code, with one thing in it changed (cut: [file, from, to]) or as it is
async function code(cut) {
  const file = path.join(HERE, 'out', 'eyes', `code_${process.pid}_${no++}.mjs`); let hit = 0;
  const swap = { name: 'swap', setup(b) { b.onLoad({ filter: /\.js$/ }, (a) => { if (!cut || path.relative(SRC, a.path) !== cut[0]) return; const t = readFileSync(a.path, 'utf8'); if (t.includes(cut[1])) hit++; return { contents: t.replace(cut[1], cut[2]), loader: 'js' }; }); } };
  await build({ stdin: { contents: ENTRY, resolveDir: HERE }, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], external: ['three', 'three/*'], loader: { '.txt': 'text', '.glsl': 'text' }, outfile: file, logLevel: 'error', plugins: [swap] });
  try { const m = await import(file); if (cut && !hit) throw new Error('nothing to take out: ' + cut[1].slice(0, 60)); return m; } finally { rmSync(file, { force: true }); }
}
const json = (f) => JSON.parse(readFileSync(path.join(HERE, '..', 'game', f), 'utf8'));
const missions = readdirSync(path.join(HERE, '..', 'game', 'missions')).filter((f) => f.endsWith('.json')).map((f) => json('missions/' + f));
const walk = (o, f) => { if (o && typeof o === 'object') { f(o); for (const v of Object.values(o)) walk(v, f); } };

// ---- the checks: name -> what is wrong (empty: nothing)
const CHECKS = {
  // Shona at the village well, Kritavarma at the camp's gate: the moon behind them, a black face in the middle of the picture
  'who speaks outside by night has light in his face, and the ground, the day and the walk stay as they were (nf)': () => {
    const body = src('render/look.js').match(/fillFaces\(k, open = false, back = 0\) \{[\s\S]*?\n  \}/)[0], cs = [...src('render/look.js').matchAll(/^const (ROOM_NIGHT|OPEN_NIGHT|OPEN_DAY) = .*?\};/gm)].map((x) => x[0]).join('\n');
    const fill = new Function('THREE', `${cs}\nconst _sc = new THREE.Color(), SHADE = { w: 0 }; return function ${body.replace('fillFaces', 'f')};`)(THREE), look = (byDay, k, open, back) => { const L = { bounceOf: 0.6, byDay, envLit: 1, sunColor: new THREE.Color(0.4, 0.5, 0.8), scene: {}, bounce: { intensity: 0, color: new THREE.Color(), groundColor: new THREE.Color() } }; fill.call(L, k, open, back); const B = L.bounce, lum = (c) => (c.r + c.g + c.b) * B.intensity; return { up: lum(B.color), under: lum(B.groundColor) }; };
    const bad = [], walk0 = look(0, 1, false), out = look(0, 1, true), day = look(1, 1, true), day0 = look(1, 1, false), near = (a, b) => Math.abs(a - b) < 1e-6;
    if (out.under < walk0.under * 3) bad.push(`a face gets ${out.under.toFixed(2)} from below, in the walk ${walk0.under.toFixed(2)}`); if (!near(out.up, walk0.up)) bad.push('the ground gets brighter in a scene'); if (!near(day.up, day0.up) || !near(day.under, day0.under)) bad.push('the day changes');
    const sun = look(1, 1, true, 1), walk = look(1, 1, false, 1), night = look(0, 1, true, 1); if (sun.under < day0.under * 2 || !near(sun.up, day0.up)) bad.push('the sun behind him by day: no light in his face, or the ground is brighter'); if (!near(walk.under, day0.under) || !near(night.under, out.under)) bad.push('the sun\'s light in the walk or by night'); return bad;
  },
  // the goal "Hide from the guard!" stood in 84 px, a word a line: a window of 800 x 360 without touch buttons (a phone with a controller)
  'the column of the goal is wide enough on every phone, with touch buttons and with a controller (goal)': (M) => {
    const bad = []; for (const [W, H] of [[640, 360], [740, 360], [800, 360], [844, 390], [915, 412], [932, 430], [1280, 720]]) for (const touch of [true, false]) for (const hud of [1, 1.3]) for (const l of [0, 44]) {
      const G = M.geometry({ W, H, sa: { t: 0, r: l, b: 0, l }, hud, ts: 1, touch, compass: false }), w = W - 2 * G.side, least = W < 740 && l ? 175 : 235, who = `${W} x ${H}${touch ? '' : ' controller'} hud ${hud} notch ${l}`;
      if (w < least) bad.push(`${who}: ${Math.round(w)} px`); if (W - G.side > W - G.MR - G.R) bad.push(`${who}: under the radar`); } return bad;
  },
  // a rider's letter lay over the mission's title card
  'a messenger waits until the mission is over and nobody speaks (call)': (M) => {
    const box = (on = false) => ({ on, classList: { contains() { return this.o.on; }, add() { this.o.on = true; }, remove() { this.o.on = false; } } }), mk = (on) => { const b = box(on); b.classList.o = b; b.offsetWidth = 1; b.querySelector = () => ({}); return b; };
    const play = (o = {}) => { const f = Object.create(M.Feel.prototype), said = [], H = { card: mk(), chapterBox: mk(), subBox: mk(), toast: (t) => said.push(t) }, g = { runner: { busy: false, dialogue: { current: null } }, hud: H, cine: null };
      const h = { mount: { riding: true }, patra: { st: { got: [{ id: 'a' }] }, view: () => ({ from: 'x', body: { en: 'Come. We wait. ' } }), read() {}, lastToast: 'News from x' } }; for (const [k, v] of [['g', g], ['h', h]]) Object.defineProperty(f, k, { value: v });
      Object.assign(f, { callQ: [], call: null, callEl: mk(), n: { call: 0 }, note() {}, lang: () => 'en', w: (k) => k, said }); if (o.set) o.set(g, H, h); return f; };
    const go = (f, s) => { for (let t = 0; t < s; t += 0.1) f.tickCall(0.1); return f.callEl.on; }, bad = [];
    const free = play(); free.onLetter({ id: 'a' }); if (!go(free, 0.3)) bad.push('none comes in free play'); go(free, 30); if (free.callEl.on || free.call) bad.push('it never goes');
    for (const [t, set, end] of [['the mission has begun', (g) => { g.runner.busy = true; }, (g) => { g.runner.busy = false; }], ['the title card is up', (g, H) => { H.card.on = true; }, (g, H) => { H.card.on = false; }], ['somebody speaks', (g, H) => { H.subBox.on = true; }, (g, H) => { H.subBox.on = false; }], ['a new chapter', (g, H) => { H.chapterBox.on = true; }, (g, H) => { H.chapterBox.on = false; }]]) {
      const f = play({ set }); f.onLetter({ id: 'a' }); if (go(f, 5)) bad.push(`${t}: it comes`); end(f.g, f.g.hud); if (!go(f, 0.5)) bad.push(`${t}: after it none comes`); }
    const mid = play(); mid.onLetter({ id: 'a' }); go(mid, 1); mid.g.runner.busy = true; if (go(mid, 1)) bad.push('a mission begins under it: it stays'); mid.g.runner.busy = false; if (!go(mid, 2)) bad.push('... and is lost');
    const off = play({ set: (g) => { g.runner.busy = true; } }); off.onLetter({ id: 'a' }); go(off, 1); off.h.mount.riding = false; off.g.runner.busy = false; if (go(off, 1) || off.said[0] !== 'News from x') bad.push('he got off: no note'); return bad;
  },
  // the small ones under the table: "Message from A pilgrim"
  'a letter from somebody without a name: a small letter in the middle of the line (small, letters)': (M) => {
    const bad = []; for (const [n, want] of [['A pilgrim', 'a pilgrim'], ['The old nurse', 'the old nurse'], ['Drona', 'Drona'], ['Anga', 'Anga']]) {
      const said = [], p = Object.create(M.Patra.prototype); const G = { hud: { toast: (t) => said.push(t) }, bus: { emit() {} } }; for (const [k, v] of [['g', G], ['h', {}]]) Object.defineProperty(p, k, { value: v }); Object.assign(p, { st: { got: [] }, badge() {}, chip: any, btn: any, storyNow: () => ({ ch: 1 }), view: () => ({ from: 'x' }), w: (k, o) => (o ? `News from ${o.who}` : n) });
      p.deliver({ id: 'l' }); if (said[0] !== `News from ${want}`) bad.push(`${n}: ${said[0]}`); } return bad;
  },
  // ... and a toast on a name: the toast is one of the boxes a name keeps clear of
  'a name is not under a note at the top (small, toast)': (M) => {
    const note = { getBoundingClientRect: () => ({ left: 250, right: 390, top: 90, bottom: 120, width: 140, height: 30 }) }, had = globalThis.document, name = (y) => ({ textContent: 'Vidura', classList: { contains: () => false }, style: { left: '320px', top: `${y}px`, display: 'block', marginTop: '' }, _dist: 3 });
    if (!/toastBox = el\('div', 'g-toast', this\.top\)/.test(src('game/hud.js')) || !/this\.top = el\('div', '[^']*g-top/.test(src('game/hud.js'))) return ['the toast is not in the top row any more'];
    globalThis.document = { querySelector: () => null, querySelectorAll: (q) => (q.includes('.g-top > *') ? [note] : []) };
    try { const a = name(110), b = name(300); M.declutter({ children: [a, b] }, 640); const y = parseFloat(a.style.top) + (parseFloat(a.style.marginTop) || 0), on = (e, t) => e.style.display !== 'none' && t > 90 && t - 20 < 120; return on(a, y) ? ['the name stands under the note'] : b.style.display === 'none' ? ['a name far from it is gone too'] : []; } finally { globalThis.document = had; }
  },
  // row 4: 199 of 236 things of the missions were one brown box
  'a thing of a mission is drawn as what it is (4)': (M) => {
    const names = new Set(); for (const m of missions) walk(m, (o) => { if (o.do === 'spawn_prop' && o.model) names.add(o.model); });
    const by = new Map(); for (const n of names) { const k = M.plainKind(n), s = k.shape || k.animal || (k.cart ? 'cart' : k.big ? 'big' : 'none'); by.set(s, (by.get(s) || 0) + 1); }
    const bad = []; const most = Math.max(...by.values()); if (names.size < 150) bad.push(`only ${names.size} things found`); if (by.size < 25) bad.push(`${by.size} kinds of shapes for ${names.size} things`); if (most > names.size * 0.35) bad.push(`${most} of ${names.size} look the same`);
    for (const [n, want] of [['horse_dead', null], ['calf_scattered_x5', 'calf'], ['riding_horse_x2', 'horse']]) { const k = M.plainKind(n); if (want ? k.animal !== want : k.shape === 'sack') bad.push(`${n} is drawn as ${JSON.stringify(k)}`); } return bad;
  },
  // the crocodile he shoots at floats with its back and jaws out of the water
  'the crocodile that comes at him swims on the river, not on its bed (swims)': (M) => { const bad = []; for (const bed of [-2, 0.3, 1.4]) { const o = M.makeGharial(), n = { animalId: 'gharial', animalObj: o, obj: { position: { y: bed } } }; M.Acting.prototype.animal.call({}, n, 0.03); o.updateMatrixWorld(true); const top = bed + new THREE.Box3().setFromObject(o).max.y, out = top - Math.max(0.65, bed); if (out < 0.1 || out > 0.45) bad.push(`bed at ${bed}: its back is ${out.toFixed(2)} m over the water`); } return bad; },
  'the crocodile is seen over the water (croc)': (M) => { const deep = /WATER_Y - MUGGER_DEEP/.test(src('game/systems.js')) ? M.MUGGER_DEEP : 9, g = M.plainProp('mugger'); g.updateMatrixWorld(true); const top = new THREE.Box3().setFromObject(g).max.y - deep; return top > 0.2 && top < 0.5 ? [] : [`its highest part is ${top.toFixed(2)} m over the water`]; },
  // a new name nobody gave a shape lies there as a sack: a crocodile, a seal, a spear and footprints were sacks of grain
  // the epic's white horses were brown: every car had the same two horses
  'a team the mission calls white, and Arjuna\'s, is white near and far, and all white teams share their materials (white)': async (M) => {
    const bad = [], mesh = (name, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.9, 2.4).translate(0, 0.95, 0), mat); m.name = name; return m; }, bay = new THREE.MeshStandardMaterial({ name: 'horse' }), mane = new THREE.MeshStandardMaterial({ name: 'hair' });
    const g = { scene: new THREE.Group().add(mesh('horse_LOD0', bay), mesh('mane_LOD0', mane), mesh('horse_LOD1', bay)), animations: [] }, hc = { base: '/', world: { animals: { src: new Map([['horse', { g }]]) } } }; await M.loadHorse('', hc.world);
    const coat = async (o) => { await 0; await 0; await new Promise((r) => setTimeout(r)); const L = []; o.traverse((c) => { if (/_LOD\d/.test(c.name)) L.push(c.material); }); return { n: L.length, mats: [...new Set(L)], white: L.length > 0 && !L.includes(bay) && !L.includes(mane), brown: L.length > 0 && L.every((m) => m === bay || m === mane) }; };
    let named = 0; for (const m of missions) for (const s of m.stages || []) for (const a of s.on_enter || []) if (/white/.test(a.model || '') && /hors|chariot/.test(a.model)) { named++; if (!M.isWhite(a.model, a.id)) bad.push(`${m.id} ${a.model}: not white`); } if (named < 10) bad.push(`only ${named} white teams found`);
    const one = await coat(M.propLook('chariot_four_horse_white', hc)), two = await coat(M.propLook('chariot_horse_pair_white', hc)), own = await coat(M.propLook('chariot_two_horse_light', hc)), un = await coat(M.propLook('chariot_four_horse_white_unyoked', hc)), four = M.plainProp('horse_white', hc);
    if (one.n !== 6 || !one.white || !two.white) bad.push('a white car has brown horses'); if (one.mats.length !== 2 || two.mats.some((x) => !one.mats.includes(x))) bad.push('white teams do not share their materials'); if (!own.brown) bad.push('every team is white'); if (un.n) bad.push('the unyoked car has a team'); if (!(await coat(four)).white) bad.push('a white horse that stands there is brown');
    // Karna's empty car over its sunken wheel: its two horses are white too
    { const s = await coat(M.plainProp('chariot_white_sunk_left', hc)); if (!s.white) bad.push('the horses before the sunken wheel are not white'); }
    // men on cars: Arjuna, and Krishna who brings Arjuna's car; not Bhishma
    const npcs = new Map(), A = Object.assign(Object.create(M.Acting.prototype), { g: { c: { heroControls: hc }, npcs }, mounted: { chariot: new Set() }, caps: { chariot: 9 }, counts: { chariots: 0 } });
    for (const [npcId, model, want] of [['npc_arjuna', 'archer_chariot', 'white'], ['npc_krishna', 'charioteer_white_horses', 'white'], ['npc_arjuna', 'arjuna_war_white_horses', 'white'], ['npc_bhishma', 'elder_warrior_chariot', 'brown']]) { const n = { id: npcId, npcId, model, obj: new THREE.Group(), act: { baseH: 1.7 } }; A.mountChariot(n); if (!(await coat(n.obj))[want]) bad.push(`${npcId} ${model}: his team is not ${want}`); }
    { const u = { id: 'u', npcId: 'npc_uttara', model: 'prince_charioteer', height: 1.7, obj: new THREE.Group(), rig: { root: new THREE.Group(), height: 1.7 } }; A.setup(u, { act: 'drive', mount: 'chariot', props: {} }); if (u.mountObj || u.drives !== 'npc_arjuna') bad.push('Uttara has a white car of his own beside Arjuna\'s'); }
    // the hero takes the reins of the car that stood there: the same coat, and his own again on another one
    const team = M.propLook('chariot_two_horse_light', hc); await coat(team); const H = Object.assign(Object.create(M.Mount.prototype), { chariot: { horses: team.userData.car.horses }, driving: true, h: { game: { props: new Map([[1, { localId: 'obj_karna_chariot', model: 'chariot_four_horse_white' }], [2, { localId: 'obj_other', model: 'chariot_two_horse_light' }]]) } } });
    H.wanted = 'obj_karna_chariot'; await H.missionVehicle(H.wanted); if (!(await coat(team)).white) bad.push('the white team turns brown when he takes the reins'); H.wanted = 'obj_other'; await H.missionVehicle(H.wanted); if (!(await coat(team)).brown) bad.push('his own team stays white on another car');
    // Karna goes off before him on the car that stood there; the hero keeps the reserve car he is on when the next goal names none
    const car = { localId: 'obj_karna_chariot', model: 'chariot_four_horse_white_unyoked', look: new THREE.Group(), obj: new THREE.Group() }, K = { npcId: 'npc_karna', model: 'karna', obj: new THREE.Group() }, S = Object.assign(Object.create(M.SYS_W.prototype), { g: { c: { heroControls: hc }, npcs, props: new Map([[1, car]]), bus: { emit() {} } } });
    S.upOn(K, null); if (!(await coat(K.obj)).white || car.obj.visible) bad.push('Karna drives before him with brown horses, or his car stands there a second time');
    S.vehicle = 'obj_reserve_chariot'; Object.defineProperty(S, 'ctx', { value: { cleanup: [['obj_karna_chariot', 'chariot_four_horse_white'], ['obj_reserve_chariot', 'chariot_two_horse_light_anga']].map(([localId, model]) => ({ kind: 'prop', localId, model })) } }); S.entities = () => []; S.gap = () => {}; S.carHere = () => {}; S.mount({ type: 'drive_chariot' }); if (S.vehicle !== 'obj_reserve_chariot') bad.push(`from the reserve car he is put on ${S.vehicle}`);
    return bad;
  },
  'every name of a thing in the missions is known (names)': (M) => { const names = new Set(); for (const m of missions) walk(m, (o) => { if (o.do === 'spawn_prop' && o.model) names.add(o.model); }); return names.size < 150 ? ['too few names'] : [...names].filter((n) => !M.propLook(n) && !/^(wooden_bird|arrow_group_\d+)$/.test(n) && M.plainKind(n).unknown); },
  // the shader's own line for a leg, worked out here for every leg of a horseman and a chariot at the widest step: it stays under the belly and nobody's foot leaves the horse
  'who is drawn into the sun\'s map is not a picture behind in the next one: the pictures are counted on after each (late)': () => (/scene\.onAfterRender = \(r\) => \{[^\n]*r\.info\.render\.frame\+\+/.test(src('render/look.js')) ? [] : ['the count is not moved on after a picture']),
  'a horse on the phone: light past 12 m, nothing of it behind the camera (horse)': (M) => { const bad = [], S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 2, 0.1, 900); cam.position.set(0, 2, 0); cam.lookAt(0, 2, -10); S.add(cam);
    const horse = (z) => { const o = new THREE.Group(), k = [0, 1].map((n) => { const m = new THREE.Mesh(new THREE.BoxGeometry()); m.name = `horse_LOD${n}`; m.visible = !n; o.add(m); return m; }); o.position.z = z; S.add(o); S.updateMatrixWorld(true); M.trackHorse(o); return Object.assign(() => k.map((m) => +m.visible).join(''), { o }); };
    const near = horse(-6), far = horse(-20), back = horse(8); M.CROWD.info = { triangles: 0 }; M.setCrowdPhone(true); M.updateCrowd(cam); if (near() !== '10' || far() !== '01' || back() !== '00') bad.push(`near ${near()} far ${far()} behind ${back()}`); M.CROWD.mine = far.o; M.updateCrowd(cam); M.updateCrowd(cam); const his = far(); M.CROWD.mine = null; if (his !== '10') bad.push(`his own horse at 20 m ${his}`); M.setCrowdPhone(false); if (near() + far() + back() !== '101010') bad.push(`off the phone ${near()} ${far()} ${back()}`); M.CROWD.info = null; return bad; },
  'a fight too heavy for the phone: the two nearest whole within 4 m, the others simplified, for the draws too, and it does not flicker (whole)': (M) => { const bad = [], S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 2, 0.1, 900); cam.position.set(0, 1.5, 0); cam.lookAt(0, 1.5, -10); S.add(cam); const men = [], info = { triangles: 0 }; const real = performance.now.bind(performance); let time = 0;
    for (let i = 0; i < 6; i++) { const root = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.7, 0.3)), light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.7, 0.3)); light.name = 'far_body'; root.add(body, light); root.position.set((i - 2.5) * 0.8, 0, -5 - i * 0.8); S.add(root); const rig = { root, height: 1.8, footY: 0, far: { mesh: light, hide: [body] } }; M.track(rig); men.push(rig); }
    S.updateMatrixWorld(true); const whole = () => men.filter((r) => r.far.hide[0].visible).length, run = (s, base, calls = 0) => { let was = whole(), turns = 0; for (let i = 0; i < s * 30; i++) { time += 1000 / 30; info.triangles = base + whole() * 48000 + (6 - whole()) * 5000; info.calls = calls + whole() * 8 + (6 - whole()); M.updateCrowd(cam); if (whole() !== was) { turns++; was = whole(); } } return [whole(), turns]; };
    performance.now = () => time; try { M.CROWD.info = info; M.CROWD.staged = false; M.setCrowdPhone(true); const calm = run(2, 100000), fight = run(20, 250000), after = run(10, 100000), parts = run(20, 100000, 50), calm2 = run(10, 100000, 10); men.forEach((r, i) => r.root.position.set((i - 2.5) * 0.4, 0, -2.6 - i * 0.2)); S.updateMatrixWorld(true); const close = run(20, 250000);
      // the farthest of the six speaks to him, then another of the same talk answers: they are the whole ones
      const which = () => men.map((r, i) => (r.far.hide[0].visible ? i : '')).join(''), said = []; for (const t of [{ conv: 'a', n: { rig: men[5] } }, { conv: 'a', n: { rig: men[4] } }, { conv: 'a', n: null }, { conv: 'b', n: { rig: men[3] } }, null]) { M.speaks(t); run(4, 250000); said.push(which()); } if (said.join() !== '05,45,45,03,01') bad.push(`who speaks: ${said}`); men.forEach((r, i) => r.root.position.set((i - 2.5) * 0.8, 0, -5 - i * 0.8)); S.updateMatrixWorld(true); run(10, 100000); M.CROWD.staged = true; const shot = run(2, 400000); if (calm[0] !== 6) bad.push(`calm: ${calm}`); if (fight[0] !== 0 || fight[1] > 1) bad.push(`fight, nobody within 4 m: ${fight}`); if (after[0] !== 6 || after[1] > 1) bad.push(`after: ${after}`); if (parts[0] !== 0 || parts[1] > 1 || calm2[0] !== 6) bad.push(`many draws: ${parts}, then ${calm2}`); if (close[0] !== 2 || close[1] > 1) bad.push(`six within 4 m: ${close}`); if (shot[0] !== 6) bad.push(`in a shot: ${shot}`); }
    finally { performance.now = real; M.CROWD.info = null; M.CROWD.staged = false; M.setCrowdPhone(false); } return bad; },
  // the list that is drawn has everybody the camera sees, from wherever it looks, and few of the others
  // the phone's sun shadow is drawn from the simplified hero and the light horses, and all is put back
  'the sun shadow of a phone is drawn from the light bodies (shadow)': (M) => { const bad = [], S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 2, 0.1, 900); cam.position.set(0, 1.5, 0); cam.lookAt(0, 1.5, -10); S.add(cam);
    const horse = (z) => { const o = new THREE.Group(); [0, 1].forEach((n) => { const m = new THREE.Mesh(new THREE.BoxGeometry()); m.name = `horse_LOD${n}`; m.visible = !n; m.castShadow = true; o.add(m); }); o.position.z = z; S.add(o); S.updateMatrixWorld(true); M.trackHorse(o); return o; };
    const near = horse(-6), far = horse(-60), back = horse(5), root = new THREE.Group(), body = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()), sword = new THREE.Mesh(new THREE.BoxGeometry()), light = new THREE.Mesh(new THREE.BoxGeometry()); light.name = 'far_body'; light.visible = false; body.castShadow = sword.castShadow = true; root.add(body, sword, light); root.position.z = -4; S.add(root); S.updateMatrixWorld(true);
    const rig = { root, height: 1.8, footY: 0, isHero: true, far: { mesh: light, hide: [body] } }; M.CROWD.info = { triangles: 0 }; M.CROWD.staged = false; M.setCrowdPhone(true); M.track(rig); M.updateCrowd(cam);
    const st = () => [near, far, back, root].map((o) => o.children.map((c) => `${+c.visible}${+c.castShadow}`).join(',')).join(' | '), was = st(); M.castSimple(true); const on = st(); M.castSimple(true); M.castSimple(false); if (st() !== was) bad.push(`not put back: ${was} -> ${st()}`); M.CROWD.info = null; M.setCrowdPhone(false);
    const cast = (o) => o.children.filter((c) => c.visible && c.castShadow).map((c) => c.name || 'sword').join(); M.setCrowdPhone(true); M.CROWD.info = { triangles: 0 }; M.updateCrowd(cam); M.castSimple(true); const who = [cast(near), cast(far), cast(back), cast(root)].join(' / '); M.castSimple(false); M.CROWD.info = null; M.setCrowdPhone(false); if (who !== 'horse_LOD1 /  / horse_LOD1 / sword,far_body') bad.push(who); return bad; },
  // the soft patches under the feet: one draw, each where it hung, none for one who is not drawn; the city's own list left alone
  'the patches under the feet are one draw together (feet)': (M) => { const bad = [], S = new THREE.Scene(), mk = (x, city) => { const root = new THREE.Group(), contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial()); contact.name = 'contact_shadow'; contact.renderOrder = 1; if (city) { contact.userData.city = true; contact.layers.mask = 0; } root.add(contact); root.position.x = x; S.add(root); const rig = { root, contact, height: 1.8, footY: 0 }; M.track(rig); return rig; };
    const a = [mk(1), mk(2), mk(3), mk(4, true)]; S.updateMatrixWorld(true); a[1].root.visible = false; const e = new THREE.Matrix4(), list = () => { const f = S.getObjectByName('feet_patches'); return f && f.visible ? Array.from({ length: f.count }, (_, i) => { f.getMatrixAt(i, e); return e.elements[12]; }).join() : '-'; }, masks = () => a.map((r) => r.contact.layers.mask).join('');
    M.setCrowdPhone(true); a[1].root.visible = false; M.drawFeet(S); if (list() !== '1,3' || masks() !== '0000') bad.push(`${list()} ${masks()}`); a[1].root.visible = true; a[0].root.position.x = 9; S.updateMatrixWorld(true); M.drawFeet(S); if (list() !== '9,2,3') bad.push(list());
    M.setCrowdPhone(false); M.drawFeet(S); if (list() !== '-' || masks() !== '1110') bad.push(`off: ${list()} ${masks()}`); return bad; },
  // a spear put away is not on the simplified figure either; another who wears the same body keeps his
  'what he has put away is not on his simplified figure either (away)': (M) => { const bad = [], tri = (n) => Array.from({ length: n * 3 }, (_, i) => i), geo = (order) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(27 * 3), 3)); g.setIndex(order); g.userData.loose = [{ v0: 9, v1: 15 }, { v0: 15, v1: 21 }]; return g; };
    const mk = (g) => { const root = new THREE.Group(), body = new THREE.Mesh(g), bow = new THREE.Mesh(g), spear = new THREE.Mesh(g), mesh = new THREE.Mesh(g); mesh.name = 'far_body'; bow.userData.farLoose = 0; spear.userData.farLoose = 1; root.add(body, bow, spear, mesh); const rig = { root, height: 1.8, footY: 0, far: { mesh, hide: [body, bow, spear] } }; M.track(rig); return { mesh, bow, spear }; }, g = geo(tri(9)), a = mk(g), b = mk(g);
    const range = (x) => { x.mesh.onBeforeRender(); const n = Math.min(x.mesh.geometry.drawRange.count, 27), seen = [...x.mesh.geometry.index.array].slice(0, n); x.mesh.onAfterRender(); if (x.mesh.geometry.drawRange.count !== Infinity) bad.push('the range is left behind'); return ['body', 'bow', 'spear'].filter((_, k) => seen.some((v) => (k === 0 ? v < 9 || v >= 21 : k === 1 ? v >= 9 && v < 15 : v >= 15 && v < 21))).join(); };
    a.spear.userData.away = true; const r = [range(a), range(b)]; a.spear.userData.away = false; a.bow.userData.away = true; r.push(range(a)); a.bow.userData.away = false; r.push(range(a)); const laid = geo(tri(9).reverse()); a.mesh.geometry = laid; a.spear.userData.away = true; r.push(range(a)); if ([...laid.index.array].sort((x, y) => x - y).join() !== tri(9).join()) bad.push('triangles lost');
    if (r.join(' ') !== 'body,bow body,bow,spear body body,bow,spear body,bow') bad.push(r.join(' ')); return bad; },
  // the weapons in people's hands: one draw, each where it is held; one put away, one that throws a shadow and one in another scene left alone
  'the weapons in the hands are one draw together (held)': (M) => { const bad = [], S = new THREE.Scene(), other = new THREE.Scene(), mat = new THREE.MeshStandardMaterial({ vertexColors: true }), geo = (h) => { const g = new THREE.BoxGeometry(0.1, h, 0.1).toNonIndexed(); g.deleteAttribute('uv'); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.5), 3)); return g; };
    const sword = geo(1), shield = geo(0.4), mk = (g, x, s = S) => { const hand = new THREE.Group(), m = M.holdMesh(new THREE.Mesh(g, mat)); hand.add(m); hand.position.x = x; s.add(hand); return m; }, a = [mk(sword, 1), mk(shield, 2), mk(sword, 3), mk(shield, 4), mk(sword, 5, other)]; a[2].parent.visible = false; a[3].castShadow = true; S.updateMatrixWorld(true); other.updateMatrixWorld(true); const e = new THREE.Matrix4();
    const list = () => { const b = S.getObjectByName('held_weapons'), out = []; if (b && b.visible) for (let i = 0; i < 48; i++) { let v = false; try { v = b.getVisibleAt(i); } catch { break; } if (v) { b.getMatrixAt(i, e); out.push(`${e.elements[12]}:${b.getGeometryIdAt(i)}`); } } return out.join(); }, masks = () => a.map((m) => m.layers.mask).join('');
    M.setCrowdPhone(true); M.drawHeld(S); if (list() !== '1:0,2:1' || masks() !== '00011') bad.push(`${list()} ${masks()}`); a[2].parent.visible = true; a[0].parent.visible = false; M.drawHeld(S); if (list() !== '2:1,3:0') bad.push(list()); a[1].parent.visible = a[2].parent.visible = false; M.drawHeld(S); if (list() !== '') bad.push(`put away: ${list()}`);
    { const pot = M.holdMesh(new THREE.Mesh(shield, new THREE.MeshStandardMaterial({ vertexColors: true, name: 'acting_props' }))), broom = M.holdMesh(new THREE.Mesh(sword, pot.material)); a[1].parent.visible = true; pot.position.x = 7; broom.position.x = 8; S.add(pot, broom); S.updateMatrixWorld(true); M.drawHeld(S); const b = S.getObjectByName('held_things'), at = [0, 1].map((i) => { b.getMatrixAt(i, e); return e.elements[12]; }).join(); if (list() !== '2:1' || !b.visible || at !== '7,8' || b.material.name !== 'acting_props' || pot.layers.mask || broom.layers.mask) bad.push(`things: ${list()} | ${at}`); S.remove(pot, broom); M.drawHeld(S); if (b.visible) bad.push('things put away are still drawn'); }
    M.setCrowdPhone(false); M.drawHeld(S); if (masks() !== '11111') bad.push(`off: ${masks()}`); return bad; },
  // a stand-in in plain clothes: what is taken off him (quiver, spear, gold) is not on his simplified figure either, and the others of his body keep theirs
  'who puts the epic things away has none on his simplified figure (plain)': (M) => { const root = new THREE.Group(), mesh = (name, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ name: mat })); m.name = name; root.add(m); return m; }; mesh('dhoti', 'Dhoti_glb'); mesh('quiver', 'Leather_glb'); mesh('armlet_L', 'Gold_glb');
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(27), 3)); g.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]); g.userData.runs = [{ v0: 0, v1: 3, mat: 'Dhoti', name: 'dhoti' }, { v0: 3, v1: 6, mat: 'Leather', name: 'quiver' }, { v0: 6, v1: 9, mat: 'Gold', name: 'armlet_L' }]; const far = new THREE.Mesh(g); far.name = 'far_body'; root.add(far);
    const n = M.plainClothes({ root, far: { mesh: far, hide: [] } }), got = `${n} ${[...far.geometry.index.array].join('')} ${g.index.count} ${!!far.geometry.userData.runs}`; return got === '2 012 9 true' ? [] : [got]; },
  // cloth of bark is of one colour on the simplified figure too: the stripes and borders of the cloth's picture are gone from him, not from the others of his body
  'cloth of bark has no stripes on the simplified figure (stripes)': (M) => { const g = new THREE.BufferGeometry(), put = (k, n, v) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(6 * n).fill(v), n)); put('position', 3, 0); put('color', 3, 0.5); put('uv', 2, 0.25); g.setIndex([0, 1, 2, 3, 4, 5]); g.userData.runs = [{ v0: 0, v1: 3, mat: 'Dhoti', name: 'dhoti' }, { v0: 3, v1: 6, mat: 'Leather', name: 'belt' }];
    const root = new THREE.Group(), far = new THREE.Mesh(g); far.name = 'far_body'; root.add(far); const one = (dye) => { far.geometry = g; M.dyeRig({ root }, dye); return [...far.geometry.attributes.uv.array].join(); }, a = one(M.BARK_CLOTHES), b = one({ Dhoti: [0.1, 0.2, 0.3] }), c = [...g.attributes.uv.array].join(), all = Array(12).fill(0.25).join(); return a === '0,0,0,0,0,0,0.25,0.25,0.25,0.25,0.25,0.25' && b === all && c === all ? [] : [a, b, c]; },
  // the small things of a camp (o.far) are not drawn where they are two points high
  'the small things of a camp are left out far off, the others not (small)': (M) => { const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 2, 0.1, 900); cam.position.set(0, 1.5, 0); cam.lookAt(0, 1.5, -10); S.add(cam); const mk = (far) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 3); [-50, -200, -400].forEach((z, i) => m.setMatrixAt(i, new THREE.Matrix4().setPosition(0, 0, z))); m.name = far ? 'fire' : 'tent'; S.add(m); M.seenOnly(m, 1, { far }); return m; }; mk(230); mk(0); S.updateMatrixWorld(true); M.stepInView(cam); const n = ['fire', 'tent'].map((k) => S.getObjectByName(k + '_seen').count).join(); return n === '2,3' ? [] : [n]; },
  // the shader's own line for a leg, worked out here for every leg of a horseman and a chariot at the widest step: it stays under the belly
  'the legs of the ranks\' horses stay on them (legs)': (M) => { const line = (/if \(aPart > 0\.5 && aPart < 2\.5\) (\{.*?\})(\s|$)/m.exec(src('game/army_look.js')) || [])[1]; if (!line) return ['the line is not found'];
    const vec2 = (x, y) => ({ x, y }), rot2 = (q, a) => ({ x: q.x * Math.cos(a) - q.y * Math.sin(a), y: q.x * Math.sin(a) + q.y * Math.cos(a) }), step = new Function('transformed', 'aPart', 'sw', 'uHip', 'vec2', 'rot2', 'sin', 'cos', line.replace(/\b(float|vec2) (?=\w+ =)/g, 'let ')), bad = [];
    for (const k of ['horsemanGeometry', 'chariotGeometry']) { const g = M[k](), P = g.attributes.position, A = g.attributes.aPart; let up = 0, far = 0, legs = 0; for (const sw of [-0.5, 0.5]) for (let i = 0; i < P.count; i++) { const part = A.getX(i); if (part < 0.5 || part > 2.5) continue; legs++; const t = { x: P.getX(i), y: P.getY(i), z: P.getZ(i) }; step(t, part, sw, 0.95, vec2, rot2, Math.sin, Math.cos); up = Math.max(up, t.y - Math.max(1.1, P.getY(i))); far = Math.max(far, Math.abs(t.z - P.getZ(i)) - 0.55, -t.y - 0.05); }
      if (!legs || up > 0.02 || far > 0) bad.push(`${k}: ${legs} corners, ${up.toFixed(2)} m over the belly, ${far.toFixed(2)} m from its horse`); } return bad; },
  'only what the camera looks at goes to the graphics card (inview)': (M) => { const bad = [], S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 2.2, 0.1, 900), n = 400, m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 2, 1), new THREE.MeshBasicMaterial(), n), off = { x: 0 }; S.add(cam, m); m.name = 'ranks';
    for (let i = 0; i < n; i++) m.setMatrixAt(i, new THREE.Matrix4().setPosition(Math.sin(i * 2.4) * (3 + i * 0.4), 0, Math.cos(i * 2.4) * (3 + i * 0.4))); m.setColorAt(0, new THREE.Color()); M.seenOnly(m, 1.5, { key: () => off.x.toFixed(0), shift: (i, o) => { if (i === 7) return null; o.x = off.x; return o; } });
    let most = 0, sum = 0, looks = 0; const f = new THREE.Frustum(), p = new THREE.Vector3(), q = new THREE.Matrix4();
    for (let k = 0; k < 300; k++) { cam.position.set(Math.sin(k * 0.05) * 4, 2, k * 0.04); cam.rotation.y = k * 0.03 + (k % 100 === 0 ? 2 : 0); off.x = k * 0.2; cam.updateMatrixWorld(); S.updateMatrixWorld(true); M.stepInView(cam); const v = S.getObjectByName('ranks_seen'); f.setFromProjectionMatrix(q.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const drawn = new Set(); for (let j = 0; j < v.count; j++) { v.getMatrixAt(j, q); drawn.add(q.elements[12].toFixed(3) + ' ' + q.elements[14].toFixed(3)); } sum += v.count; looks++; most = Math.max(most, v.count);
      for (let i = 0; i < n; i++) { if (i === 7) continue; m.getMatrixAt(i, q); const key = q.elements[12].toFixed(3) + ' ' + q.elements[14].toFixed(3); p.setFromMatrixPosition(q); p.x += off.x; if (f.containsPoint(p) && !drawn.has(key)) { bad.push(`look ${k}: one who is in view is not drawn`); break; } } if (bad.length > 2) break; }
    if (sum / looks > n * 0.62) bad.push(`${Math.round(sum / looks)} of ${n} are drawn`); m.removeFromParent(); M.stepInView(cam); if (S.getObjectByName('ranks_seen')) bad.push('the drawn ones stay when the ranks are gone'); return bad; },
  'the far hills: every square before the camera is in the drawn part of the list (hills)': (M) => { const bad = [], LAND = M.LAND, segs = 128, U = { x0: -24, y0: -20, segs, cell: 0.5 }, idx = new Uint32Array(segs * segs * 6); for (let i = 0; i < idx.length; i++) idx[i] = Math.floor(i / 6);
    const t = Object.create(LAND.prototype); Object.assign(t, { phone: true, stats: {}, chunks: new Map([['1', { x: 5, y: 5, mesh: { visible: true } }]]), farMat: new THREE.MeshBasicMaterial(), world: { tiles: new Map(), toWorldKm: (v) => ({ x: 5.4 + v.x / 1000, y: 5.6 - v.z / 1000 }) }, far: new THREE.Mesh(new THREE.BufferGeometry()) }); t.far.geometry.setIndex(new THREE.BufferAttribute(idx, 1)); t.far.userData = { ...U, fullIndex: idx }; t.cutFar({ x: 5.4, y: 5.6 });
    const cam = new THREE.PerspectiveCamera(50, 2.2, 0.1, 1e6), f = new THREE.Frustum(), q = new THREE.Matrix4(), p = new THREE.Vector3(); let sum = 0, looks = 0; cam.rotation.order = 'YXZ';
    for (let k = 0; k < 80; k++) { cam.position.set(k, 3, -k); cam.rotation.set(-0.5 + (k % 9) * 0.12, k * 0.171, 0); cam.updateMatrixWorld(); t.lookFar(cam, false); const I = t.far.geometry.index.array, on = new Set(); for (const g of t.far.geometry.groups) { sum += g.count; for (let i = g.start; i < g.start + g.count; i += 6) on.add(I[i]); } looks++;
      f.setFromProjectionMatrix(q.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let n = 0; for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const x = U.x0 + (i + a) * U.cell, y = U.y0 + (j + b) * U.cell; if (Math.floor(U.x0 + i * U.cell) === 5 && Math.floor(U.y0 + j * U.cell) === 5) continue; p.set((x - 5.4) * 1000, 0, -(y - 5.6) * 1000); if (f.containsPoint(p) && !on.has(j * segs + i)) n++; } if (n) { bad.push(`look ${k}: ${n} corners in view are not drawn`); if (bad.length > 2) break; } }
    if (sum / looks > idx.length * 0.55) bad.push(`${Math.round(sum / looks / idx.length * 100)} of 100 squares are drawn`); return bad; },
  // the ranks' horsemen and chariots are seen from a few metres too: rounded shapes, not plain boxes, and none is drawn round the camera's eye
  'no crates among the armies (army)': (M) => { const bad = [], share = (g) => { const p = g.attributes.position, n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let flat = 0, all = 0; for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.crossVectors(b.sub(a), c.sub(a)); const s = n.length(); if (!s) continue; n.divideScalar(s); all += s; if (Math.max(Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)) > 0.999) flat += s; } return flat / all; };
    for (const k of ['horsemanGeometry', 'chariotGeometry']) { const g = M[k](), s = share(g), t = g.attributes.position.count / 3; if (s > 0.5) bad.push(`${k}: ${Math.round(s * 100)} of 100 of it are the sides of boxes`); if (t > 1000) bad.push(`${k}: ${t} triangles`); }
    // (the crew in the small car stand on its floor, as tall as the men on foot: they grew by a head when the real ones took their place)
    const head = (g) => { const P = g.attributes.position, C = g.attributes.color; let y = 0; for (let i = 0; i < P.count; i++) if (Math.abs(C.getX(i) - 0.27) + Math.abs(C.getY(i) - 0.12) < 0.02) y = Math.max(y, P.getY(i)); return y; }, tall = head(M.chariotGeometry()) - 0.8, foot = head(M.soldierGeometry(true)); if (!(foot > 1.4) || Math.abs(tall - foot) > 0.12) bad.push(`the crew of a car are ${tall.toFixed(2)} m tall, the men on foot ${foot.toFixed(2)}`);
    const mk = src('game/army.js').match(/mk\('(chariot|horse|elephant)', \w+, [\d.]+, \d+, \d+, [\d.]+\)/g) || []; if (mk.length !== 3 || mk.filter((x) => / 1\)$/.test(x)).length !== 2) bad.push('a plain horseman or chariot is drawn nearer than 10 m, or 14 m in a scene'); if (!/MeshStandardMaterial/.test(src('game/army_look.js').split('export function armyMaterial')[1])) bad.push('the ranks get no light of the sky');
    // (who is drawn: in a scene decided once per shot, whole or not; in play a grain while he walks, none a second after he stands)
    const U = M.armyUniforms(), S = {}, o = V(5, 0, 0), run = (n, scene, at, step = 0, off = 0) => { const p = at.clone(); for (let i = 0; i < n; i++) { p.x += step; o.x += off; M.eyeStep(U, S, p, scene, o, o, 1 / 30); } return p; };
    run(60, false, V(0, 0, 0), 0.05); if (U.uGrain.value !== 2.5 || U.uEyeM.value !== 10 || U.uEyeP.value.x < 2.9) bad.push(`walking: ${U.uGrain.value} ${U.uEyeP.value.x}`); run(60, false, V(3, 0, 0)); if (U.uGrain.value !== 0) bad.push(`he stands and somebody stays half drawn: ${U.uGrain.value}`);
    run(1, true, V(3, 0, 0)); const end = run(90, true, V(3, 0, 0), 0.05, 0.03); if (U.uGrain.value !== 0 || U.uEyeM.value !== 14 || Math.abs(U.uEyeP.value.x - 3) > 0.1 || Math.abs(U.uSee0.value.x - 5) > 0.1) bad.push(`within a shot somebody comes or goes: ${U.uEyeP.value.x} ${U.uSee0.value.x}`); end.x += 8; run(1, true, end); if (U.uEyeP.value.x !== end.x || Math.abs(U.uSee0.value.x - o.x) > 1e-6) bad.push('a new shot is not decided anew'); o.x = 30; run(1, true, end); if (U.uSee0.value.x !== 30) bad.push('the lines were set down before the camera and stand in it');
    if (!/army\.eye\(dt\)/.test(src('main.js'))) bad.push('nobody asks after the camera is set'); return bad; },
  // row 5: put down with a wall at his back, the camera was pressed against his neck
  'a wall at his back: the camera turns to where it has room, and not in the open (5)': (M) => {
    const bad = [], at = V(0, 0, 0), wall = (p, d, far) => (d.z < 0 && 1.5 / -d.z < far && Math.abs(d.x / d.z * 1.5) < 3 ? V(0, 0, 1) : null);
    const y = M.openYaw(wall, at, 0), back = V(-Math.sin(y), 0, -Math.cos(y)); if (wall(at, back, 4)) bad.push(`still against the wall (${y})`); if (Math.abs(y) > 1.6) bad.push(`turned further than it must (${y.toFixed(2)})`);
    if (M.openYaw(() => null, at, 0.7) !== 0.7) bad.push('turned in the open'); return bad;
  },
  // row 6: "Go there" stood under a running clock, and came in a fight
  'no "Go there" in a mission, a job, a chase or a fight; else yes (6)': (M) => {
    const g = (o = {}) => ({ campaign: { travelOffer: () => 'offer' }, runner: { busy: false }, jobs: { run: null }, heat: { level: 0 }, c: { heroControls: { otherAt: -1e9, melee: { foes: () => [] }, acts: { busy: null, contextLast: () => null } } }, tvT: 9, ...o }), ask = (o) => M.Game.prototype.travelNow.call(g(o)), bad = [];
    if (ask() !== 'offer') bad.push('never offered'); if (ask({ jobs: { run: { kind: 'courier' } } })) bad.push('in a job'); if (ask({ runner: { busy: true } })) bad.push('in a mission'); if (ask({ heat: { level: 1 } })) bad.push('in a chase');
    if (ask({ c: { heroControls: { otherAt: -1e9, melee: { foes: () => [1] } } } })) bad.push('in a fight'); return bad;
  },
  // row 13: "Kaurava retainer balcony", "Ip gate guard", "Dog hunting"
  'no person has a name made of code words (13)': (M) => {
    const ids = new Set(); for (const m of missions) walk(m, (o) => { if (o.do === 'spawn_npc' && o.npc) ids.add(o.npc); }); const bad = [];
    for (const id of ids) for (const lang of ['en', 'hi']) { const n = M.Hud.prototype.name.call({ lang }, id); if (!n || /_|\d$|undefined/.test(n) || (lang === 'en' && /^(Ip|Job|Npc|Tale|Side|Dog) [a-z]|\b(ip|dasyu guard|retainer balcony)\b/.test(n))) bad.push(`${id}: ${n}`); } return bad;
  },
  // row 18: "0.5" / "km" on two lines
  'a number and its unit stay on one line (18)': (M) => {
    const d = { textContent: '' }, H = { lang: 'en', t: (k) => k, nextBox: { querySelector: () => d }, objBox: { querySelector: () => d } }, bad = [];
    for (const [f, m] of [['nextDistance', 57], ['nextDistance', 1840], ['objectiveDistance', 57]]) { M.Hud.prototype[f].call(H, m); if (!/\d\u00a0k?m/.test(d.textContent)) bad.push(`${f}: "${d.textContent}"`); }
    for (const f of ['game/game.js', 'game/hud.js', 'ui/ui.js', 'ui/radar.js']) src(f).split('\n').forEach((l, i) => { if (/toFixed\(\d\)\} k?m\b|\} \$\{[\w.]*t\('k?m'\)\}/.test(l) && !/console|\.log\(|\.why/.test(l)) bad.push(`${f}:${i + 1}`); }); return bad;
  },
  // row 21: a spear before the face of the one who speaks
  'a spear before a face is found, and the picture without one is taken (21)': (M) => {
    const cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 100); cam.position.set(0, 1.6, 2); cam.lookAt(0, 1.6, 0); cam.updateMatrixWorld(true);
    const man = (spear) => { const o = new THREE.Group(); if (spear) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.4, 0.05), new THREE.MeshBasicMaterial()); s.position.set(0, 1.4, 0.6); o.add(s); } o.updateMatrixWorld(true); return { npcId: 'master', loaded: true, pos: V(), yaw: 0, obj: o }; };
    const ask = (n) => M.shotFault({ sys: {}, npcs: new Map([['a', n]]), props: new Map(), state: { yaw: 0, pos: V(5, 0, 5) }, c: { hero: { obj: new THREE.Group() } }, world: { heightAt: () => 0 }, lineOfSight: () => true, face: (x) => (x === 'hero' ? V(5, 1.6, 5) : V(0, 1.6, 0)) }, cam, n, null, false), bad = [];
    if (!/carries covers/.test(ask(man(true)) || '')) bad.push(`with a spear: ${ask(man(true))}`); if (ask(man(false))) bad.push(`without: ${ask(man(false))}`); return bad;
  },
  // row 23: "No killing" and the sword came out
  'where a dead man fails the mission no blade comes out by itself (23)': (M) => {
    const ask = (when, params) => { const stage = { fail: [{ when }] }; return M.Tactics.prototype.noKill.call({ g: { sys: { ctx: { stage }, activeDefeat: () => [{ def: { target: 'thief', params } }] } } }); }, dead = { type: 'npc_dead', npc: 'thief' }, bad = [];
    if (!ask(dead)) bad.push('the thief may not die'); if (!ask({ type: 'any', of: [dead] })) bad.push('... one of several ways to fail'); if (ask({ type: 'timer_over' })) bad.push('a free fight'); if (ask(dead, { nonlethal: true })) bad.push('a blade turned flat'); return bad;
  },
  // row 29: the seller showed the buyer his back
  'who comes to the counter is looked at; away means to his side, not his back (29)': (M) => {
    const s = { yaw: 0, keeperAt: V(), lookT: 0.01, away: false, npc_: { pos: V() } }, hero = V(0, 0, 9), w = (dt) => M.Economy.prototype.watch.call({ keeper: (x) => x.npc_, banned: () => false, keeperUp: () => true, rand: () => 0.5, shop: null, open: () => true, g: { sceneOf: (p) => p }, h: { state: { pos: hero } } }, s, dt), bad = [];
    w(0.1); if (!s.away || !s.npc_.faceTarget) bad.push('never looks away'); else { const f = s.npc_.faceTarget, off = Math.abs(Math.atan2(f.x, f.z)); if (off > 2.1) bad.push(`his back: ${(off * 57.3).toFixed(0)} degrees`); }
    hero.set(0, 0, 1.4); w(0.1); if (s.away || s.npc_.faceTarget) bad.push('he goes on looking away from a buyer'); w(3); if (s.away) bad.push('he turns away within 3 s of a buyer coming'); return bad;
  },
  // row 25: the robbers' camp had a bare black cone for a tent
  'the robbers\' camp has a ridge tent, no bare cone (25)': (M) => {
    const root = new THREE.Group(), a = Object.create(M.Activities.prototype); a.g = { root, onGround: (p) => p, sys: any, c: { base: '', heroControls: { base: '' }, world: {} }, world: {}, manifest: { pbr_textures: {} } }; a.clearCamp = () => {}; try { a.makeCamp(V()); } catch (e) { if (!root.children.length) return ['error: ' + e.message]; }
    const bad = []; let tris = 0, cone = false; root.traverse((o) => { if (!o.isMesh) return; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; o.geometry.computeBoundingBox(); if (o.geometry.type === 'ConeGeometry' && o.geometry.boundingBox.max.y - o.geometry.boundingBox.min.y > 1) cone = true; });
    if (cone) bad.push('a bare cone'); if (tris < 80) bad.push(`${tris} triangles`); return bad;
  },
  // row 26: yesterday's card stood over the next job
  'a new job puts the last job\'s card away (26)': (M) => {
    const on = new Set(['on']), a = Object.create(M.Activities.prototype); Object.assign(a, { g: { c: {} }, run: null, card: { classList: { remove: (c) => on.delete(c), add: (c) => on.add(c) } }, cardLeft: 9, blocked: () => false, spend: () => true, w: (k) => k }); try { a.start('courier', 0); } catch { /* the rest of a job needs the game */ }
    return on.has('on') || a.cardLeft > 0 ? ['the old card stays'] : [];
  },
  // doc 21 S3: the shadow began 17 to 24 cm beside the feet
  'the shadow begins at the feet: under 10 cm beside them on a phone and on the low step (S3)': (M) => {
    const line = src('render/look.js').match(/function fitBias\(sh\) \{.*\}/); if (!line) return ['fitBias is gone']; const fit = new Function('sh', `${line[0]} fitBias(sh); return sh.bias;`), bad = [];
    const off = (half, map) => Math.abs(fit({ camera: { left: -half, right: half, near: 1, far: 600 }, mapSize: { x: map } })) * 599; const P = M.TIERS.phone, L = M.TIERS.low;
    for (const [n, half, map] of [['phone', P.sunShadow.box, P.sunShadow.map], ['low', L.shadowFar, L.shadowMap]]) if (off(half, map) > 0.1) bad.push(`${n}: ${(off(half, map) * 100).toFixed(0)} cm`); return bad;
  },
  // doc 21 S6: the way ran straight at a wall that came in after it was made
  'a way made before a town\'s walls came in is made anew (S6)': (M) => {
    let made = 0; const geo = () => ({ collider: { geometry: new THREE.BufferGeometry() }, place: null }), world = { tiles: new Map([['a', geo()]]) }, at = V();
    const f = new M.Feet({ g: { world, heroF0: () => at, c: {}, sys: { ways: { shun: [1], clear: () => false, trunk: () => false } }, onGround: (p) => p } }); f.sees = () => false; f.refuse = () => {}; f.route = () => { made++; return { pts: [V(0, 0, 50), V(0, 0, 600)], len: 600 }; };
    const go = () => { try { f.corner(V(0, 0, 600), 0.03); } catch (e) { return e.message; } return null; }, bad = []; const e = go(); if (e) return ['error: ' + e]; go(); go(); if (made !== 1) bad.push(`made ${made} times with nothing new`);
    world.tiles.set('b', geo()); go(); if (made !== 2) bad.push('the old way is kept'); return bad;
  },
};
const said = console.log; const quiet = async (f) => { console.log = () => {}; try { return await f(); } finally { console.log = said; } };
let bad = 0; const say = (ok, t, x) => { if (!ok) bad++; said(`${ok ? 'PASS' : 'FAIL'} ${t}${x && x.length ? ' ' + JSON.stringify(x.slice(0, 12)) : ''}`); };
const run = async (M, n) => { try { return await CHECKS[n](M); } catch (e) { return ['error: ' + e.stack.split('\n').slice(0, 3).join(' ')]; } };
const M = await quiet(() => code()); const names = Object.keys(CHECKS); for (const n of names) { const r = await run(M, n); say(!r.length, n, r); }

// ---- each repair taken out: its check fails
const CUTS = [
  ['goal', 'ui/touch_layout.js', 'Math.min(340 * hud, Math.max(150, (W - 400 * hud) / 2 - M - 8 - Math.max(sa.l, sa.r)))', '340 * hud'],
  ['call', 'game/feel.js', 'return !r.busy && ', 'return '],
  ['small, letters', 'ui/patra.js', '.replace(/^(An?|The|Your) /, (m) => m.toLowerCase())', ''],
  ['small, toast', 'ui/label_declutter.js', '#game-ui .g-top > *, ', ''],
  [4, 'game/prop_plain.js', 'if (re.test(model)) return shape ?', "if (re.test(model)) return true ? { shape: 'sack', n: 1, gap: 1 } : shape ?"],
  ['names', 'game/prop_plain.js', "[/^mugger/, 'mugger', 3], ", ''],
  ['swims', 'game/acting.js', 'n.animalObj.position.y = swimsAt(n.obj.position.y);', ''],
  ['croc', 'game/prop_plain.js', 'MUGGER_DEEP = 0.2', 'MUGGER_DEEP = 0.47'],
  ['horse', 'render/crowd.js', "!_f.intersectsSphere(_s) ? 2 : ", ''],
  ['horse', 'render/crowd.js', 'HORSE_M = 12', 'HORSE_M = 1e9'],
  ['horse', 'render/crowd.js', 'o !== crowd.mine && ', ''],
  ['inview', 'render/in_view.js', 'step + SLACK_M + dist * WIDE', '0'],
  ['inview', 'render/in_view.js', 's.dir.dot(_d) > TURN) continue;', 's.dir.dot(_d) > -2) continue;'],
  ['inview', 'render/in_view.js', '< -r) { out = true;', '< -r) { out = false;'],
  ['shadow', 'render/crowd.js', 'o.visible = visible; o.castShadow = cast; } swapped', 'o.visible = visible; } swapped'],
  ['shadow', 'render/crowd.js', 'put(rig.far.mesh, true, true);', ''],
  ['whole', 'render/crowd.js', 'draws > DRAWS[1] || ', ''],
  ['whole', 'render/crowd.js', 'says ? Infinity : fullCut', 'fullCut'],
  ['whole', 'render/crowd.js', 'says ? -1 : ', ''],
  ['whole', 'render/crowd.js', 'Math.min(_near[1] + 0.15, _near[2]) : FULL_M', 'FULL_M : FULL_M'],
  ['whole', 'render/crowd.js', ': FULL_M; }', ': 1e9; }'],
  ['held', 'render/held.js', 'if (!room || !shown) continue;', 'if (!room) continue;'],
  ['held', 'render/held.js', '&& !m.castShadow', ''],
  ['plain', 'game/townsfolk.js', 'if (g) far.geometry = g;', 'if (false) far.geometry = g;'],
  ['stripes', 'game/dye.js', 'if (dye && dye.plain && u)', 'if (false)'],
  ['away', 'render/crowd.js', 'mesh.onBeforeRender = mesh.onBeforeShadow = on;', ''],
  ['away', 'render/crowd.js', 'if (cut) cut.setDrawRange(0, Infinity);', ''],
  ['held', 'render/held.js', 'm.layers.mask = room ? 0 : 1;', ''],
  ['white', 'game/prop_looks.js', 'white ? whiten(x.o) : x.o', 'x.o'],
  ['white', 'game/acting.js', "whiteCar(n)", 'false'],
  ['white', 'game/acting.js', ", npc_uttara: 'npc_arjuna'", ''],
  ['white', 'game/player/mount.js', 'this.coat(isWhite(p && p.model, id));', ';'],
  ['white', 'game/white_coat.js', 'white.set(m, w); ', ''],
  ['white', 'game/prop_looks.js', "propLook('chariot_race', hc, white)", "propLook('chariot_race', hc)"],
  ['white', 'game/systems.js', 'if (!v && this.vehicle && !this.ox', 'if (false'],
  ['white', 'game/prop_plain.js', ": /white/.test(model)) whiten(h.o)", ': /white/.test(model)) 0'],
  ['white', 'game/prop_plain.js', 'if (isWhite(model)) whiten(h.o)', 'if (isWhite(model)) 0'],
  ['small', 'render/in_view.js', 'if (dist > (o.far || Infinity)) continue;', ''],
  ['feet', 'render/crowd.js', 'room && shown', 'room'],
  ['feet', 'render/crowd.js', '!c || c.userData.city', '!c'],
  ['shadow', 'render/crowd.js', 'SHADOW_M = 23', 'SHADOW_M = 3'],
  ['hills', 'land/terrain.js', 'FAR_WIDE = 0.3', 'FAR_WIDE = -0.1'],
  ['hills', 'land/terrain.js', 'if (all) w = Math.PI;', 'w = Math.PI;'],
  ['whole', 'render/crowd.js', 'if (all > HEAVY[1] || draws > DRAWS[1] || crowd.force) {', 'if (false) {'],
  ['whole', 'render/crowd.js', '(crowd.simple || 0) * WHOLE', '0'],
  ['army', 'game/army_look.js', "if (!scene || cut) {", "if (true) {"],
  ['army', 'game/army_look.js', "S.still > 1 ? -5 : 5", "5"],
  ['army', 'game/army_look.js', "...horse(0, 0), saddleGeometry", "box(0.4, 0.55, 1.5, 0, 1.25, 0, HORSE), saddleGeometry"],
  [5, 'game/openview.js', 'return yaw + t;', 'return yaw;'],
  [6, 'game/game.js', ' || (this.jobs && this.jobs.run)) return null;', ') return null;'],
  [13, 'game/hud.js', 'plain(id, this.lang); return', "''; return"],
  [18, 'game/hud.js', '\\u00a0', ' '],
  [21, 'game/scene_shot.js', 'if (held(x)) return', 'if (false) return'],
  [23, 'game/player/tactics.js', 'return this.nkDead.length > 0 &&', 'return false &&'],
  [29, 'game/economy.js', 'if (by && !s.by) {', 'if (false) {'],
  [25, 'game/activities.js', 'ridge(T, -2.8, -1.8, 0.5, 0x8d7550, 0x5c3b26, 3, 3.4, 1.9); grp.add(...setMeshes(T, this.g));', 'grp.add(new THREE.Mesh(new THREE.ConeGeometry(1.6, 2, 4)));'],
  [26, 'game/activities.js', "this.card.classList.remove('on'); this.cardLeft = 0;            //", '//'],
  ['S3', 'render/quality.js', 'shadowMap: 2048 /* (15 cm', 'shadowMap: 1024 /* (15 cm'],
  ['S6', 'game/autopilot_walk.js', 'if (this.built !== built) {', 'if (false) {'],
];
if (process.env.PROVE !== '0') for (const [row, ...cut] of CUTS) { const n = names.find((x) => x.endsWith(`(${row})`)); let r; try { r = await run(await quiet(() => code(cut)), n); } catch (e) { say(false, `row ${row}: ${e.message}`); continue; } say(r.length > 0 && !/^error/.test(r[0]), `row ${row}: with the repair taken out the check fails`, r); }
console.log(bad ? `FAILED ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
