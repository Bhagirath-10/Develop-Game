// Rathayuga review preview: walk the built world tiles with a built character.
// This is a viewer for the pipeline outputs, NOT the game (the game is made in Unity, docs/design/14-engine-plan.md).
import { goOn } from './game/go_on.js';          // a fault in one part of a step does not stop the loop
import { storyChapter } from './game/story_chapter.js';
import { NearHide, WallSwing, EaveDrop, UnderEaves, camFloor, keepSide, sideRoom, headRoom, twoFaced, ON_FOOT, ON_CAR } from './game/camclear.js';
import { collidersNear } from './game/near_walls.js'; import { indoor, roomAt, floorY, bumpRoom, drawRoom } from './game/indoor.js';
import { townPost } from './game/town_districts.js';
import { SolidProbe } from './game/solid_probe.js';
import { Solid } from './game/solid.js';
import { declutter } from './ui/label_declutter.js';
import { crownLimit, crownsNear, bumpSolid } from './game/player/mountcollide.js';
import * as THREE from 'three';
import './render/fast_geometry.js';
import { setSight, SIGHT, leafCut, LEAF, CROWNS } from './render/sightcut.js';
import { World } from './world.js';
import { Land } from './land/land.js';
import { Green } from './render/green.js';
import { landRoom } from './game/ways_land.js';
import { loadCharacter as loadBody, pose, Labels, setClip, turnHead, bodies, prepareCharacter, bodiesKept, farBody } from './people.js';
import { applyPose, MOVES } from './game/player/body.js';
import { underCloth } from './render/under_cloth.js';       // (the legs under the dhoti: a switch for the tests)
import { startGame, MISSION_CHARS } from './game/game.js';
import { townCast, dress, setTownLang, work as townWork, townInfo } from './game/townsfolk.js';
import { Look, TIMES } from './render/look.js';
import { DayClock } from './render/night.js';
import { setDull } from './render/burning.js';
import { LampField } from './render/lamps.js';
import { TREE_MAT } from './render/crowns.js'; import { GROUND_U } from './render/terrain.js';
import { installComeback, goSmooth, state as comeback } from './ui/comeback.js';
import { memory, MEMORY, phoneState, phoneGb, memoryRow, trim, letGo } from './render/memory.js';
import { watchPictures, pics } from './render/pictures.js';
import { TIERS, RQ, pickTier, FpsGovernor, DynamicRes, StepWatch, widthsFor, leastNow, SMOOTH_FPS, cutout, isPhoneAgent, isSoftwareGl, probeGpu, gpuStep, phoneTier, MAX_STEP, BATTERY } from './render/quality.js';
import { Thermal, WARM_NOTE } from './render/thermal.js';
import { TownHidden } from './render/town_hidden.js'; import { townOne, showParts } from './render/town_one.js'; import { roofNow } from './render/face_light.js';
import { updateCrowd, setCrowdPhone, setCrowdStep, crowd, speaks, cameraCut, bodiesReady } from './render/crowd.js';
import { inView } from './render/in_view.js';
import { perf, mark, span, nextFrame } from './render/perf.js';
import { createPerfOverlay } from './ui/perf.js';
import { report, startReport, about } from './ui/report.js';          // what goes wrong while somebody plays (Pause > Report a problem)
import { speaker } from './render/people_work.js';
import { LOOK } from './render/people_look.js';
import { GroundLife } from './render/groundlife.js';
import { ShaderWarmer } from './render/warmup.js';
import { createUi } from './ui/ui.js';
import { Radar } from './ui/radar.js';
import { savedHeight } from './ui/saved_place.js';
import { HeroControl } from './game/player/hero.js';
import { attachEconomy } from './game/economy.js';
import { attachCurio } from './game/curio.js';
import { attachHeroes } from './game/heroes.js';
import { attachMystery } from './game/mystery.js';
import { attachGuide } from './game/guide.js';
import { attachFeel } from './game/feel.js';            // the feel of missions and work: intros, bands, slow motion, shake (Dec 22)
import { SkyLife } from './render/feel_look.js';        // birds, kitchen smoke, banners in the wind, the river's waves
import { attachSabha } from './net/sabha_play.js';
import { attachWild } from './game/wild.js';
import { attachCity } from './game/city_life.js';
import { TownLife } from './game/townlife.js';
import { audio } from './audio/audio.js';
import { spoken } from './audio/spoken.js';
import { registerOffline } from './ui/offline.js';       // the service worker: plays offline after the first load (doc 18 MO5)
import { cast } from './game/cast.js';
import { dressOne } from './game/dye.js';
import { content } from './ui/content.js';                // the phone app's first pack and the rest it downloads (doc 18 MO4)
import { contentChip } from './ui/content_chip.js';

const P = new URLSearchParams(location.search);
// ?q=phone|low|medium|high: the quality tier (src/render/quality.js); without it the page picks one (phone on phones,
// low with software WebGL) and steps down while the frame rate is low.  ?shadows=0 only drops the shadows.
// ?fps=60 lifts the phone tier's 30 frames a second cap (?fps=0: no cap), ?dynres=0|1 its dynamic resolution.
const NO_SHADOWS = P.get('shadows') === '0';
const BASE = 'assets/';
const errors = [];
// live: the world is drawn and the menus or play run (the start area is loaded); ready: everything is loaded
const api = (window.__preview = { live: false, ready: false, errors, frames: 0, drawn: 0, perf });
let solid = null;               // nobody inside anybody, a wall or a tree (game/solid.js); ?solid=0: off, as it was
let solidProbe = null;          // the tests' overlap detector (game/solid_probe.js), made when a test asks for it
api.townsfolk = () => npcs.map(townInfo);          // the town's people at their work (townsfolk.js, test_acting.mjs)
mark('script');
registerOffline(P, api);
// (and what of the world is in: tiles, prop and animal models, the near trees)
api.content = () => ({ ...content.state(), world: world ? { tiles: [...world.tiles.keys()], props: world.props ? world.props.models.size : 0, animals: world.animals ? world.animals.src.size : 0, trees: !!(world.near && world.near.ready) } : null });
// a person's body; while it is still to come in the phone app's download, one that is here in their colours (content.js)
async function loadCharacter(url, colours) {
  const use = content.bodyUrl(url, manifest, BASE); const of = (u) => manifest.characters.find((c) => BASE + c.glb === u);
  const rig = await loadBody(use, use === url ? colours : (of(use) || {}).colours);
  rig.bodyId = (of(use) || {}).id || null;
  if (use !== url) rig.wants = (of(url) || {}).id || null;          // his own body is still to come (src/game/swap.js)
  return rig;
}
// ?draw=demand: the world is drawn only when asked (api.draw(n): the next n frames; api.drawLeft counts them down),
// for the screens test in software WebGL, where one frame takes seconds; the logic, menus and camera run on as usual.
// api.drawOnDemand switches it at any time.
api.drawOnDemand = P.get('draw') === 'demand'; api.drawLeft = 0;
api.draw = (n = 2) => { api.drawLeft = Math.max(api.drawLeft, n); };
startReport(errors); api.report = report;
window.addEventListener('error', (e) => errors.push(String(e.message || e)));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason && e.reason.message || e.reason)));

// ---------------------------------------------------------------- renderer, scene, look (sky, light, haze, image chain)
const canvas = document.getElementById('view');
// The phone tier draws straight to the screen, so it has the GPU's own anti-aliasing (cheap on a phone's tiled GPU);
// the image chain of the other tiers has its own (SMAA), and software WebGL none (too slow).
const qUrl = (P.get('q') || '').toLowerCase();
const phoneStart = qUrl === 'phone' || (!TIERS[qUrl] && isPhoneAgent());
const renderer = new THREE.WebGLRenderer({ canvas, antialias: phoneStart && (P.get('aa') === '1' || !isSoftwareGl(probeGpu())), stencil: false, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight, false);
// (three.js reads the compiler's log of every shader at its first use, three questions to the graphics process that the page waits for; the tests read them, a player's phone need not)
renderer.debug.checkShaderErrors = !phoneStart || !!navigator.webdriver;
const tierPick = pickTier(renderer, P);
tierPick.autoTier = tierPick.tier;
// what the models are loaded as (src/render/quality.js RQ): the phone's lighter versions when it starts on the phone tier
RQ.phone = tierPick.tier === 'phone'; RQ.light = RQ.phone || tierPick.tier === 'low'; RQ.aniso = 8;
// the phone tier's step (quality.js PHONE_STEPS): its low step for a weak GPU, by the GPU's name
const phoneSays = phoneState(); memory.gb = phoneGb(phoneSays);
const stepPick = RQ.phone ? gpuStep(tierPick.gpu, P, memory.gb) : { step: 0, why: '' };
if (RQ.phone && +P.get('back') >= 2 && !P.has('step')) Object.assign(stepPick, { step: MAX_STEP, why: 'out of memory' });
if (RQ.phone) { memory.row = +P.get('back') >= 2 ? MEMORY.tiny : memoryRow(memory.gb, stepPick.step, phoneSays); watchPictures(renderer); }
RQ.low = stepPick.step >= 1; RQ.lite = stepPick.step === 2;
// Slanting pictures (the ground, a wall along the street) stay sharp into the distance: 8 reads where one looks along them (weak GPUs 4 and 2), for every
// picture that has no number of its own (until 30 Dec 2026 the phone's ground had 2, and clothes, faces, goods and the grain of the ground 1: all smeared)
if (RQ.phone) RQ.aniso = [8, 4, 2][stepPick.step];
THREE.Texture.DEFAULT_ANISOTROPY = RQ.phone ? RQ.aniso : 1;
{ const a = renderer.getContextAttributes(); RQ.a2c = RQ.phone && !!(a && a.antialias); cutout(TREE_MAT); if (RQ.phone) GROUND_U.uNoise.value.anisotropy = RQ.aniso; }
// the lite step (doc 18 MO6, a 3 GB phone): every picture goes to the GPU at 512 px at most (three.js shrinks the ones
// above its renderer's largest texture size as it uploads them), a quarter of the memory of a 1024 px one
if (RQ.lite) {
  renderer.capabilities.maxTextureSize = Math.min(renderer.capabilities.maxTextureSize, 512);
  const warn = console.warn;
  console.warn = (...a) => { if (typeof a[0] === 'string' && a[0].startsWith('THREE.WebGLRenderer: Texture has been resized')) { api.texShrunk = (api.texShrunk || 0) + 1; return; } warn.apply(console, a); };
}
// objects cast shadows whenever shadows may be on (the tier switches the shadow maps, not the objects)
const T0 = RQ.phone ? phoneTier(stepPick.step) : TIERS[tierPick.tier];
// heat, the battery saver and slow frames move the phone tier's step in Auto (src/render/thermal.js, doc 18 MO3)
const thermal = new Thermal({ floor: RQ.phone ? stepPick.step : 0, maxStep: MAX_STEP });
const SOFT_GL = isSoftwareGl(tierPick.gpu);
// the Graphics setting (Settings > Display): auto | high | balanced | battery (setQualityMode below)
let qmode = 'auto';
const OPT = { shadows: !NO_SHADOWS, nearTrees: T0.nearTrees, nearProps: T0.nearProps, nearAnimals: T0.nearAnimals, propsLod0: RQ.light ? 14 : undefined, nearGoods: T0.nearGoods };

const scene = new THREE.Scene();
const LAND = P.get('land') !== '0';         // the land round the built tiles (src/land); ?land=0: the old flat plain
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.15, LAND ? 48000 : 9000);
const looks = new Look({ renderer, scene, camera, tier: tierPick.tier, noShadows: NO_SHADOWS, phoneStep: stepPick.step });
const townHidden = new TownHidden(renderer); townOne.keep = P.has('townparts');          // (townparts: for the test that draws the town both ways)
const governor = new FpsGovernor((tier, fps) => {
  if (!tierPick.auto) return;
  setQuality(tier); tierPick.autoTier = tier;
  api.tierLog.push(`${Math.round(fps)} FPS: ${tier}`);
});
api.tierLog = [`start ${tierPick.tier} (${tierPick.why})`].concat(RQ.phone ? [`step ${T0.stepName} (${stepPick.why})`] : []);
// dynamic resolution of the phone tier (not under a test driver unless ?dynres=1: the pictures keep their size)
const dynres = new DynamicRes();
const stepWatch = new StepWatch();
// Smooth play comes on by itself only when four of the watch's spells of 6 s one after the other were slow: a street that streams in, a market, a hot minute are not enough
let slowN = 0, slowT = -1e9; const stillSlow = (now) => { slowN = now - slowT < 9000 ? slowN + 1 : 1; slowT = now; return slowN >= 4; };
const SMOOTH_START = stepPick.step >= MAX_STEP ? 30 : SMOOTH_FPS;      // (a small phone does not try for 60 first: it would run hot and jump, and end at 30)
let smoothFps = SMOOTH_START;          // "Smooth play": 60 frames a second; 30 for the rest of the run once a phone could not keep it (a steady 30 looks smoother than 40 that jump)
const HD = P.get('hd') === '1';          // ?hd=1: the real drawing size with software graphics too (test_sharp.mjs)
// the drawing size as the mode, the battery, the heat and the phone's step have it now (quality.js WIDTHS)
let fitKey = '';
function fitWidth() {
  if (!looks.T.phone) return;
  const o = { mode: qmode, start: stepPick.step, battery: !!looks.T.battery, hot: thermal.hot, software: SOFT_GL && !HD }, key = Object.values(o).join();
  looks.widths = widthsFor(o); const d = looks.size(); dynres.setMin(leastNow(d, looks.phoneStep, looks.T.battery ? 'battery' : qmode));
  if (key !== fitKey) { fitKey = key; dynres.forget(d.first); }          // (other numbers: it begins anew, at what this phone begins with)
  looks.dynScale = dynres.scale; looks.resize();
}
// the frame cap: the tier's, or that of "Smooth play"; 24 on a hot phone
const capNow = () => thermal.cap(FPS_CAP ?? (qmode === 'balanced' && looks.T.phone && !looks.T.battery ? smoothFps : looks.T.fpsCap ?? 0));
const DYNRES = P.get('dynres') === '1' || (P.get('dynres') !== '0' && !navigator.webdriver);
const FPS_CAP = P.has('fps') ? Number(P.get('fps')) || 0 : null;      // null: the tier's own cap
function setQuality(name) {
  if (!TIERS[name] || name === looks.tier) return looks.tier;
  looks.dynScale = 1; fitKey = '';
  looks.setTier(name);
  setCrowdPhone(!!looks.T.phone || looks.tier === 'low', looks.T.crowdShadows);
  applyCounts(looks.T);
  governor.reset(); stepWatch.reset(); fitCamera();
  return looks.tier;
}
// what a tier, step or the battery overlay sets outside the look: grass, view distance, the real trees, props and
// animals round the hero, how people are animated, the drawing size
function applyCounts(T) {
  fitWidth();
  if (ground) ground.setSettings(T.grass);
  if (world) {
    world.applyTier(T);
    if (world.near) world.near.near = T.nearTrees;
    if (world.props) { world.props.far = T.nearProps; world.props.ends = T.nearGoods || 0; }
    if (world.animals) world.animals.max = T.nearAnimals;
    world.nearAt = null;
  }
  OPT.nearTrees = T.nearTrees; OPT.nearProps = T.nearProps; OPT.nearAnimals = T.nearAnimals; OPT.nearGoods = T.nearGoods;
  setCrowdStep(T.phone ? T.crowd : null);
}
setCrowdPhone(!!looks.T.phone || looks.tier === 'low', looks.T.crowdShadows); setCrowdStep(looks.T.crowd); fitWidth();
// The phone tier's low step in play (quality.js PHONE_STEPS), without making every shader again: no sun shadow map,
// a shorter view, a plainer ground, less grass, fewer real trees and props round the hero, people animated less often.  Kept for the rest of the run (also when the tier changes).
function setPhoneStep(step, why) {
  if (step === looks.phoneStep) return;
  looks.setPhoneStep(step);
  if (!looks.T.phone) return;
  applyCounts(looks.T);
  stepWatch.reset(); dynres.reset();          // (what was timed before belongs to the other step)
  api.tierLog.push(`step ${looks.T.stepName}${why ? ` (${why})` : ''}`);
}
// the battery overlay (quality.js BATTERY) on or off: 30 frames a second, smaller drawing, no shadows, fewer things
function setBattery(on, why) {
  const m = on ? (looks.T.phone ? BATTERY.phone : BATTERY.desk) : null;
  if ((looks.mods || null) === m) return;
  looks.setMods(m);
  applyCounts(looks.T); fitCamera();
  api.tierLog.push(`battery ${on ? 'on' : 'off'}${why ? ` (${why})` : ''}`);
}
// The Graphics setting.  auto: the tier picked at the start (and the FPS governor), the phone's step moved by heat, the
// battery saver and slow frames (thermal.js).  On a phone (the phone tier at the start): high, "Clear picture" in the menu = the most pixels, from step 0 on;
// balanced, "Smooth play" = the lightest step and fewer pixels, 60 frames a second where the phone can; in both, as in Auto, heat and slow
// frames take steps down, and the sharpness last (WIDTHS).  battery = the overlay on step 1 (or the lite step).  Elsewhere: high, medium, and the
// low tier with the overlay.  A frame cap of 24 while the phone is warm stays in every mode.  The saved words are those of the first APK.
const MODES = ['auto', 'high', 'balanced', 'battery'];
function setQualityMode(mode) {
  if (!MODES.includes(mode)) mode = 'auto';
  if (qmode !== mode) smoothFps = SMOOTH_START;
  qmode = mode;
  if (RQ.phone) thermal.base(mode === 'high' ? 0 : mode === 'balanced' ? MAX_STEP : stepPick.step);
  if (mode === 'auto') {
    tierPick.auto = tierPick.why !== 'url'; setQuality(tierPick.autoTier); governor.reset();     // ?q= of the URL: its tier stays
    applyThermal('auto');
    return mode;
  }
  tierPick.auto = false;
  if (mode !== 'battery') setBattery(false, mode);
  if (RQ.phone) {
    if (looks.tier !== 'phone') setQuality('phone');
    setPhoneStep(mode === 'battery' ? Math.max(1, stepPick.step) : thermal.level, mode); fitWidth();
  } else {
    const tier = mode === 'high' ? 'high' : mode === 'balanced' ? 'medium' : 'low';
    if (mode === 'battery' && looks.tier !== tier) looks.mods = BATTERY.desk;      // made once, with the overlay
    setQuality(tier);
  }
  if (mode === 'battery') setBattery(true, mode);
  return mode;
}
// Auto: the thermal state's step and battery saver applied
function applyThermal(why) {
  if (looks.T.phone && qmode !== 'battery') setPhoneStep(thermal.level, why);
  if (qmode === 'auto') setBattery(thermal.saver, why);
  fitWidth();
}

// Land outside the built tiles: a flat plain in the haze, so the world does not end in a white void.
// It is not walkable and not built content (the walker stops at the edge of the built tiles).
// The plain has a hole where the built tiles are (their bounding box).
const farLand = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: new THREE.Color(0.16, 0.14, 0.085), roughness: 1 }));
farLand.name = 'far_land_not_built';
scene.add(farLand);
function updateFarLand() {
  farLand.visible = !land;
  if (land) return;
  const box = new THREE.Box3();
  for (const e of world.tiles.values()) box.union(new THREE.Box3().setFromObject(e.ground));
  if (box.isEmpty()) return;
  const R = 15000, shape = new THREE.Shape([new THREE.Vector2(-R, -R), new THREE.Vector2(R, -R), new THREE.Vector2(R, R), new THREE.Vector2(-R, R)]);
  // shape is drawn in x / -z (rotated flat below); the hole is the tiles' box, 1 m smaller so no crack shows
  shape.holes.push(new THREE.Path([new THREE.Vector2(box.min.x + 1, -box.max.z + 1), new THREE.Vector2(box.min.x + 1, -box.min.z - 1),
    new THREE.Vector2(box.max.x - 1, -box.min.z - 1), new THREE.Vector2(box.max.x - 1, -box.max.z + 1)]));
  // the squares inside that box with no tile (none built there, or one still to come in the phone app's download)
  const shapes = [shape], have = new Set([...world.tiles.values()].map((e) => `${Math.round(e.group.position.x)},${Math.round(e.group.position.z)}`));
  const x0 = Math.round(box.min.x / 1000) * 1000, x1 = Math.round(box.max.x / 1000) * 1000, z0 = Math.round(box.min.z / 1000) * 1000, z1 = Math.round(box.max.z / 1000) * 1000;
  for (let x = x0; x < x1; x += 1000) for (let z = z1; z > z0; z -= 1000) {
    if (have.has(`${x},${z}`)) continue;
    shapes.push(new THREE.Shape([new THREE.Vector2(x - 0.5, -z - 0.5), new THREE.Vector2(x + 1000.5, -z - 0.5), new THREE.Vector2(x + 1000.5, -z + 1000.5), new THREE.Vector2(x - 0.5, -z + 1000.5)]));
  }
  farLand.geometry.dispose();
  farLand.geometry = new THREE.ShapeGeometry(shapes).rotateX(-Math.PI / 2);
  farLand.position.y = 3.2;
}

// Time of day (src/render/look.js TIMES: afternoon, morning, noon, evening, night): sun, sky, haze, dust and colour
// grade; by its name or as the game's clock runs (src/render/night.js DayClock).
let timeIdx = 0, lamps = null;
const day = new DayClock({ looks, times: TIMES, hour: () => (game ? game.hour : null), shown: (i, t) => {
  timeIdx = i; setDull(1 - 0.84 * (t.night || 0)); const lit = Math.sin(THREE.MathUtils.degToRad(t.el));
  if (ground) ground.setDustColour(new THREE.Color(0.62, 0.52, 0.4).multiply(looks.sunColor).multiplyScalar(t.night ? (0.5 + 0.5 * t.lit) * (1 - 0.72 * t.night) : 0.5 + 0.5 * lit));
} });
const setTime = (i) => day.name(i), setHour = (h) => day.set(h), setMoon = (on) => day.setMoon(on);

// ---------------------------------------------------------------- loading
const loadText = document.getElementById('loadtext'), loadBar = document.getElementById('loadbar');
function progress(f, text) { loadBar.style.width = `${Math.round(f * 100)}%`; if (text) loadText.textContent = text; }
// the loading line in the player's words (no tile ids, no file names)
const LOAD_W = { en: { world: 'Loading the world…', people: 'Loading the people…', story: 'Loading the story…', prep: 'Almost ready…', ready: 'Ready' },
  hi: { world: 'संसार आ रहा है…', people: 'लोग आ रहे हैं…', story: 'कथा आ रही है…', prep: 'बस थोड़ा और…', ready: 'तैयार' } };
const loadW = (k) => { const L = (api.ui && api.ui.lang && api.ui.lang()) === 'hi' ? 'hi' : 'en'; return LOAD_W[L][k]; };

const labels = new Labels(document.getElementById('labels'));
const hud = document.getElementById('hud');
let world, manifest, hero, npcs = [], ground = null, land = null;
let green = null;           // the plants of the open land round the camera (src/render/green.js); ?green=0: without
let game = null;            // the playable mission (src/game); ?mission=0 for the plain walker
let ctl = null;             // the hero's controls (src/game/player): moves, fights, weapons, mounts, satchel, people; ?controls=0: the plain walker
// is the picture really black: a jump through the dark (game/dark.js) or the menus' own, once it has come up; not any more as soon as it gets light
const blackNow = (e) => !!e && e.classList.contains('on') && +getComputedStyle(e).opacity > 0.99, isBlack = () => blackNow(game && game.fadeEl) || blackNow(ui.fade);
const inFight = () => !!ctl && !!ctl.melee && ctl.melee.foes().some((a) => a.pos(_foe).distanceToSquared(state.pos) < 1600), _foe = new THREE.Vector3();          // foes within 40 m
let town = null;            // the walker's people live a day and react (src/game/townlife.js); ?townlife=0: they stand in their groups
let feel = null, sky = null; // the moments' feel (src/game/feel.js), the sky's life (src/render/feel_look.js)
const groups = [];           // walker people standing together (boot)
const state = {
  pos: new THREE.Vector3(), vy: 0, yaw: 0, camYaw: 0, camPitch: -0.28, camDist: 4.2,
  speed: 0, mode: 'walk', fast: false, phase: 0, view: 'follow', viewArg: 0, onSolid: false, blocked: '',
};

// ---------------------------------------------------------------- the menus round the world (src/ui): title, pause, map, saves ...
// tune: what the settings and the gamepad change in the walker (invert look, camera shake, the left stick)
const tune = { invertY: false, shake: 1, motion: 1, pad: { x: 0, y: 0 } };      // motion 0: Settings > Less motion (src/ui/access.js)
const ui = createUi({
  params: P, base: BASE, errors, state, camera, looks, tune, look: (dx, dy) => look(dx, dy),
  world: () => world, manifest: () => manifest, game: () => game, gameApi: () => api.game,
  setView: (v) => setView(v), setQuality, setQualityMode, quality: () => api.quality(),
  heroPad: () => !!ctl, heroBack: () => !!(ctl && ctl.back()) || !!(game && game.jobs && game.jobs.back()) || !!(game && game.encounters && game.encounters.back()) || !!(game && game.tales && (game.tales.back() || game.jobpost.back() || (game.endcards && game.endcards.life.back()))),     // the hero's gamepad buttons and Esc (src/game/player/hero.js)
  timeName: () => TIMES[timeIdx].name, setMoon, setTimeName: (n) => { const i = TIMES.findIndex((t) => t.name === n); if (i >= 0) setTime(i); },
  placeKm: (x, y, z, deg) => placeKm(x, y, z, deg),
  // play waits for the streamed rest (under the loading screen); the performance readout (Settings)
  whenLoaded: () => loaded, groundHere: () => !!ground && ground.whole(world, state.pos),          // (the paths where he will stand, under the loading screen: wear.js)
  showPerf: (on) => perfOverlay.show(on),
  loadAroundKm: async (x, y, onProgress) => {
    const ids = manifest.tiles.filter((t) => Math.abs(t.x - Math.floor(x)) <= 1 && Math.abs(t.y - Math.floor(y)) <= 1 && !world.tiles.has(t.id)).map((t) => t.id);
    if (ids.length) { asked++; try { await world.load(ids, { ...OPT, pause, warm: (g) => warm(g) }, onProgress); } finally { asked--; } world.nearAt = null; updateFarLand(); }
  },
});
api.ui = ui.testApi(); installComeback(ui, { canvas, phone: RQ.phone, params: P, thermal }); api.comeback = comeback;
api.titleCam = { state: () => ui.titleCam.state(), next: () => { ui.titleCam.st = 1e9; return true; } };     // the title's film over the city (src/ui/cine.js)
contentChip(ui, content);          // how far the phone app's download is: a small chip on the title and the menus
// sound (src/audio): starts at the first key press, click or touch; the camera is the listener
audio.init({ camera, state, ui, hero: () => hero, world: () => world, game: () => game, timeName: () => TIMES[timeIdx].name, speeds: () => manifest && manifest.speeds_mps, ctl: () => ctl, walkers: () => (game && game.city ? game.city.heard(npcs) : npcs), market: () => !(game && game.city) || game.city.folk.open() });
api.audio = audio.testApi();

// The start area first: the tile the start is on (the school of arms), the hero and the mission; then the title (or
// play).  The rest (the tiles round it, the real trees, props and animals, the walker's people, the grass round the
// hero, and the shaders and pictures of all of them) comes in behind it in small pieces between frames, so the title
// moves and play can begin.  A browser driven by a test that goes straight into play (?title=0, ?mission=...) loads
// everything before play as before; ?stream=1 streams there too, ?stream=0 never.
const STREAM = P.get('stream') === '1' || (P.get('stream') !== '0' && !(ui.direct && navigator.webdriver));
let loadedOk; const loaded = new Promise((ok) => { loadedOk = ok; });       // everything is in (api.ready)
// a short break for a frame when the loading has held the main thread for its share: little in play, more behind the
// title and the menus (a slow camera flight), most under the loading screen (nothing is drawn); longer pieces with
// software graphics, where a frame takes a long time, so the loading still gets about half of the time
let sliceT = 0;
const inDark = () => (game && game.sys && game.sys.dark) || null;          // (the picture is black: a cut road, a scene elsewhere)
const SLICE = +P.get('slice') || 0;        // (?slice=2: for test_long_frames.mjs, whose machine has no graphics chip and would load 60 ms at a time, which no phone does)
const slice = () => (SLICE || (SOFT_GL ? 60 : ui.mode === 'loading' || inDark() ? 40 : ui.mode === 'play' || ui.mode === 'intro' ? 8 : 16));
async function pause() {
  if (!api.live) return;
  if (performance.now() - sliceT < slice()) return;
  await nextFrame(); sliceT = performance.now();
}

async function boot() {
  manifest = await fetch(BASE + 'manifest.json').then((r) => { if (!r.ok) throw new Error('no manifest.json: run build_assets.py'); return r.json(); });
  if (!manifest.tiles.length) throw new Error('no built tiles in the manifest');
  await Promise.all([content.init(BASE, manifest), cast.load(BASE, manifest)]); spoken.load(BASE);          // (the voices: nothing waits for them)
  mark('manifest');
  world = new World(manifest, BASE); world.leaving.push(() => { _near.length = 0; renderer.renderLists.dispose(); });          // (three.js remembers what each scene drew last: the stage where a new town is warmed up, all of that town)
  world.applyTier(looks.T);
  scene.add(world.root);
  // the land round the built tiles (src/land): made while the start tiles load
  const landP = LAND ? Land.create({ world, scene, looks, audio, base: BASE, phone: !!looks.T.phone, shadows: OPT.shadows, state, game: () => game, ctl: () => ctl,
    place: (x, y, deg) => placeKm(x, y, null, deg), lang: () => (api.ui && api.ui.lang && api.ui.lang()) || 'en', chapter: () => storyChapter(game) })
    .catch((e) => { errors.push('land: ' + ((e && e.message) || e)); console.error(e); return null; }) : null;
  ground = new GroundLife(scene, looks.T.grass);
  sky = new SkyLife({ scene, world, game: () => game }); sky.setTier(looks.T); looks.onTier = (T) => sky.setTier(T); api.sky = () => sky.state();
  ground.lazy = STREAM;          // its masks are made in pieces after the title (loadRest)
  setTime(0);
  lamps = new LampField({ scene, world: () => world, land: () => land }); looks.fireNear = (p, m) => lamps.fireNear(p, m);

  const start = manifest.start;
  world.origin = { x: Math.floor(start.x_km), y: Math.floor(start.y_km) };
  const want = (P.get('tiles') || '').split(',').filter(Boolean);
  const sx = Math.floor(start.x_km), sy = Math.floor(start.y_km);
  const ids = want.length ? want : manifest.tiles.filter((t) => tileNeeded(t, start.x_km, start.y_km)).map((t) => t.id);
  // streaming: the tile under the start first, the others after the title
  const startTile = manifest.tiles.find((t) => t.x === sx && t.y === sy);
  const first = STREAM && startTile && ids.includes(startTile.id) ? [startTile.id] : ids;
  const kmOf = (id) => tileKm(manifest.tiles.find((t) => t.id === id), start.x_km, start.y_km);
  const rest = ids.filter((id) => !first.includes(id)).sort((a, b) => kmOf(a) - kmOf(b));

  // hero and people (they come in while the tiles do)
  const heroId = P.get('hero') || manifest.hero;
  const heroC = manifest.characters.find((c) => c.id === heroId) || manifest.characters[0];
  const GAME = P.get('mission') !== '0';
  // the town's own people (a seller, a water carrier, a smith ...: src/game/townsfolk.js), played by bodies the mission
  // does not bring where it can be (the epic's people appear only in their story scenes)
  setTownLang(() => (game && game.hud && game.hud.lang) || (api.ui && api.ui.lang && api.ui.lang()) || 'en');
  const others = townCast(manifest, heroC, GAME ? MISSION_CHARS : []);
  const heroP = loadCharacter(BASE + heroC.glb, heroC.colours);
  const othersP = STREAM ? null : Promise.all(others.map((c) => loadCharacter(BASE + c.glb, c.colours)));
  heroP.catch(() => null); if (othersP) othersP.catch(() => null);
  progress(0.05, loadW('world'));
  await world.load(first, { ...OPT, life: !STREAM }, (f) => progress(0.05 + 0.55 * f));
  mark('start_tiles');
  if (landP) { land = await landP; if (land) { await land.ready({ x: start.x_km, y: start.y_km }); api.land = land.testApi(); } mark('land'); }
  if (land && P.get('green') !== '0') { green = new Green({ scene, camera, state, renderer, tier: () => looks.T, game: () => game, ctl: () => ctl }); api.green = green.testApi(); }

  progress(0.62, loadW('people'));
  const heroRig = await heroP;
  hero = { rig: heroRig, c: heroC, obj: new THREE.Group() };
  heroRig.isHero = true;                 // the phone tier: always drawn and animated, the one person with a sun shadow
  hero.obj.add(heroRig.root); heroRig.root.position.y = -heroRig.footY;
  scene.add(hero.obj);
  mark('hero');

  state.pos.copy(freeSpot(world.toLocal(start.x_km, start.y_km), 80, 7));
  state.yaw = Math.PI; state.camYaw = Math.PI;          // face north (three.js -z)
  const startPos = state.pos.clone(), startYaw = state.yaw;
  if (othersP) placePeople(await othersP, others, startPos, startYaw);
  if (!GAME) labels.add(`${heroC.short} (you)`, (v) => v.copy(hero.obj.position).add(new THREE.Vector3(0, heroRig.height + 0.3, 0)));   // no tag over the player in the mission
  for (const p of manifest.pois || []) {
    let h = null;
    labels.add(p.name, (v) => { const l = world.toLocal(p.pos_km[0], p.pos_km[1]); if (h === null) h = world.heightAt(l) ?? 4; v.set(l.x, h + 14, l.z); }, 'poi');
  }
  setupMinimap();
  updateFarLand();
  // the shaders of what is there so far are made now, in slices, while the mission is set up
  const early = STREAM ? warmer.warm(scene, warmPause) : null;
  if (GAME) {
    progress(0.95, loadW('story'));
    game = await startGame({ world, scene, camera, renderer, state, manifest, hero, freeSpot, floorAt, loadCharacter, base: BASE, params: P, canvas, setTime, setHour, setMoon, TIMES, looks,
      walkers: () => npcs, prepareCharacter, bodiesKept, bodyHere: (id) => content.bodyHere(id, manifest, BASE), wallAhead, treeAt, labels,      // the hero's own collision (tile colliders, tree trunks), reused for the mission's people
      // the one place that moves a mission person's body (people.js may change how characters are animated)
      animate: (rig, phase, amount, breath) => pose(rig, phase, amount, breath) });
    api.game = game.testApi();
    // in the mission the walker's labels (people's names, place names) are hidden: they stood over the mission's people;
    // the mission shows the label of the objective's place itself (game.js updatePlaceLabel)
    labels.filter = () => false;
    mark('mission');
  }
  if (P.get('controls') !== '0') {
    ctl = new HeroControl({ state, hero, world, scene, camera, manifest, base: BASE, canvas, tune, keys, ui, look: (dx, dy) => look(dx, dy), game: () => game, walkers: () => npcs.filter((n) => !n.away),
      floorAt, wallAhead, bumpInto, solidStep, treeAt, freeSpot, solidsNear, ray, heightAtKm: (x, y) => world.heightAt(world.toLocal(x, y), false) });
    api.hero = ctl.testApi();
  }
  solid = new Solid({ state, hero, world, camera, game: () => game, ctl: () => ctl, npcs: () => npcs, floorAt, frame: () => api.frames, drawn: () => api.drawn });
  solid.on = P.get('solid') !== '0'; api.solid = solid.testApi(); if (game) game.solid = solid;
  if (game) api.econ = attachEconomy(game, ctl).testApi();          // the purse and the market (src/game/economy.js)
  if (game && ctl) api.heroes = attachHeroes(game, ctl, { world, state, camera }).testApi();     // the three heroes: whose mission it is, the hero wheel (src/game/heroes.js)
  if (game && ctl) api.curio = attachCurio(game, ctl, { world, state }).testApi();     // star stones, animals that lead, high places (src/game/curio.js)
  if (game && ctl) api.mystery = attachMystery(game, ctl, { world, state, camera }).testApi();     // strange things, never explained (src/game/mystery.js)
  if (game && ctl) api.guide = attachGuide(game, ctl, { world, state, ground, phone: !!looks.T.phone }).testApi();     // the wind, birds, smoke, clues (src/game/guide.js)
  if (game) { feel = attachFeel(game, ctl, { camera, state, looks, tune, ui, world, walkers: () => npcs.filter((n) => !n.away), timeName: () => TIMES[timeIdx].name, uiData: () => ui.data }); api.feel = feel.testApi(); }
  if (game && ctl) api.sabha = attachSabha(game, ctl, { world, scene, camera, state, manifest, base: BASE, loadCharacter, phone: !!looks.T.phone, teleportKm: (x, y) => api.teleportKm(x, y) }).testApi();     // playing together (src/net, server/sabha)
  if (game && ctl) { world.wild = attachWild(game, ctl, { world, state, camera }); api.wild = world.wild.testApi(); }     // herds, birds, jackals, elephants of the open land (src/game/wild.js)
  if (game && ctl) api.city = attachCity(game, ctl, { world, state, camera, manifest, base: BASE, loadCharacter, farBody, bodyHere: (id) => content.bodyHere(id, manifest, BASE), looks, heroId: heroC.id, npcs: () => npcs, wallAhead, treeAt, timeName: () => TIMES[timeIdx].name, warm: (o) => warm(o), ready: () => api.ready, playing: () => ui.mode === 'play' }).testApi();     // the living street (src/game/city_life.js)
  if (P.get('townlife') !== '0') {
    town = new TownLife({ world, state, camera, npcs: () => npcs, groups, game: () => game, hero: () => ctl, wallAhead, treeAt, timeName: () => TIMES[timeIdx].name });
    api.town = town.testApi();
    if (game) game.town = town;          // a witness runs to the watch through the street's paths (player/heat_witness.js)
    if (game) game.townlife = town;         // after the war fewer people are out (src/game/endcards.js)
  }
  // the work of the first frames done now, under the loading screen: the grass mask round the hero, the near trees,
  // props and animals, what is in view, and every shader the world needs (compiled side by side where the browser
  // can) and its textures, so play does not stutter while they are made (streaming: those of the start area)
  progress(0.97, loadW('prep'));
  world.updateTrees(state.pos); world.cull(camera.position);
  if (green) green.prepare(world, state.pos);
  if (ground && !STREAM) ground.prepare(world, state.pos);
  if (ground) ground.whole(world, state.pos);          // (the first look has its paths; under 0.2 s)
  if (ground && !STREAM) ground.update(0, world, state.pos, camera);
  await early;
  await precompile();
  mark('compiled');
  progress(1, loadW('ready'));
  document.getElementById('loading').style.display = 'none';
  sliceT = performance.now(); api.live = true;
  await ui.booted();
  mark('booted');
  if (STREAM) {
    // the title (or play) on screen first: its first two frames drawn before the rest starts coming in
    const d0 = api.drawn, t0 = performance.now();
    while (api.drawn < d0 + 2 && performance.now() - t0 < 1500) await nextFrame();
    api.streaming = true;
    try { await loadRest(rest, others, startPos, startYaw); } catch (e) { errors.push('streaming: ' + ((e && e.message) || e)); console.error(e); }
    api.streaming = false;
  }
  api.ready = true; mark('all'); loadedOk();
  governor.reset(); stepWatch.reset();
}

// The walker's people stand about in small groups a few metres in front of the start: two or three talking together,
// the last one on his own (sitting in the shade when there is a clip for it); they take turns talking, shift their
// weight, look at whoever speaks and now and then at the player.
function placePeople(npcRigs, others, startPos, startYaw) {
  let list = npcRigs.map((rig, i) => ({ rig, c: others[i] })).filter((x) => x.rig);
  for (const x of list) dress(x.rig, x.c);                  // plain clothes, a boy's size (townsfolk.js)
  for (const x of list) if (x.rig.wants && cast.isBody(x.rig.bodyId)) dressOne(x, x.rig, cast.body(x.rig.bodyId), x.c.id, list);      // (their own bodies are still to come: several in one body)
  // the townsfolk stand in their own groups (the market, the smithy, the fire, a doorway)
  const byGroup = []; for (const x of list) { const k = x.c.town ? x.c.town.group : 0; (byGroup[k] = byGroup[k] || []).push(x); }
  const folk = list.length && list.every((x) => x.c.town);
  if (folk) list = byGroup.flat().filter(Boolean);
  const sizes = folk ? byGroup.filter(Boolean).map((g) => g.length) : list.length >= 6 ? [3, 2, 1] : list.length >= 4 ? [2, 2, list.length - 4] : [list.length];
  const spots = [[7.5, -2.8], [9.5, 3.6], [14, 0.4], [11.5, -7]];        // metres ahead, metres to the right
  const fwd0 = new THREE.Vector3(Math.sin(startYaw), 0, Math.cos(startYaw)), right0 = new THREE.Vector3(-fwd0.z, 0, fwd0.x);
  let k = 0;
  sizes.forEach((size, gi) => {
    if (!size) return;
    const [ahead, side] = spots[gi % spots.length];
    const centre = freeSpot(startPos.clone().addScaledVector(fwd0, ahead).addScaledVector(right0, side), 12, 2.6);
    const group = { centre, members: [], speaker: -1, nextTurn: 0 };
    groups.push(group);
    for (let m = 0; m < size && k < list.length; m++, k++) {
      const { rig, c } = list[k];
      const a = (m / size) * Math.PI * 2 + gi * 1.1 + 0.4;
      const r = size === 1 ? 0 : 0.85 + 0.2 * size + 0.15 * Math.sin(k * 3.1);
      const p = freeSpot(centre.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)), 4, 1.2);
      const obj = new THREE.Group(); obj.add(rig.root); rig.root.position.y = -rig.footY;
      obj.position.copy(p);
      // face the middle of the group (a lone person faces the start)
      const to = size === 1 ? startPos : centre;
      obj.rotation.y = Math.atan2(to.x - p.x, to.z - p.z) + (size === 1 ? 0.5 : (Math.sin(k * 7.3) * 0.25));
      world.root.add(obj);
      const npc = { rig, c, obj, breath: k * 1.7, group, head: 0, headWant: 0, glanceT: 2 + k * 1.3, baseYaw: obj.rotation.y, sitting: false };
      if (rig.anim) {
        rig.anim.mixer.timeScale = 0.85 + 0.3 * ((k * 0.618) % 1);        // each a little faster or slower
        if (rig.anim.act.idle) rig.anim.act.idle.time = (k * 2.3) % rig.anim.by.idle.duration;
        if (size === 1 && rig.anim.by.sit_cross && (!c.town || c.town.work === 'pray_fire')) { setClip(rig, 'sit_cross'); npc.sitting = true; }
      }
      group.members.push(npc);
      npcs.push(npc);
      labels.add(c.short, (v) => v.copy(obj.position).add(new THREE.Vector3(0, (npc.sitting ? 0.62 : 1) * rig.height + 0.3, 0)).applyMatrix4(world.root.matrixWorld));
    }
  });
}

// Streaming (after the title is up): the tiles round the start one by one, the real trees, props and animals, the
// walker's people and the grass masks; the shaders of each part are sent off to be made and waited for one at a time,
// and its pictures uploaded one at a time, between frames.
async function loadRest(rest, others, startPos, startYaw) {
  const t0 = performance.now();
  // the people of the running scene first: the walker's people and the props start to come once those have their bodies
  // (twelve bodies read at once kept the one he is to meet waiting; at most 12 s, for a body that does not come)
  while (game && performance.now() - t0 < 12000 && [...game.npcs.values()].some((n) => !n.loaded && !n.gone)) await nextFrame();
  mark('scene_people');
  const npcP = Promise.all(others.map((c) => loadCharacter(BASE + c.glb, c.colours).catch((e) => { errors.push(`character ${c.id}: ${e.message || e}`); return null; })));
  world.startLife(OPT); if (world.props && world.props.lazy) { world.props.warm = (o) => warm(o); world.props.group.updateMatrixWorld(true); }
  // each part's shaders and pictures are made before it is put into the world (a frame drawn in between would make
  // the rest of them at once)
  const tiles = async (ids) => {
    for (const id of ids) {
      try { await world.load([id], { ...OPT, life: false, pause, warm: (g) => warm(g) }); } catch (e) { errors.push(`tile ${id}: ${e.message || e}`); continue; }
      world.nearAt = null; world.cullAt = null; updateFarLand();
    }
  };
  // what stands within 80 m of him first: the people, the trees, props and animals, the tiles that come so near, the
  // grass; the other tiles after them (they came first, and he stood alone in a bare street until the whole town was in)
  const at = world.toWorldKm(state.pos), by = new Map(manifest.tiles.map((t) => [t.id, t])), close = (id) => tileKm(by.get(id), at.x, at.y) < 0.08;
  // (the people stand up to 14 m from him, on the tile that is there; only one whose edge is that near comes before them)
  await tiles(rest.filter((id) => tileKm(by.get(id), at.x, at.y) < 0.03));
  const rigs = await npcP;
  for (const r of rigs) if (r) await warm(r.root);
  placePeople(rigs, others, startPos, startYaw);
  mark('people');
  await world.lifeLoading();
  for (const g of [world.near && world.near.group, world.props && world.props.group, world.animals && world.animals.models()]) await warm(g);
  world.nearAt = null; world.updateTrees(state.pos);
  mark('life');
  const restDrawn = warmer.drawRest();       // (first draws of what the first picture did not show: after what is near him)
  await tiles(rest.filter((id) => close(id) && !world.tiles.has(id)));
  mark('near_tiles');
  if (ground) { await ground.prepareAsync(world, state.pos, pause); ground.lazy = false; ground.at = null; await warm(ground.group); }
  mark('grass');
  await tiles(rest.filter((id) => !close(id) && !world.tiles.has(id)));
  mark('tiles');
  world.nearAt = null; world.updateTrees(state.pos);
  await restDrawn; await warm(scene);                       // anything else (the mission's people that came in meanwhile)
  span('stream', performance.now() - t0);
}

// Shaders (src/render/warmup.js): made one object at a time, each waited for between frames, so no frame and no task
// waits for a pile of them at once (on a phone with software graphics, the emulator, one pile took 27 s); pictures
// uploaded to the GPU one at a time.
const warmer = new ShaderWarmer({ renderer, scene, camera, target: () => (looks.composer ? looks.composer.inputBuffer : null), live: () => !!api.live });
warmer.off = warmer.slow = P.get('warm') === '0';      // ?warm=0: new shaders are drawn when they are seen, all at once (to compare on a phone)
api.warmer = warmer.stats; api.pacing = () => warmer.pacing(); api.bodies = bodies; api.gpu = () => ({ ...renderer.info.memory }); api.memory = memory; api.pics = pics; api.trim = trim;
// a break for a frame when the work has had its share of the time, also under the loading screen (pause() above only
// gives one once the world is on screen)
async function warmPause() {
  if (performance.now() - sliceT < slice()) return;
  await nextFrame(); sliceT = performance.now();
}
// pictures not yet on the GPU, one at a time
const TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'emissiveMap'];
const texSeen = new WeakSet();
function seenNoMore() { texSeen.delete(this); this.removeEventListener('dispose', seenNoMore); }
function newTextures(root) {
  const list = [];
  root.traverse((o) => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!m.userData.inOne) for (const k of TEX_SLOTS) {          // (inOne: drawn from the town's block of pictures, render/town_one.js)
      const t = m[k]; if (t && t.isTexture && !texSeen.has(t) && t.image) { texSeen.add(t); t.addEventListener('dispose', seenNoMore); list.push(t); }
    }
  });
  return list;
}
async function warm(root, brk = pause) {
  if (!root) return;
  await warmer.warm(root, brk);
  for (const t of newTextures(root)) { const s = performance.now(); renderer.initTexture(t); span('texture_upload', performance.now() - s); await brk(); }
}

async function precompile() {
  const t0 = performance.now();
  try {
    looks.prepare();
    await warm(scene, warmPause);
    // one whole frame from the hero, sun shadow map included (its depth shaders are made when it is first drawn)
    updateCamera(1 / 30); world.cullAt = null; world.cull(camera.position); renderer.shadowMap.needsUpdate = true;
    await warmer.drawView();
    const t1 = performance.now();
    looks.render(0, state.pos, state.ground ?? state.pos.y);
    span('first_frame', performance.now() - t1);
    await warmer.gpuDone(20000);
    warmer.markAll();
  } catch (e) { console.warn('precompile', e); }
  api.precompileMs = Math.round(performance.now() - t0);
}

// A spot on open ground near p (not inside or on top of a house, nothing solid within `room` metres around it),
// searched in a widening spiral.
function clearAround(q, room) {
  const km = world.toWorldKm(q); const e = world.tileAt(km.x, km.y); if (!e && land) return landRoom(world, q, room); if (!e) return true;      // (the big land's walls and houses too)
  collidersNear(world, q, room, _near); if (!_near.length) return true;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ray.set(new THREE.Vector3(q.x, q.y + 1.0, q.z), new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); ray.far = room;
    if (ray.intersectObjects(_near, false).length) return false;
  }
  return true;
}
const _near = [];
// the floor one can be set down on at q (its ground is at height g): the ground, or a broad floor built on it under the
// open sky (the palace's court, 1.8 m up) or in a hall one can walk into (render/doorways.js); null under any other roof
// and on small things.  (The places of the king's hall were moved out of it, or all into its middle: to where the map
// piece next door, which has no walls of the palace, called the ground open)
function openFloor(q, g) {
  collidersNear(world, q, 1.3, _near); if (!_near.length) return g;
  const down = (x, z, from) => { ray.set(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0)); ray.far = from - g; const h = ray.intersectObjects(_near, false)[0]; return h ? h.point.y : g; };
  const top = down(q.x, q.z, g + 400); if (top - g < 0.25) return g;
  const hall = inHall(q); if (top - g > 2.2 && !hall) return null;
  const y = down(q.x, q.z, g + 2.2); for (const [a, b] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) if (Math.abs(down(q.x + a, q.z + b, g + 2.2) - y) > 0.12) return null; return y;
}
function inHall(q) { for (const e of world.tiles.values()) for (const h of (e.place && e.place.halls) || []) if (Math.abs(q.x - e.group.position.x - h.x) < h.w / 2 && Math.abs(e.group.position.z - q.z - h.y) < h.d / 2) return true; return false; }
function freeSpot(p, maxR = 60, room = 3) {
  for (let r = 0; r <= maxR; r += 1.5) {
    for (let a = 0; a < Math.PI * 2; a += r ? 1.5 / r : 7) {
      const q = p.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      const g = world.heightAt(q, false); if (g === null) continue;
      const y = openFloor(q, g); if (y === null) continue; q.y = y;
      // (and free for a body at three heights, of trunks, props and people: game/solid.js; the hero himself is not in the way)
      if (clearAround(q, room) && (!solid || !solid.on || solid.clearAt(q, { r: Math.min(room, 0.6), self: state }))) return q;
    }
  }
  const q = p.clone(); q.y = world.heightAt(q, false) ?? 0;
  // nothing that open near: the nearest spot a body fits on, in finer steps (game/solid.js)
  return solid && solid.on ? solid.safeSpot(q, { self: state, maxR: Math.max(8, maxR) }) : q;
}

// ---------------------------------------------------------------- input: keys, mouse, touch
// Phones and tablets whose browser reports a fine pointer (seen in an Android WebView): turn on the touch layout
// anyway (the CSS blocks for '(pointer: coarse)': RUN and bow buttons, no keyboard help).
if (/Android|iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.maxTouchPoints > 0 && !matchMedia('(pointer: coarse)').matches) {
  for (const sheet of document.styleSheets) {
    let rules; try { rules = sheet.cssRules; } catch { continue; }
    for (const r of rules) if (r.media && /pointer:\s*coarse/.test(r.media.mediaText)) r.media.appendMedium('all');
  }
}
const keys = new Set();
addEventListener('keydown', (e) => {
  if (game && game.key(e)) { e.preventDefault(); return; }
  if (ctl && ctl.key(e)) { e.preventDefault(); return; }
  keys.add(e.code);
  // the review keys (fast travel through walls, the views from above, the labels) only without the game, or with the
  // debug view on (I): a player who hit one by accident ran through houses or lost his camera
  if (game && !document.body.classList.contains('debug') && e.code !== 'Escape') return;
  if (e.code === 'Backquote') state.fast = !state.fast;          // fast review travel (F is the hero's interact / mount, doc 11 C12)
  if (e.code === 'KeyO') setView(state.view === 'overview' ? 'follow' : 'overview');
  if (e.code === 'KeyV') setView(state.view === 'aerial' ? 'follow' : 'aerial');
  if (e.code === 'KeyN' && npcs.length) setView('npc', (state.view === 'npc' ? state.viewArg + 1 : 0) % npcs.length);
  if (e.code === 'KeyL') labels.visible = !labels.visible;
  if (e.code === 'KeyT') setTime(timeIdx + 1);
  if (e.code === 'Escape') setView('follow');
});
addEventListener('keyup', (e) => { keys.delete(e.code); if (ctl) ctl.keyUp(e); });
addEventListener('blur', () => { keys.clear(); if (ctl) ctl.input.clearAll(); });

let drag = null;
canvas.addEventListener('pointerdown', (e) => { if (game) game.pointerDown(e); drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerType === 'touch' || drag.id !== e.pointerId) return;
  look(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY;
});
canvas.addEventListener('pointerup', (e) => { drag = null; if (game) game.pointerUp(e); });
canvas.addEventListener('wheel', (e) => { state.camDist = THREE.MathUtils.clamp(state.camDist * (e.deltaY > 0 ? 1.1 : 0.9), 1.6, 30); e.preventDefault(); }, { passive: false });
function look(dx, dy) {
  if (state.view !== 'follow') setView('follow');
  state.camYaw -= dx * 0.005;
  state.camPitch = THREE.MathUtils.clamp(state.camPitch - dy * 0.004 * (tune.invertY ? -1 : 1), -1.2, 0.5);
}

// phones: left half of the screen is a move stick, right half turns the camera
const touches = new Map();
let stick = { x: 0, y: 0 };
canvas.addEventListener('touchstart', (e) => {
  if (ctl) return;                // the hero's touch layout has the stick and the look (src/ui/controls.js)
  for (const t of e.changedTouches) touches.set(t.identifier, { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, move: t.clientX < innerWidth / 2 });
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  if (ctl) return;
  for (const t of e.changedTouches) {
    const s = touches.get(t.identifier); if (!s) continue;
    if (s.move) stick = { x: THREE.MathUtils.clamp((t.clientX - s.x0) / 60, -1, 1), y: THREE.MathUtils.clamp((t.clientY - s.y0) / 60, -1, 1) };
    else look((t.clientX - s.x) * 1.2, (t.clientY - s.y) * 1.2);
    s.x = t.clientX; s.y = t.clientY;
  }
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', (e) => { if (ctl) return; for (const t of e.changedTouches) { if (touches.get(t.identifier)?.move) stick = { x: 0, y: 0 }; touches.delete(t.identifier); } });
const runBtn = document.getElementById('run');
const toggleRun = () => { state.mode = state.mode === 'run' ? 'walk' : 'run'; runBtn.textContent = state.mode === 'run' ? 'WALK' : 'RUN'; };
// acts on the press itself, like a game pad button: a slow or long press on a phone fires no 'click'
runBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); toggleRun(); });
runBtn.addEventListener('click', (e) => { if (e.detail === 0) toggleRun(); });   // keyboard (Enter / Space) only
runBtn.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------------------------------------------------------- walking
const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
const STEP_UP = 0.65;          // highest step the hero climbs without jumping (m)
const DEEP = 1.1;              // water deeper than this stops him (m)
const WATER_Y = 0.65;          // river surface height (tile_build.py)

// (a building may stand over its tile's edge, the palace's wall by 76 m: whose walls come within 60 m, near_walls.js)
function solidsNear(p) { if (roomAt(p)) return collidersNear(world, p, 60); const km = world.toWorldKm(p), e = world.tileAt(km.x, km.y); return (e && e.ground ? [e.ground] : []).concat(collidersNear(world, p, 60)); }
// highest surface under a point that is not more than STEP_UP above the feet
const _carpet = new THREE.Vector3();
function floorAt(p, feetY) {
  { const R = roomAt(p); if (R) return floorY(R); }
  const objs = solidsNear(p), lift = (y) => (y !== null && game && game.places && game.root ? y + game.places.lift(_carpet.copy(p).sub(game.root.position), y) : y);          // (a hall's floor, a carpet over it)
  if (!objs.length) return land ? lift(world.heightAt(p, false)) : null;     // off the tiles: the land (src/land) and the floors of the story's halls on it (he walked under them, up to a metre deep)
  ray.set(new THREE.Vector3(p.x, feetY + STEP_UP, p.z), new THREE.Vector3(0, -1, 0)); ray.far = 200;
  const h = ray.intersectObjects(objs, false);
  if (h.length) return lift(h[0].point.y);
  return world.heightAt(p, false);          // below the ground (should not happen): back onto the ground
}
// is there a wall between the feet and the next step?
// (the walls of every map piece that comes near: near_walls.js; off the built tiles the wide land's own walls too)
const _walls = [], _wo = new THREE.Vector3();
function wallAhead(p, dir, dist) {
  collidersNear(world, p, dist + 0.3, _walls);
  if (_walls.length) for (const h of [0.75, 1.4]) {
    ray.set(_wo.set(p.x, p.y + h, p.z), dir); ray.far = dist + 0.3;
    const hit = ray.intersectObjects(_walls, false)[0];
    if (hit && hit.face) return hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  }
  if (!land) return null; const km = world.toWorldKm(p); return world.tileAt(km.x, km.y) ? null : land.wallAhead(p, dir, dist);
}

// floating origin
function recentre() {
  state.ground = world.heightAt(state.pos, false);
  const shift = world.recentre(state.pos);
  if (shift) { state.pos.add(shift); camera.position.add(shift); camTarget.add(shift); for (const n of npcs) n.obj.position.add(shift); if (town) town.shift(shift); if (ground) ground.shift(shift); if (green) green.shift(shift); if (ctl) ctl.shift(shift); if (solid) solid.shift(shift); updateFarLand(); }
}

// people and tree trunks are solid too (trunk about 0.45 m across at the 0.62 x size scale of the tiles)
// from: where he stands now.  With it a step is refused only when it takes him nearer to what he touches: he can
// always walk away from a person, a trunk or a cart he stands against (he was held fast: every step was refused, a
// step away too).  A man on the ground does not stop him (he is eased round him: game/solid.js).  And the solid
// things of the street (carts, stalls, wells, troughs, straw; the list a horse already stopped at) stop him too.
function bumpInto(p, from) {
  const g = game && game.bump(p, from); if (g) return g;
  for (const n of npcs) {
    if (n.away || (from && (n.down || n.dead))) continue; const q = n.obj.position; const d2 = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
    if (d2 < 0.55 ** 2 && !(from && d2 >= (q.x - from.x) ** 2 + (q.z - from.z) ** 2)) return n.c.short;
  }
  return !from || !solid || !solid.on ? treeAt(p) : bumpSolid(world, treeAt, p, from);
}
// the same without the people: the solid things only (game/player/closed_in.js)
const solidStep = (p, from) => (game && game.bumpSet(p, from)) || (from ? bumpSolid(world, treeAt, p, from) : treeAt(p));
// a tree trunk at p (scene position), widened by `pad` metres (a person's radius)
function treeAt(p, pad = 0) {
  { const R = roomAt(p); if (R) return bumpRoom(R, p, pad); }
  const km = world.toWorldKm(p); const e = world.tileAt(km.x, km.y); if (!e) return land ? land.treeAt(p, pad) : null;
  const lx = p.x - e.group.position.x, ly = -(p.z - e.group.position.z);
  for (const t of e.place.trees || []) {
    const r = 0.3 + 0.25 * t.size + pad;
    if ((t.pos[0] - lx) ** 2 + (t.pos[1] - ly) ** 2 < r * r) return 'tree';
  }
  // huts, the well, dummies and big trees of a dressed place (src/school.js)
  // (the posts of Hastinapura's districts, thousands of them, stand first in the list and are asked by squares: townPost)
  const S = e.place.dressSolids || []; for (let i = S.length - 1; i >= 0 && !S[i].town; i--) { const s = S[i]; if ((s.x - lx) ** 2 + (s.y - ly) ** 2 < (s.r + pad) ** 2) return 'solid'; }
  return townPost(e.place, lx, ly, pad) ? 'solid' : null;
}

function updateHero(dt) {
  if (!state.fast) outOfFloor();
  if (ctl) { ctl.move(dt); recentre(); return; }    // the hero's own moves (src/game/player/moves.js)
  const locked = game && game.inputLocked();     // cutscenes, mission screens
  const f = locked ? 0 : (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - stick.y - tune.pad.y;
  const r = locked ? 0 : (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x + tune.pad.x;
  const running = keys.has('ShiftLeft') || keys.has('ShiftRight') || state.mode === 'run';
  const S = manifest.speeds_mps;
  let target = Math.hypot(f, r) > 0.1 ? (state.fast ? S.fast : running ? S.run : S.walk) * Math.min(1, Math.hypot(f, r)) : 0;
  if (game && !state.fast) target = Math.min(target, game.speedCap(S));
  state.speed += (target - state.speed) * Math.min(1, dt * (target > state.speed ? 4 : 7));
  state.blocked = '';
  if (Math.hypot(f, r) > 0.1) {
    // move relative to the camera; the hero turns smoothly toward where he walks
    const fwd = new THREE.Vector3(Math.sin(state.camYaw), 0, Math.cos(state.camYaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const dir = fwd.multiplyScalar(f).add(right.multiplyScalar(r)).normalize();
    const want = Math.atan2(dir.x, dir.z);
    let d = want - state.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    state.yaw += d * Math.min(1, dt * 10);
    let stepLen = state.speed * dt;
    if (!state.fast) {
      const n = wallAhead(state.pos, dir, stepLen);
      if (n) {                                    // slide along the wall
        n.y = 0; n.normalize(); dir.addScaledVector(n, -dir.dot(n)); if (dir.lengthSq() < 1e-4) stepLen = 0; else dir.normalize();
        if (wallAhead(state.pos, dir, stepLen)) stepLen = 0;
        state.blocked = 'wall';
      }
    }
    const next = state.pos.clone().addScaledVector(dir, stepLen);
    if (!state.fast && stepLen > 0) {
      const who = bumpInto(next);
      if (who) { stepLen = 0; next.copy(state.pos); state.blocked = who; }
    }
    let fy = state.fast ? world.heightAt(next, true) : floorAt(next, state.pos.y);
    // off the built tiles: the story's stand-in ground (src/game/campaign.js plays missions there), not the void
    if (fy === null && game && game.standInGround) fy = game.standInGround(next);
    if (fy === null) state.blocked = 'edge of the built world';
    else if (fy < WATER_Y - DEEP) state.blocked = 'deep water';
    else { state.pos.x = next.x; state.pos.z = next.z; state.floor = fy; }
  }
  // stand on the floor; fall if it is lower (off a wall)
  let floor = state.fast ? world.heightAt(state.pos, true) : floorAt(state.pos, state.pos.y);
  if (floor === null && game && game.standInGround) floor = game.standInGround(state.pos);
  if (floor !== null) {
    if (state.pos.y > floor + 0.05) { state.vy -= 9.8 * dt; state.pos.y = Math.max(floor, state.pos.y + state.vy * dt); }
    else { state.pos.y = floor; state.vy = 0; }
  }
  recentre();
  hero.obj.position.copy(state.pos);
  hero.obj.rotation.y = state.yaw;
  const amount = state.speed / S.walk;
  state.phase += dt * (state.speed > 0.05 ? (2.0 + state.speed * 1.2) : 0);
  pose(hero.rig, state.phase, Math.min(1.6, amount * (amount > 1.5 ? 0.75 : 1)), performance.now() / 900);
}

// ---------------------------------------------------------------- camera
// Third person like a modern open-world game: the camera hangs over the hero's right shoulder, follows him on a soft
// spring (a little lag when he starts and stops, the height eases over steps), widens the view a little when he runs,
// pulls in in front of walls and roofs behind him and eases back out, and bobs and sways gently with his steps.
function setView(v, arg = 0) { state.view = v; state.viewArg = arg; }
const camTarget = new THREE.Vector3();
const cam = { vel: new THREE.Vector3(), d: 4.2, fov: 55, baseFov: 55, bob: 0, inited: false, swing: new WallSwing(), eaves: new UnderEaves(), eave: new EaveDrop() };
// critically damped spring, implicit (stable at 1 FPS too): moves x toward `to`, returns the new velocity
function spring(x, v, to, omega, dt) {
  const f = 1 + 2 * dt * omega, oo = omega * omega, det = 1 / (f + dt * dt * oo);
  for (const k of ['x', 'y', 'z']) {
    const nx = (f * x[k] + dt * v[k] + dt * dt * oo * to[k]) * det;
    v[k] = (v[k] + dt * oo * (to[k] - x[k])) * det; x[k] = nx;
  }
}
const _cv = new THREE.Vector3(), _him = new THREE.Vector3(), _cr = new THREE.Vector3(), _cf = new THREE.Vector3(), _cl = new THREE.Vector3(), _ce = new THREE.Vector3(), _ro = new THREE.Vector3(), _ch = new THREE.Vector3(), _cp = new THREE.Vector3(), _cu = new THREE.Vector3(0, 1, 0);
const AHEAD = { s: 0.6, n: 6, in: 7 };          // the look ahead along his way: so many seconds, in so many steps; the lens comes in so fast at most (m/s)
const UNDER_ROOF = 0.9, TIGHT_M = 1.8;           // on a chariot: the air over the driver's head point under a roof; nearer than this to a wall the camera leaves his shoulder (m)
function updateCamera(dt) {
  setSight(camera, null);                 // the see-through of leaves and awnings only for the follow camera (render/sightcut.js)
  if (state.view === 'free') return;      // the camera is moved by someone else (mission cutscenes, tests)
  looks.overview = state.view === 'overview';
  if (state.view === 'overview') {
    // high view over the middle of the loaded tiles, looking north-east
    const box = new THREE.Box3(); for (const e of world.tiles.values()) box.expandByObject(e.ground);
    const c = box.getCenter(new THREE.Vector3()); const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.z);
    camera.position.set(c.x - span * 0.32, span * 0.3, c.z + span * 0.42);
    camera.lookAt(c.x + span * 0.04, 0, c.z - span * 0.08);
    setFov(cam.baseFov, 1);
    return;
  }
  if (state.view === 'aerial') {          // low flying view like the tile renders: from the south-west, 120 m up
    camera.position.set(state.pos.x - 170, state.pos.y + 120, state.pos.z + 170);
    camera.lookAt(state.pos.x + 60, state.pos.y, state.pos.z - 60);
    setFov(cam.baseFov, 1);
    return;
  }
  if (state.view === 'side') {            // from the hero's right side, to see the walk
    const right = new THREE.Vector3(-Math.cos(state.yaw), 0, Math.sin(state.yaw));
    camera.position.copy(state.pos).addScaledVector(right, 3.2).add(new THREE.Vector3(0, 1.1, 0));
    camera.lookAt(state.pos.x, state.pos.y + 0.95, state.pos.z);
    return;
  }
  if (state.view === 'npc' && npcs[state.viewArg]) {
    const n = npcs[state.viewArg]; const o = n.obj; world.root.updateMatrixWorld();
    const p = o.getWorldPosition(new THREE.Vector3()); const face = n.rig.height * (n.sitting ? 0.55 : 0.9);
    const fwd = new THREE.Vector3(Math.sin(o.rotation.y), 0, Math.cos(o.rotation.y));
    camera.position.copy(p).addScaledVector(fwd, 1.5).add(new THREE.Vector3(0.35, face - 0.05, 0));
    camera.lookAt(p.x, p.y + face - 0.25, p.z);
    return;
  }
  if (ctl && ctl.view.camera(camera)) { cam.inited = false; return; }     // through the hero's eyes (src/game/player/view.js)
  // the pivot (the hero's head) follows on a spring: quick sideways, softer up and down
  const want = _cp.set(state.pos.x, state.pos.y + 1.55 + (state.camLift || 0), state.pos.z);     // camLift, camFar: higher and further on a horse (src/game/player)
  const objs = twoFaced(solidsNear(state.pos)).concat(world.props ? world.props.blockers : [], world.dressBlockers(), game && game.places ? game.places.blockers : [], land && land.parts && land.parts.on.sites ? land.parts.on.sites.blockers() : [], land && land.parts && land.parts.on.finds ? land.parts.on.finds.blockers() : []);   // walls, roofs, close props (stall awnings, carts), huts
  if (feel) for (const o of feel.camBlockers()) objs.push(o);          // the mission's own huts, tents and carts (feel.js)
  const car = !!(ctl && ctl.mount.driving && !(ctl.elephants && ctl.elephants.on)) && !state.fast;
  const solid = objs.length > 0 || !!land;          // (in a town of the land the houses and walls are in no mesh list: land/towns.js)
  const cast = (from, dir, far) => {
    let d1 = Infinity; if (objs.length) { ray.set(from, dir); ray.far = far; const h = ray.intersectObjects(objs, false)[0]; if (h) d1 = h.distance; }
    if (land) d1 = Math.min(d1, land.towns.rayDist(from, dir, far) / Math.max(0.05, Math.hypot(dir.x, dir.z)));
    return d1 <= far ? d1 : null;
  };
  // (a driver under a low eave: his head point lay a hand's breadth under the thatch, every look from there ended in it, and the
  // lens was pushed into his neck with the house wall as the whole picture.  It sinks until there is air over it)
  if (car) { const up = cast(_ce.set(want.x, state.pos.y + 1.2, want.z), _cu, UNDER_ROOF + 1.2); if (up !== null) want.y = Math.min(want.y, state.pos.y + Math.max(1.5, 1.2 + up - UNDER_ROOF)); }
  if (!cam.inited || camTarget.distanceTo(want) > 6) { camTarget.copy(want); cam.vel.set(0, 0, 0); cam.inited = true; }
  else {
    const y0 = camTarget.y, vy0 = cam.vel.y;
    spring(camTarget, cam.vel, want, state.fast ? 14 : 9, dt);
    const vy = { x: 0, y: vy0, z: 0 }, py = { x: 0, y: y0, z: 0 }; spring(py, vy, { x: 0, y: want.y, z: 0 }, 6, dt);
    camTarget.y = py.y; cam.vel.y = vy.y;
  }
  const S = manifest.speeds_mps;
  const run = THREE.MathUtils.clamp((state.speed - S.walk * 1.2) / (S.run - S.walk * 1.2), 0, 1);
  const dist = state.camDist * (state.fast ? 2.2 : 1) * (1 + 0.08 * run) * (state.camFar || 1);
  const back = _cv.set(-Math.sin(state.camYaw) * Math.cos(state.camPitch), -Math.sin(state.camPitch), -Math.cos(state.camYaw) * Math.cos(state.camPitch));
  const right = _cr.set(-Math.cos(state.camYaw), 0, Math.sin(state.camYaw));
  if (land && land.towns.eaves && !state.fast && !car) cam.eaves.update((p, b, m) => land.towns.eaves(p, b, m), want, back, dist, dt);          // (in under the eaves of the land's houses: camclear.js; a driver sits as high as an eave)
  // over the right shoulder (less when close, none in fast travel)
  let shoulder = state.fast ? 0 : 0.5 * THREE.MathUtils.clamp(state.camDist / 4.2, 0.45, 1.2);
  // (on a chariot beside a house: half a metre to the right was in its thatch, and no look from there went anywhere)
  if (car) { let by = TIGHT_M; for (const k of [0, 0.8, -0.8]) by = Math.min(by, cast(camTarget, _cl.copy(right).applyAxisAngle(_cu, k), TIGHT_M) ?? TIGHT_M); shoulder *= THREE.MathUtils.clamp((by - 0.9) / (TIGHT_M - 0.9), 0, 1); }
  // keep the camera out of walls: rays from the head to the shoulder and from there back; pull in at once, ease out
  let d = dist;
  // (the spring is still on the other side of a corner he went round: the camera belongs on his side)
  if (!state.fast && camTarget.distanceToSquared(want) > 0.04 && keepSide(cast, want, _cl.copy(camTarget))) { camTarget.copy(want); cam.vel.set(0, 0, 0); }
  // (he stands with his shoulder at the post of a door: every look from there began in the post, and the lens was pushed up over him.  It looks from a hand's breadth beside it)
  const head = _ch.copy(camTarget); if (solid && !state.fast && !car) headRoom(cast, head, back);
  const pivot = head.clone().addScaledVector(right, shoulder);
  // how far back the way `b` is open from the head
  const room = (b) => {
    let r = dist;
    if (objs.length) for (const off of [0, -0.22, 0.22]) {
      ray.set(_ro.copy(pivot).addScaledVector(right, off), b); ray.far = dist + 0.3;
      const hit = ray.intersectObjects(objs, false)[0];
      // (not nearer than 0.6 m to his head, unless the wall itself is nearer: then just before the wall, never in it)
      if (hit) r = Math.min(r, Math.max(Math.min(0.6, hit.distance - 0.12), hit.distance - 0.3));
    }
    // (on a chariot the man and the car have to be seen, not his head over the eaves alone)
    if (car) { const low = _cl.set(state.pos.x, state.pos.y + 1.15, state.pos.z), l = _ce.copy(pivot).addScaledVector(b, r).sub(low).length(), hit = cast(low, _ce.divideScalar(l), l); if (hit !== null) r = Math.max(0.3, (r * hit) / l - 0.3); }
    // (and seen from his head: the shoulder may reach round the end of a wall)
    if (solid) for (const from of head.distanceToSquared(camTarget) > 1e-4 ? [head, camTarget] : [head]) if (r > 0.6) { const l = _ce.copy(pivot).addScaledVector(b, r).sub(from).length(), hit = cast(from, _ce.divideScalar(l), l); if (hit !== null) r = Math.max(0.3, (r * hit) / l - 0.3); }
    if (land) { const t = land.towns.rayDist(pivot, b, r + 0.3); if (t < Infinity) r = Math.min(r, Math.max(0.6, (t - 0.3) / Math.max(0.3, Math.hypot(b.x, b.z)))); }      // the land's walls and houses (src/land/towns.js)
    if (land && land.towns.eaves && !state.fast && !car && b.y > back.y + 0.05) { const e = land.towns.eaves(head, b, r + 0.2), up = b.y / Math.max(1e-4, Math.hypot(b.x, b.z)); if (up > e.rise) r = 0.3; }          // (no look from high above through a roof)
    return r;
  };
  if (solid && !state.fast) {
    const hs = cast(head, right, shoulder + 0.25); let sh = hs !== null ? Math.max(0, hs - 0.25) : shoulder;
    // (at the end of a wall close at his right hand the shoulder swung out at once, and the lens stood behind that wall: it goes out in a glide, and only where the look back from there is as free)
    if (cam.sh !== undefined && sh > cam.sh) { const to = Math.min(sh, cam.sh + dt * 1.5), look = (m) => cast(_ro.copy(head).addScaledVector(right, m), back, dist) ?? dist; sh = look(to) >= look(cam.sh) - 0.3 ? to : cam.sh; }
    cam.sh = sh; pivot.copy(head).addScaledVector(right, sh);
  }
  if (!state.fast) d = cam.swing.update(room, back, dist, dt, car ? ON_CAR : ON_FOOT);          // (pressed against a wall it comes round to the open side: camclear.js)
  if (!state.fast) { d = crownLimit(world, pivot, back, d); if (land) d = land.flora.crownLimit(pivot, back, d); }      // (and the land's trees: src/land/flora.js)          // out of the tree crowns (src/game/player/mountcollide.js)
  if (!car) d = cam.eaves.near(d, dist);
  // (he walks past a house of the land: what will stand between him and the lens in half a second draws it in now, in a glide, not at the corner in one jump)
  if (land && !state.fast && (state.speed > 0.3 || cam.swing.a)) {
    const him = _him.set(state.pos.x + head.x - camTarget.x, state.pos.y + 1.5 + Math.min(0, state.camLift || 0), state.pos.z + head.z - camTarget.z), k = Math.max(0.3, Math.hypot(back.x, back.z)), at = (t) => {
      const x = Math.sin(state.yaw) * state.speed * t, z = Math.cos(state.yaw) * state.speed * t, b = _cl.copy(back).applyAxisAngle(_cu, cam.swing.soon(t)); let r = Infinity;
      r = land.towns.rayDist(_ce.set(pivot.x + x, pivot.y, pivot.z + z), b, dist + 0.3) / k;
      const eye = _cf.copy(pivot).addScaledVector(b, dist).sub(him), l = eye.length(), h = land.towns.rayDist(_ce.set(him.x + x, him.y, him.z + z), eye.divideScalar(l), l) / Math.max(0.3, Math.hypot(eye.x, eye.z)); return Math.min(r, (h * dist) / l);          // (from the shoulder, and from himself to the lens: the pivot follows him half a metre behind)
    };
    let was = dist + 1, to = d;
    for (let i = 1; i <= AHEAD.n; i++) {
      let hit = at((i / AHEAD.n) * AHEAD.s), a = ((i - 1) / AHEAD.n) * AHEAD.s, b = a + AHEAD.s / AHEAD.n; const now = hit;
      if (hit < was - 0.4) for (let j = 0; j < 4; j++) { const t = (a + b) / 2, h = at(t); if (h < was - 0.4) { b = t; hit = Math.min(hit, h); } else a = t; }          // (when it comes, to 6 ms)
      if (hit < Infinity) to = Math.min(to, Math.max(car ? 1.6 : 0.6, hit - 0.3) + b * AHEAD.in); was = now;
    }
    d = Math.min(d, Math.max(to, cam.d - AHEAD.in * dt));
  }
  // on a horse in a lane the camera hung over the eaves and saw thatch: near enough to see horse and man
  if (objs.length && !state.fast && !car && ctl && ctl.mount.riding && !(ctl.elephants && ctl.elephants.on)) {
    const low = _cl.set(state.pos.x, state.pos.y + 1.15, state.pos.z), eye = _ce.copy(pivot).addScaledVector(back, d).sub(low), far = eye.length();
    ray.set(low, eye.divideScalar(far)); ray.far = far; const hit = ray.intersectObjects(objs, false)[0]; if (hit) d = Math.min(d, Math.max(1.9, (d * hit.distance) / far - 0.3));
  }
  // sitting, kneeling, drinking low: a real distance (the camera sat in his shoulder, his head half the phone: int5
  // phone_sit). Leaves, awnings and props do not pull it in then, only walls of the tiles and the land's towns do.
  if ((state.camLift || 0) < -0.1 && d < 2.4 && !state.fast) {
    let hard = Math.min(2.4, dist); const walls = solidsNear(state.pos);
    for (const off of [0, -0.22, 0.22]) { ray.set(pivot.clone().addScaledVector(right, off), back); ray.far = hard + 0.3; const hit = walls.length ? ray.intersectObjects(walls, false)[0] : null; if (hit) hard = Math.min(hard, Math.max(0.9, hit.distance - 0.3)); }
    if (land) { const t = land.towns.rayDist(pivot, back, hard + 0.3); if (t < Infinity) hard = Math.min(hard, Math.max(0.9, (t - 0.3) / Math.max(0.3, Math.hypot(back.x, back.z)))); }
    d = Math.max(d, hard);
  }
  cam.d = d < cam.d ? d : cam.d + (d - cam.d) * Math.min(1, dt * (car && cam.d < ON_CAR.near ? 7 : 2.5));          // (off the driver's head quickly)
  camera.position.copy(pivot).addScaledVector(back, cam.d);
  // pulled in close by a wall: up over his head, looking down past it (not on his neck; doc 20 #5)
  if (cam.d < 1.6 && !state.fast) camera.position.y += (1.6 - cam.d) * 0.6 * (1 - Math.max(0, back.y));
  // steps: a small bob and sway, more when running (not while aiming the bow or in fast travel)
  const moving = THREE.MathUtils.clamp(state.speed / S.walk, 0, 3.2) * (state.fast ? 0 : 1) * tune.shake;
  cam.bob += dt * (state.speed > 0.1 ? 4.2 + state.speed * 1.4 : 0);
  const bobY = Math.sin(cam.bob * 2) * 0.012 * moving, swayX = Math.sin(cam.bob) * 0.008 * moving;
  camera.position.addScaledVector(right, swayX); camera.position.y += bobY;
  if (solid && !state.fast) {
    ray.set(camera.position, _cu); ray.far = 1; const hit = objs.length ? ray.intersectObjects(objs, false)[0] : null, over = Math.min(hit ? hit.distance : Infinity, land && land.towns.eaveOver ? land.towns.eaveOver(camera.position) : Infinity);
    // (close over his shoulder it does not sink into his head: 1.2 m off at least)
    const up = camera.position.y - camTarget.y, near = Math.hypot(camera.position.x - camTarget.x, camera.position.z - camTarget.z);
    camera.position.y -= cam.eave.update(over, near < 1.2 ? Math.max(0, up - Math.sqrt(1.44 - near * near)) : up + 0.45, dt);          // (out from under an eave's dark underside: camclear.js)
  }
  const g = world.heightAt(camera.position, false);
  camera.position.y = Math.max(camera.position.y, camFloor(g, 0.35));          // over the ground, and over the water when he swims
  // never on the far side of a wall from him (the shoulder's side of a post, the step up over his head under a roof)
  if (!state.fast && solid) sideRoom(cast, camera.position, back);
  if (!state.fast) keepSide(cast, _cl.set(state.pos.x + head.x - camTarget.x, state.pos.y + 1.5 + Math.min(0, state.camLift || 0), state.pos.z + head.z - camTarget.z), camera.position);
  // (close to him it looks at him, further off past him)
  _cf.copy(pivot).add(new THREE.Vector3(0, 0.12, 0)).addScaledVector(back, -2.5 * (state.fast ? 1 : THREE.MathUtils.clamp((camera.position.distanceTo(want) - 0.9) / 0.9, 0.05, 1)));
  camera.lookAt(_cf);
  camera.rotateZ(Math.sin(cam.bob) * 0.0035 * moving);
  setSight(camera, camTarget);            // the leaves and awnings between the camera and his head are left out
  if (!state.fast) leafCut(camera, crownsBy(camera.position), dt, car || !!(ctl && ctl.mount.riding));      // and the near side of a crown right beside the lens
  // a wider view when running and in fast travel
  // (and wider again at a gallop or a chariot's run: the speed is felt; feel.js, Dec 22)
  const gallop = state.fast ? 0 : THREE.MathUtils.clamp((state.speed - S.run * 1.1) / 7, 0, 1);
  setFov(cam.baseFov + (7 * run + 6 * gallop + (state.fast ? 9 : 0)) * tune.motion, dt * 3);
}
// who is drawn though he stands between the camera and the hero: a foe, one who lies on the ground (render/crowd.js)
function keepInLine(rig) { const a = ctl.actorsNear(state.pos, 9).find((x) => x.rig === rig); return !!a && (a.down || ctl.melee.isFoe(a)); }
// the tree crowns round a scene point, on the built tile and on the open land
function crownsBy(p) { const L = crownsNear(world, p); return land ? land.flora.crownsNear(p, world.toWorldKm(p), L) : L; }
function setFov(f, k) {
  const nf = cam.fov + (f - cam.fov) * Math.min(1, k);
  if (Math.abs(nf - camera.fov) > 0.01) { cam.fov = nf; camera.fov = nf; camera.updateProjectionMatrix(); }
}

// ---------------------------------------------------------------- streaming: load built neighbour tiles as the hero moves
// a built tile is needed when its edge is nearer than the tier draws, and 150 m more (the time to load it at a gallop);
// a tier that draws everything takes the square round him
const tileKm = (t, x, y) => Math.hypot(Math.max(t.x - x, 0, x - t.x - 1), Math.max(t.y - y, 0, y - t.y - 1));
function tileNeeded(t, x, y) {
  if (Math.abs(t.x - Math.floor(x)) > 1 || Math.abs(t.y - Math.floor(y)) > 1) return false;
  const v = looks.T.phone ? looks.T.viewDist : 0;
  return !v || tileKm(t, x, y) < (v + 150) / 1000;
}
const WIDE_M = 2600;          // how far a phone draws in the high overview and in the opening's wide look at the city
const loading = new Set(), failedTiles = new Set();       // (one that failed is asked for again after 20 s)
// a town that is ready while a scene plays is not put under the feet of those who speak: its ground lies up to three metres higher than the
// far land they stand on, and the camera saw earth till the end (Karna made king of Anga, on a phone still downloading).  It waits for the
// scene's end; not in the dark (there the scene waits for it), and not a town that stands off from him.  (Only here: play waits for loadRest's)
// Nor while somebody waits for the ground himself, or it would be a lock: the camera up over a change of hero (the scene stands still till it is
// down: heroes.js), a loading screen
let asked = 0;          // (how many wait in loadAroundKm)
const underScene = (t) => { const c = game && game.cine; if (!c || c.lent || asked || ui.mode === 'loading' || inDark()) return false; const k = world.toWorldKm(state.pos); return tileKm(t, k.x, k.y) < 0.15; };
const sceneOver = async (t) => { while (underScene(t)) await nextFrame(); };
let streamT = 0, dropped = 0, letFar = false; letGo('towns', () => { letFar = true; streamT = 0; return 0; });
const STREAM_DROP = P.get('drop') !== '0';         // ?drop=0: the tiles stay once loaded
const DROP_MS = Number(P.get('dropms')) || memory.row.dropMs;   // (a test lets them go sooner)
function stream(now) {
  const dark = inDark(); if (now - streamT < (dark ? 100 : 1000)) return; streamT = now;
  const km = world.toWorldKm(state.pos); const cx = Math.floor(km.x), cy = Math.floor(km.y);
  // the nearest one that is missing, one at a time, in pieces between frames and with its shaders and pictures made
  // before it is put in (as after the title); not while the rest of the start streams in (loadRest brings them)
  // (in the dark: the piece he is brought to, then the one his goal is on, beside another on its way, never a third: a small phone's memory)
  const wanted = (t) => t && !world.tiles.has(t.id) && !loading.has(t.id) && !failedTiles.has(t.id) && content.tileReady(t, BASE);
  const first = dark && (world.loadingTiles ? world.loadingTiles.size : 0) < 2 && [km, dark.also].map((k) => k && manifest.tiles.find((t) => t.x === Math.floor(k.x) && t.y === Math.floor(k.y))).find(wanted);
  const next = first || (loading.size || api.streaming) ? first : manifest.tiles.filter((t) => tileNeeded(t, km.x, km.y) && !world.tiles.has(t.id) && !failedTiles.has(t.id) && content.tileReady(t, BASE))
    .sort((a, b) => tileKm(a, km.x, km.y) - tileKm(b, km.x, km.y))[0];
  if (next) {
    const t = next; loading.add(t.id);
    world.load([t.id], { ...OPT, pause, warm: async (g) => { await warm(g); await sceneOver(t); } }).then(() => { loading.delete(t.id); world.nearAt = null; updateFarLand(); }).catch((e) => { loading.delete(t.id); failedTiles.add(t.id); setTimeout(() => failedTiles.delete(t.id), 20000); errors.push(`tile ${t.id}: ${e.message || e}`); });
  }
  // a tile over 2 km from him for half a minute is let go (world.unload; doc 21 O2); not while the rest streams in
  if (api.streaming || !STREAM_DROP) return;
  if (letFar) { letFar = false; for (const [, e] of world.tiles) if (e.farSince) e.farSince = 1; }          // (the phone is short of memory: what is far goes now)
  for (const [id, e] of world.tiles) {
    const far = Math.max(Math.abs(e.tile.x - cx), Math.abs(e.tile.y - cy)) > memory.row.tiles;
    if (!far) { e.farSince = 0; continue; }
    if (!e.farSince) e.farSince = now;
    else if (now - e.farSince > DROP_MS) { world.unload(id); dropped++; updateFarLand(); }
  }
}

// ---------------------------------------------------------------- HUD and minimap
let mini = null;
// the radar: round, turning with the camera, GPS line, blips (src/ui/radar.js)
function setupMinimap() {
  mini = new Radar({ cv: document.getElementById('minimap'), world, state, camera, manifest, base: BASE, game: () => game, waypoint: () => ui.waypoint, phone: !!looks.T.phone, streaming: () => loading.size > 0 });
  api.radar = mini.testApi({ setWaypoint: (km) => ui.setWaypoint(km), setHeat: (h) => { mini.heatTest = h && game ? { ...h, lastSeen: h.lastSeen ? new THREE.Vector3(h.lastSeen.x, h.lastSeen.y || 0, h.lastSeen.z) : game.heroF0() } : null; } });     // (the game's own heat module stays: the radar draws this one)
}
function drawMinimap() { if (mini) mini.draw(); }

let fpsCount = 0, fpsT = performance.now(), fps = 0, hudT = 0;
function updateHud(now) {
  fpsCount++;
  if (now - fpsT > 1000) { fps = (fpsCount * 1000) / (now - fpsT); fpsCount = 0; fpsT = now; }
  if (now - hudT < 150) return; hudT = now;
  if (game && !document.body.classList.contains('debug')) return;      // the walker's text panel is hidden in the mission
  const km = world.toWorldKm(state.pos); const e = world.tileAt(km.x, km.y);
  const mode = state.fast ? 'fast review travel' : state.speed > manifest.speeds_mps.walk * 1.3 ? 'running' : state.speed > 0.1 ? 'walking' : 'standing';
  hud.innerHTML = `<b>${e ? e.tile.id : 'outside'}</b> ${e ? e.tile.biome + ' · ' + (e.tile.settlements.join(', ') || e.tile.region) : ''}<br>` +
    `x ${km.x.toFixed(3)} km · y ${km.y.toFixed(3)} km · h ${state.pos.y.toFixed(1)} m<br>` +
    `${mode} ${(state.speed * 3.6).toFixed(1)} km/h${state.blocked ? ' · <i>' + state.blocked + '</i>' : ''}<br>` +
    `${fps.toFixed(0)} FPS · ${looks.tier} · ${TIMES[timeIdx].name} · origin ${world.origin.x},${world.origin.y} km<br>` +
    `hero: ${hero.c.short}`;
}

// ---------------------------------------------------------------- the walker's people: talk in turns, look about
const _hp = new THREE.Vector3();
function updatePeople(dt) {
  for (const g of groups) {
    if (g.members.length < 2) continue;
    g.nextTurn -= dt;
    if (g.nextTurn > 0) continue;
    let next = Math.floor(Math.random() * g.members.length); if (next === g.speaker) next = (next + 1) % g.members.length;
    g.speaker = Math.random() < 0.18 ? -1 : next;                 // now and then nobody talks for a moment
    g.members.forEach((m, i) => { if (!m.sitting && !m.busy) setClip(m.rig, i === g.speaker ? 'talk' : null); });
    g.nextTurn = 4 + Math.random() * 5;
  }
  for (const n of npcs) {
    if (n.away) continue;          // gone indoors for the night (src/game/townlife.js)
    n.breath += dt; pose(n.rig, n.phase || 0, n.amount || 0, n.breath);
    if (n.busy || n.moving) continue;          // talking to the hero, in a practice bout (src/game/player), under way (townlife.js)
    const p = n.obj.position, dh = Math.hypot(p.x - state.pos.x, p.z - state.pos.z);
    n.glanceT -= dt;
    if (n.glanceT < 0) {
      n.glancing = dh < 10 && Math.random() < 0.5;
      n.lookAround = !n.glancing && Math.random() < 0.45 ? (Math.random() - 0.5) * 1.7 : 0;
      n.glanceT = n.glancing ? 1.5 + Math.random() * 2 : 3 + Math.random() * 5;
    }
    const g = n.group; const sp = g && g.speaker >= 0 ? g.members[g.speaker] : null;
    let to = null;
    if (n.glancing || dh < 2.4) to = _hp.copy(state.pos);
    else if (sp && sp !== n) to = _hp.copy(sp.obj.position);
    let want = n.lookAround || 0;
    if (to) { want = Math.atan2(to.x - p.x, to.z - p.z) - n.obj.rotation.y; want = Math.atan2(Math.sin(want), Math.cos(want)); }
    want = THREE.MathUtils.clamp(want, -1.15, 1.15);
    n.head += (want - n.head) * Math.min(1, dt * 2.5);
    turnHead(n.rig, n.head, 0);
    // someone the player walks up to turns toward him; then back to the group
    if (!n.sitting) {
      const yawTo = dh < 2.4 && !(ctl && ctl.moves.crouch) ? Math.atan2(state.pos.x - p.x, state.pos.z - p.z) : n.baseYaw;
      let d = yawTo - n.obj.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
      n.obj.rotation.y += d * Math.min(1, dt * 1.6);
    }
  }
}

// ---------------------------------------------------------------- main loop
let last = performance.now(), lastDrawn = last, miniT = 0;
const nearHide = new NearHide(), _nh = new THREE.Vector3();      // his own back does not fill the picture (camclear.js)
let resized = false;            // a new window size emptied the canvas: the next frame is drawn, cap or not
const jsMs = [];                // the main thread's time of the last frames (api.quality().js)
const frameMs = [];             // the time between the last frames drawn
function frame(now) {
  requestAnimationFrame(frame);
  // the phone tier draws at most 30 frames a second (cooler phone, a steady pace; on a 60, 90 or 120 Hz screen every
  // 2nd, 3rd or 4th refresh)
  const cap = capNow();
  if (cap && now - last < 1000 / cap - 4 && !resized) return;
  resized = false;
  const rawDt = (now - last) / 1000;
  const realDt = Math.min(0.25, rawDt); last = now;
  const dt = realDt * (ctl ? ctl.timeScale : 1) * (feel ? feel.timeScale() : 1);       // slow time: the weapon wheel (0.2), dhyana (0.3), the last blow (feel.js)
  if (!api.live) return;
  perfOverlay.tick(now); report.tick(rawDt);
  if (looks.viewNew) { looks.viewNew = false; fitWidth(); }          // (the browser has told how many points the canvas covers)
  // heat and the battery saver (thermal.js): a step, the battery overlay or the warm cap of 24 frames a second.  No step back up while the picture is still below its full width:
  // the sharpness comes back first
  thermal.soft = looks.T.phone && DYNRES && dynres.scale < Math.min(1, dynres.first);
  if (thermal.update(now)) {
    applyThermal(`thermal ${thermal.h === null ? '' : thermal.h.toFixed(2)}`.trim());
    if (thermal.wantsNote() && game) game.hud.toast(WARM_NOTE[api.ui && api.ui.lang() === 'hi' ? 'hi' : 'en'], 2.5);
  }
  const t0 = performance.now();
  // the menus (src/ui): paused or loading, the world stands still; the title and the opening move the camera themselves
  const frozen = ui.frozen();
  const people = () => {
    crowd.staged = !game || !!(game.cine || game.endingRunning || (game.coldOpen && !game.coldFight)) || (api.ui ? api.ui.mode() !== 'play' : false);      // (a shot chosen near a face)
    crowd.scene = !!(game && (game.cine || game.bigChoice || game.endingRunning) && !game.coldOpen) && !(api.ui && api.ui.mode() !== 'play');
    crowd.eyes = !!(ctl && ctl.view && ctl.view.first);
    crowd.aims = !!(game && (game.arch || game.aiming));
    crowd.between = !!(ctl && !(ctl.mount && (ctl.mount.riding || ctl.mount.driving)) && !(game && game.sys.vehicle));
    crowd.mine = (ctl && ctl.mount.horse && ctl.mount.horse.H && ctl.mount.horse.H.o) || null;      // (his own horse is always the full one)
    speaks(game && game.acting && game.acting.line && (game.acting.line.kind === 'scripted' || crowd.scene) ? game.acting.line : null);      // (never a simplified face that speaks)
    LOOK.w = looks.byDay === undefined ? 0 : 1 - looks.byDay;          // (their skin and metal by night: render/people_look.js)
    { const l = game && game.acting && game.acting.line, w = game && game.cine && game.cine.who; speaker.rig = (l && l.n && l.n.rig) || (w && w.speaker && w.speaker.rig) || null; }          // (the first to get his marks: render/people_work.js)
    crowd.keep = keepInLine; crowd.info = looks.T.phone ? renderer.info.render : null;
    updateCrowd(camera);            // the phone tier: who is in view, who is animated this frame (src/render/crowd.js)
  };
  people();
  if (!frozen) {
    // (each for itself: a fault in one of them leaves the others, the camera and the menu going: game/go_on.js)
    goOn(() => updateHero(dt));
    if (game) goOn(() => game.update(dt));
    if (town) goOn(() => town.update(dt));
    goOn(() => { updatePeople(dt); if (town) town.pose(); for (const n of npcs) townWork(n, dt, !!(n.group && n.group.members[n.group.speaker] === n), state.pos); });     // their work (townsfolk.js)
    if (ctl) goOn(() => ctl.update(dt, realDt));
    if (feel) goOn(() => feel.update(realDt));
    if (solid) goOn(() => solid.step(dt));          // last: bodies out of each other, out of walls (game/solid.js)
  }
  if (!ui.update(dt) && !(game && game.cameraUpdate(dt))) { updateCamera(dt); if (feel) feel.camera(realDt); }
  if (looks.T.phone && cameraCut(camera)) { people(); if (crowd.scene) people(); }          // (a new shot: who is in this picture, not in the last one; and in a scene once more, for who is whole is chosen among those who were seen: the speaker stood in the first picture of his shot with the light body)
  if (game && game.army) game.army.eye(dt);      // (who of the ranks is too near to it)
  if (sky) sky.update(frozen ? 0 : dt, state.pos);
  // (from where his body is, in the saddle too; not while a scene shows his face: the big choice, a staged camera)
  nearHide.update(hero.obj, _nh.copy(hero.obj.position).setY(hero.obj.position.y + 1.55), camera, !!(ctl && ctl.view.first) || ui.mode !== 'play' || !!(game && (game.bigChoice || game.camOverride)));
  if (solidProbe && !frozen && !(game && game.autopilot && game.autopilot.on)) solidProbe.tick(dt);   // the tests' overlap detector (game/solid_probe.js)
  audio.update();
  world.updateTrees(state.view === 'overview' ? camera.position : state.pos);
  world.lookProps(camera, looks.T.phone, state.view === 'overview' ? camera.position : state.pos, crowd.scene);
  const wide = looks.overview && looks.T.phone ? WIDE_M : 0;
  world.cull(camera.position, wide); crowd.again = townHidden.update(world, camera, crowd.scene && !!looks.T.phone, crowd.heavy); crowd.wait = townHidden.asks;          // (what stands behind the walls in a heavy scene)
  if (ground && ground.s && !ground.s.off) { const R = crowd.scene && looks.T.phone && roofNow(); ground.group.visible = !(R && R.on && Math.hypot(R.x - camera.position.x, R.z - camera.position.z) < 15); }          // (a scene in a hall: no tufts and stones for four draws, the few seen through the door are dots)
  if (land) land.update(frozen ? 0 : dt, state.view === 'overview' || (game && game.sys && game.sys.view.on && game.camOverride) ? camera.position : state.pos, camera, wide || looks.T.viewDist);
  if (!frozen) world.tickLife(dt);
  if (ground && !frozen) {
    ground.dark = isBlack; ground.busy = inFight;          // (the picture of the worn ground is not made while foes are at hand)
    ground.update(dt, world, state.view === 'overview' || state.view === 'aerial' ? state.pos : state.pos, camera);
    if (!state.fast) ground.feet(dt, state.pos, state.speed);
  }
  if (green && !frozen) green.update(dt, world, ground);
  if (frozen && !ui.wantsRender()) { api.drawLeft = 0; warmer.noFrame(); return; }   // behind the pause menu nothing changes: no new picture
  // depth of field in cutscenes: focus on the one the shot looks at
  const shot = game && game.cine && game.shot && game.shot();
  looks.focus = shot ? shot.look : null;
  // the mission autopilot of the tests (src/game/autopilot.js) draws only the frames it takes pictures of
  let skip = !!(game && game.autopilot && game.autopilot.skipRender());
  // ?draw=demand (test_screens.mjs): only the frames the test asks for (api.draw), a save picture or a new window size
  if (!skip && api.drawOnDemand && !ui.mustDraw()) { if (api.drawLeft > 0) api.drawLeft--; else skip = true; }
  // how fast the frames come, and with it the drawing size, the phone's step or another tier: before the picture is made.
  // A new size empties the canvas; done after the drawing, the frame that a player saw was blank (the pale page through
  // it), a flash at every step of the drawing size, and once a whole picture of the opening on a slow phone.
  // Only frames really drawn, one after the other, tell how fast the device is (not the test's frames drawn on demand)
  const drawDt = (now - lastDrawn) / 1000; if (!skip) lastDrawn = now;
  if (!skip) { frameMs.push(drawDt * 1000); if (frameMs.length > 60) frameMs.shift(); }
  // (not while the rest streams in: its work between frames is not the phone's drawing speed)
  if (!frozen && !skip && !api.streaming) {
    governor.update(drawDt, looks.tier);
    if (looks.T.phone && DYNRES && !api.drawOnDemand && dynres.update(drawDt, 1 / (cap || 60))) looks.setDynamicScale(dynres.scale);
    // slow still, and the picture as small as an eye can bear: fewer things are drawn (quality.js StepWatch), and "Smooth play" is content with 30
    if (looks.T.phone && !looks.T.battery && (looks.phoneStep < MAX_STEP || cap > 30) && (qmode !== 'auto' || tierPick.auto) && !api.drawOnDemand &&
      stepWatch.update(drawDt, !DYNRES || dynres.low(), 1 / (cap || 30))) {
      const why = `${Math.round(1 / Math.max(drawDt, 1e-3))} FPS at ${renderer.domElement.width} across`;
      if (cap > 30 && qmode === 'balanced' && FPS_CAP === null) { smoothFps = 30; dynres.forget(); fitWidth(); stepWatch.reset(); api.tierLog.push(`30 FPS (${why})`); } else if (qmode === 'auto' && looks.phoneStep === MAX_STEP - 1 && !stillSlow(now)) { /* once more: it is for good */ } else if (qmode === 'auto' && looks.phoneStep === MAX_STEP - 1 && goSmooth(ui)) { smoothFps = 30; stepWatch.reset(); api.tierLog.push(`Smooth play (${why})`); } else { thermal.slowDown(looks.phoneStep, why); setPhoneStep(thermal.level, why); }
    }
  }
  day.follow(frozen ? 0 : dt);
  if (lamps) lamps.update(frozen ? 0 : dt, state.pos, api.noLamps ? 0 : looks.lampLevel, looks.hour, looks.time.night || 0);
  if (!skip && !api.drawOnDemand && P.get('hold') !== '0') { warmer.hold(scene); if (game && P.get('ahead') !== '0') for (const n of game.npcs.values()) if (n.rig && n.rig.far && (n.rig.soon || crowd.scene && n.pos.distanceTo(camera.position) < 40)) warmer.ahead(n.rig); } bodiesReady(warmer.holding || 0);
  if (skip) warmer.noFrame(); else warmer.tick(rawDt * 1000);       // one first draw of a new shader, before the picture (which clears it)
  if (!skip) { const back = indoor.on && drawRoom(scene, game.root, looks, [hero.obj]); looks.render(frozen ? 0 : dt, state.pos, state.ground ?? state.pos.y); if (back) back(); api.drawn++; api.drawnAt = now; }
  // the first frame of the title and of play (its picture drawn, or not asked for: ?draw=demand): the load times of
  // the performance readout and the tests
  if (ui.mode === 'title' || ui.mode === 'play') mark(ui.mode);
  else if (ui.mode === 'who') mark('title');          // the first-launch "Who is playing?" screen is the first screen a player can use
  ui.afterRender(renderer.domElement);
  labels.poi = state.view !== 'npc'; labels.poiFar = state.view === 'overview' ? 4000 : 600;
  labels.update(camera, innerWidth, innerHeight);
  declutter(labels.el);           // no name on top of another (ui/label_declutter.js)
  updateHud(now);
  // the minimap ten times a second on the phone tier (it is a canvas the browser composites anew each time)
  if (!(looks.T.phone || looks.T.miniEvery) || now - miniT > (looks.T.miniEvery || 95)) { miniT = now; drawMinimap(); } else if (mini) mini.hurry(now);
  stream(now);
  jsMs.push(performance.now() - t0); if (jsMs.length > 60) jsMs.shift();
  api.frames++;
}
// the performance readout (Settings > Show performance, src/ui/perf.js): what the owner screenshots and sends back
const perfOverlay = api.perfOverlay = createPerfOverlay(() => ({ ...api.quality(), pacing: api.pacing(), live: api.live, ready: api.ready, long: { ...perf.long }, programs: renderer.info.programs ? renderer.info.programs.length : 0,
  textures: renderer.info.memory.textures, view: looks.T.viewDist || null, ui: ui.mode }));
// the report's eyes: where he is in the story and on the map, his goal, and the phone's numbers (src/ui/report.js)
const missionHere = () => { const r = game && ui.session.missionNow(); return r && r.ctx ? r.ctx : null; };
report.ctx = {
  game: () => game, mode: () => ui.mode,
  where: () => { const m = missionHere(), k = world ? world.toWorldKm(state.pos) : null; return { mission: m ? m.def.id : null, part: m ? m.stageId : null, km: k ? [+k.x.toFixed(3), +k.y.toFixed(3)] : null }; },
  goal: () => { const m = missionHere(); return m ? `${m.def.id} ${m.stageId} ${m.doneObjectives.size}` : ''; },
  device: () => { const q = api.quality(), c = content.state(); return { app: about(), browser: (navigator.userAgent.match(/Chrome\/[\d.]+|Firefox\/[\d.]+|Version\/[\d.]+/) || [''])[0], screen: `${innerWidth}x${innerHeight} x${devicePixelRatio}`, drawn: q.buffer && q.buffer.join('x'), memory_gb: navigator.deviceMemory || null, cores: navigator.hardwareConcurrency || null,
    gpu: q.gpu, tier: q.tier, step: q.stepName, mode: q.mode, battery: q.battery, heat: q.thermal && q.thermal.heat, frame_ms: q.frameMs, draws: q.calls, triangles: q.triangles, memory: q.memory, load_ms: q.load, long_tasks: { ...perf.long }, lang: ui.lang, difficulty: ui.settings.difficulty,
    packs: c.split ? c.packs.map((p) => `${p.id}:${p.state}${p.error ? ' ' + p.error : ''}`) : null }; },
};
requestAnimationFrame(frame);

function fitCamera() {
  camera.aspect = innerWidth / innerHeight;
  cam.baseFov = camera.aspect < 1 ? 68 : 55;        // phones held upright see a bit wider
  camera.fov = cam.fov = cam.baseFov;
  camera.updateProjectionMatrix();
  camera.userData.pxScale = renderer.getPixelRatio() * innerHeight / 720;
  camera.userData.farScale = looks.T.phone ? Math.min(renderer.getPixelRatio(), 1120 / Math.max(innerWidth, innerHeight)) * innerHeight / 720 : null;          // (how far off somebody may come and go unseen: by the size he has, not by the points he is drawn with; city_life.js tiny)
}
fitCamera();
addEventListener('resize', () => {
  fitWidth(); fitCamera();
  if (!looks.T.phone) looks.resize(); resized = true;
});

// put the hero exactly at a km point (a save put back): on the floor under z (m) or on the ground, facing deg (0 north)
// the ground at p, or a floor built on it up to 2 m higher (game.js ground): set down on the earth under the king's hall,
// he stood in its floor
function raised(p) { return game && game.ground && game.root ? game.ground(p.clone().sub(game.root.position)) : null; }
// the building he stands in came after him: once, when the walls of his piece of the map are there, up onto its floor
let stoodIn = null;
function outOfFloor() {
  const e = world.tileAt(world.toWorldKm(state.pos).x, world.toWorldKm(state.pos).y), c = (e && e.collider) || null; if (c === stoodIn) return; stoodIn = c; if (!c) return;
  const y = raised(state.pos); if (y !== null && y - state.pos.y > 0.3 && y - state.pos.y < 2.1) { state.pos.y = y; state.vy = 0; }
}
function placeKm(x, y, z, deg) {
  const p = world.toLocal(x, y);
  z = savedHeight(z, world.heightAt(p, false)); const f = z != null ? floorAt(p, z) : null;          // (an old save's height, under a hill that is new: dropped)
  p.y = f ?? raised(p) ?? world.heightAt(p, false) ?? 0;
  // a save put back: if someone or something stands there now, the free spot beside it (game/solid.js)
  if (solid && solid.on && !solid.clearAt(p, { self: state })) p.copy(solid.safeSpot(p, { self: state, maxR: 2 }));
  state.pos.copy(p); state.vy = 0; state.speed = 0;
  if (deg != null) { state.camYaw = state.yaw = Math.PI - THREE.MathUtils.degToRad(deg); state.camPitch = -0.28; }
  camTarget.set(state.pos.x, state.pos.y + 1.55, state.pos.z); cam.vel.set(0, 0, 0); cam.inited = false;
}

// ---------------------------------------------------------------- hooks for the automatic test (test_preview.mjs)
Object.assign(api, {
  // the overlap detector (test_solid.mjs): made when a test asks for it; with the autopilot it samples every logic step
  solidProbe: () => { if (!solidProbe) { solidProbe = new SolidProbe({ state, hero, world, camera, game: () => game, ctl: () => ctl, npcs: () => npcs, town: () => town, solid: () => solid }); if (game) game.afterStep = (gdt) => { if (solidProbe.on && game.autopilot && game.autopilot.on) solidProbe.sample(gdt); }; } return solidProbe; },
  setView,
  // quality tier: setQuality('low' | 'medium' | 'high') returns the tier now in use; quality() what is on
  setQuality,
  quality: () => {
    const b = renderer.getDrawingBufferSize(new THREE.Vector2());
    return { tier: looks.tier, auto: tierPick.auto, why: tierPick.why, log: api.tierLog.slice(), shadows: looks.shadowsOn, fps,
      ground: ground && ground.counts, pixelRatio: renderer.getPixelRatio(), buffer: [b.x, b.y], dynScale: dynres.scale, antialias: renderer.getContextAttributes().antialias,
      wide: looks.T.phone ? { widths: looks.widths, ...looks.size(), low: dynres.low() } : null, cap: capNow(), mode: qmode, battery: !!looks.T.battery, warm: thermal.hot, label: qualityLabel(), thermal: thermal.state(), texShrunk: api.texShrunk || 0, js: jsMs.length ? +(jsMs.reduce((a, c) => a + c, 0) / jsMs.length).toFixed(2) : null, jsMax: jsMs.length ? +Math.max(...jsMs).toFixed(1) : null, jsLast: jsMs.slice(-12).map((v) => Math.round(v)),
      precompileMs: api.precompileMs ?? null, crowd: crowd.on ? { ...crowd.counts } : null, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      step: looks.T.phone ? looks.phoneStep : null, stepName: looks.T.phone ? looks.T.stepName : null, gpu: tierPick.gpu || '',
      frameMs: frameMs.length ? +(frameMs.reduce((a, c) => a + c, 0) / frameMs.length).toFixed(1) : null, frameMax: frameMs.length ? Math.round(Math.max(...frameMs)) : null, frameMed: frameMs.length ? +frameMs.slice().sort((a, c) => a - c)[frameMs.length >> 1].toFixed(1) : null,
      load: { ...perf.marks }, streaming: !!api.streaming,
      memory: { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, tiles: world ? world.tiles.size : 0, dropped } };
  },
  // the phone tier's step (0, 1 = phone-low, 2 = phone-lite), as the page would take it in play
  setPhoneStep: (n) => { setPhoneStep(n, 'test'); return looks.phoneStep; },
  // heat and battery saver stand-ins for the tests: thermal.sim({ heat: 0..1, saver: bool }), thermal.sim(null)
  thermal: { sim: (v) => thermal.sim(v), state: () => thermal.state() },
  // the Graphics setting as Settings sets it (auto | high | balanced | battery), without the menu
  qualityMode: (m) => setQualityMode(m),
  look,
  three: { scene, camera, renderer, look: looks, townHidden, townOne: { all: townOne.all, parts: showParts }, dynres, crowd, updateCrowd, inView },
  underCloth, bodyPose: applyPose, MOVES,       // (for the tests: test_cast part legsby)
  setTime, setHour, setMoon,
  // the time of day as it is shown now (test_night.mjs)
  light: () => ({ ...day.state(), field: lamps && lamps.state() }),
  state: () => {
    const km = world.toWorldKm(state.pos);
    return { x_km: km.x, y_km: km.y, y: state.pos.y, ground: world.heightAt(state.pos, false), floor: floorAt(state.pos, state.pos.y),
      speed: state.speed, camYaw: state.camYaw, fps, tier: looks.tier, view: state.view, origin: world.origin, tiles: [...world.tiles.keys()], props: world.props ? world.props.shown : 0, animals: world.animals ? world.animals.shown : 0, propModels: manifest.life && manifest.life.props ? manifest.life.props.catalogue.length : 0, animalModels: manifest.life && manifest.life.animals ? manifest.life.animals.catalogue.length : 0, hero: hero && hero.c.id,
      npcs: npcs.map((n) => ({ id: n.c.id, name: n.c.short, x: n.obj.position.x, y: n.obj.position.y, z: n.obj.position.z, ground: world.heightAt(n.obj.position, true) })),
      renderer: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }, blocked: state.blocked };
  },
  // deg = compass direction the hero looks (0 north, 90 east)
  face: (deg) => { state.camYaw = state.yaw = Math.PI - THREE.MathUtils.degToRad(deg); },
  heightAtKm: (x, y) => world.heightAt(world.toLocal(x, y), false),
  // the see-through of leaves and awnings (render/sightcut.js): the head in view space, on; the camera's pivot (test_roamfix.mjs)
  sight: () => ({ x: SIGHT.value.x, y: SIGHT.value.y, z: SIGHT.value.z, on: SIGHT.value.w > 0.5, pivot: { x: camTarget.x, y: camTarget.y, z: camTarget.z }, cam: { x: camera.position.x, y: camera.position.y, z: camera.position.z } }),
  leafCut: (on) => { if (on !== undefined) LEAF.on = on; return { on: LEAF.on, k: CROWNS.k.value.toArray(), at: CROWNS.at.value.map((v) => v.toArray()) }; },          // (0: without the rule for the crown beside the lens, for the check)
  placeKm,
  teleportKm: (x, y) => { const p = world.toLocal(x, y); p.y = world.heightAt(p, false) ?? 0; state.pos.copy(freeSpot(p, 20)); camTarget.set(state.pos.x, state.pos.y + 1.55, state.pos.z); cam.vel.set(0, 0, 0); },
});

boot().catch((e) => {
  errors.push(String(e && e.message || e));
  console.error(e);
  const l = document.getElementById('loading'); l.classList.add('error');
  document.getElementById('loadtext').textContent = 'Could not load: ' + (e && e.message || e);
});

// what the Graphics setting shows as "now": high, balanced, low or battery (strings.js s_<label>)
function qualityLabel() {
  if (looks.T.battery) return 'battery';
  if (looks.T.phone) return ['high', 'balanced', 'low'][looks.phoneStep] || 'low';
  return looks.tier === 'high' ? 'high' : looks.tier === 'medium' ? 'balanced' : 'low';
}
