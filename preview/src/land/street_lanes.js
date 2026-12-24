// The streets of a built town are free to drive (world.js loadTile, before anything of the tile is made; set by set, with a break for a frame when it is time).
// The planner (pipeline/life_plan.py) keeps the middle of each street between two blocks free, but it set the market's rows
// down the main street as if no side street came in there: stalls, carts with their bullocks and a well stood in the mouths,
// and a team that the gold line led there was held.  So: a set that stands where a side street meets the main street moves
// along its own row to the next gap, stall, goods and animals together; only what finds no gap goes.
//   freeLanes(place) -> { moved, gone, sets } (how many things, and of how many sets; place.life is changed), place: a tile's placements
//   streetsOf(place) -> [{ w, e, ys, gates, y0, y1 }]: the main street from w to e, the side streets' middles ys (metres of the tile)
export const MOUTH = 5, STREET = 9;
const GATE = 100;          // (m inside a gate that opens onto the main street itself: kept free by the planner)
// where no road runs, a market has two more rows back to back down the middle (up to MID m from it): beside them nothing stands
// nearer to the middle than LANE, or a team finds no way between them and the hawkers' mats and cattle
const MID = 3, LANE = 7.3;
const MARKET = new Set(['capital', 'town', 'city']), PAD = 0.15, FAR = 150, SIDE = 3.7, ROW = new Set(['market_street', 'well_square']);
// how much ground each thing covers: x0, y0, x1, y1 about its middle, its front to the south (game/world/life.json, library)
const BOX = {
  water_pot: [-0.2, -0.2, 0.2, 0.2], pot_stack: [-0.22, -0.22, 0.22, 0.22], storage_jar: [-0.41, -0.4, 0.4, 0.39], pot_group: [-0.49, -0.38, 0.65, 0.63], grain_basket: [-0.32, -0.32, 0.32, 0.32],
  basket_stack: [-0.36, -0.36, 0.69, 0.36], winnowing_tray: [-0.3, -0.28, 0.3, 0.29], charpai: [-0.98, -0.47, 0.98, 0.47], stool: [-0.21, -0.21, 0.21, 0.21], grain_drying_mat: [-1.1, -1.15, 1.6, 0.75],
  sacks: [-0.58, -0.69, 0.75, 0.69], water_trough: [-0.94, -0.74, 1.09, 0.4], fodder_trough: [-0.78, -0.47, 0.75, 0.48], well: [-1.79, -2.31, 2.2, 1.77], shrine: [-0.5, -0.5, 0.5, 0.5], tree_platform: [-2.06, -2.06, 2.06, 2.07],
  cart_solid: [-1.05, -3.27, 1.05, 1.37], cart_spoked: [-1.05, -3.27, 1.05, 1.35], stall_pottery: [-2.11, -1.6, 2.15, 1.35], stall_cloth: [-1.85, -1.6, 1.85, 1.35], stall_vegetables: [-1.85, -1.62, 1.85, 1.35],
  stall_metalware: [-1.85, -1.6, 1.85, 1.35], cow: [-0.28, -1.12, 0.28, 1.12], bullock: [-0.32, -1.24, 0.32, 1.24], calf: [-0.17, -0.71, 0.17, 0.71], horse: [-0.26, -1.2, 0.26, 1.2], goat: [-0.15, -0.54, 0.15, 0.54], dog: [-0.1, -0.5, 0.1, 0.5],
};
const DEF = [-0.6, -0.6, 0.6, 0.6];
// a thing's turned box as the level box round it, dy metres further north
const boxOf = (t) => {
  const b = BOX[t.id] || DEF, c = Math.cos(t.rot || 0), s = Math.sin(t.rot || 0); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]) { const u = t.pos[0] + x * c - y * s, v = t.pos[1] + x * s + y * c; x0 = Math.min(x0, u); x1 = Math.max(x1, u); y0 = Math.min(y0, v); y1 = Math.max(y1, v); }
  return [x0, y0, x1, y1];
};
const meet = (a, b, dx, dy) => a[0] + dx < b[2] + PAD && b[0] < a[2] + dx + PAD && a[1] + dy < b[3] + PAD && b[1] < a[3] + dy + PAD;

// the main street of each town that has part of it here: between which walls, and where the side streets come in.  The
// street may lie on the tile's edge, its other side in the next tile: that side is as far from the town's middle
export function streetsOf(place) {
  const B = (place.buildings || []).filter((b) => b.box).map((b) => b.box), out = [];
  for (const s of place.settlements || []) {
    if (!MARKET.has(s.kind)) continue; const [cx, cy] = s.pos, L = B.filter((b) => Math.abs((b[0] + b[2]) / 2 - cx) < s.radius && Math.abs((b[1] + b[3]) / 2 - cy) < s.radius);
    let w = -1e9, e = 1e9; for (const b of L) { if ((b[0] + b[2]) / 2 < cx) w = Math.max(w, b[2]); else e = Math.min(e, b[0]); }
    if (w < -1e8 && e > 1e8) continue; if (w < -1e8 || cx - w > 60) w = 2 * cx - e; if (e > 1e8 || e - cx > 60) e = 2 * cx - w; if (e - w > 100) continue;
    const ys = []; for (const b of L) if (Math.abs(b[2] - w) < 0.5 || Math.abs(b[0] - e) < 0.5) for (const y of [b[1] - STREET / 2, b[3] + STREET / 2]) if (!ys.some((q) => Math.abs(q - y) < 1)) ys.push(y);
    ys.sort((a, b) => a - b); const gates = (place.buildings || []).filter((b) => b.kind === 'gate' && b.pos && b.pos[0] > w - 8 && b.pos[0] < e + 8).map((b) => b.pos[1]);
    out.push({ w, e, ys, gates, y0: Math.max(0.5, ys[0]), y1: Math.min(999.5, ys[ys.length - 1]) });
  }
  return out;
}

// all at once (the checks without a browser); in the game step by step: a piece of work, then `yield` (loadTile)
export function freeLanes(place) { const g = lanesFreed(place); let r; do r = g.next(); while (!r.done); return r.value; }
export function* lanesFreed(place) {
  const res = { moved: 0, gone: 0, sets: 0 }, life = place.life || []; if (!life.length) return res;
  const drop = new Set();
  for (const S of streetsOf(place)) {
    const inMouth = (b, dy = 0) => S.ys.some((y) => b[1] + dy < y + MOUTH && b[3] + dy > y - MOUTH);
    // the sets: things of one zone and one kind of set, one after the other in the list, round the first of them
    const sets = [], boxes = new Map(), all = []; let g = null, n = 0; yield;
    for (const t of life) {
      if (++n % 500 === 0) yield;
      if (!(t.pos[0] > S.w && t.pos[0] < S.e)) { g = null; continue; }
      const b = boxOf(t); boxes.set(t, b); all.push({ b, t }); if (!ROW.has(t.zone)) { g = null; continue; }
      if (!g || g.set !== t.set || g.zone !== t.zone || (t.id === g.of[0].id && t.id !== 'bullock') || Math.hypot(t.pos[0] - g.of[0].pos[0], t.pos[1] - g.of[0].pos[1]) > (t.zone === 'well_square' ? 11 : 5)) sets.push(g = { set: t.set, zone: t.zone, of: [] });
      g.of.push(t);
    }
    yield; for (const t of place.trees || []) if (t.pos[0] > S.w && t.pos[0] < S.e) all.push({ b: [t.pos[0] - 0.9, t.pos[1] - 0.9, t.pos[0] + 0.9, t.pos[1] + 0.9], t: null });
    const m = (S.w + S.e) / 2, rows = [1e9, -1e9], span = (q) => { const l = q.of.map((t) => boxes.get(t)); return [Math.min(...l.map((b) => b[1])), Math.max(...l.map((b) => b[3]))]; };
    for (const q of sets) { q.mid = q.zone === 'market_street' && Math.abs(q.of[0].pos[0] - m) < MID; if (q.mid) { const [a, b] = span(q); rows[0] = Math.min(rows[0], a); rows[1] = Math.max(rows[1], b); } }
    const inLane = (b, dx, dy) => b[1] + dy < rows[1] + 2 && b[3] + dy > rows[0] - 2 && b[0] + dx < m + LANE && b[2] + dx > m - LANE;
    const big = (t) => t.id !== 'dog';          // (a stall does not move for the dog before it)
    // the middle rows first (they stay where the planner had them, or join the row at the side that looks the same way), then
    // a stall and a well before the hawkers' mats, the carts and the cattle: these are easier to place
    const go = sets.filter((q) => q.of.some((t) => { const b = boxes.get(t); return inMouth(b) || (!q.mid && big(t) && inLane(b, 0, 0)); }));
    for (const q of go) { q.size = q.mid ? 1000 : 0; let most = 0; for (const t of q.of) { const b = boxes.get(t); most = Math.max(most, (b[2] - b[0]) * (b[3] - b[1])); } q.size += most; }
    for (const q of go.sort((a, b) => b.size - a.size)) {
      const own = new Set(q.of), mine = q.of.map((t) => boxes.get(t)), [y0, y1] = span(q), x = q.of[0].pos[0]; let to = null; yield;
      const by = []; for (const o of all) if (o.b[3] > y0 - FAR - 1 && o.b[1] < y1 + FAR + 1 && !own.has(o.t)) by.push(o);          // (what it can meet at all)
      const out = (dx, dy, mid) => { const lo = mid ? rows[0] : S.y0, hi = mid ? rows[1] : S.y1; return y0 + dy < Math.min(lo, y0) || y1 + dy > Math.max(hi, y1) || S.gates.some((y) => y0 + dy < y + GATE && y1 + dy > y - GATE) || mine.some((b, i) => inMouth(b, dy) || (!mid && big(q.of[i]) && inLane(b, dx, dy))); };
      const free = (dx, dy, mid) => !out(dx, dy, mid) && !by.some((o) => o.b[1] < y1 + 1 && o.b[3] > y0 - 1 && mine.some((b) => meet(b, o.b, dx, dy)));
      // along the row in steps of half a metre: each thing beside the row marks the steps it stands in the way of (once; not
      // each step asks every thing), then the nearest free one
      const along = (dx, mid) => {
        const N = FAR * 2, shut = new Uint8Array(2 * N + 1);
        for (const o of by) for (const b of mine) {
          if (b[0] + dx >= o.b[2] + PAD || b[2] + dx <= o.b[0] - PAD) continue;
          for (let k = Math.max(-N, Math.floor((o.b[1] - PAD - b[3]) * 2)), e = Math.min(N, Math.ceil((o.b[3] + PAD - b[1]) * 2)); k <= e; k++) if (!shut[k + N] && meet(b, o.b, dx, k / 2)) shut[k + N] = 1;
        }
        for (let k = 0; k <= N && !to; k++) for (const e of k ? [k, -k] : [0]) if (!shut[e + N] && !out(dx, e / 2, mid)) { to = [dx, e / 2]; break; }
      };
      if (!q.mid) for (const d of [0.5, 1, 1.5]) if (!to && free(x < m ? -d : d, 0, false)) to = [x < m ? -d : d, 0];          // (a step to the side is enough)
      if (!to) along(0, q.mid); if (!to && q.mid) along(x < m ? S.e - SIDE - x : S.w + SIDE - x, false);
      res.sets++;
      if (!to) { for (const t of q.of) { drop.add(t); all.splice(all.findIndex((o) => o.t === t), 1); boxes.delete(t); } res.gone += q.of.length; continue; }
      // (the ground there: between the heights of the four nearest things of the street)
      const z = (x, y) => {
        const n = []; for (const { t } of all) { if (!t || t.z === undefined || (n.length === 4 && Math.abs(t.pos[1] - y) >= n[3][0])) continue; const d = Math.hypot(t.pos[0] - x, t.pos[1] - y); if ((n.length === 4 && d >= n[3][0]) || own.has(t)) continue; let i = n.length; while (i && n[i - 1][0] > d) i--; n.splice(i, 0, [d, t.z]); if (n.length > 4) n.pop(); }
        if (!n.length) return null; let a = 0, b = 0; for (const [d, h] of n) { a += h / (d + 0.1); b += 1 / (d + 0.1); } return Math.round(a / b * 100) / 100;
      };
      for (const t of q.of) { t.pos = [Math.round((t.pos[0] + to[0]) * 100) / 100, Math.round((t.pos[1] + to[1]) * 100) / 100]; const h = z(...t.pos); if (h !== null) t.z = h; const b = boxOf(t); boxes.set(t, b); all.find((o) => o.t === t).b = b; }
      res.moved += q.of.length;
    }
  }
  yield; if (drop.size) place.life = life.filter((t) => !drop.has(t));
  return res;
}
