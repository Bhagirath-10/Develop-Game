// The school of arms of Drona (chapter 1) dressed as a working training ground: archery lanes with straw butts, a
// packed clay wrestling ring with straw dummies and weapon racks, rope-and-post fences, a well, thatched sheds and huts
// at the edges, a banyan with a raised platform where the teacher sits, a peepal, date palms and shade trees, and worn
// footpaths, damp and bare patches painted on the ground.
//
// The layout is given in metres east and north of the school's POI (as game/world/locations.json does), and every
// piece is checked against the mission ground before it is put down: the places of game/world/locations.json that
// hang on the POI (with room round each), the walks between them (from the start, the POI, the armoury and the range
// to every place), the shooting lane from the range to the target tree (the bird test), the walker's people at the
// start, the town's houses and the props and trees the tile already has.  A piece that does not fit is left out
// (listed in skipped).  Nothing here is in the tile collider, so the mission's line of sight and its places do not
// change; huts, the well, dummies and the big trees are solid to walk into (solids, used with the tree trunks).
//
// Props of the village library (weapon racks, straw butts, pots, charpai ...) are added to the tile's life list and
// drawn by NearProps; extra trees of the tree library are added to the tile's trees; the hand-made pieces (src/render/kit.js)
// are merged into a few meshes per material.
import { RQ } from './render/quality.js';
import * as THREE from 'three';
import { Bins, kitMaterials, rng, shed, roundHut, well, dummy, ropeFence, banyan, peepal, datePalm, bush } from './render/kit.js';
import { setGroundPaint } from './render/terrain.js';

const POI_ID = 'school_of_arms';
const HUBS = ['@start', '@poi', 'loc_school_armoury', 'loc_school_range'];

// what stands where (east, north of the POI); face: the point the front looks at
const LAYOUT = [
  // the wrestling ring and the straw dummies round it
  { kind: 'ring', at: [-82, 40], r: 7.5 },
  ...[[-71, 47], [-70.5, 33.5], [-93, 47.5], [-94, 32.5], [-82, 52], [-60, -44], [-56, -46.5], [-52, -44]].map((at, i) => ({ kind: 'dummy', at, seed: 40 + i })),
  { kind: 'prop', id: 'weapon_rack', at: [-66, 40.5], face: [-82, 40] },
  { kind: 'prop', id: 'weapon_rack', at: [-97, 40], face: [-82, 40] },
  // archery: a lane to the north and one to the south of the mission's range, butts facing the shooting stance
  ...[[-104, 14], [-109, 18.5], [-114, 12.5]].map((at) => ({ kind: 'prop', id: 'archery_target', at, face: [-84, 15] })),
  ...[[-106, -44], [-112, -48.5], [-120, -43]].map((at) => ({ kind: 'prop', id: 'archery_target', at, face: [-82, -45] })),
  { kind: 'prop', id: 'weapon_rack', at: [-78, -33.5], face: [-78, -20] },
  { kind: 'prop', id: 'weapon_rack', at: [-80, -52], face: [-82, -45] },
  { kind: 'prop', id: 'water_pot', at: [-84, -31.5] }, { kind: 'prop', id: 'water_pot', at: [-83.4, -32.1] },
  { kind: 'fence', pts: [[-140, -33], [-110, -33.5], [-82, -33]] },
  { kind: 'fence', pts: [[-140, 3], [-118, 3.5], [-100, 3]] },
  { kind: 'fence', pts: [[-140, -57], [-104, -57.5], [-76, -57]] },
  // the well, its pots and the peepal beside it
  { kind: 'well', at: [-38, -42], rot: 0.5 },
  { kind: 'prop', id: 'water_pot', at: [-35.4, -44.6] }, { kind: 'prop', id: 'water_pot', at: [-36.1, -45.3] },
  { kind: 'prop', id: 'pot_group', at: [-41.6, -44.8], face: [-38, -42] }, { kind: 'prop', id: 'storage_jar', at: [-41, -38.8] },
  { kind: 'peepal', at: [-60, -64], r: 8, h: 16, seed: 21 },
  // the banyan where the teacher sits: a raised platform round the trunk, a charpai and stools in its shade
  { kind: 'banyan', at: [-46, 40], r: 13, seed: 12 },
  { kind: 'prop', id: 'tree_platform', at: [-46, 40], room: 2.2 },
  { kind: 'prop', id: 'charpai', at: [-38.5, 36.5], face: [-46, 40] }, { kind: 'prop', id: 'stool', at: [-40.5, 43.5] },
  { kind: 'prop', id: 'stool', at: [-42, 46] }, { kind: 'prop', id: 'water_pot', at: [-43.4, 35.4] },
  // the armoury shed and its store hut
  { kind: 'shed', at: [40, 31], w: 8, d: 4.5, face: [26, 16], seed: 2 },
  { kind: 'hut', at: [51, 18], r: 2.6, face: [26, 16], seed: 3 },
  { kind: 'prop', id: 'weapon_rack', at: [36, 25], face: [26, 16] }, { kind: 'prop', id: 'weapon_rack', at: [44.5, 27], face: [30, 16] },
  { kind: 'prop', id: 'storage_jar', at: [47.5, 22] }, { kind: 'prop', id: 'sacks', at: [46, 35.5], face: [40, 31] },
  // the kitchen: a round hut, a walled hut, the hearth, firewood and pots
  { kind: 'hut', at: [-27, 49.5], r: 2.8, face: [-22, 36], seed: 4 },
  { kind: 'shed', at: [-12, 54], w: 6, d: 4, walls: true, face: [-22, 36], seed: 5 },
  { kind: 'prop', id: 'hearth', at: [-17, 44], face: [-22, 36] }, { kind: 'prop', id: 'firewood_stack', at: [-31.5, 44] },
  { kind: 'prop', id: 'pot_group', at: [-21, 45.8], face: [-22, 36] }, { kind: 'prop', id: 'water_pot', at: [-19.4, 46.6] },
  { kind: 'prop', id: 'grain_basket', at: [-15, 47.5] }, { kind: 'prop', id: 'storage_jar', at: [-8.6, 50.6] },
  // the teacher's house and huts of the school on the north edge
  { kind: 'shed', at: [-44, 69], w: 7, d: 5, walls: true, face: [-46, 40], seed: 6 },
  { kind: 'hut', at: [-63, 64], r: 2.4, face: [-60, 40], seed: 7 },
  { kind: 'hut', at: [8, 66], r: 2.6, face: [0, 30], seed: 8 }, { kind: 'hut', at: [18, 71], r: 2.4, face: [0, 30], seed: 9 },
  { kind: 'shed', at: [31, 63], w: 7, d: 4, face: [10, 30], seed: 10 },
  { kind: 'prop', id: 'straw_heap', at: [42, 61] }, { kind: 'prop', id: 'charpai', at: [13, 61], face: [0, 30] },
  { kind: 'prop', id: 'water_pot', at: [5.5, 62] },
  // the kennels: a low open shed and a trough
  { kind: 'shed', at: [45, -42], w: 6.5, d: 3.6, h: 1.8, face: [30, -32], seed: 11 },
  { kind: 'prop', id: 'water_trough', at: [38, -40.5], face: [30, -32] },
  // a shade shelter for the teachers beside the range
  { kind: 'shed', at: [-66, 14], w: 6, d: 4, face: [-90, -20], seed: 12 },
  { kind: 'prop', id: 'charpai', at: [-66.5, 14.5], face: [-90, -20] }, { kind: 'prop', id: 'water_pot', at: [-63, 12] },
  // fodder shed and straw to the south
  { kind: 'shed', at: [-8, -70], w: 7, d: 4, face: [-8, -40], seed: 13 },
  { kind: 'prop', id: 'straw_heap', at: [4.5, -72] }, { kind: 'prop', id: 'straw_heap', at: [-21, -74] },
  { kind: 'prop', id: 'fodder_trough', at: [-8, -64.5], face: [-8, -40] },
  // wild date palms by the well, toward the town and behind the huts
  ...[[-28, -58, 9], [-31.5, -62, 11], [-24.5, -63.5, 8], [88, -18, 10], [93, -12.5, 12], [96, 22, 9], [102, 27, 11], [-3, 78, 10], [3, 81, 12], [-100, -78, 10], [-95, -83, 12]]
    .map(([e, n, h], i) => ({ kind: 'palm', at: [e, n], h, seed: 60 + i })),
];

// footpaths (worn earth) between the places, as lines of points
export const PATHS = [
  { w: 2.2, pts: [[-20, -20], [-9, -3], [0, 12], [14, 15.5], [26, 16]] },
  { w: 2.0, pts: [[26, 16], [0, 4], [-30, -6], [-60, -15], [-87, -20]] },
  { w: 3.2, a: 0.5, pts: [[-90, -20], [-128, -21], [-165, -20]] },
  { w: 1.6, pts: [[-22, 36], [-10, 22], [0, 12]] },
  { w: 1.6, pts: [[30, -32], [5, -26], [-20, -20]] },
  { w: 1.5, pts: [[-38, -42], [-30, -30], [-20, -20]] },
  { w: 1.5, pts: [[-46, 40], [-25, 26], [0, 12]] },
  { w: 1.4, pts: [[-82, 40], [-62, 40], [-50, 40]] },
  { w: 2.4, pts: [[26, 16], [70, 10], [110, 4], [160, 0], [200, -2]] },
  { w: 1.5, pts: [[0, 12], [6, 40], [9, 63]] },
  { w: 1.3, pts: [[-46, 40], [-45, 54], [-44, 65]] },
  { w: 1.5, pts: [[-20, -20], [-12, -45], [-8, -66]] },
  { w: 1.3, pts: [[-84, 15], [-70, 14], [-46, 40]] },
  { w: 1.3, pts: [[-82, -45], [-60, -40], [-38, -42]] },
  { w: 1.8, pts: [[-20, -20], [-60, -70], [-120, -120], [-160, -170]] },
];
// worn, damp and bare patches: [east, north, radius east, radius north, r worn, g damp]
const PATCHES = [
  [0, 10, 16, 12, 0.35, 0], [-90, -20, 6, 8, 0.75, 0], [-82, -45, 4, 6, 0.6, 0], [-84, 15, 4, 5, 0.6, 0], [26, 16, 7, 6, 0.6, 0],
  [-38, -42, 5, 5, 0.5, 0.75], [-46, 40, 9, 9, 0.35, 0.22], [-20, 45, 7, 5, 0.55, 0.15], [-19.5, 46.6, 1.8, 1.6, 0, 0.6],
  [40, 31, 6, 4.5, 0.5, 0], [-66, 14, 5, 4, 0.45, 0], [-8, -66, 6, 4, 0.5, 0.3], [45, -40, 5, 4, 0.5, 0.2], [-20, -20, 6, 6, 0.35, 0],
  [-105, -20, 4, 6, 0.4, 0], [-44, 64, 6, 5, 0.45, 0], [12, 66, 9, 6, 0.4, 0],
];

const SMALL = /^dress_(straw|plinth|timber|dark|stone|clay|rope|water|palmbark|cloth)$/;
export class SchoolDressing {
  constructor(manifest, base) {
    this.m = manifest; this.base = base;
    this.poi = (manifest.pois || []).find((p) => p.id === POI_ID) || null;
    this.skipped = []; this.counts = {};
    this.ready = this.poi ? fetch(base + 'game/world/locations.json').then((r) => (r.ok ? r.json() : null)).then((d) => { this.locs = d; }).catch(() => { this.locs = null; }) : Promise.resolve();
  }
  covers(tile) { const p = this.poi; return !!p && p.pos_km[0] >= tile.x && p.pos_km[0] < tile.x + 1 && p.pos_km[1] >= tile.y && p.pos_km[1] < tile.y + 1; }

  // place: the tile's placements (trees and life are added to it); ground: the ground mesh; group: the tile's group.
  // Returns the dressing (meshes added to group, solids, blockers for the camera) or null.
  dress(tile, place, ground, group, opts) { const s = this.dressSteps(tile, place, ground, group, opts); let r; do r = s.next(); while (!r.done); return r.value; }
  // (a piece at a time: world.js finishTile lets the page draw between them)
  * dressSteps(tile, place, ground, group, opts) {
    if (new URLSearchParams(location.search).get('dress') === '0') return null;   // ?dress=0: the bare ground
    if (!this.covers(tile) || place.dressed) return null;
    place.dressed = true;
    const P = [(this.poi.pos_km[0] - tile.x) * 1000, (this.poi.pos_km[1] - tile.y) * 1000];      // POI, tile metres
    const T = (e, n) => [P[0] + e, P[1] + n];                                                     // POI-relative -> tile
    const hgt = heightGrid(tile, ground);
    const Hy = (x, y) => hgt(x, y) ?? 4;
    const keep = this.keepOuts(tile, P);
    const blocks = (place.buildings || []).filter((b) => b.box).map((b) => [Math.min(b.box[0], b.box[2]), Math.min(b.box[1], b.box[3]), Math.max(b.box[0], b.box[2]), Math.max(b.box[1], b.box[3])]);
    const taken = [];                 // circles already used: [x, y, r]
    for (const l of place.life || []) taken.push([l.pos[0], l.pos[1], 1.2]);
    for (const t of place.trees || []) taken.push([t.pos[0], t.pos[1], 2.5]);
    // a piece of radius r at tile point (x, y): out of the mission ground, the houses, and clear of what is there
    const fits = (x, y, r, why) => {
      for (const k of keep) if (k.d(x, y) < k.r + r) { this.skipped.push(`${why}: ${k.name}`); return false; }
      for (const b of blocks) if (x > b[0] - r - 3 && x < b[2] + r + 3 && y > b[1] - r - 3 && y < b[3] + r + 3) { this.skipped.push(`${why}: house`); return false; }
      for (const c of taken) if ((c[0] - x) ** 2 + (c[1] - y) ** 2 < (c[2] + r) ** 2) { this.skipped.push(`${why}: taken`); return false; }
      if (hgt(x, y) === null) { this.skipped.push(`${why}: off the tile`); return false; }
      return true;
    };
    const faceRot = (x, y, f) => (f ? Math.atan2(f[0] - x, -(f[1] - y)) : 0);          // rot whose front looks at f
    const bins = new Bins(); const mats = kitMaterials(this.base, this.m);
    const solids = []; const life = place.life || (place.life = []);
    const three = (x, y, z) => new THREE.Vector3(x, z, -y);                             // tile metres -> tile group
    const addSolids = (list) => { for (const s of list) solids.push({ x: s.p.x, y: -s.p.z, r: s.r }); };
    const count = (k) => { this.counts[k] = (this.counts[k] || 0) + 1; };
    const extraTrees = [];            // big hand-made trees: leaves fall under them (ground life)
    const fences = [];                // the rope fences (tile metres x, y, ground z): low walls the hero vaults (src/game/player/moves.js)
    const spots = [];                 // where the townsfolk go (src/game/townlife.js): the well, the doors of the huts and sheds

    for (const it of LAYOUT) {
      yield; if (it.kind === 'fence') {
        const pts = it.pts.map(([e, n]) => T(e, n));
        // a fence goes in pieces: only the stretches that fit
        let run = [];
        const flush = () => { if (run.length > 1) { ropeFence(bins, run.map(([x, y]) => three(x, y, Hy(x, y))), run.length * 7 + Math.round(run[0][0])); count('fence'); fences.push(run.map(([x, y]) => [x, y, Hy(x, y)])); } run = []; };
        for (let i = 0; i < pts.length - 1; i++) {
          const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], len = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(len / 3);
          for (let k = 0; k <= n; k++) {
            if (k === 0 && i > 0) continue;
            const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
            if (fits(x, y, 0.2, 'fence')) run.push([x, y]); else flush();
          }
        }
        flush();
        continue;
      }
      const [x, y] = T(it.at[0], it.at[1]);
      const z = Hy(x, y);
      const rot = it.face ? faceRot(x, y, T(it.face[0], it.face[1])) : (it.rot ?? (x * 0.37 + y * 0.11) % (Math.PI * 2));
      const room = { ring: it.r, dummy: 0.5, prop: it.room ?? 0.8, well: 2.4, banyan: 2.5, peepal: 1.5, shed: Math.hypot(it.w || 0, it.d || 0) / 2 + 0.7, hut: (it.r || 2.5) + 0.9, palm: 0.8 }[it.kind];
      if (it.kind === 'ring') {      // only painted on the ground; nothing stands on it
        if (fits(x, y, it.r, 'ring')) { taken.push([x, y, it.r]); count('ring'); }
        continue;
      }
      if (!fits(x, y, room, it.kind + (it.id ? ' ' + it.id : ''))) continue;
      taken.push([x, y, room]); count(it.id || it.kind);
      const o = { x, y: z, z: -y, rot, seed: it.seed || 1 };
      if (it.kind === 'prop') {
        // tree_platform: the banyan's trunk rises through it
        life.push({ id: it.id, type: 'prop', pos: [x, y], z, rot, dress: true });
        if (it.id === 'tree_platform') solids.push({ x, y, r: 2.2 });
        else if (['weapon_rack', 'archery_target', 'well', 'straw_heap', 'water_trough', 'charpai', 'fodder_trough'].includes(it.id)) solids.push({ x, y, r: it.id === 'straw_heap' ? 1.6 : 0.5 });
      } else if (it.kind === 'dummy') addSolids(dummy(bins, o));
      else if (it.kind === 'well') { addSolids(well(bins, o)); spots.push({ kind: 'well', x, y, r: 1.5, id: 'well', pos: [x, y], z, rot }); }   // townsfolk go there (townlife.js); the hero drinks there (acts.js)
      else if (it.kind === 'shed') { addSolids(shed(bins, { ...o, rot: rot + Math.PI, w: it.w, d: it.d, h: it.h, walls: it.walls })); spots.push({ kind: 'door', x: x + Math.sin(rot) * ((it.d || 4) / 2 + 1), y: y - Math.cos(rot) * ((it.d || 4) / 2 + 1), r: 0, face: [x, y] }); }
      else if (it.kind === 'hut') { addSolids(roundHut(bins, { ...o, r: it.r })); spots.push({ kind: 'door', x: x + Math.sin(rot) * ((it.r || 2.5) + 1), y: y - Math.cos(rot) * ((it.r || 2.5) + 1), r: 0, face: [x, y] }); }
      else if (it.kind === 'banyan') { addSolids(banyan(bins, { ...o, r: it.r })); extraTrees.push({ x, y, r: it.r * 0.8 }); }
      else if (it.kind === 'peepal') { addSolids(peepal(bins, { ...o, r: it.r, h: it.h })); extraTrees.push({ x, y, r: it.r * 0.7 }); }
      else if (it.kind === 'palm') addSolids(datePalm(bins, { ...o, h: it.h }));
    }

    // shade trees of the tree library and bushes: groves round the edge of the open ground and toward the town,
    // a few lone trees inside; none on the mission ground.  The trees nearest the start (drawn as the real models,
    // with their shadows, all through the first mission) are the lighter models and fewer; the big full crowns
    // stand farther out.  Bushes are made here (kit.js), far cheaper than the library bush.
    const trees = place.trees || (place.trees = []);
    const R = rng(91); let added = 0, bushes = 0;
    for (let n = -130; n <= 140; n += 11) for (let e = -185; e <= 160; e += 11) {
      if (e === -185) yield;
      const x = P[0] + e + (R() - 0.5) * 9, y = P[1] + n + (R() - 0.5) * 9, d = Math.hypot(e, n * 1.4);
      const grove = valueNoise(x / 38, y / 38, 5);
      const p = d > 95 ? 0.25 + 0.6 * grove : d > 60 ? 0.07 + 0.3 * grove : 0.05;
      const r1 = R(), r2 = R(), r3 = R();
      if (r1 > p) continue;
      const isBush = r2 < (d > 125 ? 0.3 : 0.45);
      if (!fits(x, y, isBush ? 2 : 3.5, 'tree')) continue;
      taken.push([x, y, isBush ? 2 : 3.5]);
      // (none on the trodden ground before the town's houses: a green bush stood alone in the middle of the square)
      if (isBush && blocks.some((b) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3])) < 30)) { bushes++; continue; }
      if (isBush) { addSolids(bush(bins, { x, y: Hy(x, y), z: -y, s: 0.8 + r3 * 0.6, seed: 300 + bushes })); bushes++; continue; }
      const model = (d > 125 ? [0, 1, 1, 3, 3, 4, 0, 1, 3, 2, 5, 6] : [2, 3, 6, 3, 2, 6])[Math.floor(r3 * (d > 125 ? 12 : 6))];
      trees.push({ pos: [x, y], z: Hy(x, y), size: 0.85 + r2 * 0.5, model, rot: r3 * 6.283, dress: true });
      added++;
    }
    this.counts.trees = added; this.counts.bushes = bushes;

    yield; const meshes = bins.meshes(mats, opts.shadows); yield;
    const root = new THREE.Group(); root.name = 'school_dressing';
    for (const m of meshes) root.add(m);
    // (from far off its small things are not seen: jars, ropes, posts, the well's water; the roofs, walls and trees stay: world.js cull)
    for (const m of meshes) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; m.userData.ground = [b.min.x, b.max.x, b.min.z, b.max.z]; m.userData.small = SMALL.test(m.name); m.userData.shade = m.castShadow; }
    group.add(root);
    // the camera keeps out of walls and roofs (solid enough to see through badly)
    const blockers = meshes.filter((m) => ['dress_mud', 'dress_thatch', 'dress_stone'].includes(m.name));
    for (const b of blockers) b.geometry.computeBoundsTree();
    place.dressSolids = (place.dressSolids || []).concat(solids); place.dressTrees = extraTrees; place.dressFences = fences; place.dressSpots = spots;
    yield; yield* this.paint(P, tile);
    return { root, solids, blockers };
  }

  // places of the mission ground (tile metres) and the walks between them
  keepOuts(tile, P) {
    const out = []; const pts = {};
    const toTile = (km) => [(km[0] - tile.x) * 1000, (km[1] - tile.y) * 1000];
    const st = this.m.start; if (st) pts['@start'] = toTile([st.x_km, st.y_km]);
    pts['@poi'] = P;
    const locs = (this.locs && this.locs.locations) || [];
    const byId = new Map(locs.map((l) => [l.id, l]));
    const resolve = (id, depth = 0) => {
      const l = byId.get(id); if (!l || depth > 6) return null;
      const at = typeof l.at === 'string' ? { poi: l.at } : l.at || {};
      let b = null;
      if (at.poi === POI_ID) b = P; else if (at.location) b = resolve(at.location, depth + 1);
      if (!b) return null;
      const o = Array.isArray(l.offset_m) ? l.offset_m : [0, 0];
      return [b[0] + (o[0] || 0), b[1] + (o[1] || 0)];
    };
    const clear = {};
    for (const l of locs) { const p = resolve(l.id); if (p) { pts[l.id] = p; clear[l.id] = l.clear_radius_m || 0; } }
    const circle = (name, c, r) => out.push({ name, r, d: (x, y) => Math.hypot(x - c[0], y - c[1]) });
    const seg = (name, a, b, r) => out.push({ name, r, d: (x, y) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L));
      return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
    } });
    for (const [id, p] of Object.entries(pts)) circle(id, p, Math.max(7, clear[id] || 0));
    // the walker's people stand in groups up to 14 m north of the start
    if (pts['@start']) circle('start groups', [pts['@start'][0], pts['@start'][1] + 7], 12);
    for (const h of HUBS) if (pts[h]) for (const [id, p] of Object.entries(pts)) if (id !== h) seg(`walk ${h} - ${id}`, pts[h], p, 3.5);
    // the shooting lane: from behind the shooting line past the target tree, wide enough for the staged test
    const R = pts.loc_school_range, Tt = pts.loc_school_tree_target;
    if (R && Tt) {
      const d = [Tt[0] - R[0], Tt[1] - R[1]], L = Math.hypot(d[0], d[1]) || 1, u = [d[0] / L, d[1] / L];
      seg('shooting lane', [R[0] - u[0] * 6, R[1] - u[1] * 6], [Tt[0] + u[0] * 6, Tt[1] + u[1] * 6], 10);
    }
    return out;
  }

  // the painted map of worn paths, damp and the clay ring (src/render/terrain.js), also read by the ground life
  // (it is the same each time he comes back into the town, and is kept anyway: painted once.  In steps, by the processor: read back
  // from the graphics chip in one go it held the picture for half a second)
  * paint(P, tile) {
    const S = 400, N = RQ.low ? 512 : 1024, k = N / S, key = [N, tile.x, tile.y, P[0], P[1]].join(' '); if (this.painted === key) return;
    const cv = document.createElement('canvas'); cv.width = cv.height = N; let shapes = 0;
    const g = cv.getContext('2d', { willReadFrequently: true }), rest = (n) => ++shapes % n === 0 && !!g.getImageData(0, 0, 1, 1); g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
    const px = (e, n) => [(e + S / 2) * k, (S / 2 - n) * k];
    const R = rng(33);
    for (const p of PATHS) {
      // a path wanders a little and has soft edges: a few strokes, wide and faint to narrow and strong
      const pts = [];
      for (let i = 0; i < p.pts.length - 1; i++) {
        const [e0, n0] = p.pts[i], [e1, n1] = p.pts[i + 1], len = Math.hypot(e1 - e0, n1 - n0), m = Math.max(1, Math.round(len / 4));
        for (let s = 0; s < m; s++) {
          const t = s / m, w = i === 0 && s === 0 ? 0 : (R() - 0.5) * 1.2;
          pts.push([e0 + (e1 - e0) * t - (n1 - n0) / len * w, n0 + (n1 - n0) * t + (e1 - e0) / len * w]);
        }
      }
      pts.push(p.pts[p.pts.length - 1]);
      const a = p.a ?? 1;
      for (const [wk, al] of [[2.4, 0.12], [1.6, 0.2], [1.0, 0.32], [0.55, 0.3]]) {
        g.strokeStyle = `rgba(255,0,0,${al * a})`; g.lineWidth = p.w * wk * k;
        g.beginPath(); pts.forEach(([e, n], i) => { const [x, y] = px(e, n); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
        if (rest(8)) yield;
      }
    }
    const blob = (e, n, re, rn, rgb, a) => {
      const [x, y] = px(e, n); g.save(); g.translate(x, y); g.scale(1, rn / re);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, re * k);
      gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.55, `rgba(${rgb},${a * 0.7})`); gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, re * k, 0, Math.PI * 2); g.fill(); g.restore();
    };
    for (const [e, n, re, rn, wr, dm] of PATCHES) { if (wr) blob(e, n, re, rn, '255,0,0', wr); if (dm) blob(e, n, re, rn, '0,255,0', dm); if (rest(8)) yield; }
    // scuffs over the yard
    for (let i = 0; i < 40; i++) { const e = (R() - 0.5) * 110, n = (R() - 0.5) * 80 + 5; blob(e, n, 1.5 + R() * 4, 1 + R() * 3, '255,0,0', 0.08 + R() * 0.16); if (rest(12)) yield; }
    // the ring: packed clay, a trodden rim
    const ring = LAYOUT.find((l) => l.kind === 'ring');
    if (ring) {
      const [x, y] = px(ring.at[0], ring.at[1]);
      g.fillStyle = 'rgba(0,0,255,0.85)'; g.beginPath(); g.arc(x, y, ring.r * k, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(0,0,255,0.35)'; g.lineWidth = 1.2 * k; g.beginPath(); g.arc(x, y, (ring.r + 0.4) * k, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255,0,0,0.5)'; g.lineWidth = 1.6 * k; g.beginPath(); g.arc(x, y, (ring.r + 1.3) * k, 0, Math.PI * 2); g.stroke();
    }
    const east0 = tile.x * 1000 + P[0] - S / 2, north0 = tile.y * 1000 + P[1] - S / 2;
    yield; setGroundPaint(cv, [east0, north0, S, S]);
    const img = g.getImageData(0, 0, N, N).data; this.painted = key;
    // absolute metres east, north -> [worn, damp, clay] 0..1, or null outside
    this.paintAt = (e, n) => {
      const u = (e - east0) / S, v = (n - north0) / S;
      if (u <= 0 || v <= 0 || u >= 1 || v >= 1) return null;
      const o = (Math.floor((1 - v) * N) * N + Math.floor(u * N)) * 4;
      return [img[o] / 255, img[o + 1] / 255, img[o + 2] / 255];
    };
  }
}

// ground height (m) at tile metres east / north from the terrain grid, or null off the tile
function heightGrid(tile, ground) {
  const n = tile.grid_n, step = tile.grid_m, H = new Float32Array(n * n).fill(NaN);
  const gp = ground.geometry.attributes.position;
  for (let k = 0; k < gp.count; k++) {
    const i = Math.round(gp.getX(k) / step), j = Math.round(-gp.getZ(k) / step);
    if (i >= 0 && j >= 0 && i < n && j < n) H[j * n + i] = gp.getY(k);
  }
  return (x, y) => {
    if (x < 0 || y < 0 || x > (n - 1) * step || y > (n - 1) * step) return null;
    const fx = Math.min(n - 1.001, x / step), fy = Math.min(n - 1.001, y / step), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const h = (a, b) => H[b * n + a];
    const r = (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
    return Number.isNaN(r) ? null : r;
  };
}

function valueNoise(x, y, k) {
  const h = (i, j) => { let s = (i * 374761393 + j * 668265263 + k * 1442695041) | 0; s = Math.imul(s ^ (s >>> 13), 1274126177); return ((s ^ (s >>> 16)) >>> 0) / 4294967296; };
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv;
}
