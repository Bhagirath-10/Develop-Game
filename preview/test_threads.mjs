// The threads (src/game/threads.js, docs/design/28-endings.md part 3): what the whole game remembers of the player.  No browser.
//   node preview/test_threads.mjs        (needs python3: the plays come from tests/check_endings.py)
// 1. a save made before the threads (chapter 5, 12, 18, and a finished one) gives the same threads as a fresh play with the same answers
// 2. the points: whose choice it was, a Retry, the streets with their caps, the atonement   3. Dharma stays within 100   4. the save
import { clone, dataWith, end, files, game, nested, ok, oldList, plays, threads } from './campaign_fake.mjs';
import { MissionCtx } from './src/game/mission.js';
import { reasonsFor, reckon, share, streetPart, tally, valuesOf } from './src/game/threads.js';
import { ENDING_IDS } from './src/game/campaign.js';

const D = dataWith(), E = D.doors, near = (a, b) => Math.abs(a - b) < 1e-9; const P = plays(52);
const sameValues = (a, b) => Object.keys(a).every((h) => Object.keys(a[h]).every((k) => near(a[h][k], b[h][k])));

// ---- 1. old saves.  fresh: every mission played in this game, one after the other; old: only what the released game keeps
{
  const st = { 5: [0, 0], 12: [0, 0], 18: [0, 0], end: [0, 0] }; const lost = new Map(); let asked = 0, right = 0;
  for (const p of P) for (const at of ['5', '12', '18', 'end']) {
    const s = at === 'end' ? { answers: p.answers.length, flags: p.flags, passed: p.passed } : p.snaps[Number(at) - 1]; if (!s) continue;
    const list = p.answers.slice(0, s.answers), by = nested(list); const f = game(D);
    f.flags.set('dharma.side', p.side); for (const id of s.passed) f.play(id, by[id] || {});
    const fresh = f.campaign.threads.values(3);
    const o = game(D); const old = { flags: s.flags, passed: s.passed, campaign: { choices: oldList(list), outcomes: [], chapter: at === 'end' ? 18 : Number(at), events: {}, ignored: 2, helped: 1 } };
    const small = s.passed.filter((id) => ['wanderer', 'job', 'random_event'].includes(files.missions[id].kind)).length;
    o.load(old); const v = o.campaign.threads.values(3);
    st[at][1]++; if (sameValues(fresh, v)) st[at][0]++;
    const got = o.campaign.st.threads.a; for (const [m, c, a] of list) { if (!threads[m] || !threads[m][c]) continue; asked++; if (got[m] && got[m][c] === a) right++; else { const q = `${m} ${c} ${a} -> ${got[m] && got[m][c]}`; lost.set(q, (lost.get(q) || 0) + 1); } }
    if (at === '5' && p === P[0]) ok(small === 0 && o.campaign.st.choices.length === old.campaign.choices.length && o.campaign.st.ignored === 2, 'the rest of the old save is as it was');
  }
  for (const [at, [a, b]] of Object.entries(st)) ok(a === b && b > 40, `an old save ${at === 'end' ? 'of a finished game' : 'at chapter ' + at}: the same threads as a fresh play (${a} of ${b})`, [...lost.entries()].slice(0, 8));
  console.log(`     answers read back from old saves: ${right} of ${asked}${lost.size ? '; not told apart: ' + [...lost.keys()].join(', ') : ''}`);
}
{ // a very long game: the list keeps only 120; and a list that names an answer a Retry took back
  let miss = 0, all = 0, worst = 0; const which = new Set();
  for (const p of P) { const A = nested(p.answers), B = reckon(threads, (id) => p.passed.includes(id), (k) => p.flags[k], []); const a = valuesOf(threads, E, A, {}, 3), b = valuesOf(threads, E, B, {}, 3);
    for (const h of Object.keys(a)) for (const k of Object.keys(a[h])) worst = Math.max(worst, Math.abs(a[h][k] - b[h][k])); for (const [m, c, x] of p.answers) if (threads[m] && threads[m][c]) { all++; if (!B[m] || B[m][c] !== x) { miss++; which.add(m + ' ' + c); } } }
  ok(worst < 1.5, `with no list at all, from the flags alone: ${all - miss} of ${all} answers, no thread off by more than ${worst.toFixed(2)}`, [...which]); console.log('     told only by the list: ' + [...which].join(', '));
  const T = { ch01_iron_for_the_smith: threads.ch01_iron_for_the_smith }, q = threads.ch01_iron_for_the_smith.c_offer, fl = q.f.refuse; const r = reckon(T, () => true, (k) => fl[k], [{ mission: 'ch01_iron_for_the_smith', conv: 'c_offer', choice: 'accept' }]);
  ok(r.ch01_iron_for_the_smith.c_offer === 'refuse', 'the flags count before the list (a Retry takes flags back, the list keeps the old answer)', r);
}
{ // reckoned once
  const p = P[2]; const g = game(D); g.load({ flags: p.flags, passed: p.passed, campaign: { choices: oldList(p.answers) }, echoes: { kill_person: 3, kill_guard: 1, theft: 4, horse_theft: 1, alms: 20, offered: 2 } });
  const d0 = clone(g.save()); ok(d0.campaign.threads.owe === true, 'saved before anybody looked: the counts of the streets are still owed');
  const a = g.campaign.threads.values(3), d = g.campaign.st.threads.d.p_sainik; ok(d.kill === 4 && d.theft === 4 && d.horse === 1 && d.alms === 20 && d.kind === 2 && !g.campaign.st.threads.owe, 'the old counts of the streets are the Sainik\'s', d);
  const s = g.save(); const h = game(D); h.load(s); h.campaign.threads.values(3); h.load(h.save()); ok(sameValues(a, h.campaign.threads.values(3)) && h.campaign.st.threads.d.p_sainik.kill === 4, 'saved and loaded twice: counted once');
  const k = game(D); k.load(d0); ok(sameValues(a, k.campaign.threads.values(3)), '... and the save made too early gives the same');
  g.campaign.reset(); ok(!Object.keys(g.campaign.st.threads.a).length && !Object.keys(g.campaign.st.threads.d).length, 'a new game begins with nothing');
  for (const bad of [null, undefined, {}, { threads: null }, { threads: 7 }, { choices: null }]) { try { g.load({ flags: {}, passed: [], campaign: bad }); g.campaign.threads.values(1); } catch (e) { ok(false, 'a broken save is read: ' + JSON.stringify(bad), String(e)); } }
}

// ---- 2. the points
{
  const who = (m, c) => threads[m][c].h;
  ok(who('ch08_the_treasure_home', 'c_kanaka_ask') === 'p_bhanu' && who('ch08_the_treasure_home', 'c_gauri') === 'p_sainik', 'a mission with two heroes: each choice belongs to the one who answers');
  const n = Object.values(threads).flatMap((c) => Object.values(c)); ok(n.length >= 231, `every choice of the main story has its line (${n.length})`);
  const g = game(D); const m = 'ch03_march_of_the_levy', V = () => g.campaign.threads.values(0).p_sainik;
  g.play(m, { c_prisoner: 'kill' }, false); ok(V().mercy === 0, 'a mission that failed counts nothing');
  g.play(m, { c_prisoner: 'spare' }); ok(near(V().mercy, 20 / 12) && V().word === 0, 'spare: Mercy +2, a share of at least twelve', V());
  g.play(m, { c_prisoner: 'kill' }); ok(near(V().mercy, -30 / 12), 'the last way it was played counts, not both', V());
  ok(near(share({ net: 12, up: 24, down: 5 }, 12), 5) && near(share({ net: -5, up: 24, down: 10 }, 12), -50 / 12) && near(share({ net: -10, up: 1, down: 20 }, 12), -5), 'a share of what these choices could have given, up or down');
  // the streets
  const s = game(D); s.play('ch01_school_of_arms', {}); const S = () => s.campaign.threads.values(0); const crime = (kind, k = 1) => { for (let i = 0; i < k; i++) s.bus.emit('Crime', { kind }); }, deed = (reason, k = 1) => { for (let i = 0; i < k; i++) s.bus.emit('DharmaChanged', { amount: 1, reason }); };
  crime('kill_person', 2); crime('strike_person', 9); ok(near(S().p_sainik.mercy, -1), 'two dead in the street: Mercy -1; a blow is no killing', S().p_sainik);
  crime('kill_guard', 90); ok(near(S().p_sainik.mercy, -4), 'however many: not below -4');
  s.play('side_act_prayaschitta'); ok(near(s.campaign.st.threads.d.p_sainik.kill, 46), 'the atonement wipes out half'); s.play('side_act_prayaschitta'); ok(near(s.campaign.st.threads.d.p_sainik.kill, 46), '... once in a chapter');
  deed('alms', 99); ok(near(S().p_sainik.mercy, -2.5) && near(S().p_sainik.gold, -1.5), 'alms: Mercy at most +1.5, Gold at least -1.5', S().p_sainik);
  s.heroes.active = 'p_bhanu'; crime('horse_theft', 2); crime('theft', 1); deed('paid a witness', 9); ok(near(S().p_bhanu.gold, 1.3) && near(S().p_bhanu.word, -1) && near(S().p_sainik.word, 0), 'what Bhanu steals is Bhanu\'s', S().p_bhanu);
  s.heroes.active = 'p_vasanti'; const w = files.missions; const jobs = Object.values(w).filter((x) => x.kind === 'wanderer').slice(0, 2); for (const j of jobs) s.play(j.id); ok(near(S().p_vasanti.home, 0.6), 'work for small people: Home', S().p_vasanti);
  for (const t of ['mercy', 'word', 'gold', 'home', 'banner']) for (const sign of [1, -1]) { const all = Object.fromEntries(E.streets.filter((r) => r.thread === t && r.cap * sign > 0).flatMap((r) => Object.keys(r.deeds)).map((k) => [k, 9999])); if (!(Math.abs(streetPart(E.streets, all, t)) <= 4)) ok(false, 'the streets move a thread by at most 4: ' + t); }
  // the friends are one for all, and the deeds that made a thread
  const p = P[3], A = nested(p.answers), t = tally(threads, A); ok(Object.keys(p.values.p_sainik).every((k) => near(valuesOf(threads, E, A, p.deeds, p.fame).p_sainik[k], p.values.p_sainik[k])) && 'three' in t.friends, 'one play weighed here and in Python: the same');
  const R = reasonsFor(threads, A, 'p_sainik', [['mercy', 1]]); ok(R.length > 3 && R.every((x, i) => !i || x.points <= R[i - 1].points) && R.every((x) => threads[x.mission][x.conv].a[x.answer].mercy > 0), 'the deeds behind a thread, the heaviest first', R.slice(0, 3));
}

// ---- 3. Dharma between -100 and +100, and Retry gives back what really moved
{
  const p = { dharma: 97, standing: {}, skill: {}, xp: 0 }; const c = { progress: p, journal: [], addNumber: MissionCtx.prototype.addNumber, undoJournal: MissionCtx.prototype.undoJournal, count: MissionCtx.prototype.count };
  c.addNumber('dharma', null, 10); ok(p.dharma === 100, 'not above 100'); c.addNumber('dharma', null, 5); c.addNumber('dharma', null, -8); ok(p.dharma === 92, 'and it moves again at once'); c.undoJournal(0); ok(p.dharma === 97, 'Retry: back where it was', p);
  c.addNumber('dharma', null, -300); ok(p.dharma === -100, 'not below -100');
  const g = game(D); g.progress.dharma = 164; g.campaign.fromJson({ choices: [] }); ok(g.progress.dharma === 100 && g.campaign.shownDharma === 100, 'an old save with 164 is held at 100, and nothing is told about it');
}

// ---- 4. the names
ok(ENDING_IDS.length === 14 && ENDING_IDS.slice(0, 4).join() === 'dharma,kuru,soldier,shadow' && E.doors.every((d) => ENDING_IDS.includes(d.id)), 'fourteen names, the first four in their old places');
{ const s = JSON.stringify(P[0].answers.length && game(D).campaign.toJson()); const g = game(D); g.load({ flags: P[4].flags, passed: P[4].passed, campaign: { choices: [] } }); const kb = JSON.stringify(g.campaign.toJson().threads).length / 1024; ok(kb < 12 && s, `a whole game of threads in the save: ${kb.toFixed(1)} kB`); }
end();
