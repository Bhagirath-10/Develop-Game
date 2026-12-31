// The land round the built tiles (src/land): the whole Kuru country and the land round it made at run time from the
// map data (game/world/regions.json, locations.json), not from Blender: the ground (terrain.js), its trees
// (flora.js), the towns, villages and camps that have no built tile (towns.js), the roads and the GPS's road network
// (roads.js), the fog of the map, the rides between found places and the ferries (explore.js).  The built tiles stay
// where they are and keep their own ground; the land meets their edges.
//
// Hooks (main.js, world.js): world.land = this; World.heightAt off the tiles -> heightAt; the walker's floor, wall and
// tree tests off the tiles -> heightAt / wallAhead / treeAt; update() once a frame.  ?land=0: the old flat plain.
import * as THREE from 'three';
import { makeSpec, DOMAIN, HEART, segDist } from './spec.js';
import { layerEdges } from './edge_colour.js';
import { LandFn } from './height.js';
import { LandTerrain, LandWorker } from './terrain.js';
import { LandFlora } from './flora.js';
import { LandTowns } from './towns.js';
import { LandRoads } from './roads.js';
import { LandExplore } from './explore.js';
import { LandCover } from './cover.js';
import { LandParts } from './parts.js';
import { setMapLand, mapLand } from '../ui/mapland.js';
import { buildBvh, positions } from '../render/bvh.js';
import { floorsOut, nearPart, yardsNear, yardsLeft } from './open_ground.js';
import { nextFrame, span } from '../render/perf.js';

const CSS = `
.land-ride{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(14,10,6,0.0);pointer-events:none;transition:background .35s}
.land-ride.on{background:rgba(14,10,6,0.92);pointer-events:auto}
.land-ride .lr-box{opacity:0;transform:translateY(8px);transition:opacity .35s,transform .35s;text-align:center;color:#f4ead6;font:600 clamp(18px,4.2vmin,30px) Georgia,"Noto Serif","Tiro Devanagari Hindi",serif;min-width:min(70vw,420px)}
.land-ride.on .lr-box{opacity:1;transform:none}
.land-ride i{display:block;height:3px;margin:14px auto 10px;width:min(60vw,360px);background:rgba(244,234,214,0.18);border-radius:2px;overflow:hidden}
.land-ride i s{display:block;height:100%;width:0;background:#f2c14e;transition:width 1.7s linear}
.land-ride.on i s{width:100%}
.land-ride small{display:block;font:500 clamp(12px,2.6vmin,16px) system-ui,sans-serif;color:#d9c9a8}
.mp-card{position:absolute;z-index:5;min-width:150px;max-width:220px;padding:9px 11px 10px;background:rgba(22,16,10,0.94);border:1px solid rgba(227,167,47,0.7);border-radius:8px;color:#f4ead6;box-shadow:0 4px 14px rgba(0,0,0,0.45);font:500 13px system-ui,sans-serif}
.mp-card b{display:block;font:700 16px Georgia,"Noto Serif",serif}
.mp-card i{display:block;font:600 14px "Tiro Devanagari Hindi","Noto Serif Devanagari",serif;color:#e9d7b0;font-style:normal}
.mp-card small{display:block;margin-top:3px;color:#d9c9a8}
.mp-card small.why{color:#f39c1f}
.mp-card-b{display:flex;gap:6px;margin-top:8px}
.mp-card-b button{flex:1;min-height:34px;padding:4px 8px;border-radius:6px;border:1px solid rgba(244,234,214,0.35);background:rgba(244,234,214,0.1);color:#f4ead6;font:600 13px system-ui,sans-serif}
.mp-card-b button[data-ui=map_ride]{background:#e3a72f;color:#1b140d;border-color:#e3a72f}
.mp-card-b button:disabled{opacity:0.45}
`;

const LATE_S = 20;          // (s of the game: so long the walls of the houses that go wait for the phone, clearTile)
export class Land {
  // o: { world, scene, base, phone, shadows, state, game(), ctl(), place(x, y, deg), lang(), chapter() }
  static async create(o) {
    const get = (f) => fetch(o.base + f).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const [regions, locs] = await Promise.all([get('game/world/regions.json'), get('game/world/locations.json')]);
    if (!regions) throw new Error('no regions.json');
    const t0 = performance.now();
    const spec = makeSpec(regions, locs), fn = new LandFn(spec);
    const land = new Land(o, spec, fn, new LandWorker(fn, regions, locs));
    land.initMs = Math.round(performance.now() - t0);
    await land.terrain.buildFar();
    return land;
  }
  constructor(o, spec, fn, worker) {
    Object.assign(this, { o, world: o.world, spec, fn, worker, phone: !!o.phone });
    if (!document.getElementById('land-css')) { const st = document.createElement('style'); st.id = 'land-css'; st.textContent = CSS; document.head.appendChild(st); }
    this.terrain = new LandTerrain({ world: o.world, scene: o.scene, fn, worker, phone: this.phone, onTrees: (c) => this.flora.setChunk(c) });
    const group = this.terrain.group;
    this.flora = new LandFlora({ world: o.world, group, phone: this.phone, shadows: o.shadows, terrain: this.terrain, fn });
    this.cover = new LandCover({ world: o.world, group, terrain: this.terrain, fn, phone: this.phone });
    this.towns = new LandTowns({ world: o.world, group, fn, spec, phone: this.phone, chapter: o.chapter });
    this.roads = new LandRoads({ world: o.world, group, fn, spec, phone: this.phone, heightKm: (x, y) => this.terrain.heightKm(x, y), drawnKm: (x, y) => this.terrain.drawnHeightKm(x, y), built: () => this.terrain.stats.built });
    setTimeout(() => { if (!this.roads.graph) this.roads.buildGraph(); }, 4000);       // the GPS's road network, in a quiet moment after the start
    this.explore = new LandExplore({ land: this, world: o.world, state: o.state, game: o.game, ctl: o.ctl, place: o.place, lang: o.lang });
    this.landings();
    this.parts = new LandParts({ ...o, land: this, group, fn, spec, worker, phone: this.phone });          // (the better map's own files, docs/design/27: parts.js)
    this.holdS = Number(new URLSearchParams(location.search).get('slowclear')) || 0;
    this.tileKeys = ''; this.townT = 0; this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true;
    o.world.land = this;
    setMapLand(this);              // the pause map and the radar paint the land (src/ui/mapland.js)
  }
  // the two banks of each ferry: walking out from the river's middle each way to dry ground
  landings() {
    for (const f of this.spec.ferries) {
      let best = null;
      for (const r of this.spec.rivers) for (let i = 0; i < r.pts.length - 1; i++) {
        const a = r.pts[i], b = r.pts[i + 1], [d, t] = segDist(f.x, f.y, a[0], a[1], b[0], b[1]);
        if (!best || d < best.d) best = { d, r, x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, tx: b[0] - a[0], ty: b[1] - a[1] };
      }
      if (!best || best.d > 0.6) continue;
      const l = Math.hypot(best.tx, best.ty) || 1, nx = -best.ty / l, ny = best.tx / l;
      f.riverName = best.r.name; f.landings = [];
      for (const sgn of [1, -1]) {
        for (let k = 1; k < 180; k++) {
          const x = best.x + nx * sgn * k * 0.008, y = best.y + ny * sgn * k * 0.008;
          if (this.fn.height(x, y) > 1.6) { f.landings.push({ x, y, nx: -nx * sgn, ny: -ny * sgn }); break; }
        }
      }
    }
  }
  // where the bank really meets the water: on a built tile the shore is not the one of the map data (at the capital the
  // landing lay 40 m from the river, in a meadow: no boat, and no ferryman at the water).  Looked for once the ground is there
  bank(l) {
    if (l.bank) return l.bank;
    const w = this.world, now = performance.now(); if (!w.tileAt(l.x, l.y) || now < (l.bankT || 0)) return l;
    l.bankT = now + 3000;
    for (let d = 0; d < 0.12; d += 0.003) {
      const x = l.x + l.nx * d, y = l.y + l.ny * d, h = w.heightAt(w.toLocal(x, y));
      if (h === null) return l;
      if (h < 0.8) return (l.bank = { x, y, nx: l.nx, ny: l.ny });
    }
    return l;
  }
  // ---------------------------------------------------------------- the hooks of the walking
  heightAt(v) { const km = this.world.toWorldKm(v); return this.terrain.heightKm(km.x, km.y); }
  heightKm(x, y) { return this.terrain.heightKm(x, y); }
  wallAhead(p, dir, dist) { return this.towns.wallAhead(p, dir, dist) || this.parts.wallAhead(p, dir, dist); }
  treeAt(p, pad) { return this.flora.treeAt(p, pad) || this.towns.bump(p, pad) || this.parts.bump(p, pad); }
  route(a, b) { return this.roads.route(a, b); }
  // is a km point in the drawn land (not past its edge)?
  inside(x, y) { return x > DOMAIN.x0 + 0.5 && y > DOMAIN.y0 + 0.5 && x < DOMAIN.x1 - 0.5 && y < DOMAIN.y1 - 0.5; }
  inHeart(x, y) { return x >= HEART.x0 && y >= HEART.y0 && x < HEART.x1 && y < HEART.y1; }

  // ---------------------------------------------------------------- once a frame
  // focus: the scene point the land is made round (the hero; the camera in the high views); cam: the camera
  update(dt, focus, cam, viewDist) {
    this.tiles();
    const km = this.world.toWorldKm(focus);
    this.terrain.update(km, cam.position, viewDist);
    this.flora.update(focus);
    if (cam && !this.o.state.fast) this.flora.hideNear(this.o.state.pos, cam.position);
    this.cover.update(this.o.state.pos);
    this.townT -= dt; if (this.townT <= 0) { this.townT = 0.25; this.towns.update(km); }
    this.roads.update(km);
    const hk = this.world.toWorldKm(this.o.state.pos);
    this.explore.update(dt, hk, this.o.state.pos.y);
    this.parts.update(dt, km, hk, focus, cam, viewDist);
  }
  // the built tiles that came in (or went): their edges sampled, the land next to them made again to meet them
  tiles() {
    const keys = [...this.world.tiles.keys()].sort().join();
    if (keys === this.tileKeys) return;
    const had = new Set(this.tileKeys ? this.tileKeys.split(',') : []); this.tileKeys = keys;
    const list = [];
    for (const [id, e] of this.world.tiles) {
      if (had.has(id)) { had.delete(id); continue; }
      e.inAt = this.gt || 0; this.clearing = Promise.all([this.clearing, this.clearTile(e).finally(() => { e.cleared = true; })]).catch((x) => console.warn('land clear', x));
      const edges = this.edgesOf(e); if (!edges) continue;
      this.fn.setTile(id, e.tile.x, e.tile.y, edges.h, null);
      list.push({ id, x: e.tile.x, y: e.tile.y, edges: edges.h, cols: null });
      this.terrain.dirtyNear(e.tile.x, e.tile.y);
      // the colours along its edges as its ground is drawn (edge_colour.js); a plain tile's from its _ground.bin grid (sRGB)
      this.edgeColours(e).then((C) => {
        if (!C || this.world.tiles.get(id) !== e) return;
        this.fn.setTile(id, e.tile.x, e.tile.y, edges.h, C); this.worker.tiles([{ id, x: e.tile.x, y: e.tile.y, edges: edges.h, cols: C }]);
        this.terrain.dirtyNear(e.tile.x, e.tile.y);
      });
    }
    for (const id of had) { this.fn.setTile(id, 0, 0, null); list.push({ id, x: 0, y: 0, edges: null }); }
    this.worker.tiles(list);
    this.roads.tilesChanged();
    this.flora.at = null; this.flora.farAt = null;          // (no trees of the land on a tile now in)
  }
  // A built tile's houses, yards and trees taken off the ground a story place needs open (regions.json POIs with
  // clear_radius_m: the arena of the display of arms, the Indra pole ground), when the tile was built before that
  // was asked of the tile builder (pipeline/tile_build.py keeps such ground free when a tile is built again).
  // The work is done in pieces between frames (a town tile took 1 s in one frame), the collider's search tree in the
  // worker; what stands there is out of the picture and out of the way a moment after the tile is in.
  // the circles of open ground round one of them (km, metres), and: does this spot of a tile lie in one whose houses are
  // still being taken off?  (Asked in that moment, a place was moved for a house that is gone a second later, and stayed
  // there: the stable master and the cars stood in the stalls, and nobody could get to him)
  openCircles() { return this.circles || (this.circles = [...this.spec.pois.filter((p) => p.clear > 0).map((p) => [p.x, p.y, p.clear]), ...this.spec.spots.filter((q) => q[4] > 0).map((q) => [q[0], q[1], q[4]])]); }
  // (true until their walls are gone, however long it takes: nothing is ever stood between the old houses, in a yard of theirs
  // that has no way out for a man or for his team; after LATE_S the walls go before everything else)
  beingCleared(km, more = 0) { const e = this.world.tileAt(km.x, km.y); return !!e && !e.cleared && this.openCircles().some(([x, y, r]) => Math.hypot(km.x - x, km.y - y) * 1000 < r + more); }
  // How much of that work is done between two frames: 6 ms; more when more of the game goes by in a frame (a slow phone, the
  // tests' player: the same rule for all, 200 ms of work for a second of the game); and most while the screen is dark or loads.
  gameTime(dt) { this.gt = (this.gt || 0) + dt; }
  hurry() { this.hurryAt = performance.now(); }
  share(since) { return performance.now() - (this.hurryAt ?? -1e9) < 300 ? 60 : Math.max(6, Math.min(400, ((this.gt || 0) - since) * 200)); }
  async clearTile(e) {
    const t = e.tile, near = (x, y) => x > t.x - 0.1 && x < t.x + 1.1 && y > t.y - 0.1 && y < t.y + 1.1;
    // LATE_S after the tile came in the walls go at once, whatever the phone does: no more small pieces, the frames are long for
    // a moment.  The drawn houses follow in their own time; until then he may walk through them, and nobody is locked in
    const late = () => (this.gt || 0) - e.inAt >= LATE_S; while (this.holdS && !late()) await nextFrame();          // (holdS: only for the test of a slow phone: ?slowclear=600, test_clearing.mjs)
    const circles = this.openCircles()
      .filter(([x, y]) => near(x, y)).map(([x, y, r]) => [(x - t.x) * 1000, (y - t.y) * 1000, r]);
    if (!circles.length) return 0;
    const inside = (x, y) => circles.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 < r * r);
    const KEEP = /^(road|street|river|water|moat)/;
    e.group.updateMatrixWorld(true);
    const inv = e.group.matrixWorld.clone().invert(), m = new THREE.Matrix4(), skip = new Set();
    if (e.dressed && e.dressed.root) e.dressed.root.traverse((o) => skip.add(o));
    if (e.trees) e.trees.traverse((o) => skip.add(o));
    let dropped = 0;
    // its trees there: moved far off (not drawn, not in the way)
    for (const tr of (e.place && e.place.trees) || []) if (inside(tr.pos[0], tr.pos[1])) { tr.pos = [-99999, -99999]; dropped++; }
    this.world.nearAt = null;
    const list = [];
    e.group.traverse((o) => {
      if (!o.isMesh || skip.has(o) || o.userData.one === true || o.userData.isGround || (o.parent && o.parent.name === 'ground_layers')) return;
      if (o.name !== 'collider' && KEEP.test((o.material && o.material.name) || '')) return;
      if (o.geometry.attributes.position) list.push(o);
    });
    let t0 = performance.now(), own = null, from = null, mine = 6;
    // (steps: how long the work took at a time, over its share, and until the ground was open; test_whole_houses.mjs)
    const steps = (e.clearSteps = { n: 0, most: 0, over: 0, tree: 0, open: 0 }), t1 = performance.now(), done = () => { const d = performance.now() - t0; steps.n++; steps.most = Math.max(steps.most, d); steps.over = Math.max(steps.over, d - mine); span('land_clear', d); };
    const brk = async () => { if (performance.now() - t0 < mine) return; done(); const g0 = this.gt || 0; await nextFrame(); mine = late() && !e.cleared ? 400 : this.share(g0); t0 = performance.now(); };
    // which houses go, whole ones: decided once, on the collider, and carried to the drawn meshes by their corners' numbers
    // (open_ground.js); gone[corner of the collider]: 0 stays, 1 goes, 2 cut by the circle, triangle by triangle
    const col = e.collider && e.collider.userData.meshes ? e.collider : null, of = new Map(); let gone = null, yards = null;
    if (col) {
      const meshes = col.userData.meshes, P = col.geometry.attributes.position; for (const q of meshes) of.set(q.of, q.at);
      const part = await nearPart(P.array, col.geometry.index.array, meshes.map((q) => q.at), meshes.map((q) => q.flat), circles, brk), { vs, ...send } = part;
      const all = e.place && e.place.life, near = await yardsNear(all || [], circles, brk); mine = 0; await brk(); const job = this.worker.run({ type: 'houses', part: send, circles, yards: near.at }); done(); const r = await job; if (r.yards) yards = () => { if (e.place.life === all) e.place.life = yardsLeft(all, near.n, r.yards); else console.warn('land clear: the placements changed meanwhile'); }; t0 = performance.now();
      gone = new Uint8Array(P.count); for (let i = 0; i < vs.length; i++) { if (i % 6000 === 5999) await brk(); gone[vs[i]] = r.gone[i]; }
      await brk();
    }
    // (the walls first: from then on the ground is open for all who ask; the drawn houses follow)
    const wall = (o) => o.name === 'collider', walls = list.filter(wall); e._mgrid = null;
    for (const o of walls.concat(list.filter((o) => !wall(o)).sort((a, b) => (a.geometry.attributes.position === b.geometry.attributes.position ? 0 : a.geometry.attributes.position.count - b.geometry.attributes.position.count)))) {
      if (!wall(o) && !e.cleared) { e.cleared = true; steps.open = performance.now() - t1; steps.openS = (this.gt || 0) - e.inAt; this.world.nearAt = null; if (yards) { yards(); e._hearths = null; }
        if (this.holdS) { done(); while ((this.gt || 0) - e.inAt < this.holdS) await nextFrame(); t0 = performance.now(); } }
      const g = o.geometry, pos = g.attributes.position, n = g.index ? g.index.count : pos.count, ia = g.index ? g.index.array : null, at = o === col ? 0 : of.get(pos);
      // its corners on the map: the collider's own numbers; of what is not in it (a yard, whole or not at all) anew each
      // time, for the map's middle may move between two frames
      const C = at === undefined ? null : col.geometry.attributes.position.array;
      if (!C && from !== (pos.uuid || pos)) {
        m.multiplyMatrices(inv.copy(e.group.matrixWorld).invert(), o.matrixWorld); const el = m.elements;
        const p = positions(g); own = new Float32Array(pos.count * 2); from = pos.uuid || pos;
        for (let i = 0, j = 0; i < p.length; i += 3, j += 2) { own[j] = el[0] * p[i] + el[4] * p[i + 1] + el[8] * p[i + 2] + el[12]; own[j + 1] = -(el[2] * p[i] + el[6] * p[i + 1] + el[10] * p[i + 2] + el[14]); }
        await brk();
      }
      const floors = C ? null : floorsOut(own, ia, n, circles);
      const cut = C ? (a, b, c) => { const f = gone[at + a]; if (f < 2) return f === 1; a = (at + a) * 3; b = (at + b) * 3; c = (at + c) * 3; return inside((C[a] + C[b] + C[c]) / 3, -(C[a + 2] + C[b + 2] + C[c + 2]) / 3); }
        : (a, b, c, k) => floors[k / 3] === 1;
      // a drawn mesh: its triangles there are folded to a point, in place (the lists of its pieces stay as they are);
      // the collider: without them, or a ray through the point would hit
      const inPlace = !wall(o) && ia, keep = inPlace ? null : new Uint32Array(n); let kn = 0, cutN = 0;
      for (let k = 0; k < n; k += 3) {
        if (k % 9000 === 8997) await brk();
        const a = ia ? ia[k] : k, b = ia ? ia[k + 1] : k + 1, c = ia ? ia[k + 2] : k + 2;
        if (cut(a, b, c, k)) { cutN++; if (inPlace) ia[k + 1] = ia[k + 2] = a; continue; }
        if (keep) { keep[kn++] = a; keep[kn++] = b; keep[kn++] = c; }
      }
      dropped += cutN; if (inPlace && cutN) g.index.needsUpdate = true;
      await brk();
      if (inPlace || !cutN) continue;
      mine = 0; await brk(); const left = keep.slice(0, kn), index = new THREE.BufferAttribute(pos.count > 65535 ? left : new Uint16Array(left), 1);
      if (!wall(o) || !g.boundsTree) { g.setIndex(index); continue; }
      // the collider: a new shape with its own tree; the old one holds until that is ready
      const ng = new THREE.BufferGeometry(); ng.setAttribute('position', pos); ng.setIndex(index);
      done(); t0 = performance.now(); const tree = buildBvh(ng); steps.tree = performance.now() - t0; await tree; o.geometry = ng;
      // (the old one is emptied: whoever still points at it asks the collider again before he uses it, and it held 12 MB of a town until then)
      g.boundsTree = null; g.index = null; for (const f of this.world.leaving) f(e); t0 = performance.now();
    }
    done();
    this.world.nearAt = null;
    this.cleared = (this.cleared || 0) + dropped;
    return dropped;
  }
  // a tile's ground along its four edges every 10 m (heights, and colours where its ground has them)
  edgesOf(e) {
    const g = e.ground; if (!g) return null;
    e.group.updateMatrixWorld(true);
    const n = 101, H = { S: new Float32Array(n), N: new Float32Array(n), W: new Float32Array(n), E: new Float32Array(n) };
    const C = null;
    const ox = e.group.position.x, oz = e.group.position.z, down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
    const at = { S: (u) => [u, 0.4], N: (u) => [u, 999.6], W: (u) => [0.4, u], E: (u) => [999.6, u] };
    for (const side of ['S', 'N', 'W', 'E']) for (let i = 0; i < n; i++) {
      const [ex, ny] = at[side](Math.min(999.6, Math.max(0.4, i * 10)));
      from.set(ox + ex, 500, oz - ny); this.ray.set(from, down); this.ray.far = 700;
      const hit = this.ray.intersectObject(g, false)[0];
      H[side][i] = hit ? hit.point.y : 3.7;
    }
    return { h: H, c: C };
  }
  async edgeColours(e) {
    const t = e.tile, seen = layerEdges(e.group); if (seen) return seen; if (!t.ground || !t.grid_n) return null;
    const buf = await fetch(this.o.base + t.ground).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    if (!buf) return null;
    const b = new Uint8Array(buf), n = t.grid_n; if (b.length < n * n * 3) return null;
    const L = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const C = { S: new Float32Array(101 * 3), N: new Float32Array(101 * 3), W: new Float32Array(101 * 3), E: new Float32Array(101 * 3) };
    const at = { S: (u) => [u, 0], N: (u) => [u, n - 1], W: (u) => [0, u], E: (u) => [n - 1, u] };
    for (const side of ['S', 'N', 'W', 'E']) for (let i = 0; i <= 100; i++) {
      const [gi, gj] = at[side](Math.round((i / 100) * (n - 1))), o = (gj * n + gi) * 3;
      for (let q = 0; q < 3; q++) C[side][i * 3 + q] = L(b[o + q]);
    }
    return C;
  }
  // resolves when the ground round a km point is in (the loading screen waits for the start)
  async ready(km, ms = 20000) {
    const t0 = performance.now();
    const want = () => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = Math.floor(km.x) + dx, y = Math.floor(km.y) + dy; if (this.world.tileAt(x + 0.5, y + 0.5)) continue; const c = this.terrain.chunks.get(x + ',' + y); if (!c || !c.mesh || (!dx && !dy && c.segs !== c.want)) return false; } return true; };          // (his own square in its fine form: the coarse one put a bank under water)
    const clear = () => { const e = this.world.tileAt(km.x, km.y); return !e || e.cleared || performance.now() - t0 > Math.min(ms, 4000) || !this.openCircles().some(([x, y, r]) => Math.hypot(km.x - x, km.y - y) * 1000 < r + 60); };
    while (!(want() && clear()) && performance.now() - t0 < ms) { this.hurry(); this.terrain.update(km, this.world.toLocal(km.x, km.y), Infinity); await new Promise((r) => setTimeout(r, 30)); }
  }
  testApi() {
    return {
      terrain: () => this.terrain.testApi(), towns: () => this.towns.testApi(), flora: () => ({ ...this.flora.counts, chunks: this.flora.chunks.size }), cover: () => ({ ...this.cover.counts }),
      roads: () => ({ tris: this.roads.tris || 0, nodes: this.roads.graph ? this.roads.graph.nodes.length : 0 }), explore: () => this.explore.testApi(), cleared: () => this.cleared || 0, parts: () => this.parts.testApi(),
      walledTowns: () => this.spec.settlements.filter((s) => s.walled && !this.world.tileAt(s.x, s.y) && !this.towns.builtSquare(s.x, s.y)).map((s) => ({ id: s.id, x: s.x, y: s.y, S: s.wallS })),
      spec: () => ({ rivers: this.spec.rivers.length, roads: this.spec.roads.length, settlements: this.spec.settlements.length, named: this.spec.settlements.filter((s) => s.name).length, fords: this.spec.fords.length, ferries: this.spec.ferries.length, domain: DOMAIN, initMs: this.initMs }),
      height: (x, y) => this.fn.height(x, y), heightKm: (x, y) => this.terrain.heightKm(x, y),
      place: (id) => { const s = this.spec.settlements.find((q) => q.id === id); return s ? { id: s.id, name: s.name, kind: s.kind, x: s.x, y: s.y, size: s.size, walled: !!s.walled, wallS: s.wallS, h: s.h } : null; },
      ferries: () => this.spec.ferries.map((f) => ({ x: f.x, y: f.y, river: f.riverName, landings: f.landings, shore: (f.landings || []).map((l) => { const b = this.bank(l); return { x: b.x, y: b.y, nx: b.nx, ny: b.ny, moved: b !== l }; }) })),
      fords: () => this.spec.fords.map((f) => ({ x: f.x, y: f.y, river: f.river, w: f.w })),
      route: (a, b) => this.roads.route(a, b),
      travel: (id) => { const s = this.spec.settlements.find((q) => q.id === id); const km = this.world.toWorldKm(this.o.state.pos); return s ? this.explore.travel(s, km) : null; },
      reveal: (x, y, r) => this.explore.reveal(x, y, r),
      ready: (x, y) => this.ready({ x, y }),
      // the land's own draws now (chunks, far mesh, water, roads, trees, towns) and its triangles
      draws: () => {
        let n = 0, tris = 0; this.terrain.group.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && o.visible && (!o.isInstancedMesh || o.count > 0)) { let p = o, vis = true; while (p) { if (!p.visible) { vis = false; break; } p = p.parent; } if (!vis) return; n++; const ic = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; tris += (ic / 3) * (o.isInstancedMesh ? o.count : 1); } });
        return { draws: n, tris: Math.round(tris) };
      },
      // the pause map (open): its view; a tap on a km point; the card's buttons
      mapView: (x, y, s) => { const m = mapLand(), pm = m && m.pm; if (!pm) return null; if (s) { pm.view.x = x; pm.view.y = y; pm.view.s = s; pm.clamp(); pm.draw(); } return { ...pm.view, painted: !!m.pics }; },
      mapTap: (x, y) => { const pm = mapLand() && mapLand().pm; if (!pm) return null; const [px, py] = pm.toScreen(x, y); pm.click(px, py); return pm.cardEl ? pm.cardEl.innerText : null; },
      mapPainted: () => !!(mapLand() && mapLand().pics && mapLand().pics.heart),
    };
  }
}
