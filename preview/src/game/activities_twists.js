// The twists of the side activities (activities.js; wave 8: "harder, and interesting, like GTA's side jobs").  Each job
// keeps its plain run and gets one thing that goes wrong, and a metal for how well it was done:
//   C  courier   halfway to the place two road robbers step out ahead (they fight); the clock keeps running
//   W  malla     when he is losing, the wrestler throws sand in the hero's eyes (a moment blind and reeling) and gets
//                his second wind (back to half strength) once
//   A  archery   after the second arrow a gust comes across the range (the arrows drift; the status shows which way)
//   R  race      the suta rams the hero's horse when they ride side by side (the horse loses speed, a gallop holds
//                better), and whips hard on the last quarter when it is close
//   B  bounty    Vrika has a hideout with two guards: they come at the hero first, he waits by his fire; beaten down
//                to a third, he runs (caught within reach: taken alive; 25 m further off, at least 40 m: he got away)
// The metal (copper, silver, gold; the medals' words) is on the result card with a purse bonus (gold: half the pay
// again, silver: a fifth) and a little more standing; the best metal of each job is kept in the save with its record.
// Hooks in activities.js: start (begin), update (pre / post), finish (the metal and bonus), cleanup, testApi.
import * as THREE from 'three';
import { TWW } from './activities_twists_words.js';
import { NAMES } from './text.js';
import './side_names.js';                   // the names of the side missions' own people

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
const METALS = ['copper', 'silver', 'gold'];
// the robbers and the hideout's guards (built bodies in dark clothes, linear colours)
const ROUGH = { body: 'o_bahu', colours: { Dhoti: [0.1, 0.08, 0.06], Uttariya: [0.2, 0.05, 0.03], Sash: [0.06, 0.06, 0.06] } };
// the names over their heads
NAMES.npc_x_job_robber = { en: TWW.en.n_robber, hi: TWW.hi.n_robber };
NAMES.npc_x_job_dasyu_guard = { en: TWW.en.n_guard, hi: TWW.hi.n_guard };
const CSS = `
  .g-dust { position: fixed; inset: 0; pointer-events: none; z-index: 5; opacity: 0; transition: opacity 0.25s;
            background: radial-gradient(ellipse at center, rgba(196, 160, 98, 0.55), rgba(150, 112, 60, 0.92)); }
  .g-dust.on { opacity: 1; }
`;

export class ActivityTwists {
  constructor(j) {
    this.j = j; this.g = j.g; this.log = [];
    if (!document.getElementById('g-twist-css')) { const s = document.createElement('style'); s.id = 'g-twist-css'; s.textContent = CSS; document.head.appendChild(s); }
    this.dust = document.createElement('div'); this.dust.className = 'g-dust'; document.body.appendChild(this.dust);
    this.g.bus.on('NpcDown', (e) => this.onDown(e));
  }
  w(k, vars) { const L = this.j.lang; let s = (TWW[L] && TWW[L][k]) ?? TWW.en[k] ?? k; if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b); return s; }
  get hero() { return this.j.hero; }

  // a rough man of a twist, by the same path as the job's people (activities.js spawnPerson)
  spawnRough(at, npc, hp) {
    const g = this.g, sys = g.sys, orig = sys.specFor;
    sys.specFor = () => ({ char: null, fallback: { char: ROUGH.body, colours: ROUGH.colours } });
    let id; try { id = g.spawnNpc({ npcId: npc, model: 'job_rough', location: null, entityId: `job_rough_${g.nextId}_${(this.seq = (this.seq || 0) + 1)}` }); } finally { sys.specFor = orig; }
    const n = g.npcs.get(id); n.standIn = false; n.job = 'twist'; n.hp = hp;
    g.placeNpc(n, g.onGround(g.free(at.clone(), 4, 0.5))); n.home = n.pos.clone();
    return n;
  }
  despawn(list) { for (const n of list || []) if (this.g.npcs.get(n.id)) this.g.despawnNpc(n.id); }

  // ------------------------------------------------------------ a run starts
  begin(r) {
    const g = this.g, j = this.j;
    r.tw = { foes: [], down: 0, killed: 0 };
    if (r.kind === 'courier') r.tw.at = 0.4 + Math.random() * 0.15;          // where on the way the robbers wait
    if (r.kind === 'malla') r.tw.dusted = false;
    if (r.kind === 'archery') r.tw.gust = null;
    if (r.kind === 'race') { r.tw.cool = 4; r.tw.rams = 0; r.tw.ram = null; r.tw.off = V(); }
    if (r.kind === 'bounty') {
      const n = g.npcs.get(r.npc); if (n) { n.task = 'stand_guard'; n.hp = 70; }
      const camp = r.camp;
      for (const [dx, dz] of [[-9, 6], [8, 7]]) { const m = this.spawnRough(camp.clone().add(V(dx, 0, dz)), 'npc_x_job_dasyu_guard', 40); m.task = 'stand_guard'; r.tw.foes.push(m); }
      r.tw.woke = false; r.tw.flee = false;
      j.objective(() => this.w('o_hideout'));
    }
  }

  onDown(e) {
    const r = this.j.run; if (!r || !r.tw) return;
    if (r.tw.foes.some((n) => n.id === e.entityId)) { r.tw.down++; if (e.killed) r.tw.killed++; }
    if (r.kind === 'bounty' && e.entityId === r.npc && e.fled) r.tw.escaped = true;
  }

  // ------------------------------------------------------------ every step, before the job's own update
  pre(dt, r) {
    if (!r.tw) return true;
    if (r.kind === 'bounty') return this.preBounty(dt, r);
    return true;
  }
  preBounty(dt, r) {
    const g = this.g, j = this.j, n = g.npcs.get(r.npc), tw = r.tw; if (r.stage !== 'fight') return true;
    const gone = () => { this.log.push('bounty escaped'); j.rec.bounty.escaped = (j.rec.bounty.escaped || 0) + 1; j.finish(false, { res: this.w('r_escaped') }); return false; };
    // (who runs from a fight and is unseen 25 m off is taken away, systems.js npcTask: he got away, the player did not give up.  And who ran
    // because his guard fell, tactics.js fled, counts as down there: he got away too, nobody binds him from afar)
    if (tw.escaped || (!n && tw.flee && !tw.caught && !r.downed)) return gone();
    if (!n) return true;
    const me = g.heroF0();
    const up = tw.foes.filter((m) => !m.down && !m.dead);
    // the guards wake when the hero comes into the camp; Vrika joins when they are down or the hero is on him
    if (!tw.woke && up.some((m) => flat(m.pos).distanceTo(flat(me)) < 20)) { tw.woke = true; for (const m of up) m.task = 'fight_player'; g.hud.toast(this.w('guards'), 2.5); }
    if (n.task === 'stand_guard' && (!up.length || flat(n.pos).distanceTo(flat(me)) < 5)) { n.task = 'fight_player'; j.objective(() => j.w('o_bounty', { name: g.hud.name(n.npcId) })); }
    // beaten to a third, he runs; caught within reach he gives up; 40 m off (or fled) he is gone
    if (!tw.flee && !n.down && n.hp > 0 && n.hp < 24) { tw.flee = true; tw.d0 = flat(n.pos).distanceTo(flat(me)); n.task = 'flee'; g.hud.toast(this.w('runs'), 2.5); j.objective(() => this.w('o_catch')); }
    if (tw.flee && !tw.caught) {
      const d = flat(n.pos).distanceTo(flat(me));
      tw.fleeT = (tw.fleeT || 0) + dt;
      // (a moment to break away first: standing at his elbow when he turns is not a catch)
      if (!n.down && d < 2.4 && tw.fleeT > 1) { r.downed = 'alive'; n.task = null; tw.caught = true; }
      else if (!n.down && d > Math.max(40, tw.d0 + 25)) return gone();
    }
    return true;
  }

  // ------------------------------------------------------------ every step, after the job's own update
  post(dt, r) {
    if (!r.tw || this.j.run !== r) return;
    if (r.kind === 'courier') this.postCourier(dt, r);
    else if (r.kind === 'malla') this.postMalla(dt, r);
    else if (r.kind === 'archery') this.postArchery(dt, r);
    else if (r.kind === 'race') this.postRace(dt, r);
    else if (r.kind === 'bounty' && r.stage === 'bring' && !r.tw.sent) {
      // Vrika is bound: his guards still up run off
      r.tw.sent = true; for (const m of r.tw.foes) if (!m.down && !m.dead) m.task = 'flee';
    }
  }
  postCourier(dt, r) {
    const g = this.g, tw = r.tw;
    const left = Math.hypot(r.toKm.x - g.hub.world.playerPosition().x, r.toKm.y - g.hub.world.playerPosition().y) * 1000;
    const done = 1 - left / Math.max(1, r.dist);
    if (!tw.sprung && done >= tw.at && left > 60) {
      tw.sprung = true;
      // where they step out: ahead on the way the hero goes (or the way to the place), in the open and in his sight
      const me = g.heroF0(); const to = g.onGround(g.kmToF0(r.toKm)); const h = this.hero;
      const toward = flat(to).sub(flat(me)).normalize(); const yaw = h ? h.state.yaw : Math.atan2(toward.x, toward.z);
      let at = null;
      for (const dist of [14, 10, 7]) for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
        if (at) break;
        const d = V(Math.sin(yaw + a), 0, Math.cos(yaw + a));
        if (!h || !g.c.wallAhead || !g.c.wallAhead(h.state.pos, d, dist + 1)) at = { d, dist };
      }
      const dir = at ? at.d : toward, dist = at ? at.dist : 12; const side = V(-dir.z, 0, dir.x);
      for (const s of [-2.5, 2.5]) { const n = this.spawnRough(me.clone().addScaledVector(dir, dist).addScaledVector(side, s), 'npc_x_job_robber', 40); n.task = 'fight_player'; tw.foes.push(n); }
      g.hud.toast(this.w('ambush'), 3); this.log.push('courier ambush');
    }
    if (tw.sprung) { const up = tw.foes.filter((n) => !n.down && !n.dead).length; if (up) this.j.status(this.w('s_robbers', { n: up })); else this.j.status(null); }
  }
  postMalla(dt, r) {
    const h = this.hero, tw = r.tw; if (!h) return;
    const sp = h.melee.spars.get(r.actor.id); if (!sp || sp.over) return;
    if (!tw.dusted && sp.hp > 0 && sp.hp < r.hp0 * 0.45) {
      // the foul: sand in the eyes, then his second wind
      tw.dusted = true; tw.blind = 2.2; sp.hp = Math.min(r.hp0, sp.hp + r.hp0 * 0.3);
      h.melee.flinch = Math.max(h.melee.flinch, 1.1); h.melee.lock = null;
      this.dust.classList.add('on'); this.g.hud.toast(this.w('sand'), 2.5); this.log.push('malla sand');
    }
    if (tw.blind > 0 && (tw.blind -= dt) <= 0) this.dust.classList.remove('on');
  }
  postArchery(dt, r) {
    const g = this.g, tw = r.tw; if (!g.arch || !g.flight) return;
    if (!tw.gust && g.arch.left <= 3) {
      const sign = Math.random() < 0.5 ? -1 : 1; tw.gust = { sign, k: 1.2 + Math.random() * 0.6 };
      g.flight.wind.copy(g.rangePerp).multiplyScalar(sign * tw.gust.k);
      g.hud.toast(this.w('gust'), 2.5); this.log.push('archery gust');
    }
    if (tw.gust) this.j.status(`${this.j.w('s_score', { a: r.score, b: r.rival })} · ${this.w(tw.gust.sign > 0 ? 's_wind_r' : 's_wind_l')}`);
  }
  postRace(dt, r) {
    const g = this.g, h = this.hero, tw = r.tw; if (r.stage !== 'go' || !h) return;
    const n = g.npcs.get(r.npc); if (!n) return;
    const me = g.heroF0();
    tw.cool -= dt;
    // the last quarter: close behind or just ahead, he whips hard
    const mine = this.j.routeDone(r, me);
    if (r.rd > r.len * 0.75 && !tw.whip && Math.abs(r.rd - mine) < 25) { tw.whip = true; r.speed *= 1.08; g.hud.toast(this.w('whip'), 2); }
    // side by side: he swerves into the hero
    const to = flat(me).sub(flat(n.pos)); const d = to.length();
    if (!tw.ram && tw.cool <= 0 && d < 7 && d > 0.5 && r.rd > r.len * 0.08 && r.rd < r.len * 0.92 && h.mount.riding) { tw.ram = { t: 0, dir: to.normalize(), hit: false }; tw.cool = 7; }
    if (tw.ram) {
      const R = tw.ram; R.t += dt;
      const k = R.t < 0.5 ? R.t / 0.5 : Math.max(0, 1 - (R.t - 0.5) / 0.6);
      tw.off.copy(R.dir).multiplyScalar(k * Math.min(5, d + 1.2));
      if (!R.hit && R.t >= 0.35) {
        R.hit = true; tw.rams++;
        const x = h.mount.horse; const held = h.mount.gait >= 4;
        if (x) { x.speed *= held ? 0.75 : 0.45; const p = x.pos.clone().addScaledVector(R.dir, 1.1); const gy = g.world.heightAt(p, false); if (gy !== null && !h.wallAhead(x.pos, R.dir, 1.4)) { p.y = gy; x.pos.copy(p); } }
        if (!held) h.mount.gait = Math.max(1, h.mount.gait - 2);
        g.hud.toast(this.w(held ? 'rammed_held' : 'rammed'), 2); h.buzz && h.buzz(80); this.log.push('race ram');
      }
      if (R.t > 1.1) { tw.ram = null; tw.off.set(0, 0, 0); }
    }
    if (tw.off.lengthSq() > 1e-4) { n.pos.add(tw.off); n.obj.position.copy(n.pos); if (this.j.horse) this.j.horse.H.o.position.add(tw.off); }
  }

  // ------------------------------------------------------------ the metal of a run that ended (info: the card's)
  metal(r, won, info) {
    if (!won || !r.tw) return null;
    const tw = r.tw;
    switch (r.kind) {
      case 'courier': { const frac = Math.max(0, r.left / r.limit); const beat = tw.sprung && tw.down >= 2; return frac >= 0.35 && beat ? 'gold' : frac >= 0.15 || beat ? 'silver' : 'copper'; }
      case 'malla': { const hp = this.hero ? this.hero.hp() : 0; return r.t <= 60 && hp >= 60 ? 'gold' : r.t <= 95 ? 'silver' : 'copper'; }
      case 'archery': return r.score >= 40 ? 'gold' : r.score >= 32 ? 'silver' : 'copper';
      case 'race': { const lead = r.len - r.rd; return lead >= 40 && tw.rams <= 1 ? 'gold' : lead >= 15 ? 'silver' : 'copper'; }
      case 'bounty': return r.downed === 'slain' ? 'copper' : tw.killed === 0 && r.t <= 180 ? 'gold' : 'silver';
    }
    return null;
  }
  // the card gets the metal and the bonus is paid (called by finish before the card is shown)
  finish(r, won, info) {
    const m = this.metal(r, won, info); if (!m) return;
    const j = this.j, base = info.pay || 0;
    const bonus = m === 'gold' ? Math.max(1, Math.round(base * 0.5 * 2) / 2) : m === 'silver' ? Math.max(0.5, Math.round(base * 0.2 * 2) / 2) : 0;
    if (bonus > 0) { j.earn(bonus, r.kind + ' ' + m); info.pay = Math.round((base + bonus) * 100) / 100; }
    if (m === 'gold') j.standing(1);
    const rec = j.rec[r.kind]; const prev = METALS.indexOf(rec.metal); const nm = METALS.indexOf(m) > prev;
    if (nm) rec.metal = m;
    info.rows = [[this.w('metal'), this.w(m) + (bonus ? ` · +${j.money(bonus)}` : '')], ...(info.rows || [])];
    info.metal = m; info.bonus = bonus;
    this.lastMetal = { kind: r.kind, metal: m, bonus, base };
  }
  cleanup(r) {
    if (!r.tw) return;
    this.despawn(r.tw.foes); r.tw.foes = [];
    this.dust.classList.remove('on');
    if (r.kind === 'archery' && this.g.flight) this.g.flight.wind.set(0, 0, 0);
    if (r.kind === 'race' && r.tw.off) r.tw.off.set(0, 0, 0);
  }

  // the wrestler and the suta rider wear a lent body (o_bahu) whose spear (the nodes 'spear' and its head 'Cone') is put
  // away: a spear in a "fists only" bout and on a racing horse (twice a second, from activities.js slow())
  dress() {
    for (const k of ['malla', 'race']) {
      const n = this.j.people.get(k); if (!n || n.dressed || !n.obj) continue;
      let hid = 0; n.obj.traverse((o) => { if (/^(spear|Cone|Cylinder)([._]?\d+)?$/i.test(o.userData.name || o.name || '')) { o.visible = false; hid++; } });
      if (hid >= 2) n.dressed = true;
    }
  }

  // ------------------------------------------------------------ hooks for the automatic test (test_sides.mjs)
  testApi() {
    const t = this, j = this.j, g = this.g;
    return {
      twist: () => { const r = j.run; const tw = r && r.tw; return { log: t.log.slice(-12), last: t.lastMetal || null, metals: Object.fromEntries(Object.entries(j.rec).map(([k, v]) => [k, v.metal || null])),
        run: tw ? { kind: r.kind, sprung: !!tw.sprung, foes: tw.foes.map((n) => ({ id: n.id, task: n.task, down: !!n.down, hp: Math.round(n.hp) })), down: tw.down, killed: tw.killed, dusted: !!tw.dusted, blind: !!(tw.blind > 0),
          gust: tw.gust ? tw.gust.sign : 0, wind: g.flight ? Math.round(g.flight.wind.length() * 10) / 10 : 0, rams: tw.rams || 0, flee: !!tw.flee, woke: !!tw.woke, at: tw.at ?? null } : null }; },
      // put the courier at the point of the ambush (along the way to the place)
      toAmbush: () => { const r = j.run; if (!r || r.kind !== 'courier') return false; const from = g.heroF0(); const to = g.onGround(g.kmToF0(r.toKm)); const p = from.clone().lerp(to, Math.min(0.95, r.tw.at + 0.06)); const q = g.free(p, 4, 0.4); g.onGround(q); g.placeHero(q); return true; },
      hitFoes: (dmg = 50) => { const r = j.run; if (!r || !r.tw) return 0; let k = 0; for (const n of r.tw.foes) if (!n.down && !n.dead) { g.sys.damage(n, dmg, true, false); k++; } return k; },
      // the rival rides beside the hero now (the ram comes at once)
      rideBeside: () => { const r = j.run, h = j.hero; if (!r || r.kind !== 'race' || !r.tw || !h) return false; r.rd = r.len * 0.25; r.tw.cool = 0; const p = V(); j.routeAt(r, r.rd, p); g.onGround(p);
        if (h.mount.riding && h.mount.horse) h.mount.horse.pos.copy(g.sceneOf(p)); g.placeHero(p); return true; },
    };
  }
}
