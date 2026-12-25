// The rules of the living street (src/game/city_rules.js): quick, no browser.   node preview/test_city_rules.mjs
import fs from 'node:fs';
import * as R from './src/game/city_rules.js';
let failed = 0; const check = (what, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d !== undefined ? ' ' + JSON.stringify(d).slice(0, 400) : ''}`); };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

check('the morning is full, midday thinner, the night nearly empty', R.density(8) === 1 && R.density(13) < 0.8 && R.density(2) < 0.35 && R.density(23.9) < 0.35, [8, 13, 18, 21, 2].map((h) => +R.density(h).toFixed(2)));
check('10 to 14 on a phone, fewer on slow ones, more on a desktop', R.budget({ phone: true, step: 0 }) >= 10 && R.budget({ phone: true, step: 0 }) <= 14 && R.budget({ phone: true, step: 2 }) < 8 && R.budget({ name: 'high' }) > 14);

// the bodies of the phone's first pack: only ordinary people
const PACK = ['arjuna', 'bhima', 'bhishma', 'drona', 'duryodhana', 'kripa', 'o_armoury_master', 'o_bahu', 'p_bhanu', 'p_sainik', 'p_vasanti', 'yudhishthira'];
const ps = Array.from({ length: 20 }, (_, i) => R.bodyFor(i, (b) => PACK.includes(b), { hero: 'p_sainik' }));
check('the first pack gives a body for each of 20, none of the epic or the hero', ps.every((p) => p && /^[op]_/.test(p.body) && p.body !== 'p_sainik'), ps.map((p) => p.body));
// (while their own bodies are downloaded: Kunti and Gandhari were two men in chapter 18, because the only woman of the pack was the hero)
{ globalThis.window = {}; globalThis.location = { href: 'http://x/index.html', origin: 'http://x' }; const { content } = await import('./src/ui/content.js'), men = PACK.filter((x) => x !== 'p_vasanti'), all = [...PACK, 'kunti', 'gandhari', 'vidura'].map((id) => ({ id, glb: id + '.glb', sex: ['p_vasanti', 'kunti', 'gandhari'].includes(id) ? 'female' : 'male' }));
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ packs: [{ id: 'p' }], rest: { 'assets/kunti.glb': 'p', 'assets/gandhari.glb': 'p', 'assets/vidura.glb': 'p' } }) }); await content.init('assets/', { content: 'content.json' });
  const by = (id, hero) => content.bodyUrl('assets/' + id + '.glb', { hero, characters: all }).slice(7, -4), got = ['kunti', 'gandhari'].flatMap((id) => [by(id, 'p_vasanti'), by(id, 'p_sainik')]), man = by('vidura', 'p_sainik');
  check('while her own body is to come a woman is played by a woman, a man by a man who is not the hero', got.every((b) => b === 'p_vasanti') && men.includes(man) && man !== 'p_sainik', [...got, man]); }
for (const l of Object.values(R.BODIES)) for (const b of l) if (!/^(b_|o_|p_bhanu|p_vasanti|town_)/.test(b)) check('an ordinary body: ' + b, false);

// the looks: 14 people of 4 bodies, no two alike, many times
let worst = 99, sum = 0; const N = 200;
for (let k = 0; k < N; k++) {
  const looks = []; for (let i = 0; i < 14; i++) looks.push(R.lookFor(ps[i].body, ps[i].cls, looks, rnd));
  let m = 99; for (let i = 0; i < 14; i++) for (let j = 0; j < i; j++) m = Math.min(m, R.unlike(looks[i], looks[j]));
  worst = Math.min(worst, m); sum += m;
}
check('14 people of four bodies: no two would be taken for the same', worst > R.TWINS, { worst: +worst.toFixed(2), mean: +(sum / N).toFixed(2), twins: R.TWINS });

// the roles
const count = (hour, places) => { const c = {}; for (let i = 0; i < 4000; i++) { const r = R.roleFor(R.classOf(i), { hour, places: new Set(places), animals: new Set(['cow', 'goat']), r: rnd }); c[r] = (c[r] || 0) + 1; } return c; };
const day = count(9, ['stall', 'counter', 'door', 'cot', 'well', 'gate']), night = count(23, ['stall', 'counter', 'door', 'cot', 'gate']);
check('by day many kinds of people', Object.keys(day).length >= 15, day);
check('at night lamps and guards, nobody sells, sweeps, plays or carries water', night.lamp > 0 && night.guard > 0 && !night.seller && !night.sweeper && !night.play && !night.water, night);
{ const S = R.solidsOf({ buildings: [{ kind: 'gate', pos: [100, 100], yaw_deg: 90 }] }, 0, 0); check('a gate: open in the middle, its towers shut', S.room(100, 100) > 2.9 && S.room(94, 101) > 1.9 && S.room(100, 105) < 0 && S.room(100, 93) < 0 && S.room(110, 105) > 2, [S.room(100, 100), S.room(100, 105), S.room(110, 105)]); }
check('a guard is only what a guard does', ['patrol', 'guard'].includes(R.roleFor('guard', { hour: 9, places: new Set(['gate']) })));

// the net on a made up town: blocks of 55 m with lanes of 9 m
const boxes = []; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) boxes.push([i * 64 + 9, j * 64 + 9, i * 64 + 64, j * 64 + 64]);
const S = new R.Solids(boxes, [[132, 150, 1.5]]);
check('room: in a lane, at a wall, in a house', Math.abs(S.room(132.5, 30) - 3.5) < 1e-6 || S.room(132.5, 30) > 3, [S.room(132.5, 30), S.room(128.5 + 8, 30), S.room(160, 160)]);
check('inside a house there is none', S.room(160, 160) < 0 && S.room(132, 150) < 0);
const net = new R.StreetNet((x, y) => (x >= 0 && y >= 0 && x < 384 && y < 384 ? S : null));
const pts = net.near(190, 190, 90, 1e9);
check('points only in the lanes', pts.length > 40 && pts.every((p) => S.room(p.x, p.y) >= 1.15), pts.length);
let n = net.nearest(132, 100), hx = 0, hy = 1, steps = 0, turns = 0, back = 0, bad = 0, seen = new Set();
for (let i = 0; i < 3000 && n; i++) {
  const e = R.chooseNext(net, n, hx, hy, { r: rnd }); if (!e) break;
  const dx = (e.n.x - n.x) / e.d, dy = (e.n.y - n.y) / e.d; const c = dx * hx + dy * hy; if (c < 0.5) turns++; if (c < -0.6) back++;
  if (net.way(n.x, n.y, e.n.x, e.n.y) < 0.6) bad++;
  hx = dx; hy = dy; n = e.n; steps++; seen.add(n);
}
check('a long walk goes on and on, straight for the most part, never through a wall, seldom back', steps === 3000 && !bad && turns < 900 && back < 150 && seen.size > 60, { steps, turns, back, bad, places: seen.size });

// the real capital, when a tile is at hand
const T = process.env.CITY_TILE || [new URL('./site/assets/tiles', import.meta.url).pathname, '/home/user/helpers/phone_site/assets/tiles'].map((d) => `${d}/t_08_09/t_08_09_placements.json`).find((f) => fs.existsSync(f)) || '';
if (!T && process.env.CI) check('the capital is at hand (on GitHub a check that asked nothing is no pass)', false);
if (fs.existsSync(T)) {
  const pl = JSON.parse(fs.readFileSync(T)); const t0 = performance.now(); const s = R.solidsOf(pl, 0, 0); const t1 = performance.now();
  const real = new R.StreetNet((x, y) => (x >= 0 && y >= 0 && x < 1000 && y < 1000 ? s : null)); const l = real.near(700, 300, 70, 1e9); for (const p of l) real.next(p);
  const t2 = performance.now(); const linked = l.filter((p) => real.next(p).length > 1).length;
  check('the capital: points on its streets, joined', l.length > 60 && linked > l.length * 0.8, { points: l.length, linked, solidsMs: +(t1 - t0).toFixed(1), netMs: +(t2 - t1).toFixed(1) });
  const mk = real.near(988, 330, 45, 1e9); check('the market street has room to walk', mk.length > 10, mk.length);
}
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
