// The score: a light music of the period made while it plays, that follows what the player is doing (doc 13 C5: layers
// that cross-fade, after RDR2), in five moods:
//   calm     the drone, now and then a venu (bamboo flute) phrase in the raga of the hour; a temple bell at dawn and dusk
//   explore  on the move: a soft mridanga and a vina walking on the raga's notes join in
//   tension  sneaking, a watcher's meter rising, wanted but unseen: no flute; a low heartbeat on the dundubhi, lone vina notes
//   chase    wanted and seen, or riding hard with foes about: the dhol drives fast, the flute in quick runs
//   combat   foes at hand (the hero's melee.foes()): the mridanga and the dundubhi in a fighting pattern, the dhol under it
// and stings over them: victory (the dundubhi, a dhol roll, the conch, bells), defeat (falling vina notes, two slow
// drum strokes, then quiet), the conch for big moments (the watch in force, a fight against many), the swell under the
// title at the first ride out of the city.
// Each layer is a gain node; a mood sets the layer gains with a time constant (fast into a fight, slow back to calm),
// and a mood holds a few seconds after its reason ends, so the music does not flicker.  The drums play from one step
// clock on a timer a little ahead of the audio clock (slow frames do not break the rhythm); a light hit is left out
// when many voices sound (the phone).  The mood is looked at four times a second, not every frame.
// No tabla, sitar or shehnai (doc 13 C5: they come centuries later).
// A mission may call a mood itself (action set_music, src/game/mission_cues.js: game.cues.mood), or a silence: the drone, the
// flute and every drum fade out, while steps, wind, voices, the watch's drum and a sting are heard as ever.  Its call stands
// over what the game would choose; only a quiet one (calm, explore) gives way while a fight is on him.
// Wanted (doc 18 HUD6): no siren of a later age but the watch-post's war drum, the dundubhi, beating out over the
// world (the effects bus: heard with the music off too) and quickening with the level: 60 beats a minute at 1 to 132 at
// 5, the dhol joining from level 2 and its quick strokes from 4; louder while they see him.  The chase's own drive
// quickens with the level too.
import * as THREE from 'three';
import { SA } from './synth.js';

// ragas by the hour (their notes as semitones over Sa going up and coming down, and where a phrase may rest)
const RAGAS = {
  morning: { name: 'Bhairav', up: [0, 1, 4, 5, 7, 8, 11], down: [0, 1, 4, 5, 7, 8, 11], rest: [0, 7, 8] },
  noon: { name: 'Brindavani Sarang', up: [0, 2, 5, 7, 11], down: [0, 2, 5, 7, 10], rest: [0, 7, 2] },
  afternoon: { name: 'Bhimpalasi', up: [0, 3, 5, 7, 10], down: [0, 2, 3, 5, 7, 9, 10], rest: [0, 5, 7] },
  evening: { name: 'Yaman', up: [-1, 2, 4, 6, 7, 9, 11], down: [0, 2, 4, 6, 7, 9, 11], rest: [0, 4, 11] },
  night: { name: 'Malkauns', up: [-2, 0, 3, 5, 8, 10], down: [0, 3, 5, 8, 10], rest: [0, 5, 8] },
};
export const MOODS = ['calm', 'explore', 'tension', 'chase', 'combat'];
export const callOf = (called, fight) => (called && fight && (called === 'calm' || called === 'explore') ? 'combat' : called || null);
const LAYERS = ['drone', 'flute', 'vina', 'soft', 'pulse', 'drive', 'battle'];
const MIX = {
  calm: { drone: 0.34, flute: 0.42, vina: 0, soft: 0, pulse: 0, drive: 0, battle: 0 },
  explore: { drone: 0.26, flute: 0.4, vina: 0.3, soft: 0.3, pulse: 0, drive: 0, battle: 0 },
  tension: { drone: 0.4, flute: 0, vina: 0.3, soft: 0, pulse: 0.6, drive: 0, battle: 0 },
  chase: { drone: 0.22, flute: 0.42, vina: 0, soft: 0, pulse: 0, drive: 0.7, battle: 0 },
  combat: { drone: 0.22, flute: 0.3, vina: 0, soft: 0, pulse: 0, drive: 0.25, battle: 0.75 },
  silence: { drone: 0, flute: 0, vina: 0, soft: 0, pulse: 0, drive: 0, battle: 0 },
};
const STEP = { calm: 0.36, explore: 0.34, tension: 0.3, chase: 0.19, combat: 0.21, silence: 0.36 };     // seconds a step of the drum clock
const FADE = { calm: 2.0, explore: 1.4, tension: 0.9, chase: 0.45, combat: 0.3, silence: 0.35 };       // the cross-fade into a mood (time constant)
const HOLD = { combat: 4, chase: 6, tension: 3, explore: 3, calm: 0 };                   // seconds a mood stays after its reason ends
const ORDER = ['combat', 'chase', 'tension', 'explore'];
export const WANTED_BPM = [0, 60, 76, 92, 112, 132];
// drum patterns, a list a step: [sound, gain, offset in steps]
const PAT = {
  soft: [[['mrd_tha', 0.6]], 0, 0, 0, 0, 0, [['mrd_nam', 0.35]], 0, [['mrd_ta', 0.3]], 0, 0, 0, [['mrd_nam', 0.4]], 0, [['mrd_ta', 0.25]], 0],
  pulse: [[['dundubhi', 0.75], ['mrd_tha', 0.45, 0.8]], 0, 0, [['dhol_tilli', 0.12]]],
  drive: [[['dhol_dagga', 1]], [['dhol_tilli', 0.5]], [['dhol_tilli', 0.35]], [['dhol_dagga', 0.8]], [['dhol_tilli', 0.5]], [['dhol_dagga', 0.7]], [['dhol_tilli', 0.55]], [['dhol_tilli', 0.4], ['mrd_ta', 0.3]]],
  battle: [[['dundubhi', 0.9], ['mrd_dhin', 0.8]], [['mrd_ta', 0.4]], [['mrd_nam', 0.6]], [['mrd_ta', 0.4]], [['mrd_tha', 0.8]], [['mrd_ta', 0.4]], [['mrd_nam', 0.6]], [['mrd_dhin', 0.7]],
    [['dundubhi', 0.7], ['mrd_tha', 0.7]], 0, [['mrd_nam', 0.6]], [['mrd_ta', 0.5]], [['mrd_dhin', 0.8]], [['mrd_ta', 0.4]], [['mrd_nam', 0.6]], [['mrd_ta', 0.5], ['dhol_tilli', 0.4]]],
};
const FLUTE_SA = SA * 2;               // the venu's Sa (C#4)
const DUR = [0.32, 0.45, 0.6, 0.8, 1.1, 1.5], DUR_FAST = [0.14, 0.19, 0.24, 0.32, 0.45];
const any = (a) => a[Math.floor(Math.random() * a.length)];
const _v = new THREE.Vector3();

// which short tune each ending has: the endings of one hero all have different ones
const END_TUNE = { end_dharma: 'lesson', end_names: 'lesson', end_kuru: 'watch', end_shadow: 'heart', end_soldier: 'wheel', end_dogroad: 'string', end_widows: 'harvest', end_ferry: 'feast', end_golden: 'feast', end_lamps: 'river', end_song: 'river', end_race: 'race', end_keys: 'keys', end_seller: 'drop' };
export class Music {
  constructor(s) {
    this.s = s; const ctx = s.ctx;
    this.bed = ctx.createGain(); this.bed.connect(s.musicBus);                      // every layer; a sting lowers it
    this.stingG = ctx.createGain(); this.stingG.gain.value = 0.9; this.stingG.connect(s.musicBus);
    this.L = {}; this.want = {};
    for (const k of LAYERS) { const g = ctx.createGain(); g.gain.value = MIX.calm[k]; g.connect(this.bed); this.L[k] = g; this.want[k] = MIX.calm[k]; }
    this.live = Object.fromEntries(LAYERS.map((k) => [k, 0]));                     // audio time a fading layer still plays until
    this.wave = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.22, 0.09, 0.035, 0.015]));
    this.droneSrc = null; this.nextPhrase = ctx.currentTime + 4; this.phrases = 0;
    this.mood = 'calm'; this.forced = null; this.called = null; this.reason = Object.fromEntries(ORDER.map((k) => [k, -1e9]));
    this.stepLen = STEP.calm; this.step = 0; this.nextStep = 0; this.hits = 0; this.skipped = 0;
    this.moveT = 0; this.fought = new Set(); this.prevHp = 100; this.quietUntil = 0; this.lastConch = -1e9;
    this.stings = { victory: 0, defeat: 0, conch: 0 }; this.log = []; this.night = false; this.vinaNote = 0;
    this.raga = RAGAS.afternoon; this.nextBell = ctx.currentTime + 30;
    // the watch's drum (wanted): its own gain on the effects bus
    this.watchG = ctx.createGain(); this.watchG.gain.value = 0; this.watchG.connect(s.sfxBus || s.musicBus);
    this.wanted = { level: 0, seen: false, bpm: 0, beats: 0 }; this.nextBeat = 0; this.beatN = 0;
    this.timer = setInterval(() => this.schedule(), 100);
  }
  state() {
    const r2 = (v) => Math.round(v * 100) / 100;
    return {
      on: this.s.vol.musicOn, playing: !!this.droneSrc && this.s.vol.musicOn && this.s.vol.music > 0, raga: this.raga.name, mood: this.mood, forced: this.forced, called: this.called,
      mix: { ...this.want }, gains: Object.fromEntries(LAYERS.map((k) => [k, r2(this.L[k].gain.value)])), bed: r2(this.bed.gain.value),
      drums: LAYERS.some((k) => k !== 'drone' && k !== 'flute' && k !== 'vina' && this.want[k] > 0), tabla: false, hits: this.hits, skipped: this.skipped,
      phrases: this.phrases, action: this.mood !== 'calm' && this.mood !== 'explore' && this.mood !== 'silence', stings: { ...this.stings }, log: this.log.slice(-10), step: this.stepLen,
      wanted: { ...this.wanted, gain: r2(this.watchG.gain.value) },
    };
  }

  // ---------------------------------------------------------------- per frame: the drone once made; the mood four times a second
  update(dt) {
    const s = this.s;
    if (!this.droneSrc) {
      const b = s.buffer('tanpura');
      if (b) { const src = s.ctx.createBufferSource(); src.buffer = b; src.loop = true; src.connect(this.L.drone); src.start(s.ctx.currentTime + 0.05); this.droneSrc = src; }
    }
    this.lookT = (this.lookT || 0) - dt; if (this.lookT > 0) return;
    const step = 0.25 - this.lookT; this.lookT = 0.25;
    this.decide(step);
  }
  // what the player is doing -> the mood
  decide(dt) {
    const s = this.s, c = s.c, now = performance.now() / 1000, R = this.reason;
    const time = c.timeName(); this.raga = RAGAS[time] || RAGAS.afternoon; this.night = time === 'evening' || time === 'night';
    const g = c.game && c.game(), ctl = (c.ctl && c.ctl()) || (g && g.c && g.c.heroControls) || null;
    const had = this.called; this.called = (g && g.cues && g.cues.mood) || null;          // (what the mission calls: also while a scene or the pass card is up)
    if (c.ui.mode !== 'play' && !this.forced && !this.called) { if (had) this.setMood('calm'); return; }          // (left for the menu in the middle of its chase)          // paused, a menu: the mood holds
    {
      const st = c.state;
      // foes at hand (fight), or about (a hard ride with foes near is a chase)
      let near = 0, about = 0;
      if (ctl && ctl.melee) {
        for (const a of ctl.melee.foes()) {
          if (a.down || a.gone) continue;
          const d = a.pos(_v).distanceTo(ctl.state.pos);
          if (d < 16) { near++; this.fought.add(a); }
          if (d < 60) about++;
        }
      }
      if (near) R.combat = now;
      // a won fight: every foe of it down (or gone), the hero standing
      const hp = ctl ? ctl.hp() : g && g.sys ? g.sys.heroHp : 100;
      if (!near && this.fought.size && this.mood === 'combat') {
        let all = true; for (const a of this.fought) if (!(a.down || a.gone)) { all = false; break; }
        if (all && hp > 0) { R.combat = -1e9; this.fought.clear(); this.sting('victory'); }
      }
      if (this.mood !== 'combat' && !near) this.fought.clear();
      // the hero falls
      if (hp <= 0 && this.prevHp > 0) { this.sting('defeat'); this.quietUntil = now + 6; for (const k of ORDER) R[k] = -1e9; this.fought.clear(); }
      this.prevHp = hp;
      // wanted: the watch has seen him (chase), or seeks him unseen (tension)
      const heat = s.folk ? s.folk.heatNow(g) : { level: (g && g.heat && g.heat.level) || 0, seen: !!(g && g.heat && g.heat.seen) };
      const m = ctl && ctl.mount, mounted = !!(m && (m.riding || m.driving));
      if ((heat.level >= 1 && heat.seen) || (mounted && m.gait >= 3 && about) || (g && g.sys && g.sys.race)) R.chase = now;
      let meter = 0;
      if (g && g.stealthWatchers) for (const w of g.stealthWatchers().keys()) meter = Math.max(meter, w.meter || 0);
      const timers = g && g.runner && g.runner.ctx && g.runner.ctx.timers && g.runner.ctx.timers.size;
      if ((ctl && ctl.moves && ctl.moves.crouch && !mounted) || meter > 0 || (heat.level >= 1 && !heat.seen) || (g && (g.arch || timers))) R.tension = now;
      // on the move a while (on foot or riding)
      this.moveT = st.speed > 0.6 ? Math.min(8, this.moveT + dt) : Math.max(0, this.moveT - dt * 0.6);
      if (this.moveT > 3.5) R.explore = now;
      this.lastHeat = heat;
      this.setWanted(heat);
    }
    let want = 'calm';
    const call = callOf(this.called, now - R.combat <= HOLD.combat);
    if (this.forced) want = this.forced;
    else if (call) want = call;
    else if (now >= this.quietUntil) for (const k of ORDER) if (now - R[k] <= HOLD[k]) { want = k; break; }
    this.setMood(want);
  }
  // the watch's drum: its tempo by the level, louder while they see him
  setWanted(heat) {
    const L = Math.max(0, Math.min(5, heat.level | 0)), w = this.wanted;
    if (L === w.level && !!heat.seen === w.seen) return;
    const t = this.s.ctx.currentTime;
    w.level = L; w.seen = !!heat.seen; w.bpm = WANTED_BPM[L];
    this.watchG.gain.cancelScheduledValues(t); this.watchG.gain.setTargetAtTime(L ? (w.seen ? 0.62 : 0.4) : 0, t, L ? 0.3 : 0.8);
    this.log.push('wanted:' + L); if (this.log.length > 20) this.log.shift();
  }
  watchDrum(now) {
    const s = this.s, w = this.wanted;
    if (!w.level) { this.nextBeat = 0; return; }
    if (this.nextBeat < now) { this.nextBeat = now + 0.05; this.beatN = 0; }
    const every = 60 / w.bpm, ahead = now + 0.35, busy = s.voices.length > 15;
    while (this.nextBeat < ahead) {
      const at = this.nextBeat, k = this.beatN;
      // the great drum on every beat (the first of four the strongest), the dhol between from level 2, quick strokes from 4
      s.play('dundubhi', { node: this.watchG, at, gain: k % 4 === 0 ? 0.95 : 0.7, rate: 1.05, prio: 1, as: 'watch_drum' });
      if (w.level >= 2 && !busy) s.play('dhol_dagga', { node: this.watchG, at: at + every / 2, gain: 0.45, prio: 0, as: 'watch_dhol' });
      if (w.level >= 4 && !busy) { s.play('dhol_tilli', { node: this.watchG, at: at + every / 4, gain: 0.3, prio: 0, as: 'watch_dhol' }); s.play('dhol_tilli', { node: this.watchG, at: at + (3 * every) / 4, gain: 0.3, prio: 0, as: 'watch_dhol' }); }
      w.beats++; this.beatN++; this.nextBeat += every;
    }
  }
  setMood(m) {
    if (m === this.mood) return;
    const ctx = this.s.ctx, t = ctx.currentTime, prev = this.mood;
    this.mood = m;
    for (const k of LAYERS) {
      const v = MIX[m][k] * (this.night && (k === 'drone' || k === 'flute') ? 0.8 : 1);
      this.L[k].gain.cancelScheduledValues(t); this.L[k].gain.setTargetAtTime(v, t, v > this.want[k] ? FADE[m] : FADE[m] * 1.5);
      this.want[k] = v;
      this.live[k] = v > 0 ? Infinity : t + FADE[m] * 6;
    }
    this.log.push(prev + '>' + m); if (this.log.length > 20) this.log.shift();
    // the conch for a big moment: the watch out in force, or a fight against many
    const now = performance.now() / 1000, heat = this.lastHeat || { level: 0 };
    if (now - this.lastConch > 40 && ((m === 'chase' && heat.level >= 3) || (m === 'combat' && this.fought.size >= 3))) this.sting('conch');
    // a quicker phrase soon after the music rises
    if ((m === 'chase' || m === 'combat') && this.nextPhrase > t + 2.5) this.nextPhrase = t + 1 + Math.random() * 1.5;
  }

  // ---------------------------------------------------------------- the clock: drums, vina, flute, bells
  schedule() {
    const s = this.s, ctx = s.ctx;
    if (ctx.state !== 'running') return;
    this.watchDrum(ctx.currentTime);                    // the watch's drum is of the world: with the music off too
    if (!s.vol.musicOn || !s.vol.music) return;
    const now = ctx.currentTime;
    if (this.nextStep < now) { this.nextStep = now + 0.05; this.step = 0; }
    const ahead = now + 0.35, busy = s.voices.length > 13;
    while (this.nextStep < ahead) {
      const at = this.nextStep, k = this.step;
      if (k % 8 === 0) this.stepLen = STEP[this.mood] * (this.mood === 'chase' ? 1.12 - 0.055 * this.wanted.level : 1);   // the tempo changes on a bar; a chase quickens with the level
      for (const layer of ['soft', 'pulse', 'drive', 'battle']) {
        if (this.live[layer] < at) continue;
        const P = PAT[layer], hit = P[k % P.length]; if (!hit) continue;
        for (const [name, gain, off] of hit) {
          if (busy && gain < 0.5) { this.skipped++; continue; }            // a light stroke left out when many sound
          s.play(name, { node: this.L[layer], at: at + (off || 0) * this.stepLen + (Math.random() - 0.5) * 0.01, gain: gain * (0.88 + 0.12 * Math.random()), prio: 0, as: 'music_' + layer });
          this.hits++;
        }
      }
      // the vina: walking notes on the move, a lone low note in tension
      if (this.live.vina >= at) {
        const every = this.mood === 'tension' ? 8 : 4;
        if (k % every === 0 && !(busy && k % (every * 2))) this.vina(at);
      }
      this.nextStep += this.stepLen; this.step++;
    }
    // a temple bell at dawn and dusk, when all is calm
    if (now > this.nextBell) {
      const time = s.c.timeName();
      if (this.mood === 'calm' && (time === 'morning' || time === 'evening') && !s.dialogue) s.play('ghanta', { node: this.L.drone, gain: 0.55, rate: any([0.5, 0.75, 1]), prio: 0, as: 'music_bell' });
      this.nextBell = now + 40 + Math.random() * 50;
    }
    // a venu phrase now and then (more often as things heat up), not over dialogue, never in tension
    if (now > this.nextPhrase - 0.3) {
      if (s.dialogue || s.c.ui.mode === 'loading' || this.want.flute <= 0) { this.nextPhrase = now + 3; return; }
      const fast = this.mood === 'chase' || this.mood === 'combat';
      const end = this.phrase(Math.max(now + 0.1, this.nextPhrase), fast);
      const gap = { calm: this.night ? [14, 30] : [8, 22], explore: [5, 12], chase: [2, 5], combat: [3, 7] }[this.mood] || [8, 20];
      this.nextPhrase = end + gap[0] + Math.random() * (gap[1] - gap[0]);
    }
  }
  vina(at) {
    const R = this.raga, low = R.down.map((n) => n - 12).concat([0]);
    if (this.mood === 'tension') this.vinaNote = any([-12, -12, -11, -7, -6]);
    else {
      let k = low.indexOf(this.vinaNote); if (k < 0) k = low.length - 1;
      k = Math.max(0, Math.min(low.length - 1, k + any([-1, -1, 1, 1, 2, -2, 0])));
      this.vinaNote = low[k];
    }
    this.s.play('vina', { node: this.L.vina, at, gain: this.mood === 'tension' ? 0.7 : 0.45 + 0.2 * Math.random(), rate: 2 ** (this.vinaNote / 12), prio: 0, as: 'music_vina' });
    this.hits++;
  }
  // a sting over the music: victory, defeat, the conch
  sting(kind) {
    const s = this.s, ctx = s.ctx; if (!ctx || !s.vol.musicOn) { this.stings[kind] = (this.stings[kind] || 0) + 1; return; }
    const t0 = ctx.currentTime + 0.05, o = (name, at, gain, rate) => s.play(name, { node: this.stingG, at, gain, rate, prio: 2, as: 'sting_' + kind });
    const duck = (to, secs) => { const b = this.bed.gain; b.cancelScheduledValues(t0); b.setTargetAtTime(to, t0, 0.15); b.setTargetAtTime(1, t0 + secs, 1.2); };
    if (kind === 'victory') {
      duck(0.25, 3.2);
      o('dundubhi', t0, 0.9);
      for (let i = 0; i < 6; i++) o('dhol_tilli', t0 + 0.1 + i * 0.06, 0.35 + i * 0.08);
      o('dhol_dagga', t0 + 0.48, 1); o('ui_start', t0 + 0.5, 0.65);
      [1, 1.335, 1.5].forEach((r, i) => o('ghanta', t0 + 0.9 + i * 0.35, 0.5, r));
    } else if (kind === 'defeat') {
      duck(0.05, 6);
      o('dundubhi', t0, 0.8); o('dundubhi', t0 + 1.5, 0.55, 0.92);
      [0, -2, -4, -5, -9].forEach((st, i) => o('vina', t0 + 0.3 + i * 0.42, 0.7 - i * 0.07, 2 ** ((st - 12) / 12)));
    } else if (kind === 'swell') {
      // the title at the first ride out of the city (src/game/endcards.js): the music rises, bells climb, a flute phrase
      const b = this.bed.gain; b.cancelScheduledValues(t0); b.setTargetAtTime(1.7, t0, 0.6); b.setTargetAtTime(1, t0 + 4.5, 1.5);
      o('dundubhi', t0, 0.45); o('ui_start', t0 + 0.4, 0.5, 0.94);
      [1, 1.122, 1.335, 1.5, 2].forEach((r, i) => o('ghanta', t0 + 0.8 + i * 0.42, 0.32 + i * 0.05, r));
      if (this.L && this.L.flute) this.phrase(t0 + 1.2);
    } else if (kind === 'conch') {
      duck(0.4, 2.5); this.lastConch = performance.now() / 1000;
      o('ui_start', t0, 0.7, 0.94); o('dundubhi', t0, 0.7);
    } else if (END_TUNE[kind]) this.endTune(END_TUNE[kind], t0, o, duck);
    this.stings[kind] = (this.stings[kind] || 0) + 1;
    this.log.push('sting:' + kind); if (this.log.length > 20) this.log.shift();
  }
  // the short tune of an ending (docs/design/28-endings.md part 4 "Music"), 6 to 10 seconds, from the sounds that are there
  endTune(name, t0, o, duck) {
    const flute = (at, fast, ...n) => { if (this.L && this.L.flute) this.phrase(t0 + at, fast, n.map(([s, d], i) => ({ s, d, kan: false, meend: !fast && i > 0, last: i === n.length - 1 }))); }, vina = (at, s, g = 0.55) => o('vina', t0 + at, g, 2 ** ((s - 12) / 12));
    duck(name === 'river' ? 0.4 : 0.06, name === 'watch' ? 9 : 7);
    if (name === 'lesson') { for (let i = 0; i < 4; i++) { o('mrd_tha', t0 + i * 1.5, 0.5); o('mrd_nam', t0 + 0.75 + i * 1.5, 0.3); } flute(0.8, false, [0, 0.9], [2, 0.7], [4, 0.9], [7, 1.4], [4, 0.6], [2, 0.7], [0, 1.8]); o('ghanta', t0 + 7, 0.5); }          // a slow drum, the flute of the morning, one bell
    else if (name === 'watch') for (let i = 0; i < 4; i++) o('dundubhi', t0 + i * 2.6, i === 3 ? 0.4 : 0.75, 0.86);          // the great drum alone, far apart, like a watch
    else if (name === 'heart') for (let i = 0; i < 6; i++) { o('dundubhi', t0 + i * 1.3, 0.5 - i * 0.06, 0.62); o('dundubhi', t0 + 0.28 + i * 1.3, 0.3 - i * 0.04, 0.6); }          // a low heart that grows weaker
    else if (name === 'string') [[0, -5], [2.2, 0], [4.6, 2], [6.4, -5]].forEach(([at, s]) => vina(at, s, 0.6));          // one string, far apart
    else if (name === 'drop') { for (let i = 0; i < 6; i++) o('ghanta', t0 + i * 1.25, 0.11, 3.4); vina(3.2, 1, 0.35); vina(6.6, 0, 0.3); }          // a drop of water, again and again
    else if (name === 'wheel') { for (let i = 0; i < 5; i++) o('wheel_roll', t0 + i * 0.9, 0.22, 0.7); flute(3.4, false, [0, 1.1], [3, 0.8], [5, 1.2], [3, 0.7], [0, 2]); }          // first the wheel, then a flute
    else if (name === 'harvest') { for (let i = 0; i < 8; i++) { o('dhol_dagga', t0 + i * 0.75, 0.18 + i * 0.04, 0.9); if (i % 2) o('dhol_tilli', t0 + 0.37 + i * 0.75, 0.14 + i * 0.03); } flute(3, false, [7, 0.9], [5, 0.5], [7, 1.1], [9, 0.6], [7, 0.8], [4, 1.9]); }          // a dhol that comes near
    else if (name === 'feast') { for (let i = 0; i < 11; i++) { o(i % 4 ? 'dhol_tilli' : 'dhol_dagga', t0 + i * 0.24, i % 4 ? 0.45 : 0.8); if (!(i % 4)) o('mrd_dhin', t0 + i * 0.24, 0.5); } vina(4.6, 0, 0.45); vina(5.7, 3, 0.4); vina(6.8, 2, 0.32); }          // the drums of the hall stop in the middle of a bar; a tune that breaks off
    else if (name === 'river') { [0, 7, 9, 7, 4, 7, 12].forEach((s, i) => vina(i * 0.62, s, 0.5)); [1, 1.26, 1.5].forEach((r, i) => o('ghanta', t0 + 1.2 + i * 1.6, 0.26, r)); flute(2.2, false, [7, 1], [9, 0.7], [12, 1.6], [9, 0.7], [7, 0.9], [4, 0.7], [0, 2]); }          // vina, small bells and a voice of the flute over the water
    else if (name === 'race') { for (let i = 0; i < 14; i++) o(i % 3 ? 'dhol_tilli' : 'dhol_dagga', t0 + i * 0.2, i % 3 ? 0.35 : 0.65, 1.08); flute(0.9, true, [0, 0.2], [4, 0.2], [7, 0.2], [9, 0.3], [7, 0.2], [12, 0.45], [9, 0.2], [7, 0.2], [4, 0.2], [0, 0.8]); }          // hooves and dhol, a small quick flute
    else { [0, 0.5, 1.7, 2.1, 3.5].forEach((t, i) => o('ghanta', t0 + t, 0.14, 2.6 + 0.35 * (i % 3))); [0, 1, 7, 5, 1, 0].forEach((s, i) => vina(1.1 + i * 0.95, s, 0.5 - i * 0.04)); }          // small sounds of keys, a vina
  }
  // a phrase: a walk on the raga's notes, mostly by step, up then down, ending long on a resting note
  compose(fast) {
    const R = this.raga, pool = (set) => { const o = []; for (const oct of [-12, 0, 12]) for (const n of set) { const v = n + oct; if (v >= -5 && v <= 17) o.push(v); } return [...new Set(o)].sort((a, b) => a - b); };
    const up = pool(R.up), down = pool(R.down);
    let cur = any([0, 7, R.rest[1], R.rest[2]]);
    const n = (fast ? 6 : 4) + Math.floor(Math.random() * 5), notes = [];
    for (let i = 0; i < n; i++) {
      const rising = i < n / 2 ? Math.random() < 0.7 : Math.random() < 0.3;
      const list = rising ? up : down; let k = 0;
      for (let j = 0; j < list.length; j++) if (Math.abs(list[j] - cur) < Math.abs(list[k] - cur)) k = j;
      k = Math.max(0, Math.min(list.length - 1, k + (rising ? 1 : -1) * (Math.random() < 0.78 ? 1 : 2)));
      cur = list[k];
      notes.push({ s: cur, d: any(fast ? DUR_FAST : DUR), kan: Math.random() < 0.22, meend: !fast && Math.random() < 0.3 });
    }
    const rests = pool(R.rest); let best = rests[0]; for (const r of rests) if (Math.abs(r - cur) < Math.abs(best - cur)) best = r;
    notes.push({ s: best, d: (fast ? 0.7 : 1.8) + Math.random() * 1.2, kan: false, meend: true, last: true });
    return notes;
  }
  // given: the notes themselves [{ s: semitones over the Sa, d: seconds, kan, meend }] (the endings' own short tunes)
  phrase(t0, fast = false, given = null) {
    const ctx = this.s.ctx, notes = given || this.compose(fast), f = (st) => FLUTE_SA * 2 ** (st / 12);
    const osc = ctx.createOscillator(), vib = ctx.createOscillator(), vibG = ctx.createGain(), env = ctx.createGain();
    const breath = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), bg = ctx.createGain();
    osc.setPeriodicWave(this.wave); vib.frequency.value = 5.3; vibG.gain.value = 0;
    vib.connect(vibG).connect(osc.frequency);
    breath.buffer = this.s.buffer('noise'); breath.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.9; bg.gain.value = 0.07;
    breath.connect(bp).connect(bg).connect(env);
    osc.connect(env); env.connect(this.L.flute); env.gain.value = 0;
    let t = t0; const loud = fast ? 0.5 : this.mood === 'explore' ? 0.42 : 0.38;
    osc.frequency.setValueAtTime(f(notes[0].s), t);
    env.gain.setValueAtTime(0, t); env.gain.setTargetAtTime(loud, t, fast ? 0.04 : 0.09);
    notes.forEach((n, i) => {
      const fr = f(n.s);
      if (i > 0) {
        if (n.kan) { osc.frequency.setTargetAtTime(fr * 2 ** (2 / 12), t - 0.08, 0.008); }       // a touch of the note above first
        osc.frequency.setTargetAtTime(fr, t - (n.kan ? 0.03 : 0), n.meend ? 0.09 : 0.016);       // slide (meend) or step
        if (!n.meend) { env.gain.setTargetAtTime(loud * 0.55, t - 0.035, 0.012); env.gain.setTargetAtTime(loud * (0.85 + 0.25 * Math.random()), t, 0.03); }
      }
      if (n.d > 0.9) { vibG.gain.setTargetAtTime(fr * 0.007, t + 0.35, 0.25); vibG.gain.setTargetAtTime(0, t + n.d - 0.1, 0.05); }
      t += n.d;
    });
    env.gain.setTargetAtTime(0, t - (fast ? 0.25 : 0.5), fast ? 0.15 : 0.3);
    const stop = t + 1.5;
    for (const o of [osc, vib, breath]) { o.start(t0); o.stop(stop); }
    osc.onended = () => { for (const nd of [osc, vib, vibG, env, breath, bp, bg]) nd.disconnect(); };
    this.phrases++;
    return t;
  }
}
