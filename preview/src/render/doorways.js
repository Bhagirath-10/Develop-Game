// Ways into the palace of a built tile.  Its model (pipeline/city.py palace) made the assembly hall a closed box, and
// the first of the entry steps 0.9 m high: nobody could walk to the king's seat, neither the player nor the people of
// 19 missions.  When such a tile comes in, before its walls are read for walking, for the pieces near and the shell
// far away (world.js finishTile), a lower step is laid before the first, and two doorways are cut: in the south wall,
// facing the steps, and in the east wall, to the garden.  They stand open.  A tile whose palace has them already (it is
// built so since then) is left as it is: only a wall that runs unbroken over the place of a door is cut.
// Lengths in metres, from the middle of the palace: x east, y north.
import * as THREE from 'three';

const HALL = { y: -22, w: 43.6, d: 21.6 };                    // the walls of the hall (city.py hall(): 46 x 24 with its veranda)
export const DOOR = { w: 3, h: 3 };
const POST = 0.35, DEEP = 0.5, LINTEL = 0.42;                 // the frame of dressed stone
export const DOORS = [{ side: 'south', at: 0 }, { side: 'east', at: -17.61 }];          // (at: x of a south door, y of an east one, there between two veranda posts)
const STEP = { y: -69, w: 12, deep: 1, first: 0.65 };         // the front of the first step; no step may be higher than that
const NEAR = 0.12;
// The enclosure wall and the two towers of its gate stand over the edge of the platform, whose sides lean in: their feet
// hung 1.8 m over the ground, one saw under them and the camera slipped through.  A plinth of the platform's own stone goes
// down from each foot into the ground, in the stone's own mesh (no draw more).  [from, to]: the middle line of a run
const RUNS = [[[-75, -60], [-7, -60]], [[7, -60], [75, -60]], [[-75, 60], [75, 60]], [[-75, -60], [-75, 60]], [[75, -60], [75, 60]]], TOWERS = [-9.5, 9.5], PLINTH = { wide: 1.16, deep: 2.4, piece: 15, tower: 5.02, tuck: 0.04, fine: 2 };       // (2 cm inside the red band: a lip in the sun drew a broken white line; fine: the platform's stones are half as big as the steps')

const _v = [0, 1, 2].map(() => new THREE.Vector3());
const corner = (o, i, v) => v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld);
const _t = [0, 0, 0, 0];          // (one list, written anew for each: read it before the next)
function* triangles(o) { const ix = o.geometry.index, n = ix ? ix.count : o.geometry.attributes.position.count; for (let t = 0; t < n; t += 3) { if (ix) { _t[0] = ix.getX(t); _t[1] = ix.getX(t + 1); _t[2] = ix.getX(t + 2); } else { _t[0] = t; _t[1] = t + 1; _t[2] = t + 2; } _t[3] = t; yield _t; } }

// new corners and triangles at the end of a mesh; add: [{ p, from: [[corner, share], ...], uv, c, n }], tris: indices into add.
// drop: the first index places of the triangles taken out.  What a new corner does not say it has from the old ones.
function grow(o, add, tris, drop) {
  const g = o.geometry, n0 = g.attributes.position.count, back = o.matrixWorld.clone().invert(), nm = new THREE.Matrix3().getNormalMatrix(back), p = new THREE.Vector3();
  const old = g.index ? g.index.array : Uint32Array.from({ length: n0 }, (_, i) => i), out = new (n0 + add.length > 65535 ? Uint32Array : Uint16Array)(old.length - drop.size * 3 + tris.length); let k = 0;
  for (let t = 0; t < old.length; t += 3) if (!drop.has(t)) { out[k++] = old[t]; out[k++] = old[t + 1]; out[k++] = old[t + 2]; }
  for (const i of tris) out[k++] = n0 + i;
  for (const [name, a] of Object.entries(g.attributes)) {
    const s = a.itemSize, b = new THREE.BufferAttribute(new a.array.constructor((n0 + add.length) * s), s, a.normalized);
    if (a.isInterleavedBufferAttribute) for (let i = 0; i < n0; i++) for (let q = 0; q < s; q++) b.setComponent(i, q, a.getComponent(i, q)); else b.array.set(a.array.subarray(0, n0 * s));
    add.forEach((c, i) => {
      const own = name === 'position' ? p.copy(c.p).applyMatrix4(back).toArray() : name === 'uv' ? c.uv : name === 'color' ? c.c : name === 'normal' && c.n ? p.copy(c.n).applyMatrix3(nm).normalize().toArray() : null;
      for (let q = 0; q < s; q++) b.setComponent(n0 + i, q, own ? own[q] ?? 1 : c.from.reduce((v, [j, m]) => v + a.getComponent(j, q) * m, 0));
    });
    g.setAttribute(name, b);
  }
  g.setIndex(new THREE.BufferAttribute(out, 1)); g.boundingBox = g.boundingSphere = null;
}

// the wall over a door's place: its triangles there cut into what stands left, right and over the door.  -> the wall's
// foot at the door, null when there is no unbroken wall
function cut(o, door, cx, cy) {
  const south = door.side === 'south', at = south ? -(cy + HALL.y - HALL.d / 2) : cx + HALL.w / 2, mid = south ? cx + door.at : -(cy + door.at), flat = (v) => (south ? v.z : v.x), along = (v) => (south ? v.x : v.z);
  const hits = []; let foot = Infinity;
  for (const [a, b, c, t] of triangles(o)) {
    corner(o, a, _v[0]); if (Math.abs(flat(_v[0]) - at) > NEAR) continue; corner(o, b, _v[1]); corner(o, c, _v[2]); if (_v.some((v) => Math.abs(flat(v) - at) > NEAR)) continue;
    const s = _v.map(along); if (Math.min(...s) > mid - DOOR.w / 2 - 0.2 || Math.max(...s) < mid + DOOR.w / 2 + 0.2) continue;      // (a lintel built with the tile is just as wide as the door)
    hits.push({ t, poly: [a, b, c].map((i, k) => ({ p: _v[k].clone(), from: [[i, 1]] })) });
  }
  if (!hits.length) return null;
  // (the wall follows the ground: its foot under the door's middle, from the lowest edge)
  const low = hits.flatMap((h) => h.poly).sort((a, b) => a.p.y - b.p.y).slice(0, 3); let l = low[0].p, r = low.find((q) => Math.abs(along(q.p) - along(l)) > 1).p; const f = (mid - along(l)) / (along(r) - along(l)); foot = l.y + (r.y - l.y) * f;
  // clip by a half plane: what lies where val(p) >= 0
  const clip = (poly, val) => {
    const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], x = val(a.p), y = val(b.p); if (x >= 0) out.push(a); if ((x >= 0) !== (y >= 0)) { const m = x / (x - y); out.push({ p: a.p.clone().lerp(b.p, m), from: [...a.from.map(([i, s]) => [i, s * (1 - m)]), ...b.from.map(([i, s]) => [i, s * m])] }); } } return out;
  };
  const x0 = mid - DOOR.w / 2, x1 = mid + DOOR.w / 2, top = foot + DOOR.h, add = [], tris = [], drop = new Set();
  for (const h of hits) {
    drop.add(h.t); const over = clip(clip(h.poly, (p) => along(p) - x0), (p) => x1 - along(p));
    for (const q of [clip(h.poly, (p) => x0 - along(p)), clip(h.poly, (p) => along(p) - x1), clip(over, (p) => p.y - top)]) { if (q.length < 3) continue; const n = add.length; add.push(...q); for (let k = 2; k < q.length; k++) tris.push(n, n + k - 1, n + k); }
  }
  grow(o, add, tris, drop); return { foot, at, mid, south };
}

// boxes of the steps' own stone: [x, y, z (middle), wide, high, deep, times finer]
function boxes(o, list, like) {
  const add = [], tris = [], F = [[0, 1, 2, 1], [0, -1, 2, 1], [2, 1, 0, 1], [2, -1, 0, 1], [1, 1, 0, 2], [1, -1, 0, 2]];
  for (const [x, y, z, w, h, d, fine = 1] of list) for (const [ax, s, u, v] of F) {
    const n = add.length, half = [w / 2, h / 2, d / 2], N = new THREE.Vector3().setComponent(ax, s);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[ax] = s * half[ax]; q[u] = a * half[u]; q[v] = b * half[v]; add.push({ p: new THREE.Vector3(x + q[0], y + q[1], z + q[2]), n: N, uv: [like.uv[0] + (a + 1) * half[u] * like.per * fine, like.uv[1] + (b + 1) * half[v] * like.per * fine], c: like.c, from: [[0, 1]] }); }
    // (counter-clockwise from outside)
    const e = [new THREE.Vector3().setComponent(u, 1), new THREE.Vector3().setComponent(v, 1)], turn = e[0].cross(e[1]).dot(N) > 0; tris.push(...(turn ? [n, n + 1, n + 2, n, n + 2, n + 3] : [n, n + 2, n + 1, n, n + 3, n + 2]));
  }
  grow(o, add, tris, new Set());
}

// place: the tile's placements; scene: its town, before anything is made of it.  -> what was done
// (a step at a time, so that the page can draw between them: a quarter of a second in one piece on a small phone, as he rode up to the palace)
export function openPalace(place, scene) { const s = palaceSteps(place, scene); let r; do r = s.next(); while (!r.done); return r.value; }
export function* palaceSteps(place, scene) {
  const done = { steps: 0, doors: 0, plinth: 0 }, homes = ((place && place.buildings) || []).filter((b) => b.kind === 'palace' && b.pos); if (!homes.length) return done;
  // (the rooms one can walk into, in the tile's metres east and north: main.js freeSpot)
  place.halls = homes.map(({ pos: [x, y] }) => ({ x, y: y + HALL.y, w: HALL.w, d: HALL.d }));
  // (the doors: the middle of each, and the way through it; nav.js leads the ways and the gold line along that)
  place.doors = homes.flatMap(({ pos: [x, y] }) => DOORS.map((d) => (d.side === 'south' ? { x: x + d.at, y: y + HALL.y - HALL.d / 2, dx: 0, dy: 1 } : { x: x + HALL.w / 2, y: y + d.at, dx: 1, dy: 0 })));
  scene.updateMatrixWorld(true); const lime = [], stone = [], timber = [];
  scene.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; const n = o.material.name || ''; if (/^lime/.test(n)) lime.push(o); else if (/^(stone|brick)/.test(n)) stone.push(o); else if (/^timber/.test(n)) timber.push(o); });
  for (const { pos: [cx, cy] } of homes) {
    // the front of the first step: its stone, its height
    const zf = -(cy + STEP.y); let src = null, lo = Infinity, hi = -Infinity, like = null, built = false;      // (built: the tile has its lower step already, pipeline/city.py)
    for (const o of stone) { yield; for (const [a, b, c] of triangles(o)) { if (Math.abs(corner(o, a, _v[0]).z - zf) > NEAR + STEP.deep) continue; [a, b, c].forEach((i, k) => corner(o, i, _v[k])); if (_v.every((v) => Math.abs(v.z - zf - STEP.deep) < NEAR && Math.abs(v.x - cx) < STEP.w / 2 + NEAR)) built = true; if (!_v.every((v) => Math.abs(v.z - zf) < NEAR && Math.abs(v.x - cx) < STEP.w / 2 + NEAR)) continue; src = o; for (const v of _v) { lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
      const U = o.geometry.attributes.uv, C = o.geometry.attributes.color; if (!like) { const d = _v[0].distanceTo(_v[1]) || 1; like = { uv: U ? [U.getX(a), U.getY(a)] : [0, 0], per: U ? Math.hypot(U.getX(b) - U.getX(a), U.getY(b) - U.getY(a)) / d : 0, c: [0, 1, 2, 3].map((k) => (C ? (k === 3 ? 1 : 0.8) : 1)) }; } } if (src) break; }
    if (!src) continue;
    const add = []; if (!built && hi - lo > STEP.first) { add.push([cx, lo + (hi - lo) / 4 - 0.1, zf + STEP.deep / 2, STEP.w, (hi - lo) / 2 + 0.2, STEP.deep]); done.steps++; }
    for (const door of DOORS) for (const o of lime) {
      yield; const w = cut(o, door, cx, cy); if (!w) continue; done.doors++;
      const post = [DOOR.w / 2 + POST / 2, w.foot + DOOR.h / 2 - 0.1, POST, DOOR.h + 0.2]; for (const s of [-1, 1]) add.push(w.south ? [w.mid + s * post[0], post[1], w.at, post[2], post[3], DEEP] : [w.at, post[1], w.mid + s * post[0], DEEP, post[3], post[2]]);
      const over = [w.foot + DOOR.h + LINTEL / 2, DOOR.w + 2 * POST + 0.3, DEEP + 0.12]; add.push(w.south ? [w.mid, over[0], w.at, over[1], LINTEL, over[2]] : [w.at, over[0], w.mid, over[2], LINTEL, over[1]]);
      // (a post of the veranda stood in the middle of the way to the south door)
      if (w.south) for (const t of timber) { yield; const g = t.geometry, ia = g.index && g.index.array; if (!ia) continue; let n = 0; for (const [a, b, c, k] of triangles(t)) { corner(t, a, _v[0]); if (Math.abs(_v[0].x - w.mid) > 0.3 || Math.abs(_v[0].z - w.at - 0.9) > 0.5) continue; corner(t, b, _v[1]); corner(t, c, _v[2]); if (_v.every((v) => Math.abs(v.x - w.mid) < 0.3 && Math.abs(v.z - w.at - 0.9) < 0.5 && v.y < w.foot + 4.25)) { ia[k + 1] = ia[k + 2] = a; n++; } } if (n) g.index.needsUpdate = true; }
      break;
    }
    // the wall's foot at a spot: its lowest corner near there (the walls follow the ground, straight from end to end)
    const ends = [...RUNS.flat(), ...TOWERS.map((x) => [x, -60])].map(([x, y]) => ({ x: cx + x, z: -(cy + y), y: Infinity })), tall = ends.map((e, i) => (i < RUNS.length * 2 ? 1 : 3.7));
    yield; for (const o of lime) for (let i = 0, n = o.geometry.attributes.position.count; i < n; i++) { const v = corner(o, i, _v[0]); ends.forEach((e, k) => { if (v.y < e.y && Math.hypot(v.x - e.x, v.z - e.z) < tall[k]) e.y = v.y; }); }
    const block = (x, foot, z, w, d) => { add.push([x, foot + PLINTH.tuck - PLINTH.deep / 2, z, w, PLINTH.deep, d, PLINTH.fine]); done.plinth++; };
    RUNS.forEach((r, i) => {
      const [a, b] = [ends[i * 2], ends[i * 2 + 1]]; if (!isFinite(a.y + b.y)) return; const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / PLINTH.piece), ew = Math.abs(b.x - a.x) > 1;
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, w = L / n + (k && k < n - 1 ? 0 : 0.01); block(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, ew ? w : PLINTH.wide, ew ? PLINTH.wide : w); }
    });
    TOWERS.forEach((x, i) => { const e = ends[RUNS.length * 2 + i]; if (isFinite(e.y)) block(e.x, e.y, e.z, PLINTH.tower, PLINTH.tower); });
    yield; if (add.length) boxes(src, add, like);
  }
  return done;
}
