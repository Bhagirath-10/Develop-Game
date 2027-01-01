// "Karna's Last Day" (docs/design/26-big-missions.md 5.17) without a browser:   node test_karna_day.mjs
// The rules of karna_day.js: the crowd that runs (nobody of it stands in the lane or in another, the rows go on for ever, a loose car never
// stands in his, who keeps to the free side is not struck), the two still walls of the way home, and the wheel: it ends the same way for him
// who presses, who taps and who does nothing at all, it never comes free, and it is never "lost".  And the three mission files: places,
// checkpoints of the old version, nobody put into another, every way ends, every talk is heard, every answer is told to somebody later.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), G = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game', f), 'utf8'));
let bad = 0; const check = (what, ok, more = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${more !== '' ? ' (' + more + ')' : ''}`); if (!ok) bad++; };
const A = G('missions/ch16_shalya_takes_the_reins.json'), B = G('missions/ch16_the_sunken_wheel.json'), W = G('missions/ch17_water_for_karna.json'), L = new Map(G('world/locations.json').locations.map((l) => [l.id, l]));
const src = fs.readFileSync(path.join(HERE, 'src/game/karna_day.js'), 'utf8'), i0 = src.indexOf('export const FLOW'), cut = src.slice(i0, src.indexOf('// the button for it')).replace(/export /g, '');
const R = new Function('clamp', cut + '; return { walkAt, walkPace, waitPace, spent, FLOW, laneAt, rowOf, flowMan, laneMan, inCrowd, carAside, freeSide, Heave, TOPS, HOLD_S, REST_S, HINT_S, ALONE_S };')((v, a, b) => Math.min(b, Math.max(a, v)));
const F = R.FLOW;

// ---- the crowd
const near = (P) => { let m = 9; P.forEach((p, i) => P.slice(i + 1).forEach((q) => { m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1])); })); return m; };
const all = (f, a, b) => { const P = []; for (let n = a; n < b; n++) for (let c = 0; c < F.men; c++) P.push(f(n, c)); return P; };
const run = all(R.flowMan, -40, 260); check('nobody of the crowd stands in the lane', run.every(([a, x]) => Math.abs(x - R.laneAt(a)) > F.gap), Math.min(...run.map(([a, x]) => Math.abs(x - R.laneAt(a)))).toFixed(2) + ' m');
check('nobody of the crowd stands in another', near(run) > 0.75, near(run).toFixed(2) + ' m');
{ const d = (k) => run.filter(([a, x]) => Math.abs(x - R.laneAt(a)) < k).length / run.length; check('they are thick at the lane, and some far out', d(10) > 0.38 && d(18) < 0.97, `${Math.round(d(10) * 100)} % within 10 m`); }
{ const rows = 66; let ok = true, moved = 0, was = null; for (let lo = -20; lo < 300; lo += 0.37) { const now = Array.from({ length: rows }, (_, r) => R.rowOf(r, rows, lo)); if (new Set(now).size !== rows || Math.min(...now) < lo || Math.max(...now) >= lo + rows + 1) ok = false; if (was) moved = Math.max(moved, now.filter((n, i) => n !== was[i]).length); was = now; } check('the rows go on for ever: each is there once, one at a time goes from behind him to the far end', ok && moved <= 1); }
const still = all(R.laneMan, -10, 60); check('the way home between the armies is free, and nobody stands in another', still.every(([, x]) => Math.abs(x) > 6.2) && near(still) > 0.75, near(still).toFixed(2) + ' m');
check('the lane turns softly enough for a car at a trot', Math.max(...Array.from({ length: 500 }, (_, i) => Math.abs(R.laneAt(i + 1) - R.laneAt(i)))) < 0.25);

// ---- he drives through it: his car at 7 m/s, `side(t, cars)`: where he keeps
function flood(keep) {
  let a = 0, x = 0, run2 = 0, hits = 0, least = 9; const cars = [0, 1, 2, 3].map((k) => ({ z: 62 + k * F.every, s: k % 2 ? 1 : -1, x: 0, told: false }));
  for (let t = 0; t < 70; t += 1 / 30) {
    const dt = 1 / 30; run2 += F.mps * dt; a += 7 * dt; const want = R.laneAt(a + run2) + keep(cars.map((c) => ({ z: c.z - a, s: c.s }))); x += Math.max(-3.4 * dt, Math.min(3.4 * dt, want - x));
    for (const c of cars) { if (c.z < a - 26) { c.z = Math.max(...cars.map((q) => q.z)) + F.every; c.s = (Math.round(c.z) % 3) ? 1 : -1; c.x = 0; c.told = false; } c.z -= F.carMps * dt;
      const X0 = R.laneAt(c.z + run2) + c.s * F.carSide, dz = c.z - a, need = R.carAside(X0 - x, dz); if (need && !c.told && Math.abs(dz) < F.carLong && Math.abs(X0 - x) < F.carHit) { c.told = true; hits++; }
      c.x += Math.max(-5 * dt, Math.min(5 * dt, (Math.abs(dz) > F.carSees ? 0 : need || c.x) - c.x)); const left = R.carAside(X0 + c.x - x, dz, F.carLong); if (left) c.x += left; if (Math.abs(dz) < F.carLong - 0.1) least = Math.min(least, Math.abs(X0 + c.x - x)); }
  }
  return { hits, least };
}
let side = 1; const good = flood((c) => (side = R.freeSide(c, side)) * 2.1), mid = flood(() => 0), blind = flood(() => 2); check('who keeps to the free side is not struck', good.hits <= 1, good.hits + ' hits'); check('who does not look is', blind.hits >= 3 && blind.hits <= 9, blind.hits + ' hits');
check('a loose car never stands in his', Math.min(good.least, mid.least, blind.least) > 2, Math.min(good.least, mid.least, blind.least).toFixed(2) + ' m'); check('out of the lane he is in the crowd, in it he is not', R.inCrowd(6) && R.inCrowd(-6) && !R.inCrowd(4) && !R.inCrowd(0));

{ let him = 19, me = 0, worst = 0; for (let t = 0; t < 40; t += 0.1) { him += R.waitPace(6, him - me, 46) * 0.1; if (t > 12) me += 7.5 * 0.1 * (t < 14 ? 0.4 : 1); worst = Math.max(worst, him - me); if (me > him - 20) me = him - 20; }
  check('Karna waits for a driver who stands still for twelve seconds: he is not lost (70 m)', worst < 66 && R.waitPace(6, 40, 46) === 6 && R.waitPace(6, 90, 46) > 0, worst.toFixed(0) + ' m'); }

// ---- the raider: his pace as chase_way.js has it (TOP 11 m/s), the share it takes on this way at most 1
{ const chase = (mps, wait) => { let far = 72, t = 0; while (far > 6 && t < 200) { t += 0.1; far += (R.waitPace(1, far, 85) * R.spent(t) * TOP * (0.76 - 0.22 * Math.min(1, t / 20)) - (t > wait ? mps : 0)) * 0.1; } return t; }, TOP = Number(fs.readFileSync(path.join(HERE, 'src/game/player/mount.js'), 'utf8').match(/CHARIOT_SPEED = \[([^\]]*)\]/)[1].split(',')[4]), gallop = chase(TOP * 0.95, 3), trot = chase(3.6, 5), limit = A.stages.find((s) => s.id === 'cut_off').on_enter.find((a) => a.do === 'start_timer').seconds;
  check('who gallops after the raider has him, but not at once', gallop > 12 && gallop < 45, gallop.toFixed(0) + ' s'); check('who only trots after him has him before the time is up', trot < limit - 5, `${trot.toFixed(0)} of ${limit} s`); }

// ---- the wheel
function wheel(down) { const H = new R.Heave(), said = []; let t = 0, top = 0, tops = [0, 0, 0]; while (!H.done && t < 200) { const n = H.n; const w = H.step(1 / 30, down(t, H)); t += 1 / 30; if (w) { said.push(w); if (w !== 'hold') tops[n] = H.v; } top = Math.max(top, H.v); } return { t, said, top, tops, done: H.done }; }
const holds = wheel(() => true), taps = wheel((t) => (t * 3) % 1 < 0.4), never = wheel(() => false), once = wheel((t) => t < 0.5);
check('he who holds it down has three heaves and hears that it is over', holds.done && holds.said.join(' ') === 'again once over' && holds.t > 14 && holds.t < 24, holds.t.toFixed(1) + ' s');
check('nobody ever lifts it: the ring of the wheel is not even three quarters full', [holds, taps, never, once].every((w) => w.top < 0.75), holds.top.toFixed(2)); check('each heave brings it less far', holds.tops[0] > holds.tops[1] + 0.1 && holds.tops[1] > holds.tops[2] + 0.1, holds.tops.map((v) => v.toFixed(2)).join(' '));
check('he who taps comes to the same end', taps.done && taps.t < 60, taps.t.toFixed(0) + ' s'); check('he who does nothing is told what to press, and it ends all the same', never.done && never.said[0] === 'hold' && never.said.filter((x) => x === 'hold').length === 3 && never.t < 75 && once.done, never.t.toFixed(0) + ' s');
check('no word of failing is in it', !/fail|lost|wrong|too late|try again/i.test(src.slice(src.indexOf('const SAY'), i0)));

// ---- who walks with the car
for (const yaw of [0, 1, 2.5, -2]) { const s = Math.sin(yaw), k = Math.cos(yaw), own = ([x, z]) => [x * k - z * s, x * s + z * k], [a, b] = own(R.walkAt(yaw, -1, false)), [c, d] = own(R.walkAt(yaw, -1, true)); check('he walks at the wheel, and in a narrow lane behind the car, never in it', Math.abs(a + 2.5) < 1e-6 && Math.abs(b - 0.2) < 1e-6 && Math.abs(c) < 1e-6 && d < -3); }
for (const mps of [1.2, 2.4, 5]) {          // 6 s at the wheel, 8 s in a narrow lane, 8 s free again: never in the car (its wheels, its horses before it), never a step back, and he gets where he belongs
  let x = -2.5, z = 0.2, cut = 0, back = 0, got = 0, far = 0; const dt = 1 / 30;
  for (let t = 0; t < 22; t += dt) { const b = t > 6 && t < 14, [vx, vf] = R.walkPace(x, z, -1, b, mps); x += vx * dt; z += (vf - mps) * dt; if (vf < 0) back++; if (Math.abs(x) < 1.2 && z > -1.7 && z < 4.2) cut++; far = Math.max(far, Math.hypot(x, z)); if (t > 13.8 && t < 14) got = Math.abs(x) < 0.3 && Math.abs(z + 3.4) < 0.4 ? got | 1 : got; }
  if (Math.abs(x + 2.5) < 0.2 && Math.abs(z - 0.2) < 0.3) got |= 2; check(`he drops behind the car and comes back to its wheel at ${mps} m/s`, !cut && !back && got === 3 && far < 8, `in the car ${cut}, back ${back}, there ${got}, ${far.toFixed(1)} m`);
}
// ---- the files
for (const st of ['duel_ground', 'crown']) check(`both armies stand back from the two chariots (${st})`, B.army.stages[st].room_m >= 9);
{ const g = A.stages[0].objectives.find((o) => o.id === 'yoke'), h = L.get(g.params.apart_from), t = L.get('loc_karna_tent'), d = h ? Math.hypot(h.offset_m[0] - t.offset_m[0], h.offset_m[1] - t.offset_m[1]) : 0; check('the four horses stand in the open, clear of the chariots he would push against', d - g.params.apart_m * 0.71 > 8, d.toFixed(0) + ' m'); }
const names = (x) => { const o = []; const go = (v) => { if (typeof v === 'string') { if (/^loc_/.test(v)) o.push(v); } else if (v && typeof v === 'object') Object.values(v).forEach(go); }; go(x); return o; };
for (const m of [A, B, W]) check(`${m.id}: every place it names is on the list`, names(m).every((l) => L.has(l)), names(m).filter((l) => !L.has(l)).join(' '));
const OLD = { [A.id]: ['harness', 'drive_out', 'duhshasana', 'flood', 'vrishasena', 'cut_off', 'bring_home', 'charge'], [B.id]: ['duel_ground', 'wheel', 'take_home', 'escort_p', 'escort_k', 'the_looter', 'camp'], [W.id]: ['the_order', 'the_pyre', 'wood_thieves', 'to_the_pyre', 'the_song', 'the_ganga', 'the_rites'] };
for (const m of [A, B, W]) { const l = OLD[m.id].filter((s) => !m.stages.some((q) => q.id === s && q.checkpoint)); check(`${m.id}: every checkpoint of the old version is still one (a save made there goes on)`, !l.length, l.join(' ')); }
const GOALS = { [A.id]: ['yoke', 'meet', 'follow', 'listen', 'see', 'hold', 'through', 'arrows_son', 'fall', 'cut_off_catch', 'bring_home', 'back', 'words'], [B.id]: ['position', 'stay', 'signal', 'second', 'watch', 'hold_horses', 'race_in', 'the_end', 'lift', 'claim', 'sainik', 'sainik_escort_k', 'the_looter_catch', 'to_king', 'grief', 'answer'] };
for (const m of [A, B]) { const G2 = new Set(m.stages.flatMap((s) => s.objectives.map((o) => o.id))), l = GOALS[m.id].filter((g) => !G2.has(g)); check(`${m.id}: every goal of the old version is there`, !l.length, l.join(' ')); }
// each checkpoint makes again whom its goals and its scene are about (the player's own chariot comes with `vehicle`)
const WHO = { best_hour: ['karna', 'vrishasena', 'panchala_archers_1'], flood: ['karna'], cut_off: ['karna', 'vrishasena', 'obj_panchala_raider'], vrishasena: ['karna', 'vrishasena', 'arjuna'], bring_home: ['karna'], charge: ['karna'], wheel: ['karna', 'arjuna', 'krishna', 'obj_sunk_wheel'], take_home: ['karna', 'obj_karna_bow'], radha: ['radha'] };
const lacks = (M, S = WHO) => M.flatMap((m) => m.stages).filter((s) => S[s.id]).flatMap((s) => S[s.id].filter((w) => !s.on_enter.some((a) => /^spawn_/.test(a.do) && a.id === w)).map((w) => `${s.id}/${w}`)); check('each checkpoint makes again whom it needs', !lacks([A, B, W]).length, lacks([A, B, W]).join(' '));
check('  ... and the check fails without it', lacks([{ stages: A.stages.map((s) => (s.id === 'cut_off' ? { ...s, on_enter: [] } : s)) }]).length === 3);
// nobody is put into another, nor where the chariots drive to
const off = (l) => L.get(l).offset_m, dist = (a, b) => Math.hypot(off(a)[0] - off(b)[0], off(a)[1] - off(b)[1]), mids = ['karna', 'shalya', 'son', 'arjuna', 'krishna'].map((k) => 'loc_field_middle_' + k); let least = 99; mids.forEach((a, i) => mids.slice(i + 1).forEach((b) => { least = Math.min(least, dist(a, b)); }));
check('those who stand in the middle of the field stand apart, and off the spot the chariots drive to', least > 2 && mids.every((m) => dist(m, 'loc_field_middle') > 6.5), `${least.toFixed(1)} m, ${Math.min(...mids.map((m) => dist(m, 'loc_field_middle'))).toFixed(1)} m`);
const lineOff = (p, a, b) => { const [ax, ay] = off(a), [bx, by] = off(b), [x, y] = off(p), l = Math.hypot(bx - ax, by - ay), t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / l / l)); return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)); };
check('nobody stands on the ways into it', [['loc_flood_start', mids.slice(0, 2)], ['loc_bow_start', mids]].every(([from, who]) => who.every((m) => lineOff(m, from, 'loc_field_middle') > 5)));
check('the flood is long enough to be a drive', dist('loc_flood_start', 'loc_field_middle') > 380 && dist('loc_flood_start', 'loc_field_middle') < 520, Math.round(dist('loc_flood_start', 'loc_field_middle')) + ' m');
// the wheel is never a place to fail
const wh = B.stages.find((s) => s.id === 'wheel'); check('the stage of the wheel has no fail rule and no clock, and nobody falls there', !(wh.fail || []).length && wh.objectives.every((o) => o.time_limit_s === undefined) && wh.objectives.filter((o) => o.type !== 'watch_cutscene').every((o) => o.params.no_fall >= 20) && !JSON.stringify(wh.objectives).includes('lost_flag'));
check('its goal says what to press', /hold/i.test(wh.objectives.find((o) => o.id === 'heave').hud.en) && /PUSH/.test(wh.objectives.find((o) => o.id === 'heave').hud.en));
// ---- every way through, every talk heard, every answer read
const is = (c, f) => !c || (c.type === 'flag' ? (f[c.flag] ?? false) === (c.equals ?? true) : c.type === 'not' ? !(c.of || [c.condition]).some((x) => is(x, f)) : c.type === 'all' ? c.of.every((x) => is(x, f)) : c.type === 'any' ? c.of.some((x) => is(x, f)) : false);
const path2 = (m, f) => { const out = []; let id = m.start_stage; while (id !== 'pass' && out.length < 40) { const s = m.stages.find((q) => q.id === id); if (!s) return out.concat('??' + id); out.push(id); id = typeof s.next === 'string' ? s.next : (s.next.find((n) => is(n.if, f)) || {}).goto; } return out.concat(id); };
const ways = [path2(A, {}), path2(B, { 'dharma.side': 'pandava' }), path2(B, { 'dharma.side': 'kaurava' }), path2(W, {})]; check('every way ends', ways.every((w) => w.at(-1) === 'pass'), ways.map((w) => w.length).join(' ')); check('no stage is out of reach', [[A, [0]], [B, [1, 2]], [W, [3]]].every(([m, k]) => m.stages.every((s) => k.some((q) => ways[q].includes(s.id)))));
check('he brings the bow before the boy falls, and only then', ways[0].indexOf('cut_off') < ways[0].indexOf('vrishasena') && ways[0].indexOf('vrishasena') < ways[0].indexOf('bring_home'));
const asked = (m) => { const o = new Set(); const go = (v) => { if (typeof v === 'string') { if (/^c_/.test(v)) o.add(v); } else if (v && typeof v === 'object') Object.values(v).forEach(go); }; go(m.stages); m.dialogue.forEach((d) => (d.choices || []).forEach((c) => c.then && o.add(c.then))); return o; };
for (const m of [A, B, W]) { const q = asked(m), l = m.dialogue.filter((d) => !q.has(d.id)).map((d) => d.id), n = [...q].filter((c) => !m.dialogue.some((d) => d.id === c)); check(`${m.id}: every talk is heard, and every talk that is asked for is there`, !l.length && !n.length, l.concat(n).join(' ')); }
const vals = (m, c) => m.dialogue.find((d) => d.id === c).choices.flatMap((x) => x.effects.filter((e) => e.do === 'set_flag').map((e) => [e.flag, e.value])), hears = (m, [f, v]) => m.stages.flatMap((s) => [...(s.on_enter || []), ...(s.on_exit || [])]).filter((a) => a.do === 'play_dialogue' && a.if && is(a.if, { [f]: v })).map((a) => a.conversation);
for (const [m, c, n] of [[A, 'c_shalya', B], [B, 'c_last_word', W]]) { const h = vals(m, c).map((v) => hears(n, v)); check(`each answer of ${c} is told later in its own words`, h.length >= 3 && h.every((x) => x.length === 1) && new Set(h.flat()).size === h.length, h.flat().join(' ')); }
check('who comes from an old save without that answer hears a word too', hears(W, ['x', 1]).join() === 'c_radha_plain');
const dawn = [{ 'ch11.b_shouted': true }, { 'ch11.b_sang': true }, { 'ch11.b_cloth': true }, {}, { 'ch11.b_sang': true, 'ch11.b_shouted': true }].map((f) => A.stages[0].on_enter.filter((a) => a.do === 'play_dialogue' && a.if && is(a.if, f)).length); check('before dawn Karna speaks of what the driver did at the river, once', dawn.every((n) => n === 1), dawn.join(' '));
check('Duhshasana is not shown', !JSON.stringify(A.stages).includes('npc_duhshasana')); check('the big mission is one: three acts, one after the other', A.big.next === B.id && B.big.id === A.big.id && A.big.of === 3 && B.big.act === 3 && A.stages.find((s) => s.id === A.big.acts[0].stage).checkpoint && JSON.stringify(B.availability.requires).includes(A.id + '.done'));
console.log(bad ? `${bad} failed` : 'all checks passed'); process.exit(bad ? 1 : 0);
