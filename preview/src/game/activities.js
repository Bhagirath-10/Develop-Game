// Side activities of free roam (doc 02 B4.3, the GTA side jobs and pastimes): repeatable work and contests between the
// story missions, each started at its own spot (a blue "side" blip with its letter and name, a person standing there):
//   C  courier      the palagala at the palace gate gives a sealed palm leaf to carry to a named place before the time
//                   runs out (a timer in the HUD); the pay grows with the time to spare
//   W  malla-yuddha a bout with the wrestler of the school yard for a wager, fists only (the practice bout of melee.js); he grows
//                   stronger with each win
//   A  archery      five arrows at the school's butts against the score of the range's archer, for a wager; rings count
//   R  horse race   round the turning post of the arena road and back against a suta on his own horse, for a wager
//   B  bounty       a wanted dasyu camps at the road cutting by the great banyan: defeat him, take him to the palace
//                   gate alive for the full bounty (slain: half)
// Rewards go through the purse (g.purse.earn / spend, the economy's contract; g.money before it is merged), with a
// little standing with the city and Dharma; each activity keeps its best record in the save (ui/session.js:
// toJson / fromJson) and shows it on the result card.  Nothing starts while a mission runs (or a scene, a choice, a
// random event the player took up); a mission that starts, Esc twice, or walking off the place gives the activity up
// cleanly (the wager is lost).  Cheap: the spots and people are looked at twice a second, the people of a spot are
// only there while the player is within 110 m of it (at most two at a time), one horse is made for the race.
import * as THREE from 'three';
import { flatM } from './mission.js';
import { NAMES, ORGS } from './text.js';
import { JW } from './activities_words.js';
import { loadHorse, makeHorse, animateHorse } from './player/mount.js';
import { MOVES, applyPose, skipped } from './player/body.js';
import { saddleOf, sitOn, wearRiding, swayRiding } from './player/riding.js';
import { withPlace } from './hindi.js';
import { inTopBand } from '../ui/labelzone.js';
import { ActivityTwists } from './activities_twists.js';
import { burns } from '../render/burning.js';
import { Maker, setMeshes } from './scene_places.js';
import { rivalPace, TIRES, FRESH } from './race_pace.js';
import { ridge } from './scene_places_mid.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const r1 = (x) => Math.round(x * 10) / 10;
const _v = new THREE.Vector3();

export const KINDS = ['courier', 'malla', 'archery', 'race', 'bounty'];
const LETTER = { courier: 'C', malla: 'W', archery: 'A', race: 'R', bounty: 'B' };
// where each activity is taken up (game/world/locations.json); the archery spot is the school's shooting line
// a spot beside its place (metres east, north): the wrestling ground in the school yard, clear of the armoury's giver
const SPOT_OFF = { malla: [-16, 4] };
const SPOT = { courier: 'loc_hastinapura_palace_gate', malla: 'loc_school_yard', archery: 'loc_school_range', race: 'loc_arena_road_start', bounty: 'loc_banyan_road_cutting' };
// the people (built bodies in other clothes; linear colours of the cloth materials)
const PEOPLE = {
  courier: { npc: 'npc_x_job_palagala', name: 'n_palagala', body: 'o_armoury_master', colours: { Dhoti: [0.75, 0.72, 0.62], Uttariya: [0.08, 0.16, 0.42], Sash: [0.08, 0.16, 0.42] } },
  malla: { npc: 'npc_x_job_malla', name: 'n_malla', body: 'o_bahu', colours: { Dhoti: [0.45, 0.06, 0.02], Uttariya: [0.45, 0.06, 0.02], Sash: [0.3, 0.2, 0.05] } },
  archery: { npc: 'npc_x_job_archer', name: 'n_archer', body: 'arjuna', colours: { Dhoti: [0.6, 0.55, 0.4], Uttariya: [0.1, 0.25, 0.08], Sash: [0.1, 0.25, 0.08] } },
  race: { npc: 'npc_x_job_rider', name: 'n_rider', body: 'o_bahu', colours: { Dhoti: [0.55, 0.45, 0.25], Uttariya: [0.5, 0.25, 0.02], Sash: [0.5, 0.25, 0.02] } },
  bounty: { npc: 'npc_x_job_dasyu', name: 'n_dasyu', body: 'o_bahu', colours: { Dhoti: [0.06, 0.05, 0.04], Uttariya: [0.12, 0.03, 0.02], Sash: [0.05, 0.05, 0.05] } },
};
// the courier's places (from the palace gate: 300 to 900 m)
const COURIER_TO = ['loc_hastina_steps', 'loc_arena_gate', 'loc_school_kitchen', 'loc_great_banyan_kuru', 'loc_arena_road_stand'];
// their names in the objective, short and in a sentence ("Take the letter to the great banyan", not "… to Great banyan at
// the crossroads" or "… to Stand by the start line")
const COURIER_NAME = { loc_hastina_steps: ['the river steps', 'गंगा घाट'], loc_arena_gate: ['the arena gate', 'रंगभूमि के द्वार'],
  loc_school_kitchen: ['the school kitchen', 'विद्यालय की रसोई'], loc_great_banyan_kuru: ['the great banyan', 'बड़े बरगद'], loc_arena_road_stand: ['the race stand', 'दौड़ के मंच'] };
const GATE = 'loc_hastinapura_palace_gate';
const PRIZE = { malla: 2, archery: 2, race: 3 };          // nishka of the contest's own purse, won with or without a wager
const WAGERS = [2, 5];
const NEAR_M = 110, FAR_M = 160, START_M = 3.2;
const CLEAR_M = 12;                                         // a job's spot at least this far from a mission's place (two rings)
const DHARMA_A_DAY = 3;                                    // the jobs give at most this much Dharma a game day

// the names over the people and in the standing feed (a bout won gives standing with the wrestler: melee.endSpar)
for (const k of KINDS) { const p = PEOPLE[k]; NAMES[p.npc] = { en: JW.en[p.name], hi: JW.hi[p.name] }; ORGS[p.npc] = NAMES[p.npc]; }

const CSS = `
.g-jobcard { position: fixed; right: 16px; top: 34%; width: min(330px, 40vw); padding: 12px 16px; background: linear-gradient(270deg, rgba(14,10,6,0.94), rgba(14,10,6,0.8));
  border-right: 3px solid #4f8fe0; color: #f4ead6; opacity: 0; transform: translateX(16px); transition: opacity 0.4s, transform 0.4s; pointer-events: none; z-index: 5; }
.g-jobcard.on { opacity: 1; transform: none; }
.g-jobcard small { display: block; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #8fb8f0; }
.g-jobcard b.t { display: block; font: 600 22px/1.2 var(--serif, Georgia, serif); margin: 2px 0 6px; }
.g-jobcard .res { font-weight: 600; color: #fff3cf; margin-bottom: 6px; } .g-jobcard .res.bad { color: #ff9c84; }
.g-jobcard .row { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; padding: 2px 0; border-top: 1px solid rgba(244,234,214,0.12); }
.g-jobcard .row span { color: #c9bda3; } .g-jobcard .nb { color: #f0c24a; font-weight: 700; }
.g-jobstat { display: none; margin: 0 auto 4px; width: fit-content; padding: 3px 12px; background: rgba(12,9,6,0.72); border-left: 3px solid #4f8fe0; color: #f4ead6; font-size: 14px; font-variant-numeric: tabular-nums; }
.g-jobstat.on { display: block; }
`;

export class Activities {
  constructor(g) {
    this.g = g; this.run = null; this.menu = null; this.offered = null; this.people = new Map(); this.acc = 1; this.simT = 0;
    this.cool = {}; this.lastTo = null; this.escT = 0; this.statText = null; this.labelKind = null;
    this.reset();
    this.tw = new ActivityTwists(this);          // the twists and metals of the jobs (activities_twists.js)
    const hud = g.hud;
    if (!document.getElementById('g-jobs-css')) { const s = document.createElement('style'); s.id = 'g-jobs-css'; s.textContent = CSS; document.head.appendChild(s); }
    this.card = document.createElement('div'); this.card.className = 'g-jobcard'; hud.root.appendChild(this.card);
    this.stat = document.createElement('div'); this.stat.className = 'g-jobstat'; (hud.objBox.parentNode || hud.bottom).insertBefore(this.stat, hud.objBox);
    const b = g.bus;
    b.on('TargetHit', () => this.onArrow());
    b.on('MinigameResult', (e) => { if (e.objectiveId === 'job_archery') this.archeryDone(); });
    b.on('NpcDown', (e) => { const r = this.run; if (r && r.kind === 'bounty' && e.entityId === r.npc) { r.downed = e.killed ? 'slain' : 'alive'; } });
    // beaten down by the bandit: the bounty is lost for now (he got up with a little health between the same three men and
    // fell again, over and over: a first player never came out of it)
    b.on('PlayerDied', () => { const r = this.run; if (r && r.kind === 'bounty' && r.stage === 'fight') r.beaten = true; });
    b.on('MissionStarted', () => { if (this.run) this.abandon('mission_started'); this.closeMenu(); });
  }
  // the records (kept in the save) and everything back to a new game
  reset() {
    if (this.run) this.abandon(null, true);
    this.closeMenu && this.closeMenu();
    this.rec = { courier: { runs: 0, best: {} }, malla: { bouts: 0, wins: 0, best: null }, archery: { rounds: 0, wins: 0, best: null }, race: { races: 0, wins: 0, best: null }, bounty: { taken: 0, alive: 0 } };
    this.dharmaDay = { day: -1, n: 0 }; this.cool = {};
  }
  toJson() { return { v: 1, rec: JSON.parse(JSON.stringify(this.rec)) }; }
  fromJson(j) {
    this.reset();
    if (j && j.rec) for (const k of KINDS) if (j.rec[k]) Object.assign(this.rec[k], JSON.parse(JSON.stringify(j.rec[k])));
  }

  // ------------------------------------------------------------ words, money, Dharma
  get hero() { return this.g.c.heroControls || null; }
  get lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k, vars) { let s = (JW[this.lang] && JW[this.lang][k]) ?? JW.en[k] ?? k; if (vars && vars.place) s = withPlace(s, vars.place); if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b); return s; }
  money(n) {
    const whole = Math.floor(n + 1e-9), k = Math.round((n - whole) * 100);
    return [whole ? `${whole} ${this.w('nishka')}` : '', k ? `${k} ${this.w('krishnala')}` : ''].filter(Boolean).join(' ') || `0 ${this.w('nishka')}`;
  }
  canPay(n) { const g = this.g; return g.purse ? g.purse.can(n) : g.money >= n - 1e-9; }
  spend(n, why) {
    const g = this.g; if (n <= 0) return true;
    if (g.purse) return g.purse.spend(n, why);
    if (g.money < n - 1e-9) return false;
    g.money = Math.round((g.money - n) * 100) / 100; g.hud.toast(this.w('stake_paid', { n }), 2); return true;
  }
  earn(n, why) {
    const g = this.g; if (n <= 0) return;
    if (g.purse) g.purse.earn(n, why);
    else { g.money = Math.round((g.money + n) * 100) / 100; g.hud.toast(`+${this.money(n)}`, 2.5); }
  }
  dharma(n, whyKey) {
    const g = this.g; if (!n) return;
    if (n > 0) { const day = g.sys.day; if (this.dharmaDay.day !== day) this.dharmaDay = { day, n: 0 }; n = Math.min(n, DHARMA_A_DAY - this.dharmaDay.n); if (n <= 0) return; this.dharmaDay.n += n; }
    g.progress.dharma = Math.max(-100, Math.min(100, g.progress.dharma + n));
    if (g.campaign) g.campaign.lastReason = { kind: 'deed', text: this.w(whyKey) };
    else g.hud.toast(`Dharma ${n > 0 ? '+' : ''}${n}`, 1.5);
    g.bus.emit('DharmaChanged', { amount: n, reason: whyKey });
  }
  standing(n) {
    const g = this.g; g.progress.standing.city = (g.progress.standing.city || 0) + n;
    if (g.campaign && !g.campaign.lastReason) g.campaign.lastReason = { kind: 'deed', text: this.w('city_talks') };
  }

  // ------------------------------------------------------------ places
  spotKm(kind) {
    const g = this.g;
    if (this.spotCache && this.spotCache[kind]) return this.spotCache[kind];
    let base = null;
    if (kind === 'archery') { if (!g.rangeAt) return null; base = g.rangeAt.clone().addScaledVector(g.rangePerp, -1.2); }
    else {
      const off = SPOT_OFF[kind];
      base = g.locF0(SPOT[kind]); if (!base) return null;
      if (off) base = g.free(base.add(V(off[0], 0, -off[1])), 25, 3);
    }
    const km0 = g.f0ToKm(base);
    // the tile is on its way: the plain spot for now.  A place on no built tile (the arena road in a small build) never
    // gets one: cleared of the missions' places as it is
    if (!g.world.tileAt(km0.x, km0.y) && g.sys.builtTile(km0)) return km0;
    const km = kind === 'bounty' ? km0 : g.f0ToKm(this.clearOf(kind, g.onGround(base)));
    (this.spotCache = this.spotCache || {})[kind] = km;                // kept once its tile is there
    return km;
  }
  // a job's spot kept clear of the story's and the side work's places, so no two rings lie on one spot (the palace
  // courier and the chamberlain's side mission at the palace gate, the archery contest and the archery side mission at
  // the range, the horse race and the chariot race at the start line): moved along the shooting line, back down the
  // race road, else to the open ground round it
  clearOf(kind, at) {
    const g = this.g, cam = g.campaign; if (!cam || !cam.data) return at;
    const near = []; const km0 = g.f0ToKm(at);
    for (const m of cam.data.missions || []) {
      if (!m.place || m.kind === 'random_event' || m.ask === false) continue;
      const raw = g.rawLocation(m.place, 0) ?? g.sys.rawPlace(m.place); if (!raw || flatM(raw, km0) > 80) continue;          // (metres)
      near.push(g.kmToF0(raw));
    }
    const ok = (p) => near.every((q) => flat(p).distanceTo(flat(q)) >= CLEAR_M);
    if (ok(at)) return at;
    let dirs = [V(1, 0, 0), V(0, 0, 1), V(-1, 0, 0), V(0, 0, -1), V(0.7, 0, 0.7), V(-0.7, 0, 0.7), V(0.7, 0, -0.7), V(-0.7, 0, -0.7)];
    if (kind === 'archery') dirs = [g.rangePerp.clone().negate(), g.rangePerp.clone()];
    if (kind === 'race') { const P = g.locF0('loc_arena_road_post'); if (P) { const back = flat(at).sub(flat(P)).normalize(); dirs = [back, ...dirs]; } }
    for (const dist of [CLEAR_M + 2, CLEAR_M + 6, CLEAR_M + 10]) for (const d of dirs) {
      const q = at.clone().addScaledVector(d, dist);
      const p = kind === 'archery' || !g.world.tileAt(km0.x, km0.y) ? q : g.free(q, 4, 2);
      if (ok(p) && flat(p).distanceTo(flat(q)) < 4.5) return g.onGround(p);
    }
    return at;
  }
  spotF0(kind) { const k = this.spotKm(kind); return k ? this.g.onGround(this.g.kmToF0(k)) : null; }
  // may nothing start now?  (a mission, a scene, a choice, a random event taken up, the mission's own archery, a bout)
  blocked() {
    const g = this.g, h = this.hero;
    if (g.runner.busy || g.inputLocked() || g.endingRunning || g.coldOpen || g.cine) return true;
    if (g.campaign && g.campaign.live && g.campaign.live.started) return true;
    if (g.arch && !(this.run && this.run.kind === 'archery')) return true;
    if (h && [...h.melee.spars.values()].some((s) => !s.over)) return true;
    return false;
  }
  available(kind) { return !(this.cool[kind] > this.simT); }

  // ------------------------------------------------------------ the people at the spots
  spawnPerson(kind, at, yaw) {
    const g = this.g, P = PEOPLE[kind]; const sys = g.sys; const orig = sys.specFor;
    sys.specFor = () => ({ char: null, fallback: { char: P.body, colours: P.colours } });
    let id; try { id = g.spawnNpc({ npcId: P.npc, model: 'job_' + kind, location: null, entityId: 'job_' + kind + '_' + (g.nextId) }); } finally { sys.specFor = orig; }
    const n = g.npcs.get(id); n.standIn = false; n.job = kind;
    const p = g.onGround(g.free(at.clone(), 3, 0.5)); g.placeNpc(n, p); n.home = p.clone();
    if (yaw !== undefined) { n.yaw = yaw; n.obj.rotation.y = yaw; }
    this.people.set(kind, n);
    return n;
  }
  despawnPerson(kind) { const n = this.people.get(kind); if (!n) return; this.people.delete(kind); this.g.despawnNpc(n.id); }
  clearPeople() { for (const k of [...this.people.keys()]) this.despawnPerson(k); this.clearHorse(); }
  personSpot(kind) {
    const g = this.g, at = this.spotF0(kind); if (!at) return null;
    if (kind === 'archery') return at.clone().addScaledVector(g.rangeDir, -3).addScaledVector(g.rangePerp, -1.5);
    if (kind === 'race') return at.clone().add(V(3.5, 0, 0));
    return at.clone().add(V(1.6, 0, 1.2));
  }

  // ------------------------------------------------------------ every logic step (game.step)
  tick(dt) {
    const g = this.g; this.simT += dt; this.escT = Math.max(0, this.escT - dt);
    if (this.cardLeft > 0 && (this.cardLeft -= dt) <= 0) this.card.classList.remove('on');
    if (g.runner.busy || g.endingRunning || g.coldOpen) {
      if (this.run) this.abandon('mission_started');
      if (this.offered || this.people.size || this.blipsOn) { this.offered = null; this.clearPeople(); this.blips(false); this.closeMenu(); }
      this.label(null); return;
    }
    if (this.run) this.update(dt);
    this.acc += dt; if (this.acc >= 0.5) { this.acc = 0; this.slow(); }
    this.label(this.run || this.menu ? null : this.labelKind);
  }
  // twice a second: blips, people, the offer
  slow() {
    const g = this.g; const me = g.heroF0();
    this.blips(!this.run);
    let near = null, nearD = 1e9;
    for (const k of KINDS) {
      const at = this.spotF0(k); if (!at) continue;
      const d = flat(at).distanceTo(flat(me));
      const inUse = this.run && this.run.kind === k;
      // the people: there while the player is near (the race's rider and the dasyu are the run's own)
      if (k !== 'bounty') {
        if (!this.people.has(k) && d < NEAR_M && this.people.size < 2 && this.available(k) && this.simT > 6) {
          const sp = this.personSpot(k); if (sp) this.spawnPerson(k, sp, k === 'archery' ? Math.atan2(g.rangeDir.x, g.rangeDir.z) : undefined);
        } else if (this.people.has(k) && d > FAR_M && !inUse) this.despawnPerson(k);
      }
      if (d < nearD && this.available(k)) { nearD = d; near = k; }
    }
    this.labelKind = nearD < 70 ? near : null;
    this.tw.dress();
    // the offer: standing on a spot (or by its person), nothing else going on
    let off = null;
    if (!this.run && !this.blocked()) {
      for (const k of KINDS) {
        if (k === 'bounty' || !this.available(k)) continue;
        const at = this.spotF0(k); const n = this.people.get(k);
        if ((at && flat(at).distanceTo(flat(me)) < START_M) || (n && flat(n.pos).distanceTo(flat(me)) < 2.4)) { off = k; break; }
      }
      // the bounty starts when the player walks into the camp
      const camp = this.spotF0('bounty');
      if (!off && camp && this.available('bounty') && flat(camp).distanceTo(flat(me)) < 40) { this.start('bounty', 0); return; }
    }
    if (off !== this.offered) { this.offered = off; if (!off) this.closeMenu(); }
  }
  blips(on) {
    const hud = this.g.hud; this.blipsOn = on;
    for (const k of KINDS) {
      const id = 'job:' + k; const km = on && this.available(k) ? this.spotKm(k) : null;
      if (km) hud.setBlip(id, { pos: km, kind: 'side', letter: LETTER[k], label: this.w(k), job: k });
      else hud.clearBlip(id);
    }
  }
  // the name over the nearest spot (like the place label of a mission)
  label(kind) {
    const g = this.g;
    let el = this.labelEl;
    if (!el) { const box = document.getElementById('labels'); if (!box) return; el = this.labelEl = document.createElement('div'); el.className = 'label poi g-place g-joblabel'; box.appendChild(el); }
    let show = false;
    if (kind && !g.cine && g.c.labels?.visible !== false) {
      const p = this.spotF0(kind);
      if (p) {
        const v = g.sceneOf(p).add(V(0, 4.2, 0)); const dist = flat(v).distanceTo(flat(g.state.pos)); v.project(g.camera);
        show = dist > 3 && v.z < 1 && v.z > -1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 && !inTopBand((-v.y * 0.5 + 0.5) * innerHeight);
        if (show) { const t = this.w(kind); if (el.textContent !== t) el.textContent = t; el.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`; el.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`; }
      }
    }
    el.style.display = show ? 'block' : 'none';
  }

  // ------------------------------------------------------------ prompt, interact, keys, Esc
  wantsInteract() { return !!(this.offered && !this.run && !this.blocked()); }
  // the prompt: the offer; '' hides the mission's talk prompt over the opponent of a bout or the dasyu; null: none of ours
  promptText() {
    if (this.run && (this.run.kind === 'malla' || (this.run.kind === 'bounty' && this.run.stage === 'fight'))) return '';
    if (this.menu) return this.w('leave');          // (the round button closes the board: it said Talk)
    if (this.run || !this.wantsInteract()) return null;
    return `${this.w(this.offered === 'courier' ? 'take' : 'join')}: ${this.w(this.offered)}`;
  }
  interact() {
    if (this.menu) { this.closeMenu(); return true; }
    if (this.run && this.run.kind === 'malla') return true;       // no greeting in the middle of a bout
    if (!this.wantsInteract()) return false;
    this.openMenu(this.offered); return true;
  }
  openMenu(kind) {
    const g = this.g, h = this.hero;
    if (h && kind !== 'race' && (h.mount.riding || h.mount.driving)) { g.hud.toast(this.w('get_off_horse'), 2); return; }
    const list = [];
    if (kind === 'courier') list.push({ id: 'go:0', label: this.w('take_message') });
    else {
      list.push({ id: 'go:0', label: `${this.w('no_wager')} · +${this.money(PRIZE[kind])}` });
      for (const n of WAGERS) { const ok = this.canPay(n); list.push({ id: ok ? 'go:' + n : 'no:' + n, label: `${this.w('wager_n', { n })}${ok ? '' : ' ' + this.w('not_enough')}` }); }
    }
    list.push({ id: 'leave', label: this.w('leave') });
    this.menu = { kind, list };
    this.card.classList.remove('on'); this.cardLeft = 0;          // the last round's card lay over the question and the first answers
    g.hud.choices(list, (id) => this.pick(id), { q: `${this.w(kind)}: ${this.w('q_' + kind)}` });          // ("No bet · +2 nishka" alone did not say for what)
    const n = this.people.get(kind); if (n) n.lookUntil = performance.now() + 4000;
  }
  closeMenu() { if (!this.menu) return; this.menu = null; if (!this.g.choice) this.g.hud.choices(null); }
  pick(id) {
    const m = this.menu; if (!m) return;
    if (id.startsWith('no:')) { this.g.hud.toast(this.w('not_enough'), 1.5); return; }
    this.closeMenu();
    if (id.startsWith('go:')) this.start(m.kind, Number(id.slice(3)));
  }
  key(e) {
    if (this.menu && /^Digit[1-9]$/.test(e.code)) { const c = this.menu.list[Number(e.code.slice(5)) - 1]; if (c) this.pick(c.id); return true; }
    return false;
  }
  // Esc: closes the wager board; in an activity the first press asks, the second gives it up
  back() {
    if (this.menu) { this.closeMenu(); return true; }
    if (!this.run) return false;
    if (this.escT > 0) { this.abandon('abandoned'); return true; }
    this.escT = 3; this.g.hud.showWarning(this.w('esc_again'), 0); clearTimeout(this._escTO);
    this._escTO = setTimeout(() => { if (this.g.hud.lastWarning === this.w('esc_again')) this.g.hud.showWarning(null); }, 3000);
    return true;
  }

  // ------------------------------------------------------------ start, update, end
  start(kind, wager) {
    const g = this.g, h = this.hero;
    if (this.run || this.blocked()) return false;
    if (wager > 0 && !this.spend(wager, 'wager: ' + kind)) { g.hud.toast(this.w('not_enough'), 1.5); return false; }
    const r = this.run = { kind, wager, t: 0, stage: 'run' };
    this.card.classList.remove('on'); this.cardLeft = 0;            // the last job's card goes when a new one starts
    this.blips(false); this.offered = null;
    const hud = g.hud;
    if (kind === 'courier') {
      const from = g.location(GATE);
      const opts = COURIER_TO.filter((id) => id !== this.lastTo).map((id) => ({ id, km: g.location(id) })).filter((x) => x.km && flatM(from, x.km) > 200 && flatM(from, x.km) < 1100);
      const to = opts[Math.floor(Math.random() * opts.length)] || { id: 'loc_hastina_steps', km: g.location('loc_hastina_steps') };
      this.lastTo = to.id;
      const d = flatM(g.hub.world.playerPosition(), to.km);
      Object.assign(r, { to: to.id, toKm: to.km, dist: d, limit: Math.round(25 + d * 1.45 / 3.6), left: 0 });
      r.left = r.limit;
      hud.setBlip('job:target', { pos: to.km, kind: 'objective', location: to.id, radius: 6 });
      this.objective(() => this.w('o_courier', { place: COURIER_NAME[to.id] ? COURIER_NAME[to.id][this.lang === 'hi' ? 1 : 0] : this.placeName(to.id) }));
      hud.showTimer('job', this.w('courier_short'), r.left);
    } else if (kind === 'malla') {
      const n = this.people.get('malla') || this.spawnPerson('malla', this.personSpot('malla'));
      const a = h.actorFor('mission', n); r.npc = n.id; r.actor = a;
      h.melee.startSpar(a);
      const sp = h.melee.spars.get(a.id); r.hp0 = sp.hp = 100 + 20 * Math.min(3, this.rec.malla.wins);
      r.centre = this.spotF0('malla');
      this.objective(() => this.w('o_malla', { name: a.name() }));
    } else if (kind === 'archery') {
      const p = g.rangeAt.clone().addScaledVector(g.rangePerp, -1.2); g.onGround(p);
      const yaw = Math.atan2(g.rangeDir.x, g.rangeDir.z);
      if (h && (h.mount.riding || h.mount.driving)) { this.run = null; return false; }
      g.placeHero(p, yaw);
      r.rival = Math.min(46, 24 + 3 * Math.min(4, this.rec.archery.wins) + Math.floor(Math.random() * 7) - 3);
      r.score = 0; r.line = p.clone();
      g.startArchery({ objectiveId: 'job_archery', minigame: 'job_archery', params: { arrows: 5 } });
      if (g.arch) { g.arch.need = 5; g.arch.total = g.arch.left = 5; }
      this.objective(() => this.w('o_archery', { score: r.rival }));
    } else if (kind === 'race') {
      const A = this.spotF0('race'), P = g.locF0('loc_arena_road_post');
      r.route = [A.clone(), P.clone(), A.clone()]; r.marks = [P.clone(), A.clone()]; r.next = 0;
      r.len = flat(A).distanceTo(flat(P)) * 2;
      r.rd = 0; r.rv = 0; r.stage = 'mount'; r.count = 3;
      this.makeRival(); if (h && h.rides) h.rides.course = { a: r.route[0].clone(), b: r.route[1].clone() };          // (nobody else rides or stands with his horse on the course: rides.js aside)
      this.objective(() => this.w('o_race_mount'));
    } else if (kind === 'bounty') {
      const camp = this.spotF0('bounty');
      const n = this.spawnPerson('bounty', camp.clone().add(V(4, 0, 2)));
      n.hp = 60; n.task = 'fight_player'; r.npc = n.id; r.camp = camp; r.downed = null; r.stage = 'fight';
      this.makeCamp(camp);
      hud.setBlip('job:target', { pos: this.spotKm('bounty'), kind: 'objective', radius: 20 });
      this.objective(() => this.w('o_bounty', { name: g.hud.name(n.npcId) }));
      hud.toast(this.w('bounty_seen'), 3);
    }
    this.tw.begin(r);
    g.bus.emit('ActivityStarted', { kind, wager });
    return true;
  }
  // f: makes the line (again in the new language, relabel)
  objective(f) { this.objFn = f; const text = f(); this.objText = text; this.g.hud.setObjective(text, 'job'); }
  relabel() { if (this.run && this.objFn && this.objText && this.g.hud.render.objective === this.objText) this.objective(this.objFn); }
  status(text) {
    if (text === this.statText) return; this.statText = text;
    this.stat.textContent = text || ''; this.stat.classList.toggle('on', !!text);
  }
  placeName(id) { const l = this.g.locs.get(id); return l && l.name ? (this.lang === 'hi' ? l.name.hi || l.name.en : l.name.en) : id; }
  update(dt) {
    const r = this.run, g = this.g, h = this.hero; r.t += dt;
    if (r.beaten && h && h.hp() > 0) { this.finish(false, { res: this.w('r_bounty_lost') }); return; }      // (as he gets up again: the camp is gone)
    if (!this.tw.pre(dt, r)) return;
    const me = g.heroF0();
    switch (r.kind) {
      case 'courier': {
        r.left -= dt; g.hud.showTimer('job', this.w('courier_short'), r.left);
        if (flatM(g.hub.world.playerPosition(), r.toKm) <= 6) {
          const frac = Math.max(0, r.left / r.limit); const pay = Math.round((1 + 2 * frac) * 10) / 10;
          const best = this.rec.courier.best[r.to]; const nb = best == null || r.t < best;
          this.rec.courier.runs++; if (nb) this.rec.courier.best[r.to] = r1(r.t);
          this.earn(pay, 'courier'); this.dharma(1, 'why_word'); this.standing(1);
          this.finish(true, { res: this.w('delivered'), pay, rows: [[this.w('time'), fmt(r.t)], [this.w('best'), fmt(this.rec.courier.best[r.to]) + ` · ${this.placeName(r.to)}`]], nb });
        } else if (r.left <= 0) this.finish(false, { res: this.w('too_late'), rows: [[this.w('best'), this.rec.courier.best[r.to] != null ? fmt(this.rec.courier.best[r.to]) : this.w('record_none')]] });
        break;
      }
      case 'malla': {
        const sp = h.melee.spars.get(r.actor.id);
        if (!sp) { this.abandon('abandoned'); break; }
        if (h.weapons.drawn && h.weapons.current !== 'fists') { if (!sp.over) h.melee.endSpar(sp, false); this.finish(false, { res: this.w('foul') }); break; }
        if (flat(me).distanceTo(flat(r.centre)) > 24) { this.abandon('left_area'); break; }
        this.status(this.w('s_bout', { name: r.actor.name(), hp: `${Math.max(0, Math.round((sp.hp / r.hp0) * 100))}%` }));
        if (sp.over) {
          const won = sp.hp <= 0; this.rec.malla.bouts++;
          if (won) {
            this.rec.malla.wins++; const nb = this.rec.malla.best == null || r.t < this.rec.malla.best; if (nb) this.rec.malla.best = r1(r.t);
            const pay = PRIZE.malla + r.wager * 2; this.earn(pay, 'wrestling'); this.standing(1);
            this.finish(true, { res: this.w('won'), pay, rows: [[this.w('time'), fmt(r.t)], [this.w('wins'), String(this.rec.malla.wins)], [this.w('best'), fmt(this.rec.malla.best)]], nb });
          } else this.finish(false, { res: this.w('lost'), rows: [[this.w('best'), this.rec.malla.best != null ? fmt(this.rec.malla.best) : this.w('record_none')]] });
        }
        break;
      }
      case 'archery': {
        if (!g.arch && !r.ended) { this.abandon('abandoned'); break; }
        if (flat(me).distanceTo(flat(r.line)) > 25) { this.abandon('left_area'); break; }
        this.status(this.w('s_score', { a: r.score, b: r.rival }));
        break;
      }
      case 'race': this.updateRace(dt, r, me); break;
      case 'bounty': {
        const n = g.npcs.get(r.npc);
        if (!n) { this.abandon('abandoned'); break; }
        if (r.stage === 'fight') {
          if (r.downed === 'slain' || n.dead) {
            this.rec.bounty.taken++; const pay = 4; this.earn(pay, 'bounty');
            this.finish(true, { res: this.w('r_bounty_slain'), pay, rows: [[this.w('taken'), String(this.rec.bounty.taken)]] });
          } else if (r.downed === 'alive' || n.down) {
            // bound: he gets up and walks with the player to the palace gate
            n.down = false; n.hp = 100; n.task = 'follow_player'; if (n.obj) n.obj.rotation.z = 0;
            r.stage = 'bring'; g.hud.toast(this.w('bounty_bound'), 3);
            g.hud.setBlip('job:target', { pos: g.location(GATE), kind: 'objective', location: GATE, radius: 8 });
            this.objective(() => this.w('o_bounty_bring', { name: g.hud.name(n.npcId) }));
          } else if (flat(me).distanceTo(flat(r.camp)) > 150) this.abandon('left_area');
        } else if (r.stage === 'bring') {
          const gate = g.locF0(GATE);
          if (flat(me).distanceTo(flat(gate)) < 8 && flat(n.pos).distanceTo(flat(me)) < 16) {
            this.rec.bounty.taken++; this.rec.bounty.alive++; const pay = 8; this.earn(pay, 'bounty');
            this.dharma(2, 'why_alive'); this.standing(2);
            this.finish(true, { res: this.w('r_bounty_alive'), pay, rows: [[this.w('taken'), String(this.rec.bounty.taken)]] });
          }
        }
        break;
      }
    }
    if (this.run === r) this.tw.post(dt, r);
  }
  // ---- the race: the rider's horse along the route, the player's marks
  updateRace(dt, r, me) {
    const g = this.g, h = this.hero;
    const riding = !!(h && h.mount.riding);
    if (r.stage === 'mount') {
      this.placeRival(r, 0, dt, 0);
      if (riding && flat(me).distanceTo(flat(r.route[0])) < 20) { r.stage = 'count'; r.count = 3; this.status(this.w('s_countdown', { n: 3 })); g.hud.toast(this.w('race_tip'), 3); }
      else this.status(this.w(riding ? 'o_race_mount' : 'on_horse_needed'));
      if (flat(me).distanceTo(flat(r.route[0])) > 300) this.abandon('left_area');
      return;
    }
    if (r.stage === 'count') {
      r.count -= dt; this.placeRival(r, 0, dt, 0);
      // (he may have come from any side: while they count, a standing horse and the look turn to the post, or the other was off before he had found it)
      if (riding && h.mount.horse && !h.mount.gait) { const x = h.mount.horse, m = r.marks[0], to = Math.atan2(m.x - me.x, m.z - me.z), k = Math.min(1, dt * 2.5), by = (a) => { const d = to - a; return Math.atan2(Math.sin(d), Math.cos(d)) * k; }; x.yaw += by(x.yaw); h.state.yaw = x.yaw; h.state.camYaw += by(h.state.camYaw); }
      if (r.count > 0) { this.status(this.w('s_countdown', { n: Math.ceil(r.count) })); return; }
      r.stage = 'go'; r.t = 0; g.hud.toast(this.w('go'), 1.2); if (h) h.mount.racing = true; if (h && h.mount.horse) { h.mount.horse.stamina = 100; h.mount.horse.spent = false; } this.objective(() => this.w('o_race'));          // (every horse starts fresh)
      g.hud.setBlip('job:target', { pos: g.f0ToKm(r.marks[0]), kind: 'objective', radius: 12 });
      return;
    }
    if (h) this.breathWords(r, h);
    // the rider: he gallops and rests his horse by turns (race_pace.js), up to speed in 4 s, a little slower round the post
    const v = rivalPace(r, dt, this.rec.race.wins, document.body.dataset.difficulty); if (r.rests && !r.saidRest && r.rd < r.len * 0.9) { r.saidRest = true; g.hud.toast(this.w('rival_rests'), 2); }
    const nearPost = Math.abs(r.rd - r.len / 2) < 15;
    r.rv += ((nearPost ? v * 0.55 : v) - r.rv) * Math.min(1, dt * 0.8);
    r.rd = Math.min(r.len, r.rd + r.rv * dt);
    this.placeRival(r, r.rd, dt, r.rv);
    // the player's marks
    if (flat(me).distanceTo(flat(r.marks[r.next])) <= 12) {
      r.next++;
      if (r.next < r.marks.length) g.hud.setBlip('job:target', { pos: g.f0ToKm(r.marks[r.next]), kind: 'objective', radius: 12 });
    }
    // how far ahead or behind the rider is (metres of route)
    const mine = this.routeDone(r, me);
    const gap = Math.round(r.rd - mine);
    this.status(`${this.w('s_race_mark', { a: Math.min(r.next + 1, r.marks.length), b: r.marks.length })} · ${gap >= 0 ? this.w('s_rival_ahead', { m: gap }) : this.w('s_rival_behind', { m: -gap })} · ${fmt(r.t)}`);
    if (r.next >= r.marks.length) {
      this.rec.race.races++; this.rec.race.wins++;
      const nb = this.rec.race.best == null || r.t < this.rec.race.best; if (nb) this.rec.race.best = r1(r.t);
      const pay = PRIZE.race + r.wager * 2; this.earn(pay, 'horse race'); this.standing(1);
      this.finish(true, { res: this.w('won'), pay, rows: [[this.w('time'), fmt(r.t)], [this.w('wins'), String(this.rec.race.wins)], [this.w('best'), fmt(this.rec.race.best)]], nb });
    } else if (r.rd >= r.len) {
      this.rec.race.races++;
      this.finish(false, { res: this.w('r_rival_first'), rows: [[this.w('best'), this.rec.race.best != null ? fmt(this.rec.race.best) : this.w('record_none')]] });
    } else if (this.offRoute(r, me) > 300) this.abandon('left_area');
  }
  // what to do with the horse, said when it is time to do it (and not again and again: once each time his breath goes down or is back)
  breathWords(r, h) {
    const m = h.mount, x = m.horse, dev = h.input.device, on = dev === 'pad' ? '_pad' : dev === 'touch' ? '' : '_kb'; if (!x || !m.riding) return;
    if (x.spent) { if (!r.saidSpent) { r.saidSpent = true; r.told = 'ease'; this.g.hud.toast(this.w('spent'), 2.5); } return; } r.saidSpent = false;
    if (r.told !== 'ease' && m.gait === 4 && x.stamina < TIRES) { r.told = 'ease'; this.g.hud.toast(this.w('ease', { b: this.w('slow' + on) }), 2.5); }
    else if (r.told === 'ease' && x.stamina > FRESH) { r.told = 'go'; if (m.gait < 4) this.g.hud.toast(this.w('again', { b: this.w('fast' + on) }), 2.5); }
  }
  routeAt(r, d, out) {
    for (let i = 0; i < r.route.length - 1; i++) { const a = r.route[i], b = r.route[i + 1]; const L = flat(a).distanceTo(flat(b)); if (d <= L || i === r.route.length - 2) { const k = L > 0 ? Math.min(1, d / L) : 1; out.lerpVectors(a, b, k); return { i, dir: yawTo(a, b) }; } d -= L; }
    out.copy(r.route[0]); return { i: 0, dir: 0 };
  }
  routeDone(r, me) {
    // the player's progress: the half he is on (the marks passed) and how far along it
    const half = r.len / 2; const a = r.route[r.next >= 1 ? 1 : 0], b = r.route[r.next >= 1 ? 2 : 1];
    const ab = flat(b).sub(flat(a)); const L = ab.length() || 1; const k = THREE.MathUtils.clamp(flat(me).sub(flat(a)).dot(ab) / (L * L), 0, 1);
    return (r.next >= 1 ? half : 0) + k * half;
  }
  offRoute(r, me) { const a = flat(r.route[0]), b = flat(r.route[1]); const ab = b.clone().sub(a); const k = THREE.MathUtils.clamp(flat(me).sub(a).dot(ab) / ab.lengthSq(), 0, 1); return a.addScaledVector(ab, k).distanceTo(flat(me)); }
  makeRival() {
    const g = this.g, r = this.run;
    const n = this.people.get('race') || this.spawnPerson('race', this.personSpot('race')); r.npc = n.id;
    const h = this.hero; if (!h) return;
    loadHorse(h.base, h.world).then((src) => {
      if (this.run !== r) return;
      const H = makeHorse(src); g.root.add(H.o); this.horse = { H, yaw: 0 };
    }).catch(() => {});
  }
  placeRival(r, d, dt, speed) {
    const g = this.g; const n = g.npcs.get(r.npc); if (!n) return;
    const side = V(-Math.cos(yawTo(r.route[0], r.route[1])), 0, Math.sin(yawTo(r.route[0], r.route[1])));
    const p = _v; const at = this.routeAt(r, d, p);
    p.addScaledVector(side, at.i === 0 ? 4 : -4); g.onGround(p);
    const x = this.horse;
    const yaw = at.dir;
    if (x) {
      x.yaw += Math.atan2(Math.sin(yaw - x.yaw), Math.cos(yaw - x.yaw)) * Math.min(1, dt * 4);
      x.H.o.position.copy(p); x.H.o.rotation.y = x.yaw; animateHorse(x.H, speed, dt);
      // the rider in the saddle (player/riding.js)
      const rig = n.rig, sd = rig && saddleOf(x.H.o);
      if (sd) g.root.worldToLocal(sitOn(n.pos, sd, rig, speed)); else n.pos.copy(p).add(V(0, 0.4, 0));
      n.yaw = x.yaw; n.faceTarget = n.pos.clone().add(V(Math.sin(x.yaw) * 10, 0, Math.cos(x.yaw) * 10));
      n.obj.position.copy(n.pos); n.obj.rotation.y = n.yaw;
      if (rig && !skipped(rig)) { wearRiding(rig, sd, MOVES.ride.legs); applyPose(rig, n.obj, MOVES.ride); swayRiding(rig, speed, performance.now() / 1000); }
    } else { n.pos.copy(p); n.obj.position.copy(p); }
  }
  clearHorse() { if (this.horse) { this.g.root.remove(this.horse.H.o); this.horse = null; } }
  // the dasyu's camp: a lean-to and a fire ring (two draws), only while the bounty runs
  makeCamp(at) {
    this.clearCamp();
    const grp = new THREE.Group();
    // the ridge tent of the story's camps in old brown cloth: its own had one flat colour, from the side a plain yellow box
    const T = new Maker(() => 0); ridge(T, -2.8, -1.8, 0.5, 0x8d7550, 0x5c3b26, 3, 3.4, 1.9); grp.add(...setMeshes(T, this.g));
    const fire = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 5, 9).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3330, roughness: 1, emissive: 0x401000 }));
    fire.position.set(0.5, 0.08, 0.5);
    // the embers and a low flame in the ring, and two logs to sit on
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 6), new THREE.MeshStandardMaterial({ color: 0xff8a2a, emissive: 0xff5a10, emissiveIntensity: 1.6, roughness: 1 }));
    flame.position.set(0.5, 0.32, 0.5); burns(flame, 'fire', 0.5);
    const logs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 6).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 1 }));
    logs.position.set(0.5, 0.16, 2.0);
    grp.add(fire, flame, logs); grp.position.copy(at); this.g.root.add(grp); this.camp = grp;
  }
  clearCamp() { if (this.camp) { this.g.root.remove(this.camp); this.camp.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.camp = null; } }

  // ---- archery: each arrow in a butt scores by its ring (the miss distance of its line from the centre)
  onArrow() {
    const r = this.run, g = this.g; if (!r || r.kind !== 'archery' || !g.arch) return;
    const a = g.flight.stuck[g.flight.stuck.length - 1]; if (!a || !a.target || !a.target.centre) return;
    const dir = a.vel.clone().normalize(); const off = a.target.centre.clone().sub(a.pos); const miss = off.clone().sub(dir.multiplyScalar(off.dot(dir))).length();
    const pts = miss <= 0.08 ? 10 : miss <= 0.2 ? 8 : miss <= 0.34 ? 6 : miss <= 0.5 ? 4 : 2;
    r.score += pts; g.hud.toast(`+${pts}`, 1.2);
  }
  archeryDone() {
    const r = this.run; if (!r || r.kind !== 'archery' || r.ended) return;
    r.ended = true; this.rec.archery.rounds++;
    const nb = r.score > (this.rec.archery.best ?? 0); if (nb || this.rec.archery.best == null) this.rec.archery.best = r.score;
    const rows = [[this.w('score'), `${r.score} / 50`], [this.w('best'), `${this.rec.archery.best}`]];
    if (r.score > r.rival) {
      this.rec.archery.wins++; const pay = PRIZE.archery + r.wager * 2; this.earn(pay, 'archery'); this.standing(1);
      this.finish(true, { res: `${this.w('won')} · ${r.score} : ${r.rival}`, pay, rows, nb });
    } else if (r.score === r.rival) { this.earn(r.wager, 'archery tie'); this.finish(false, { res: this.w('r_tie'), rows, nb, noLoss: true }); }
    else this.finish(false, { res: `${this.w('lost')} · ${r.score} : ${r.rival}`, rows, nb });
  }

  // a run ends: the result card, the save (ui.js autosaves on ActivityEnded), everything cleaned up
  finish(won, info) {
    const r = this.run; if (!r) return;
    this.tw.finish(r, won, info);
    if (!won && r.wager > 0 && !info.noLoss) info.rows = [[this.w('wager'), `−${this.money(r.wager)}`], ...(info.rows || [])];
    this.showCard(r.kind, info, won);
    this.cleanup(r);
    if (r.kind === 'bounty') this.cool.bounty = this.simT + 240;
    this.g.bus.emit('ActivityEnded', { kind: r.kind, won: !!won, pay: info.pay || 0, record: this.rec[r.kind], abandoned: false });
  }
  abandon(why, quiet) {
    const r = this.run; if (!r) return;
    if (r.kind === 'courier' && !quiet) this.dharma(-1, 'why_broken');
    this.cleanup(r);
    if (!quiet) {
      this.showCard(r.kind, { res: `${this.w('abandoned')}${why && why !== 'abandoned' ? ' · ' + this.w(why) : ''}`, rows: r.wager > 0 ? [[this.w('wager'), `−${this.money(r.wager)}`]] : [] }, false);
      this.g.bus.emit('ActivityEnded', { kind: r.kind, won: false, pay: 0, record: this.rec[r.kind], abandoned: true, why });
    }
  }
  cleanup(r) {
    const g = this.g, h = this.hero;
    this.run = null; this.escT = 0;
    if (g.hud.lastWarning === this.w('esc_again')) g.hud.showWarning(null);
    g.hud.hideTimer('job'); g.hud.clearBlip('job:target'); this.status(null);
    if (this.objText) { if (g.hud.render.objective === this.objText) g.hud.setObjective(null); this.objText = null; }
    if (r.kind === 'malla' && h) { const sp = r.actor && h.melee.spars.get(r.actor.id); if (sp && !sp.over) { sp.over = true; sp.phase = 'over'; h.melee.practiceOnly = false; if (h.melee.lock === r.actor) h.melee.lock = null; } }
    if (r.kind === 'archery' && g.arch && g.arch.objectiveId === 'job_archery') g.stopArchery();
    if (r.kind === 'race') { if (this.hero) { this.hero.mount.racing = false; if (this.hero.rides) this.hero.rides.course = null; } this.clearHorse(); this.despawnPerson('race'); }
    if (r.kind === 'bounty') { this.despawnPerson('bounty'); this.clearCamp(); }
    this.tw.cleanup(r);
    this.acc = 1;
  }
  showCard(kind, info, won) {
    const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const rows = [...(info.pay ? [[this.w('pay'), `+${this.money(info.pay)}`]] : []), ...(info.rows || [])];
    this.card.innerHTML = `<small>${esc(this.w(kind + '_short'))}</small><b class="t">${esc(this.w(kind))}</b><div class="res ${won ? '' : 'bad'}">${esc(info.res)}</div>` +
      rows.map(([a, b]) => `<div class="row"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('') + (info.nb ? `<div class="row"><span></span><b class="nb">${esc(this.w('new_best'))}</b></div>` : '');
    this.card.classList.add('on'); this.lastCard = { kind, won: !!won, res: info.res, pay: info.pay || 0, nb: !!info.nb, metal: info.metal || null, bonus: info.bonus || 0 };
    this.cardLeft = 10;                      // seconds of game time (tick), so a slow computer still shows it
  }

  // ------------------------------------------------------------ hooks for the automatic test (test_jobs.mjs)
  testApi() {
    const j = this, g = this.g;
    return {
      state: () => ({ run: j.run ? { kind: j.run.kind, stage: j.run.stage, wager: j.run.wager, t: r1(j.run.t), left: j.run.left != null ? r1(j.run.left) : null, to: j.run.to || null, score: j.run.score ?? null, rival: j.run.rival ?? null, next: j.run.next ?? null, rd: j.run.rd != null ? Math.round(j.run.rd) : null } : null,
        offered: j.offered, menu: j.menu ? j.menu.list.map((x) => x.id) : null, people: [...j.people.keys()], rec: JSON.parse(JSON.stringify(j.rec)), card: j.lastCard || null, money: g.money, dharma: g.progress.dharma,
        standing: g.progress.standing.city || 0, blips: [...g.hud.blips.entries()].filter(([id]) => id.startsWith('job:')).map(([id, b]) => ({ id, kind: b.kind, letter: b.letter || null, label: b.label || null })),
        timer: g.hud.timers.get('job') ? r1(g.hud.timers.get('job').left) : null, objective: g.hud.render.objective, status: j.statText, prompt: g.hud.lastPrompt, horse: !!j.horse, simT: r1(j.simT) }),
      spot: (kind) => { const k = j.spotKm(kind); return k ? { x: k.x, y: k.y } : null; },
      // stand on a spot (facing its person)
      goTo: (kind, away = 0) => { const p = j.spotF0(kind); if (!p) return false; if (away) p.add(V(away, 0, 0)); const q = g.free(p, 3, 0.4); g.onGround(q); const h = j.hero; if (h && h.mount.riding && h.mount.horse) h.mount.horse.pos.copy(g.sceneOf(q)); g.placeHero(q); return true; },
      toTarget: () => { const r = j.run; if (!r) return false; const to = r.kind === 'courier' ? g.onGround(g.kmToF0(r.toKm)) : r.kind === 'race' ? r.marks[r.next] : r.kind === 'bounty' ? g.locF0(r.stage === 'bring' ? GATE : 'loc_banyan_road_cutting') : null; if (!to) return false;
        const h = j.hero; const q = to.clone(); g.onGround(q);
        if (h && h.mount.riding && h.mount.horse) { h.mount.horse.pos.copy(g.sceneOf(q)); }
        g.placeHero(q); return true; },
      // the opponent of the bout takes a blow (the same path as the hero's fist: melee.hitSpar)
      hitOpponent: (dmg = 30) => { const r = j.run, h = j.hero; if (!r || r.kind !== 'malla' || !h) return false; const sp = h.melee.spars.get(r.actor.id); if (!sp || sp.over) return false; h.melee.hitSpar(sp, dmg, { kind: 'heavy', weapon: 'fists' }); return Math.round(sp.hp); },
      hitDasyu: (dmg = 30, lethal = false) => { const r = j.run; const n = r && g.npcs.get(r.npc); if (!n) return false; g.sys.damage(n, dmg, true, lethal); return { hp: n.hp, down: !!n.down }; },
      rivalTo: (d) => { if (j.run && j.run.kind === 'race') j.run.rd = d; },
      cool: (kind) => { delete j.cool[kind]; },
      // the race road: points every 5 m from the start to the turning post that are under a roof or a wall top (none wanted)
      routeBlocked: () => { const A = j.spotF0('race'), P = g.locF0('loc_arena_road_post'); if (!A || !P) return null; const L = flat(A).distanceTo(flat(P)); let n = 0;
        for (let d = 0; d <= L; d += 5) { const q = g.sceneOf(A.clone().lerp(P, d / L)); const top = g.world.heightAt(q, true), gr = g.world.heightAt(q, false); if (top !== null && gr !== null && top - gr > 1.2) n++; } return { blocked: n, len: Math.round(L) }; },
      reset: () => j.reset(), toJson: () => j.toJson(), fromJson: (x) => j.fromJson(x),
      back: () => j.back(), pick: (id) => j.pick(id),
      ...j.tw.testApi(),
    };
  }
}
function fmt(s) { if (s == null) return '—'; s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
