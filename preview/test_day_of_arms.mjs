// The drives and the three acts of "The Day of Arms" (src/game/day_of_arms.js; docs/design/26-big-missions.md 5.2), without a browser:
//   node test_day_of_arms.mjs
// A fast car is missed by the stones and one that stops is hit; the sun sinks softly and never jumps; who crosses the street jumps away in
// time; and the two mission files: every place a goal asks for is there, the car can pass everywhere, every checkpoint of the old
// version is still a stage, and each checkpoint makes again whom its goals need.  Each rule is also tried with its repair taken out.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SRC = path.join(HERE, 'src/game/day_of_arms.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arms-'));
const none = path.join(dir, 'none.js'); fs.writeFileSync(none, 'export const audio = {};');
async function load(cut) {
  const out = path.join(dir, `m${Math.random().toString(36).slice(2)}.mjs`);
  await build({ entryPoints: [SRC], outfile: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', plugins: [{ name: 'cut', setup(b) {
    b.onResolve({ filter: /audio\.js$/ }, () => ({ path: none }));
    b.onLoad({ filter: /day_of_arms\.js$/ }, () => { let s = fs.readFileSync(SRC, 'utf8'); if (cut) { if (!s.includes(cut[0])) throw new Error('not in the file: ' + cut[0]); s = s.replace(cut[0], cut[1]); } return { contents: s, loader: 'js' }; });
  } }] });
  return import(pathToFileURL(out));
}
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more ? ' (' + more + ')' : ''}`); if (!ok) bad++; };
const G = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8')), A = G('missions/ch02_crowd_guard.json'), B = G('missions/ch02_karnas_challenge.json');

// a car at `speed` passes a man who throws from 6 m beside the road, at every place of his reach: how many stones land on it
function passes(M, speed) { let hit = 0, n = 0; for (let z = -26; z <= 26; z += 4) { const p = { x: 6, z }, v = { x: 0, z: speed }, m = Math.hypot(6, z), a = M.aimAt(p, v, m), t = M.flightS(m); n++; if (M.hits(a, { x: 6, z: z + speed * t })) hit++; } return hit / n; }
const rules = [
  { what: 'who drives on (a quick walk, 2 m/s, and more) is missed by the stones', cut: ['LEAD = 0.1', 'LEAD = 1'], run: (M) => { const r = [2, 3.6, 6.5, 9].map((v) => passes(M, v)); return [r.every((x) => x <= 0.1), r.join(' ')]; } },
  { what: 'who stands or crawls is hit', cut: ['HIT_M = 1.3', 'HIT_M = 0'], run: (M) => { const r = [0, 0.6].map((v) => passes(M, v)); return [r.every((x) => x > 0.9), r.join(' ')]; } },
  { what: 'the sun sinks in steps nobody sees (under 0.04 h), and stands at the end', cut: ['Math.min(1, ', '(1 * '], run: (M) => { let was = null, big = 0; const all = [A, B].flatMap((m) => m.stages).flatMap((s) => s.objectives || []).map((o) => (o.params || {}).sunset).filter(Boolean); for (const c of all) { was = null; for (let t = 0; t < 200; t += 0.5) { const h = M.sunAt(c, t); if (was !== null) big = Math.max(big, Math.abs(h - was)); was = h; } if (Math.abs(was - c.to_h) > 1e-6) big = 9; } return [all.length === 2 && big < 0.04, `${all.length} drives, largest step ${big.toFixed(4)} h`]; } },
  { what: 'who crosses sets out while the car is far, and jumps before it is at her', cut: ["if (ahead && metres < Math.max(5.5, speed * 1.1)) return 'jump';", ''], run: (M) => { const far = M.crossing('wait', 35, true, 7), near = M.crossing('wait', 25, true, 7), last = M.crossing('cross', 7, true, 7), beside = M.crossing('cross', 4, false, 7); return [far === 'wait' && near === 'cross' && last === 'jump' && beside === 'cross', [far, near, last, beside].join(' ')]; } },
  { what: 'she crosses where the street runs straight, not in a bend, and near its end not at all', cut: ['len2(a, b) < 11.4', 'false'], run: (M) => { const line = (m) => (m > 100 ? null : { x: 0, z: m }), bend = (m) => (m < 36 ? { x: 0, z: m } : { x: m - 36, z: 36 }), short = (m) => (m > 40 ? null : { x: 0, z: m }), a = M.spot(line), r = [!!a && a.q.z === M.AHEAD_M && a.w.z === 1, M.spot(bend) === null, M.spot(short) === null]; return [r.every(Boolean), r.join(' ')]; } },
  { what: 'she who jumps runs on till his way is free, and stands then', cut: ["x.state === 'jump' ? x.clear :", "x.state === 'jump' ? (x.n0 = (x.n0 || 0) + 1) > 3 :"], run: (M) => { const vec = (x, y, z) => ({ x, y, z, clone() { return vec(this.x, this.y, this.z); }, addScaledVector(o, k) { this.x += o.x * k; this.z += o.z * k; return this; } }), n = { pos: vec(0, 0, 0), speed: 0 }, x = { n, state: 'jump', out: { x: 1, z: 0 } }, D = Object.assign(Object.create(M.DayOfArms.prototype), { g: { onGround: (p) => p }, sys: { step: (n, to, dt, v) => { n.pos.x += Math.min(v * dt, to.x - n.pos.x); n.speed = v; } } }); for (let i = 0; i < 40; i++) { x.clear = Math.abs(n.pos.x) > 3; D.walk(x, 0.1); } return [n.pos.x > 3 && n.pos.x < 4.2 && n.speed === 0, `${n.pos.x.toFixed(1)} m beside his way`]; } },
];
const M = await load(); for (const r of rules) { const [ok, more] = r.run(M); check(r.what, ok, more); const [still] = r.run(await load(r.cut)); check(`  ... and the check fails without it`, !still); }

// ---------------------------------------------------------------- the two files
const L = new Map(G('world/locations.json').locations.map((l) => [l.id, l])), goals = (m) => m.stages.flatMap((s) => (s.objectives || []).map((o) => [s, o]));
const asks = (x) => { const out = []; const go = (v) => { if (typeof v === 'string') { if (/^loc_/.test(v)) out.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach(go); }; go(x); return out; };
for (const m of [A, B]) check(`${m.id}: every place it names is in the list of places`, asks(m).every((l) => L.has(l)), asks(m).filter((l) => !L.has(l)).join(' '));
const OLD = { ch02_crowd_guard: ['intro', 'gate_watch', 'lost_child', 'escort_queens', 'mace_bout', 'both_sides', 'the_stranger'], ch02_karnas_challenge: ['challenge', 'fetch_rites', 'bring_rites', 'consecration', 'find_adhiratha', 'lead_adhiratha', 'the_lane', 'lamps'] };
const lacks = (m) => OLD[m.id].filter((id) => !m.stages.some((s) => s.id === id && s.checkpoint));
for (const m of [A, B]) { check(`${m.id}: every checkpoint of the old version is still one (a save made there goes on)`, !lacks(m).length, lacks(m).join(' ')); check('  ... and the check fails without it', lacks({ ...m, stages: m.stages.filter((s) => s.id !== OLD[m.id][2]) }).length > 0); }
// (a drive brings its own car: systems.js mount, carHere)
// what the stage itself makes: a save of the old version brings none of the new people
const NEW = /^(comer_|knife_man|obj_knife_man|obj_fan|npc_radha|radha|groom_|obj_comer|obj_child|obj_bhanu_chariot|npc_x_brawler|npc_kunti|kunti)/;
const missing = (m) => m.stages.filter((s) => s.checkpoint).flatMap((s) => { const made = (s.on_enter || []).filter((a) => /^spawn_/.test(a.do)); return (s.objectives || []).filter((o) => o.target && NEW.test(o.target) && o.type !== 'drive_chariot' && !made.some((a) => o.target === a.id || o.target === a.npc || o.target.replace(/^obj_/, '') === a.id || a.id.replace(/_\d+$/, '') === o.target.replace(/^obj_/, ''))).map((o) => `${s.id}.${o.id}`); });
for (const m of [A, B]) check(`${m.id}: each checkpoint makes again whom its goals are about`, !missing(m).length, missing(m).join(' '));
check('  ... and the check fails without it', missing({ stages: B.stages.map((s) => ({ ...s, on_enter: [] })) }).length > 2);
check('both races are driven, none can be run on foot', goals(B).filter(([, o]) => (o.params || {}).sunset).every(([, o]) => o.type === 'drive_chariot'));
check('no goal is a silent wait: a defend, a wait or a survive of at most 35 s', [...goals(A), ...goals(B)].every(([, o]) => !/^(defend|wait|survive)$/.test(o.type) || !(o.time_limit_s > 35)));
check('the choice at the rope sets its flag', A.dialogue.find((c) => c.id === 'c_stranger').choices.some((c) => (c.effects || []).some((e) => e.flag === 'ch02.let_karna_in' && e.value === true)));
const near = (x) => { const s = B.stages.find((q) => q.id === x), made = (s.on_enter || []).filter((a) => /^spawn_/.test(a.do) && L.has(a.location)), out = []; for (let i = 0; i < made.length; i++) for (let j = 0; j < i; j++) { const a = L.get(made[i].location), b = L.get(made[j].location); if (a.id !== b.id && JSON.stringify(a.at) === JSON.stringify(b.at) && Math.hypot(a.offset_m[0] - b.offset_m[0], a.offset_m[1] - b.offset_m[1]) < 1) out.push(`${made[i].id}/${made[j].id}`); } return out; };
for (const s of B.stages) if (near(s.id).length) check(`${s.id}: nobody is put into another`, false, near(s.id).join(' '));
console.log(bad ? `${bad} failed` : 'all checks passed'); process.exit(bad ? 1 : 0);
