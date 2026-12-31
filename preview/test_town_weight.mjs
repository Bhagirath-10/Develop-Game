// What Hastinapura's districts weigh on a phone of 2 GB (game/town_districts.js): the page opened with the town as it was (?plaintown=1) and with its districts, the same moment of play, and what the
// page holds the second time more than the first.  The plan allowed 0.6 MB, the first build of them took 21: their corners were kept twice (once for walking), every little piece had its own row of
// numbers for the graphics card that nobody read, and a town that no one had looked at yet held its lists a second time.
//   all      after loading, everything together, at most MOST MB more;   ride   after 18 km through three towns and home again, at most RIDE MB more
//   lists    the towns' own lists (what hangs on world.tiles: corners, triangles, boxes, walking trees), counted one by one: no noise, so the bounds are close
//   node test_town_weight.mjs    GB=2   MOST=4  RIDE=6   PAIRS=1 (how many times each, the middle one counts)   ONLY=load,ride    SITE_DIR=<page>    numbers: out/town_weight/
import fs from 'node:fs'; import path from 'node:path'; import { phonePage } from './phone_page.mjs'; await phonePage();
const { open, ride, sleep } = await import('./measure_smooth.mjs'), { memory } = await import('./mem_probe.mjs'), OUT = path.join(import.meta.dirname, 'out', 'town_weight'); fs.mkdirSync(OUT, { recursive: true });
const GB = +(process.env.GB || 2), MOST = +(process.env.MOST || 4), RIDE = +(process.env.RIDE || 6), PAIRS = +(process.env.PAIRS || 1), ONLY = (process.env.ONLY || 'load,ride').split(',');
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d === undefined ? '' : ' ' + JSON.stringify(d)}`); };
// every list of numbers that can be reached from the loaded towns, each once
export const lists = () => {
  const w = window.__preview.game._game.world, by = {}, seen = new Set(), bufs = new Set(); let all = 0, objs = 0; const put = (k, a) => { const b = a.buffer || a; if (bufs.has(b)) return; bufs.add(b); all += b.byteLength; by[k] = (by[k] || 0) + b.byteLength; };
  const walk = (x, k, deep) => { if (!x || typeof x !== 'object' || seen.has(x) || deep > 14) return; seen.add(x); objs++; if (ArrayBuffer.isView(x) || x instanceof ArrayBuffer) { put(k, x); return; } if (x.isTexture && !x.isDataTexture) return; if (x instanceof Node || x === window || x instanceof WeakMap) return; if (x instanceof Map || x instanceof Set) { for (const v of x.values()) walk(v, k, deep + 1); return; } if (Array.isArray(x)) { if (typeof x[0] !== 'object') { by['numbers ' + k] = (by['numbers ' + k] || 0) + x.length * 8; return; } for (const v of x) walk(v, k, deep + 1); return; } for (const n of Object.keys(x)) { if (n === 'parent' || n === 'uniforms') continue; const v = x[n]; if (v && typeof v === 'object') walk(v, n === 'array' ? k : n === 'attributes' || n === 'geometry' || n === 'userData' || n === 'data' || n === 'image' ? k : n.length < 22 ? (x.isMesh ? (x.isBatchedMesh ? 'pieces.' : x.name === 'collider' ? 'collider.' : 'mesh.') : '') + n : k, deep + 1); } };
  let pieces = 0; const tiles = {}; for (const [id, e] of w.tiles) { const was = all; for (const c of e.pieces || []) pieces += c._drawInfo.length; for (const [n, v] of Object.entries(e)) if (n !== 'tile') walk(v, n, 0); tiles[id] = +((all - was) / 1048576).toFixed(2); }
  return { mb: +(all / 1048576).toFixed(2), objs, pieces, tiles, by: Object.fromEntries(Object.entries(by).filter((q) => q[1] > 60000).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +(v / 1048576).toFixed(2)])) };
};
const rows = { plain: [], dressed: [] }, once = async (kind) => {
  const x = await open({ step: '', ram: GB, query: '&title=1&stream=1' + (kind === 'plain' ? '&plaintown=1' : '') }), { page, cdp, E, draw } = x, r = {};
  try {
    await page.touchscreen.tap(400, 180); await E(() => window.__preview.ui.skipToPlay()); await sleep(14000); await draw(3); await sleep(1000); r.load = await memory(page, cdp); r.lists = await E(lists); r.dressed = await E(() => [...window.__preview.game._game.world.tiles.values()].filter((e) => e.walls2).length);
    if (ONLY.includes('ride')) { const at = ['loc_hastinapura_west_gate', 'loc_varanavata', 'loc_hastinapura_west_gate', 'loc_kampilya_market', 'loc_hastina_royal_road']; await E(ride, [at, 40, 120]); await sleep(12000);
      for (let a = 0; a < 360; a += 60) await E((h) => { const P = window.__preview, k = P.state(); P.placeKm(k.x_km, k.y_km, null, h); P.draw(2); return new Promise((ok) => setTimeout(ok, 700)); }, a);          // (he looks all round: what is loaded is on the card, both times)
      await draw(3); await sleep(1500); r.ride = await memory(page, cdp); r.rideLists = await E(lists); }
    r.errs = x.errs.slice(0, 3);
  } finally { await x.close(); } rows[kind].push(r); console.log('  ', kind, JSON.stringify(r)); };
if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  for (let i = 0; i < PAIRS; i++) { await once('plain'); await once('dressed'); } fs.writeFileSync(path.join(OUT, 'rows.json'), JSON.stringify(rows, null, 1));
  const mid = (L) => [...L].sort((a, b) => a - b)[L.length >> 1], more = (f) => +(mid(rows.dressed.map(f)) - mid(rows.plain.map(f))).toFixed(1), each = (k) => Object.fromEntries(['tex', 'buf', 'arrays', 'heap'].map((q) => [q, more((r) => r[k][q])]));
  check('the districts stand (else nothing is measured)', rows.dressed.every((r) => r.dressed > 0) && rows.plain.every((r) => !r.dressed), rows.dressed.map((r) => r.dressed));
  check(`${GB} GB: after loading the districts take ${more((r) => r.load.all)} MB, at most ${MOST}`, more((r) => r.load.all) <= MOST, each('load'));
  check(`the towns' own lists: ${more((r) => r.lists.mb)} MB more, at most 2.5`, more((r) => r.lists.mb) <= 2.5, [rows.plain[0].lists.mb, rows.dressed[0].lists.mb]);
  if (ONLY.includes('ride')) { check(`${GB} GB: after the ride they take ${more((r) => r.ride.all)} MB, at most ${RIDE}`, more((r) => r.ride.all) <= RIDE, each('ride')); check(`after the ride the towns' own lists: ${more((r) => r.rideLists.mb)} MB more, at most 2.5`, more((r) => r.rideLists.mb) <= 2.5, [rows.plain[0].rideLists.mb, rows.dressed[0].rideLists.mb]); }
  check('no errors on the page', ![...rows.plain, ...rows.dressed].some((r) => r.errs.length), rows.dressed.flatMap((r) => r.errs));
  console.log(bad ? `${bad} FAILED` : 'ALL PASSED'); process.exit(bad ? 1 : 0);
}
