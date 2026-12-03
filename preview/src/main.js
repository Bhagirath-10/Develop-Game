// Rathayuga review preview: walk the built world tiles with a built character.
// This is a viewer for the pipeline outputs, NOT the game (the game is made in Unity, docs/design/14-engine-plan.md).
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { World } from './world.js';
import { loadCharacter, pose, Labels } from './people.js';
import { startGame, MISSION_CHARS } from './game/game.js';

const P = new URLSearchParams(location.search);
// ?q=low: no shadows and 1 pixel per screen pixel (slow computers, software WebGL); ?shadows=0 only drops the shadows
const LOW = P.get('q') === 'low';
const OPT = { shadows: P.get('shadows') !== '0' && !LOW, nearTrees: LOW ? 60 : 110 };
const BASE = 'assets/';
const errors = [];
const api = (window.__preview = { ready: false, errors, frames: 0 });
window.addEventListener('error', (e) => errors.push(String(e.message || e)));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason && e.reason.message || e.reason)));

// ---------------------------------------------------------------- renderer, scene, sky, light
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(LOW ? 1 : Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.shadowMap.enabled = OPT.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 9000);

const sky = new Sky();
sky.scale.setScalar(8000);              // must stay inside the camera's far distance; it follows the camera
const SU = sky.material.uniforms;
SU.turbidity.value = 3.2; SU.rayleigh.value = 2.4; SU.mieCoefficient.value = 0.004; SU.mieDirectionalG.value = 0.8;
// The sky shader is made for a darker exposure; scale it down so the blue shows (the land keeps its exposure).
function dimSky(m, k) {
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( retColor, 1.0 );', `gl_FragColor = vec4( retColor * ${k.toFixed(2)}, 1.0 );`); };
}
dimSky(sky.material, 0.55);
scene.add(sky);

const sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
sun.castShadow = OPT.shadows;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -70; sun.shadow.camera.right = sun.shadow.camera.top = 70;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 900;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
// Land outside the built tiles: a flat plain in the haze, so the world does not end in a white void.
// It is not walkable and not built content (the walker stops at the edge of the built tiles).
// The plain has a hole where the built tiles are (their bounding box).
const farLand = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: new THREE.Color(0.10, 0.11, 0.055), roughness: 1 }));
farLand.name = 'far_land_not_built';
scene.add(farLand);
function updateFarLand() {
  const box = new THREE.Box3();
  for (const e of world.tiles.values()) box.union(new THREE.Box3().setFromObject(e.ground));
  if (box.isEmpty()) return;
  const R = 15000, shape = new THREE.Shape([new THREE.Vector2(-R, -R), new THREE.Vector2(R, -R), new THREE.Vector2(R, R), new THREE.Vector2(-R, R)]);
  // shape is drawn in x / -z (rotated flat below); the hole is the tiles' box, 1 m smaller so no crack shows
  shape.holes.push(new THREE.Path([new THREE.Vector2(box.min.x + 1, -box.max.z + 1), new THREE.Vector2(box.min.x + 1, -box.min.z - 1),
    new THREE.Vector2(box.max.x - 1, -box.min.z - 1), new THREE.Vector2(box.max.x - 1, -box.max.z + 1)]));
  farLand.geometry.dispose();
  farLand.geometry = new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
  farLand.position.y = 3.2;
}
const hemi = new THREE.HemisphereLight(0xbcd2e8, 0x5a4630, 0.55);
scene.add(hemi);

// Time of day: elevation and compass direction the sun shines from (225 = south-west, like the tile renders).
const TIMES = [{ name: 'afternoon', el: 38, az: 225 }, { name: 'morning', el: 14, az: 100 }, { name: 'noon', el: 70, az: 180 }, { name: 'evening', el: 8, az: 265 }];
let timeIdx = 0;
const sunDir = new THREE.Vector3();
let pmrem = null, envRT = null;
function setTime(i) {
  timeIdx = (i + TIMES.length) % TIMES.length;
  const t = TIMES[timeIdx], el = THREE.MathUtils.degToRad(t.el), az = THREE.MathUtils.degToRad(t.az);
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();   // x east, -z north
  SU.sunPosition.value.copy(sunDir);
  sun.intensity = 1.0 + 2.4 * Math.min(1, Math.sin(el) * 2.2);
  sun.color.setHSL(0.09, 0.6, 0.62 + 0.3 * Math.min(1, Math.sin(el) * 2));
  hemi.intensity = 0.35 + 0.3 * Math.sin(el);
  // sky light for reflections and soft fill
  if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
  const sc = new THREE.Scene(); const s2 = new Sky(); s2.scale.setScalar(1000); dimSky(s2.material, 0.55); Object.assign(s2.material.uniforms.sunPosition.value, sunDir);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) s2.material.uniforms[k].value = SU[k].value;
  sc.add(s2);
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(sc, 0, 1, 20000);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.45;
  // haze colour = the sky near the horizon, warmer when the sun is low
  const haze = new THREE.Color().setHSL(0.09 - 0.03 * (1 - Math.sin(el)), 0.25, 0.68 - 0.12 * (1 - Math.sin(el)));
  if (!scene.fog) scene.fog = new THREE.FogExp2(haze, 0.0009); else scene.fog.color.copy(haze);
}

// ---------------------------------------------------------------- loading
const loadText = document.getElementById('loadtext'), loadBar = document.getElementById('loadbar');
function progress(f, text) { loadBar.style.width = `${Math.round(f * 100)}%`; if (text) loadText.textContent = text; }

const labels = new Labels(document.getElementById('labels'));
const hud = document.getElementById('hud');
let world, manifest, hero, npcs = [];
let game = null;            // the playable mission (src/game); ?mission=0 for the plain walker
const state = {
  pos: new THREE.Vector3(), vy: 0, yaw: 0, camYaw: 0, camPitch: -0.28, camDist: 4.2,
  speed: 0, mode: 'walk', fast: false, phase: 0, view: 'follow', viewArg: 0, onSolid: false, blocked: '',
};

async function boot() {
  manifest = await fetch(BASE + 'manifest.json').then((r) => { if (!r.ok) throw new Error('no manifest.json: run build_assets.py'); return r.json(); });
  if (!manifest.tiles.length) throw new Error('no built tiles in the manifest');
  world = new World(manifest, BASE);
  scene.add(world.root);
  setTime(0);

  const start = manifest.start;
  world.origin = { x: Math.floor(start.x_km), y: Math.floor(start.y_km) };
  const want = (P.get('tiles') || '').split(',').filter(Boolean);
  const sx = Math.floor(start.x_km), sy = Math.floor(start.y_km);
  const ids = want.length ? want : manifest.tiles.filter((t) => Math.abs(t.x - sx) <= 1 && Math.abs(t.y - sy) <= 1).map((t) => t.id);
  progress(0.05, `Loading ${ids.length} tile(s): ${ids.join(', ')}`);
  await world.load(ids, OPT, (f) => progress(0.05 + 0.55 * f));

  // hero and people
  const heroId = P.get('hero') || manifest.hero;
  const heroC = manifest.characters.find((c) => c.id === heroId) || manifest.characters[0];
  progress(0.62, `Loading the hero (${heroC ? heroC.short : 'none'}) and people…`);
  const GAME = P.get('mission') !== '0';
  // with the mission on, the people it brings (Arjuna, Drona, the armoury master ...) are not also standing at the start
  const others = manifest.characters.filter((c) => c !== heroC && !(GAME && MISSION_CHARS.includes(c.id))).slice(0, 6);
  const [heroRig, ...npcRigs] = await Promise.all([heroC, ...others].map((c) => loadCharacter(BASE + c.glb, c.colours)));
  hero = { rig: heroRig, c: heroC, obj: new THREE.Group() };
  hero.obj.add(heroRig.root); heroRig.root.position.y = -heroRig.footY;
  scene.add(hero.obj);

  state.pos.copy(freeSpot(world.toLocal(start.x_km, start.y_km), 80, 7));
  state.yaw = Math.PI; state.camYaw = Math.PI;          // face north (three.js -z)

  // People stand in a loose half circle a few metres in front of the start, looking at the hero.
  npcRigs.forEach((rig, i) => {
    const c = others[i];
    const a = state.yaw + (i - (npcRigs.length - 1) / 2) * 0.42;
    const d = 6 + (i % 2) * 1.6;
    const p = state.pos.clone().add(new THREE.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d));
    p.copy(freeSpot(p, 6, 1.8));
    const obj = new THREE.Group(); obj.add(rig.root); rig.root.position.y = -rig.footY;
    obj.position.copy(p); obj.rotation.y = Math.atan2(state.pos.x - p.x, state.pos.z - p.z);
    world.root.add(obj);
    const npc = { rig, c, obj, breath: i * 1.7 };
    npcs.push(npc);
    labels.add(c.short, (v) => v.copy(obj.position).add(new THREE.Vector3(0, rig.height + 0.3, 0)).applyMatrix4(world.root.matrixWorld));
  });
  if (!GAME) labels.add(`${heroC.short} (you)`, (v) => v.copy(hero.obj.position).add(new THREE.Vector3(0, heroRig.height + 0.3, 0)));   // no tag over the player in the mission
  for (const p of manifest.pois || []) {
    let h = null;
    labels.add(p.name, (v) => { const l = world.toLocal(p.pos_km[0], p.pos_km[1]); if (h === null) h = world.heightAt(l) ?? 4; v.set(l.x, h + 14, l.z); }, 'poi');
  }
  setupMinimap();
  updateFarLand();
  if (GAME) {
    progress(0.95, 'Loading the mission…');
    game = await startGame({ world, scene, camera, renderer, state, manifest, hero, freeSpot, loadCharacter, base: BASE, params: P, canvas, setTime, TIMES,
      wallAhead, treeAt, labels,      // the hero's own collision (tile colliders, tree trunks), reused for the mission's people
      // the one place that moves a mission person's body (people.js may change how characters are animated)
      animate: (rig, phase, amount, breath) => pose(rig, phase, amount, breath) });
    api.game = game.testApi();
    // in the mission the walker's labels (people's names, place names) are hidden: they stood over the mission's people;
    // the mission shows the label of the objective's place itself (game.js updatePlaceLabel)
    labels.filter = () => false;
  }
  progress(1, 'Ready');
  document.getElementById('loading').style.display = 'none';
  api.ready = true;
}

// A spot on open ground near p (not inside or on top of a house, nothing solid within `room` metres around it),
// searched in a widening spiral.
function clearAround(q, room) {
  const km = world.toWorldKm(q); const e = world.tileAt(km.x, km.y); if (!e || !e.collider) return true;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    ray.set(new THREE.Vector3(q.x, q.y + 1.0, q.z), new THREE.Vector3(Math.cos(a), 0, Math.sin(a))); ray.far = room;
    if (ray.intersectObject(e.collider, false).length) return false;
  }
  return true;
}
function freeSpot(p, maxR = 60, room = 3) {
  for (let r = 0; r <= maxR; r += 1.5) {
    for (let a = 0; a < Math.PI * 2; a += r ? 1.5 / r : 7) {
      const q = p.clone().add(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      const g = world.heightAt(q, false); if (g === null) continue;
      const top = world.heightAt(q, true);
      q.y = g;
      if (top !== null && top - g < 0.25 && clearAround(q, room)) return q;
    }
  }
  const q = p.clone(); q.y = world.heightAt(q, false) ?? 0; return q;
}

// ---------------------------------------------------------------- input: keys, mouse, touch
const keys = new Set();
addEventListener('keydown', (e) => {
  if (game && game.key(e)) { e.preventDefault(); return; }
  keys.add(e.code);
  if (e.code === 'KeyF') state.fast = !state.fast;
  if (e.code === 'KeyO') setView(state.view === 'overview' ? 'follow' : 'overview');
  if (e.code === 'KeyV') setView(state.view === 'aerial' ? 'follow' : 'aerial');
  if (e.code === 'KeyN' && npcs.length) setView('npc', (state.view === 'npc' ? state.viewArg + 1 : 0) % npcs.length);
  if (e.code === 'KeyL') labels.visible = !labels.visible;
  if (e.code === 'KeyT') setTime(timeIdx + 1);
  if (e.code === 'Escape') setView('follow');
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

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
  state.camPitch = THREE.MathUtils.clamp(state.camPitch - dy * 0.004, -1.2, 0.5);
}

// phones: left half of the screen is a move stick, right half turns the camera
const touches = new Map();
let stick = { x: 0, y: 0 };
canvas.addEventListener('touchstart', (e) => {
  for (const t of e.changedTouches) touches.set(t.identifier, { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, move: t.clientX < innerWidth / 2 });
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
  for (const t of e.changedTouches) {
    const s = touches.get(t.identifier); if (!s) continue;
    if (s.move) stick = { x: THREE.MathUtils.clamp((t.clientX - s.x0) / 60, -1, 1), y: THREE.MathUtils.clamp((t.clientY - s.y0) / 60, -1, 1) };
    else look((t.clientX - s.x) * 1.2, (t.clientY - s.y) * 1.2);
    s.x = t.clientX; s.y = t.clientY;
  }
  e.preventDefault();
}, { passive: false });
canvas.addEventListener('touchend', (e) => { for (const t of e.changedTouches) { if (touches.get(t.identifier)?.move) stick = { x: 0, y: 0 }; touches.delete(t.identifier); } });
const runBtn = document.getElementById('run');
runBtn.addEventListener('click', () => { state.mode = state.mode === 'run' ? 'walk' : 'run'; runBtn.textContent = state.mode === 'run' ? 'WALK' : 'RUN'; });

// ---------------------------------------------------------------- walking
const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
const STEP_UP = 0.65;          // highest step the hero climbs without jumping (m)
const DEEP = 1.1;              // water deeper than this stops him (m)
const WATER_Y = 0.65;          // river surface height (tile_build.py)

function solidsNear(p) {
  const km = world.toWorldKm(p); const e = world.tileAt(km.x, km.y);
  return e ? [e.ground, e.collider].filter(Boolean) : [];
}
// highest surface under a point that is not more than STEP_UP above the feet
function floorAt(p, feetY) {
  const objs = solidsNear(p); if (!objs.length) return null;
  ray.set(new THREE.Vector3(p.x, feetY + STEP_UP, p.z), new THREE.Vector3(0, -1, 0)); ray.far = 200;
  const h = ray.intersectObjects(objs, false);
  if (h.length) return h[0].point.y;
  return world.heightAt(p, false);          // below the ground (should not happen): back onto the ground
}
// is there a wall between the feet and the next step?
function wallAhead(p, dir, dist) {
  const km = world.toWorldKm(p); const e = world.tileAt(km.x, km.y); if (!e || !e.collider) return null;
  for (const h of [0.75, 1.4]) {
    ray.set(new THREE.Vector3(p.x, p.y + h, p.z), dir); ray.far = dist + 0.3;
    const hit = ray.intersectObject(e.collider, false)[0];
    if (hit && hit.face) return hit.face.normal.clone().transformDirection(e.collider.matrixWorld);
  }
  return null;
}

// people and tree trunks are solid too (trunk about 0.45 m across at the 0.62 x size scale of the tiles)
function bumpInto(p) {
  const g = game && game.bump(p); if (g) return g;
  for (const n of npcs) { const q = n.obj.position; if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 0.55 ** 2) return n.c.short; }
  return treeAt(p);
}
// a tree trunk at p (scene position), widened by `pad` metres (a person's radius)
function treeAt(p, pad = 0) {
  const km = world.toWorldKm(p); const e = world.tileAt(km.x, km.y); if (!e) return null;
  const lx = p.x - e.group.position.x, ly = -(p.z - e.group.position.z);
  for (const t of e.place.trees || []) {
    const r = 0.3 + 0.25 * t.size + pad;
    if ((t.pos[0] - lx) ** 2 + (t.pos[1] - ly) ** 2 < r * r) return 'tree';
  }
  return null;
}

function updateHero(dt) {
  const locked = game && game.inputLocked();     // cutscenes, mission screens
  const f = locked ? 0 : (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - stick.y;
  const r = locked ? 0 : (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x;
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
    const fy = state.fast ? world.heightAt(next, true) : floorAt(next, state.pos.y);
    if (fy === null) state.blocked = 'edge of the built world';
    else if (fy < WATER_Y - DEEP) state.blocked = 'deep water';
    else { state.pos.x = next.x; state.pos.z = next.z; state.floor = fy; }
  }
  // stand on the floor; fall if it is lower (off a wall)
  const floor = state.fast ? world.heightAt(state.pos, true) : floorAt(state.pos, state.pos.y);
  if (floor !== null) {
    if (state.pos.y > floor + 0.05) { state.vy -= 9.8 * dt; state.pos.y = Math.max(floor, state.pos.y + state.vy * dt); }
    else { state.pos.y = floor; state.vy = 0; }
  }
  state.ground = world.heightAt(state.pos, false);
  // floating origin
  const shift = world.recentre(state.pos);
  if (shift) { state.pos.add(shift); camera.position.add(shift); camTarget.add(shift); for (const n of npcs) n.obj.position.add(shift); updateFarLand(); }

  hero.obj.position.copy(state.pos);
  hero.obj.rotation.y = state.yaw;
  const amount = state.speed / S.walk;
  state.phase += dt * (state.speed > 0.05 ? (2.0 + state.speed * 1.2) : 0);
  pose(hero.rig, state.phase, Math.min(1.6, amount * (amount > 1.5 ? 0.75 : 1)), performance.now() / 900);
}

// ---------------------------------------------------------------- camera
function setView(v, arg = 0) { state.view = v; state.viewArg = arg; }
const camTarget = new THREE.Vector3();
function updateCamera(dt) {
  if (state.view === 'free') return;      // the camera is moved by someone else (mission cutscenes, tests)
  if (state.view === 'overview') {
    // high view over the middle of the loaded tiles, looking north-east
    const box = new THREE.Box3(); for (const e of world.tiles.values()) box.expandByObject(e.ground);
    const c = box.getCenter(new THREE.Vector3()); const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.z);
    camera.position.set(c.x - span * 0.32, span * 0.3, c.z + span * 0.42);
    camera.lookAt(c.x + span * 0.04, 0, c.z - span * 0.08);
    scene.fog.density = 0.00012;
    return;
  }
  scene.fog.density = 0.0009;
  if (state.view === 'aerial') {          // low flying view like the tile renders: from the south-west, 120 m up
    camera.position.set(state.pos.x - 170, state.pos.y + 120, state.pos.z + 170);
    camera.lookAt(state.pos.x + 60, state.pos.y, state.pos.z - 60);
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
    const p = o.getWorldPosition(new THREE.Vector3()); const face = n.rig.height * 0.9;
    const fwd = new THREE.Vector3(Math.sin(o.rotation.y), 0, Math.cos(o.rotation.y));
    camera.position.copy(p).addScaledVector(fwd, 1.5).add(new THREE.Vector3(0.35, face - 0.05, 0));
    camera.lookAt(p.x, p.y + face - 0.25, p.z);
    return;
  }
  camTarget.lerp(new THREE.Vector3(state.pos.x, state.pos.y + 1.55, state.pos.z), Math.min(1, dt * 12));
  if (camTarget.distanceTo(state.pos) > 20) camTarget.set(state.pos.x, state.pos.y + 1.55, state.pos.z);
  const dist = state.camDist * (state.fast ? 2.2 : 1);
  const back = new THREE.Vector3(-Math.sin(state.camYaw) * Math.cos(state.camPitch), -Math.sin(state.camPitch), -Math.cos(state.camYaw) * Math.cos(state.camPitch));
  // keep the camera out of walls: pull it in front of the first thing behind the hero
  let d = dist;
  const objs = solidsNear(state.pos);
  if (objs.length) {
    ray.set(camTarget, back); ray.far = dist;
    const hit = ray.intersectObjects(objs, false)[0];
    if (hit) d = Math.max(0.8, hit.distance - 0.25);
  }
  camera.position.copy(camTarget).addScaledVector(back, d);
  const g = world.heightAt(camera.position, false);
  if (g !== null && camera.position.y < g + 0.4) camera.position.y = g + 0.4;
  camera.lookAt(camTarget.x, camTarget.y + 0.15, camTarget.z);
}

// ---------------------------------------------------------------- streaming: load built neighbour tiles as the hero moves
const loading = new Set();
let streamT = 0;
function stream(now) {
  if (now - streamT < 1000) return; streamT = now;
  const km = world.toWorldKm(state.pos); const cx = Math.floor(km.x), cy = Math.floor(km.y);
  for (const t of manifest.tiles) {
    if (Math.abs(t.x - cx) > 1 || Math.abs(t.y - cy) > 1 || world.tiles.has(t.id) || loading.has(t.id)) continue;
    loading.add(t.id);
    world.load([t.id], OPT).then(() => { loading.delete(t.id); world.nearAt = null; updateFarLand(); }).catch((e) => errors.push(`tile ${t.id}: ${e.message || e}`));
  }
}

// ---------------------------------------------------------------- HUD and minimap
let mini = null;
function setupMinimap() {
  const cv = document.getElementById('minimap');
  mini = { cv, ctx: cv.getContext('2d'), imgs: {} };
  for (const t of manifest.tiles) {
    if (!t.map) continue;
    const im = new Image(); im.src = BASE + t.map; mini.imgs[t.id] = im;
  }
}
function drawMinimap() {
  if (!mini) return;
  const { cv, ctx } = mini; const W = cv.width, R = 300;     // metres from the centre to the edge
  const km = world.toWorldKm(state.pos); const k = W / (2 * R);
  ctx.fillStyle = '#2a2219'; ctx.fillRect(0, 0, W, W);
  for (const t of manifest.tiles) {
    const im = mini.imgs[t.id]; if (!im || !im.complete || !im.naturalWidth) continue;
    const x = (t.x * 1000 - km.x * 1000) * k + W / 2, y = W / 2 - ((t.y + 1) * 1000 - km.y * 1000) * k;
    ctx.drawImage(im, x, y, 1000 * k, 1000 * k);
  }
  if (game) game.drawMinimap(ctx, W, km, k);
  ctx.save(); ctx.translate(W / 2, W / 2); ctx.rotate(-state.yaw + Math.PI);
  ctx.fillStyle = '#ffd36e'; ctx.strokeStyle = '#1b140d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#f4ead6'; ctx.font = 'bold 22px system-ui'; ctx.fillText('N', W / 2 - 7, 24);
}

let fpsCount = 0, fpsT = performance.now(), fps = 0, hudT = 0;
function updateHud(now) {
  fpsCount++;
  if (now - fpsT > 1000) { fps = (fpsCount * 1000) / (now - fpsT); fpsCount = 0; fpsT = now; }
  if (now - hudT < 150) return; hudT = now;
  const km = world.toWorldKm(state.pos); const e = world.tileAt(km.x, km.y);
  const mode = state.fast ? 'fast review travel' : state.speed > manifest.speeds_mps.walk * 1.3 ? 'running' : state.speed > 0.1 ? 'walking' : 'standing';
  hud.innerHTML = `<b>${e ? e.tile.id : 'outside'}</b> ${e ? e.tile.biome + ' · ' + (e.tile.settlements.join(', ') || e.tile.region) : ''}<br>` +
    `x ${km.x.toFixed(3)} km · y ${km.y.toFixed(3)} km · h ${state.pos.y.toFixed(1)} m<br>` +
    `${mode} ${(state.speed * 3.6).toFixed(1)} km/h${state.blocked ? ' · <i>' + state.blocked + '</i>' : ''}<br>` +
    `${fps.toFixed(0)} FPS · ${TIMES[timeIdx].name} · origin ${world.origin.x},${world.origin.y} km<br>` +
    `hero: ${hero.c.short}`;
}

// ---------------------------------------------------------------- main loop
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (!api.ready) return;
  updateHero(dt);
  if (game) game.update(dt);
  for (const n of npcs) { n.breath += dt; pose(n.rig, 0, 0, n.breath); }
  if (!(game && game.cameraUpdate(dt))) updateCamera(dt);
  world.updateTrees(state.view === 'overview' ? camera.position : state.pos);
  // the sun's shadow box follows the hero (or covers the overview)
  const big = state.view === 'overview';
  sun.shadow.camera.left = sun.shadow.camera.bottom = big ? -900 : -70; sun.shadow.camera.right = sun.shadow.camera.top = big ? 900 : 70;
  sun.shadow.camera.far = big ? 4000 : 900; sun.shadow.camera.updateProjectionMatrix();
  const focus = big ? camera.position.clone().setY(0).add(new THREE.Vector3(0, 0, -400)) : state.pos;
  sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(sunDir, big ? 1500 : 400);
  sky.position.copy(camera.position);
  renderer.render(scene, camera);
  labels.poi = state.view !== 'npc'; labels.poiFar = state.view === 'overview' ? 4000 : 600;
  labels.update(camera, innerWidth, innerHeight);
  updateHud(now); drawMinimap(); stream(now);
  api.frames++;
}
requestAnimationFrame(frame);

function fitCamera() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 68 : 55;        // phones held upright see a bit wider
  camera.updateProjectionMatrix();
}
fitCamera();
addEventListener('resize', () => {
  fitCamera();
  renderer.setSize(innerWidth, innerHeight, false);
});

// ---------------------------------------------------------------- hooks for the automatic test (test_preview.mjs)
Object.assign(api, {
  setView,
  look,
  three: { scene, camera, renderer },
  setTime,
  state: () => {
    const km = world.toWorldKm(state.pos);
    return { x_km: km.x, y_km: km.y, y: state.pos.y, ground: world.heightAt(state.pos, false), floor: floorAt(state.pos, state.pos.y),
      speed: state.speed, fps, view: state.view, origin: world.origin, tiles: [...world.tiles.keys()], hero: hero && hero.c.id,
      npcs: npcs.map((n) => ({ id: n.c.id, name: n.c.short, x: n.obj.position.x, y: n.obj.position.y, z: n.obj.position.z, ground: world.heightAt(n.obj.position, true) })),
      renderer: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }, blocked: state.blocked };
  },
  // deg = compass direction the hero looks (0 north, 90 east)
  face: (deg) => { state.camYaw = state.yaw = Math.PI - THREE.MathUtils.degToRad(deg); },
  heightAtKm: (x, y) => world.heightAt(world.toLocal(x, y), false),
  teleportKm: (x, y) => { const p = world.toLocal(x, y); p.y = world.heightAt(p, false) ?? 0; state.pos.copy(freeSpot(p, 20)); camTarget.set(state.pos.x, state.pos.y + 1.55, state.pos.z); },
});

boot().catch((e) => {
  errors.push(String(e && e.message || e));
  console.error(e);
  const l = document.getElementById('loading'); l.classList.add('error');
  document.getElementById('loadtext').textContent = 'Could not load: ' + (e && e.message || e);
});
