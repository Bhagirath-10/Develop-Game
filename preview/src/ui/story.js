// The story's own screens (doc 02 B7, B2): the cold open before chapter 1 (the night raid of chapter 17, shown as a
// question), the "Your path" page of the pause menu, and the ending sequence of chapter 18 (cards about the hero and the
// people he met, the credits, "Endings found").  The cold open stages the built world (an evening at the west gate of
// Hastinapura standing in for a camp gate at Kurukshetra, Kripa and a fleeing man, the glow of the burning camp) with
// the cutscene camera; nothing is downloaded for it.  Cheap: DOM and a few sprites, no new lights (a light would make
// every material compile again).
import * as THREE from 'three';
import { spoken } from '../audio/spoken.js';
import { COLD_OPEN, ENDINGS, CREDITS, CREDITS_HI } from './strings.js';
import { bandOf, BANDS, foundEndings, endingsShown } from '../game/campaign.js';
import { dharmaWheelSvg } from '../game/hud.js';
import { ORGS } from '../game/text.js';
import { ColdFight } from './coldfight.js';
import { variantCards, bondRow, lastWords } from '../game/endings.js';
import { endingDeeds, deedsCard } from './ending_deeds.js';
import { hasEve } from './eve.js';                                // the eve of the last day (doc 18 CE5)
import { ew } from '../game/endcards_words.js';
import { agw } from './again_words.js';
import { burns } from '../render/burning.js';
import { flameTexture } from '../render/flame.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flat = (v) => V(v.x, 0, v.z);
const ease = (t) => t * t * (3 - 2 * t);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ the cold open
export class ColdOpen {
  constructor(ui) { this.ui = ui; this.i = -1; this.t = 0; this.dur = 1; this.staged = null; this.fight = new ColdFight(this); }
  get g() { return this.ui.game; }
  stage() {
    const g = this.g; if (!g) return false;
    g.coldOpen = true;
    const gate0 = g.locF0('loc_hastinapura_west_gate') || g.heroF0();
    const gate = g.onGround(g.free(gate0, 8, 0.8));
    const centre = g.onGround(g.kmToF0({ x: 9.0, y: 9.55 }));
    const inward = flat(centre).sub(flat(gate)); if (inward.lengthSq() < 1e-6) inward.set(0, 0, -1); inward.normalize();
    const side = V(-inward.z, 0, inward.x);
    const hero = g.onGround(g.free(gate.clone().addScaledVector(inward, -1.2), 3, 0.4));
    g.placeHero(hero, Math.atan2(inward.x, inward.z));
    // the spear in his hand: the hero's own (weapons.js), drawn; put back as it was after the cold open
    const hc = g.c.heroControls; let weapons = null;
    if (hc) {
      const W = hc.weapons; weapons = { back: W.back, selected: W.selected, drawn: W.drawn, shieldOn: W.shieldOn, hasShield: W.hasShield, horseCarries: W.horseCarries.slice() };
      this.hc = hc; this.arm();
      // nobody's horse or cart stands at the camp gate (rides.js): off till the cold open is over
      const R = hc.rides; if (R) { for (const x of [...R.list]) if (!x.taken) R.despawn(x); R.offWas = R.off; R.off = true; }
    }
    const was = { dharma: g.progress.dharma, standing: { ...g.progress.standing } };
    // Kripa at the gate, looking into the camp; the man who runs out of it
    const kripaAt = g.onGround(g.free(gate.clone().addScaledVector(inward, -0.6).addScaledVector(side, 2.8), 3, 0.4));
    const kripa = g.npcs.get(g.spawnNpc({ npcId: 'npc_kripa', model: 'world', entityId: 'cold_kripa' }));
    if (kripa) { g.placeNpc(kripa, kripaAt); kripa.home = kripaAt.clone(); kripa.faceTarget = gate.clone().addScaledVector(inward, 30); }
    const runFrom = g.onGround(g.free(gate.clone().addScaledVector(inward, 17).addScaledVector(side, -1.5), 5, 0.5));
    const runTo = g.onGround(g.free(gate.clone().addScaledVector(inward, 1.4), 2, 0.4));
    // (the man who runs out comes after the fight: shot())
    // the camp burning beyond the wall: one wide low glow on the night sky far behind it, and a few hotter places in it that
    // flicker; the wall and the houses stand dark before it.  (Clouds of glow this side of the wall lay over it as pink
    // stains, and an orange colour on an orange picture is red.)
    const dim = g.c.looks && g.c.looks.T.phone ? 0.3 : 1;
    const tex = glowTexture();
    const fire = new THREE.Group(); fire.name = 'cold_open_fire';
    for (const [at, up, wide, high, o] of [[0, 26, 440, 150, 0.8], [-70, 18, 170, 84, 0.5], [40, 20, 200, 96, 0.55], [110, 16, 140, 70, 0.42]]) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: skyGlowTexture(), color: 0xffffff, transparent: true, opacity: o, depthWrite: false, fog: false }));
      const p = gate.clone().addScaledVector(inward, GLOW_FAR).addScaledVector(side, at); p.y = gate.y + up;
      s.position.copy(p); s.scale.set(wide, high, 1); s.userData.wide = [wide, high]; s.userData.ph = at * 0.13; s.renderOrder = -1;
      fire.add(s);
    }
    // the smoke of the burning camp: dark, rising slowly over the glow (normal blending: it hides the stars behind it)
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x231d19, transparent: true, opacity: 0.55, depthWrite: false, fog: false }));
      const p = gate.clone().addScaledVector(inward, 40 + k * 10).addScaledVector(side, ((k * 23) % 7) * 6 - 18); p.y = (g.ground(p) ?? p.y) + 16 + k * 3;
      s.position.copy(p); const sc = 18 + (k % 3) * 6; s.scale.set(sc, sc * 0.7, 1); s.userData.base = sc; s.userData.ph = k * 2.9; s.userData.smoke = p.y;
      fire.add(s);
    }
    // and nearer: burning tent cloth and spilled embers between the gate and the hero, low on the ground
    for (let k = 0; k < 5; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexture(), color: 0xffffff, transparent: true, opacity: dim < 1 ? 0.55 : 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      const sc = 1.1 + (k % 3) * 0.35;
      const p = gate.clone().addScaledVector(inward, 9 + k * 4.5).addScaledVector(side, (k % 2 ? 1 : -1) * (5 + k * 1.6)); p.y = (g.ground(p) ?? p.y) + sc * 0.95;
      s.position.copy(p); s.scale.set(sc, sc * 2, 1); s.userData.base = sc; s.userData.ph = k * 2.3; s.userData.low = true;
      fire.add(burns(s, 'fire'));
    }
    // (what burns there: a low heap of charred poles and cloth under each flame; a flame alone hung in the air)
    const heap = new THREE.Group(), char = new THREE.MeshStandardMaterial({ color: 0x1d1510, roughness: 1 }), lump = new THREE.DodecahedronGeometry(0.5), pole = new THREE.CylinderGeometry(0.045, 0.06, 1.7, 5);
    for (const s of fire.children) if (s.userData.low) {
      const at = s.position, y = at.y - s.userData.base * 0.95, one = new THREE.Mesh(lump, char); one.position.set(at.x, y + 0.02, at.z); one.scale.set(1.5, 0.5, 1.2); one.rotation.y = s.userData.ph; heap.add(one);
      for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(pole, char), a = s.userData.ph + i * 2.1; q.position.set(at.x + Math.cos(a) * 0.4, y + 0.34, at.z + Math.sin(a) * 0.4); q.rotation.set(Math.sin(a) * 1.05, 0, -Math.cos(a) * 1.05, 'YXZ'); heap.add(q); }
    }
    g.root.add(heap); g.root.add(fire);
    this.staged = { gate, inward, side, hero, kripa, runner: null, runFrom, runTo, fire, heap, weapons, was };
    return true;
  }
  unstage() {
    const g = this.g, s = this.staged;
    if (this.fight.on) this.fight.stop();
    this.staged = null; this.i = -1;
    if (!g) return;
    g.coldOpen = false; g.coldFight = false; g.sys.hpFloor = 0;
    if (!s) return;
    const hc = g.c.heroControls;
    if (hc && s.weapons) { Object.assign(hc.weapons, s.weapons); hc.weapons.refresh(); }
    if (g.economy) { g.economy.kitStr = null; g.economy.syncKit(); }        // the weapons he owns (economy.js), as they were
    if (hc && hc.rides && hc.rides.offWas !== undefined) { hc.rides.off = hc.rides.offWas; delete hc.rides.offWas; }
    g.root.remove(s.heap); s.heap.children[0]?.material.dispose(); for (const o of s.heap.children) o.geometry.dispose();
    g.root.remove(s.fire); for (const sp of s.fire.children) sp.material.dispose();
    for (const id of ['cold_kripa', 'cold_runner']) g.despawnNpc(id);
    // the cold open leaves nothing behind: no deeds of the fight, no wanted level, the Dharma as it was
    g.progress.dharma = s.was.dharma; g.progress.standing = { ...s.was.standing };
    if (g.echoes) g.echoes.reset();
    if (g.heat) g.heat.reset();
    if (g.campaign) { g.campaign.shownDharma = g.progress.dharma; g.campaign.shownStanding = { ...g.progress.standing }; g.campaign.lastReason = null; }
    g.sys.heroHp = 100;
  }
  shot(i, dur) {
    this.i = i; this.t = 0; this.dur = dur;
    const s = this.staged; const line = COLD_OPEN[i];
    if (s && line && line.shot === 'runner' && !s.runner) {
      const g = this.g; const r = g.npcs.get(g.spawnNpc({ npcId: 'npc_x_fleeing_soldier', model: 'world', entityId: 'cold_runner' }));
      if (r) { g.placeNpc(r, s.runFrom); s.runner = r; }
      // the hero stands at his place again after the fight, facing the camp
      g.placeHero(s.hero, Math.atan2(s.inward.x, s.inward.z));
    }
    if (s && line && line.shot === 'runner' && s.runner) {
      // he runs out of the fire toward the gate, and stops before the spear
      const km = this.g.f0ToKm(s.runTo);
      s.runner.task = 'walk_to'; s.runner.taskArgs = { x_km: km.x, y_km: km.y, run: true }; s.runner.faceTarget = null;
    }
  }
  // the camera of the beat: from a to b over its time, looking from la to lb (scene positions)
  points() {
    const g = this.g, s = this.staged; if (!g || !s) return null;
    const S = (v) => g.sceneOf(v);
    const head = S(s.hero).add(V(0, 1.62, 0)); const I = s.inward, R = s.side;
    const kind = (COLD_OPEN[this.i] || {}).shot;
    if (kind === 'wide') {
      return { a: S(s.hero).addScaledVector(I, -46).addScaledVector(R, 14).add(V(0, 26, 0)), b: S(s.hero).addScaledVector(I, -30).addScaledVector(R, 8).add(V(0, 12, 0)),
        la: S(s.gate).addScaledVector(I, 34).add(V(0, 6, 0)), lb: S(s.gate).addScaledVector(I, 22).add(V(0, 3, 0)) };
    }
    if (kind === 'gate') {
      return { a: head.clone().addScaledVector(I, -4.6).addScaledVector(R, -1.4).add(V(0, 0.3, 0)), b: head.clone().addScaledVector(I, -3.4).addScaledVector(R, -0.9).add(V(0, 0.15, 0)),
        la: S(s.gate).addScaledVector(I, 14).add(V(0, 2.2, 0)), lb: S(s.gate).addScaledVector(I, 12).add(V(0, 2.0, 0)) };
    }
    if (kind === 'runner') {
      const r = s.runner ? S(s.runner.pos).add(V(0, 1.5, 0)) : S(s.gate).addScaledVector(I, 6).add(V(0, 1.5, 0));
      return { a: head.clone().addScaledVector(I, -1.5).addScaledVector(R, 0.75).add(V(0, 0.12, 0)), b: head.clone().addScaledVector(I, -1.1).addScaledVector(R, 0.6).add(V(0, 0.08, 0)), la: r, lb: r };
    }
    // close on his face, slowly in
    return { a: head.clone().addScaledVector(I, 1.3).addScaledVector(R, 0.75).add(V(0, 0.02, 0)), b: head.clone().addScaledVector(I, 0.8).addScaledVector(R, 0.45),
      la: head.clone().add(V(0, -0.02, 0)), lb: head.clone().add(V(0, -0.03, 0)) };
  }
  // the spear in his hands, no shield, all through the cold open (the kit of a new game, economy.js, would put them back)
  arm() {
    const W = this.hc && this.hc.weapons; if (!W) return;
    if (W.back === 'spear' && W.selected === 'spear' && W.drawn && !W.hasShield && !W.shieldOn) return;
    W.back = 'spear'; W.selected = 'spear'; W.drawn = true; W.shieldOn = false; W.hasShield = false; W.refresh();
  }
  // the glows flicker (also during the fight, when the game's camera is on: coldfight.js calls this)
  flicker() {
    if (!this.staged) return;
    this.arm();
    const now = performance.now() / 1000;
    for (const sp of this.staged.fire.children) {
      const u = sp.userData;
      if (u.smoke != null) { const r = (now * 0.08 + u.ph) % 1; sp.position.y = u.smoke + r * 14; sp.material.opacity = 0.55 * Math.sin(r * Math.PI); sp.scale.set(u.base * (1 + r * 0.6), u.base * 0.7 * (1 + r * 0.6), 1); continue; }
      if (u.wide) { if (u.o0 == null) u.o0 = sp.material.opacity; const q = u.wide[0] > 300 ? 0.04 : 0.16; sp.material.opacity = u.o0 * (1 - q + q * Math.sin(now * 3.1 + u.ph) * Math.sin(now * 7.3 + u.ph * 1.7)); continue; }      // (it flickers)
      const f = 1 + 0.12 * Math.sin(now * 5.3 + u.ph) + 0.07 * Math.sin(now * 11.1 + u.ph * 2); const fl = u.low ? 1 + 0.18 * Math.sin(now * 9.7 + u.ph * 3) : 1;
      sp.scale.set(u.base * f, u.base * (u.low ? 2 * fl : 0.8) * f, 1);
    }
  }
  update(dt) {
    if (this.i < 0 || !this.staged) return false;
    this.t += dt;
    const p = this.points(); if (!p) return false;
    const k = ease(Math.min(1, this.t / this.dur));
    const cam = this.ui.c.camera;
    cam.position.lerpVectors(p.a, p.b, k); cam.lookAt(V().lerpVectors(p.la, p.lb, k));
    this.ui.c.looks.overview = false;
    this.flicker();
    if (this.staged.runner && this.staged.runner.task !== 'walk_to' && COLD_OPEN[this.i]?.shot !== 'wide') this.staged.runner.faceTarget = this.staged.hero.clone();
    return true;
  }
}
const GLOW_FAR = 420;          // metres behind the gate: beyond the wall and the houses, nearer than the hills
// the glow of a great fire below the horizon: yellow at its foot, orange, gone without an edge
let skyGlowTex = null;
function skyGlowTexture() {
  if (skyGlowTex) return skyGlowTex;
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), I = x.createImageData(N, N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const r = Math.min(1, Math.hypot(i + 0.5 - N / 2, j + 0.5 - N / 2) / (N / 2)), a = (1 - r * r) ** 3, k = (j * N + i) * 4;
    I.data[k] = 255; I.data[k + 1] = 104 + 56 * a; I.data[k + 2] = 26 + 30 * a; I.data[k + 3] = 255 * a;
  }
  x.putImageData(I, 0, 0); skyGlowTex = new THREE.CanvasTexture(c); skyGlowTex.colorSpace = THREE.SRGBColorSpace; return skyGlowTex;
}
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,160,1)'); gr.addColorStop(0.35, 'rgba(255,140,50,0.55)'); gr.addColorStop(1, 'rgba(255,90,20,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace; return glowTex;
}

// ------------------------------------------------------------------ the camera of the ending: a slow circle over its place
export class EndingCam {
  constructor(ctx, at) { this.ctx = ctx; this.at = at; this.t = 0; this.a0 = 0.6; }
  update(dt) {
    const { world, camera } = this.ctx; this.t += dt;
    const a = this.a0 + this.t * 0.03; const R = 0.16 - Math.min(0.05, this.t * 0.0012);
    const g = (x, y) => world.heightAt(world.toLocal(x, y), true) ?? 3.2;
    const px = this.at[0] + Math.sin(a) * R, py = this.at[1] + Math.cos(a) * R;
    const pos = world.toLocal(px, py); pos.y = g(px, py) + 46 - Math.min(14, this.t * 0.35);
    const look = world.toLocal(this.at[0], this.at[1]); look.y = g(this.at[0], this.at[1]) + 4;
    camera.position.copy(pos); camera.lookAt(look);
    this.ctx.looks.overview = false;
  }
}

// the cards of an ending, the right version of each for this play-through
// (g: the game, for the variants of this play-through: src/game/endings.js)
export function endingCards(id, flags, g = null) {
  const E = ENDINGS[id]; if (!E) return [];
  const cards = E.cards.map((c) => {
    if (!c.alive) return c;
    const alive = c.alive.some((f) => flags.get(f) != null && flags.get(f) !== false);
    return alive ? c : { ...c, en: c.en_lost, hi: c.hi_lost };
  });
  return g ? variantCards(g, id, cards) : cards;
}

// ------------------------------------------------------------------ "Your path" (the pause menu)
export function buildPath(body, ui) {
  const g = ui.game; const cam = g && g.campaign; const L = ui.lang; const t = (k) => ui.t(k);
  const T = (o) => (o ? (L === 'hi' ? o.hi || o.en : o.en) : '');
  body.classList.add('pth');
  if (!cam) { body.innerHTML = `<p class="pth-none">${esc(t('p_choices_none'))}</p>`; return; }
  const p = g.progress; const band = bandOf(p.dharma);
  const D = ui.data; const ch = D && D.chapters[p.chapter - 1];
  const side = g.flags.get('dharma.side');
  const found = foundEndings();
  const left = document.createElement('section'); left.className = 'pth-left'; body.appendChild(left);
  left.innerHTML = `<div class="pth-wheel" data-band="${band.id}" style="--a:${(Math.max(-100, Math.min(100, p.dharma)) / 100) * 150}deg">${dharmaWheelSvg()}</div>` +
    `<div class="pth-band"><small>${esc(t('p_dharma'))} ${p.dharma > 0 ? '+' : ''}${Math.round(p.dharma)}</small><b>${esc(g.hud.t('band_' + band.id))}</b><p>${esc(t('p_band_note_' + band.id))}</p></div>` +
    `<div class="pth-bands">${BANDS.map((b) => `<i class="${b.id}${b.id === band.id ? ' on' : ''}" title="${esc(g.hud.t('band_' + b.id))}"></i>`).join('')}</div>` +
    `<div class="pth-row"><span>${esc(t('p_chapter'))}</span><b>${L === 'hi' ? `18 ${esc(t('p_of'))} ${p.chapter}` : `${p.chapter} ${esc(t('p_of'))} 18`}${ch ? ` · ${esc(T(ch.title))}` : ''}</b></div>` +
    `<div class="pth-row"><span>${esc(t('p_side'))}</span><b>${esc(side === 'pandava' ? t('p_side_pandava') : side === 'kaurava' ? t('p_side_kaurava') : t('p_side_none'))}</b></div>` +
    (() => { const b = bondRow(g); return `<div class="pth-row" data-ui="path_bonds"><span>${esc(b.label)}</span><b>${esc(b.text)}</b></div>`; })() +
    `<div class="pth-row"><span>${esc(t('p_events'))}</span><b>${cam.st.helped} ${esc(t('p_helped'))} · ${cam.st.ignored} ${esc(t('p_ignored'))}</b></div>` +
    `<div class="pth-road"><small>${esc(t('p_road'))}</small><p>${esc(t('omen_' + cam.omen()))}</p></div>` +
    `<div class="pth-row end"><span>${esc(t('endings_found'))}</span><b>${found.length} / ${endingsShown().length}</b></div><button type="button" class="ui-btn pth-ends" data-f="p" data-ui="path_endings">${esc(agw(L, 'all_endings'))} ›</button>`;
  left.querySelector('.pth-ends').addEventListener('click', () => ui.push('endings'));
  const right = document.createElement('section'); right.className = 'pth-right'; body.appendChild(right);
  const choices = cam.st.choices.slice().reverse();
  let html = `<h4>${esc(t('p_choices'))}</h4>`;
  if (!choices.length) html += `<p class="pth-none">${esc(t('p_choices_none'))}</p>`;
  html += '<ol class="pth-list">';
  for (const c of choices.slice(0, 40)) {
    const chips = [];
    if (c.dharma) chips.push(`<i class="${c.dharma > 0 ? 'up' : 'down'}">${c.dharma > 0 ? '+' : '−'}${Math.abs(c.dharma)} ${esc(g.hud.t('dharma'))}</i>`);
    for (const [k, v] of Object.entries(c.standing || {})) chips.push(`<i class="${v > 0 ? 'up' : 'down'} st">${v > 0 ? '+' : '−'}${Math.abs(v)} ${esc(ORGS[k] ? T(ORGS[k]) : k)}</i>`);
    html += `<li class="${c.big ? 'big' : ''}"><small>${c.chapter ? `${esc(t('chapter'))} ${c.chapter} · ` : ''}${esc(T(c.title))}${c.big ? ` · <em>${esc(t('p_great'))}</em>` : ''}</small>` +
      `<span>“${esc(T(c.text))}”</span><div class="chips">${chips.join('')}</div></li>`;
  }
  html += '</ol>';
  const outs = cam.st.outcomes.slice().reverse().filter((o) => !/^(done|fallback|plain|other)$/.test(o.outcome) && cam.meta(o.mission)).slice(0, 12);
  if (outs.length) {
    html += `<h4>${esc(t('p_outcomes'))}</h4><ul class="pth-outs">`;
    for (const o of outs) html += `<li><b>${esc(T(cam.meta(o.mission).title))}</b> <span></span></li>`;
    html += '</ul>';
  }
  html += deedsHtml(g);
  right.innerHTML = html;
  for (const li of right.querySelectorAll('.pth-list li')) { li.tabIndex = -1; li.dataset.f = 'p'; }
  // one line of what came of each; a mission without a line keeps its title alone (the ids are never shown)
  if (outs.length) howItWent(ui.c.base).then((W) => { right.querySelectorAll('.pth-outs span').forEach((e, i) => { const o = outs[i]; e.textContent = T(W[o.mission]?.[o.outcome]); }); });
}
// the lines of "How it went" (game/ui/how_it_went.json): read when the page first needs them, not at the start
let went = null;
const howItWent = (base) => (went ||= fetch(base + 'game/ui/how_it_went.json').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).catch(() => { went = null; return {}; }));

// the cards of the ending with "How it came to this" after the first one, and the deeds themselves (kept for the page of endings)
export async function endingDeck(ui, id) {
  const g = ui.game; let deeds = []; try { deeds = endingDeeds(g, id, await Promise.race([howItWent(ui.c.base), new Promise((ok) => setTimeout(() => ok({}), 4000))])); } catch (e) { console.warn('deeds', e); }
  const cards = endingCards(id, g.flags, g), d = deedsCard(deeds); if (d && cards.length) cards.splice(1, 0, d); return { cards, deeds };
}
// another ending of his that stands open now (doors.js): he may play it at once
function alsoOpen(g, id) {
  const cam = g && g.campaign, D = cam && cam.doors, st = cam && cam.st.threads; if (!D || !st) return null;
  for (const o of Object.values(st.offer || {})) for (const x of (o && o.ids) || []) { const d = D.door(x); if (x !== id && d && D.on(d) && !foundEndings().includes(x)) return x; }
  return null;
}
// the ending sequence's view (ui.js mode 'ending'): a card, or the credits
export function renderEnding(layer, ui) {
  const E = ui.ending; const id = E.id; const D = ENDINGS[id]; const L = ui.lang; const t = (k) => ui.t(k);
  const T = (o) => (o ? (L === 'hi' ? o.hi || o.en : o.en) : '');
  const v = document.createElement('div'); v.className = 'ui-ending'; layer.appendChild(v);
  const touch = ui.device === 'touch'; echoStyle();
  if (E.step < E.cards.length) {
    const c = E.cards[E.step], all = endingsShown().includes(id) ? endingsShown() : [...endingsShown(), id];
    if (E.said !== E.step) { E.said = E.step; spoken.line('narrator', L === 'hi' ? c.hi : c.en); }          // (the storyteller reads the card)
    v.innerHTML = `<div class="en-bars"><i></i><i></i></div><div class="en-card${E.step === 0 ? ' first' : ''}" data-ending="${id}" data-card="${E.step}"${c.variant ? ` data-variant="${esc(c.variant)}"` : ''}>` +
      (E.step === 0 ? `<div class="en-kicker">${esc(t('ending'))} · ${all.indexOf(id) + 1} ${esc(t('ending_of'))} ${all.length}</div><h1>${esc(T(D.title))}</h1>` : '') +
      `<small>${esc(T(c.who))}</small>${c.list ? `<ul class="en-list">${c.list.map((d) => `<li><i>${esc(t('chapter'))} ${d.ch}</i> ${esc(T(d))}</li>`).join('')}</ul>` : `<p>${esc(L === 'hi' ? c.hi : c.en)}</p>`}` +
      `<div class="en-dots">${E.cards.map((_, k) => `<i class="${k === E.step ? 'on' : k < E.step ? 'done' : ''}"></i>`).join('')}</div>` +
      `<button type="button" class="en-next" data-ui="ending_next" data-f="main">${esc(touch ? t('tap_next') : t('enter_next'))}</button></div>`;
    v.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); ui.endingNext(); });
    v.querySelector('.en-next').addEventListener('click', () => ui.endingNext());
    return { el: v, group: 'main' };
  }
  if (E.said !== -1) { E.said = -1; spoken.stop(); }
  // the credits: the end, this ending among the four, the story the player made, who made the game
  const g = ui.game; const p = g ? g.progress : { dharma: 0 }; const band = bandOf(p.dharma);
  const side = g && g.flags.get('dharma.side');
  const found = foundEndings();
  const cam = g && g.campaign;
  const say = lastWords(g, id), also = alsoOpen(g, id); echoStyle();
  const roll = (L === 'hi' ? CREDITS_HI : CREDITS).map(([h, x]) => `<div class="en-cr"><h4>${esc(h)}</h4><p>${esc(x)}</p></div>`).join('');
  v.innerHTML = `<div class="en-credits"><div class="en-roll">` +
    `<div class="en-end">${esc(t('the_end'))}</div><h1>${esc(T(D.title))}</h1>${say ? `<p class="en-say">${esc(T(say))}</p>` : ''}` +
    `<div class="en-found" data-found="${found.length}"><small>${esc(t('endings_found'))}</small><b>${found.length} / ${endingsShown().length}</b><div>${endingsShown().map((x) => `<span class="${found.includes(x) ? 'got' : ''}${x === id ? ' now' : ''}">${found.includes(x) ? esc(T(ENDINGS[x].title)) : esc(t('ending_unknown'))}</span>`).join('')}</div></div>` +
    `<div class="en-story"><h4>${esc(t('your_story'))}</h4><p>${esc(side === 'pandava' ? t('p_side_pandava') : side === 'kaurava' ? t('p_side_kaurava') : '')}</p>` +
    `<p>${esc(t('p_dharma'))}: <b>${esc(g ? g.hud.t('band_' + band.id) : band.id)}</b> (${p.dharma > 0 ? '+' : ''}${Math.round(p.dharma)}) · ${esc(t('p_choices'))}: ${cam ? cam.st.choices.length : 0}</p></div>` +
    becauseHtml(g, id) +
    roll + `<div class="en-btns"><button type="button" class="ui-btn gold" data-ui="ending_keep" data-f="main">${esc(t('keep_playing'))}</button>` +
    (hasEve() ? `<button type="button" class="ui-btn eve" data-ui="ending_eve" data-f="main">${esc(ew(L, 'eve'))}<small>${esc(ew(L, 'eve_sub'))}</small></button>` : '') +
    (also ? `<button type="button" class="ui-btn" data-ui="ending_also" data-f="main">${esc(agw(L, 'also', { t: T(ENDINGS[also].title) }))}<small>${esc(agw(L, 'play_now'))}</small></button>` : '') +
    `<button type="button" class="ui-btn" data-ui="ending_page" data-f="main">${esc(agw(L, 'all_endings'))}</button><button type="button" class="ui-btn" data-ui="ending_title" data-f="main">${esc(t('to_title'))}</button></div></div></div>`;
  v.querySelector('[data-ui="ending_keep"]').addEventListener('click', () => ui.endingDone(true));
  v.querySelector('[data-ui="ending_eve"]')?.addEventListener('click', () => ui.endingDone('eve'));
  v.querySelector('[data-ui="ending_also"]')?.addEventListener('click', () => { g.campaign.doors.openAlso(also); g.campaign.acc = 1; ui.endingDone(true); });
  v.querySelector('[data-ui="ending_page"]').addEventListener('click', () => ui.endingDone('page'));
  v.querySelector('[data-ui="ending_title"]').addEventListener('click', () => ui.endingDone(false));
  return { el: v, group: 'main' };
}

// ------------------------------------------------------------------ the deeds (src/game/echoes.js)
// the ending's "Because you…": the side, the night, the Dharma and the deeds that led to this ending
function becauseHtml(g, id) {
  const e = g && g.echoes; if (!e) return '';
  echoStyle();
  const lines = e.because(id); if (!lines.length) return '';
  return `<div class="en-because" data-ui="ending_because"><h4>${esc(e.w('because_head'))}</h4><ul>${lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
}
// "Your path": the deeds the town remembers, newest first
function deedsHtml(g) {
  const e = g && g.echoes; if (!e) return '';
  echoStyle();
  const list = e.deedLines(10);
  const ch = g.hud.t('chapter');
  return `<h4>${esc(e.w('deeds_head'))}</h4>` + (list.length ? `<ul class="pth-deeds">${list.map((d) => `<li class="${d.good ? 'up' : d.bad ? 'down' : ''}"><small>${esc(ch)} ${d.ch}</small> ${esc(d.text)}${d.times > 1 ? ` <b>×${d.times}</b>` : ''}</li>`).join('')}</ul>` : `<p class="pth-none">${esc(e.w('deeds_none'))}</p>`);
}
let echoStyled = false;
function echoStyle() {
  if (echoStyled) return; echoStyled = true;
  const st = document.createElement('style');
  st.textContent = `.en-list { list-style: none; margin: 4px auto 0; padding: 0; max-width: 620px; text-align: left; } .en-list li { margin: 3px 0; font-size: clamp(14px, 1.5vw, 18px); line-height: 1.3; } .en-list li i { font-style: normal; font-size: 0.78em; color: var(--u-gold, #d9a441); margin-right: 5px; white-space: nowrap; }
@media (max-height: 420px) { .en-list li { margin: 1px 0; font-size: 13.5px; } } .en-say { font-style: italic; max-width: 560px; margin: 2px auto 10px; }
.en-because { margin: 0 auto 18px; text-align: left; max-width: 560px; }
.en-because h4 { margin: 10px 0 6px; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-gold, #d9a441); text-align: center; }
.en-because ul { list-style: none; margin: 0; padding: 0; }
.en-because li { position: relative; padding: 4px 0 4px 18px; font-size: 14px; line-height: 1.45; color: #e2d5bb; }
.en-because li::before { content: ""; position: absolute; left: 2px; top: 11px; width: 6px; height: 6px; transform: rotate(45deg); background: var(--u-gold, #d9a441); }
.pth-deeds { list-style: none; margin: 0 0 8px; padding: 0; }
.pth-deeds li { padding: 3px 0 3px 10px; font-size: 13.5px; color: #e2d5bb; border-left: 2px solid rgba(217, 164, 65, 0.35); margin: 3px 0; }
.pth-deeds li.up { border-left-color: #7fae4a; } .pth-deeds li.down { border-left-color: #b0561f; }
.pth-deeds li small { color: var(--u-gold, #d9a441); font-size: 11px; letter-spacing: 0.06em; margin-right: 4px; } .pth-deeds li b { color: var(--u-gold2, #f0c24a); font-weight: 600; }`;
  document.head.appendChild(st);
}
