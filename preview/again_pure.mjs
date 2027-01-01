// The part of test_again.mjs that needs no browser (docs/design/28-endings.md 5.3): `node again_pure.mjs` runs it alone.
// 1. pack.js: what goes in comes out, whatever it is; a broken one gives nothing instead of something wrong
// 2. a store of the size of a browser's, a thousand random turns of the second road in it (save, copy, begin again, go home, full, file):
//    the saves of the story are word for word as they were after every one of them
// 3. again_rules.js: every ending can be reached from the start; "the road turned in chapter n" is the latest chapter that still leads there
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));

export class Store {          // localStorage with a limit in letters
  constructor(max = 5.2e6) { this.m = new Map(); this.max = max; }
  get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } removeItem(k) { this.m.delete(k); } clear() { this.m.clear(); }
  size() { let n = 0; for (const [k, v] of this.m) n += k.length + v.length; return n; }
  setItem(k, v) { v = String(v); const old = this.m.has(k) ? k.length + this.m.get(k).length : 0; if (this.size() - old + k.length + v.length > this.max) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } this.m.set(k, v); }
}

export async function pure(check) {
  const store = new Store(); globalThis.localStorage = store;
  const { pack, unpack, isPacked } = await import('./src/ui/pack.js');
  const SV = await import('./src/ui/saves.js');
  const { canStill, turnedAt, stateOf, START } = await import('./src/ui/again_rules.js');
  let seed = 7; const R = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed % n; };
  // ---- 1
  {
    let bad = 0; const abc = ['a', '{"id":"ch07', '"', '\\', 'क', '😀', '\u0000', '\u0001rp1:', '\ud800', '0', ' ', 'धर्म'];
    for (let n = 0; n < 1500; n++) { const t = Array.from({ length: R(60) }, () => abc[R(abc.length)]).join('').repeat(1 + R(4)); const p = pack(t); if (unpack(p) !== t && !(t.startsWith('\u0001rp1:'))) bad++; }
    const big = JSON.stringify(Array.from({ length: 2000 }, (_, i) => ({ id: `ch${i % 18}_m${i}`, grade: ['gold', 'silver'][i % 2], t: R(900) }))), p = pack(big);
    check('pack: 1500 random texts and a long one come back as they were', !bad && unpack(p) === big && isPacked(p), { bad, from: big.length, to: p.length });
    let wrong = 0; for (let i = 0; i < 200; i++) { const x = unpack(p.slice(0, 10 + R(p.length - 12))); if (x !== null && x === big) wrong++; } check('pack: one cut short is not taken for whole', wrong === 0);
  }
  // ---- 2
  {
    const body = (n, tag) => ({ world: { chapter: n, flags: { tag } }, missions: { passed: Array.from({ length: n * 30 }, (_, i) => ({ id: `ch${i}_a_mission_of_the_story`, medal: 'gold', time_s: (i * 37) % 900 })) }, campaign: { threads: { v: 1, a: {} }, text: Array.from({ length: n * 120 }, () => R(1e6)) } });
    const mk = (slot, n, tag, r = SV.STORY) => SV.makeSaveSync(slot, slot, { chapter: n, thumbnail: 'data:image/jpeg;base64,' + 'A'.repeat(12000) }, body(n, tag), r);
    for (let n = 2; n <= 18; n++) SV.writeSlotSync(`chapter_${String(n).padStart(2, '0')}`, mk('chapter', n, 'story'));
    for (const s of [...SV.manualSlots(16), ...SV.autoSlots(3), 'eve']) { SV.writeSlotSync(s, mk(s, 18, 'story')); SV.writeSlotSync(s, mk(s, 18, 'story2')); }
    SV.writeSlotSync('suspend', mk('suspend', 18, 'story'), { backup: false });
    const P = 'rathayuga.save.', words = () => { const o = {}; for (const [k, v] of store.m) if (k.startsWith(P) && !k.startsWith(P + 'again.') && k !== P + 'seq' && !k.startsWith(P + 'kept')) o[k] = unpack(v); return JSON.stringify(Object.entries(o).sort()); };
    const before = words(), n0 = store.m.size; let broke = null, begun = 0, refused = 0, wrote = 0, failed = 0, kept = 0;
    store.max = store.size() + 420000;
    for (let i = 0; i < 1000 && !broke; i++) {
      const what = R(10), n = 2 + R(17), on = SV.roadNow() === SV.AGAIN;
      if (what === 0) { if (!on) { SV.writeSlotSync(SV.KEPT, mk('kept', 18, 'kept' + i), { road: SV.STORY, pack: true }) && kept++; } const first = mk('auto_1', n, 'again' + i, SV.AGAIN), a = JSON.stringify([...store.m].filter(([k]) => k.startsWith(P + 'again.')).sort()); if (SV.beginAgain(first)) { SV.setRoad({ on: true, door: 'ferry' }); begun++; } else { refused++; if (JSON.stringify([...store.m].filter(([k]) => k.startsWith(P + 'again.')).sort()) !== a) broke = { i, what: 'a refused beginning changed the second road' }; } }
      else if (what === 1) SV.setRoad({ ...SV.roadInfo(), on: false });
      else if (what === 2 && SV.latestSave(16, 3, SV.AGAIN)) SV.setRoad({ ...SV.roadInfo(), on: true });
      else if (what === 3) store.max = store.size() + R(700000);          // (the room other things leave)
      else if (what === 4) SV.makeRoom(R(200000));
      else if (on) { const slot = [...SV.autoSlots(3), 'suspend', 'manual_01', 'manual_07', 'eve', 'chapter_12', 'chapter_18'][R(9)], t = 'again' + i; if (SV.writeSlotSync(slot, mk(slot, n, t), { backup: slot !== 'suspend' })) { wrote++; const x = SV.readSlot(slot); if (!x || x.body.world.flags.tag !== t || !(await SV.verify(x))) broke = { i, what: 'not read back', slot }; } else failed++; }
      if (!broke && words() !== before) broke = { i, what, on };
    }
    check('store: 1000 random turns of the second road in a nearly full store: every save of the story word for word as it was', !broke && begun > 20 && refused > 0 && wrote > 200 && kept > 5, { broke, begun, refused, wrote, failed, kept, saves: n0 });
    // the four hundred thousand letters are enough for all of it; and when nothing fits, the old save stays
    store.max = store.size(); const m1 = store.getItem(P + 'manual_03'); SV.setRoad({ on: false }); store.setItem = () => { throw new Error('full'); };
    const w = SV.writeSlotSync('manual_03', mk('manual_03', 18, 'new')); delete store.setItem; check('store: nothing can be written: false, the old save whole', w === false && store.getItem(P + 'manual_03') === m1);
    // how big it gets
    store.max = 5.2e6; for (const k of [...store.m.keys()]) if (k.startsWith(P + 'again.')) store.removeItem(k); const full = store.size(); SV.beginAgain(mk('auto_1', 17, 'x', SV.AGAIN)); SV.setRoad({ on: true }); for (const s of ['auto_1', 'auto_2', 'auto_3', 'suspend', 'eve', 'chapter_18']) SV.writeSlotSync(s, mk(s, 18, 'x')); check('store: a whole second road takes little room', store.size() - full < 500000, { story: full, second: store.size() - full });
  }
  // ---- 3
  const F = path.join(HERE, 'site/assets/game/ui_data.json');
  if (!fs.existsSync(F)) { check('rules: (no built page here: npm run build first)', false); return; }
  const D = JSON.parse(fs.readFileSync(F, 'utf8')), ids = D.doors.doors.map((d) => d.id);
  for (const on of [false, true]) {
    for (const d of D.doors.doors) d.on = on;
    const no = ids.filter((id) => !canStill(D, id, START)); check(`rules: every one of the ${ids.length} endings can be reached from the start (doors ${on ? 'on' : 'off'})`, ids.length === 14 && !no.length, no);
  }
  for (const d of D.doors.doors) d.on = false;
  const save = (n, night, dharma, side) => { const order = D.missions.filter((m) => m.chapter < n && ['story', 'deed'].includes(m.kind)); return { body: { world: { chapter: n, flags: { ...(night && n > 17 ? { 'ch17.night_choice': night } : {}), ...(n > 10 && side ? { 'dharma.side': side } : {}) } }, missions: { passed: order.map((m) => ({ id: m.id })) }, heroes: { p_sainik: { dharma, standing: { pandava: 10, kuru: 10 } } }, campaign: { choices: [] } } }; };
  const blood = (n) => save(n, 'blood', 30, 'pandava'), t = Object.fromEntries(['dharma', 'soldier', 'shadow', 'kuru'].map((id) => [id, turnedAt(D, id, blood)]));
  check('rules: blood in the night of chapter 17: the good ends turned there, the shadow is still open, the king\'s lamp turned when he chose his side', t.dharma === 17 && t.soldier === 17 && t.shadow === 18 && t.kuru <= 10, t);
  check('rules: a chapter without its save is passed over; without any save it is the start', turnedAt(D, 'soldier', (n) => (n === 12 ? blood(12) : null)) === 12 && turnedAt(D, 'soldier', () => null) === 1);
  const low = (n) => save(n, 'mercy', -40, 'pandava'); check('rules: with a Dharma far below nothing the gate of the children lies further back', turnedAt(D, 'dharma', low) < 14, turnedAt(D, 'dharma', low)); void stateOf;
  const { AGW } = await import('./src/ui/again_words.js'), [en, hi] = [Object.keys(AGW.en), Object.keys(AGW.hi)]; check('words: every one in English and in Hindi', en.every((k) => AGW.hi[k]) && hi.every((k) => AGW.en[k]), [en.filter((k) => !AGW.hi[k]), hi.filter((k) => !AGW.en[k])]);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { let bad = 0; await pure((n, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 400) : ''}`); }); process.exit(bad ? 1 : 0); }
