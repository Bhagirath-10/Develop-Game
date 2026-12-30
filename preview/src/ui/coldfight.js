// The cold open's fight (doc 18 OB1, after GTA V's prologue and Black Myth's first boss): about ninety seconds at the
// camp gate on the last night of the war, with the spear in the hero's hands and the real controls (melee.js, the
// touch buttons of controls.js).  Men run out of the burning camp at him in three small waves (one, two, three); the
// game's own fight model (systems.js fight_player, damage, hurtHero) plays it.  The hero cannot die here: his prana
// stops at 20% (systems.js hpFloor).  One verb at a time (OB4): "strike" at the first man, "roll" when two come, "a hard
// blow" for the last three; each hint once, gone after it is done.  The music turns to the fight by itself (music.js:
// foes at hand), the fire crackles beyond the gate and the camp screams.  It ends when the last wave is down or after
// about ninety-five seconds (the men left run back into the dark), and leaves nothing behind (no deeds, no wanted
// level, no Dharma: story.js ColdOpen.unstage).  Period-true (Sauptika Parva): Ashvatthama is inside, Kripa and
// Kritavarma keep the gate, and those who run out are cut down there.
import * as THREE from 'three';
import { audio } from '../audio/audio.js';
import { ow } from './opening_words.js';
import { glow } from './glow.js';
import { inputMode } from './padmode.js';
import { spoken } from '../audio/spoken.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const FOE_NPC = 'npc_x_camp_soldier';
// maxS: game seconds; wallS: real seconds (a device under a few frames a second)
export const FIGHT = { waves: [1, 2, 3], maxS: 95, wallS: 400, floor: 20, hp: 60, nextS: [0, 28, 58] };
const CLOTH = { Dhoti: [0.1, 0.075, 0.05], Uttariya: [0.24, 0.035, 0.02], Sash: [0.07, 0.06, 0.05] };
const CSS = `
#cold-fight { position: fixed; inset: 0; pointer-events: none; z-index: 30; }
#cold-fight .cf-glow { position: absolute; inset: 0; background: radial-gradient(ellipse 75% 65% at 50% 45%, rgba(0,0,0,0) 45%, rgba(40, 10, 2, 0.55) 100%); }
#cold-fight .cf-skip { position: absolute; right: max(16px, env(safe-area-inset-right)); top: max(14px, env(safe-area-inset-top)); display: flex; align-items: center; gap: 8px;
  pointer-events: auto; background: rgba(10, 6, 3, 0.55); border: 1px solid rgba(243, 208, 138, 0.35); border-radius: 22px; padding: 6px 12px 6px 6px; color: #efe3c8;
  font: 500 13px/1 system-ui, sans-serif; touch-action: none; user-select: none; -webkit-user-select: none; min-height: 44px; box-sizing: border-box; }
#cold-fight .cf-skip svg { width: 30px; height: 30px; transform: rotate(-90deg); }
#cold-fight .cf-skip circle { fill: none; stroke-width: 3; } #cold-fight .cf-skip .bg { stroke: rgba(255,255,255,0.18); }
#cold-fight .cf-skip .fg { stroke: #e3a72f; stroke-dasharray: 100.5; stroke-dashoffset: 100.5; }
body.cold-fight #minimap, body.cold-fight .g-next, body.cold-fight .g-dharma, body.cold-fight .g-teaser, body.cold-fight #hero-ui [data-hc="whistle"],
body.cold-fight #hero-ui [data-hc="satchel"], body.cold-fight #hero-ui [data-hc="quick"], body.cold-fight #hero-ui [data-hc="patra"], body.cold-fight #hero-ui [data-hc="more"],
body.cold-fight #radar, body.cold-fight .hc-radar, body.cold-fight .ui-pausebtn, body.cold-fight #labels, body.cold-fight .g-prompt, body.cold-fight .pt-chip,
body.cold-fight #hero-ui [data-hc="context"], body.cold-fight #hero-ui [data-hc="weapon"], body.cold-fight .g-feed { visibility: hidden !important; }
`;

// the title card after the question (ui.js startNew)
const TITLE_CSS = `
.in-title { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; background: #050302; z-index: 2; animation: ufade 0.5s; }
.in-title b { font: 600 clamp(40px, 9vw, 96px)/1 var(--disp, serif); letter-spacing: 0.22em; padding-left: 0.22em; color: #f3d08a; text-shadow: 0 0 28px rgba(227, 120, 30, 0.45); animation: urise 1.6s; }
.in-title small { font: italic 400 clamp(15px, 2.2vw, 22px)/1.2 var(--disp, serif); letter-spacing: 0.12em; color: #e8dcc0; opacity: 0.85; animation: urise 2.2s; }
.ui-layer.hi .in-title b, .ui-layer.hi .in-title small { font-family: var(--deva, serif); letter-spacing: 0.04em; font-style: normal; }
.in-title.out { opacity: 0; transition: opacity 0.45s; }
`;
export function openingCss() {
  if (document.getElementById('cold-fight-css')) return;
  const st = document.createElement('style'); st.id = 'cold-fight-css'; st.textContent = CSS + TITLE_CSS; document.head.appendChild(st);
}

export class ColdFight {
  constructor(cold) { this.cold = cold; this.on = false; this.done = null; this.log = []; }
  get ui() { return this.cold.ui; }
  get g() { return this.cold.g; }
  get hc() { const g = this.g; return g && g.c.heroControls; }
  lang() { return this.ui.lang === 'hi' ? 'hi' : 'en'; }
  w(k, o) { return ow(this.lang(), k, o); }
  // what he plays with now: a controller first (its buttons are named), else touch or keys
  dev() { const h = this.hc; return inputMode() === 'pad' ? 'pad' : (h && h.input.device === 'touch') || this.ui.device === 'touch' ? 'touch' : 'kb'; }
  skipWord() { const d = this.dev(); return this.w(d === 'touch' ? 'skip' : 'skip_' + d); }

  // ---------------------------------------------------------------- start: the spear, the HUD, the first man
  start() {
    const g = this.g, h = this.hc, s = this.cold.staged; if (!g || !h || !s) return Promise.resolve(false);
    openingCss();
    this.on = true; this.t = 0; this.wall0 = performance.now(); this.wave = -1; this.foes = []; this.hints = new Set(); this.hitsAt = 0; this.skipT = null;
    this.minHp = 100; this.landed = 0; this.downs = 0; this.endWhy = null; this.endT = null; this.clearAt = null; this.hintNow = null;
    // the blows that land on the men of the camp (systems.js damage: NpcHurt by the player)
    if (!this.heard) { this.heard = true; g.bus.on('NpcHurt', (e) => { if (this.on && e.byPlayer && /^cold_foe/.test(e.entityId || '')) this.landed++; }); }
    this.cold.arm();
    g.sys.heroHp = 100; g.sys.hpFloor = FIGHT.floor;
    g.coldFight = true;
    // Kripa keeps the other side of the gate, out of the spear's way
    if (s.kripa) { const p = g.onGround(g.free(s.gate.clone().addScaledVector(s.side, 4.2).addScaledVector(s.inward, -0.4), 3, 0.4)); g.placeNpc(s.kripa, p); s.kripa.faceTarget = s.gate.clone().addScaledVector(s.inward, 20); }
    // the overlay: a fire-lit edge and hold-to-skip
    const box = this.box = document.createElement('div'); box.id = 'cold-fight';
    box.innerHTML = `<div class="cf-glow"></div><div class="cf-skip" data-ui="cold_skip"><svg viewBox="0 0 40 40"><circle class="bg" cx="20" cy="20" r="16"/><circle class="fg" cx="20" cy="20" r="16"/></svg><span>${this.skipWord()}</span></div>`;
    document.body.appendChild(box); document.body.classList.add('cold-fight');
    const sk = box.querySelector('.cf-skip');
    sk.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.skipT = performance.now(); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) sk.addEventListener(ev, () => { this.skipT = null; this.ring(0); });
    // keys and a controller skip too: Enter (or Esc) or the Menu button held
    const key = (e) => { if (!this.on || !['Enter', 'NumpadEnter', 'Escape'].includes(e.code)) return; if (e.type === 'keyup') { this.skipT = null; this.ring(0); } else if (this.skipT == null) this.skipT = performance.now(); };
    addEventListener('keydown', key, true); addEventListener('keyup', key, true);
    this.unkey = () => { removeEventListener('keydown', key, true); removeEventListener('keyup', key, true); };
    g.hud.setObjective(this.w('hold_gate'));
    this.say('npc_kripa', this.w('kripa_come'), 3);
    // the camp burns beyond the gate
    try { this.fireV = audio.play('fire', { pos: g.sceneOf(s.gate.clone().addScaledVector(s.inward, 16)).add(V(0, 1, 0)), gain: 0.9, ref: 9, bus: 'amb', prio: 2, loop: true }); } catch { /* no sound yet */ }
    this.nextWave();
    return new Promise((ok) => { this.done = ok; });
  }
  say(who, text, secs) { const g = this.g; g.hud.showSubtitle(who, text, secs, { kind: 'cold' }); secs = Math.max(secs, spoken.seconds(who, text)); clearTimeout(this.subT); this.subT = setTimeout(() => { if (g.hud.render.sub && g.hud.render.sub.text === text) g.hud.showSubtitle(null); }, secs * 1000); }
  hint(k) {
    if (this.hints.has(k)) return; this.hints.add(k);
    this.g.hud.showHint(this.w(`hint_${k}_${this.dev()}`), 8);
    const h = this.hc; this.hintNow = { k, landed: this.landed, dodge: h ? h.counts.dodge || 0 : 0 };
    this.log.push('hint ' + k);
  }
  // ---------------------------------------------------------------- a wave: n men out of the fire, toward the gate
  nextWave() {
    const g = this.g, s = this.cold.staged;
    const n = FIGHT.waves[this.wave + 1]; if (!n) return false;
    this.wave++;
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * 2.6;
      const p = g.onGround(g.free(s.gate.clone().addScaledVector(s.inward, 13 + k * 1.5).addScaledVector(s.side, off), 4, 0.5));
      const id = g.spawnNpc({ npcId: FOE_NPC, model: 'world', entityId: `cold_foe_${this.wave}_${k}` });
      const f = g.npcs.get(id); if (!f) continue;
      g.placeNpc(f, p); f.task = 'fight_player'; f.hp = FIGHT.hp; f.hitT = 1.6 + k * 0.7; f.faceTarget = null; f.wave = this.wave;
      this.foes.push(f);
    }
    if (this.wave > 0) this.say('npc_kripa', this.w('kripa_more'), 2.5);
    try { audio.play(this.wave === 0 ? 'shout_halt' : 'scream', { pos: g.sceneOf(s.gate.clone().addScaledVector(s.inward, 14)).add(V(0, 1.5, 0)), gain: 0.8, ref: 8, prio: 3 }); } catch { /* */ }
    this.waveT = this.t;
    this.log.push(`wave ${this.wave + 1}: ${n}`);
    return true;
  }
  standing() { return this.foes.filter((f) => !f.down && !f.dead && !f.gone); }

  // ---------------------------------------------------------------- per frame (ui.update, while in play)
  update(dt) {
    if (!this.on) return;
    const g = this.g, h = this.hc; if (!g || !h) return;
    this.t += dt;
    this.cold.flicker();
    for (const f of this.foes) if (f.rig && !f.dyed) { f.dyed = true; dye(f); }
    this.minHp = Math.min(this.minHp, g.sys.heroHp);
    const up = this.standing();
    const hero = g.heroF0();
    const near = up.some((f) => flatD(f.pos, hero) < 4);
    // the verbs, one at a time: strike at the first man; roll when two come; a hard blow for the last three
    if (this.wave === 0 && near) this.hint('strike');
    if (this.wave === 1 && near) this.hint('roll');
    if (this.wave === 2 && near) this.hint('heavy');
    // a hint goes as soon as it is done (OB4): the first blow that lands, the first roll, the first hard blow
    const hn = this.hintNow;
    if (hn && ((hn.k === 'strike' && this.landed > hn.landed) || (hn.k === 'roll' && (h.counts.dodge || 0) > hn.dodge) || (hn.k === 'heavy' && h.melee.attack && h.melee.attack.kind === 'heavy'))) { g.hud.showHint(null); this.hintNow = null; glow(h.ui, null); this.log.push('done ' + hn.k); }
    if (this.hintNow && !this.endWhy) glow(h.ui, this.hintNow.k === 'roll' ? 'dodge' : 'attack');       // its button glows until it was used (glow.js)
    if (this.minHp <= FIGHT.floor + 0.5 && !this.hints.has('hurt')) { this.hints.add('hurt'); g.hud.showHint(this.w('hint_hurt'), 4); }
    // the next wave: two breaths after this one is down, or after its time
    if (up.length) this.clearAt = null; else if (this.clearAt == null) this.clearAt = this.t;
    if (!this.endWhy && ((this.clearAt != null && this.t - this.clearAt > 2) || this.t >= FIGHT.nextS[this.wave + 1])) {
      if (!this.nextWave()) { if (!up.length) this.finish('held'); }
    }
    // the end: every wave down, or the time is up (the rest run back into the dark)
    const wallS = (performance.now() - this.wall0) / 1000;
    if (!this.endWhy && (this.t > FIGHT.maxS || wallS > FIGHT.wallS)) this.finish('time');
    { const p = navigator.getGamepads ? [...navigator.getGamepads()].find((x) => x && x.connected && x.buttons[9]) : null, on = !!(p && p.buttons[9].pressed); if (on && this.skipT == null) this.skipT = performance.now(); else if (!on && this.padHeld) { this.skipT = null; this.ring(0); } this.padHeld = on; }
    { const s = this.box && this.box.querySelector('.cf-skip span'), t = this.skipWord(); if (s && s.textContent !== t) s.textContent = t; }
    if (this.skipT != null) { const k = Math.min(1, (performance.now() - this.skipT) / 1200); this.ring(k); if (k >= 1) { this.skipT = null; this.finish('skipped'); } }
    if (this.endWhy && this.t - this.endT > (this.endWhy === 'skipped' ? 0 : 2.6)) this.stop();
  }
  ring(k) { const c = this.box && this.box.querySelector('.cf-skip .fg'); if (c) c.style.strokeDashoffset = String(100.5 * (1 - k)); }
  finish(why) {
    if (this.endWhy) return;
    this.endWhy = why; this.endT = this.t; this.log.push('end ' + why);
    const g = this.g;
    for (const f of this.standing()) { f.task = 'flee'; f.hitT = 99; }
    if (why !== 'skipped') this.say('npc_kripa', this.w('kripa_held'), 2.6);
    g.hud.setObjective(null); g.hud.showHint(null);
  }
  // back to the cold open's camera: the spear and the HUD as they were, the men gone
  stop() {
    if (!this.on) return;
    this.on = false;
    const g = this.g, h = this.hc;
    if (h) glow(h.ui, null);
    if (h) { h.melee.unlock(); h.melee.attack = null; h.melee.dodge = null; h.melee.blocking = false; }
    if (g) {
      g.sys.hpFloor = 0; g.sys.heroHp = 100; g.coldFight = false;
      for (const f of this.foes) g.despawnNpc(f.id);
      g.hud.setObjective(null); g.hud.showHint(null); g.hud.showSubtitle(null);
    }
    try { if (this.fireV) audio.stop(this.fireV, 1.2); } catch { /* */ }
    this.fireV = null; if (this.unkey) { this.unkey(); this.unkey = null; }
    if (this.box) { this.box.remove(); this.box = null; }
    document.body.classList.remove('cold-fight');
    this.result = { why: this.endWhy || 'stopped', t: Math.round(this.t * 10) / 10, waves: this.wave + 1, downs: this.foes.filter((f) => f.down || f.dead).length, landed: this.landed, minHp: Math.round(this.minHp) };
    const ok = this.done; this.done = null; if (ok) ok(this.result);
  }
  state() {
    const g = this.g;
    return { on: this.on, t: Math.round((this.t || 0) * 10) / 10, wave: this.wave, foes: (this.foes || []).map((f) => ({ id: f.id, hp: Math.round(f.hp ?? 100), down: !!(f.down || f.dead), gone: !!f.gone, task: f.task, dist: g ? Math.round(flatD(f.pos, g.heroF0()) * 10) / 10 : null })),
      hp: g ? Math.round(g.sys.heroHp) : null, minHp: Math.round(this.minHp ?? 100), landed: this.landed || 0, hints: [...(this.hints || [])], end: this.endWhy || null, result: this.result || null, log: this.log.slice(-12) };
  }
}
// the men of the camp: the built commoner's body in dark, smoke-stained clothes
function dye(n) {
  n.rig.root.traverse((c) => {
    if (!c.isMesh) return;
    for (const m of Array.isArray(c.material) ? c.material : [c.material]) { const col = CLOTH[(m.name || '').replace(/\.\d+$/, '')]; if (col && m.color) m.color.setRGB(col[0], col[1], col[2]); }
  });
}
