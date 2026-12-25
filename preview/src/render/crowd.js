// People and animals on the phone tier (src/render/quality.js): a skinned figure out of view is not drawn and its
// animation runs only now and then; a far one is animated every other or every fourth frame; only the hero throws a
// sun shadow (the others have their contact shadow under the feet).  Off the phone tier every figure is drawn and
// animated every frame, as before.
//
// people.js registers every character (track), main.js calls update(camera) once a frame before the people are posed;
// pose() asks skip(rig) whether this frame is one of its frames, and NearAnimals (life.js) asks animalView() for its animals.
import * as THREE from 'three';
import { SIGHT } from './sightcut.js';

// What is laid over the body after it was posed (applyPose of game/player/body.js: fear, a flinch, a guard; turnHead of people.js)
// turns a bone from where it is.  Next frame that turn must be gone before a new one is made, and nothing else takes
// it away: the fallback cycle swings only some bones, and the mixer writes a bone only when its value has changed (a
// still clip, sit_cross, never does).  So the turns added up: Bhishma, Bhima and Karna, who have no clips, folded in
// half within ten frames of fear with their heads under their hips, and stayed so; the hero folded over as he
// meditated.  holdBone keeps the bone's own turn, unpose (people.js pose) puts it back before the next pose.
export function holdBone(rig, b) {
  const m = rig.held || (rig.held = new Map()); let k = m.get(b);
  if (!k) m.set(b, (k = { q: new THREE.Quaternion(), on: false }));
  if (!k.on) { k.q.copy(b.quaternion); k.on = true; }
}
export function unpose(rig) { if (rig.held) for (const [b, k] of rig.held) if (k.on) { b.quaternion.copy(k.q); k.on = false; } }

const items = new Set();                 // WeakRefs of the rigs (a mission's people come and go)
const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _s = new THREE.Sphere(), _p = new THREE.Vector3();
export const crowd = { on: false, frame: 0, cam: new THREE.Vector3(), frustum: _f, counts: { drawn: 0, hidden: 0, slow: 0 } };

// The small parts of a character (brows, lashes, eyes, feathers, bracers: under 16 cm across) are not drawn past 11 m
// on the phone tier: there they are a pixel or two, and each is a draw of its own; the skinned parts are drawn as one
// simplified mesh there (rig.far, made by people.js).
const DETAIL = /brow(?!n)|lash|cornea|feather/i;
export function track(rig) {
  const detail = [];
  rig.root.traverse((o) => {
    if (!o.isMesh || o.name === 'contact_shadow' || o.name === 'far_body' || o.userData.joined) return;
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const sz = g.boundingBox.getSize(_p); const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (Math.max(sz.x, sz.y, sz.z) < 0.16 || DETAIL.test((m && m.name) || '') || DETAIL.test(o.name)) detail.push(o);
  });
  rig.detail = detail; rig.face = faceOf(rig); awayFar(rig);
  items.add(new WeakRef(rig));
}
// What he has put away (acting.js: his own spear while a sword is in his hand) is not on his simplified figure either: it had it, and a spear came out of
// nothing beside him whenever he was drawn simply.  These parts are the last triangles of the figure's list and are left off by its draw range, only
// while this one is drawn: the shape is shared by all who wear the same body
const TAIL = new WeakMap();               // shape -> where each of its loose parts begins (a figure laid over a saddle has the same corners in another order)
function tailOf(geo, loose) {
  let t = TAIL.get(geo); if (t) return t; const I = geo.index, A = I.array, rows = [[], ...loose.map(() => [])];
  for (let i = 0; i < A.length; i += 3) rows[1 + loose.findIndex((r) => A[i] >= r.v0 && A[i] < r.v1)].push(A[i], A[i + 1], A[i + 2]);
  let k = 0; t = rows.map((l) => { const at = k; for (const v of l) A[k++] = v; return at; }).slice(1); I.needsUpdate = true; TAIL.set(geo, t); return t;
}
function awayFar(rig) {
  const mesh = rig.far && rig.far.mesh, loose = mesh && mesh.geometry.userData.loose; if (!loose) return; const parts = rig.far.hide.filter((o) => o.userData.farLoose !== undefined); let cut = null;
  const on = () => { const l = parts.filter((o) => o.userData.away).map((o) => o.userData.farLoose); if (!l.length || !mesh.geometry.index) return; cut = mesh.geometry; cut.setDrawRange(0, tailOf(cut, loose)[Math.min(...l)]); }, off = () => { if (cut) cut.setDrawRange(0, Infinity); cut = null; };
  mesh.onBeforeRender = mesh.onBeforeShadow = on; mesh.onAfterRender = mesh.onAfterShadow = off;
}
// The parts of a face (eyes, their shine, lashes, brows, a moustache: up to seven draws a person) are not drawn while he
// is seen from behind, as the hero nearly always is, and the shine and the lashes not past 4.5 m.  By the draw layers, so
// that whoever shows and hides beards and veils (city_look.js) is not disturbed; by the head, which turns and lies down.
const FACE = /brow(?!n)|lash|cornea|high-poly|moustache|\beye/i, FINE = /lash|cornea/i, FACE_M = 4.5;
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function faceOf(rig) {
  const parts = []; let head = null;
  rig.root.traverse((o) => { if (o.isBone && o.name.replace(/\W/g, '') === 'DEFspine006') head = o; if (!o.isMesh || o.name === 'far_body') return; const m = Array.isArray(o.material) ? o.material[0] : o.material, n = `${o.name} ${(m && m.name) || ''}`; if (FACE.test(n)) o.userData.facePart = true; if (FACE.test(n)) parts.push({ o, fine: FINE.test(n), off: false }); });
  if (!head || !parts.length) return null;
  head.updateWorldMatrix(true, false); rig.root.updateWorldMatrix(true, false);
  // which way of the head's own is forward: that of the body as it was made (+z)
  const ahead = _a.setFromMatrixColumn(rig.root.matrixWorld, 2).normalize().transformDirection(_m.copy(head.matrixWorld).invert()).clone();
  return { head, ahead, parts, back: false, far: false };
}
function setFace(rig, on, cam, tight = false) {
  const f = rig.face; if (!f) return;
  if (!on) { f.back = f.far = false; } else {
    _b.setFromMatrixPosition(f.head.matrixWorld); _a.copy(f.ahead).transformDirection(f.head.matrixWorld); _b.subVectors(cam, _b); const d = _b.length() || 1, dot = _a.dot(_b) / d;
    f.back = dot < (f.back ? -0.25 : -0.35); f.far = tight || d > (f.far ? FACE_M - 0.5 : FACE_M);
  }
  for (const p of f.parts) { const off = f.back || (p.fine && f.far); if (off !== p.off) { p.off = off; p.o.layers.mask = off ? 0 : 1; } }
}
// near: the full character; far: the small parts hidden and the big ones as their simplified version (people.js)
export function setDetail(rig, on) {
  if (rig.detailOn === on) return;
  rig.detailOn = on;
  for (const o of rig.detail || []) o.visible = on && !o.userData.away;
  if (rig.far) { for (const o of rig.far.hide) o.visible = on && !o.userData.away; rig.far.mesh.visible = !on; }      // (away: put away by acting.js, his own spear while he holds a sword; it came back whenever he had been far off)
}

function inScene(o) { for (let p = o; p; p = p.parent) { if (p.isScene) return true; if (!p.visible && p !== o) return false; } return false; }

// how many frames a figure at distance d (m) waits between animation steps (the phone tier's low step: fewer; its
// lite step, doc 18 MO6: fewer again, and past LITE_NEAR metres only the LITE_MAX nearest people in view are drawn)
let LOW = false, LITE = false;
const LITE_NEAR = 20, LITE_MAX = 12;
const every = (d, seen) => (LITE ? (!seen ? 16 : d < 7 ? 1 : d < 16 ? 2 : 6) : LOW ? (!seen ? 12 : d < 9 ? 1 : d < 22 ? 2 : 4) : (!seen ? 8 : d < 14 ? 1 : d < 32 ? 2 : 4));
export function setCrowdStep(level) { LITE = level === 'lite'; LOW = LITE || level === 'low'; crowd.liteCut = Infinity; }
// a man on foot is some four points high at 180 m on a phone's picture: not drawn past it (the people of the school of arms stood in every picture of the west gate, 400 m off, 50,000 triangles)
const SPECK = 180 * 55;          // metres times the lens's angle
const _far = [];                          // distances of the people in view past LITE_NEAR (lite step), reused

// The horses of riders, chariots and foes (player/mount.js makeHorse) on the phone: nothing of one out of view is drawn, and one past HORSE_M m is its lighter
// model (4,100 triangles instead of 11,600): five of them charged at the heaviest step, two of them behind his back
const horses = new Set(), HORSE_M = 12;
// (far, r: from how many metres on, and how big it is: the elephant of the ranks, army_elephants.js)
export function trackHorse(o, far = HORSE_M, r = 2.4) {
  const lods = [[], []]; o.traverse((c) => { if (c.isMesh) lods[/_LOD1(_\d+)?$/.test(c.name) ? 1 : 0].push(c); });
  if (lods[0].length && lods[1].length) horses.add(new WeakRef(Object.assign(o, { horseStep: { lods, now: 0, far, r } })));
}
function setHorse(o, k) { const S = o.horseStep; if (S.now === k) return; S.now = k; for (const j of [0, 1]) for (const c of S.lods[j]) c.visible = j === k; }
function stepHorses(on) {
  for (const w of horses) {
    const o = w.deref(); if (!o) { horses.delete(w); continue; } if (!on) { setHorse(o, 0); continue; } if (!inScene(o)) continue;
    o.getWorldPosition(_p); _s.center.set(_p.x, _p.y + 1.1, _p.z); _s.radius = o.horseStep.r; const d = _p.distanceTo(crowd.cam);
    setHorse(o, !_f.intersectsSphere(_s) ? 2 : o !== crowd.mine && d > o.horseStep.far - (o.horseStep.now === 1 ? 1.5 : 0) ? 1 : 0);
  }
}

// The phone's sun shadow is as sharp as a hand is wide, but it was drawn from the heaviest bodies: 60,000 triangles for the hero, 11,000 for each horse,
// also the horses far outside its small map.  While the map is drawn (look.js, before and after) the simplified body and the light horse stand in for them
const SHADOW_M = 23, swapped = [];
// On the phone only the hero throws a sun shadow; in a scene the two or three persons of the story who stand nearest to the camera do too (a pair in white in the middle of a sunny
// street seemed to float), with their light body in the sun's map only, one piece and 6,000 triangles each, as many as the picture has room for.  Who: chosen when the shot begins, and kept
const SHADE = [3, 14, 6500]; let shade = [], shadeNow = [], castF = -99;          // (how many, within how many metres of the camera, what one weighs)
export function castSimple(on) {
  if (on) castF = crowd.frame;
  if (!on) { for (const [o, visible, cast] of swapped) { o.visible = visible; o.castShadow = cast; } swapped.length = 0; return; }
  if (!crowd.on || crowd.plain || crowd.shadows || swapped.length) return; const put = (o, visible, cast) => { swapped.push([o, o.visible, o.castShadow]); o.visible = visible; o.castShadow = cast; };
  for (const w of horses) {
    const o = w.deref(); if (!o || !inScene(o)) continue; const [heavy, light] = o.horseStep.lods; if (!heavy[0].castShadow && !light[0].castShadow) continue;
    const near = o.getWorldPosition(_p).distanceTo(crowd.cam) < SHADOW_M; for (const c of heavy) put(c, c.visible, false); light.forEach((c, i) => put(c, i === 0 && near || c.visible, i === 0 && near));
  }
  for (const rig of shade) if (rig.root.visible && !rig.bare && inScene(rig.root)) put(rig.far.mesh, true, true);
  for (const w of items) {
    const rig = w.deref(); if (!rig || !rig.isHero || !rig.far || rig.bare || !rig.root.visible || !inScene(rig.root)) continue; const all = [];
    rig.root.traverse((o) => { if (o.isSkinnedMesh && o.castShadow && o.visible && o !== rig.far.mesh) all.push(o); }); if (!all.length && !rig.far.mesh.visible) continue;
    for (const o of all) put(o, o.visible, false); put(rig.far.mesh, true, true);
  }
}

// So many whole people at once while the picture is too heavy: a whole one near the camera has some 48,000 triangles, his simplified body 5,000, and four
// foes round the hero were over the phone's 450,000 alone.  The two nearest stay whole while they are within FULL_M; no more, and none farther (in a brawl in a lane five stood within 5.5 m: 300,000 triangles of people and 40 draws
// of their parts).  Counted is what the picture would weigh with all of them whole, triangles and draws, so that the cut does not end itself; it holds FULL_S s at the least.  In a scene of the story (crowd.scene) as many as the picture has room for: wholeInScene.
// (at the bed of arrows eleven whole men stood round it, 720,000 triangles)
const FULL_M = 4, FULL_S = 3, FULL_KEEP = 0.8, HEAVY = [420000, 445000], WHOLE = 43000, DRAWS = [80, 87], PARTS = 7;      // (FULL_KEEP: who is whole stays it until another is so much nearer)
// Who speaks to him in a talk counts as the nearest, and so does the one who spoke before in the same talk (else the two change their bodies with every line): never a simplified
// face that speaks.  talk = game/acting.js line, n the one who speaks (null: the hero himself)
let talkOf = null, spoke = [];
let lineOf = null, heroSaid = 0;
export function speaks(talk) {
  if (!talk) { talkOf = null; lineOf = null; heroSaid = 0; if (spoke.length) spoke = []; if (doing.length) doing = []; return; }
  if (talk !== lineOf) { lineOf = talk; heroSaid = talk.hero ? 2 : Math.max(0, heroSaid - 1); }          // (the hero's own line, and the one after it)
  if (talk.conv !== talkOf) { talkOf = talk.conv; spoke = []; } const rig = talk.n && talk.n.rig; if (rig && spoke[0] !== rig) spoke = [rig, ...spoke.filter((r) => r !== rig)].slice(0, 2);
}
// who does something of his own in the line that is spoken, or is shown by it (game/big_scenes.js lineActs): whole as long as the line lasts, like the one who speaks
let doing = [];
export function acts(people) { doing = people || []; }
const does = (rig) => doing.some((n) => n && n.rig === rig);
// (the hero too: in a scene he is one of them.  Outside the picture he is not drawn; he was 68,000 triangles behind the camera)
// The budget of a scene's picture on the phone.  When a shot begins, the one who speaks, every great name's face higher than 45 dots of a phone's 390 and the one of them who is largest (from 38 dots on, or where nobody speaks) have their whole
// body, all others get theirs, the largest in the picture first, as long as it stays under PLAN; the rest have the light one.  What the place weighs is taken from the same picture earlier in the talk (recall), and known when the houses behind the walls have gone out of the new one (crowd.wait, town_hidden.js: six pictures, ten at the most; three where nothing goes out).  Then those for whom there is room get theirs too, once a shot and only within a third of a second or twelve pictures after the cut (GROW_MS, GROW_N); nobody ever loses his before the next cut.  Later only who begins to speak gets his, and a face that comes that near.
// Each is taken with what he himself weighs, triangles and pieces (weigh: 30,000 to 100,000, seven to twelve).  Who does something of his own in the line (weeps, falls) counts as three times as large, who has a name and stands in the middle third half as large again
// Whoever stands within NEAR_M of the one who speaks and fills more than a third of the picture's height (TALL, what is seen of him over the bar at the bottom; his head and his chest in it: of a king who sat before the camera only the tip of the crown was seen, and he was whole) is whole from the first picture on, speaker or not, the largest first (who has no name: in his turn, where there is room, as before): a
// great man beside the speaker had a doll's face, for his head was measured from the camera to his feet, 1.5 m away he counted as 2.2.  For them the place counts what it weighs when the houses behind the walls are out
// (v.low, weighed when the town has been looked at, crowd.sure; before that LIKELY, for the houses still in the picture weigh as much as two people; the third one and the next only where there would be room for ten pieces more, or when it is known), up to MOST; where it is known, on the step with everything on, to MORE while the triangles are few (each of them has a shadow besides: three pieces more, and the limits are 99 and 105).  Where it is tight the lashes and the wet of the eyes of those who are silent are left out
const NEAR_M = 4, TALL = 1 / 3, LIKELY = [250000, 71], MOST = [480000, 96], MORE = [400000, 100], TIGHT = 90;
const PLAN = [480000, 96], GROW_MS = 340, GROW_N = 12, FIRST_PART = 38 / 390, FACE_PART = 45 / 390, HEAD = 0.24, FIRST = 14; let came = new WeakMap(), gave = new WeakSet(), sceneWhole = null, sceneNow = [], shotF = 0, planF = -1, sceneF = -9, convOf = null, planned = false, grown = false, lack = [0, 0], shotT = 0, tan = 0.5, rest = null; const lastCam = new THREE.Vector3(), lastDir = new THREE.Vector3(), planCam = new THREE.Vector3(), lastI = [0, 0];
const triOf = (o) => { const g = o.geometry; return g ? (g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0) / 3 : 0; };
function weigh(rig) {
  let t = -triOf(rig.far.mesh), n = -1; for (const o of new Set([...(rig.detail || []), ...rig.far.hide])) if (!o.userData.away && (o.layers.mask || o.userData.coming)) { t += triOf(o); n += Array.isArray(o.material) ? o.material.length : 1; }
  return [t, n];
}
const speaker = () => (!lineOf ? null : lineOf.hero ? 'hero' : lineOf.n && lineOf.n.rig || null);
// has the camera jumped since this was asked last (a cut, not a glide)
const jumped = () => { const cut = crowd.cam.distanceTo(lastCam) > 0.6 || lastDir.dot(_dir) < 0.94; lastCam.copy(crowd.cam); lastDir.copy(_dir); return cut; };
// What the place weighed without its people when the camera stood nearly so before: a talk goes to and fro between the same few pictures.  A picture nobody has seen yet is taken to be a heavy one, so that somebody may become whole when it has been weighed, but nobody light before one's eyes
const views = []; const heldView = (p, d) => { let best = null, b = 1; for (const v of views) { const q = Math.max(v.pos.distanceTo(p) / 2.5, v.dir.angleTo(d) / 0.35); if (q < b) { b = q; best = v; } } return best; };
const recall = () => { const v = heldView(crowd.cam, _dir); return v ? v.rest.slice() : [250000, 84]; };
// (... but for a second large head, from 38 dots on, the middle of what this talk's other pictures weighed is good enough: he stood there with a doll's face until the place was weighed)
const usual = () => (views.length ? [0, 1].map((i) => views.reduce((a, v) => a + v.rest[i], 0) / views.length) : null);
// (the heaviest it was in this shot: the houses that the look had left out come back when the camera glides on.  From an earlier visit a heavier one counts half)
const keepView = (r) => { let v = views.find((x) => x.pos.distanceTo(crowd.cam) < 0.8 && x.dir.angleTo(_dir) < 0.12); if (!v) { v = { pos: new THREE.Vector3(), dir: new THREE.Vector3() }; views.push(v); if (views.length > 24) views.shift(); } v.pos.copy(crowd.cam); v.dir.copy(_dir); const o = v.rest || r, k = v.shot === shotF ? 1 : 0.5; if (crowd.sure) v.low = r.slice(); v.shot = shotF; v.rest = [0, 1].map((i) => Math.max(r[i], r[i] + (o[i] - r[i]) * k)); return v.rest; };
function wholeInScene(I) {
  const L = sceneNow.sort((a, b) => b[0] - a[0]), who = speaker(), says = (x) => (who === 'hero' ? x[1].isHero : x[1] === who), great = (x) => x[1].great || x[1].isHero, part = (x) => HEAD / (2 * x[2] * tan), face = (x) => x[3] && part(x) >= FACE_PART, first = crowd.frame - sceneF > 1; sceneF = crowd.frame;
  let t = Math.max(I.triangles, lastI[0]), n = Math.max(I.calls, lastI[1]); lastI[0] = I.triangles; lastI[1] = I.calls;          // (of two pictures the heavier: the sun's map is drawn in every second one)
  if (jumped() || first || talkOf && talkOf !== convOf) { if (first || talkOf && talkOf !== convOf) views.length = 0; convOf = talkOf; shotF = crowd.frame; planF = shotF + 3; planned = grown = false; lack = [0, 0]; crowd.plan = null; crowd.known = !!heldView(crowd.cam, _dir); shotT = performance.now(); shade = []; gave = new WeakSet(); rest = recall(); }
  // (who has walked out of the picture altogether has the light body, unseen; the exiles' camera goes round them, and two that nobody saw weighed 140,000)
  const out = (x) => x[4] && !says(x); if (sceneWhole) for (const x of L) if (out(x) && sceneWhole.delete(x[1])) { const w = weigh(x[1]); t -= w[0]; n -= w[1]; }
  const since = crowd.frame - shotF, fresh = since < 2 || !sceneWhole, spoken = L.some(says), set = fresh ? new Set(L.filter((x) => !out(x)).filter((x, i) => !i && (!spoken || great(x) && part(x) >= FIRST_PART) || says(x) || face(x) && great(x)).map((x) => x[1])) : sceneWhole;
  const add = (x, most) => { const w = weigh(x[1]); if (t + w[0] > most[0] || n + w[1] > most[1]) return false; t += w[0]; n += w[1]; set.add(x[1]); return true; };
  const room = (x) => { const w = weigh(x[1]); return planned && t + lack[0] + w[0] <= PLAN[0] && n + lack[1] + w[1] <= PLAN[1]; };
  // (those who stand by the speaker: beside, and a third of the picture high)
  const main = L.find(says) || L[0], by = (x) => x[3] && (great(x) || x[1].named) && !out(x) && x[5] >= TALL && x[1].root.getWorldPosition(_b).distanceTo(main[1].root.getWorldPosition(_a)) <= NEAR_M;
  const mates = (whom = () => true) => { const v = heldView(crowd.cam, _dir), known = !!(v && v.low), low = (known ? v.low : LIKELY).slice(), list = L.filter((x) => !set.has(x[1]) && whom(x) && by(x)).sort((a, b) => b[5] - a[5]), got = []; for (const rig of set) { const w = weigh(rig); low[0] += w[0]; low[1] += w[1]; }
    for (const x of list) { const w = weigh(x[1]), a = low[0] + w[0], b = low[1] + w[1], few = known && (LOW || a > MORE[0]) ? MOST[1] : known ? MORE[1] : set.size > 1 ? MOST[1] - 10 : MORE[1] - 1; if (crowd.trace) crowd.trace(x[1], `picture ${since} of the shot, ${known ? 'known' : 'unknown'} place ${low.map(Math.round)} + ${w.map(Math.round)}, at most ${few}`); if (a > MOST[0] || b > few) continue; low[0] = a; low[1] = b; set.add(x[1]); got.push(w); } crowd.tight = low[1] > TIGHT; return got; };
  // (one whose body came into the page only after the shot had begun: nobody has seen him yet, so nobody sees him change.  Two pictures after it: only then he stands or sits as he should, and his head is where it belongs)
  const late = (x) => came.get(x[1]) === crowd.frame - 2; if (since < 2) came = new WeakMap(); else if (!fresh && L.some(late)) for (const w of mates(late)) { t += w[0]; n += w[1]; if (planned && crowd.plan) { crowd.plan[0] += w[0]; crowd.plan[1] += w[1]; } }
  // (whose head is not in the picture holds no place against one who stands by the speaker: a king was chosen while he still stood upright, then he sat down under the edge of the picture, and Karna beside Krishna had a doll's face.  He goes back at once, and nobody sees it)
  if (!fresh && (since <= GROW_N || L.some(late)) && L.some((x) => !set.has(x[1]) && by(x) && (since <= GROW_N || late(x)))) { const hid = L.filter((y) => set.has(y[1]) && !y[5] && !says(y) && y !== main), put = (w, k) => { t += k * w[0]; n += k * w[1]; if (planned && crowd.plan) { crowd.plan[0] += k * w[0]; crowd.plan[1] += k * w[1]; } };
    for (const y of hid) { set.delete(y[1]); gave.add(y[1]); put(weigh(y[1]), -1); } if (hid.length) for (const w of mates(since <= GROW_N ? undefined : late)) put(w, 1); }
  for (const x of L) if (!came.has(x[1])) came.set(x[1], since < 2 ? -9 : crowd.frame); if (crowd.trace) { crowd.list = L; crowd.whole = set; crowd.since = since; crowd.grown = grown; if (since < 14) for (const x of L) if (!set.has(x[1])) crowd.trace(x[1], `${since}: d ${x[2].toFixed(1)} part ${Math.round(part(x) * 390)} head ${x[3]} beside ${x[4]} seen ${x[5].toFixed(2)}${fresh ? ' fresh' : ''}${planned ? ' planned' : ''}${grown ? ' grown' : ''} wait ${!!crowd.wait} sure ${!!crowd.sure}`); }          // (for the tests: test_scene_lines.mjs WHO=1)
  if (fresh) mates(); if (fresh && rest) { [t, n] = rest; for (const rig of set) { const w = weigh(rig); t += w[0]; n += w[1]; } const u = !heldView(crowd.cam, _dir) && usual(), most = u ? [PLAN[0] + rest[0] - u[0], PLAN[1] + rest[1] - u[1]] : PLAN; for (const x of L) if (!set.has(x[1]) && !out(x) && !add(x, x[3] && great(x) && part(x) >= FIRST_PART ? most : PLAN)) break; }          // (until this shot is weighed)
  // (who has no great name, the smith, a neighbour, gets his whole body only where there is room, however near he is)
  for (const x of L) if (!set.has(x[1])) { if (says(x) || face(x) && (x[5] || !gave.has(x[1])) && (great(x) || room(x))) { const w = weigh(x[1]); t += w[0]; n += w[1]; set.add(x[1]); if (planned) { crowd.plan[0] += w[0]; crowd.plan[1] += w[1]; } } }
  // (again: the houses behind the walls have just gone out of the picture, town_hidden.js; or the camera has glided on, or a second has gone: the place is weighed anew, for the next time it is seen)
  if (planned && planF < crowd.frame && (crowd.again || crowd.cam.distanceTo(planCam) > 3 || crowd.frame - planF > 30)) { planF = crowd.frame + 2; planCam.copy(crowd.cam); }
  if (!planned && crowd.frame >= planF ? !(crowd.wait && since < 10) : planned && crowd.frame === planF) {
    rest = [t, n]; for (const x of L) if (set.has(x[1])) { const w = weigh(x[1]); rest[0] -= w[0]; rest[1] -= w[1]; }
    const kept = keepView(rest); lack = [kept[0] - rest[0], kept[1] - rest[1]]; t += lack[0]; n += lack[1]; rest = kept;
    if (!grown && since <= GROW_N) for (const w of mates()) { t += w[0]; n += w[1]; }
    // (the simple shadows after them: three of them had been counted before the last whole body, and the picture was 497,000)
    if (since < 2 * FIRST && crowd.frame - castF < 5) for (const [, rig] of shadeNow.sort((a, b) => a[0] - b[0])) if (shade.length < SHADE[0] && !shade.includes(rig) && t - lack[0] + SHADE[2] <= PLAN[0] && n - lack[1] < PLAN[1]) { shade.push(rig); t += SHADE[2]; n++; }
    if (!grown && (since <= GROW_N || performance.now() - shotT < GROW_MS) && t <= PLAN[0] && n <= PLAN[1]) for (const x of L) if (!set.has(x[1]) && !out(x) && !gave.has(x[1])) { if (!add(x, PLAN)) break; grown = true; }
    if (!planned) { crowd.plan = [t, n]; crowd.knew = !!crowd.sure; } planned = true; planCam.copy(crowd.cam);
  }
  return set;
}
const _near = []; let fullCut = Infinity, heavySince = -1e9;
function fullOf() {
  const I = crowd.info, now = performance.now() / 1000; if (!I || (crowd.staged && !crowd.scene) || crowd.plain) { crowd.heavy = false; fullCut = Infinity; _near.length = 0; crowd.simple = 0; sceneWhole = null; sceneNow = []; shade = []; shadeNow = []; return; }
  const all = I.triangles + (crowd.simple || 0) * WHOLE, draws = (I.calls || 0) + (crowd.simple || 0) * PARTS;
  if (all > HEAVY[1] || draws > DRAWS[1] || crowd.force) { crowd.heavy = true; heavySince = now; } else if (crowd.heavy && all < HEAVY[0] && draws < DRAWS[0] && now - heavySince > FULL_S) crowd.heavy = false;
  fullCut = Infinity; if (crowd.heavy) { _near.sort((a, b) => a - b); fullCut = _near[2] < FULL_M ? Math.min(_near[1] + 0.15, _near[2]) : FULL_M; }
  sceneWhole = crowd.scene ? wholeInScene(I) : null; if (sceneWhole) fullCut = Infinity;
  if (crowd.force === 'all') { fullCut = 0; sceneWhole = null; } _near.length = 0; crowd.simple = 0; sceneNow = []; shadeNow = [];
}

// The soft patches under the feet are one draw together: each was a draw of its own, up to ten in a fight.  They stay where they hang (they give the
// place), on no layer, and one list of them is drawn.  (Those of the city's people are in its own list: game/city_draw.js.)
const FEET = 64; let feet = null;
export function drawFeet(scene) {
  const on = crowd.on && !crowd.plain; let n = 0;
  for (const w of items) {
    const rig = w.deref(), c = rig && rig.contact; if (!c || c.userData.city) continue; if (!on) { if (c.userData.listed) { c.userData.listed = false; c.layers.mask = 1; } continue; }
    let up = c, shown = !rig.bare; while (up && !up.isScene) { if (!up.visible) shown = false; up = up.parent; } if (up !== scene) { if (c.userData.listed) { c.userData.listed = false; c.layers.mask = 1; } continue; }
    if (!feet) { feet = new THREE.InstancedMesh(c.geometry.clone(), c.material.clone(), FEET); feet.name = 'feet_patches'; feet.frustumCulled = false; feet.renderOrder = c.renderOrder; feet.raycast = () => {}; feet.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    const room = n < FEET; c.userData.listed = room; c.layers.mask = room ? 0 : 1; if (room && shown) feet.setMatrixAt(n++, c.matrixWorld);
  }
  if (!feet) return; if (feet.parent !== scene) { scene.add(feet); feet.updateMatrixWorld(true); } feet.count = n; feet.visible = n > 0; feet.instanceMatrix.needsUpdate = n > 0;
}

// After warmup.js hold: a body whose shaders are not made yet is left out of the picture for some frames.  Who changes his body in that moment keeps the one he had until the other is
// ready (he was gone, and only the shadow and the soft patch lay on the ground), and who has none yet has no shadow and no patch either.  holding: does anything wait now
let waited = false;
export function bodiesReady(holding) {
  if (!holding && !waited) return; waited = false;
  for (const w of items) {
    const rig = w.deref(); if (!rig || !rig.far || !rig.root.visible && !rig.keeps) continue;
    const whole = rig.detailOn !== false, mine = whole ? [...rig.far.hide, ...(rig.detail || [])] : [rig.far.mesh], wait = !!holding && mine.some((o) => o.userData.coming), had = rig.stood !== undefined && rig.stood !== whole;
    if (wait) waited = true; else rig.stood = whole;
    const keep = wait && had; if (keep || rig.keeps === whole) { if (whole) rig.far.mesh.visible = keep; else for (const o of [...rig.far.hide, ...(rig.detail || [])]) o.visible = keep && !o.userData.away; }
    // (a whole body is shown when all of it is there, or not at all: one stood before the camera with glowing eyes, for his brows were still being made.  Whoever has stood there whole stays)
    const leave = whole && wait && (had || rig.stood === undefined && mine.some((o) => o.userData.coming && o.userData.facePart)); for (const o of leave || rig.left ? mine : []) if (leave ? o.visible : o.userData.left) { o.visible = !leave && whole && !o.userData.away; o.userData.left = leave; } rig.left = leave;
    rig.keeps = keep ? whole : undefined; rig.bare = wait && !had;
  }
}

// Can he be in the next picture, and who has just come to stand beside him?  A body is left out of the picture until its shaders are made (warmup.js hold), and a scene that puts its people
// down and begins at once began with an empty place: the queen was not in the first picture of her own question.  The scene waits for them (mission.js waits), WAIT_MS after the body is
// read in at the most; two pictures at the least, for only then it is known what is missing
const WAIT_MS = 500, WAIT_N = 10, LOOK_MS = 70, unready = (n) => { let c = false; if (n.obj) n.obj.traverse((o) => { if (o.userData.coming) c = true; }); return c; };
// ... and in the same half second, or ten pictures where a picture takes longer than a twentieth of a second, for the whole body of the one who speaks first (since: when the scene was called for; it begins at once when he is ready): warmup.js makes it ahead while he still stands there with the light one
export function wholeSoon(n, since, now = performance.now()) { const rig = n.rig; if (!rig || !rig.far || !crowd.on) return true; if (rig.soon !== 'first') rig.soon = since >= 0 ? 'first' : 'next'; if (since >= 0 && rig.soonOf !== since) { rig.soonOf = since; rig.soonF = crowd.frame; } return !!rig.made || since < 0 || now - Math.max(since, n.loadedAt ?? -1e9) >= WAIT_MS && crowd.frame - rig.soonF >= WAIT_N; }
export function firstShown(n, all = [], now = performance.now()) {
  for (const x of [n, ...all]) { if (!x.loaded || x.gone || x !== n && (!x.pos || !n.pos || Math.hypot(x.pos.x - n.pos.x, x.pos.z - n.pos.z) > 6)) continue; const t = now - (x.loadedAt ?? -1e9); if (t < WAIT_MS && (t < LOOK_MS || unready(x))) return false; }
  return true;
}

// shadows: the metres within which a person throws a sun shadow (the low tier of slow computers); without it only the hero
export function setCrowdPhone(on, shadows = 0) {
  crowd.on = on; crowd.shadows = shadows; if (!on) stepHorses(false);
  for (const w of items) {
    const rig = w.deref(); if (!rig) { items.delete(w); continue; }
    rig.root.visible = true; rig.root.matrixWorldAutoUpdate = true; rig.lod = null; rig.cast = null; setCast(rig, on ? !!rig.isHero : true); setDetail(rig, true); setFace(rig, false);
    if (rig.contact) rig.contact.visible = true;
  }
}
function setCast(rig, cast) {
  if (rig.cast === cast) return;
  rig.cast = cast;
  rig.root.traverse((o) => { if (o.isMesh && o.name !== 'contact_shadow' && (o.name !== 'far_body' || crowd.shadows)) o.castShadow = cast && !(crowd.on && (/^beard_shell/.test(o.name) || (rig.detail || []).includes(o))); });      // (the beard's shell of hair falls inside the head's own shadow)
}

// Somebody stands right before the lens (a walker steps between the camera and the hero): a hand or a back filled a quarter
// of the picture.  He is not drawn while he is that near.  Not in a staged shot (crowd.staged: a talk's close-up, the
// opening), where the camera is meant to be near a face; through the hero's own eyes (crowd.eyes) only who stands in him;
// never the hero.  He goes on moving and fighting as before.
// The same for one who stands in the line from the camera to the hero (a companion at his back in a fight: his long spear cut
// the hero in two), up to 62 % of the way.  Never a foe or a fallen one (crowd.keep, main.js), nor while the hero rides or
// drives (crowd.between: his passengers stand there).  While he aims a bow or shoots at a mark (crowd.aims) the line is wider and longer: a
// spectator's back a step beside it covered a third of the picture.
const LENS_M = 0.95, LENS_EYES_M = 0.35, LENS_BACK = 1.2, LINE = { to: 0.62, side: 0.65, back: 1.3 }, AIM = { to: 0.8, side: 1.1, back: 1.2 };
const _h = new THREE.Vector3();
function inLine(rig, p, cam) {
  if (!crowd.between || SIGHT.value.w < 0.5 || crowd.eyes) return false;
  const L = crowd.aims ? AIM : LINE, hx = _h.x - cam.x, hz = _h.z - cam.z, l2 = hx * hx + hz * hz; if (l2 < 1) return false;
  const k = rig.lens ? L.back : 1, x = p.x - cam.x, z = p.z - cam.z, t = (x * hx + z * hz) / l2; if (t < 0 || t > L.to * (rig.lens ? 1.08 : 1)) return false;
  if (Math.hypot(x - hx * t, z - hz * t) > L.side * k) return false;
  return cam.y + (_h.y - cam.y) * t < p.y + (rig.footY || 0) + (rig.height || 1.8) + 0.5 && !(crowd.keep && crowd.keep(rig));
}
function atLens(rig, p, cam) {
  const foot = p.y + (rig.footY || 0), y = cam.y - foot;
  rig.lens = !rig.isHero && !crowd.staged && (y > -0.2 && y < (rig.height || 1.8) + 0.7 && Math.hypot(p.x - cam.x, p.z - cam.z) < (crowd.eyes ? LENS_EYES_M : LENS_M) * (rig.lens ? LENS_BACK : 1) || inLine(rig, p, cam));
  return rig.lens;
}

// is this head in the picture, or cut by its edge?  (Who stands beside the camera with no more than an elbow in it, or nothing at all, is large by his distance and took the room of those who are seen)
const headIn = (x, y, z, camera) => { const q = _head.set(x, y, z).project(camera); return q.z < 1 && Math.abs(q.x) < 1.04 && Math.abs(q.y) < 1.12; }, _head = new THREE.Vector3();
// does he stand beside the picture or behind the camera with all he has, his arms and his weapon too?
const beside = (p, camera) => { const q = _head.copy(p).applyMatrix4(camera.matrixWorldInverse); return -q.z < -0.5 || Math.abs(q.x) - 1 > Math.max(0, -q.z) * tan * (camera.aspect || 1); };
// how much of the picture's height he fills, with what is seen of him (0: his head is not in it; a little less than nothing: his head, but not his chest)
const tallIn = (p, foot, h, camera) => {
  let q = _head.copy(p).project(camera); if (!(q.z < 1 && Math.abs(q.x) < 1 && q.y < 1 && q.y > BAR)) return 0; q = _head.set(p.x, p.y - h * 0.22, p.z).project(camera); if (q.y < BAR) return -0.01;
  const top = _head.set(p.x, p.y + h * 0.1, p.z).project(camera).y; q = _head.set(p.x, foot, p.z).project(camera); return (Math.min(1, top) - (q.z < 1 ? Math.max(BAR, q.y) : BAR)) / 2;
}, BAR = -0.8;
// where his head is: who sits or lies has it lower.  (Of the bone, if it stands where he stands: nobody moves the bones of who is not drawn)
const headAt = (rig, p, h) => { const b = rig.face && rig.face.head, y = p.y + (rig.footY || 0); if (b) { _hd.setFromMatrixPosition(b.matrixWorld); _hd.y += h * 0.04; if (Math.hypot(_hd.x - p.x, _hd.z - p.z) < 1.1 && _hd.y > y - 0.3 && _hd.y < y + h * 1.1) return _hd; } return _hd.set(p.x, y + h * 0.9, p.z); }, _hd = new THREE.Vector3();
// in the picture's middle third, from side to side
const middle = (rig, camera) => Math.abs(_s.center.clone().project(camera).x) < 0.36;
// has the camera jumped since the people were looked at?  Then they are looked at once more before the picture is made: who had stood beside the old picture was missing in the first one of the new shot
const _dir = new THREE.Vector3(), _at = new THREE.Vector3();
export function cameraCut(camera) { camera.updateMatrixWorld(); return crowd.on && (camera.getWorldPosition(_at).distanceTo(crowd.cam) > 0.6 || camera.getWorldDirection(_at).dot(_dir) < 0.94); }
export function updateCrowd(camera) {
  crowd.frame++;
  camera.updateMatrixWorld();
  _h.set(SIGHT.value.x, SIGHT.value.y, SIGHT.value.z).applyMatrix4(camera.matrixWorld);      // the hero's head
  if (!crowd.on) {
    camera.getWorldPosition(crowd.cam);
    for (const w of items) {
      const rig = w.deref(); if (!rig) { items.delete(w); continue; }
      const was = !!rig.lens; if (!was && (!rig.root.visible || !inScene(rig.root))) continue;      // (hidden by someone else: left alone)
      rig.root.getWorldPosition(_p); if (atLens(rig, _p, crowd.cam) !== was) rig.root.visible = was;
    }
    return;
  }
  _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  camera.getWorldPosition(crowd.cam); camera.getWorldDirection(_dir); tan = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1);
  fullOf(); stepHorses(!!crowd.info && !crowd.plain); const c = crowd.counts; c.drawn = c.hidden = c.slow = 0; c.capped = 0; c.lens = 0;
  // the lite step: the distance within which the LITE_MAX nearest people in view past LITE_NEAR are (last frame's
  // people, a frame late: cheap, and nobody pops for more than a frame)
  const cut = LITE && crowd.liteCut ? crowd.liteCut : Infinity;
  if (LITE) _far.length = 0;
  for (const w of items) {
    const rig = w.deref(); if (!rig) { items.delete(w); continue; }
    const root = rig.root;
    if (!inScene(root)) continue;
    root.matrixWorldAutoUpdate = true; root.getWorldPosition(_p);       // (left off below on its frames off)
    const h = rig.height || 1.8;
    _s.center.set(_p.x, _p.y + (rig.footY || 0) + h * 0.5, _p.z); _s.radius = h * 0.75 + 0.4;
    let seen = rig.isHero && !crowd.scene || _f.intersectsSphere(_s);
    const d = _p.distanceTo(crowd.cam);
    if (seen && !rig.isHero && !rig.mounted && !rig.named && d * camera.fov > SPECK && !spoke.includes(rig) && !does(rig)) seen = false;
    if (LITE && seen && !rig.isHero && d > LITE_NEAR) { _far.push(d); if (d > cut) { seen = false; c.capped++; } }
    const lens = atLens(rig, _p, crowd.cam); if (seen && lens) c.lens++;
    root.visible = seen && !lens;
    const k = rig.isHero ? 1 : every(d, seen);
    const L = rig.lod || (rig.lod = { k: 1, wait: Math.floor(Math.random() * 4) });
    L.k = k; L.frame = crowd.frame;
    L.wait = (L.wait + 1) % k; L.skipped = L.wait !== 0;
    // its few hundred bones and parts are not walked on the frames it is not posed (nor while it is not drawn): it
    // stands as it was posed, and one that walks moves on at its animation's pace
    root.matrixWorldAutoUpdate = rig.isHero || seen && (!L.skipped || !!rig.mounted);      // (a rider goes with his horse, which moves in every frame: he was drawn beside it)
    setCast(rig, !!rig.isHero || (crowd.shadows > 0 && seen && d < crowd.shadows + (rig.cast ? 2 : 0)));
    const act = crowd.scene && does(rig), near = LITE ? 6.5 : LOW ? 8 : 11.5, all = act || crowd.scene && (spoke.includes(rig) || sceneWhole && sceneWhole.has(rig)) ? near * 1.75 : near, plain = rig.plain && rig.far;      // (plain: always the simple body, passengers in the hero's boat, boat.js)
    const inIt = !rig.isHero || crowd.scene && !!rig.far, says = (rig.isHero ? inIt && heroSaid > 0 : spoke.includes(rig)) && crowd.force !== 'all', whole = sceneWhole && inIt ? (sceneWhole.has(rig) ? Infinity : 0) : says ? Infinity : fullCut;
    setDetail(rig, rig.isHero && !(sceneWhole && inIt) || !plain && d < (rig.detailOn === false ? Math.min(all - 1.5, whole) : Math.min(all, whole + FULL_KEEP)));
    if (seen && !lens && inIt && !plain && rig.far && d < all) { if (!rig.isHero) _near.push(says ? -1 : rig.detailOn === false ? d : d - FULL_KEEP); if (d < all - 1.5 && rig.detailOn === false) crowd.simple++; if (crowd.scene && (rig.detailOn !== false || d < all - 1.5)) { const q = headAt(rig, _p, h), head = headIn(_p.x, _p.y + (rig.footY || 0) + h * 0.9, _p.z, camera); sceneNow.push([h / d * (act ? 3 : !head ? 0.2 : (rig.named || rig.isHero) && middle(rig, camera) ? 1.5 : 1), rig, d, head, beside(_p, camera), tallIn(q, _p.y + (rig.footY || 0), h, camera)]); } }
    if (seen && !lens && crowd.scene && rig.named && !rig.isHero && rig.far && d < SHADE[1]) shadeNow.push([d, rig]);
    if (seen && rig.detailOn !== false) setFace(rig, true, crowd.cam, !!sceneWhole && crowd.tight && !says);
    // the soft patch under the feet: a few pixels past 26 m, a draw saved for each one farther away
    if (rig.contact) rig.contact.visible = rig.isHero || d < 26;
    if (seen) c.drawn++; else c.hidden++;
    if (k > 1) c.slow++;
  }
  if (LITE) { if (_far.length > LITE_MAX) { _far.sort((a, b) => a - b); crowd.liteCut = _far[LITE_MAX - 1] + 0.01; } else crowd.liteCut = Infinity; }
}

// true: this frame the rig is not animated (pose() returns at once; the next step makes up the time, up to 0.25 s)
export function skip(rig) {
  return crowd.on && !!rig.lod && rig.lod.frame === crowd.frame && rig.lod.skipped;
}

// for an animal at scene point p (radius r): is it in view, and how many frames between its steps
const _view = { seen: true, k: 1 };
export function animalView(p, r = 1.6) {
  if (!crowd.on) { _view.seen = true; _view.k = 1; return _view; }
  _s.center.copy(p); _s.center.y += r * 0.5; _s.radius = r;
  _view.seen = _f.intersectsSphere(_s); _view.k = every(p.distanceTo(crowd.cam), _view.seen);
  return _view;
}
