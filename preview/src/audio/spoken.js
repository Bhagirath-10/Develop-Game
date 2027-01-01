// Every line of speech is said aloud (the owner, 30 December: "give sound and voice, now only text").  The recordings are made
// beforehand (pipeline/voices/, .github/workflows/voices.yml) with an open voice model, one small file a line, and come to the
// phone as a download of their own for the chosen language only (ContentPacks.java).  This module says the line that the
// subtitle shows:
//   hud.showSubtitle() -> spoken.line(who, text, info)    from the start, and stops what was said before
//   DialoguePlayer     -> spoken.seconds(...)             how long the line has to stand; holds(): the voice is still at it
// The voice comes from where the person stands (a panner that follows him), the music, the birds and the crowd step back for it
// (audio.js), and his jaw moves with it (mouths()).
// No recording (still being downloaded, or the line is new): the phone's own voice (SpeechBridge.java), else the text alone.
// Nothing here waits, throws or stops the game: every step that fails ends in "not said".
import * as THREE from 'three';
import { memory, letGo } from '../render/memory.js';
import { lineKey, saidSeconds, spokenPages, spokenText, voiceOf } from './spoken_key.js';

const GAP_S = 0.35;                       // a breath between two lines
const LOAD_S = 1.2;                       // so much longer the line stands for a file that is still being read: later than that the talk goes on without it
const JAW = 0.055;                        // how far the mouth opens at a loud sound (radians): looked at close by; from 0.08 on the inside, which has the colour of the skin, shows
const KEEP = () => memory.row.lines;      // so many unpacked recordings are kept (a line of 5 s is about 1 MB; on a phone with little memory only the ones that are said now and next)
const _v = new THREE.Vector3();

export class Spoken {
  constructor() {
    this.s = null; this.on = true; this.volume = 90; this.table = null; this.lang = 'en'; this.base = 'assets/';
    this.parts = null; this.index = new Map(); this.have = new Set(); this.asked = new Set(); this.cache = new Map();
    this.now = null; this.token = 0; this.frozen = false; this.timer = 0;
    this.n = { file: 0, phone: 0, silent: 0, late: 0, missing: 0 }; this.log = []; this.jaws = new WeakMap(); this.open = null;
  }
  // ---------------------------------------------------------------- set up (audio.js, main.js)
  attach(sound) { this.s = sound; letGo('lines', () => { const n = this.cache.size, k = this.now && this.now.key, c = k && this.cache.get(k); this.cache.clear(); if (c) this.cache.set(k, c); return n; }); }
  // the table of voices and the list of recordings (copy_data.mjs writes an empty one, android.yml puts the real one there); both may be missing (then the text alone)
  async load(base) {
    this.base = base;
    const get = (f) => fetch(base + f).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [t, p] = await Promise.all([get('game/characters/voices.json'), get('game/voice_parts.json')]);
    this.table = t; this.parts = (p && p.parts) || null; this.choose();
  }
  // which language, on or off, how loud (ui.js: the settings)
  set({ lang, on, volume, mobile } = {}) {
    if (mobile !== undefined && mobile !== this.mobile) { this.mobile = mobile; try { window.RathayugaContent.voicesMobile(!!mobile); } catch { /* not in the app, or an older one */ } }
    if (volume !== undefined) { this.volume = volume; this.level(); }
    const was = `${this.lang} ${this.on}`;
    if (lang) this.lang = lang === 'hi' ? 'hi' : 'en';
    if (on !== undefined) this.on = !!on;
    if (!this.on) this.stop();
    const news = lang && !this.told; if (lang) this.told = true;
    if (was !== `${this.lang} ${this.on}` || news) this.choose();
  }
  // the app is told which language's recordings to fetch (none when the voices are off), and what is here is read
  choose() {
    this.index = new Map(); this.have = new Set(); clearTimeout(this.timer);
    const C = typeof window !== 'undefined' && window.RathayugaContent;
    if (this.told && C && typeof C.voices === 'function') { try { C.voices(this.on ? this.lang : ''); } catch { /* an older app */ } }
    if (this.on) this.look();
  }
  // the lists of the parts that are in; again every few seconds while some are still to come
  look() {
    if (!this.parts) return;
    const mine = this.parts.filter((p) => p.lang === this.lang), lang = this.lang; let packs = null;
    try { const C = window.RathayugaContent; packs = C && C.voiceState ? new Map(JSON.parse(C.voiceState()).packs.map((p) => [p.id, p.state])) : null; } catch { packs = null; }
    for (const p of mine) {
      if (this.have.has(p.id) || this.asked.has(p.id) || (packs && packs.has(p.id) && packs.get(p.id) !== 'ready')) continue;
      this.asked.add(p.id);
      fetch(this.base + p.index).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
        this.asked.delete(p.id); if (!d || !d.lines || lang !== this.lang) return;
        for (const [k, t] of Object.entries(d.lines)) this.index.set(k, t);
        this.have.add(p.id);
      });
    }
    clearTimeout(this.timer);
    if (mine.some((p) => !this.have.has(p.id)) && (packs || !this.tries || this.tries < 3)) { this.tries = (this.tries || 0) + 1; this.timer = setTimeout(() => this.look(), packs ? 3000 : 500); }
  }

  // MB of this language on the phone and in all; null: not in the app, or all are in
  progress() {
    try { const P = JSON.parse(window.RathayugaContent.voiceState()).packs.filter((p) => p.id.startsWith(`voice_${this.lang}_`)), mb = (k) => Math.round(P.reduce((s, p) => s + p[k], 0) / 1e6); return P.length && P.some((p) => p.state !== 'ready') ? { got: mb('got'), all: mb('bytes'), waits: !this.mobile && !JSON.parse(window.RathayugaContent.voiceState()).online } : null; } catch { return null; }
  }

  // ---------------------------------------------------------------- the line
  chapter() { try { const g = this.s.c.game(); return (g.runner && g.runner.ctx && g.runner.ctx.def.chapter) || (g.progress && g.progress.chapter) || 99; } catch { return 99; } }
  // { key, from, to } of a page's part in its recording, or null: not recorded, or nothing is said on this page
  part(who, text, info = {}) {
    if (!this.table) return null;
    const voice = info.voice || voiceOf(this.table, who, info.chapter || this.chapter()); if (!voice) return null;
    const key = lineKey(voice, this.lang, info.full || text), t = this.index.get(key); if (!t) return { voice, key: null };
    const i = info.pages > 1 ? Math.min(info.page || 0, t.length - 2) : 0, to = info.pages > 1 ? t[i + 1] : t[t.length - 1];
    return { voice, key, from: t[i] / 100, to: to / 100 };
  }
  can() { const s = this.s; return !!(this.on && this.volume > 0 && s && s.ctx && s.ctx.state === 'running' && s.vol.master > 0); }
  // how long the line must stand for its voice (0: no voice, the reading time alone counts)
  seconds(who, text, info) {
    if (!this.can()) return 0; const p = this.part(who, text, info);
    return p && p.key && p.to > p.from ? p.to - p.from + GAP_S : 0;
  }
  // the voice is still speaking (a line of the phone's own voice, or a file that came late): the next line waits, never more
  // than the voice can need
  holds() { const w = this.now; return !!(w && w.speaking && !this.frozen && performance.now() < w.until); }

  // from hud.showSubtitle: this is on the screen now (text null: nothing)
  line(who, text, info = null) {
    const same = this.now && text != null && this.now.who === who && this.now.text === text && this.now.page === ((info && info.page) || 0) && this.now.speaking;
    if (same) return;
    if (who == null && text == null) { if (!(this.now && this.now.info.bubble)) this.stop(); return; }
    this.stop();
    this.say(who, text, info || {});
  }
  // the voice of somebody in the street: by his sex and age only (others in voices.json)
  crowd(actor) {
    const O = this.table && this.table.others; if (!O) return null; let sex = 'male'; try { sex = actor && actor.sex ? actor.sex() : 'male'; } catch { /* gone */ }
    const r = (actor && actor.ref) || {}, id = String((r.c && r.c.id) || r.charId || r.npcId || ''), age = /child|boy|girl/.test(id) ? '_child' : /elder|old/.test(id) ? '_old' : '';
    return { voice: O[(sex === 'female' ? 'woman' : 'man') + age], plain: O[sex === 'female' ? 'woman' : 'man'] };
  }
  // a line over somebody's head (social.js): said when nobody else speaks and he is near.  -> its seconds, or 0
  bubble(actor, text) {
    if (!actor || this.speaking || !this.can()) return 0; const v = this.crowd(actor); if (!v) return 0;
    const at = actor.pos ? actor.pos(new THREE.Vector3()) : null, h = this.s.c.hero && this.s.c.hero(); if (!at || (h && h.state && at.distanceTo(h.state.pos) > 16)) return 0; at.y += 1.5;
    const voice = [v.voice, v.plain].find((x) => { const p = this.part(null, text, { voice: x }); return p && p.key; }) || v.voice, info = { bubble: true, voice, pos: at, actor: actor.ref };
    const s = this.seconds(null, text, info); this.say(null, text, info); return s;
  }
  // pos: a fixed place (a bubble's speaker); else the person of that name
  say(who, text, info = {}) {
    const w = this.now = { who, text, page: info.page || 0, info, token: ++this.token, speaking: false, until: 0, how: 'text', at: info.pos || null, actor: info.actor || null };
    const words = info.pages > 1 && info.allPages ? spokenPages(info.allPages)[w.page] || '' : spokenText(text);
    if (!words || !this.can()) { this.n.silent++; return; }
    const p = this.part(who, text, info);
    if (p && p.key && p.to > p.from) {
      w.key = p.key; w.how = 'file'; w.speaking = true; w.from = p.from; w.to = p.to; w.until = performance.now() + (p.to - p.from + LOAD_S) * 1000;
      this.buffer(p.key).then((b) => { if (this.now !== w) return; if (!b) { this.phone(w, words, p.voice); return; } this.play(w, b, p.from); });
    } else if (p && p.key) this.n.silent++; else { this.n.missing++; this.phone(w, words, p && p.voice); }
    this.log.push(w); if (this.log.length > 20) this.log.shift();
  }
  // the decoded recording (kept a while); null when there is none
  buffer(key) {
    const c = this.cache.get(key); if (c) { this.cache.delete(key); this.cache.set(key, c); return c; }
    const s = this.s, job = fetch(`${this.base}voice/${this.lang}/${key.slice(-2)}/${key}.ogg`).then((r) => (r.ok ? r.arrayBuffer() : null))
      .then((a) => (a ? s.ctx.decodeAudioData(a) : null)).catch(() => null).then((b) => { if (!b) this.cache.delete(key); return b; });
    this.cache.set(key, job); while (this.cache.size > KEEP()) this.cache.delete(this.cache.keys().next().value);
    return job;
  }
  // the lines that come next are read in beforehand
  ahead(list) { if (!this.can()) return; for (const [who, text] of list) { const p = this.part(who, text); if (p && p.key) this.buffer(p.key); } }

  play(w, b, from) {
    const s = this.s, ctx = s.ctx, now = performance.now(); if (now > w.until) this.n.late++;          // (still on the screen: said all the same)
    const pos = this.place(w), src = ctx.createBufferSource(); src.buffer = b;
    if (!this.bus) { this.bus = ctx.createGain(); this.bus.connect(s.master); this.level(true); }
    const g = ctx.createGain(); src.connect(g);
    if (pos) {
      const p = w.pan = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 7; p.rolloffFactor = 0.45; p.maxDistance = 200; this.put(p, pos, 0);
      g.connect(p).connect(this.bus);
      if (s.verb && !w.dry) { w.send = ctx.createGain(); w.send.gain.value = 0.05; p.connect(w.send).connect(s.verb); }
    } else g.connect(this.bus);
    const len = Math.max(0.05, Math.min(b.duration, w.to + 0.02) - from);
    src.start(0, from, len); w.src = src; w.g = g; w.b = b; w.t0 = ctx.currentTime - from; w.speaking = true; w.until = now + (len + 0.6) * 1000; this.n.file++;
    src.onended = () => { if (w.src === src && !w.held) { w.speaking = false; this.drop(w); } };
  }
  put(p, pos, t) {
    if (!p.positionX) { p.setPosition(pos.x, pos.y, pos.z); return; }
    const at = this.s.ctx.currentTime; for (const k of ['x', 'y', 'z']) { const q = p['position' + k.toUpperCase()]; if (t) q.setTargetAtTime(pos[k], at, t); else q.value = pos[k]; }
  }
  drop(w) { for (const n of [w.src, w.g, w.pan, w.send]) if (n) try { n.disconnect(); } catch { /* gone */ } w.src = null; }

  // Android's own voice, where the app offers one that needs no network
  phone(w, words, voice) {
    const V = typeof window !== 'undefined' && window.RathayugaVoice; w.how = 'text'; w.speaking = false;
    if (!V || typeof V.say !== 'function') return;
    const v = (voice && this.table && this.table.voices[voice]) || {};
    let ok = false; try { ok = V.say(words, this.lang, (v.phone || 1) * 1, v.pace || 1, Math.min(1, (this.volume / 100) * (this.s.vol.master / 100) ** 0.5)); } catch { ok = false; }
    if (!ok) return;
    w.how = 'phone'; w.speaking = true; w.asked = performance.now(); w.until = w.asked + (saidSeconds(words) * 1.7 + 1.5) * 1000; this.n.phone++;
  }

  stop() {
    const w = this.now; this.now = null; if (!w) return;
    w.speaking = false;
    if (w.how === 'phone') { try { window.RathayugaVoice.stop(); } catch { /* none */ } }
    if (w.src) { const t = this.s.ctx.currentTime, src = w.src; try { w.g.gain.setTargetAtTime(0, t, 0.015); src.stop(t + 0.08); src.onended = () => this.drop({ ...w, src }); } catch { /* ended */ } }
  }
  level(now) { if (!this.bus) return; const v = (this.volume / 100) ** 2 * 1.9, g = this.bus.gain; if (now) g.value = v; else g.setTargetAtTime(v, this.s.ctx.currentTime, 0.05); }

  // ---------------------------------------------------------------- every frame (audio.js update): the pause, the place, the mouth
  get speaking() { return !!(this.now && this.now.speaking); }
  update(frozen) {
    const w = this.now;
    if (frozen !== this.frozen) {
      this.frozen = frozen;
      if (w && w.speaking && frozen) {
        w.left = w.until - performance.now();
        if (w.src) { w.held = this.s.ctx.currentTime - w.t0; try { w.src.stop(); } catch { /* ended */ } this.drop(w); } else if (w.how === 'phone') { this.stop(); }
      } else if (w && w.speaking && !frozen) {
        w.until = performance.now() + Math.max(500, w.left || 0);
        if (w.held != null) { const at = w.held; w.held = null; this.play(w, w.b, Math.min(at, w.to - 0.05)); }
      }
    }
    if (w && w.speaking && !frozen) {
      if (w.pan) { const p = this.place(w); if (p) this.put(w.pan, p, 0.05); }
      if (w.how === 'phone' && performance.now() - w.asked > 700 && performance.now() - (w.polled || 0) > 200) {
        w.polled = performance.now(); try { if (!JSON.parse(window.RathayugaVoice.state()).speaking) w.speaking = false; } catch { w.speaking = false; }
      }
      if (performance.now() > w.until) w.speaking = false;
    }
    this.mouth(w && w.speaking ? w : null);
  }
  // where he stands (his head), or null: the storyteller, the hero himself and who is not to be seen speak close by
  body(w) {
    if (w.actor) return w.actor.gone ? null : w.actor;
    const g = this.s.c.game && this.s.c.game(); if (!g || w.who == null || w.who === 'narrator') return null;
    if (w.who === 'hero' || (g.hub && g.hub.world && w.who === g.hub.world.heroId)) return 'hero';
    if (w.npc && !w.npc.gone && !w.npc.retired) return w.npc;
    w.npc = null;
    if (!w.npc && g.npcByMission) try { w.npc = g.npcByMission(w.who); } catch { w.npc = null; }
    if (!w.npc && g.npcs) for (const n of g.npcs.values()) if (!n.gone && !n.retired && (n.npcId === w.who || n.localId === w.who)) { w.npc = n; break; }
    return w.npc;
  }
  place(w) {
    if (w.at) return w.at;
    const n = this.body(w); if (!n || n === 'hero') return null;
    const o = n.obj || (n.ref && n.ref.obj); if (!o || !o.getWorldPosition) return null;
    o.getWorldPosition(_v); _v.y += n.lying || n.down ? 0.4 : 1.55; return _v;
  }
  // the loudness of the recording just now, 0..1
  loud(w) {
    if (w.how === 'phone') return 0.35 + 0.35 * Math.sin(performance.now() / 55) * Math.sin(performance.now() / 173);
    if (!w.src || !w.b) return 0;
    const at = this.s.ctx.currentTime - w.t0, d = w.b.getChannelData(0), i = Math.floor(at * w.b.sampleRate), m = Math.floor(w.b.sampleRate * 0.03); let e = 0, c = 0;
    for (let k = Math.max(0, i - m); k < Math.min(d.length, i + m); k += 8) { e += d[k] * d[k]; c++; }
    return c ? Math.min(1, Math.sqrt(e / c) * 6) : 0;
  }
  jaw(n) {
    const rig = n && (n.rig || (n.ref && n.ref.rig)), root = rig && rig.root; if (!root) return null;
    let j = this.jaws.get(rig); if (j === undefined) { j = null; root.traverse((o) => { if (!j && o.isBone && /jaw_?master/i.test((o.userData && o.userData.name) || o.name)) j = { bone: o, rest: o.quaternion.clone() }; }); this.jaws.set(rig, j); }
    return j;
  }
  mouth(w) {
    const n = w && this.body(w), who = n === 'hero' ? this.s.c.hero && this.s.c.hero() : n, j = who && who !== 'hero' ? this.jaw(who) : null;
    if (this.open && (!j || this.open.j !== j)) { this.open.j.bone.quaternion.copy(this.open.j.rest); this.open = null; }
    if (!j) return;
    const o = this.open = this.open || { j, a: 0 }; o.a += (this.loud(w) - o.a) * 0.45;
    j.bone.quaternion.copy(j.rest).multiply(_q.setFromAxisAngle(X, o.a * JAW));
  }

  // window.__preview.audio.spoken()
  state() {
    const w = this.now;
    return { on: this.on, volume: this.volume, lang: this.lang, table: !!this.table, parts: (this.parts || []).length, in: [...this.have], lines: this.index.size, speaking: this.speaking, jaw: this.open ? Math.round(this.open.a * 1000) / 1000 : null, n: { ...this.n },
      now: w ? { who: w.who, text: w.text, how: w.how, key: w.key || null, at: w.pan ? ['X', 'Y', 'Z'].map((k) => Math.round(w.pan['position' + k].value * 10) / 10) : null, said: w.src ? Math.round((this.s.ctx.currentTime - w.t0) * 100) / 100 : null, to: w.to || null } : null,
      log: this.log.map((x) => ({ who: x.who, how: x.how, key: x.key || null, text: String(x.text).slice(0, 60) })) };
  }
}
const _q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
export const spoken = new Spoken();
