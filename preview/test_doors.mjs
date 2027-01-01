// The doors to the endings (src/game/doors.js, game/world/endings.json; docs/design/28-endings.md 3.3).  No browser.
//   node preview/test_doors.mjs        (needs python3: the plays come from tests/check_endings.py)
// 1. fifty whole plays weighed by both languages: the same threads, the same doors in the same order
// 2. EVERY DOOR OFF (as shipped): the campaign does exactly what it did before; the four endings of the caravan come as ever
// 3. each door switched on alone, and all of them: it opens at its hero's moment for the player who earned it, for nobody else, closes when
//    his end is played, is remembered, can be asked for again, and is gone when it is switched off or its mission is not there
// 4. named doors stay, dark ones shut the others
import { clone, dataWith, end, files, game, nested, ok, plays, threads, without } from './campaign_fake.mjs';
import { needsMet, openDoors, strengthOf } from './src/game/doors.js';
import { valuesOf } from './src/game/threads.js';
import { endingsShown, FIRST_ENDINGS, foundEndings, knowEndings } from './src/game/campaign.js';

const E = files.doors, near = (a, b) => Math.abs(a - b) < 1e-9, by = (id) => E.doors.find((d) => d.id === id); const P = plays(52); const HEROES = Object.keys(E.heroes), IDS = E.doors.map((d) => d.id);

// ---- 1.
{
  let v = 0, d = 0; const off = [];
  for (const p of P) { const V = valuesOf(threads, E, nested(p.answers), p.deeds, p.fame); const O = openDoors(E, V, p.named);
    const a = HEROES.every((h) => Object.keys(p.values[h]).every((k) => near(V[h][k], p.values[h][k]))), b = JSON.stringify(O) === JSON.stringify(p.doors); v += a; d += b; if (!a || !b) off.push([p.kind, a, O, p.doors]); }
  ok(v === P.length, `the threads of ${P.length} plays: JavaScript and Python say the same`, off[0]); ok(d === P.length, `their doors, open, met and offered: the same (${d})`, off[0]);
  const got = new Set(P.flatMap((p) => HEROES.flatMap((h) => p.doors[h].open))); ok(got.size >= 12, `${got.size} of ${IDS.length} doors stand open somewhere in these plays`, [...got]);
  ok(P.every((p) => HEROES.every((h) => p.doors[h].offered.length >= 1 && p.doors[h].offered.length <= 3)), 'every hero of every play is offered one to three doors');
}

// a play put into a running game, up to its very end (or with the last mission of one hero still to come)
function load(data, p, upTo = null) {
  const g = game(data); const gone = new Set(upTo ? [upTo] : []); const flags = { ...p.flags }; for (const id of gone) delete flags[id + '.done'];
  g.load({ flags, passed: p.passed.filter((x) => !gone.has(x)), campaign: { choices: [], threads: { v: 1, a: nested(p.answers), d: clone(p.deeds), named: {}, offer: {} } } });
  // the fame of the play, given to as many groups as it needs
  g.campaign.doors.groups = () => { let left = (p.fame * E.fame.full) / 10; const o = {}; for (const [k, w] of Object.entries(E.fame.groups)) { const x = Math.min(left, w); o[k] = { done: x / w, total: 1 }; left -= x; } return o; };
  return g;
}
const doorFlags = (g) => [...g.flags].filter(([k, v]) => /^door\./.test(k) && v).map(([k]) => k.slice(5)).sort();

// ---- 2. every door off
{
  ok(E.doors.every((d) => d.on === false || !!files.missions[d.mission]), 'no door is on whose last mission is not there', E.doors.filter((d) => d.on).map((d) => d.id));
  const D = dataWith([]); let same = 0, flags = 0; const diff = [];
  for (const p of P) {
    const a = load(D, p), b = game(without(D)); b.load({ flags: p.flags, passed: p.passed, campaign: { choices: [] } }); a.tick(5); b.tick(5); if (doorFlags(a).length || [...a.flags.keys()].some((k) => /^(door\.|ending\.(sainik|bhanu|vasanti)$)/.test(k))) flags++;
    const what = (g) => { const j = g.campaign.toJson(); delete j.threads; const f = new Map(g.flags); return JSON.stringify([j, [...f], g.campaign.openChain().map((m) => m.id), g.campaign.openSide().map((m) => m.id), g.campaign.next()?.id ?? null, g.progress]); };
    if (what(a) === what(b)) same++; else diff.push([p.kind, what(a).slice(0, 200), what(b).slice(0, 200)]);
  }
  ok(same === P.length && !flags, `all doors off: flags, open missions, numbers as in a game that never heard of doors (${same} of ${P.length})`, diff[0]);
  knowEndings(D); ok(endingsShown().join() === FIRST_ENDINGS.join(), 'the pages show the four endings', endingsShown());
  for (const id of FIRST_ENDINGS) { const g = load(D, P[0]); g.flags.set('ending', id); g.flags.set('game.complete', true); g.tick(3); const e = g.campaign.takeEnding(); ok(e && e.id === id && g.campaign.takeEnding() === null && foundEndings().includes(id), `the caravan's ending "${id}" comes once and is remembered`, e); }
}

// ---- 3. switched on
const earns = (id) => P.find((p) => p.doors[by(id).hero].offered.includes(id)) || null; const fails = (id) => P.find((p) => !p.doors[by(id).hero].met.includes(id)) || null;
{
  for (const d of E.doors) {
    const H = E.heroes[d.hero]; let p = earns(d.id);
    if (!p) { p = clone(P[0]); p.made = true; }          // (a hidden one nobody of the fifty has: named to him)
    const D = dataWith([d.id]); const g = load(D, p, H.after); if (p.made || !p.doors[d.hero].met.includes(d.id)) g.campaign.st.threads.named[d.hero] = [d.id];          // (made, or a play that has it because it was named to him on the way: load() leaves the names out)
    g.tick(3); const before = doorFlags(g); g.play(H.after); g.flags.set(H.after + '.done', true); g.tick(3); const at = doorFlags(g); const open = g.campaign.openChain().some((m) => m.id === d.mission);
    const saved = load(D, p); saved.load(g.save()); saved.tick(3); const again = doorFlags(saved);
    g.flags.set(H.flag, d.id); g.play(d.mission); g.tick(3); const after = doorFlags(g);
    const ok1 = !before.length && at.join() === d.id && open && again.join() === d.id && !after.length && foundEndings().includes(d.id);
    ok(ok1, `"${d.id}" on alone: shut before ${H.after}, open after it, its mission can be played, in the save, closed and remembered when played`, { before, at, open, again, after, found: foundEndings() });
    knowEndings(D); ok(endingsShown().length === (FIRST_ENDINGS.includes(d.id) ? 4 : 5) && endingsShown().includes(d.id), `... and the pages count it (${endingsShown().length})`);
    const q = fails(d.id); if (q && !d.else) { const n = load(D, { ...q, flags: { ...q.flags, ending: null } }); n.tick(3); ok(!doorFlags(n).length, `... and it stays shut for one who did not earn it (${q.kind})`, doorFlags(n)); }
  }
  // off again, or on with no mission behind it
  const p = { ...P[3], flags: { ...P[3].flags, ending: null } }; const all = dataWith(IDS), g = load(all, p); g.tick(3); const s = g.save(); ok(doorFlags(g).length >= 3, 'all on: every hero has at least one', doorFlags(g));
  ok(HEROES.every((h) => p.doors[h].offered.every((id) => doorFlags(g).includes(id))) && doorFlags(g).length === HEROES.reduce((n, h) => n + p.doors[h].offered.length, 0), '... and exactly the doors he is offered', [doorFlags(g), p.doors]);
  const o = load(dataWith([]), p); o.load(s); o.tick(3); ok(!doorFlags(o).length && !o.campaign.openChain().some((m) => m.kind !== 'prep'), 'a save with open doors in a game where they are off: shut, nothing to walk into', doorFlags(o));
  const n = load(dataWith(IDS, { stubs: false }), p); n.tick(3); ok(doorFlags(n).every((id) => files.missions[by(id).mission]), 'on, but the mission is not there: it stays shut', doorFlags(n));
  const more = load(all, p); const two = dataWith(['soldier', 'keys', 'race']); const t = load(two, p); t.tick(3); const s2 = t.save(); more.load(s2); more.tick(3); ok(HEROES.every((h) => p.doors[h].offered.every((id) => doorFlags(more).includes(id))), 'a newer app with more doors: the finished player gets them too', [doorFlags(more), p.doors]);
  // the end by the old rule stays his: finished with "kuru" though that door is shut for him now
  const x = P.find((y) => !y.doors.p_sainik.open.includes('kuru')); const old = load(all, x); old.flags.set('ending', 'kuru'); old.flags.set('game.complete', true); old.tick(3); ok(doorFlags(old).includes('kuru'), 'finished with "kuru" before: its last mission may be played too', doorFlags(old));
  // play it also (which doors he had: by the running game's own list; it rounds the fame, and a play by chance can stand on the very edge of a door: 4.496)
  const y = P.find((z) => z.doors.p_sainik.offered.length > 1), [a, b] = y.doors.p_sainik.offered; const g3 = load(all, y); g3.tick(3); g3.flags.set('ending.sainik', a); g3.play(by(a).mission); g3.tick(3); const shut = doorFlags(g3).filter((id) => by(id).hero === 'p_sainik'); ok(!shut.length, 'his end is played: the others close', shut);
  ok(g3.campaign.doors.openAlso(b) && (g3.tick(3), doorFlags(g3).includes(b)) && !g3.campaign.doors.openAlso(E.doors.find((d) => d.hero === 'p_sainik' && !g3.campaign.st.threads.offer.p_sainik.ids.includes(d.id)).id), `"also open to you": ${b} opens again, a door he never had does not`, doorFlags(g3));
  g3.flags.set('ending.sainik', b); g3.tick(3); ok(!doorFlags(g3).includes(b) && foundEndings().includes(b), '... and closes when it is played, remembered as well');
}

// ---- 4. the rule itself
{
  const V = (o) => Object.fromEntries(HEROES.map((h) => [h, { mercy: 0, word: 0, gold: 0, home: 0, banner: 0, fame: 0, kshema: 0, nila: 0, ashu: 0, three: 0, ...(o[h] || {}) }]));
  const S = (o, named) => openDoors(E, V({ p_sainik: o }), named).p_sainik; const none = S({});
  ok(none.open.join() === 'soldier' && openDoors(E, V({})).p_bhanu.open.length === 1 && openDoors(E, V({})).p_vasanti.open.join() === 'keys', 'a life of nothing: the potter\'s wheel, the race, the keys', [none, openDoors(E, V({}))]);
  const kind = { mercy: 9, word: 8, home: 8, gold: -4, banner: 3, fame: 7 }; ok(S(kind).offered.length === 3 && S(kind).open.length > 3, 'never more than three are offered', S(kind));
  ok(S({ ...kind, mercy: -5, word: -1 }).open.join() === 'shadow', 'a dark door shuts the others', S({ ...kind, mercy: -5, word: -1 })); ok(S({ mercy: -5, word: -1, gold: 5 }).open.slice().sort().join() === 'ferry,shadow', '... but the one it spares');
  ok(S({ mercy: 1 }, { p_sainik: ['dharma'] }).open.includes('dharma'), 'a door named to the player stays open'); ok(!S({ mercy: -5, word: -1 }, { p_sainik: ['dharma'] }).open.includes('dharma'), '... unless a dark one opens after it'); ok(!S({ mercy: 5, word: 5 }, { p_sainik: ['shadow'] }).open.includes('shadow'), 'a dark door that was named lets him out again');
  const f = { three: 9, nila: 8, kshema: 3, fame: 6 }; const L = (o) => openDoors(E, V({ p_sainik: f, p_bhanu: f, p_vasanti: f, ...o })).p_sainik.open.includes('lamps'); ok(L({}) && !L({ p_vasanti: { ...f, gold: 9, word: -5 } }), 'the three lamps: only when no hero stands before a dark door');
  const only = openDoors(E, V({ p_sainik: { mercy: -9, word: -9 } }), {}, (d) => d.id !== 'shadow').p_sainik; ok(only.open.join() === 'soldier', 'a dark door that is not built shuts nobody out', only);
  ok(near(strengthOf({ strength: ['mercy+home', '-gold'] }, { mercy: 2, home: 4, gold: -3 }), 4.5) && needsMet({ all: [], any: [{ all: [['word', '<=', 1], { any: [['gold', '>=', 3], ['banner', '>=', 5]] }] }] }, { word: 0, gold: 0, banner: 5 }) && !needsMet({ all: [['mercy', '>', -3]] }, { mercy: -3 }), 'sums, less-than, groups inside groups');
}
end();
