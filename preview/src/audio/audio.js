// The page's sound (doc 11 C16), all made in code with the Web Audio API (src/audio/synth.js makes the buffers; no
// sound files, nothing fetched, so the offline phone app has it too).  One AudioContext, made at the first key press,
// click or touch (the browser's rule); suspended while the page is hidden (fully quiet, no CPU), resumed when it shows
// again (the phone app back from the background).
//
//   master -> limiter -> speakers
//     music   (drone, venu, vina, drums by mood: music.js) volume x on/off x duck under dialogue and cutscenes
//     ui      (menu ticks, mission stingers)
//     world   = sfx + ambience through a low pass        muffled and lowered while paused, silent while loading
//     reverb  (a convolver with a generated impulse)     fed by the music and the world
//
// One-shots borrow a gain + panner pair from a small pool (positional: PannerNode, equal power, inverse distance) and
// a new AudioBufferSourceNode each; at most MAX_VOICES play at once, a low priority one gives way to a higher one.
// The listener is the camera.  Footsteps keep time with the ground covered by the hero and by near people
// and the ground under the foot (groundlife.js groundKind); the horse's hooves and the chariot's wheels (hooves.js);
// the people's shouts, screams and calls and the crowd (voices.js, on the game's Crime / Commotion / HeatChanged /
// MoneyChanged events).  window.__preview.audio.state() is the test hook.
import * as THREE from 'three';
import { memory } from '../render/memory.js';
import { SR, impulse, tanpuraJobs, withRate } from './synth.js';
import { RECIPES } from './recipes.js';
import { Ambience } from './ambience.js';
import { Music, MOODS } from './music.js';
import { Voices } from './voices.js';
import { Hooves } from './hooves.js';
import { spoken } from './spoken.js';
import { groundKind } from '../render/groundlife.js';
import SYNTH_SRC from '../workers/synth.worker.gen.txt';

// The buffers are made in a worker (src/workers/synth.worker.js) where the browser can: the main thread only copies
// the finished sound into an AudioBuffer.  null: no worker (made on the main thread in small jobs, as before).
function synthWorker() {
  if (typeof Worker === 'undefined' || new URLSearchParams(location.search).get('synthworker') === '0') return null;
  try {
    const w = new Worker(URL.createObjectURL(new Blob([SYNTH_SRC], { type: 'text/javascript' })));
    let next = 0, dead = false; const jobs = new Map();
    w.onmessage = ({ data }) => { const j = jobs.get(data.id); if (!j) return; jobs.delete(data.id); if (data.error) j.no(new Error(data.error)); else j.ok(data); };
    w.onerror = () => { dead = true; for (const j of jobs.values()) j.no(new Error('synth worker failed')); jobs.clear(); };
    return { end: () => w.terminate(), make: (name, i) => new Promise((ok, no) => { if (dead) { no(new Error('synth worker failed')); return; } const id = ++next; jobs.set(id, { ok, no }); w.postMessage({ id, name, i }); }) };
  } catch { return null; }
}

const MAX_VOICES = 22;
const POOL = { pos: 26, flat: 12 };
const sq = (v) => (v / 100) * (v / 100);         // slider percent -> gain (a square: even steps to the ear)

class Sound {
  constructor() {
    this.ctx = null; this.started = false; this.hidden = typeof document !== 'undefined' && document.hidden;
    this.vol = { master: 80, music: 70, sfx: 80, ambience: 80, musicOn: true };
    this.buffers = new Map(); this.queue = []; this.made = 0; this.toMake = 0;
    this.voices = []; this.pool = { pos: [], flat: [] }; this.nPool = { pos: 0, flat: 0 };
    this.counts = {}; this.last = []; this.walk = new WeakMap(); this.lastUi = {};
    this.world_ = { level: -1, lp: -1 }; this.duckNow = { music: 1, amb: 1, sfx: 1 }; this.stingUntil = 0;
    this.cpu = { ms: 0, frames: 0 }; this.prevT = 0; this.genMs = 0;
    spoken.attach(this);                       // the lines said aloud (spoken.js), on a bus of their own beside the world
    this._p = new THREE.Vector3(); this._f = new THREE.Vector3(); this._u = new THREE.Vector3(); this._n = new THREE.Vector3();
  }

  // ---------------------------------------------------------------- set up (main.js)
  // c: { camera, state, hero(), world(), game(), ui, timeName(), speeds(), ctl() the hero's controls, walkers(), market() are the stalls open? }
  init(c) {
    this.c = c;
    const go = () => this.gesture();
    for (const ev of ['pointerdown', 'keydown', 'touchend', 'mousedown']) addEventListener(ev, go, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => this.visible());
    addEventListener('pagehide', () => { this.hidden = true; this.suspend(); });
    addEventListener('pageshow', () => this.visible());
    addEventListener('focus', () => this.visible());
  }
  // the first gesture makes the context; later ones wake it if the system stopped it (a call, another app's sound)
  gesture() {
    if (!this.ctx) { this.start(); return; }
    if (this.ctx.state !== 'running' && !document.hidden) this.ctx.resume().catch(() => {});
  }
  visible() {
    this.hidden = document.hidden;
    if (!this.ctx) return;
    if (this.hidden) this.suspend();
    else if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); }

  start() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || this.started) return;
    this.started = true;
    try { this.build(new AC({ latencyHint: 'interactive' })); } catch (e) {
      console.warn('audio: no sound', e);          // the game goes on without sound
      if (this.ctx) this.ctx.close().catch(() => {});
      this.ctx = null; this.ambience = null;
    }
  }
  build(ctx) {
    this.ctx = ctx;
    const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -8; this.limiter.knee.value = 8; this.limiter.ratio.value = 10; this.limiter.attack.value = 0.003; this.limiter.release.value = 0.25;
    this.limiter.connect(ctx.destination);
    this.master = G(); this.master.connect(this.limiter);
    this.musicBus = G(0); this.musicDuck = G(1); this.musicBus.connect(this.musicDuck).connect(this.master);
    this.uiBus = G(); this.uiBus.connect(this.master);
    this.sfxBus = G(); this.ambBus = G(); this.ambDuck = G(1); this.sfxDuck = G(1);
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.lp.Q.value = 0.5;
    this.worldOut = G(1);
    this.sfxBus.connect(this.sfxDuck).connect(this.lp); this.ambBus.connect(this.ambDuck).connect(this.lp); this.lp.connect(this.worldOut).connect(this.master);
    // the space round the listener: one convolver, a little of the world and more of the music
    this.verb = ctx.createConvolver(); this.verb.normalize = false;
    const worker = synthWorker();
    const verbNow = () => { this.verb.buffer = this.makeBuffer(impulse(1.3), SR, ctx.sampleRate); };   // a convolver needs the context's own rate
    if (worker) worker.make('impulse', 1.3).then((d) => { this.verb.buffer = this.makeBuffer(d.chans, d.rate, ctx.sampleRate); }).catch(verbNow);
    else verbNow();
    this.verb.connect(this.master);
    this.sendMusic = G(0.32); this.musicDuck.connect(this.sendMusic).connect(this.verb);
    this.sendWorld = G(0.1); this.worldOut.connect(this.sendWorld).connect(this.verb);
    this.applyVolumes();
    if (document.hidden) this.suspend();
    this.ambience = new Ambience(this);
    this.music = new Music(this);
    this.folk = new Voices(this);
    this.hooves = new Hooves(this);
    // the buffers are made in small jobs between frames: first the short common ones (steps, bow, hits, menu,
    // tabla), then the tanpura, then the long beds and calls; a short one asked for sooner is made on the spot
    const jobs = (big) => { for (const [name, R] of Object.entries(RECIPES)) if (!!R.big === big && !R.lazy) for (let i = 0; i < R.n; i++) this.queue.push(() => { if (!this.buffers.has(name + ':' + i)) this.buffers.set(name + ':' + i, this.make(R, i)); }); };
    if (worker) { this.inWorker(worker); return; }
    jobs(false);
    const tj = tanpuraJobs(); tj.forEach((j, k) => this.queue.push(k === tj.length - 1 ? () => this.buffers.set('tanpura:0', this.makeBuffer(j())) : j));
    jobs(true);
    this.toMake = this.queue.length;
    this.pump();
  }
  // the same order of work in the worker; a sound it cannot make is made here (a short one asked for sooner is made on
  // the spot by buffer(), and the worker's copy is then not used)
  inWorker(worker) {
    const order = [];
    for (const big of [false, true]) {
      for (const [name, R] of Object.entries(RECIPES)) if (!!R.big === big && !R.lazy) for (let i = 0; i < R.n; i++) order.push([name, i]);
      if (!big) order.push(['tanpura', 0]);
    }
    this.toMake = order.length; let left = order.length; const over = () => { if (!--left) worker.end(); };          // (all made: its thread and memory go)
    for (const [name, i] of order) {
      const key = name + ':' + i;
      worker.make(name, i).then((d) => { if (!this.buffers.has(key)) this.buffers.set(key, this.makeBuffer(d.chans, d.rate)); this.made++; })
        .catch(() => {
          this.queue.push(() => {
            if (this.buffers.has(key)) return;
            if (name === 'tanpura') { let out = null; for (const j of tanpuraJobs()) out = j(); this.buffers.set(key, this.makeBuffer(out)); }
            else this.buffers.set(key, this.make(RECIPES[name], i));
          });
          if (this.queue.length === 1) this.pump();
        }).finally(over);
    }
  }
  // the sounds of the land he is in (land/region_look.js): made now, one after another, in a worker of their own; those of the land he left go
  wantLand(names) {
    if (!this.ctx) return; const want = new Set(names.filter((n) => RECIPES[n] && RECIPES[n].lazy)); this.landHas = want;
    for (const key of [...this.buffers.keys()]) { const n = key.split(':')[0]; if (RECIPES[n] && RECIPES[n].lazy && !want.has(n)) this.buffers.delete(key); }
    const todo = []; for (const n of want) for (let i = 0; i < RECIPES[n].n; i++) if (!this.buffers.has(n + ':' + i)) todo.push([n, i]); if (!todo.length) return;
    const keep = (n, i, b) => { if (this.landHas.has(n) && !this.buffers.has(n + ':' + i)) this.buffers.set(n + ':' + i, b()); }, w = synthWorker(); let left = todo.length;
    for (const [n, i] of todo) {
      const here = () => { this.queue.push(() => keep(n, i, () => this.make(RECIPES[n], i))); if (this.queue.length === 1) this.pump(); };
      if (!w) here(); else w.make(n, i).then((d) => keep(n, i, () => this.makeBuffer(d.chans, d.rate))).catch(here).finally(() => { if (!--left) w.end(); });
    }
  }
  pump() {
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < 12) { try { this.queue.shift()(); } catch (e) { console.warn('audio:', e); } this.made++; }
    this.genMs += performance.now() - t0;
    if (this.queue.length) setTimeout(() => this.pump(), 40);
  }
  // a recipe made at its own rate (dull beds at a lower one: half the work) into a buffer of that rate
  make(R, i) {
    const t0 = performance.now(), rate = R.rate || SR;
    const b = this.makeBuffer(withRate(rate, () => R.make(i)), rate);
    if (!R.big) this.genMs += performance.now() - t0;
    return b;
  }
  makeBuffer(chans, rate = SR, to = rate) {
    if (to !== rate) chans = chans.map((c) => {       // linear resampling (only the impulse response needs it)
      const n = Math.floor(c.length * to / rate), o = new Float32Array(n), k = rate / to;
      for (let i = 0; i < n; i++) { const x = i * k, j = Math.floor(x), f = x - j; o[i] = c[j] * (1 - f) + (c[j + 1] ?? 0) * f; }
      return o;
    });
    // (a phone with little memory: the long beds, wind, crowd and drone, at half the rate; they are dull sounds, and it is half of 37 MB)
    if (memory.row.dropMs < 20000 && to > 20000 && to === rate && chans[0].length > to) { to /= 2; chans = chans.map((c) => { const n = c.length >> 1, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = (c[i * 2 - 1] ?? c[0]) * 0.25 + c[i * 2] * 0.5 + (c[i * 2 + 1] ?? 0) * 0.25; return o; }); }
    const b = this.ctx.createBuffer(chans.length, chans[0].length, to);
    chans.forEach((c, k) => b.copyToChannel(c, k));
    return b;
  }
  // the buffer of a sound (variant i); made now if it is a short one, null while a long one is still being made
  buffer(name, i = 0) {
    const R = RECIPES[name]; if (!R) return this.buffers.get(name + ':' + i) || null;
    const key = name + ':' + (i % R.n);
    let b = this.buffers.get(key);
    if (!b && !R.big && this.ctx) { b = this.make(R, i % R.n); this.buffers.set(key, b); }
    return b || null;
  }

  // ---------------------------------------------------------------- volumes (the settings screen: ui.js)
  setVolumes(s) {
    this.vol = { master: s.master_volume ?? 80, music: s.music_volume ?? 70, sfx: s.sfx_volume ?? 80, ambience: s.ambience_volume ?? 80, musicOn: s.music !== false };
    spoken.set({ on: s.voices !== false, volume: s.voice_volume ?? 90, mobile: !!s.voices_mobile });
    this.applyVolumes();
  }
  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, v = this.vol, set = (p, x) => p.setTargetAtTime(x, t, 0.05);
    set(this.master.gain, sq(v.master));
    set(this.musicBus.gain, v.musicOn ? sq(v.music) * 0.6 : 0);
    set(this.sfxBus.gain, sq(v.sfx));
    set(this.uiBus.gain, sq(v.sfx) * 0.8);
    set(this.ambBus.gain, sq(v.ambience));
  }

  // ---------------------------------------------------------------- voices
  chain(pos) {
    const kind = pos ? 'pos' : 'flat', free = this.pool[kind];
    if (free.length) return free.pop();
    if (this.nPool[kind] >= POOL[kind]) return null;
    this.nPool[kind]++;
    const ctx = this.ctx, g = ctx.createGain();
    let p;
    if (pos) { p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.maxDistance = 400; }
    else p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    g.connect(p);
    return { kind, g, p, bus: null };
  }
  release(v) {
    const i = this.voices.indexOf(v); if (i < 0) return;
    this.voices.splice(i, 1);
    try { v.src.disconnect(); } catch { /* gone */ }
    this.pool[v.ch.kind].push(v.ch);
  }
  // play a sound: { i variant, pos (scene point: positional), gain, rate, bus 'sfx'|'amb'|'ui'|'music', prio, ref (m at full
  // loudness), roll, pan, delay (s) or at (context time), loop, node (an own destination), as (the name it is counted under) }
  play(name, o = {}) {
    const ctx = this.ctx; if (!ctx || ctx.state === 'closed') return null;
    const R = RECIPES[name]; const i = o.i ?? Math.floor(Math.random() * (R ? R.n : 1));
    const buf = this.buffer(name, i); if (!buf) return null;
    const prio = o.prio ?? 1;
    if (this.voices.length >= MAX_VOICES) {
      let victim = null;
      for (const v of this.voices) if (!v.loop && v.prio <= prio && (!victim || v.prio < victim.prio || (v.prio === victim.prio && v.t < victim.t))) victim = v;
      if (!victim) return null;
      this.stop(victim, 0.02); this.release(victim);
    }
    let ch = this.chain(!!o.pos);
    if (!ch) {          // (every chain of its kind is taken, by the drums' strokes laid ahead for one: a weaker one gives way, else the victory lost its bells)
      const kind = o.pos ? 'pos' : 'flat'; let weak = null;
      for (const v of this.voices) if (v.ch.kind === kind && !v.loop && v.prio < prio && (!weak || v.prio < weak.prio || (v.prio === weak.prio && v.t > weak.t))) weak = v;
      if (!weak) return null;
      this.stop(weak, 0.02); this.release(weak); ch = this.chain(!!o.pos); if (!ch) return null;
    }
    const bus = o.node || (o.bus === 'amb' ? this.ambBus : o.bus === 'ui' ? this.uiBus : o.bus === 'music' ? this.musicBus : this.sfxBus);
    if (ch.bus !== bus) { try { ch.p.disconnect(); } catch { /* new */ } ch.p.connect(bus); ch.bus = bus; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = !!o.loop;
    if (o.rate) src.playbackRate.value = o.rate;
    src.connect(ch.g);
    const t = Math.max(0, o.at ?? ctx.currentTime + (o.delay || 0));          // (the first beat of the music lies up to 5 ms before its time: while the clock still stood at 0 that was before nought, and the browser threw)
    ch.g.gain.cancelScheduledValues(0); ch.g.gain.setValueAtTime(o.gain ?? 1, Math.max(ctx.currentTime, t - 0.001));
    if (o.pos) {
      const p = ch.p; p.refDistance = o.ref ?? 3; p.rolloffFactor = o.roll ?? 1;
      if (p.positionX) { p.positionX.value = o.pos.x; p.positionY.value = o.pos.y; p.positionZ.value = o.pos.z; } else p.setPosition(o.pos.x, o.pos.y, o.pos.z);
    } else if (ch.p.pan) ch.p.pan.value = o.pan || 0;
    src.start(t);
    const v = { src, ch, prio, t, loop: !!o.loop, name };
    src.onended = () => this.release(v);
    this.voices.push(v);
    const as = o.as || name; this.counts[as] = (this.counts[as] || 0) + 1;
    this.last.push(as); if (this.last.length > 12) this.last.shift();
    return v;
  }
  stop(v, fade = 0.05) {
    if (!v || !this.ctx || !this.voices.includes(v)) return;
    const t = this.ctx.currentTime;
    try { v.ch.g.gain.setTargetAtTime(0, t, fade / 3); v.src.stop(t + fade * 2); } catch { /* stopped */ }
  }
  move(v, pos) {
    if (!v || !v.ch.p.positionX) return;
    const p = v.ch.p, t = this.ctx.currentTime;
    p.positionX.setTargetAtTime(pos.x, t, 0.05); p.positionY.setTargetAtTime(pos.y, t, 0.05); p.positionZ.setTargetAtTime(pos.z, t, 0.05);
  }

  // ---------------------------------------------------------------- what the game calls
  // menus and mission stingers: move, tick, confirm, back, pause, resume, objective, pickup, start, passed, failed
  ui(name) {
    if (!this.ctx) return;
    const now = performance.now(); if (now - (this.lastUi[name] || 0) < 70) return; this.lastUi[name] = now;
    const g = { move: 0.35, tick: 0.3, confirm: 0.5, back: 0.45, pause: 0.5, resume: 0.4, objective: 0.45, pickup: 0.5, start: 0.6, passed: 0.7, failed: 0.65 }[name] ?? 0.5;
    this.play('ui_' + name, { bus: 'ui', gain: g, prio: 3 });
    if (name === 'start' || name === 'passed' || name === 'failed') this.stingUntil = now + 3200;     // the music steps back for it
  }
  // the bow: draw (creak), let go (twang and whoosh), or drawn too little (the creak stops)
  bowDraw(pos) { this.stop(this.drawing); this.drawing = this.play('bow_draw', { pos, gain: 0.55, ref: 4, prio: 2 }); }
  bowCancel() { this.stop(this.drawing, 0.08); this.drawing = null; }
  bowRelease(pos, power = 1, mine = true) {
    if (mine) { this.stop(this.drawing, 0.03); this.drawing = null; }
    this.play('bow_release', { pos, gain: (mine ? 0.55 : 0.4) * (0.6 + 0.4 * power), ref: mine ? 4 : 3, prio: mine ? 2 : 1 });
    this.play('arrow_whoosh', { pos, gain: (mine ? 0.4 : 0.3) * power, ref: 4, delay: 0.02, prio: 1 });
  }
  // an arrow stops: straw, bird (wood), wood (a wall, a post), ground, npc (a person)
  arrowHit(kind, pos) {
    const name = { straw: 'hit_straw', bird: 'hit_wood', wood: 'hit_wood', ground: 'hit_ground', npc: 'hit_body' }[kind];
    if (name) this.play(name, { pos, gain: kind === 'bird' ? 0.5 : 0.85, ref: 6, prio: 2, as: 'arrow_' + kind });
  }

  // ---------------------------------------------------------------- every frame (main.js)
  update() {
    const now = performance.now(); const dt = this.prevT ? Math.min(1, (now - this.prevT) / 1000) : 0; this.prevT = now;
    // (which language is spoken: the app is told once the player has chosen, not while the first screen still asks him)
    const u = this.c && this.c.ui; if (u && u.lang && (u.lang !== spoken.lang || !spoken.told) && !/^(boot|title|who)$/.test(u.mode)) spoken.set({ lang: u.lang });
    const ctx = this.ctx; if (!ctx || ctx.state !== 'running' || !this.music) return;
    const c = this.c, t = ctx.currentTime, gen0 = this.genMs;
    // the listener is the camera
    const cam = c.camera, L = ctx.listener;
    cam.getWorldDirection(this._f); this._u.set(0, 1, 0).applyQuaternion(cam.quaternion);
    if (L.positionX) {
      L.positionX.value = cam.position.x; L.positionY.value = cam.position.y; L.positionZ.value = cam.position.z;
      L.forwardX.value = this._f.x; L.forwardY.value = this._f.y; L.forwardZ.value = this._f.z;
      L.upX.value = this._u.x; L.upY.value = this._u.y; L.upZ.value = this._u.z;
    } else { L.setPosition(cam.position.x, cam.position.y, cam.position.z); L.setOrientation(this._f.x, this._f.y, this._f.z, this._u.x, this._u.y, this._u.z); }
    // pause: the world muffled and lower; loading: no world at all
    const mode = c.ui.mode, frozen = c.ui.frozen();
    const level = mode === 'loading' || mode === 'boot' ? 0 : frozen ? 0.55 : 1, lpf = frozen && mode !== 'loading' ? 650 : 20000;
    if (level !== this.world_.level) { this.worldOut.gain.setTargetAtTime(level, t, 0.15); this.world_.level = level; }
    if (lpf !== this.world_.lp) { this.lp.frequency.setTargetAtTime(lpf, t, lpf < 1000 ? 0.06 : 0.25); this.world_.lp = lpf; }
    this.muffled = lpf < 1000;
    // dialogue and cutscenes: music steps back, the ambience a little
    const g = c.game();
    const talk = !!(g && (g.cine || (g.runner && g.runner.dialogue.current)));
    spoken.update(frozen);
    const said = spoken.speaking && !frozen;          // (somebody speaks aloud: the music, the birds, the crowd and the clatter step well back)
    const mDuck = (said ? 0.17 : talk ? 0.3 : 1) * (now < this.stingUntil ? 0.35 : 1), aDuck = said ? 0.4 : talk ? 0.75 : 1, sDuck = said ? 0.6 : 1;
    if (mDuck !== this.duckNow.music) { this.musicDuck.gain.setTargetAtTime(mDuck, t, 0.35); this.duckNow.music = mDuck; }
    if (aDuck !== this.duckNow.amb) { this.ambDuck.gain.setTargetAtTime(aDuck, t, 0.6); this.duckNow.amb = aDuck; }
    if (sDuck !== this.duckNow.sfx) { this.sfxDuck.gain.setTargetAtTime(sDuck, t, 0.25); this.duckNow.sfx = sDuck; }
    this.dialogue = talk || said;
    if (!frozen && mode !== 'loading') this.footsteps();
    this.ambience.update(dt, t, frozen || mode === 'loading');
    this.folk.update(frozen ? 0 : dt, t, frozen || mode === 'loading');
    if (!frozen && mode !== 'loading') this.hooves.update(dt); else this.hooves.stopWheel();
    this.music.update(dt, t);
    this.cpu.ms += performance.now() - now - (this.genMs - gen0); this.cpu.frames++;     // making buffers is counted apart
  }

  // ---------------------------------------------------------------- footsteps
  footsteps() {
    const c = this.c, st = c.state, hero = c.hero && c.hero();
    const ctl = c.ctl && c.ctl(), mounted = !!(ctl && ctl.mount && (ctl.mount.riding || ctl.mount.driving));
    if (hero && hero.rig && c.ui.mode === 'play' && !st.fast && !mounted) this.stepOf(hero, hero.rig, st.phase, st.speed, st.pos, true);
    const g = c.game && c.game();
    if (g && g.npcs) {
      const cam = c.camera.position;
      for (const n of g.npcs.values()) {
        if (!n.rig || n.gone) continue;
        const p = this._n.copy(n.pos).add(g.root.position);
        if (p.distanceToSquared(cam) > 30 * 30) { this.walk.delete(n); continue; }
        this.stepOf(n, n.rig, n.phase, n.speed, p, false);
      }
    }
  }
  // a footstep for each stride of ground covered (about 0.75 m walking, 1 m running): it keeps time with the feet at
  // any frame rate, also on a busy phone where the walk cycle and the frames drift apart. The first step comes after
  // half a stride, as a foot leaves the ground.
  stepOf(key, rig, phase, speed, pos, isHero) {
    let s = this.walk.get(key);
    if (!s) { this.walk.set(key, { x: pos.x, z: pos.z, m: 0 }); return; }
    const moved = Math.hypot(pos.x - s.x, pos.z - s.z); s.x = pos.x; s.z = pos.z;
    if (isHero) { this.heroTicks = (this.heroTicks || 0) + 1; if (moved <= 8) this.heroDist = (this.heroDist || 0) + moved; }
    if (speed < 0.25 || moved > 8) { s.m = 0; return; }            // standing, or a jump (teleport)
    const walk = (this.c.speeds && this.c.speeds() && this.c.speeds().walk) || 1.4, stride = speed > walk * 1.5 ? 1 : 0.75;
    if (s.m === 0) s.m = stride / 2;
    s.m += moved;
    const n = Math.min(2, Math.floor(s.m / stride)); s.m -= n * stride;
    for (let k = 0; k < n; k++) this.footstep(pos, speed, isHero, k * 0.22);
  }
  footstep(pos, speed, isHero, delay) {
    const c = this.c, world = c.world();
    const kind = world ? groundKind(world, pos, pos.y) : 'dirt';
    const walk = (c.speeds && c.speeds() && c.speeds().walk) || 1.4, run = speed > walk * 1.5;
    const gain = (isHero ? (run ? 0.85 : 0.55) : (run ? 0.5 : 0.32)) * (kind === 'grass' ? 0.85 : 1);
    const rate = (run ? 1.04 : 1) * (0.93 + 0.14 * Math.random());
    this.play('step_' + kind, { pos: this._p.set(pos.x, pos.y + 0.05, pos.z), gain, rate, ref: isHero ? 4.5 : 2.5, prio: isHero ? 2 : 0, delay, as: isHero ? 'step_hero' : 'step_npc' });
    if (isHero) this.lastStep = kind;
  }

  // ---------------------------------------------------------------- the test hook (window.__preview.audio)
  testApi() {
    const s = this;
    return {
      state: () => ({
        context: s.ctx ? s.ctx.state : 'none', started: s.started, hidden: !!s.hidden, sampleRate: s.ctx ? s.ctx.sampleRate : null,
        voices: s.voices.length, maxVoices: MAX_VOICES, made: s.made, toMake: s.toMake,
        bed: s.ambience ? s.ambience.bed : null, beds: s.ambience ? s.ambience.levels() : null, bedsMade: s.ambience ? Object.keys(s.ambience.beds) : [],
        music: s.music ? s.music.state() : { on: s.vol.musicOn }, muffled: !!s.muffled, dialogue: !!s.dialogue,
        volumes: { ...s.vol }, step: s.lastStep || null, counts: { ...s.counts }, last: s.last.slice(),
        hero: (() => { const c = s.c || {}, h = c.hero && c.hero(), st = c.state || {}; return { rig: !!(h && h.rig), clips: h && h.rig && h.rig.anim ? h.rig.anim.loco.length : 0, mode: c.ui && c.ui.mode, speed: st.speed, fast: !!st.fast, ticks: s.heroTicks || 0, walked_m: Math.round((s.heroDist || 0) * 10) / 10 }; })(),
        cpu_ms_per_frame: s.cpu.frames ? Math.round((s.cpu.ms / s.cpu.frames) * 1000) / 1000 : 0, make_ms: Math.round(s.genMs),
        folk: s.folk ? s.folk.state() : null, mount: s.hooves ? s.hooves.state() : null,
      }),
      // the score's mood by hand (null: back to the game's own), a sting, an event on the game's bus (the contracts),
      // the work of the sound per frame from now on
      force: (mood) => { if (!s.music || (mood && mood !== 'silence' && !MOODS.includes(mood))) return false; s.music.forced = mood || null; s.music.decide(0); return true; },
      sting: (kind) => { if (s.music) s.music.sting(kind); return !!s.music; },
      emit: (name, payload = {}) => {
        const g = s.c && s.c.game && s.c.game(); if (!g || !g.bus) return false;
        if (s.folk) s.folk.bind(g);
        const p = { ...payload }; if (p.pos && !p.pos.isVector3) p.pos = new THREE.Vector3(p.pos.x, p.pos.y || 0, p.pos.z);
        g.bus.emit(name, p); return true;
      },
      spoken: () => spoken.state(), voice: spoken,
      resetCpu: () => { s.cpu.ms = 0; s.cpu.frames = 0; },
    };
  }
}

export const audio = new Sound();
