// The plan card (src/game/approach.js) tells the truth: for every mission with several ways, in every state a player can come
// to it (which plan he made on the scouting, his side, each prep done or not), a way is open, or the card names a prep that is
// on the map now and opens a way when it is done.  It never names one he cannot get: it named the prep of the plan he had not
// made ("Find the P on the map", and there was no P), and "Prep first" threw him out of the mission for it.  No browser.
//   node preview/test_plan_card.mjs        LIST=1: every state
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = process.env.SRC || path.join(HERE, 'src/game'), D = path.join(HERE, '../game/missions'), dir = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'plan_'));
const load = async (f) => { const out = path.join(dir, f.replace('.js', '.mjs')); await build({ entryPoints: [path.join(SRC, f)], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' }); return import(pathToFileURL(out)); };
const { MissionCtx, evalCond } = await load('mission.js'), { PlanCard } = await load('approach.js'); fs.rmSync(dir, { recursive: true, force: true });
const M = {}; for (const f of fs.readdirSync(D)) if (f.endsWith('.json')) { const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')); M[m.id] = m; }
const flat = (l) => (l || []).flatMap((r) => (r.of ? flat(r.of) : [r])), needsOf = (m) => (m.availability || {}).requires || [];
let states = 0, cards = 0; const bad = new Set();
for (const m of Object.values(M)) {
  const ways = (m.approaches || []).filter((a) => (a.prep_missions || []).length); if (!ways.length) continue; cards++;
  const preps = [...new Set(m.approaches.flatMap((a) => a.prep_missions || []))], conds = [...m.approaches.flatMap((a) => flat(a.requires)), ...preps.flatMap((p) => flat(needsOf(M[p]))), ...flat(needsOf(m))].filter((r) => r.type === 'flag');
  // what he may have chosen: every flag of the ways that has several values; the flags of what was done before are set
  const ofWays = new Map(); for (const r of m.approaches.flatMap((a) => flat(a.requires))) if (r.type === 'flag') ofWays.set(r.flag, (ofWays.get(r.flag) || new Set()).add(r.equals ?? true));
  let sets = [new Map(conds.filter((r) => !ofWays.has(r.flag)).map((r) => [r.flag, r.equals ?? true]))]; for (const [f, v] of ofWays) sets = sets.flatMap((s) => [...v].map((x) => new Map([...s, [f, x]])));
  for (const flags of sets) for (let bits = 0; bits < 1 << preps.length; bits++) {
    const done = new Set(preps.filter((p, i) => bits & (1 << i))), log = { isPassed: (id) => done.has(id) || (id !== m.id && !preps.includes(id)) };
    const hub = { flags, progress: { chapter: m.chapter, dharma: 0, standing: {}, skill: {} }, inventory: { count: () => 0 }, clock: { hour: 9, day: 1 }, bus: { on: () => () => {}, emit() {} }, log() {}, world: {}, npcs: {} };
    const runner = { missions: M, log }, c = new MissionCtx({ ...m, stages: [] }, hub, log, runner); runner.ctx = c; c.text = (t) => (t && t.en) || ''; const holds = (l) => (l || []).every((r) => evalCond(r, c));
    if (preps.some((p) => done.has(p) && !holds(needsOf(M[p])))) continue;          // (a prep he could not have done with that plan)
    const where = `${m.id} [${[...ofWays.keys()].map((f) => `${f}=${flags.get(f)}`).join(' ')}; done: ${[...done].join(', ') || 'no prep'}]`;
    if (!holds(needsOf(m))) { if (process.env.LIST) console.log(`     ${where}: not offered yet`); continue; }
    states++; const card = Object.assign(Object.create(PlanCard.prototype), { g: { runner, text: (t) => (t && t.en) || '', hud: { lang: 'en' }, campaign: null } }); card.list = card.ways();
    const open = card.list.filter((w) => w.ok).map((w) => w.id), names = card.needs ? card.needs() : card.list.filter((w) => !w.ok).flatMap((w) => w.preps.filter((p) => !p.done));
    if (process.env.LIST) console.log(`     ${where}: open ${open.join(', ') || 'none'}; the card names ${names.map((p) => p.id).join(', ') || 'no prep'}`);
    if (!open.length && !names.length) bad.add(`${where}: every way is locked and the card names no prep`);
    names.forEach((p, i) => {
      const d = M[p.id], first = i ? '' : ', the first it names,'; if (!holds(needsOf(d))) { bad.add(`${where}: ${p.id}${first} is not on the map`); return; }
      if (!((d.trigger || {}).location || (d.giver || {}).location)) bad.add(`${where}: ${p.id} has no place on the map`);
      done.add(p.id); const more = card.ways().filter((w) => w.ok).length > open.length, rest = card.ways().find((w) => !w.ok && w.preps.some((x) => x.id === p.id) && w.preps.some((x) => x.open)); done.delete(p.id);
      if (!more && !rest) bad.add(`${where}: ${p.id}${first} opens no way`);
    });
  }
}
for (const b of bad) console.log('FAIL ' + b);
if (cards < 6 || states < 12) { bad.add('few'); console.log(`FAIL only ${cards} missions, ${states} states`); }
console.log(bad.size ? `FAILED: ${bad.size} (${cards} missions, ${states} states)` : `PASSED: ${cards} missions, ${states} states`); process.exit(bad.size ? 1 : 0);
