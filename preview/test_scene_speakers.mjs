// Whoever speaks in a scene has been called in before it: by its stage, a stage before it, or a choice that leads to it;
// for EVERY scene of every mission, from the mission files.  And a scene goes on without a body for a while only: it waits for
// all of them at its beginning (mission.js waits), then the line before his waits for him (waitsForBody).
//      node preview/test_scene_speakers.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
import { roleOf } from './src/game/acting_rules.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), DIR = path.join(HERE, '../game/missions'); let bad = 0;
const check = (n, ok, more = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : '  ' + more)); if (!ok) bad++; };
// those who tell what happened far away: a voice over the pictures, nobody has to stand there
const TELLERS = new Set(['npc_sanjaya', 'npc_o_w_singing_suta']);
const walk = (x, f) => { if (Array.isArray(x)) x.forEach((y) => walk(y, f)); else if (x && typeof x === 'object') { f(x); Object.values(x).forEach((y) => walk(y, f)); } };
const calls = (x) => { const o = new Set(); walk(x, (a) => { if (a.do === 'spawn_npc' && a.npc) o.add(a.npc); }); return o; };

// [stage, scene, speaker] of everybody who speaks and was never called in; `n.looked` counts the speakers looked at
function missing(m, n = {}) {
  const D = new Map((m.dialogue || []).map((d) => [d.id, d])), S = m.stages || [], out = [];
  const before = new Map(S.map((s) => [s.id, new Set([s.id])]));          // the stages he may have come through
  const goes = new Map(S.map((s) => { const o = new Set(); walk({ next: s.next, branches: s.branches }, (x) => { for (const k of ['next', 'goto']) if (typeof x[k] === 'string') o.add(x[k]); }); return [s.id, o]; }));
  for (let more = true; more;) { more = false; for (const [a, to] of goes) for (const b of to) if (before.has(b)) for (const x of before.get(a)) if (!before.get(b).has(x)) { before.get(b).add(x); more = true; } }
  const plays = new Map(), play = (c, s) => { if (!plays.has(c)) plays.set(c, new Set()); const has = plays.get(c).has(s); plays.get(c).add(s); return !has; };
  for (const s of S) walk(s, (x) => { for (const v of Object.values(x)) if (typeof v === 'string' && D.has(v)) play(v, s.id); });
  for (let more = true; more;) { more = false; for (const [c, ss] of [...plays]) for (const x of D.get(c).choices || []) if (D.has(x.then)) for (const s of ss) if (play(x.then, s)) more = true; }
  const came = new Map(S.map((s) => [s.id, calls(s)])), chosen = calls(m.dialogue || []);
  for (const [c, ss] of plays) if (D.get(c).kind === 'cutscene') for (const sp of new Set(D.get(c).lines.map((l) => l.speaker))) {
    if (!/^npc_/.test(sp || '') || TELLERS.has(sp)) continue; n.looked = (n.looked || 0) + 1;
    for (const s of ss) if (!(m.giver && m.giver.npc === sp) && !chosen.has(sp) && ![...before.get(s)].some((b) => came.get(b).has(sp))) out.push(`${m.id}.${s} ${c}: ${sp}`);
  }
  return out;
}
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), n = {}, all = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map(read).filter((m) => m.stages).flatMap((m) => missing(m, n));
check(`whoever speaks in a scene was called in before it (${n.looked} speakers)`, n.looked > 1000 && !all.length, all.join(' | '));
{ const m = read('ch13_sanjayas_embassy_k.json'); for (const s of m.stages) s.on_enter = (s.on_enter || []).filter((a) => a.npc !== 'npc_o_kshema'); check('the check finds one who was forgotten (Kshema at the door of the hall)', missing(m).some((x) => x.endsWith('c_hall: npc_o_kshema'))); }

// ---- whoever speaks a line, in any kind of talk, is drawn as a person: the carter of the women's carts was an ox (his model
// was "ox_cart_covered"), the snake catcher a snake.  And no animal bears the name of its keeper over it
// (an elephant's crew sits on the elephant: that name is right).
function beasts(m, k = {}) {
  const says = new Set((m.dialogue || []).flatMap((d) => (d.lines || []).map((l) => l.speaker))), out = [];
  walk(m, (a) => { if (a.do !== 'spawn_npc' || !/^npc_/.test(a.npc || '')) return; const r = roleOf(a.model, a.id, a.npc); k.spawned = (k.spawned || 0) + 1; if (says.has(a.npc)) k.speak = (k.speak || 0) + 1;
    if (a.npc === 'npc_x_mongoose') return;          // (the one beast that speaks, in the epic too: the half golden mongoose at the feast, Ashvamedhika Parva 90)
    if (r.animal && r.animal !== 'chariot' && (says.has(a.npc) || (/^npc_[as]_/.test(a.npc) && a.npc !== 'npc_s_elephant_crew'))) out.push(`${m.id}: ${a.npc} (${a.model}) is drawn as ${r.animal}`); });
  return out;
}
{ const k = {}, list = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map(read).flatMap((m) => beasts(m, k));
  check(`whoever speaks is drawn as a person (${k.speak} called in who speak, of ${k.spawned})`, k.speak > 1000 && !list.length, list.join(' | '));
  // and the other way round: a horse was a man in white ("Chariot horse" over his head), the temple monkey a man with a garland (no monkey is modelled)
  const BEAST = /^npc_horse_|_(horse|mare|colt|stallion|goat|calf|cow|bull|ox|dog|jackal|monkey|boar|deer|mugger|snake|cobra|elephant)s?$/, men = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map(read).flatMap((m) => { const o = []; walk(m, (a) => { if (a.do === 'spawn_npc' && BEAST.test(a.npc || '')) { k.beasts = (k.beasts || 0) + 1; if (!roleOf(a.model, a.id, a.npc).animal) o.push(`${m.id}: ${a.npc} (${a.model})`); } }); return o; });
  check(`an animal is drawn as an animal (${k.beasts})`, k.beasts > 20 && !men.length, men.join(' | '));
  const m = read('ch11_the_womens_carts.json'); walk(m, (a) => { if (a.npc === 'npc_s_cart_driver' && a.do === 'spawn_npc') a.model = 'ox_cart_covered'; }); check('the check finds the carter who was an ox', beasts(m).length === 1); }

// ---- the line of one whose body is still being read in: the line before it stays, 6 s at most
const dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'speak_')), out = path.join(dir, 'o.mjs');
await build({ entryPoints: [path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' });
const { Bus, MissionRunner } = await import(pathToFileURL(out)); fs.rmSync(dir, { recursive: true, force: true });
function scene(kind, bodyAt) {          // [who, second] of every line, the second speaker's body there at `bodyAt`
  let now = 0; const said = [], none = () => {}, was = performance.now; performance.now = () => now * 1000;
  const bus = new Bus(), hub = { bus, flags: new Map(), log: none, hud: new Proxy({}, { get: () => none }), npcs: { bodyThere: (id) => id !== 'npc_b' || now >= bodyAt } };
  const R = new MissionRunner(hub, {}), D = R.dialogue, ctx = { heroId: 'p_sainik', text: (t) => t.en, info: none, playerDistanceTo: () => 1, nearest: () => null, finishedConversations: new Set(), cleanup: [], stage: { objectives: [] } };
  bus.on('DialogueLine', (e) => said.push([e.speaker, +now.toFixed(1)]));
  D.queue.push({ conv: { id: 'c', kind, lines: ['npc_a', 'npc_b', 'npc_a'].map((speaker) => ({ speaker, text: { en: 'one two three four' } })) }, ctx, handle: { done: false } });
  for (; now < 60 && !ctx.finishedConversations.has('c'); now += 0.1) D.tick(0.1);
  performance.now = was; return { said, done: ctx.finishedConversations.has('c') };
}
const at = (r, i) => r.said[i] && r.said[i][1], show = (r) => JSON.stringify(r);
{
  const quick = scene('cutscene', 0), late = scene('cutscene', 20), never = scene('cutscene', 1e9), talk = scene('scripted', 1e9), gap = at(quick, 1) - at(quick, 0);
  check('all bodies there: the scene does not wait', at(quick, 0) < 0.3 && gap < 3.5 && quick.done, show(quick));
  check('his body comes after 20 s: he speaks then, not before', at(late, 0) < 15.3 && at(late, 1) >= 20 && at(late, 1) < 20.4 && late.done, show(late));
  check('his body never comes: his line is said after 6 s more, the scene ends', at(never, 1) > at(never, 0) + gap + 5.5 && at(never, 1) < at(never, 0) + gap + 6.5 && never.done, show(never));
  check('a talk in the street does not wait for a body', Math.abs(at(talk, 1) - at(talk, 0) - gap) < 0.3 && talk.done, show(talk));
}
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
