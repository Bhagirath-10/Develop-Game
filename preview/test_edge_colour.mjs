// The colour the open land takes along a built tile's edges (src/land/edge_colour.js) is the one its ground is drawn in: the
// photo layers over each other, the grass's picture half see-through.  Made-up layers.      node preview/test_edge_colour.mjs
import * as THREE from 'three';
import { layerEdges } from './src/land/edge_colour.js';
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
check('corners on both edges are counted once', !!e && near(at(e.W, 0), half) && near(at(e.S, 0), half));
check('a plain tile without layers: null (its colour file is read)', layerEdges(new THREE.Group()) === null);
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
