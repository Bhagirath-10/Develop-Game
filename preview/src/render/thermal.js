// Thermal-aware quality and the battery saver (doc 18 MO3): the phone tier's step goes down as the phone heats up and
// comes back up once it has cooled for a while, without going back and forth.
//
// Where the heat comes from:
//   - the Android app (android/.../DeviceBridge.java): window.RathayugaDevice.state() gives the thermal headroom
//     (PowerManager.getThermalHeadroom: 0 cool .. 1 the phone starts to throttle; Android 11+), the thermal status
//     (0 none .. 6 shutdown; Android 10+), whether the battery saver is on, the battery level and charging;
//   - the browser: no heat reading; the frame time does the work (main.js: dynamic resolution, then StepWatch calls
//     slowDown() here) and the Battery Status API, where there is one (not charging and 15 % or less: battery saver);
//   - the tests: sim({ heat, saver }) (window.__preview.thermal) stands in for the phone.
//
// What it decides (read every frame by main.js; the saver in Auto only, the level in every mode but Battery, the warm cap in every mode):
//   level  the phone tier's step: the most of the step the mode starts from (floor: main.js setQualityMode), the heat's step and the frame
//          time's step.  Heat: headroom 0.7 or more for 2 s -> step 1, 0.85 or more -> step 2 (at once, the hot steps
//          are quick); back up one step after 20 s under 0.55 (step 1) or 0.75 (step 2), then another 20 s for the
//          next; heating up again within a minute of a step back up doubles that wait (up to 160 s).  Frame time:
//          slowDown() takes a step down; after 90 s at the cooler level, cool, it tries the step above once more; slow
//          again within 30 s of that try and it goes back down and waits twice as long; after three such tries it stays.
//   hot    the frame cap goes to 24 a second and the picture is drawn smaller (quality.js WIDTHS.hot): headroom 0.9 or more for 2 s; off after 20 s under 0.8.  The first
//          time, a quiet note ("Phone warm: quality lowered").
//   saver  the battery overlay (quality.js BATTERY) in Auto: on 1 s after the saver comes on, off 5 s after it goes.
// the quiet note the first time the phone is warm (hud toast; short words, doc wave-2 text rules)
export const WARM_NOTE = { en: 'Phone warm: quality lowered', hi: 'फ़ोन गरम: ग्राफ़िक्स कम' };
const STATUS_HEAT = [0, 0.6, 0.8, 0.95, 1, 1, 1];       // PowerManager THERMAL_STATUS_* -> a headroom-like heat
const ENTER = [0, 0.7, 0.85], LEAVE = [0, 0.55, 0.75];   // heat to go to step i / to come back from it
const DOWN_HOLD = 2, UP_HOLD = 20, UP_HOLD_MAX = 160, RELAPSE = 60;
const HOT_ON = 0.9, HOT_OFF = 0.8, HOT_HOLD = 2, HOT_COOL = 20, HOT_FPS = 24;
const SLOW_RETRY = 90, SLOW_FAIL = 30, SLOW_TRIES = 3;

export class Thermal {
  // floor: the step the phone started at (quality.js gpuStep); maxStep: the lightest step
  constructor({ floor = 0, maxStep = 2, now = performance.now() } = {}) {
    this.floor = floor; this.maxStep = maxStep;
    this.heatLevel = 0; this.slowLevel = 0; this.level = floor;
    this.hot = false; this.saver = false; this.noted = false;
    this.h = null; this.src = 'none'; this.dev = null; this.web = null; this.simv = null;
    this.t = now / 1000; this.pollT = -1;
    this.enterT = null; this.leaveT = null; this.upHold = UP_HOLD; this.lastUpT = -1e9; this.changeT = -1e9;
    this.hotT = null; this.coolT = null; this.saverT = null;
    this.slowAt = -1e9; this.retryAt = -1e9; this.retryWait = SLOW_RETRY; this.tries = 0;
    this.log = [];
    this.webBattery();
  }

  // the Battery Status API (Chrome on Android and desktop; not Safari, not Firefox)
  webBattery() {
    try {
      if (typeof navigator === 'undefined' || !navigator.getBattery) return;
      navigator.getBattery().then((b) => {
        const read = () => { this.web = { level: b.level, charging: b.charging }; };
        read(); b.addEventListener('levelchange', read); b.addEventListener('chargingchange', read);
      }).catch(() => {});
    } catch { /* none */ }
  }

  // the readings (the app's every 2 s: its headroom may not be asked more often)
  poll() {
    const R = typeof window !== 'undefined' && window.RathayugaDevice;
    if (R && typeof R.state === 'function') {
      try { this.dev = JSON.parse(R.state()); } catch { this.dev = null; }
    }
    const d = this.dev, s = this.simv;
    let h = null, src = 'none';
    if (d) {
      const hr = Number(d.headroom), st = Number(d.status);
      if (Number.isFinite(hr) && hr >= 0) { h = hr; src = 'headroom'; }
      if (Number.isFinite(st) && st > 0) { const hs = STATUS_HEAT[Math.min(6, st)]; if (h === null || hs > h) { h = hs; src = 'status'; } }
    }
    if (s && s.heat !== undefined && s.heat !== null) { h = s.heat; src = 'test'; }
    this.h = h; this.src = src;
    let saver = !!(d && d.saver);
    if (!d && this.web && !this.web.charging && this.web.level <= 0.15) saver = true;
    if (s && s.saver !== undefined && s.saver !== null) saver = !!s.saver;
    this.saverNow = saver;
  }

  note(what) { this.log.push({ t: +this.t.toFixed(1), what }); if (this.log.length > 60) this.log.shift(); }

  // every frame: now in ms (performance.now()); returns true when level, hot or saver changed
  update(now) {
    const t = now / 1000; this.t = t; this.updates = (this.updates || 0) + 1;
    if (t - this.pollT >= (this.simv ? 0.5 : 2)) { this.pollT = t; this.poll(); }
    const before = `${this.level}|${this.hot}|${this.saver}`;
    const h = this.h ?? 0;
    // heat -> step, quick down, slow up
    const want = h >= ENTER[2] ? 2 : h >= ENTER[1] ? 1 : 0;
    if (want > this.heatLevel) {
      this.leaveT = null;
      if (this.enterT === null) this.enterT = t;
      if (t - this.enterT >= DOWN_HOLD) {
        if (t - this.lastUpT < RELAPSE) this.upHold = Math.min(UP_HOLD_MAX, this.upHold * 2);
        this.heatLevel = Math.min(this.maxStep, want); this.enterT = null;
        this.note(`heat ${h.toFixed(2)} (${this.src}): step ${this.heatLevel}`);
      }
    } else {
      this.enterT = null;
      if (this.heatLevel > 0 && h < LEAVE[this.heatLevel]) {
        if (this.leaveT === null) this.leaveT = t;
        if (t - this.leaveT >= this.upHold) {
          this.heatLevel--; this.leaveT = t; this.lastUpT = t;
          this.note(`cooled ${h.toFixed(2)}: step ${this.heatLevel}`);
        }
      } else this.leaveT = null;
    }
    // the warm cap
    if (!this.hot) {
      if (h >= HOT_ON) { if (this.hotT === null) this.hotT = t; if (t - this.hotT >= HOT_HOLD) { this.hot = true; this.hotT = null; this.note(`warm ${h.toFixed(2)}: ${HOT_FPS} fps`); } } else this.hotT = null;
    } else if (h < HOT_OFF) { if (this.coolT === null) this.coolT = t; if (t - this.coolT >= HOT_COOL) { this.hot = false; this.coolT = null; this.note('cool: cap off'); } } else this.coolT = null;
    // the battery saver
    if (this.saverNow !== this.saver) {
      if (this.saverT === null) this.saverT = t;
      if (t - this.saverT >= (this.saverNow ? 1 : 5)) { this.saver = this.saverNow; this.saverT = null; this.note(`battery saver ${this.saver ? 'on' : 'off'}`); }
    } else this.saverT = null;
    // frame time: try the step above again after a long good while (soft: the picture is not at its full width again, main.js: that comes first)
    if (this.slowLevel > this.floor && !this.soft && this.tries < SLOW_TRIES && this.heatLevel < this.slowLevel && t - this.slowAt >= this.retryWait && t - this.retryAt >= this.retryWait) {
      this.slowLevel--; this.retryAt = t; this.tries++;
      this.note(`frames kept up: trying step ${this.slowLevel}`);
    }
    this.level = Math.max(0, Math.min(this.maxStep, Math.max(this.floor, this.heatLevel, this.slowLevel)));
    const changed = before !== `${this.level}|${this.hot}|${this.saver}`;
    if (changed) this.changeT = t;
    return changed;
  }

  // another mode of the Settings: the step it starts from, and what slow frames had taught is tried anew (main.js setQualityMode)
  base(step) { this.floor = Math.min(this.maxStep, step); this.slowLevel = 0; this.tries = 0; this.retryWait = SLOW_RETRY; this.retryAt = -1e9; this.level = Math.max(this.floor, this.heatLevel); }
  // frames stay slow at the lowest drawing size (main.js StepWatch): one step lighter than `step`
  slowDown(step, why) {
    const t = this.t;
    if (t - this.retryAt < SLOW_FAIL) this.retryWait = Math.min(SLOW_RETRY * 8, this.retryWait * 2);
    else if (this.tries) this.tries = Math.max(0, this.tries - 1);
    this.slowLevel = Math.min(this.maxStep, Math.max(this.slowLevel, step + 1)); this.slowAt = t;
    this.level = Math.max(this.level, this.slowLevel);
    this.note(`slow frames${why ? ' (' + why + ')' : ''}: step ${this.slowLevel}`);
  }

  // the frame cap with the warm cap laid on (0: none)
  cap(c) { return this.hot ? Math.min(c || HOT_FPS, HOT_FPS) : c; }
  // the first warm cap: true once (main.js shows the note)
  wantsNote() { if (!this.hot || this.noted) return false; this.noted = true; return true; }

  // test hook: sim({ heat: 0..1 or null, saver: bool or null }); sim(null) ends it
  sim(v) { this.simv = v ? { ...(this.simv || {}), ...v } : null; this.pollT = -1; }
  state() {
    return { level: this.level, floor: this.floor, heatLevel: this.heatLevel, slowLevel: this.slowLevel, heat: this.h, source: this.src, hot: this.hot, saver: this.saver,
      upHold: this.upHold, noted: this.noted, device: this.dev, web: this.web, log: this.log.slice(),
      updates: this.updates || 0, t: Math.round((this.t || 0) * 10) / 10, saverNow: !!this.saverNow, saverT: this.saverT };
  }
}
