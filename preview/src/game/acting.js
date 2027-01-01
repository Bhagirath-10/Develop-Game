// Every mission person does what the scene says (the owner, Dec 22: "all characters need to perform those actions
// accordingly, properly and perfectly").  After game.updateNpcs has moved and animated the mission's people, each one
// is given his act for this moment, in this order:
//   1. a "perform" of the mission file (both runtimes: { do: perform, id, act, target, loop, seconds }), or a line's
//      own "anim";
//   2. his task: fight_player (a weapon in his hand, the guard, the blow when it lands), flee (arms over his head),
//      sit, sleep (lying), pray_at_fire (sitting at a small fire), work (his trade), stand_guard (spear upright),
//      train_archery (the bow drawn, held and loosed);
//   3. the talk: the speaker gestures by his line (acting_rules.lineAct: a stage direction, "Look!", "Take it",
//      "Come", else his mood), the listeners and those near by turn to the speaker and nod; a scripted line's speaker
//      looks at the player (lookUntil);
//   4. his part (acting_rules.roleOf, from the spawn's model): an animal's own model in place of a body (a horse, a
//      cow, a bullock, a dog ...), a horse under a rider, a chariot under a warrior or a driver, a child's size, and
//      his act when nothing else is asked of him: a mourner weeps, a guard holds his spear, a drummer drums, a smith
//      hammers, an archer holds his bow, a captive kneels bound, a wounded man clutches his side, the dead lie.
// The acts themselves are acting_acts.js (clip + pose + ground + props), the props acting_props.js.  Phone first: a
// person not posed this frame (src/render/crowd.js) is left alone; horses and chariots under people are capped.
import { seatAt, seatOn } from './crown.js';
import { dogArrows } from './dog_arrows.js';
import { boarLook } from './boar_look.js';          // the wild boar out of the calf's body
import * as THREE from 'three';
import { setClip, turnHead } from '../people.js';
import { applyPose, track, skipped, MOVES } from './player/body.js';
import { ACTS, DROP } from './acting_acts.js';
import { roleOf, taskAct, lineAct, listenAct, crowdAct, stageWords, underWay, ACT_IDS } from './acting_rules.js';
import { makeProp } from './acting_props.js';
import { holdMesh } from '../render/held.js';
import { poseHands } from './acting_hands.js';
import { loadHorse, makeHorse, animateHorse, CHARIOT } from './player/mount.js';
import { isWhite, whiteCar } from './white_coat.js';
import { saddleOf, sitOn, sitHeight, wearRiding, swayRiding } from './player/riding.js';
import { bolt, falling, rightOf } from './player/loose.js';
import { propLook } from './prop_looks.js';
import { Herd, makeGharial, sweep, swimsAt } from './acting_animals.js';
import { cast } from './cast.js';
import { LIES_ON_ARROWS, BED_Y, layOn, bedLine } from './arrow_bed.js';
import { RQ } from '../render/quality.js'; import { patchUnder } from '../render/ground_shade.js';

const BARE = /_unarmed$/;          // ("townsman_unarmed" in a mission file: Kshema has lost his spear at dice, and stood there with it)
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _a = V(), _b = V(), _c = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _oq = new THREE.Quaternion();
const AX = { r: V(), u: V(), f: V() };
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const CHILD = 0.72;                          // a child's size against the grown body he is played by
const INFANT = 0.66;                         // a small one of two years, against the smallest child there is
const WALK_CLIPS = new Set(['carry']);       // clips that also walk (the others stop while he walks)
const LISTEN_R = 9;
const ASIDE = [[0.8, -0.25, 0.5], [0, 1, 0.3]];       // a blade held away from the face: to his right, a little forward and down
const UPRIGHT = [[0, 1, 0], [0, 0, 1]];
// how far apart two people stand for an act done together (m, body centre to body centre): a talk at arm's length, a
// thing handed over at a reach; the acts of touch (an embrace, touching the feet, a hold) are marked n.contact so
// the separation of bodies (ui10/solid) leaves them be.  near: closer than this they step apart
export const SPACING = { talk: [1.2, 0.95], listen: [1.2, 0.95], give: [0.8, 0.62], receive: [0.8, 0.62], bless: [0.9, 0.7], namaste: [1.3, 1.0], bow_head: [1.2, 0.9],
  point: [1.2, 0.95], stern: [1.2, 0.95], angry: [1.1, 0.9], embrace: [0.42, 0], touch_feet: [0.6, 0], held: [1.12, 0] };
export const CONTACT = new Set(['embrace', 'touch_feet', 'held']);
// what a man on a horse or in a chariot can do there (else he rides or drives)
const ARMS = new Set(['sword', 'spear', 'mace', 'bow', 'shield']);
const MOUNT_ACTS = new Set(['end_scold', 'fight', 'hold_bow', 'aim_bow', 'shoot_bow', 'talk', 'point', 'beckon', 'stop', 'angry', 'stern', 'urgent', 'proud', 'vow', 'drive', 'ride', 'hold_torch', 'conch', 'cheer', 'proclaim', 'sad']);                          // those this near the speaker turn to him

// who drives whom, where the driver is a person of the mission (model `charioteer`)
const DRIVES = { npc_krishna: 'npc_arjuna', npc_uttara: 'npc_arjuna' };
export class Acting {
  constructor(g) {
    this.g = g;
    this.performs = new Map();               // entity id -> { act, target, loop, left (game s) }
    this.line = null;                        // { n | null, hero, act, left (game s), conv, kind, line, listen, speakers }
    this.phone = !!RQ.phone; this.caps = { horse: RQ.phone ? 2 : 6, chariot: RQ.phone ? 2 : 3 };
    this.mounted = { horse: new Set(), chariot: new Set() }; this.loose = [];
    this.counts = { performs: 0, lines: 0, gestures: {}, acts: {}, animals: 0, horses: 0, chariots: 0, props: 0 };
    this.log = [];
    const b = g.bus;
    b.on('DialogueLine', (e) => this.onLine(e));
    b.on('DialogueFinished', () => this.endLine());
    b.on('MissionEnded', () => { this.performs.clear(); this.endLine(); });
    b.on('MissionRetry', () => { this.performs.clear(); this.endLine(); this.dropLoose(true); });
    b.on('MissionStarted', () => this.dropLoose(true));
  }

  // ---------------------------------------------------------------- the mission file's "perform"
  // id: an entity id; act: an act of acting_rules ACT_IDS; args: { target, loop, seconds }
  perform(id, act, args = {}) {
    if (!ACT_IDS.includes(act)) { this.g.hub.log(`perform: no act '${act}'`); return false; }
    const loop = args.loop !== undefined ? !!args.loop : !args.seconds;
    this.performs.set(id, { act, target: args.target || null, loop, left: loop ? Infinity : (args.seconds || 3), t: 0 });
    this.counts.performs++; this.log.push(`perform ${id} ${act}`); if (this.log.length > 60) this.log.shift();
    const n = this.g.npcs.get(id); if (n && n.act) n.act.t = 0;
    return true;
  }
  stop(id) { this.performs.delete(id); }

  // ---------------------------------------------------------------- the talk
  conv(id) { return (this.g.def.dialogue || []).find((d) => d.id === id); }
  onLine(e) {
    bedLine(this.g, e); const g = this.g; const conv = this.conv(e.conversation); const line = conv && conv.lines[e.index];
    if (!line) return;
    const act = lineAct(line);
    const hero = e.speaker === 'hero' || e.speaker === g.hub.world.heroId || e.speaker === (g.c.hero && g.c.hero.c && g.c.hero.c.id);
    const n = hero || e.speaker === 'narrator' ? null : g.npcByMission(e.speaker);
    const words = (line.text && line.text.en ? line.text.en : '').split(/\s+/).length;
    const secs = Math.max(2, Math.min(8, 1.5 + 0.3 * words));
    // (the line ends with the next line or the talk's end; else after its own time, in game time)
    this.line = { n, hero, act, left: secs + 2, conv: conv.id, kind: conv.kind, line, listen: listenAct(line), speakers: new Set(conv.lines.map((l) => l.speaker)) };
    this.counts.lines++; this.counts.gestures[act] = (this.counts.gestures[act] || 0) + 1;
    // the hero's own gesture (a held pose for the line)
    const hc = g.c.heroControls;
    if (hero && hc && hc.heroGesture && MOVES['act_' + act] && act !== 'idle') hc.heroGesture('act_' + act, Math.min(3, secs));
    // a scripted line spoken to the player: the speaker looks at him
    if (n && conv.kind !== 'cutscene') n.lookUntil = performance.now() + secs * 1000;
  }
  endLine() { this.line = null; }
  // one of a crowd: what they do was read once from the stage that brought them (acting_rules.js crowdAct).  Those who only look
  // on say a word to each other now and then, each in his own time
  crowd(n) {
    if (!n.crowdAct) { const c = this.g.runner && this.g.runner.ctx, e = c && c.cleanup.find((x) => x.entityId === n.id), a = (e && e.spawnAction) || {}; n.crowdAct = crowdAct(`${n.model} ${n.localId || ''} ${a.location || ''}`, stageWords(c && c.def, c && c.stageId)); n.crowdT = Math.random() * 9; }
    if (n.crowdAct !== 'idle') return n.crowdAct; const t = (this.g.simT + n.crowdT) % 9; return t < 2.4 ? 'talk' : 'idle';
  }
  // what a crowd looks at: who lies or stands in the middle of it, else the place of the goal
  middle(n) {
    if (n.midT > this.g.simT) return n.mid; n.midT = this.g.simT + 1.5; const g = this.g; let best = null, bd = 14;
    for (const m of g.npcs.values()) { if (m === n || m.gone || (m.role && m.role.crowd) || (m.speed > 1 && !m.down)) continue; const d = Math.hypot(m.pos.x - n.pos.x, m.pos.z - n.pos.z) - (m.role && m.role.act === 'lie' ? 8 : 0); if (d < bd) { bd = d; best = m.pos; } }
    if (!best) { const o = g.runner && g.runner.tracker.active.find((x) => x.state === 'active' && x.def.location), km = o && g.location(o.def.location), p = km && g.kmToF0(km); if (p && Math.hypot(p.x - n.pos.x, p.z - n.pos.z) < 60) best = p; }
    return (n.mid = best && Math.hypot(best.x - n.pos.x, best.z - n.pos.z) > 1 ? best : null);
  }
  // where the speaker is (F0), or null
  speakerPos() {
    const L = this.line; if (!L || L.left <= 0) return null;
    if (L.hero) return this.g.heroF0();
    return L.n && !L.n.gone ? L.n.pos : null;
  }

  // ---------------------------------------------------------------- every logic step, after updateNpcs
  update(dt) {
    const g = this.g;
    if (this.line && (this.line.left -= dt) <= 0) this.line = null;
    for (const pf of this.performs.values()) if (!pf.loop) pf.left -= dt;
    if (this.loose.length) { for (const h of this.loose) this.stepLoose(h, dt); this.dropLoose(false); }
    sweep();
    const sp = this.speakerPos(); const hero = g.heroF0();
    for (const n of g.npcs.values()) {
      if (n.gone || !n.loaded || !n.rig) continue;
      const role = n.role || (n.role = roleOf(n.model, n.localId, n.npcId));
      if (!n.act) this.setup(n, role);
      if (n.animalObj) { this.animal(n, dt); continue; }
      const fell = n.dead || (n.down && !n.fled);          // (who got away counts as beaten, and runs or rides on)
      const foeRides = n.tac && n.tac.mounted;                     // (the horse of the fight, player/tactics.js: he has one, not two)
      if (foeRides && n.horse) this.endHorse(n);
      if (fell && (foeRides || (n.mountObj && (n.horse || role.mount === 'elephant')))) this.unseat(n);
      if (n.mountObj && role.mount === 'elephant') this.onElephant(n, dt);
      if (n.mountObj && role.aboard) this.onCar(n);
      if (n.drives) this.withLord(n);
      if (n.fall && (!fell || !falling(n.fall, n.obj, dt))) n.fall = null;
      if (fell || (n.ai && !n.inBoat && !n.onCart && !n.lies) || n.heldDown || n.raceCar || n.borne) { this.release(n); continue; }
      const a = n.act; a.t += dt;
      // what he does now
      const pf = this.performs.get(n.id) || (n.localId && this.performs.get(n.localId)) || (n.npcId && this.performs.get(n.npcId));
      if (pf && !pf.loop && pf.left <= 0) { for (const k of [n.id, n.localId, n.npcId]) if (this.performs.get(k) === pf) this.performs.delete(k); }
      a.pf = pf && (pf.loop || pf.left > 0) && !(LIES_ON_ARROWS.test(n.model || '') && !(ACTS[pf.act] || {}).ground) ? pf : null;          // (what he was told to do on his car does not raise him from the arrows)
      const moving = n.speed > 0.05;
      // his own act now: a perform, a fight or a flight, his task, his part
      let want, why;
      if (a.pf) { want = pf.act; why = 'perform'; }
      else if (n.fright) { want = n.fright.mode === 'back' ? 'idle' : moving ? 'flee' : 'cower'; why = 'fright'; }      // (on his way back he does no work in the street)
      else if (n.task && taskAct(n.task, role)) { want = taskAct(n.task, role); why = 'task'; }
      else { want = role.crowd ? this.crowd(n) : role.act; why = 'role'; if (ACTS[want] && ACTS[want].ground && underWay(n, want, !!(g.sys && g.sys.aboard && g.sys.aboard.on.has(n)))) want = 'idle'; }
      // who shoots at the range lowers his bow while he looks round or turns to a speaker: no drawn bow in anybody's face
      if (want === 'shoot_bow' && why === 'task' && n.model === 'prince' && g.rangeDir && (n.headTurn || Math.abs(wrap(Math.atan2(g.rangeDir.x, g.rangeDir.z) - n.yaw)) > 0.3)) want = 'hold_bow';
      if (want === 'spear_guard' && n.tac && n.tac.blade && n.tac.K.weapon !== 'spear') want = 'hold_weapon';      // (on guard after a fight: he has a sword, no spear to lean on)
      // the speaker's gesture for his line, unless he kneels, sits or lies there (then the gesture is laid over it)
      const L = this.line; const speaking = !!(L && L.n === n);
      if (speaking && why !== 'perform' && n.task !== 'fight_player' && n.task !== 'flee' && !(ACTS[want] && ACTS[want].ground)) {
        want = role.mount && !MOUNT_ACTS.has(L.act) ? 'talk' : L.act; why = 'line';
      }
      if (role.mount === 'elephant' && n.mountObj && (n.elephant || n.rideOn)) { want = 'sit'; why = 'task'; }            // on the pad, cross-legged, whatever he says (until his elephant is in he stands: the king sat in the grass)
      else if (role.mount && role.mount !== 'elephant' && n.mountObj && !MOUNT_ACTS.has(want)) want = role.mount === 'horse' ? 'ride' : 'drive';
      else if (want === 'ride' && (n.unseated || (n.tac && !foeRides))) want = 'idle';              // his horse is gone: he stands
      // under way: his trade and his ground acts wait (a line's gesture and a perform go on, without their clip)
      if (moving && !n.mountObj) {
        const d = ACTS[want];
        if (why === 'role' || why === 'task') { if (!(d && d.walk)) want = ACTS[role.act] && ACTS[role.act].walk ? role.act : 'idle'; }
        else if (d && d.ground) want = 'idle';
      }
      if (want !== a.id || a.armed !== !!(n.tac && n.tac.dressed)) this.begin(n, want, why);
      // a speaker who kneels, sits or lies (a perform, his task, his part) gestures from there: the line's arms over it
      a.over = speaking && why !== 'line' && ACTS[want] && ACTS[want].ground && ACTS[want].ground !== 'lie' && ACTS[L.act] && !ACTS[L.act].ground && ACTS[L.act].pose ? L.act : null;
      // the people of a talk turn to the speaker (the speaker to the one he talks to)
      this.space(n, L, sp, hero, dt);
      this.look(n, L, sp, hero, dt);
      this.pose(n, dt);
    }
    for (const n of g.npcs.values()) if (n.loaded && n.rig && n.rig.contact) patchUnder(n, n.borne || LIES_ON_ARROWS.test(n.model || ''));
  }

  // ---------------------------------------------------------------- his part, once
  setup(n, role) {
    const rig = n.rig;
    n.act = { id: null, t: 0, clip: null, props: {}, ground: null, cycle: -1, base: rig.root.position.y - (n.raceLift ? CHARIOT.deck : 0), baseH: n.height || rig.height || 1.75, lastHit: n.hitT ?? 9, strikeT: -1, head: 0, pitch: 0, why: '' };
    rig.named = !!n.npcId && !role.crowd && !/^npc_s_/.test(n.npcId);      // (render/crowd.js: whose face stays whole in the middle of a heavy scene)
    rig.great = rig.named && !/^npc_[a-z]_/.test(n.npcId);      // (a great name, not the smith or a neighbour: whole whenever his face is near)
    // a child played by a grown body is made small (one with a child's own body is not: game/characters/bodies.json)
    // (an infant: the smallest child's body as small as one of two years who can just stand; "in arms" he was a herdsboy of eleven)
    const k = role.infant ? INFANT : role.child && (rig.height || 1.75) > 1.45 && !cast.isChild(n.charId) ? CHILD : 0;
    if (k) { rig.root.scale.setScalar(k); rig.root.position.y *= k; n.act.base = rig.root.position.y; n.height = n.act.baseH = n.act.baseH * k; }
    if (role.animal) { this.becomeAnimal(n, role); return; }
    if (role.mount === 'elephant') { if (!n.mountObj) this.mountElephant(n); return; }
    if (role.aboard) { if (!n.mountObj) { n.mountObj = new THREE.Group(); n.obj.add(n.mountObj); } return; }
    if (n.mountObj) { n.rig.mount = role.mount === 'horse' ? n.mountObj : null; return; }                                   // (his own body came in: he is on his horse already)
    if (role.mount === 'chariot' && /charioteer$/.test(n.model || '') && DRIVES[n.npcId]) { n.drives = DRIVES[n.npcId]; return; }          // (withLord; charioteer_white_horses brings the car himself: the first morning)
    if (role.mount === 'horse' && this.room('horse')) this.mountHorse(n);
    else if (role.mount === 'chariot' && this.room('chariot')) this.mountChariot(n);
  }
  // Krishna drives Arjuna: he stands in front of him on the same car, wherever it goes (each of them had a car of his own, and on a
  // phone Bhishma had none).  Beside it, where the mission put him, while Arjuna has no car
  withLord(n) {
    const g = this.g, a = n.act, L = [...g.npcs.values()].find((m) => m.npcId === n.drives && !m.gone && !m.dead && !m.down && !m.retired && m.act && m.mountObj);
    if (!L || L.obj.position.distanceTo(n.obj.position) > 60) {
      if (n.rideOn) { const w = n.rideOn; if (w.act) w.act.seatZ = 0; n.rideOn = null; n.obj.remove(n.mountObj); n.mountObj = null; a.lift = 0; n.height = a.baseH; n.pos.add(_a.set(2.2, 0, 0)); g.onGround(n.pos); n.obj.position.copy(n.pos); } return; }
    if (n.rideOn !== L) { n.rideOn = L; if (!n.mountObj) { n.mountObj = new THREE.Group(); n.obj.add(n.mountObj); } n.path = null; a.lift = CHARIOT.deck + 0.04; n.height = a.baseH + a.lift; L.act.seatZ = -0.24; }
    n.yaw = L.yaw; n.speed = 0; n.pos.copy(L.pos).add(_a.set(Math.sin(L.yaw) * 0.3, 0, Math.cos(L.yaw) * 0.3)); n.obj.position.copy(L.obj.position).add(_a); n.obj.rotation.y = L.obj.rotation.y;
  }
  // may one more be mounted?  Who is gone or stands on foot now does not count (nobody took them off the list when they went: on a
  // phone the first chariot of the day was the last one, and Bhishma stood on foot in the middle of the battle)
  room(kind) { const S = this.mounted[kind]; for (const id of [...S]) { const n = this.g.npcs.get(id); if (!n || n.gone || n.retired || !(n.mountObj || (n.tac && n.tac.mounted))) S.delete(id); } return S.size < this.caps[kind]; }
  // the animal's own model in place of the body, alone or as a herd (acting_animals.js).  The body is taken out of the
  // scene, not only hidden (the crowd's own switch showed it again), and nothing is shown (nor named) until it is in
  becomeAnimal(n, role) {
    const g = this.g; const id = role.animal;
    n.obj.remove(n.rig.root); n.animalObj = new THREE.Group(); n.obj.add(n.animalObj); n.animalId = id;
    this.counts.animals++;
    if (id === 'snake') { n.animalObj.add(makeSnake()); n.height = 0.5; return; }
    if (id === 'gharial') {
      for (let i = 0; i < Math.min(3, role.count || 1); i++) { const o = makeGharial(); o.position.set((i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.5, 0, i * -0.7); o.rotation.y = i * 0.5; n.animalObj.add(o); }
      n.height = 0.6; return;
    }
    if (id === 'chariot') {
      const c = propLook('chariot', g.c.heroControls, isWhite(n.model)); if (c) n.animalObj.add(c); n.height = 1.6; return;
    }
    n.animalObj.visible = false;
    const H = new Herd(g, n, n.animalObj, { id, count: role.count, line: role.line, row: role.row, mates: role.mates, ...(role.look || {}) });
    const back = () => { if (n.gone) return; n.obj.remove(n.animalObj); n.animalObj = null; n.obj.add(n.rig.root); n.rig.root.visible = true; };     // none in this build: the man stays
    H.load().then((ok) => { if (!ok) { back(); return; } n.animal = H; n.animalObj.visible = true; n.height = Math.max(0.5, H.height); }).catch(back);
  }
  animal(n, dt) { if (n.animal) { n.animal.update(dt); if (n.npcId === 'npc_dog_hunting') dogArrows(this.g, n); else if (n.npcId === 'npc_wild_boar') boarLook(n); } else if (n.animalId === 'gharial') { n.animalObj.position.y = swimsAt(n.obj.position.y); n.height = 0.6 + n.animalObj.position.y; } }      // (it went on the river's bed, and nobody saw it)
  // the old king on his elephant (Bhagadatta): on the back of Supratika when that beast is a person of the mission too
  // (it carries him, whoever of the two is moved; he is on foot when it falls), else on an elephant of his own
  mountElephant(n) {
    n.mountObj = new THREE.Group(); n.obj.add(n.mountObj); this.counts.elephants = (this.counts.elephants || 0) + 1;
    const other = [...this.g.npcs.values()].find((m) => m !== n && !m.gone && !m.dead && /supratika/.test(m.model || ''));
    if (other) { n.rideOn = other; return; }
    const H = new Herd(this.g, n, n.mountObj, { id: 'elephant_war', count: 1, seat: true });
    H.load().then((ok) => { if (ok) n.elephant = H; else if (!n.gone) { n.obj.remove(n.mountObj); n.mountObj = null; } }).catch(() => { n.mountObj = null; });
  }
  onElephant(n, dt) {
    const S = n.rideOn, a = n.act; if (!a) return;
    // his elephant is dead, or this build has no model of it (a man stands there in its place): he stands beside it
    if (S && (S.gone || S.dead || S.down || (S.act && !S.animalObj))) {
      n.rideOn = null; n.obj.remove(n.mountObj); n.mountObj = null; a.lift = 0; a.seatZ = 0; n.height = a.baseH; n.pos.set(S.pos.x + 2.4, S.pos.y, S.pos.z); this.g.onGround(n.pos); n.obj.position.copy(n.pos); return;
    }
    if (S) { n.pos.copy(S.pos); n.yaw = S.yaw; n.speed = S.speed; n.obj.position.copy(S.obj.position); n.obj.rotation.y = S.obj.rotation.y; n.obj.updateMatrixWorld(true); }
    const H = S ? S.animal : n.elephant; if (!H) { a.lift = 0; return; }
    if (!S) H.update(dt);
    // (the seat's bone is at the front edge of the pad: cross-legged he sits on its middle, his knees and his cloth on it too)
    if (H.seat(_a)) { a.lift = _a.y; a.seatZ = _a.z - 0.5; n.height = a.baseH * 0.52 + a.lift; }
  }
  endHorse(n) { n.mountObj.traverse((c) => { if (c.isSkinnedMesh && c.skeleton) c.skeleton.dispose(); }); n.obj.remove(n.mountObj); this.mounted.horse.delete(n.id); n.mountObj = n.horse = n.saddle = n.rig.mount = null; n.act.lift = 0; n.height = n.act.baseH; }
  // he is beaten in the saddle: he falls off to his right and lies there, his horse runs off a little way (loose.js), his
  // elephant stands where it was
  unseat(n) {
    const g = this.g, a = n.act, T = n.tac, from = n.obj.position.clone();
    if (T && T.mounted) {                   // a horseman he fought: that horse
      const fight = g.c.heroControls.tactics; if (fight) fight.horses = fight.horses.filter((r) => r.H !== T.horse);
      n.horse = T.horse; n.saddle = T.sd; a.lift = T.lift; T.horse = null; T.mounted = false;
    }
    const to = from.clone().addScaledVector(rightOf(n.yaw), n.horse ? 0.6 : 1.5); from.y += a.lift || 0;
    this.release(n); wearRiding(n.rig, null); n.rig.root.rotation.x = 0; n.rig.root.position.set(0, a.base, 0);
    if (n.horse) {
      const o = n.horse.o, back = -n.saddle.S.z; g.root.add(o); this.mounted.horse.delete(n.id);
      const h = { H: n.horse, pos: n.obj.position.clone().add(V(Math.sin(n.yaw) * back, 0, Math.cos(n.yaw) * back)), b: { yaw: n.yaw }, still: 0 }; this.loose.push(h); this.stepLoose(h, 0);
      n.horse = n.saddle = null;
    } else if (n.elephant) {
      const G = n.mountObj, H = n.elephant; g.root.add(G); G.position.copy(n.obj.position); G.rotation.y = n.yaw;
      H.n = { pos: n.pos.clone(), yaw: n.yaw, speed: 0, model: '' }; this.loose.push({ herd: H, group: G, pos: H.n.pos }); n.elephant = null;
    }
    if (n.mountObj && n.mountObj.parent === n.obj) n.obj.remove(n.mountObj);
    n.mountObj = n.rideOn = n.rig.mount = null; n.unseated = true; a.lift = a.seatZ = 0; n.height = a.baseH;
    n.pos.copy(g.onGround(to)); n.fall = { from, to: n.pos.clone(), t: 0 };
  }
  // the animals without a rider: gone when they are far off and out of the picture, or a new mission begins
  stepLoose(h, dt) {
    const g = this.g;
    if (h.herd) { h.herd.update(dt); return; }
    const free = (p, dir, m) => { const at = g.sceneOf(p), end = at.clone().addScaledVector(dir, m); return !(g.c.wallAhead && g.c.wallAhead(at, dir, m + 0.4)) && !(g.c.treeAt && g.c.treeAt(end, 0.5)); };
    bolt(h.b, h.pos, dt, free, (p) => g.onGround(p)); h.still = h.b.speed ? 0 : h.still + dt;
    h.H.o.position.copy(h.pos); h.H.o.rotation.y = h.b.yaw; animateHorse(h.H, h.b.speed, dt, h.still > 5);
  }
  dropLoose(all) {
    const hero = this.g.heroF0();
    this.loose = this.loose.filter((h) => {
      if (!all && this.loose.length <= 4 && h.pos.distanceTo(hero) < 90) return true;
      if (!all && (h.b && h.b.speed || h.pos.distanceTo(hero) < 25)) return true;
      const o = h.herd ? h.group : h.H.o; if (o.parent) o.parent.remove(o); if (h.herd) { h.herd.n.gone = true; return false; } o.traverse((c) => { if (c.isSkinnedMesh && c.skeleton) c.skeleton.dispose(); }); return false;
    });
  }
  // a horse under the rider: his body on its back (player/riding.js), the ride pose
  mountHorse(n) {
    const g = this.g; this.mounted.horse.add(n.id); this.counts.horses++;
    const own = n.mountObj = n.rig.mount = new THREE.Group(); n.obj.add(own);          // (rig.mount: left out of the picture together with him, render/crowd.js)
    loadHorse(g.c.base, g.world).then((src) => {
      if (n.gone || n.mountObj !== own) return;                // (gone, or he rides as a foe now: tactics.js)
      const H = makeHorse(src); own.add(H.o); n.saddle = saddleOf(H.o); H.o.position.z = -n.saddle.S.z; n.horse = H;       // (the seat over the point he stands on)
      n.act.lift = n.saddle.S.top - sitHeight(n.rig);
      n.height = n.act.baseH + n.act.lift;
    }).catch(() => { this.mounted.horse.delete(n.id); });
  }
  // a chariot under the warrior or the driver (prop_looks.js: the hero's chariot with its two horses)
  mountChariot(n) {
    const c = propLook('chariot', this.g.c.heroControls, whiteCar(n)); if (!c) return;
    this.mounted.chariot.add(n.id); this.counts.chariots++;
    n.mountObj = c; c.position.z = -0.05; n.obj.add(c);
    n.act.lift = CHARIOT.deck + 0.04; n.height = n.act.baseH + n.act.lift;
  }

  // who rides on another's chariot (a model "..._aboard": Arjuna behind Krishna): on its floor, behind the driver and to one side;
  // while there is no such car (not come yet, a phone that shows fewer) he stands beside its driver's place
  onCar(n) {
    const a = n.act, S = n.rideOn && !n.rideOn.gone && n.rideOn.mountObj ? n.rideOn : [...this.g.npcs.values()].find((m) => m !== n && !m.gone && m.mountObj && m.role && m.role.mount === 'chariot' && !m.role.aboard && m.pos.distanceTo(n.pos) < 14); if (!a) return;
    n.rideOn = S || null; if (!S) { a.lift = a.seatX = a.seatZ = 0; n.height = a.baseH; return; }
    n.pos.copy(S.pos); n.yaw = S.yaw; n.speed = S.speed; n.obj.position.copy(S.obj.position); n.obj.rotation.y = S.obj.rotation.y; a.lift = CHARIOT.deck + 0.04; a.seatX = -0.3; a.seatZ = -0.36; n.height = a.baseH + a.lift;
    // (the driver, while he speaks to him, stands turned round to him)
    if (S.act && S.rig) { S.act.seatX = 0.16; S.act.seatZ = 0.08; S.rig.root.rotation.y = S.act.pf && S.act.pf.act === 'talk' ? -2.2 : 0; }
  }

  // ---------------------------------------------------------------- an act begins
  begin(n, id, why) {
    const a = n.act; const def = ACTS[id] || ACTS.idle; const role = n.role;
    a.id = id; a.t = 0; a.why = why; a.cycle = -1; a.def = def;
    this.counts.acts[id] = (this.counts.acts[id] || 0) + 1;
    if (n.rig.anim) n.rig.anim.mixer.timeScale = def.still ? 0 : 1;
    // the props: the act's own, else his part's (a guard keeps his spear while he talks)
    const want = { ...(['idle', 'talk', 'listen', 'nod', 'point', 'stop', 'stern', 'angry', 'proud', 'urgent', 'beckon', 'sad', 'afraid', 'ride', 'drive'].includes(id) ? role.props : {}), ...(def.props || {}) };
    if (id === 'fight') want.R = ['sword', 'spear', 'mace'].includes(role.props.R) ? role.props.R : 'sword';
    if (id === 'hold_weapon' && role.props.R) want.R = role.props.R;
    if (id === 'spear_guard' && role.props.R === 'torch') want.R = 'torch';
    if (role.props.L === 'shield') want.L = 'shield';
    if (n.unarmed || BARE.test(n.model || '')) { want.R = null; want.L = null; }              // a fight with fists (player/fair_fight.js)
    // who has fought him has the weapons of the fight in his hands (player/tactics.js dress): not a second sword in the same fist
    a.armed = !!(n.tac && n.tac.dressed);
    if (a.armed) { const T = n.tac; if ((T.blade || T.bow) && ARMS.has(want.R)) want.R = null; if ((T.shield || T.bow) && ARMS.has(want.L)) want.L = null;
      if (!n.unarmed) { if (T.blade) T.blade.visible = !want.R; for (const x of [T.shield, T.bow]) if (x) x.visible = !want.L; } }       // (a torch or a tool in that hand: the weapon is put away meanwhile)
    this.props(n, want);
    // his own bow on his back hides while a bow is in his hand
    if (n.ownOf !== n.rig) { n.ownOf = n.rig; n.ownBow = []; n.ownSpear = []; n.rig.root.traverse((o) => { if (!o.isMesh) return; if (/^bow$/.test(o.name)) n.ownBow.push(o); if (/^Spear(Wood|Steel)/.test((o.material && o.material.name) || '')) n.ownSpear.push(o); }); }
    const put = (m, away) => { if (!!m.userData.away !== away) { m.userData.away = away; m.visible = !away && !(n.rig.far && n.rig.far.mesh.visible); } };      // (render/crowd.js shows his parts again when he comes near: not these)
    for (const m of n.ownBow) put(m, !!((a.props.L && a.props.L.id === 'bow') || (n.tac && n.tac.bow)));
    // and the spear of a guard's body, which stands in his right hand, while he holds something else there (a sword and a spear in one fist)
    for (const m of n.ownSpear) put(m, !!(n.unarmed || BARE.test(n.model || '') || a.props.R || (n.tac && n.tac.blade && n.tac.blade.visible)));
  }
  clip(n, name) {
    const A = n.rig.anim; if (!A) return;
    const has = name && A.by[name];
    if ((has ? name : null) === n.act.clip) return;
    n.act.clip = has ? name : null; setClip(n.rig, n.act.clip);
  }
  // the meshes in his hands, on his head and before him
  props(n, want) {
    const a = n.act; const B = n.rig.bones;
    const slot = { R: B.socket_hand_R || B['DEF-hand.R'], L: B.socket_hand_L || B['DEF-hand.L'], head: B['DEF-spine.006'], front: n.obj };
    for (const k of ['R', 'L', 'head', 'front']) {
      const cur = a.props[k]; const id = want[k] || null;
      if (cur && cur.id === id) continue;
      if (cur && cur.mesh.parent) cur.mesh.parent.remove(cur.mesh);
      a.props[k] = null;
      if (!id || !slot[k]) continue;
      const m = holdMesh(makeProp(id)); if (!m) continue;      // (on a phone all of them are one draw: render/held.js)
      slot[k].add(m); this.counts.props++;
      if (k === 'front') {
        // on the ground before him (a drum hangs at his waist)
        if (id === 'drum') m.position.set(0, 0.95, 0.36); else m.position.set(0, 0, id === 'hearth' ? 0.75 : 0.55);
        if (id === 'basket' || id === 'pots') m.position.x = 0.1;
      } else {
        slot[k].updateWorldMatrix(true, false); const s = V(); slot[k].getWorldScale(s); m.scale.setScalar(1 / Math.max(1e-3, s.x));
        if (k === 'head') seatOn(m, n.rig, Math.max(1e-3, s.x));
        else m.rotation.set(0, 0, -Math.PI / 2);            // up from the fist (weapons.js HAND)
      }
      a.props[k] = { id, mesh: m };
    }
  }
  // let him go (down, taken by another system): back to his own clip, no props
  release(n) {
    const a = n.act; if (!a || a.id === null) return;
    if (a.clip) { setClip(n.rig, null); a.clip = null; }
    if (a.aside) { a.aside.mesh.quaternion.copy(a.aside.was); a.aside = null; }
    this.props(n, {});
    n.rig.root.rotation.x = 0; n.rig.root.position.set(0, a.base, 0);
    if (n.horse) wearRiding(n.rig, null);
    if (n.actFace) { n.faceTarget = null; n.actFace = false; }
    n.contact = null; a.id = null;
  }

  // a fist, or an open palm with what lies in it (acting_hands.js)
  fingers(n, rig, a, def) {
    poseHands(rig, def.hands); const m = def.lies && a.props[def.lies] && a.props[def.lies].mesh, b = rig.bones['DEF-f_middle.01.' + def.lies], h = rig.bones['DEF-hand.' + def.lies]; if (!m || !b || !h || !m.parent) return;
    h.getWorldPosition(_a).lerp(b.getWorldPosition(new THREE.Vector3()), 0.72); _a.y += 0.034; m.parent.worldToLocal(_a); m.position.copy(_a);
  }

  // ---------------------------------------------------------------- how far from the one he acts with
  // The one he acts with: a perform's target, else in a talk the speaker (for those who hear him) or the one he speaks
  // to.  Too close (bodies in bodies): he steps back to the act's distance; a perform of touch or of handing over
  // closes in to it (within 2.5 m).  Each small step is checked like a walk (walls, trunks, other people:
  // game.stepClear); he does not turn for it.  The acts of touch set n.contact = { kind, with } (else null).
  space(n, L, sp, hero, dt) {
    const a = n.act; if (!a || n.mountObj || n.speed > 0.05 || n.task === 'fight_player' || n.task === 'flee') { n.contact = null; return; }
    let other = null, otherId = null, act = a.id;
    if (a.pf && a.pf.target) {
      const t = a.pf.target;
      if (t === 'hero' || t === 'player') { other = hero; otherId = 'hero'; } else if (!t.startsWith('loc_')) { const m = this.g.npcByMission(t); if (m && !m.gone && m !== n) { other = m.pos; otherId = m.id; } }
    } else if (L && sp && L.n !== n && Math.hypot(sp.x - n.pos.x, sp.z - n.pos.z) < 2.5) { other = sp; otherId = L.hero ? 'hero' : L.n && L.n.id; act = 'listen'; }
    const S = SPACING[act];
    n.contact = other && CONTACT.has(act) ? { kind: act, with: otherId } : null;
    if (!other || !S) return;
    const d = Math.hypot(other.x - n.pos.x, other.z - n.pos.z);
    let move = 0;
    if (d < S[1] - 0.02 && !CONTACT.has(act)) move = -(S[0] - d);                       // apart
    else if (a.pf && a.pf.target && d > S[0] + 0.15 && d < 2.5 && (CONTACT.has(act) || act === 'give' || act === 'receive')) move = d - S[0];   // closer
    if (!move) return;
    const dir = _a.set(other.x - n.pos.x, 0, other.z - n.pos.z); if (dir.lengthSq() < 1e-6) dir.set(Math.sin(n.yaw + Math.PI), 0, Math.cos(n.yaw + Math.PI)); dir.normalize();
    if (move < 0) dir.negate();
    const step = Math.min(Math.abs(move), 0.9 * dt);
    if (CONTACT.has(act) || !this.g.stepClear || this.g.stepClear(n, dir, step)) { n.pos.addScaledVector(dir, step); this.g.onGround(n.pos); n.obj.position.copy(n.pos); }
  }

  // ---------------------------------------------------------------- where he looks
  look(n, L, sp, hero, dt) {
    const a = n.act; const now = performance.now();
    let at = null;
    const pf = a.pf;
    if (pf && pf.target) {
      let t = null;
      if (pf.target === 'hero' || pf.target === 'player') t = hero;
      else if (pf.target.startsWith('loc_')) { const km = this.g.location(pf.target); if (km) t = pf.at || (pf.at = this.g.kmToF0(km)); }
      else t = (this.g.npcByMission(pf.target) || {}).pos;
      if (t) at = t;
    }
    if (!at && L && sp) {
      if (L.n === n) {
        // the speaker: at the one he speaks to (the next other speaker of the talk near him, else the player)
        let best = null, bd = 12;
        for (const m of this.g.npcs.values()) {
          if (m === n || m.gone || !L.speakers.has(m.npcId)) continue;
          const d = Math.hypot(m.pos.x - n.pos.x, m.pos.z - n.pos.z); if (d < bd) { bd = d; best = m; }
        }
        at = best ? best.pos : hero;
      } else if (Math.hypot(sp.x - n.pos.x, sp.z - n.pos.z) < LISTEN_R) at = sp;
    }
    if (!at && n.lookUntil && now < n.lookUntil) at = hero;
    if (!at && n.role.crowd && n.crowdAct && n.crowdAct !== 'cheer' && !n.task && !(n.speed > 0.05)) at = this.middle(n);
    // the body turns (unless he walks, sits, lies or rides); the head turns the rest of the way
    const ground = a.def && a.def.ground;
    if (at && !(n.speed > 0.05) && !ground && n.task !== 'fight_player' && n.task !== 'flee' && !n.mountObj && !a.props.front) {
      if (!n.faceTarget || n.actFace) { n.faceTarget = (n.actFaceAt || (n.actFaceAt = V())).copy(at); n.actFace = true; }
    } else if (n.actFace) { n.faceTarget = null; n.actFace = false; }
    let want = 0, pitch = (a.def && a.def.head) || 0;
    if (at) want = THREE.MathUtils.clamp(wrap(yawTo(n.pos, at) - n.yaw), -1.1, 1.1);
    if (at && L && L.n !== n && Math.hypot(at.x - n.pos.x, at.z - n.pos.z) < LISTEN_R) {
      // a listener nods now and then
      if (L.listen === 'nod' || (a.def && a.def.nod)) pitch += Math.max(0, Math.sin(now / 260)) * 0.12;
      else pitch += Math.max(0, Math.sin(now / 900)) * 0.06;
    }
    a.head += (want - a.head) * Math.min(1, dt * 3); a.pitch += (pitch - a.pitch) * Math.min(1, dt * 3);
  }

  // ---------------------------------------------------------------- the body, after the clip
  pose(n, dt) {
    const a = n.act, def = a.def || ACTS.idle, rig = n.rig;
    // the clip: the act's own, or a step of a bow cycle (draw, hold, loose, rest); none while he walks (the walk's
    // own clips), the idle one on a horse or a chariot
    let want = def.clip || null;
    if (def.cycle) {
      let t = a.t, i = 0; const total = def.cycle.reduce((s, c) => s + c[1], 0); t %= total;
      while (i < def.cycle.length - 1 && t > def.cycle[i][1]) { t -= def.cycle[i][1]; i++; }
      if (i !== a.cycle) {
        a.cycle = i; if (n.rig.anim && def.cycle[i][0] && n.rig.anim.by[def.cycle[i][0]]) a.clip = null;
        // a prince at the range looses his arrow as his hand lets go (game.princeShoots fires when shootT runs out)
        if (n.task === 'train_archery') n.shootT = def.cycle[i][0] === 'bow_release' ? 0 : 99;
      }
      want = def.cycle[i][0];
    }
    const moving = n.speed > 0.05;
    if (n.mountObj && n.role.mount === 'elephant') want = def.clip || 'idle';
    else if (n.mountObj) want = want && !moving ? want : 'idle';
    else if (moving && !WALK_CLIPS.has(want)) want = null;
    // (who lies has the quiet clip and no gait, also where he is turned or carried: Bhishma on his arrows was turned to each speaker and
    // back, that was taken for a walk, and his leg kicked up into the air)
    if (def.ground === 'lie') want = 'idle';
    this.clip(n, want);
    // on the ground: kneeling, on his heels, lying; on a horse or a chariot
    const scale = (n.height || 1.75) / 1.75;
    let y = a.base + (n.mountObj && a.lift ? a.lift : 0);
    if (def.ground === 'kneel' || def.ground === 'heels') y -= DROP[def.ground] * (a.baseH / 1.75);
    if (def.ground === 'lie') {
      rig.root.rotation.x = -Math.PI / 2; const on = LIES_ON_ARROWS.test(n.model || ''); if (on) { layOn(this.g, n); n.yaw = n.bedYaw ?? (n.bedYaw = n.yaw || 0); n.obj.rotation.y = n.yaw; n.faceTarget = null; }       // (Bhishma: on the arrows that went through him)
      rig.root.position.set(0, (on ? BED_Y + 0.08 : 0.13) * scale, -a.base + (a.baseH * 0.5));
    } else {
      if (rig.root.rotation.x === -Math.PI / 2) rig.root.rotation.x = 0;
      // (a foe in the saddle keeps his seat in the frames in which he is left out: tactics.js seats him only in the others, and in every second picture he stood on the ground inside his horse)
      if (!(n.tac && n.tac.mounted && skipped(rig))) rig.root.position.set((n.mountObj && a.seatX) || 0, y, n.mountObj && a.seatZ ? a.seatZ : 0);
    }
    if (def.hop) rig.root.position.y += Math.max(0, Math.sin(a.t * 6)) * 0.08;
    if (n.horse) {
      // he goes with the horse's back in every gait
      animateHorse(n.horse, n.speed || 0, dt);
      if (!skipped(rig)) { n.obj.worldToLocal(sitOn(_a, n.saddle, rig, n.speed || 0)); rig.root.position.set(_a.x, a.base + _a.y, _a.z); }
    }
    if (!rig.anim || skipped(rig)) return;
    // the pose (held or keyframes), the blade in a fighter's hand
    let p = null;
    if (def.pose) p = def.pose.keys ? track(def.pose.keys, (a.t / def.pose.period) % 1) : def.pose;
    if (a.id === 'fight') p = this.fightPose(n, dt);
    if (n.horse) p = p ? { ...p, legs: MOVES.ride.legs } : MOVES.ride;     // astride the horse whatever he does
    const blade = def.blade ? (a.props.R ? a.props.R.mesh : a.armed ? n.tac.blade : null) || null : null;
    if (n.horse) wearRiding(rig, n.saddle, p.legs);
    if (p) applyPose(rig, n.obj, p, { blade });
    if (def.hands) this.fingers(n, rig, a, def);
    if (n.horse) swayRiding(rig, n.speed || 0, a.t);
    if (a.over) { const o = ACTS[a.over].pose; const q = o.keys ? track(o.keys, (a.t / o.period) % 1) : o; applyPose(rig, n.obj, { armR: q.armR, armL: q.armL }); }
    // things held upright: their up and forward in his frame
    const own = ACTS[n.role.act] || {};          // a prop of his part kept through a gesture is held the way his part holds it
    for (const k of ['R', 'L']) {
      if (!a.props[k]) continue;
      const o = (def.orient && def.orient[k]) || (!(def.props && def.props[k]) && own.orient && own.orient[k]);
      if (o) this.orient(a.props[k].mesh, n.obj, o, def.sway && def.orient && def.orient[k] ? Math.sin((a.t / def.pose.period) * Math.PI * 2) * def.sway : 0);
    }
    // (a sword or a mace stands up from the fist: in a gesture of his line, the hand at his chin, it stood before his own face.
    // He holds it out to the side meanwhile, and as before when he has spoken)
    const B = a.props.R ? (/^(sword|mace)$/.test(a.props.R.id) ? a.props.R.mesh : null) : a.armed && n.tac.blade && n.tac.blade.visible && n.tac.K.weapon !== 'spear' ? n.tac.blade : null;
    const aside = B && a.why === 'line' && !def.blade && !(def.orient && def.orient.R) ? B : null;
    if (a.aside && a.aside.mesh !== aside) { a.aside.mesh.quaternion.copy(a.aside.was); a.aside = null; }
    if (aside) { if (!a.aside) a.aside = { mesh: aside, was: aside.quaternion.clone() }; this.orient(aside, n.obj, ASIDE, 0); }
    // flames flicker
    for (const k of ['R', 'front']) { const f = a.props[k] && a.props[k].mesh.userData.flame; if (f) f.scale.set(1, 0.85 + 0.3 * Math.abs(Math.sin(a.t * 9 + n.id.length)), 1); }
    // the head: at the speaker, a little down when he grieves, prays or listens
    // (not of one who lies: turned round the upright it bent to his shoulder, and beside him one saw the crown of his head)
    if (rig.root.rotation.x > -1.2 && (Math.abs(a.head) > 0.01 || Math.abs(a.pitch) > 0.01)) turnHead(rig, a.head, a.pitch);
    // what he carries on it stands on his hair, as his head is now
    if (a.props.head) { this.orient(a.props.head.mesh, n.obj, UPRIGHT, 0); onHead(a.props.head.mesh, n.obj, rig, (n.height || 1.75) / 1.75); }
  }
  // a fighter: his guard, the blow when it lands (systems.js: hitT jumps back up when he hurts the hero)
  fightPose(n, dt) {
    const a = n.act; const hit = n.hitT ?? 9;
    if (hit > a.lastHit + 0.5) a.strikeT = 0;
    a.lastHit = hit;
    const w = a.props.R ? a.props.R.id : n.unarmed ? 'fists' : a.armed ? n.tac.K.weapon || 'fists' : 'sword';
    if (a.strikeT >= 0) {
      a.strikeT += dt;
      const k = Math.min(1, a.strikeT / 0.5); if (k >= 1) a.strikeT = -1;
      return track(w === 'fists' ? MOVES.jabR : w === 'spear' ? MOVES.thrust : w === 'mace' ? MOVES.chop : MOVES.cut, k);
    }
    return w === 'fists' ? (n.fair && n.fair.phase === 'open' ? MOVES.readyFists : MOVES.guardFists) : w === 'sword' ? MOVES.readyBlade : MOVES.readyStaff;
  }
  orient(mesh, obj, [up, fwd], twist) {
    obj.getWorldQuaternion(_oq);
    AX.f.set(0, 0, 1).applyQuaternion(_oq); AX.u.set(0, 1, 0).applyQuaternion(_oq); AX.r.set(-1, 0, 0).applyQuaternion(_oq);
    const u = _a.set(0, 0, 0).addScaledVector(AX.r, up[0]).addScaledVector(AX.u, up[1]).addScaledVector(AX.f, up[2]).normalize();
    const f = _b.set(0, 0, 0).addScaledVector(AX.r, fwd[0]).addScaledVector(AX.u, fwd[1]).addScaledVector(AX.f, fwd[2]);
    if (twist) { u.applyAxisAngle(AX.u, twist); f.applyAxisAngle(AX.u, twist); }
    f.addScaledVector(u, -f.dot(u)).normalize();
    const x = _c.crossVectors(u, f.clone().negate()).normalize();       // the prop's -z is his forward (a bow's belly)
    _m.makeBasis(x, u, f.clone().negate());
    _q.setFromRotationMatrix(_m);
    mesh.parent.getWorldQuaternion(_pq);
    mesh.quaternion.copy(_pq.invert().multiply(_q));
  }

  // ---------------------------------------------------------------- hooks for the automatic test (test_acting.mjs)
  testApi() {
    const A = this, g = this.g;
    const info = (n) => ({ id: n.id, npcId: n.npcId || null, model: n.model || null, act: n.act ? n.act.id : null, why: n.act ? n.act.why : null, clip: n.act ? n.act.clip : null,
      hands: ['R', 'L'].map((k) => ['socket_hand_' + k, 'DEF-hand.' + k].flatMap((b) => ((n.rig && n.rig.bones[b]) || { children: [] }).children.filter((o) => !o.isBone && o.visible).map((o) => o.name.replace(/^(prop|weapon|foe)_/, ''))).join('+')),       // (all that is in them, the fight's weapons too)
      props: n.act ? Object.fromEntries(Object.entries(n.act.props).filter(([, v]) => v).map(([k, v]) => [k, v.id])) : {}, role: n.role ? n.role.act : null,
      mount: n.mountObj ? n.role.mount : null, horse: !!n.horse, animal: n.animalId || null, animalLoaded: !!n.animal, herd: n.animal ? n.animal.info() : null, rideOn: n.rideOn ? n.rideOn.id : null, elephant: !!n.elephant, child: !!(n.role && n.role.child),
      head: n.act ? +n.act.head.toFixed(2) : 0, lift: n.act && n.act.lift ? +n.act.lift.toFixed(2) : 0, rootY: n.rig ? +n.rig.root.position.y.toFixed(2) : null, lying: !!(n.rig && n.rig.root.rotation.x < -1.5),
      faceTarget: !!n.faceTarget, yaw: +n.yaw.toFixed(2), contact: n.contact || null, x: +n.pos.x.toFixed(2), z: +n.pos.z.toFixed(2), task: n.task || null, height: +(n.height || 0).toFixed(2) });
    return {
      people: () => [...g.npcs.values()].filter((n) => !n.gone).map(info),
      person: (id) => { const n = g.npcs.get(id) || g.npcByMission(id); return n ? info(n) : null; },
      perform: (id, act, args) => A.perform(id, act, args || {}),
      line: () => (A.line ? { act: A.line.act, conv: A.line.conv, hero: !!A.line.hero, speaker: A.line.n ? A.line.n.id : null } : null),
      counts: () => JSON.parse(JSON.stringify(A.counts)),
      log: () => A.log.slice(-20),
      // a person of the given model and ids, spawned near the hero (dx, dz m), with an optional task
      spawn: (model, opts = {}) => {
        const id = g.spawnNpc({ npcId: opts.npcId || null, model, localId: opts.localId || 'act_' + model, entityId: opts.id || 'act_' + model + '_' + g.nextId, location: null });
        // ahead m in front of the hero, side m to his right (his facing: g.state.yaw)
        const n = g.npcs.get(id); const h = g.heroF0(); const y = g.state.yaw; const f = V(Math.sin(y), 0, Math.cos(y)), r = V(-f.z, 0, f.x);
        const p = g.onGround(g.free(h.clone().addScaledVector(f, opts.ahead ?? 4).addScaledVector(r, opts.side ?? 0), 1.5, 0.4)); g.placeNpc(n, p); n.home = p.clone();
        n.yaw = opts.yaw ?? y + Math.PI; n.obj.rotation.y = n.yaw;
        if (opts.task) { n.task = opts.task; n.taskArgs = {}; }
        return id;
      },
      ready: (id) => { const n = g.npcs.get(id); return !!(n && n.loaded && n.act && (!n.animalObj || n.animal || n.animalId === 'snake' || n.animalId === 'gharial' || n.animalId === 'chariot') && (!n.mountObj || n.role.mount !== 'horse' || n.horse) && (!n.mountObj || n.role.mount !== 'elephant' || n.elephant || n.rideOn)); },
      // a talk line as the mission's dialogue player says it (DialogueLine) with this text and mood
      say: (speakerId, en, mood = 'calm', anim = null) => {
        const conv = { id: 'act_test_' + (++A.seq || (A.seq = 1)), kind: 'scripted', lines: [{ speaker: speakerId, mood, text: { en }, ...(anim ? { anim } : {}) }] };
        (g.def.dialogue = g.def.dialogue || []).push(conv);
        g.bus.emit('DialogueLine', { conversation: conv.id, index: 0, speaker: speakerId, key: null });
        return A.line ? A.line.act : null;
      },
    };
  }
}

// a thing carried on the head sits on top of it, upright, whatever the head's bone does (the clip's nod and turn)
const _h = new THREE.Vector3(), _u = new THREE.Vector3();
export function onHead(mesh, obj, rig, k = 1) {
  const bone = mesh.parent; if (!bone) return;
  if (!rig || !seatAt(rig, _h)) { bone.getWorldPosition(_h); _u.set(0, 1, 0).applyQuaternion(obj.getWorldQuaternion(_oq)); _h.addScaledVector(_u, 0.17 * k); }
  bone.updateWorldMatrix(true, false); bone.worldToLocal(_h); mesh.position.copy(_h);
}

// a cobra, the hood up (a tube along a spiral; encounters.js lays her on a well's rim)
export function makeSnake() {
  const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; const a = t * Math.PI * 3.2; const r = 0.28 - t * 0.12; pts.push(V(Math.cos(a) * r, t < 0.8 ? 0.05 : (t - 0.8) * 2.2, Math.sin(a) * r)); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.035, 6, false);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2a2418, roughness: 0.55 })); m.castShadow = true;
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6).scale(1.3, 1, 0.5), m.material); hood.position.copy(pts[pts.length - 1]).add(V(0, 0.02, 0)); m.add(hood);
  return m;
}
