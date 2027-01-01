// The sound of the place and the hour round the listener (the camera): looping beds that crossfade (wind over open
// ground, leaves where trees stand, a river near water, a town murmur near a settlement, crickets after sunset,
// cicadas at midday), birds calling from the trees by day and an owl at dusk, the village animals near by (cows,
// bullocks with their bells, goats, dogs, hens, horses) and the things people use (a cooking fire, a well, a quern,
// a mortar, a winnowing tray, a cart, talk at the stalls).  Everything placed in the world is positional.
// What is near is looked up twice a second (and the near props and trees when the listener has moved 10 m), never per frame.
import { groundAt } from '../render/groundlife.js';
import { regionBeds, regionCalls } from '../land/region_look.js';
import { WATER_Y, RIVER_Y } from '../game/water_level.js';

const BEDS = { wind: 0.2, leaves: 0.1, river: 0.34, town: 0.2, crickets: 0.11, cicadas: 0.045 };     // loudness of each bed at level 1
const NIGHT = { morning: 0.2, noon: 0, afternoon: 0, evening: 0.75, night: 1 };
const BIRDS = {         // [name, weight] by the hour (crows head home in the evening, the koel calls most in the morning)
  morning: [['koel', 3], ['mynah', 3], ['sparrow', 3], ['crow', 2], ['peafowl', 0.6]],
  noon: [['crow', 4], ['mynah', 2], ['sparrow', 2], ['koel', 1]],
  afternoon: [['crow', 3], ['mynah', 3], ['sparrow', 2.5], ['koel', 1.5], ['peafowl', 0.3]],
  evening: [['crow', 4], ['mynah', 1.5], ['sparrow', 2], ['peafowl', 0.8]],
  night: [['peafowl', 1]],               // (asleep: a peacock startled now and then; the owl has its own time)
};
const BIRD_RATE = { morning: 1, noon: 0.35, afternoon: 0.6, evening: 0.45, night: 0.03 };
// props that make a sound now and then, and props that sound all the time (a fire, talk at a stall)
const PROP_SHOTS = { well: 'well', grindstone: 'grind', mortar_pestle: 'pestle', winnowing_tray: 'winnow', cart_spoked: 'cart', cart_solid: 'cart', forge: 'anvil' };
const PROP_LOOPS = { hearth: 'fire', kiln: 'fire', stall_cloth: 'chatter', stall_pottery: 'chatter', stall_vegetables: 'chatter', stall_metalware: 'chatter' };
const pick = (list) => { let s = 0; for (const [, w] of list) s += w; let x = Math.random() * s; for (const [n, w] of list) { x -= w; if (x <= 0) return n; } return list[0][0]; };
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export class Ambience {
  constructor(s) {
    this.s = s; this.beds = {};
    this.env = { night: 0, town: 0, water: 0, trees: 0, high: 0, time: 'afternoon' };
    this.lv = Object.fromEntries(Object.keys(BEDS).map((k) => [k, 0]));
    this.bed = null; this.senseT = 0;
    this.t = { bird: 1.5, owl: 8, animal: 2, prop: 3, bell: 0.5 };
    this.near = { x: 1e9, z: 1e9, t: 0, props: [], trees: [] };
    this.loops = [];                 // up to 3 sounding props (fire, stall talk)
    this.bellT = new WeakMap();
    this._p = { x: 0, y: 0, z: 0 };
  }
  levels() { const o = {}; for (const k in this.lv) o[k] = Math.round(this.lv[k] * 100) / 100; return o; }

  // a looping bed: started when its buffer is ready, silent until its level rises
  loopBed(name) {
    let b = this.beds[name]; if (b) return b;
    const buf = this.s.buffer('bed_' + name); if (!buf) return null;
    const ctx = this.s.ctx, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.loop = true; g.gain.value = 0; src.connect(g).connect(this.s.ambBus);
    src.start(ctx.currentTime, Math.random() * buf.duration);
    b = this.beds[name] = { src, g, cur: 0 };
    return b;
  }

  update(dt, t, still) {
    this.senseT -= dt;
    if (this.senseT <= 0) { this.senseT = 0.5; this.sense(); this.mix(t); this.props(); }
    if (!still) this.events(dt);
  }

  // ---------------------------------------------------------------- what is round the listener
  sense() {
    const c = this.s.c, world = c.world(); if (!world) return;
    const cam = c.camera.position, e = this.env;
    e.time = c.timeName(); e.night = NIGHT[e.time] ?? 0;
    const here = groundAt(world, cam.x, cam.z);
    e.high = clamp01(((here && here.h !== null ? cam.y - here.h : 3) - 6) / 60);
    // water: the nearest point with river bed under it, on rings of 12 directions
    let water = 120;
    for (const r of [6, 15, 30, 55, 90]) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2, g = groundAt(world, cam.x + Math.cos(a) * r, cam.z + Math.sin(a) * r);
        if (g && g.h !== null && g.h < 0.7) { water = r; break; }
      }
      if (water < 120) break;
    }
    if (here && here.h !== null && here.h < 0.7) water = 0; if (WATER_Y > RIVER_Y) water = Math.min(water, 12);          // (a flood round him: game/flood.js)
    e.water = clamp01(1 - water / 100) ** 1.6;
    // a settlement: full murmur in its heart, fading out by its edge (a capital louder than a hamlet)
    let town = 0;
    for (const tl of world.tiles.values()) for (const st of tl.place.settlements || []) {
      const x = tl.group.position.x + st.pos[0], z = tl.group.position.z - st.pos[1], d = Math.hypot(x - cam.x, z - cam.z);
      const R = st.radius || 200, k = st.kind === 'capital' || st.kind === 'city' ? 1 : 0.55;
      town = Math.max(town, k * clamp01(1 - (d - R * 0.3) / (R * 0.8)));
    }
    e.town = town;
    // near trees and props (again after 10 m or 5 s)
    const nr = this.near;
    if (Math.hypot(cam.x - nr.x, cam.z - nr.z) > 10 || performance.now() - nr.t > 5000) this.gather(world, cam);
    e.trees = clamp01(nr.trees.length / 14);
  }
  gather(world, cam) {
    const nr = this.near; nr.x = cam.x; nr.z = cam.z; nr.t = performance.now(); nr.props = []; nr.trees = [];
    for (const tl of world.tiles.values()) {
      const ox = tl.group.position.x, oz = tl.group.position.z;
      if (Math.abs(ox + 500 - cam.x) > 600 || Math.abs(oz - 500 - cam.z) > 600) continue;
      for (const t of tl.place.trees || []) {
        const x = ox + t.pos[0], z = oz - t.pos[1];
        if ((x - cam.x) ** 2 + (z - cam.z) ** 2 > 45 * 45) continue;
        const g = groundAt(world, x, z);
        nr.trees.push({ x, z, y: (g && g.h !== null ? g.h : cam.y) + 4 + 4 * (t.size || 1) });     // in the crown
      }
      for (const q of tl.place.townSounds || []) { const x = ox + q.x, z = oz - q.y; if ((x - cam.x) ** 2 + (z - cam.z) ** 2 < 50 * 50) nr.props.push({ id: q.id, key: `${tl.tile.id}:${q.x | 0},${q.y | 0}`, x, z, y: q.z }); }          // (the smiths' forges and the kilns: game/town_districts.js)
      const life = tl.place.life || [];
      for (let i = 0; i < life.length; i++) {
        const q = life[i];
        if (q.type !== 'prop' || !(PROP_SHOTS[q.id] || PROP_LOOPS[q.id])) continue;
        const x = ox + q.pos[0], z = oz - q.pos[1];
        if ((x - cam.x) ** 2 + (z - cam.z) ** 2 < 50 * 50) nr.props.push({ id: q.id, key: tl.tile.id + ':' + i, x, z, y: (q.z ?? 0) + 0.6 });
      }
    }
  }

  // ---------------------------------------------------------------- the beds: levels by place and hour, slow crossfades
  mix(t) {
    const e = this.env, day = 1 - e.night;
    const want = {
      wind: 0.35 + 0.3 * (1 - e.town) * (1 - 0.5 * e.trees) + 0.6 * e.high,
      leaves: e.trees * (0.5 + 0.5 * day) * (1 - 0.6 * e.high),
      river: e.water,
      town: e.town * (0.4 + 0.6 * day) * (1 - 0.5 * e.high) * (this.s.folk ? this.s.folk.hush() : 1),     // quiet in a panic (voices.js: folk)
      crickets: e.night * (1 - 0.6 * e.town),
      cicadas: (e.time === 'noon' ? 1 : e.time === 'afternoon' ? 0.45 : 0) * (0.4 + 0.6 * e.trees) * (1 - 0.7 * e.town),
    };
    regionBeds(want, e, this);          // (the region's own share: land/region_look.js)
    for (const k in BEDS) {
      const lv = clamp01(want[k]); this.lv[k] = lv;
      const b = this.loopBed(k); if (!b) continue;
      const g = lv * BEDS[k];
      if (Math.abs(g - b.cur) > 0.002) { b.g.gain.setTargetAtTime(g, t, 1.6); b.cur = g; }
    }
    const place = e.water > 0.35 ? 'river' : e.town > 0.35 ? 'town' : e.trees > 0.5 ? 'grove' : 'open';
    this.bed = `${place}:${e.time}`;
  }

  // ---------------------------------------------------------------- calls and sounds now and then
  events(dt) {
    const e = this.env, T = this.t, s = this.s, cam = this.s.c.camera.position, p = this._p;
    // birds in the trees by day
    if ((T.bird -= dt) <= 0) {
      const rate = (BIRD_RATE[e.time] ?? 0.5) * (0.35 + e.trees) * (1 - 0.5 * e.town) * (1 - 0.7 * e.high);
      T.bird = (1.5 + Math.random() * 5) / Math.max(e.time === 'night' ? 0.05 : 0.12, rate);
      let name = pick(BIRDS[e.time] || BIRDS.afternoon);
      if (name === 'koel' && e.time !== 'morning' && Math.random() < 0.5) name = 'mynah';
      this.spot(p, cam, 14, 40, 8);
      s.play(name, { pos: p, gain: name === 'peafowl' ? 0.35 : name === 'sparrow' ? 0.3 : 0.42, ref: 9, roll: 1, bus: 'amb', prio: 0, rate: 0.96 + Math.random() * 0.08 });
    }
    // an owl after sunset
    if (e.night > 0.5 && (T.owl -= dt) <= 0) {
      T.owl = 14 + Math.random() * 22;
      this.spot(p, cam, 25, 55, 9);
      s.play('owl', { pos: p, gain: 0.35, ref: 10, bus: 'amb', prio: 0 });
    }
    this.animals(dt); regionCalls(dt, this);
    // the things people use, now and then
    if ((T.prop -= dt) <= 0) {
      T.prop = 3 + Math.random() * 5;
      const list = this.near.props.filter((q) => PROP_SHOTS[q.id] && (q.x - cam.x) ** 2 + (q.z - cam.z) ** 2 < 30 * 30);
      if (list.length) { const q = list[Math.floor(Math.random() * list.length)]; s.play(PROP_SHOTS[q.id], { pos: q, gain: 0.45, ref: 3, bus: 'amb', prio: 0 }); }
    }
  }
  // a calling place: a tree crown near the listener when there is one, else a point in the air round him
  spot(p, cam, r0, r1, h) {
    const trees = this.near.trees;
    if (trees.length && Math.random() < 0.85) { const t = trees[Math.floor(Math.random() * trees.length)]; p.x = t.x; p.y = t.y; p.z = t.z; return p; }
    const a = Math.random() * Math.PI * 2, r = r0 + Math.random() * (r1 - r0);
    p.x = cam.x + Math.cos(a) * r; p.z = cam.z + Math.sin(a) * r; p.y = cam.y + h * (0.5 + Math.random()); return p;
  }
  animals(dt) {
    const s = this.s, world = s.c.world(), live = world && world.animals && world.animals.live; if (!live || !live.size) return;
    const cam = s.c.camera.position, T = this.t, e = this.env;
    // a call from one of the animals near by
    if ((T.animal -= dt) <= 0) {
      T.animal = 2.5 + Math.random() * 4.5;
      let best = null, bs = 0;
      for (const a of live.values()) {
        const d2 = a.o.position.distanceToSquared(cam); if (d2 > 38 * 38) continue;
        const sc = Math.random() / (1 + d2 / 300); if (sc > bs) { bs = sc; best = a; }
      }
      if (best) {
        const id = best.id, r = Math.random(), pos = best.o.position, o = { pos: { x: pos.x, y: pos.y + 1, z: pos.z }, gain: 0.5, ref: 3.5, bus: 'amb', prio: 0 };
        if (id === 'cow' || id === 'bullock' || id === 'calf') { if (r < 0.4) s.play('moo_' + id, o); else if (id !== 'calf') s.play('cattle_bell', { ...o, gain: 0.25 }); }
        else if (id === 'goat') { if (r < 0.6) s.play('bleat', { ...o, gain: 0.45 }); }
        else if (id === 'dog') { if (r < 0.45) s.play('bark', { ...o, gain: 0.5 }); }
        else if (id === 'chicken') s.play(e.time === 'morning' && r < 0.12 ? 'rooster' : 'cluck', { ...o, gain: 0.4, pos: { x: pos.x, y: pos.y + 0.3, z: pos.z } });
        else if (id === 'horse') { if (r < 0.5) s.play('snort', { ...o, gain: 0.4 }); }
      }
    }
    // bells of the cattle that walk about, on their steps
    if ((T.bell -= dt) <= 0) {
      T.bell = 0.25;
      for (const a of live.values()) {
        if (!a.pace || (a.id !== 'bullock' && a.id !== 'cow')) continue;
        if (a.o.position.distanceToSquared(cam) > 30 * 30) continue;
        const left = (this.bellT.get(a) ?? Math.random()) - 0.25;
        if (left > 0) { this.bellT.set(a, left); continue; }
        this.bellT.set(a, 0.7 + Math.random() * 0.6);
        const pos = a.o.position;
        s.play('cattle_bell', { pos: { x: pos.x, y: pos.y + 1, z: pos.z }, gain: 0.2, ref: 3, bus: 'amb', prio: 0, i: (pos.x * 7 | 0) & 3 });
      }
    }
  }
  // props that sound all the time: the three nearest within 16 m keep a looping voice each
  props() {
    const s = this.s, cam = s.c.camera.position;
    const open = !s.c.market || s.c.market();          // (no talk at a closed stall)
    const want = this.near.props.filter((q) => PROP_LOOPS[q.id] && (open || !q.id.startsWith('stall_')) && (q.x - cam.x) ** 2 + (q.z - cam.z) ** 2 < 16 * 16)
      .sort((a, b) => ((a.x - cam.x) ** 2 + (a.z - cam.z) ** 2) - ((b.x - cam.x) ** 2 + (b.z - cam.z) ** 2)).slice(0, 3);
    for (const l of this.loops) if (!want.some((q) => q.key === l.q.key) || !s.voices.includes(l.v)) { s.stop(l.v, 0.6); l.v = null; }
    this.loops = this.loops.filter((l) => l.v);
    for (const q of want) {
      const l = this.loops.find((x) => x.q.key === q.key);
      if (l) s.move(l.v, q);           // the floating origin may have moved it
      else {
        const v = s.play(PROP_LOOPS[q.id], { pos: q, gain: PROP_LOOPS[q.id] === 'fire' ? 0.4 : 0.3, ref: 2.5, bus: 'amb', prio: 1, loop: true });
        if (v) this.loops.push({ q, v });
      }
    }
  }
}
