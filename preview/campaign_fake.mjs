// The story campaign without the picture, for the node tests of the threads and the doors (test_threads.mjs, test_doors.mjs): the real
// Campaign, flags, mission log and numbers of the game, on a game of nothing else.  plays(): whole playthroughs of invented players,
// walked by tests/check_endings.py (their answers, flags and deeds, and how Python weighed them).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const store = new Map(); globalThis.localStorage = globalThis.localStorage || { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
export const REPO = fileURLToPath(new URL('..', import.meta.url));
const { Campaign, knowEndings } = await import('./src/game/campaign.js');
const { Bus, MissionLog } = await import('./src/game/mission.js');
const { readAll, buildThreads } = await import('./src/ui/threads_data.mjs');

export const files = readAll(REPO); export const threads = buildThreads(files); export const clone = (x) => JSON.parse(JSON.stringify(x));
// what the campaign reads (ui_data.json), without the build.  on: the doors that are switched on; stubs: a mission stands behind each of them
export function dataWith(on = [], { stubs = true } = {}) {
  const missions = Object.values(files.missions).map((m) => ({ id: m.id, chapter: m.chapter, kind: m.kind, title: m.title, tags: m.tags, availability: m.availability, place: null, colour: null }));
  const doors = clone(files.doors); for (const d of doors.doors) { d.on = on.includes(d.id); if (d.on && stubs && !files.missions[d.mission]) missions.push({ id: d.mission, chapter: 18, kind: 'story', title: d.title, availability: { requires: [{ type: 'flag', flag: 'door.' + d.id, equals: true }] }, place: null }); }
  missions.sort((a, b) => (a.chapter ?? 99) - (b.chapter ?? 99));
  return { missions, threads, doors, endings: [] };
}
// what the game would have if this package had never been: no threads, no doors
export const without = (data) => ({ missions: data.missions, endings: data.endings });
export function game(data) {
  const bus = new Bus(), flags = new Map(), log = new MissionLog(), progress = { chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 };
  const hud = { setBlip() {}, clearBlip() {}, log() {} };
  const g = { bus, flags, progress, hud, hour: 8, sys: { day: 1, builtTile: () => true }, heroes: { active: 'p_sainik' }, echoes: { st: { n: {} } }, params: new Map(), location: () => null, setHour() {},
    hub: { bus, flags, hud, progress, missionLog: log, clock: { hour: 8 }, inventory: { nishka: () => 5, count: () => 1, has: () => true }, world: { playerPosition: () => ({ x: 0, y: 0, z: 0 }) } },
    runner: { log, missions: {}, busy: false, ctx: null, lastCtx: null, lastResult: null }, triggers: { missions: {}, available: new Set(), declined: new Set(), offered: null } };
  g.campaign = new Campaign(g, data); g.campaign.eventsOn = false; g.campaign.load = async () => null; knowEndings(data);
  // a mission played to its end: answers { conversation: answer }
  g.play = (id, answers = {}, passed = true) => { if (passed) { log.markPassed(id, {}); flags.set(id + '.done', true); } g.runner.lastCtx = { def: files.missions[id] || { id }, choices: new Map(Object.entries(answers)) }; g.runner.lastResult = { missionId: id, passed }; bus.emit('MissionEnded', { missionId: id, passed }); g.campaign.onEnded({ missionId: id, passed }); g.runner.lastCtx = null; };
  g.tick = (n = 1) => { for (let i = 0; i < n; i++) g.campaign.tick(0.6); };
  // the story part of a save put into the game, in the order of session.js restore()
  g.load = (s) => { flags.clear(); for (const [k, v] of Object.entries(s.flags)) flags.set(k, v); log.passed.clear(); for (const id of s.passed) log.markPassed(id, {}); g.campaign.fromJson(s.campaign && clone(s.campaign)); g.echoes.st.n = clone(s.echoes || {}); };
  g.save = () => ({ flags: Object.fromEntries(flags), passed: [...log.passed.keys()], campaign: g.campaign.toJson(), echoes: clone(g.echoes.st.n) });
  return g;
}
export const nested = (list) => { const a = {}; for (const [m, c, x] of list) (a[m] = a[m] || {})[c] = x; return a; };
// the list of choices the released game keeps: only the answers with some weight, the newest 120
export function oldList(list) {
  const out = [];
  for (const [m, c, x] of list) { const a = files.missions[m].dialogue.find((d) => d.id === c).choices.find((y) => y.id === x);
    if ((a.effects || []).some((e) => (/^add_(dharma|standing)$/.test(e.do) && e.amount) || (e.do === 'set_flag' && (e.flag === 'dharma.side' || e.flag === 'ch17.night_choice')))) out.push({ mission: m, chapter: files.missions[m].chapter, conv: c, choice: x, dharma: 1 }); }
  return out.slice(-120);
}
export function plays(n = 50) {
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'plays-')), 'p.json');
  const r = spawnSync('python3', [path.join(REPO, 'tests/check_endings.py'), '--json', f, String(n)], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr || r.stdout);
  const out = JSON.parse(fs.readFileSync(f, 'utf8')); fs.rmSync(path.dirname(f), { recursive: true }); return out;
}
let bad = 0, n = 0;
export const ok = (c, t, more = '') => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${t}${!c && more ? '  ' + (typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 600) : ''}`); return !!c; };
export const end = () => { console.log(`${bad ? 'FAILED' : 'passed'}: ${n - bad} of ${n}`); process.exit(bad ? 1 : 0); };
