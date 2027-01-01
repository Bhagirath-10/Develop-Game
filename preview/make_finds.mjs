// Looks for the places of the high places, secrets and small finds (plan 27, section 7; package M12) and writes them to src/game/finds_spots.js.
// Run it again only when the land itself has changed (roads, rivers, towns, mission places) and test_finds.mjs says that a find stands where it must not:
//   node make_finds.mjs            checks what is written there; only the finds that no longer fit get a new place
//   node make_finds.mjs all        all of them anew        small: the sixty anew        s08 s12: these anew, of the same kind
//   LAND2=<another worktree>       a place must also fit the land of that one (a branch that is not joined yet)
// A place: dry, level, off roads, walls, trees' roots, rocks and all places of the missions, one can walk to it, and one sees it from the road.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { MARKS_OF, SECRETS, HIGHS, VIEWS, QUOTA, groundOf } from './finds_plan.mjs';
import { CLIMBS } from './src/game/town_dress_data.js';
import { landOf, townsOf, hyp } from './finds_land.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'src/game/finds_spots.js'), all = process.argv[2] === 'all', anew = all || process.argv[2] === 'small';
const towns = await townsOf(), L = await landOf(path.join(HERE, '..'), null, towns), L2 = process.env.LAND2 ? await landOf(process.env.LAND2, null, towns) : null; if (!towns) console.log('no tiles (TILES=<folder>): what stands on the built squares is left as it is'); const lands = [L, L2].filter(Boolean);
const old = new Map((await import('./src/game/finds_spots.js')).FIND_SPOTS.map((s) => [s.id, s])), done = [];
const wet = (x, y) => Math.min(...lands.map((q) => q.water(x, y))), fits = (x, y, R, o) => (!towns && old.size && L.built(x, y) && [...old.values()].some((s) => s.at && s.at[0] === x && s.at[1] === y)) || (!o.sea || wet(x, y) <= o.water_m) && lands.every((q) => !q.wrong(x, y, R, o));
const apart = (x, y, R, m) => done.every((s) => !s.at || hyp(s.at[0] - x, s.at[1] - y) * 1000 > s.R + R + m);
const keep = (s, o) => { const w = old.get(s.id); if (all || !w || !w.at || w.R !== s.R) return false; if (!fits(w.at[0], w.at[1], s.R, o) || !apart(w.at[0], w.at[1], s.R, 60)) return false; done.push({ ...s, at: w.at }); return true; };
const turn = (x, y) => { const [d, px, py] = L.road(x, y, 1.2); void d; return px === undefined ? 0 : Math.atan2(px - x, -(py - y)); }, r5 = (v) => Math.round(v * 1e5) / 1e5, put = (s, x, y, rot) => done.push({ ...s, at: [r5(x), r5(y), Math.round((rot ?? turn(x, y)) * 100) / 100] });
const near = (x, y, r) => done.some((s) => s.at && hyp(s.at[0] - x, s.at[1] - y) < r);

// ---- the high places: the highest level spot of each hill
for (const h of HIGHS) {
  const s = { id: h.id, set: 'high', kind: h.kind || 'cairn', R: h.R ?? 4, v: h.v || 0, reg: h.reg, ...(h.tower ? { tower: h.tower, top: CLIMBS.find((c) => c.id === h.tower).top } : {}) }; if (h.tower) { done.push({ ...s, R: 2 }); continue; } const o = groundOf(s); if (keep(s, o)) continue;
  let best = null; const [x0, y0, x1, y1] = h.box; for (let x = x0; x <= x1; x += 0.008) for (let y = y0; y <= y1; y += 0.008) { const q = L.h(x, y); if (best && q < best[2]) continue; if (L.region(x, y) !== h.reg || !fits(x, y, s.R, o)) continue; best = [x, y, q]; }
  if (!best) { console.log('NO PLACE', h.id); continue; } put(s, best[0], best[1]); console.log(h.id, best.map((v) => +v.toFixed(3)).join(), 'm');
}
// ---- the secrets: near what they belong to, off the road, a little hidden, their sign over it
for (const q of SECRETS) {
  const s = { id: q.id, set: 'secret', kind: q.id, R: q.R, v: 0, reg: q.reg, ...(q.trees ? { trees: q.trees } : {}) }, o = groundOf(s); if (keep(s, o)) continue; let best = null; const [cx, cy, r] = q.near;
  for (let x = cx - r; x <= cx + r; x += 0.016) for (let y = cy - r; y <= cy + r; y += 0.016) {
    const d = hyp(x - cx, y - cy); if (d > r || L.region(x, y) !== q.reg || !apart(x, y, s.R, 250) || !fits(x, y, s.R, o)) continue; const rd = L.road(x, y, 0.9)[0]; if (rd > 0.85) continue;
    const w = q.water || q.sea ? wet(x, y) : 9, c = Math.abs(rd - (q.off || 0.18)) * 3 + d * 0.6 / r + (q.water || q.sea ? Math.abs(w - 0.02) * 6 : 0) - 0.4 * L.seen(x, y, 8, 0.45) - (q.high ? L.h(x, y) / 60 : 0); if (!best || c < best[2]) best = [x, y, c, rd];
  }
  if (!best) { console.log('NO PLACE', q.id); continue; } put(s, best[0], best[1]); console.log(q.id, best.map((v) => +v.toFixed(3)).join(), 'seen', L.seen(best[0], best[1], 8, 0.45).toFixed(2));
}
// ---- the marks of the plain, each with a small find: where the roads have least to look at
const kinds = Object.keys(MARKS_OF), used = Object.fromEntries(kinds.map((k) => [k, []])), n0 = Object.values(QUOTA).reduce((a, b) => a + b, 0), items = { arrowhead: 0, feather: 0, bowl: 0 }; if (n0 !== 60) throw new Error('quota ' + n0);
// (where there is not even a roadside scene, four times as much)
const lacks = (reg) => L.points(reg).filter((p) => !L.strong(p[0], p[1], 0.4) && !near(p[0], p[1], 0.38)).map((p) => [p[0], p[1], L.S.sitesNear(L.fn, p[0], p[1], 0.39).some((s) => s.kind !== 'border') ? 1 : 5]);
const tried = new Set(), gone = new Set(); let n = 0; for (const [reg, many] of Object.entries(QUOTA)) for (let i = 0; i < many; i++) {
  const id = 's' + String(++n).padStart(2, '0'), view = i === 0 && !gone.has(reg) ? VIEWS[reg] : null, wide = tried.has(reg), w = old.get(id), o = groundOf({ set: 'small', reg });
  const again = process.argv.includes(id); if (!anew && !again && w && w.reg === reg && w.at && fits(w.at[0], w.at[1], w.R, o) && apart(w.at[0], w.at[1], w.R, 60)) { done.push(w); used[w.kind].push(w); items[w.item]++; continue; }
  // the kind: of those that belong to this land the one seen least, not again within 3 km
  const cand = kinds.filter((k) => MARKS_OF[k].land.includes(L.biome(reg)) && used[k].length < 4); let best = null; const open = lacks(reg), box = L.box(reg);
  for (let x = box[0] + 0.03; x < box[2]; x += 0.024) for (let y = box[1] + 0.03; y < box[3]; y += 0.024) {
    const [rd] = L.road(x, y, 0.4); if (rd > (wide && view ? 0.4 : 0.26) || rd < 0.03 || L.region(x, y) !== reg) continue; let v = 0;
    if (view) { const a = Math.atan2(x - view[0], y - view[1]) - view[2] * Math.PI / 180, d = hyp(x - view[0], y - view[1]), t = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); if (d < 0.07 || d > (wide ? 0.4 : 0.2) || t > (wide ? 0.5 : 0.42) || t < 0.05) continue; const g = Math.atan2(Math.sin(a), Math.cos(a)) * 180 / Math.PI; if (view[3] !== undefined && (g < view[3] || g > view[4])) continue; v = 2 - Math.abs(d - 0.12) * 9 - t; } else if (near(x, y, 0.5)) continue;
    if (!apart(x, y, 7, 60) || !fits(x, y, 7, o)) continue; const c = v + open.reduce((a, p) => a + (hyp(p[0] - x, p[1] - y) < 0.385 ? p[2] : 0), 0) / 30; if (best && c + 1.2 + (view ? 6 : 0) <= best[2]) continue; if (view && L.sight(view[0], view[1], x, y, 7) < 1) continue; const s2 = L.seen(x, y, 7, 0.4) + (view ? 2 * L.sight(view[0], view[1], x, y, 7) + 1.5 * L.sight(view[0], view[1], x, y, 7, 0.9) + 1.5 * L.sight(view[0], view[1], x, y, 3, 0.9) : 0), c2 = c + 1.2 * s2; if (s2 >= (view ? 2.2 : 0.2) && (!best || c2 > best[2])) best = [x, y, c2, rd, s2];
  }
  if (!best) { console.log('NO PLACE', id, reg, view ? '(view)' : ''); if (view) { if (wide) gone.add(reg); else tried.add(reg); i--; n--; } continue; }
  const far = (k) => Math.min(9, ...used[k].map((u) => hyp(u.at[0] - best[0], u.at[1] - best[1]))), rank = (k) => -used[k].length * 2 + Math.min(4, far(k)) + (MARKS_OF[k].land[0] === L.biome(reg) ? 1.5 : 0) - items[MARKS_OF[k].item] * 0.12; const k = again ? w.kind : cand.sort((a, b) => rank(b) - rank(a))[0]; if (!k) { console.log('NO KIND', id, reg, L.biome(reg)); continue; }
  const s = { id, set: 'small', kind: k, item: MARKS_OF[k].item, R: MARKS_OF[k].R, v: again ? w.v : used[k].length, reg }; put(s, best[0], best[1]); used[k].push(done[done.length - 1]); items[s.item]++; console.log(id, reg, k, s.item, best.map((v) => +v.toFixed(3)).join(' '));
}
console.log('items', JSON.stringify(items), 'kinds', JSON.stringify(Object.fromEntries(kinds.map((k) => [k, used[k].length]))));
const line = (s) => '  ' + JSON.stringify(s).replace(/"([a-z]+)":/g, '$1: ').replace(/,(?=[a-z]+: )/g, ', ').replace(/"/g, "'").replace(/^\{/, '{ ').replace(/\}$/, ' }');
fs.writeFileSync(OUT, `// Where the high places, secrets and small finds lie (plan 27, section 7; package M12).  Made by preview/make_finds.mjs, checked by preview/test_finds.mjs: do not write in it by hand.
// Used in the page and in the land worker (land/sites.js keeps the trees and rocks out of them): only numbers here.
// set: high (a height to look out from), secret, small; kind: what stands there (finds_kit.js); at: [x, y km, turned: the road lies before it]; R: metres round it that are its own;
// v: which of its forms; reg: the region (game/world/regions.json); item: which of the three small things lies there; tower, top: a ladder of the first city (town_dress_data.js) and its upper end;
// trees: its own trees, as in land/sites.js KINDS
export const FIND_SPOTS = [
${done.map(line).join(',\n')},
];
`); console.log('written', done.length);
process.exit(0);          // (the builder of the tiles' reader keeps node awake)
