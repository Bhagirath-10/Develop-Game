// The minds of the wild animals (src/game/wild_mind.js) on made-up land: no browser, no models, about a second.
//   node preview/test_wild_mind.mjs          exits with 1 on a failed check
import './cpu_clock.mjs';
import { SPECIES, HERDS, HERD_IDS, CELL, Herd, activity, cellPlan, fits, musterOf, gaits, gaitAt, landOf, partOfDay, rng, wrap } from './src/game/wild_mind.js';
let failed = 0; const t0 = Date.now();
const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 300) : ''}`); };

// the clips of the real models (pipeline/animals.py)
const CL = {
  cow: { walk: { speed: 1.05 } }, bullock: { walk: { speed: 1 } }, calf: { walk: { speed: 0.9 } }, goat: { walk: { speed: 0.9 }, trot: { speed: 2 } }, horse: { walk: { speed: 1.6 }, trot: { speed: 3.6 } },
  donkey: { walk: { speed: 1.2 }, trot: { speed: 2.8 } }, chital: { walk: { speed: 1.1 }, trot: { speed: 3 }, run: { speed: 8 } }, chital_doe: { walk: { speed: 1 }, trot: { speed: 2.8 }, run: { speed: 7.6 } },
  jackal: { walk: { speed: 0.9 }, trot: { speed: 2.2 }, run: { speed: 6 } }, elephant: { walk: { speed: 1.6 }, trot: { speed: 4.2 } }, elephant_young: { walk: { speed: 1.4 }, trot: { speed: 3.6 } }, vulture: { walk: { speed: 0.55 }, hop: { speed: 1.3 }, takeoff: { seconds: 1.167 }, fly: { speed: 11 }, glide: { speed: 12 } }, crow: { walk: { speed: 0.4 }, hop: { speed: 1 }, takeoff: { seconds: 0.767 }, fly: { speed: 9 } },
};
const G = {}; for (const k of Object.keys(SPECIES)) G[k] = gaits(CL[k] || {}); const gOf = (id) => G[id];
// land: solids are discs and walls (boxes); a slope; edges far off
const land = ({ discs = [], boxes = [], fires = [], towns = [], waterX = null, h = () => 5 } = {}) => ({
  h, free: (x, z, r) => { for (const d of discs) if ((d[0] - x) ** 2 + (d[1] - z) ** 2 < (d[2] + r) ** 2) return false; for (const b of boxes) if (x > b[0] - r && x < b[2] + r && z > b[1] - r && z < b[3] + r) return false; return waterX === null || x < waterX - r; },
  open: () => true, town: (x, z) => Math.min(1e9, ...towns.map((t) => Math.hypot(t[0] - x, t[1] - z) - t[2])), fire: (x, z) => Math.min(1e9, ...fires.map((f) => Math.hypot(f[0] - x, f[1] - z))),
  water: (x, z, r) => waterX !== null && x > waterX - r, cover: () => 9,
});
const hero = (x, z, how = 1, v = 0) => ({ x, z, how, v, still: 0, there: true, r: 0.4 });
const far = hero(1e6, 1e6);
const run = (H, env, he, secs, each) => { const dt = 1 / 30; let th = 0; for (let t = 0; t < secs; t += dt) { if (each) each(t, dt); if ((th += dt) >= 0.2) { H.think(th, env, he); th = 0; } H.move(dt, env, he, null); } };
const spread = (H) => Math.max(...H.m.filter((m) => !m.dead).map((m) => Math.hypot(m.x - H.cx, m.z - H.cz)));
const inside = (H, env, k = 0.9) => H.m.filter((m) => !m.gone && !m.flying && !env.free(m.x, m.z, m.S.r * k)).length;
const overlap = (H) => { let n = 0; for (const a of H.m) for (const b of H.m) if (a.i < b.i && Math.hypot(a.x - b.x, a.z - b.z) < (a.S.r + b.S.r) * 0.8) n++; return n; };

// ---- the tables
for (const id of HERD_IDS) {
  const K = HERDS[id]; const bad = [K.lead, ...K.mix.map((m) => m[0])].filter((s) => !SPECIES[s]);
  check(`${id}: every member is a known species, distances grow with his speed`, !bad.length && K.mix.some((m) => m[0] === K.lead) && K.notice.every((n, i) => !i || n >= K.notice[i - 1]) && K.flee.every((n, i) => n < K.notice[i] || K.temper === 'danger'), bad);
}
check('no reward for a kill; killing a peaceful animal never raises Dharma', Object.values(SPECIES).every((s) => s.dharma <= 0));
check('hours: deer at dawn, jackals only at night, cattle at home at night', activity('dawn_dusk', 6) > activity('dawn_dusk', 12) && activity('night', 23) === 1 && activity('night', 12) === 0 && activity('domestic', 23) === 0 && activity('domestic', 10) === 1);
check('the kinds of land', landOf('battlefield_plain') === 'battlefield' && landOf('dry_deciduous_forest') === 'forest' && landOf('riverine_farmland') === 'farmland' && landOf('dry_grassland') === 'grassland' && landOf('city') === 'farmland');

// ---- who lives where
{
  const all = () => true, plan = (hour, l, has = all) => { const c = {}; let n = 0; for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) { const p = cellPlan(i, j, { seed: 7, day: 3, hour, land: l, has }); if (p) { n++; c[p.kinds[0]] = (c[p.kinds[0]] || 0) + 1; } } return { n, c }; };
  const a = cellPlan(3, 5, { seed: 7, day: 3, hour: 9, land: 'forest', has: all }), b = cellPlan(3, 5, { seed: 7, day: 3, hour: 9.7, land: 'forest', has: all });
  check('the same cell gives the same herd in the same part of the day', (!a && !b) || (a.x === b.x && a.z === b.z && a.kinds[0] === b.kinds[0]));
  const day = plan(9, 'forest'), nite = plan(23, 'farmland'), war = plan(12, 'battlefield'), farm = plan(9, 'farmland');
  check('forest: mostly deer; cells 40 to 80 % full', day.c.deer > day.n * 0.3 && day.n > 640 && day.n < 1280, day);
  check('night: no cattle, no vultures, jackals about', !nite.c.cattle && !nite.c.vultures && nite.c.jackals > nite.n * 0.3, nite);
  check('a battlefield: vultures and crows, no cattle', war.c.vultures > war.n * 0.3 && !war.c.cattle, war);
  check('farmland: cattle most often', farm.c.cattle >= Math.max(...Object.values(farm.c)), farm);
  const old = plan(9, 'forest', (s) => ['cow', 'goat', 'horse'].includes(s));
  check('a species whose model is not in the manifest never comes', Object.keys(old.c).every((k) => ['cattle', 'goats', 'horses'].includes(k)), old);
  const inCell = []; for (let i = -9; i < 9; i++) for (let j = -9; j < 9; j++) { const p = cellPlan(i, j, { seed: 1, day: 0, hour: 9, land: 'farmland', has: all }); if (p) inCell.push(p.x >= i * CELL && p.x < (i + 1) * CELL && p.z >= j * CELL && p.z < (j + 1) * CELL); }
  check('a herd lives inside its cell', inCell.every(Boolean));
  const e = land({ towns: [[0, 0, 30]], fires: [[400, 0]], waterX: 700 });
  check('a town, a fire, dry land and open country', fits('cattle', 60, 0, e) === 'town' && fits('jackals', 420, 0, e) === 'fire' && fits('elephants', 500, 0, e) === 'dry' && fits('elephants', 660, 0, e) === true && fits('cattle', 250, 0, e) === true, ['cattle', 'jackals'].map((k) => fits(k, 250, 0, e)));
  check('no herd on a cliff or off the land', fits('cattle', 0, 0, land({ h: (x) => x * 0.9 })) === 'steep' && fits('cattle', 0, 0, land({ h: () => NaN })) === 'no_land');
  for (const id of HERD_IDS) { const m = musterOf(id, rng(5), () => true); check(`${id}: the leader first, ${HERDS[id].n.join(' to ')} of them`, m[0] === HERDS[id].lead && m.length >= HERDS[id].n[0] && m.length <= HERDS[id].n[1], m); }
  check('the parts of the day', partOfDay(2) === 0 && partOfDay(6) === 1 && partOfDay(12) === 2 && partOfDay(18) === 3 && partOfDay(22) === 4);
}

// ---- the gaits
{
  check('a cow hurries, a deer runs', G.cow.top < 2 && G.chital.top > 8 && gaitAt(G.chital, 1).clip === 'walk' && gaitAt(G.chital, 3.2).clip === 'trot' && gaitAt(G.chital, 7).clip === 'run');
  let flips = 0, now = null; for (let i = 0; i < 200; i++) { const g = gaitAt(G.horse, 2.4 + 0.08 * Math.sin(i), now); if (now && g.clip !== now) flips++; now = g.clip; }
  check('no flicker between walk and trot at their edge', flips <= 1, flips);
}

// ---- grazing: for four minutes they stay together, apart from each other, off the trees, and move on slowly
{
  const env = land({ discs: Array.from({ length: 30 }, (_, i) => [((i * 37) % 80) - 40, ((i * 53) % 80) - 40, 0.6]) });
  const H = new Herd('deer', ['chital', 'chital_doe', 'chital_doe', 'chital_doe', 'chital', 'chital_doe', 'chital_doe'], 0, 0, 11, gOf, env);
  check('nobody starts in a tree or in another', !inside(H, env, 1) && !overlap(H));
  let bad = 0, worst = 0, vmax = 0, moved = 0; const last = H.m.map((m) => [m.x, m.z]);
  run(H, env, far, 240, () => { bad += inside(H, env) + overlap(H); worst = Math.max(worst, spread(H)); for (const m of H.m) { const d = Math.hypot(m.x - last[m.i][0], m.z - last[m.i][1]); moved += d; vmax = Math.max(vmax, d * 30); last[m.i] = [m.x, m.z]; } });
  check('grazing: together (< 25 m), never in a tree or each other', worst < 25 && bad === 0, { worst: +worst.toFixed(1), bad });
  check('grazing: slow steps, no jumps, but they do move', vmax < 3 && moved > 40, { vmax: +vmax.toFixed(2), moved: Math.round(moved) });
}
// ---- the rider: they look up first, then flee together and end up far away; the nearest goes first
{
  const env = land({ boxes: [[30, -20, 34, 20]], discs: [[14, 6, 0.6], [18, -9, 0.6], [45, 40, 0.6]] });
  const H = new Herd('deer', ['chital', 'chital_doe', 'chital_doe', 'chital_doe', 'chital_doe', 'chital'], 0, 0, 21, gOf, env); const he = hero(-140, 0, 3, 12);
  const seen = []; let bad = 0, vmax = 0, turnMax = 0; const yaw = H.m.map((m) => m.yaw); let dFlee = 0;
  run(H, env, he, 24, (t, dt) => { if (he.x < -20) he.x += 12 * dt; else { he.v = 0; he.how = 1; } if (H.state !== seen[seen.length - 1]) { seen.push(H.state); if (H.state === 'flee' && !dFlee) dFlee = H.near; } bad += inside(H, env); for (const m of H.m) { vmax = Math.max(vmax, m.v); turnMax = Math.max(turnMax, Math.abs(wrap(m.yaw - yaw[m.i])) / dt); yaw[m.i] = m.yaw; } });
  check('a gallop: calm, look, flee, slow, and calm again', seen.indexOf('look') < seen.indexOf('flee') && seen.includes('look') && seen.includes('slow') && ['look', 'calm'].includes(seen[seen.length - 1]), seen);
  check('they ran at about 45 m and are far off now', dFlee > 35 && dFlee < 48 && H.near > 75, { dFlee: +dFlee.toFixed(1), near: +H.near.toFixed(1) });
  check('at a run, together, round the wall, turning like bodies', vmax > 6 && spread(H) < 22 && bad === 0 && turnMax < 6.5, { vmax: +vmax.toFixed(1), spread: +spread(H).toFixed(1), bad, turnMax: +turnMax.toFixed(1) });
}
{
  const env = land(), H = new Herd('deer', ['chital', 'chital_doe', 'chital_doe'], 0, 0, 5, gOf, env); run(H, env, hero(20, 0, 0), 5);
  check('sneaking at 20 m: they have not noticed', H.state === 'calm', H.state); run(H, env, hero(10, 0, 0), 2); check('at 10 m they look up', H.state === 'look', H.state); run(H, env, hero(H.cx + 5, H.cz, 0), 1); check('and at 5 m they run', H.state === 'flee', [H.state, H.near]);
}
// ---- cows stand for him
{
  const env = land(), H = new Herd('cattle', ['cow', 'cow', 'calf', 'bullock', 'cow'], 0, 0, 5, gOf, env); const he = hero(14, 0, 1, 1.4); let stand = 0, fled = false, close = 9;
  run(H, env, he, 40, (t, dt) => { he.x = Math.max(0.5, he.x - 1.4 * dt); fled = fled || H.state === 'flee'; for (const m of H.m) { const d = Math.hypot(m.x - he.x, m.z - he.z); close = Math.min(close, d); if (d < m.S.r + 0.25) stand++; } });
  check('he walks in among the cows: no flight, and nobody stands in him', !fled && stand < 30, { fled, stand, close: +close.toFixed(2) });
}
// ---- jackals: never near a fire, howl at night
{
  const env = land({ fires: [[30, 0]] }), H = new Herd('jackals', ['jackal', 'jackal', 'jackal'], 0, 40, 9, gOf, env); let nearFire = 1e9, howls = 0;
  run(H, env, far, 300, () => { for (const m of H.m) nearFire = Math.min(nearFire, env.fire(m.x, m.z)); for (const e of H.events) if (e === 'howl') howls++; H.events.length = 0; });
  check('jackals keep 20 m off a fire and howl now and then', nearFire > 20 && howls >= 2, { nearFire: +nearFire.toFixed(1), howls });
}
// ---- elephants: the warning, the charge, the way out
{
  const env = land({ waterX: 40 }), mk = (s) => new Herd('elephants', ['elephant', 'elephant_young', 'elephant'], 0, 0, s, gOf, env);
  let H = mk(3), he = hero(-60, 0, 1, 1.4); const ev = []; let warnAt = null, tW = 0, tC = 0;
  const watch = (t) => { for (const e of H.events) { ev.push(e); if (e === 'warn' && warnAt === null) { warnAt = H.near; tW = t; } if (e === 'charge' && !tC) tC = t; } H.events.length = 0; };
  run(H, env, he, 60, (t, dt) => { if (he.x < -30) he.x += 1.4 * dt; else he.v = 0; watch(t); });
  check('30 m away: they leave him alone', !ev.includes('charge'), ev);
  he.v = 1.4; run(H, env, he, 30, (t, dt) => {      // straight at the nearest one, then he stands there
    let g = H.m[0]; for (const m of H.m) if (Math.hypot(m.x - he.x, m.z - he.z) < Math.hypot(g.x - he.x, g.z - he.z)) g = m;
    const d = Math.hypot(g.x - he.x, g.z - he.z); if (d > 11 && !tC) { he.x += ((g.x - he.x) / d) * 1.4 * dt; he.z += ((g.z - he.z) / d) * 1.4 * dt; } else he.v = 0; watch(t); });
  check('closer: a warning first, a charge at least 1.4 s after it', ev.indexOf('warn') >= 0 && ev.indexOf('charge') > ev.indexOf('warn') && tC - tW > 1.4 && warnAt > 12, { ev: ev.slice(0, 8), warnAt: +warnAt.toFixed(1), gap: +(tC - tW).toFixed(1) });
  check('who stands still is hit once, not again and again', ev.filter((e) => e === 'hit').length <= 2 && ev.includes('hit'), ev);
  // who runs gets away, every time
  let hits = 0, mock = 0; for (let s = 1; s <= 40; s++) {
    H = mk(s * 7); if (s % 2) H.charged = true; he = hero(-9 - (s % 5), (s % 7) - 3, 2, 0); let going = false;
    run(H, env, he, 14, (t, dt) => { if (H.state === 'charge') going = true; if (going) { const a = Math.atan2(he.x - H.cx, he.z - H.cz); he.v = 6.2; he.x += Math.sin(a) * 6.2 * dt; he.z += Math.cos(a) * 6.2 * dt; } for (const e of H.events) { if (e === 'hit') hits++; if (e === 'mock') mock++; } H.events.length = 0; });
    if (H.state === 'charge') hits++;
  }
  check('a man who runs is not caught (40 tries)', hits === 0, { hits, mock });
  mock = 0; for (let s = 1; s <= 10; s++) { let first = true; H = mk(s * 5); he = hero(-7, 0, 2, 2.6); run(H, env, he, 12, (t, dt) => { if (H.state === 'charge') { const a = Math.atan2(he.x - H.cx, he.z - H.cz); he.x += Math.sin(a) * 2.6 * dt; he.z += Math.cos(a) * 2.6 * dt; } for (const e of H.events) { if (e === 'hit' && first) hits++; if (e === 'mock') { if (first) mock++; first = false; } } H.events.length = 0; }); }
  check('the first charge stops short of a man who only backs away', mock >= 8 && hits === 0, { mock, hits });
  H = mk(8); const m = H.m[0]; const r = H.hurt(m, 200, -30, 0); check('an arrow does not kill an elephant, it charges', r === 'angry' && H.state === 'charge' && !m.dead);
  let max = 0; he = hero(-30, 0, 2, 5); run(H, env, he, 20, (t, dt) => { he.x -= 5 * dt; const g = H.m[0]; max = Math.max(max, Math.hypot(g.x, g.z)); }); check('it gives up within 45 m of the herd and goes back', max < 45 && H.state !== 'charge', +max.toFixed(1));
}
// ---- killing
{
  const env = land(), H = new Herd('deer', ['chital', 'chital_doe', 'chital_doe'], 0, 0, 5, gOf, env), m = H.m[1];
  const a = H.hurt(m, 10, 5, 0), b = H.hurt(m, 40, 5, 0), c = H.hurt(m, 40, 5, 0); const x = m.x; run(H, env, far, 5);
  check('hurt, dead, once; it lies where it fell and the others are gone', a === 'hurt' && b === 'dead' && c === null && m.x === x && m.fall === 1 && H.alive() === 2 && H.m[0].v > 0, { a, b, c });
}
// ---- birds of a model with wings leave for good
{
  const env = land(), H = new Herd('vultures', ['vulture', 'vulture', 'vulture'], 0, 0, 5, gOf, env); run(H, env, hero(20, 0, 3, 12), 14);
  { const V = new Herd('vultures', ['vulture', 'vulture'], 0, 0, 5, gOf, env), h2 = hero(9, 0, 3, 12); let first = 0; run(V, env, h2, 3, (t) => { if (!first && V.m[0].alt > 0) first = V.m[0].air; }); check('a vulture leaves the ground a quarter into its spring', first > 1.167 * 0.25 && first < 0.4, +first.toFixed(2)); }
  { let most = 0, least = 9; for (let q = 0; q < 200; q++) { const m = musterOf('deer', rng(q), () => true), n = m.filter((x) => x === 'chital').length; most = Math.max(most, n); least = Math.min(least, n); } check('a herd of chital: one or two stags, the others does', most === 2 && least === 1, [least, most]); }
  check('vultures take off and are gone', H.gone && H.m.every((m) => m.alt > 12), { gone: H.gone, alt: H.m.map((m) => +m.alt.toFixed(0)) });
}
// ---- the cost: 24 animals for a minute
{
  const env = land({ discs: Array.from({ length: 40 }, (_, i) => [((i * 37) % 90) - 45, ((i * 53) % 90) - 45, 0.6]) }), Hs = [1, 2, 3].map((s) => new Herd('deer', Array(8).fill('chital'), s * 30, 0, s, gOf, env));
  for (const H of Hs) H.scare(-20, 0, 1); const t = performance.now(); for (const H of Hs) run(H, env, far, 60); const ms = (performance.now() - t) / 1800; check('24 animals fleeing: under 0.4 ms a frame (this land tests 40 trees one by one, the game has a grid)', ms < 0.4, +ms.toFixed(4));
}
console.log(`${failed ? 'FAILED' : 'PASSED'} in ${Date.now() - t0} ms`); process.exit(failed ? 1 : 0);
