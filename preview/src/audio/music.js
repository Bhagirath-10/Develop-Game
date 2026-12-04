// A light score in an Indian classical feel, made while it plays: the tanpura drone (a loop of its four strings,
// synth.js), now and then a short bansuri phrase in the raga of the hour (a live oscillator with breath, slides and
// grace notes), and a soft tabla theka (keherwa) while the player is in action (archery, stealth, a timer, a fight).
// It sits low under everything, steps back under dialogue, cutscenes and the mission stingers (audio.js), and the
// settings turn it off.  The scheduler runs on its own timer, a little ahead of the clock, so slow frames do not
// break the rhythm.
import { SA } from './synth.js';

// ragas by the hour (their notes as semitones over Sa going up and coming down, and where a phrase may rest)
const RAGAS = {
  morning: { name: 'Bhairav', up: [0, 1, 4, 5, 7, 8, 11], down: [0, 1, 4, 5, 7, 8, 11], rest: [0, 7, 8] },
  noon: { name: 'Brindavani Sarang', up: [0, 2, 5, 7, 11], down: [0, 2, 5, 7, 10], rest: [0, 7, 2] },
  afternoon: { name: 'Bhimpalasi', up: [0, 3, 5, 7, 10], down: [0, 2, 3, 5, 7, 9, 10], rest: [0, 5, 7] },
  evening: { name: 'Yaman', up: [-1, 2, 4, 6, 7, 9, 11], down: [0, 2, 4, 6, 7, 9, 11], rest: [0, 4, 11] },
};
const THEKA = [['dha', 1], ['ge', 0.55], ['na', 0.7], ['ti', 0.5], ['na', 0.75], ['ka', 0.45], ['dhi', 0.85], ['na', 0.6]];   // keherwa, 8 beats
const BEAT = 0.29;                     // seconds a beat (a calm walking pace)
const FLUTE_SA = SA * 2;               // the bansuri's Sa (C#4)
const DUR = [0.32, 0.45, 0.6, 0.8, 1.1, 1.5];
const any = (a) => a[Math.floor(Math.random() * a.length)];

export class Music {
  constructor(s) {
    this.s = s; const ctx = s.ctx;
    this.drone = ctx.createGain(); this.drone.gain.value = 0.34; this.drone.connect(s.musicBus);
    this.melody = ctx.createGain(); this.melody.gain.value = 0.42; this.melody.connect(s.musicBus);
    this.tablaG = ctx.createGain(); this.tablaG.gain.value = 0; this.tablaG.connect(s.musicBus);
    this.wave = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.22, 0.09, 0.035, 0.015]));
    this.droneSrc = null; this.nextPhrase = ctx.currentTime + 4; this.phrases = 0;
    this.action = false; this.tablaOn = false; this.beat = 0; this.nextBeat = 0;
    this.raga = RAGAS.afternoon;
    this.timer = setInterval(() => this.schedule(), 100);
  }
  state() {
    return { on: this.s.vol.musicOn, playing: !!this.droneSrc && this.s.vol.musicOn && this.s.vol.music > 0, raga: this.raga.name, tabla: this.tablaOn, phrases: this.phrases, action: this.action };
  }
  // per frame: the drone once its loop is made, the raga of the hour, whether the player is in action
  update() {
    const s = this.s, c = s.c;
    if (!this.droneSrc) {
      const b = s.buffer('tanpura');
      if (b) { const src = s.ctx.createBufferSource(); src.buffer = b; src.loop = true; src.connect(this.drone); src.start(s.ctx.currentTime + 0.05); this.droneSrc = src; }
    }
    // twice a second: the raga of the hour; action = archery, a stealth part, a running timer, a fight or a race
    const now = performance.now(); if (now < (this.lookT || 0)) return; this.lookT = now + 500;
    this.raga = RAGAS[c.timeName()] || RAGAS.afternoon;
    const g = c.game && c.game();
    let act = false;
    if (g && c.ui.mode === 'play') {
      const ctx = g.runner && g.runner.ctx;
      act = !!(g.arch || (g.stealths && g.stealths.size) || (ctx && ctx.timers && ctx.timers.size) || (g.sys && (g.sys.race || g.sys.activeDefeat().length)));
    }
    this.action = act;
  }
  schedule() {
    const s = this.s, ctx = s.ctx;
    if (ctx.state !== 'running' || !s.vol.musicOn) { this.tablaOn = false; return; }
    const now = ctx.currentTime;
    // tabla: in on the next cycle's first beat, out softly
    if (this.action && !this.tablaOn) { this.tablaOn = true; this.beat = 0; this.nextBeat = now + 0.15; this.tablaG.gain.setTargetAtTime(0.55, now, 1.2); }
    if (!this.action && this.tablaOn) { this.tablaOn = false; this.tablaG.gain.setTargetAtTime(0, now, 1.5); this.fadeUntil = now + 5; }
    if (this.tablaOn || now < (this.fadeUntil || 0)) {
      if (this.nextBeat < now) this.nextBeat = now + 0.05;
      while (this.nextBeat < now + 0.6) {
        const [stroke, g] = THEKA[this.beat % THEKA.length];
        s.play('tabla_' + stroke, { node: this.tablaG, at: this.nextBeat + (Math.random() - 0.5) * 0.012, gain: g * (0.85 + 0.15 * Math.random()), prio: 0, as: 'tabla' });
        this.nextBeat += BEAT; this.beat++;
      }
    }
    // a bansuri phrase now and then (more often in action), not over dialogue
    if (now > this.nextPhrase - 0.3) {
      if (s.dialogue || s.c.ui.mode === 'loading') { this.nextPhrase = now + 3; return; }
      const end = this.phrase(Math.max(now + 0.1, this.nextPhrase));
      this.nextPhrase = end + (this.action ? 3 + Math.random() * 5 : 8 + Math.random() * 14);
    }
  }
  // a phrase: a walk on the raga's notes, mostly by step, up then down, ending long on a resting note
  compose() {
    const R = this.raga, pool = (set) => { const o = []; for (const oct of [-12, 0, 12]) for (const n of set) { const v = n + oct; if (v >= -5 && v <= 17) o.push(v); } return [...new Set(o)].sort((a, b) => a - b); };
    const up = pool(R.up), down = pool(R.down);
    let cur = any([0, 7, R.rest[1], R.rest[2]]);
    const n = 4 + Math.floor(Math.random() * 5), notes = [];
    for (let i = 0; i < n; i++) {
      const rising = i < n / 2 ? Math.random() < 0.7 : Math.random() < 0.3;
      const list = rising ? up : down; let k = 0;
      for (let j = 0; j < list.length; j++) if (Math.abs(list[j] - cur) < Math.abs(list[k] - cur)) k = j;
      k = Math.max(0, Math.min(list.length - 1, k + (rising ? 1 : -1) * (Math.random() < 0.78 ? 1 : 2)));
      cur = list[k];
      notes.push({ s: cur, d: any(DUR), kan: Math.random() < 0.22, meend: Math.random() < 0.3 });
    }
    // rest on the nearest resting note (in the same octave)
    const rests = pool(R.rest); let best = rests[0]; for (const r of rests) if (Math.abs(r - cur) < Math.abs(best - cur)) best = r;
    notes.push({ s: best, d: 1.8 + Math.random() * 1.2, kan: false, meend: true, last: true });
    return notes;
  }
  phrase(t0) {
    const ctx = this.s.ctx, notes = this.compose(), f = (st) => FLUTE_SA * 2 ** (st / 12);
    const osc = ctx.createOscillator(), vib = ctx.createOscillator(), vibG = ctx.createGain(), env = ctx.createGain();
    const breath = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), bg = ctx.createGain();
    osc.setPeriodicWave(this.wave); vib.frequency.value = 5.3; vibG.gain.value = 0;
    vib.connect(vibG).connect(osc.frequency);
    breath.buffer = this.s.buffer('noise'); breath.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.9; bg.gain.value = 0.07;
    breath.connect(bp).connect(bg).connect(env);
    osc.connect(env); env.connect(this.melody); env.gain.value = 0;
    let t = t0; const loud = this.action ? 0.5 : 0.38;
    osc.frequency.setValueAtTime(f(notes[0].s), t);
    env.gain.setValueAtTime(0, t); env.gain.setTargetAtTime(loud, t, 0.09);
    notes.forEach((n, i) => {
      const fr = f(n.s);
      if (i > 0) {
        if (n.kan) { osc.frequency.setTargetAtTime(fr * 2 ** (2 / 12), t - 0.08, 0.008); }       // a touch of the note above first
        osc.frequency.setTargetAtTime(fr, t - (n.kan ? 0.03 : 0), n.meend ? 0.09 : 0.016);       // slide (meend) or step
        if (!n.meend) { env.gain.setTargetAtTime(loud * 0.55, t - 0.035, 0.012); env.gain.setTargetAtTime(loud * (0.85 + 0.25 * Math.random()), t, 0.03); }
      }
      // a slow vibrato on the long notes only
      if (n.d > 0.9) { vibG.gain.setTargetAtTime(fr * 0.007, t + 0.35, 0.25); vibG.gain.setTargetAtTime(0, t + n.d - 0.1, 0.05); }
      t += n.d;
    });
    env.gain.setTargetAtTime(0, t - 0.5, 0.3);
    const stop = t + 1.5;
    for (const o of [osc, vib, breath]) { o.start(t0); o.stop(stop); }
    osc.onended = () => { for (const nd of [osc, vib, vibG, env, breath, bp, bg]) nd.disconnect(); };
    this.phrases++;
    return t;
  }
}
