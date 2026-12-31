// The plans of the built towns for the painted map (mapland.js): what stands on each built tile, known for all of them at once, also when a tile is
// not loaded: the blocks, the palace, the gates and the wall, the huts, the fields (its placements file, in the pack).  So a town is never a smear.
// Before (till plan 27, M1) each tile had a picture of 1,024 px painted from its meshes: up to 4 MB each, blurred when the map was near.  Now they are
// outlines, sharp at every zoom, a few KB each; near the hero they are the round map's own (radar_draw.js Pieces), made from the houses as they stand.
//   class TileMapPainter { plan(id), load(), places() }      (radar.js makes one; the name is the old one)
let current = null;
export function townPlans() { return current; }
export function tileMaps() { return null; }          // (no pictures of tiles any more: map.js and goal_card.js have the painted map alone)

export class TileMapPainter {
  constructor(world, manifest) { this.w = world; this.m = manifest; this.plans = new Map(); this.job = null; this.stats = { plans: 0, ms: 0 }; current = this; }
  tileOf(x, y) { return this.m && (this.m.tiles || []).find((t) => t.x === x && t.y === y && t.placements); }
  // what stands on a tile: { block, street, wall, gold, hut (Path2D, metres, y down), fields, trees }, or null till it is known
  plan(id) { let p = this.plans.get(id); if (!p) { const e = this.w.tiles.get(id); if (e && e.place && e.place.buildings) this.plans.set(id, (p = planOf(e.place))); } return p || null; }
  // the plans of all built tiles, one after another; then(id) at each
  load(then) {
    if (this.job) return this.job;
    this.job = (async () => {
      for (const t of (this.m && this.m.tiles) || []) {
        if (!t.placements || this.plan(t.id)) continue; let place = null;
        try { const r = await fetch(this.w.base + t.placements); place = r.ok ? await r.json() : null; } catch { place = null; }
        if (!place) continue; const t0 = performance.now(); this.plans.set(t.id, planOf(place)); this.stats.plans++; this.stats.ms += performance.now() - t0; if (then) then(t.id); await new Promise((ok) => setTimeout(ok, 0));
      }
      this.walls(); if (then) then(null); this.job = null;
    })();
    return this.job;
  }
  // the wall of each walled town, through its gates (a gate stands in the middle of each side; the tiles hold a corner each)
  walls() {
    this.wall = []; const by = new Map(), pal = [];
    // (the maps draw the palace and its four towers: no tree over their roofs, also from the next tile)
    for (const t of this.m.tiles || []) { const p = this.plans.get(t.id); if (p && p.palace) pal.push([t.x + p.palace[0] / 1000, t.y + p.palace[1] / 1000]); }
    for (const t of this.m.tiles || []) { const p = this.plans.get(t.id); if (p) for (const q of p.trees) q[2] = pal.some(([x, y]) => Math.abs(t.x + q[0] / 1000 - x) < 0.078 && Math.abs(t.y - q[1] / 1000 - y) < 0.068); }
    for (const t of this.m.tiles || []) { const p = this.plans.get(t.id); if (!p) continue; for (const [x, y, name] of p.gates) { let l = by.get(name); if (!l) by.set(name, (l = [])); l.push([t.x + x / 1000, t.y + y / 1000]); } }
    for (const [name, g] of by) if (g.length > 2) this.wall.push({ name, gates: g, box: [Math.min(...g.map((q) => q[0])), Math.min(...g.map((q) => q[1])), Math.max(...g.map((q) => q[0])), Math.max(...g.map((q) => q[1]))] });
  }
  // (radar.js asks for these: there is no more to paint)
  pump() { return false; }
  idle() {}
  finish() {}
  get() { return null; }
  // the named places of the built tiles that are no town of the land's plan: { name, x, y (km), kind, r (m) }
  places() { return []; }
  testApi() { return { stats: () => ({ ...this.stats, tiles: [...this.plans.entries()].map(([id, p]) => ({ id, blocks: p.blocks, huts: p.huts, done: true })) }), load: () => this.load(), wall: () => this.wall || [] }; }
}

// a tile's placements as outlines
export function planOf(place) {
  const out = { block: null, street: null, gold: null, hut: null, gates: [], fields: [], trees: [], blocks: 0, huts: 0 }, P = (k) => out[k] || (out[k] = new Path2D());
  const town = ((place.settlements || []).find((s) => /capital|city|town/.test(s.kind)) || {}).name || 'town';
  for (const b of place.buildings || []) {
    if (b.box) {
      // a block is a ring of houses round a yard, as the town's builder sets them
      const [x0, y0, x1, y1] = b.box, w = x1 - x0, h = y1 - y0, ring = Math.min(w, h) > 34 ? 15 : 0, p = P('block'); out.blocks++; P('street').rect(x0 - 14, -y1 - 14, w + 28, h + 28);
      if (!ring) p.rect(x0, -y1, w, h); else { p.rect(x0, -y1, w, ring); p.rect(x0, -y0 - ring, w, ring); p.rect(x0, -y1 + ring, ring, h - 2 * ring); p.rect(x1 - ring, -y1 + ring, ring, h - 2 * ring); }
    } else if (b.kind === 'palace' && b.pos) { const [x, y] = b.pos, p = P('gold'); out.palace = b.pos; P('street').rect(x - 95, -y - 85, 190, 170); p.rect(x - 34, -y - 28, 68, 56); for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.rect(x + a * 58 - 12, -y + c * 48 - 12, 24, 24); }
    else if (b.kind === 'gate' && b.pos) out.gates.push([b.pos[0], b.pos[1], town]);
    else if (b.pos) { out.huts++; P('hut').rect(b.pos[0] - 4, -b.pos[1] - 4, 8, 8); }
  }
  for (const f of place.fields || []) out.fields.push([f.pos[0], -f.pos[1], f.size[0], f.size[1], -(f.rot || 0)]);
  for (const t of place.trees || []) out.trees.push([t.pos[0], -t.pos[1]]);
  return out;
}
