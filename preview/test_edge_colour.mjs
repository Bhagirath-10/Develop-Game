// The colour the open land takes along a built tile's edges (src/land/edge_colour.js) is the one its ground is drawn in: the
// photo layers over each other, the grass's picture half see-through.  Made-up layers.      node preview/test_edge_colour.mjs
import * as THREE from 'three';
import { layerEdges, sameBed } from './src/land/edge_colour.js';
import { buildChunk } from './src/land/build.js';
import { BED, WATER_Y } from './src/land/spec.js';
let failed = 0; const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x === undefined ? '' : ' ' + JSON.stringify(x))); if (!ok) failed++; };
// a layer: a grid of 10 m, its cover by place; keep: the corners it has (a blended layer's file has only those it is seen at)
const layer = (pbr, mean, cover, keep = () => true) => {
  const pos = [], col = []; for (let b = 0; b <= 100; b++) for (let a = 0; a <= 100; a++) if (keep(a, b)) { pos.push(a * 10, 4, -b * 10); col.push(0.8, 0.8, 0.8, cover(a, b)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  const m = new THREE.MeshStandardMaterial(); m.userData = { pbr, texture_mean: mean }; return new THREE.Mesh(g, m);
};
const tile = (...L) => { const g = new THREE.Group(), r = new THREE.Group(); r.name = 'ground_layers'; r.add(...L); g.add(r); return g; };
const EARTH = [0.29, 0.21, 0.12], GRASS = [0.12, 0.155, 0.05], at = (A, k) => [...A.slice(k * 3, k * 3 + 3)], near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.004);
const west = (a) => (a < 50 ? 1 : 0), e = layerEdges(tile(layer('ground_earth', EARTH, () => 1), layer('ground_grass', GRASS, west, (a) => a < 60)));
const bare = EARTH.map((v) => (v * 0.8) / 0.94), half = EARTH.map((v, i) => ((v * 0.49 + GRASS[i] * 0.51) * 0.8) / 0.94);
check('bare earth at the edge without grass', !!e && near(at(e.E, 50), bare) && near(at(e.S, 80), bare), e && at(e.E, 50));
check('under grass earth shows through, as drawn', !!e && near(at(e.W, 50), half) && near(at(e.N, 20), half) && at(e.W, 50)[0] > at(e.W, 50)[1], e && at(e.W, 50));
{
  const p = layerEdges(tile(layer('ground_earth', EARTH, () => 1), layer('ground_grass', GRASS, west)), 1000, 101, true), one = at(p.E, 50), two = at(p.W, 50), lit = at(e.W, 50).map((v, i) => v * one[i] / bare[i]);
  check('the phone mixes the layers in the screen\'s values: darker than in light, plain earth in its own tone', two.every((v, i) => v < lit[i] && v > lit[i] * 0.8) && Math.abs(one[0] / one[1] - bare[0] / bare[1]) < 0.01, { phone: two, light: lit });
}
check('corners on both edges are counted once', !!e && near(at(e.W, 0), half) && near(at(e.S, 0), half));
check('a plain tile without layers: null (its colour file is read)', layerEdges(new THREE.Group()) === null);
// the bed of deep water: one colour on the tile and on the land beside it, whatever the ground was; shallow and dry ground stay
{
  const depth = (a) => (a < 40 ? 4 : a < 60 ? WATER_Y - 0.3 : WATER_Y - 3.5), sink = (m) => { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, depth(p.getX(i) / 10)); return m; };
  const base = sink(layer('ground_earth', EARTH, () => 1)), over = sink(layer('ground_grass', GRASS, () => 1)), n = sameBed([base, over]);
  const T = tile(base, over), q = layerEdges(T), bed = BED.map((v) => v / 0.94);
  check('a tile: deep under water its bed has the one colour, no layer over it', n > 0 && near(at(q.E, 50), bed), at(q.E, 50));
  check('a tile: on dry and on shallow ground nothing changes', near(at(q.S, 20), at(layerEdges(tile(layer('ground_earth', EARTH, () => 1), layer('ground_grass', GRASS, () => 1))).S, 20)) && over.geometry.attributes.color.getW(50) === 1, at(q.S, 20));
  const land = (h) => { const fn = { sample: (x, y, o) => Object.assign(o, { h, r: 0.2, g: 0.4, b: 0.1, farm: 1, forest: 0.8, road: 0, town: 0, sand: 0, wet: 1, rock: 0, street: 0, tile: 0 }), inTile: () => false, s: { settlements: [] } }; const c = buildChunk(fn, 0, 0, 0.1, 4); return { col: [...c.col.slice(36, 39)], aux: [...c.aux.slice(48, 50)] }; };
  const deep = land(WATER_Y - 3.5), dry = land(4), shallow = land(WATER_Y - 0.3);
  check('the land: the same colour deep under water, no field and no wood on it', near(deep.col, bed) && deep.aux.every((v) => v === 0), deep);
  check('the land: dry and shallow ground keep their own', !near(dry.col, bed) && !near(shallow.col, bed) && dry.aux.some((v) => v > 0), { dry, shallow });
}
// right at a built tile's edge the land has the tile's colour and nothing on top of it: no packed earth of a village, no wet edge, no wood, no meadow
{
  const at = (tile) => { const fn = { sample: (x, y, o) => Object.assign(o, { h: WATER_Y + 0.2, r: 0.15, g: 0.11, b: 0.06, farm: 0, forest: 0.9, road: 0, town: 1, sand: 0, wet: 0, rock: 0, street: 1, tile }), inTile: () => false, s: { settlements: [] } }; return [...buildChunk(fn, 0, 0, 1, 2).col.slice(0, 3)]; };
  check('the land at a tile\'s edge: the tile\'s colour alone', near(at(1), [0.15, 0.11, 0.06]), at(1)); check('away from the tile the village\'s earth and the wet edge are there', !near(at(0), [0.15, 0.11, 0.06]), at(0));
}
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
