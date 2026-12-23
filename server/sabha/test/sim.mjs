// win rates and minutes of each work by the number of players:  node test/sim.mjs [games] [skill] [kinds] [sizes]
import { Room } from '../room.js'; import { loadVenues } from '../venues.js'; import { bot } from './bot.mjs'; import * as R from '../rules.js';
const V = loadVenues(), G = +process.argv[2] || 10, SK = +process.argv[3] || 0.6, KS = (process.argv[4] || 'raid,defend,escort').split(','), NS = (process.argv[5] || '1,2,4,8').split(',').map(Number);
const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
for (const kind of KS) for (const n of NS) {
  let won = 0, mins = 0, wm = 0; const why = {}, x = {}, add = (k, v = 1) => { x[k] = (x[k] || 0) + v; };
  for (let g = 0; g < G; g++) {
    let T = 1e6; const rand = rng(900001 + g * 7919 + n * 13); let end = null; const evs = {}; const room = new Room({ code: 'K7Q2M', venues: V, now: () => T, rand, send: (id, m) => { if (id === 'p0' && m.t === 'ev') { evs[m.e] = (evs[m.e] || 0) + 1; if (m.e === 'contract_end') end = m; } } }); room.hour = 7;
    const ps = []; for (let i = 0; i < n; i++) ps.push(room.add({ id: 'p' + i, name: 'V' + i, kingdom: 'kuru' })); const W = { room, get t() { return T; } }; const st = (p) => room.handle(p.id, { t: 'st', seq: 1, p: [...p.p], yaw: 0, mv: 'foot', w: 'sword', dr: 1 }); ps.forEach(st);
    room.handle('p0', { t: 'contract', kind }); const C = room.contract, bots = ps.map((p) => bot(W, p, SK, rand)); for (const p of ps) { room.handle(p.id, { t: 'travel', to: kind }); st(p); }
    const t0 = T; while (room.contract && T - t0 < 16 * 60000) { T += 50; room.tick(); if ((T / 50) % 2 === 0 && room.contract) { const at = C.cart ? C.cart.p : room.workAt(kind); bots.forEach((b, i) => b([at[0] + 3 + i * 0.8, at[1] + 1, 0])); } }
    const m = (T - t0) / 60000; mins += m; if (end && end.won) { won++; wm += m; add('hp', C.cart || C.store ? (C.cart || C.store).hp / (C.cart || C.store).max : 0); for (const h of end.honours || []) add('h_' + h); } else why[end ? end.why : 'none'] = (why[end ? end.why : 'none'] || 0) + 1;
    for (const k of ['call', 'call_on', 'call_won', 'call_lost', 'call_off', 'earnest', 'fire', 'doused', 'spilled', 'jam', 'lifted', 'freed', 'taken', 'raised', 'slipped']) if (evs[k]) add(k, evs[k]);
  }
  console.log(kind.padEnd(7), n, `won ${Math.round(won / G * 100)} %`.padEnd(10), `min ${(mins / G).toFixed(1)}`, JSON.stringify(why), Object.entries(x).map(([k, v]) => `${k} ${(v / (k === 'hp' || k[1] === '_' ? Math.max(1, won) : G)).toFixed(2)}`).join('  '));
}
