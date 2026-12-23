// The checks of docs/design/21-open-world-bugs.md that nobody had written (A5, A6, B1, A14, A16, B4, E2, F6, G6, I4, K2), and
// the follow camera by a wall and in a lane, all without a browser: the page's own code in node (doc21_world.mjs), on a
// made world of two map pieces with a river, and on the town's real tiles when they are at hand.  About two minutes.
//   node test_doc21.mjs            every check, then every check once more with its repair taken out: then it must fail
//   ONLY=A5,CAM  only these        PROVE=0  without the second part        TILES=<assets/tiles>  the real tiles
import fs from 'node:fs';
import { code, worldOf, madeTile, realTiles, clearGround } from './doc21_world.mjs';
import { knownParts } from './part_names.mjs';

const json = (f) => JSON.parse(fs.readFileSync(new URL('../game/world/' + f, import.meta.url), 'utf8'));
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null, out = [];
let clock = 1e6; const real = performance.now.bind(performance); performance.now = () => clock;          // (the game's own clock: moved by the checks)
const river = (x, y) => (y > 300 && y < 360 ? 4 - 7 * Math.sin(Math.PI * (y - 300) / 60) : 4);          // a river across the made tile: its middle 3.65 m deep
const BOX = {
  // a plinth, a platform 1 m over the river, a thin low wall, the lane's two walls, a house over the edge of the piece
  a: [[100, 100, 6, 6, 3.5, 4.5], [500, 330, 6, 6, 1.45, 1.65], [200, 100, 8, 0.3, 4, 5.1], [150, 104, 30, 1, 4, 9], [150, 100, 30, 1, 4, 9]],
  b: [[-1, 200, 6, 6, 4, 9], [2.5, 230, 0.4, 6, 4, 9]],
};
const made = (M, place = {}) => worldOf(M, [madeTile(M, 8, 9, river, BOX.a, place), madeTile(M, 9, 9, () => 4, BOX.b)]);
let town = null, townOf = null; const realWorld = async (M) => { if (townOf !== M) { townOf = M; const t = await realTiles(M, ['t_08_09', 't_09_09', 't_08_10', 't_09_10']); town = t && worldOf(M, t); } return town; };
const vec = (M) => (x = 0, y = 0, z = 0) => new M.THREE.Vector3(x, y, z);

// the mission's people on a world: game.js with only what the walking asks
function people(M, w) {
  const V = vec(M), near = M.main.near({ world: w }), g = Object.create(M.Game.prototype);
  return Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: { position: V() }, npcs: new Map(), sys: { ways: { on: false } }, solid: { on: true }, c: { wallAhead: near.wallAhead }, state: { pos: V(-5000), yaw: 0 }, near });
}
// the hero on foot with solid.js, for the vault, the deck and the shift
function hero(M, w, walkers = []) {
  const V = vec(M), near = M.main.near({ world: w }), state = { pos: V(), yaw: 0, camYaw: 0, speed: 0 }, ray = new M.THREE.Raycaster(), obj = new M.THREE.Group(); let frame = 0;
  const g = { npcs: new Map(), props: new Map(), root: { position: V() }, sys: { isFoe: () => false, passengerOf: () => false }, onGround: (v) => v, sceneOf: (v) => v.clone().add(g.root.position) };
  const h = { state, world: w, ray, ...near, game: g, manifest: { speeds_mps: { walk: 1.4, run: 4.2, fast: 20 } }, hp: () => 100, hero: { obj, rig: { height: 1.75 } }, bumpInto: () => null, sound() {}, say() {}, moveDir: (f, r) => V(Math.sin(state.camYaw) * f - Math.cos(state.camYaw) * r, 0, Math.cos(state.camYaw) * f + Math.sin(state.camYaw) * r) };
  h.moves = new M.Moves(h); g.solid = new M.Solid({ state, hero: h.hero, world: w, camera: { position: V() }, game: () => g, ctl: () => null, npcs: () => walkers, floorAt: near.floorAt, frame: () => ++frame }); return h;
}
const STILL = { f: 0, r: 0 };

const CHECKS = {
  // ---- sneaking: the sword stays where it is till a man turns on him
  SNEAK: { what: 'no weapon comes out by itself while he sneaks and nobody has turned on him, his body still loading or not',
    cut: [['game/player/tactics.js', "return n.task === 'fight_player' && !this.h.moves.crouch;", "return n.task === 'fight_player';"]],
    cut2: [['game/player/tactics.js', 'return n.tac.engaged && (!this.h.moves.crouch ||', 'return n.tac.engaged || (!this.h.moves.crouch ||']],
    async run(M, say) {
      const V = vec(M), tac = (engaged, state) => ({ engaged, state });
      for (const [name, crouch, t, out] of [['sneaking, a man just set down', true, undefined, false], ['sneaking, a calm man', true, tac(false, 'idle'), false], ['sneaking, one who circles', true, tac(true, 'circle'), false], ['sneaking, one who comes', true, tac(true, 'approach'), true], ['standing, a man just set down', false, undefined, true]]) {
        const w = { drawn: false, selected: 'sword', waist: 'sword', carried: () => true, choose(k) { this.drawn = true; this.current = k; return true; } }, n = { obj: {}, pos: V(3), task: 'fight_player', tac: t };
        const T = Object.assign(Object.create(M.Tactics.prototype), { horses: [], log: [], calmT: 0, getUp() {}, drawSigns() {}, noKill: () => false, h: { game: { sys: { foes: () => [n] }, sceneOf: (p) => p }, state: { pos: V() }, weapons: w, moves: { crouch }, melee: { flinch: 0 }, mount: {}, carry: {}, bow: {}, say() {} } });
        T.frame(0.1); say(name + (out ? ': the sword comes' : ': no weapon'), w.drawn === out, { drawn: w.drawn });
      }
    } },
  // ---- people sent through the built town from place to place: nobody goes through a wall, everybody comes
  WALK: { what: 'people sent from place to place through the town (A6: through no wall, B1: whoever is needed comes)',
    cut: [['game/game.js', 'for (const k of [0, 1, -1]) if (this.c.wallAhead(at.clone().addScaledVector(side, k), dir, step + BODY_R)) return false;', '']],
    cut2: [['game/ways.js', 'for (const s of [0, 1, -1]) if (!this.clear(at(A, s), at(B, s), 0.2, true)) return false;', 'if (!this.clear(at(A, 0), at(B, 0), 0.2, true)) return false;'], ['game/nav.js', 'else over.add(', 'else void (']],
    async run(M, say) {
      const T = M.THREE, V = vec(M), w = await realWorld(M); if (!w) return; const spec = M.makeSpec(json('regions.json'), json('locations.json')); clearGround(M, w, spec);
      const near = M.main.near({ world: w }), cols = [...w.tiles.values()].map((e) => e.collider).filter(Boolean), was = cols.map((c) => c.material), both = new T.MeshBasicMaterial({ side: T.DoubleSide }), ray = new T.Raycaster(), rnd = Math.random; let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      // (a wall stands at knee and breast height; a rail's far side, seen by nobody's rays, is none)
      const wall = (a, b) => { const d = b.clone().sub(a).setY(0), l = d.length(); if (l < 1e-4) return false; d.divideScalar(l); cols.forEach((c) => { c.material = both; }); const hit = [0.75, 1.4].every((h) => { ray.set(V(a.x, a.y + h, a.z), d); ray.far = l; return ray.intersectObjects(cols, false).some((x) => Math.abs(x.face.normal.y) < 0.5); }); cols.forEach((c, i) => { c.material = was[i]; }); return hit; };
      const camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 500); camera.position.set(-5000, 900, 0); camera.lookAt(-5000, 1000, 0); camera.updateMatrixWorld(true);
      const game = () => {
        const g = Object.create(M.Game.prototype), s = Object.create(M.MissionWorld.prototype), here = new Set();
        Object.assign(g, { world: w, origin0: { x: 8, y: 9 }, root: { position: V() }, npcs: new Map(), props: new Map(), trail: [], hub: { log() {} }, bus: { emit(k, e) { if (k === 'NpcArrived') here.add(e.entityId); }, on() {} }, here, hud: { lang: 'en', toast() {} }, state: { pos: V(-5000), yaw: 0, camYaw: 0, speed: 0 }, camera, c: { camera, wallAhead: near.wallAhead, freeSpot: near.freeSpot, treeAt: null }, autopilot: { on: true }, locCache: new Map(), moved: new Map(), locs: new Map(), manifest: {}, sys: s });
        Object.assign(s, { g, gaps: {}, cuts: [], passengers: () => [], passengerOf: () => false, isFoe: () => false, heroHp: 100, vehicle: null, rawPlace: () => null, builtTile: () => true }); s.ways = new M.Ways(g); s.headway = new M.Headway(g);
        g.solid = new M.Solid({ state: g.state, hero: { obj: new T.Group() }, world: w, camera, game: () => g, ctl: () => null, npcs: () => [], floorAt: near.floorAt, frame: () => 0 }); return g;
      };
      // every place of the four pieces that is not in the water, from another one 40 to 260 m off
      const G = game(), spots = spec.spots.filter(([x, y, , id]) => id && w.tileAt(x, y)).map(([x, y, , id]) => { G.rawLocation = () => ({ x, y }); const q = G.location(id); return { x: q.x, y: q.y, id }; }).filter((s) => w.heightAt(G.kmToF0(s), false) > 0.15), list = [];
      spots.forEach((b, i) => { for (let k = 1; k < spots.length; k++) { const a = spots[(i * 7 + k * 13) % spots.length], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 0.04 && d < 0.26) { list.push([a, b]); break; } } });
      let came = 0, slow = 0; const lost = [], through = [];
      for (let c = 0; c < list.length; c += 12) {
        const g = game(), ps = list.slice(c, c + 12).map(([a, b], i) => { const p = { id: 'p' + (c + i), npcId: 'npc_t', rig: {}, loaded: true, obj: { position: V(), rotation: {} }, pos: g.onGround(g.kmToF0(a)), yaw: 0, speed: 0, task: 'walk_to', taskArgs: { x_km: b.x, y_km: b.y, location: b.id } }; g.npcs.set(p.id, p); return { p, a, b, d: Math.hypot(a.x - b.x, a.y - b.y) * 1000 }; });
        for (let t = 0; t < 900 && ps.some((q) => q.t === undefined); t += 0.1) {
          clock += 100; g.sys.ways.tick(0.1); g.sys.headway.frame(t);
          for (const q of ps) { if (q.t !== undefined) continue; const from = q.p.pos.clone(); if (!q.p.task) q.p.task = 'walk_to'; g.sys.npcTask(q.p, g.heroF0(), 0.1); if (!q.x && from.distanceTo(q.p.pos) < 3 && wall(from, q.p.pos)) q.x = [+(8000 + q.p.pos.x).toFixed(1), +(9000 - q.p.pos.z).toFixed(1)]; if (g.here.has(q.p.id)) q.t = t; }
        }
        for (const q of ps) { if (q.t === undefined) lost.push([q.a.id, q.b.id]); else { came++; slow = Math.max(slow, q.t / (q.d / 1.35 + 1)); } if (q.x) through.push([q.a.id, q.b.id, ...q.x]); }
      }
      Math.random = rnd; say(`nobody of ${list.length} went through a wall`, list.length > 100 && !through.length, { through: through.length, first: through.slice(0, 3) }); say(`all of ${list.length} came`, came === list.length, { lost, longest_by_the_straight_line: +slow.toFixed(1) });
    } },
  // ---- people stand on raised floors: feet on what is under them, at every step
  A5: { what: 'people stand on raised floors, never in them or in the air beside them',
    cut: [['game/game.js', 'up = at(s.x, s.z);', 'up = 0;']],
    cut2: [['game/game.js', 'if (up === undefined || c.edge) {', 'if (up === undefined) {'], ['game/game.js', 'if (r > 0.9 && h.face.normal.y < 0.9) continue; ', '']],
    async run(M, say) {
      const V = vec(M), D = V(0, -1, 0), all = new M.THREE.Raycaster();
      for (const [name, w, every] of [['the made tile', made(M), 1], ['the town', await realWorld(M), 9]]) {
        if (!w) continue; const g = people(M, w), cols = [...w.tiles.values()].map((e) => e.collider).filter(Boolean), under = (x, z) => { const t = w.heightAt(V(x, 0, z), false); if (t === null) return null; all.set(V(x, t + 2, z), D); all.far = 2.1; return [t, ...all.intersectObjects(cols, false).filter((h) => h.point.y - t < 0.9 || h.face.normal.y > 0.9).map((h) => h.point.y)]; };
        // every square metre of tile t_08_09 with a floor 8 to 65 cm over the ground: a man walks 2.4 m from there
        let floors = 0, steps = 0; const bad = [];
        for (let x = 0.5, i = 0; x < 1000; x++) for (let y = 0.5; y < 1000; y++) {
          const f = under(x, -y); if (!f || f.length < 2 || f[1] - f[0] < 0.08 || f[1] - f[0] > 0.65) continue; floors++; if (i++ % every) continue;
          const n = { pos: V(x, f[1], -y) }, a = i * 2.4; const tr = []; for (let k = 0; k < 8; k++) { tr.push([k, +n.pos.x.toFixed(3), +n.pos.z.toFixed(3), +n.pos.y.toFixed(3), (under(n.pos.x, n.pos.z) || []).map((q) => +q.toFixed(3))]); g.moveToward(n, V(n.pos.x + Math.sin(a) * 0.3, 0, n.pos.z + Math.cos(a) * 0.3), 0.2, 1.4); if (n.blocked) break; const u = under(n.pos.x, n.pos.z); if (!u) break; steps++; if (Math.min(...u.map((q) => Math.abs(q - n.pos.y))) > 0.1 || (u.length > 1 && u[1] - n.pos.y > 0.1 && u[1] - u[0] < 0.65)) console.log('DIAG A5', name, JSON.stringify({ from: [x, -y], f, i, a, k, n: n.pos.toArray(), u, tr })), bad.push([+n.pos.x.toFixed(1), +n.pos.z.toFixed(1), +n.pos.y.toFixed(2), +u[0].toFixed(2)]); }
        }
        say(`${name}: ${floors} square metres of raised floor`, floors > 20 && steps > 100 && !bad.length, { steps, bad: bad.length, first: bad.slice(0, 3) });
      }
    } },
  // ---- a vault or a climb ends in the open
  A14: { what: 'a vault or a climb ends clear of a trunk, a thing, a man, or there is none',
    cut: [['game/player/moves.js', 'return !so || !so.on || so.clearAt(p, { self: this.state });', 'return true;']],
    cut2: [['game/player/moves.js', 'if (f !== null && f > top - 0.15 && this.landClear(land)) return', 'return']],
    async run(M, say) {
      const V = vec(M), fence = [[100, 500, 4], [110, 500, 4]];
      for (const [name, y0, place, man] of [['a fence, nothing behind it', 499.5, {}], ['a fence, a trunk behind it', 499.5, { trees: [{ pos: [105, 501.0], size: 1 }] }], ['a fence, a cart behind it', 499.5, { life: [{ type: 'prop', id: 'cart_solid', pos: [105, 501.0], rot: 0 }] }], ['a fence, a man behind it', 499.5, {}, [105, 500.8]],
        ['a low wall, nothing behind it', 99.3, {}], ['a low wall, a trunk behind it', 99.3, { trees: [{ pos: [200, 100.8], size: 1 }] }], ['a low wall, a man behind it', 99.3, {}, [200, 100.7]]]) {
        const low = name.includes('wall'), w = made(M, { dressFences: [fence], ...place }), men = []; if (man) { const o = new M.THREE.Group(); o.position.copy(V(man[0], 4, -man[1])); o.updateMatrixWorld(true); men.push({ c: { id: 'm', short: 'man' }, obj: o, rig: null }); }
        const h = hero(M, w, men), s = h.state; s.pos.set(low ? 200 : 105, 4, -y0); s.yaw = s.camYaw = Math.PI; const at = s.pos.clone();
        h.moves.update(0.05, { ...STILL, jump: true }); const kind = h.moves.action ? h.moves.action.kind : null; for (let i = 0; i < 40 && h.moves.action; i++) { clock += 50; h.moves.update(0.05, STILL); } const end = s.pos.clone(), f = h.floorAt(end, end.y); if (f !== null && end.y - f > 0.05) end.y = f;
        const over = end.z < at.z - 0.5, clear = h.game.solid.clearAt(end, { self: s }), held = kind === null || end.y - s.pos.y > -0.3;
        say(name, name.includes('nothing') ? kind === 'vault' && over && clear : !kind || (clear && held), { kind, end: end.toArray().map((v) => +v.toFixed(2)), clear, held });
      }
    } },
  // ---- who runs already and taps twice sprints (the oldest tap was kept, not the newest: he went on at a run)
  SPRINT: { what: 'Shift tapped twice and held sprints, also just after a run',
    cut: [['game/player/moves.js', 'this.sprintTaps = this.sprintTaps.slice(-1);', 'this.sprintTaps.length = 1;']],
    async run(M, say) {
      const V = vec(M), h = hero(M, made(M), []), s = h.state; s.pos.set(300, 4, -700); s.yaw = s.camYaw = 0; const go = (held, tap, n = 1) => { for (let i = 0; i < n; i++) { clock += 100; h.moves.update(0.05, { f: 1, r: 0, run: held, sprintHeld: held, sprintTap: tap && i === 0 }); } };
      go(true, true, 6); go(false, false, 3); const run = h.moves.mode; go(true, true); go(false, false, 2); go(true, true); go(true, false, 3); say('run, then two quick taps, the second held', h.moves.mode === 'sprint', { before: run, after: h.moves.mode });
      const k = hero(M, made(M), []); k.state.pos.set(300, 4, -700); k.moves.update(0.05, { f: 1, r: 0, run: true, sprintHeld: true, sprintTap: true }); for (let i = 0; i < 20; i++) { clock += 100; k.moves.update(0.05, { f: 1, r: 0, run: true, sprintHeld: true }); } say('one tap held only runs', k.moves.mode === 'run', k.moves.mode);
    } },
  // ---- the walls of the next map piece
  A16: { what: 'walls count over the edge of a map piece, from both sides',
    cut: [['game/near_walls.js', 'if (x > b.min.x - reach && x < b.max.x + reach && z > b.min.z - reach && z < b.max.z + reach) out.push(c);', 'if (x >= 0 && x < 1000 && z <= 0 && z > -1000) out.push(c);']],
    async run(M, say) {
      const V = vec(M), ray = new M.THREE.Raycaster();
      for (const [name, w, edges] of [['the made tiles', made(M), [(s, o) => [1000 + o, s]]], ['the town', await realWorld(M), [(s, o) => [1000 + o, s], (s, o) => [s, 1000 + o], (s, o) => [1000 + s, 1000 + o], (s, o) => [s, o], (s, o) => [1000 + s, o]]]]) {
        if (!w) continue; const { wallAhead } = M.main.near({ world: w }), cols = [...w.tiles.values()].map((e) => e.collider).filter(Boolean); let walls = 0; const miss = [];
        for (const edge of edges) for (let s = 1; s < 1000; s += 1.5) for (const o of [-2.6, -1.4, -0.4, 0.4, 1.4, 2.6]) {
          const [x, y] = edge(s, o), p = V(x, 0, -y); p.y = w.heightAt(p, false) ?? 4;
          for (let k = 0; k < 8; k++) { const d = V(Math.sin(k * 0.7854), 0, Math.cos(k * 0.7854)); let hit = false; for (const e of [0.75, 1.4]) { ray.set(V(p.x, p.y + e, p.z), d); ray.far = 1.5; hit ||= ray.intersectObjects(cols, false).length > 0; } if (!hit) continue; walls++; if (!wallAhead(p, d, 1.2)) miss.push([+x.toFixed(1), +y.toFixed(1), k]); }
        }
        say(`${name}: ${walls} looks at a wall within 3 m of an edge`, walls >= 10 && !miss.length, { missed: miss.length, first: miss.slice(0, 3) });
      }
    } },
  // ---- the river
  B4: { what: 'a man who is led across the river stops at half a metre of water',
    cut: [['game/game.js', 'gy < 0.65 - 0.5) {', 'gy < -99) {']],
    async run(M, say) {
      const V = vec(M), w = made(M), g = people(M, w);
      for (const [name, a, b] of [['straight across', [400, 296], [400, 370]], ['aslant', [420, 296], [470, 370]], ['along the bank, a little into it', [300, 299], [360, 306]]]) {
        const n = { pos: g.onGround(V(a[0], 0, -a[1])) }; let low = 9; for (let i = 0; i < 700; i++) { const d = V(b[0], 0, -b[1]).sub(n.pos).setY(0), l = d.length(); if (l < 0.3) break; g.moveToward(n, n.pos.clone().addScaledVector(d, Math.min(1, 1 / l)), 0.1, 1.4); low = Math.min(low, n.pos.y); }
        say(name, low >= 0.65 - 0.5 - 0.01 && low < 3.9, { lowest: +low.toFixed(2), at: [+n.pos.x.toFixed(1), +(-n.pos.z).toFixed(1)] });
      }
    } },
  // ---- letters
  E2: { what: 'letters come three minutes apart, the news of a mission at once',
    cut: [['ui/patra.js', 'const GAP_S = 180;', 'const GAP_S = 6;']],
    async run(M, say) {
      const at = [], g = { runner: { log: { isPassed: () => true } }, progress: { chapter: 3, dharma: 50 }, flags: { get: () => true }, hud: { toast() {} }, bus: { on(k, f) { g.ended = f; }, emit(k) { if (k === 'PatraLetter') at.push(clock / 1000); } } };
      const p = Object.create(M.Patra.prototype); const btn = { classList: { add() {}, remove() {}, toggle() {} }, offsetWidth: 0, querySelectorAll: () => [], querySelector: () => null };
      Object.assign(p, { h: { game: g, lang: () => 'en', c: {}, state: {} }, st: { got: [], skipped: [], meet: null }, lastAt: -1e9, acc: 0, chip: btn, btn, badge() {} }); const due = p.due().length;
      for (let i = 0; i < 1500; i++) { clock += 1000; p.check(); } const gaps = at.slice(1).map((t, i) => +(t - at[i]).toFixed(0));
      say(`${due} letters are due at once`, due >= 5 && at.length >= 5 && Math.min(...gaps) >= 180, { came: at.length, gaps: gaps.slice(0, 6) });
      const n = at.length; for (let i = 0; i < 40; i++) { clock += 1000; p.check(); if (i === 20) g.ended({ passed: true }); } if (due > n) say('a mission is passed: its letter comes at once, one only', at.length <= n + 2 && at.length > n, at.length - n);
    } },
  // ---- a witness with no way out
  F6: { what: 'a witness who finds no way never reaches the watch',
    cut: [['game/player/heat_witness.js', "late(r, left) { if (left < 15) this.arrive(r); else { this.log.push('gave up'); this.end(r, 'stuck'); } }", 'late(r, left) { this.arrive(r); }']],
    async run(M, say) {
      const V = vec(M);
      for (const [name, far, how, told] of [['walled in', 30, () => 0, 0], ['round and round in a yard', 30, (t) => Math.sin(t) * 2, 0], ['held up 8 m before the post', 8, () => 0, 1], ['a free way', 30, null, 1]]) {
        const obj = new M.THREE.Group(), n = { obj, tl: { path: [] }, c: { id: 'man' } }, a = { kind: 'walker', ref: n, obj, id: 1, pos: (v) => v.copy(obj.position), name: () => 'man', height: 1.7 }; let reports = 0;
        const T = { t: 0, talking: () => false, standOk: () => true, route: (p, q) => [q], leaveGroup() {}, uncower() {}, flee() {}, setWalk(m) { m.tl.walking = true; m.tl.mode = 'report'; } };
        const g = { key() {}, town: T, state: { pos: V(200) }, root: { position: V() }, sceneOf: (v) => v.clone(), heroF0: () => V(200), world: { tiles: new Map() }, bus: { emit() {} }, inputLocked: () => false, hud: { toast() {}, showHint() {}, showSubtitle() {}, clearBlip() {}, setBlip() {}, choices() {}, render: {} } };
        const W = new M.Witnesses({ g, eyes: { look: () => ({}) }, hero: () => null, lang: () => 'en', report: () => reports++, list: [], w: (k) => k }, { seeM: 20, witnessM: 30 }); W.drawBlips = () => {}; W.choosePost = () => ({ q: V(far), path: [V(far)] });
        const ran = W.start(a, 'theft', V(1)); for (let t = 0; t < 120; t += 0.1) { if (how) obj.position.x = how(t); else obj.position.x = Math.min(far, obj.position.x + 0.43); W.update(0.1); }
        say(name, ran && reports === told, { ran, reports, log: W.log.slice(-3) });
      }
    } },
  // ---- other people's horses
  G6: { what: "another man's horse is not taken away while the player sees it",
    cut: [['game/player/rides.js', ' && !inPicture(h.camera, R.x.pos, 2, FAR * 1.6)', '']],
    async run(M, say) {
      const V = vec(M), cam = new M.THREE.PerspectiveCamera(60, 2, 0.1, 500), gone = []; cam.position.set(0, 1.6, 0);
      const r = Object.create(M.Rides.prototype); Object.assign(r, { h: { state: { pos: V() }, camera: cam, world: { tiles: new Map() }, mount: {} }, t: 0, spawnT: 0, busy: true, list: [], max: 2, step() {}, despawn(R) { gone.push(R.id); r.list.splice(r.list.indexOf(R), 1); } });
      const look = (z) => { cam.lookAt(0, 1.6, z); cam.updateMatrixWorld(true); clock += 50; for (let i = 0; i < 50; i++) { clock += 100; r.update(0.1); } };
      r.list.push({ id: 'horse', x: { pos: V(0, 0, 175) } }); look(100); say('he looks back at 175 m: still there', r.list.length === 1, gone); look(-100); say('he looks away: then it goes', r.list.length === 0, gone);
    } },
  // ---- the map's centre moves
  I4: { what: "nothing is thrown when the map's centre moves",
    cut: [['game/player/hero.js', 'if (a) { a.from.add(d); a.to.add(d); }', '']], cut2: [['game/solid.js', 'if (o) { o.x += d.x; o.z += d.z; }', '']],
    async run(M, say) {
      const V = vec(M), w = made(M, { dressFences: [[[100, 500, 4], [110, 500, 4]]] }), h = hero(M, w), s = h.state, g = h.game, none = { shift() {} };
      const shift = () => { const d = w.recentre(V(2300, 0, -10)); s.pos.add(d); g.root.position.add(d); M.HeroControl.prototype.shift.call(ctl, d); g.solid.shift(d); return d; };
      const ctl = { mount: none, rides: none, carry: none, hero: h.hero, moves: h.moves, acts: { busy: { kind: 'sit', pos: V(105, 4, -499), from: V(105, 4, -499) } } };
      s.pos.set(105, 4, -499.5); s.yaw = s.camYaw = Math.PI; h.moves.update(0.05, { ...STILL, jump: true }); const a = h.moves.action, to = a && a.to.clone(); for (let i = 0; i < 5; i++) h.moves.update(0.05, STILL);
      // a fallen man of the mission lies near by; the game's root moves with the centre
      const o = new M.THREE.Group(), n = { id: 'f', npcId: 'npc_f', pos: V(108, 4, -496), yaw: 0, obj: o, rig: null, height: 1.75, loaded: true, down: true }; const root = new M.THREE.Group(); root.add(o); o.position.copy(n.pos); o.rotation.z = Math.PI / 2; o.updateMatrixWorld(true); g.npcs.set('f', n); g.solid.step(0.05); const lay = n.pos.clone();
      const d = shift(); let most = 0, was = s.pos.clone(); for (let i = 0; i < 20 && h.moves.action; i++) { h.moves.update(0.05, STILL); most = Math.max(most, was.distanceTo(s.pos)); was = s.pos.clone(); } g.solid.step(0.05);
      say('in the middle of a vault: he lands where he should', !!a && d.length() > 900 && s.pos.distanceTo(to.add(d)) < 0.05 && most < 1, { off: a && +s.pos.distanceTo(to).toFixed(2), most: +most.toFixed(2) });
      say('his seat comes along', ctl.acts.busy.pos.distanceTo(V(105, 4, -499).add(d)) < 0.01); say('a fallen man lies where he lay', n.pos.distanceTo(lay) < 0.05, +n.pos.distanceTo(lay).toFixed(1));
    } },
  // ---- a deck over the river
  K2: { what: 'on a deck over deep water he stands, beside it he swims',
    cut: [['game/player/moves.js', 'return f !== null && f > WATER_Y - 0.08 && f - (WATER_Y - d) > 0.3 ? 0 : d;', 'return d;']],
    async run(M, say) {
      const h = hero(M, made(M)), s = h.state, deep = () => +h.moves.waterDepth(s.pos).toFixed(2);
      for (const [name, x, y, want] of [['on the deck', 500, 1.65, 'stand'], ['in the river beside it', 510, 0, 'swim']]) { s.pos.set(x, y, -330); for (let i = 0; i < 10; i++) { clock += 50; h.moves.update(0.05, STILL); } say(name, h.moves.mode === want && h.moves.swim === (want === 'swim') && deep() > 3, { mode: h.moves.mode, bed: deep() }); }
    } },
  // ---- the follow camera (main.js updateCamera itself) by a wall, on foot
  CAM: { what: 'on foot, pressed against a wall at his side, he stays in the picture',
    cut: [['game/camclear.js', 'if (straight < Math.min(NEAR_M, dist)) {', 'if (false) {']],
    async run(M, say) {
      for (const [name, w, at] of [['the made lane', made(M), [150, 102]], ['the town, the lane at 8.810, 9.638', await realWorld(M), [810.138, 638.62]]]) {
        if (!w) continue; let hid = 0, looks = 0, worst = 9, jump = 0; const first = [];
        for (let turn = 0; turn < 16; turn++) for (const side of [1, -1]) {
          const E = eye(M, w, at), s = E.s; s.camYaw = turn * Math.PI / 8; const d = E.V(-Math.cos(s.camYaw) * side, 0, Math.sin(s.camYaw) * side); for (let i = 0; i < 60 && !E.near.wallAhead(s.pos, d, 0.1); i++) s.pos.addScaledVector(d, 0.1);
          if (!E.near.wallAhead(s.pos, d, 0.3)) continue; s.yaw = Math.atan2(d.x, d.z); for (let i = 0; i < 60; i++) E.frame(); const r = E.see(), p = E.camera.position.clone(); E.frame(); jump = Math.max(jump, p.distanceTo(E.camera.position)); looks++; worst = Math.min(worst, r.d); if (w !== null && name.includes('town')) console.log('DIAG CAM', JSON.stringify({ turn, side, d: r.d, shown: r.shown, wall: r.wall, at: s.pos.toArray(), cam: E.camera.position.toArray(), yaw: s.camYaw, q: E.V(s.pos.x, s.pos.y + 1.55, s.pos.z).project(E.camera).toArray() })); if (!r.shown || r.wall) { hid++; first.push([turn, side, +r.d.toFixed(2), r.wall]); }
        }
        say(`${name}: ${looks} ways of standing at a wall`, looks >= 8 && !hid && jump < 0.01, { hidden: hid, nearest: +worst.toFixed(2), jump: +jump.toFixed(3), first: first.slice(0, 4) });
      }
    } },
  // ---- the same camera in a lane, on a horse: the rider is seen, not the thatch
  LANE: { what: 'riding through a lane the camera sees horse and rider, not the roofs',
    cut: [['main.js', 'if (hit) d = Math.min(d, Math.max(1.9, (d * hit.distance) / far - 0.3));', '']],
    async run(M, say) {
      // low eaves (2.3 m) on both sides.  The player looks along the lane and aslant over it, up to 50 degrees.  Not asked:
      // straight across the made lane (70 degrees), where the eave is 1.1 m from the horse; the camera comes no nearer than
      // 1.9 m, and there the eave still hides him.  In the town's lane that is a picture in ninety.
      const T = M.THREE, w0 = worldOf(M, [madeTile(M, 8, 9, () => 4, [[150, 104.5, 40, 1, 4, 6.6], [150, 99.5, 40, 1, 4, 6.6], [150, 103.6, 40, 1, 6.3, 6.42], [150, 100.4, 40, 1, 6.3, 6.42]])]);
      for (const [name, w, a, b] of [['the made lane', w0, [134, 102], [166, 102]], ['the town, the lane from 8.810, 9.640', await realWorld(M), [806, 640], [817, 640]]]) {
        if (!w) continue; let looks = 0, most = 0; const hid = {}, ray = new T.Raycaster();
        for (const [p, q] of [[a, b], [b, a]]) for (const off of [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9]) {
          const E = eye(M, w, p, true), s = E.s; s.camLift = 1.05; s.camFar = 1.15; s.yaw = Math.atan2(q[0] - p[0], -(q[1] - p[1])); s.camYaw = s.yaw + off; for (let i = 0; i < 60; i++) E.frame();
          for (let i = 0; i <= 90; i++) {
            s.pos.x = p[0] + (q[0] - p[0]) * i / 90; s.pos.z = -(p[1] + (q[1] - p[1]) * i / 90); s.pos.y = w.heightAt(s.pos, false); E.frame(); looks++;
            const e = E.camera.position, body = s.pos.clone().setY(s.pos.y + 1.3).sub(e), far = body.length(); ray.set(e, body.divideScalar(far)); ray.far = far - 0.2;
            if (ray.intersectObjects(E.near.solidsNear(s.pos), false).length) { const k = (p === a ? 'there ' : 'back ') + off; hid[k] = (hid[k] || 0) + 1; most = Math.max(most, hid[k]); }
          }
        }
        say(`${name}: ${looks} pictures`, looks > 1000 && most <= 5, { hidden_of_91: hid });
      }
    } },
  // ---- a phone held upright: the buttons only (the game is played sideways)
  UP: { what: 'no button lies on another, upright or sideways',
    cut: [['ui/touch_layout.js', 'const over = G.H > G.W ? ', 'const over = false ? ']],
    async run(M, say) {
      const L = M.layout, bad = []; let n = 0;
      for (const [W, H] of [[360, 640], [360, 740], [360, 800], [390, 844], [412, 915], [640, 360], [740, 360], [800, 360], [915, 412]]) for (const ts of [1, 1.25]) for (const compass of [false, true]) for (const set of L.SET_ORDER) {
        const G = L.geometry({ W, H, sa: { t: 0, r: 0, b: 0, l: 0 }, ts, compass }), slots = ['patra', 'heroes', 'quick', 'satchel', 'whistle', 'more'].filter((k) => k !== 'heroes' || W >= 740), B = [['pause', G.ML + G.pause / 2, G.MT + G.rowH / 2, G.pause], ['weapon', G.ML + G.pause + L.GAP + G.bt / 2, G.MT + G.rowH / 2, G.bt], ['stick', G.stick.x, G.stick.y, 2 * L.STICK_R]];
        for (const [k, [x, y]] of Object.entries(L.railPlaces(G, slots))) B.push([k, x, y, G.bt]); for (const [k, p] of Object.entries(L.placeSet(G, set, L.SETS[set].map((b) => b[0])))) B.push([k, p.x, p.y, p.s]);
        n++; B.forEach((a, i) => { if (a[1] < a[3] / 2 || a[1] > W - a[3] / 2) bad.push([W, H, ts, set, a[0], 'over the edge']); for (const b of B.slice(i + 1)) if (Math.min(a[1] + a[3] / 2, b[1] + b[3] / 2) - Math.max(a[1] - a[3] / 2, b[1] - b[3] / 2) > 1 && Math.min(a[2] + a[3] / 2, b[2] + b[3] / 2) - Math.max(a[2] - a[3] / 2, b[2] - b[3] / 2) > 1) bad.push([W, H, ts, compass, set, a[0], b[0]]); });
      }
      say(`${n} screens and sets of buttons`, !bad.length, { bad: bad.length, first: bad.filter((b, i) => i % Math.ceil(bad.length / 8) === 0) });
    } },
};
// the follow camera behind a hero who stands at `at` (metres in the tile), as main.js moves it
function eye(M, w, at, riding = false) {
  const V = vec(M), near = M.main.near({ world: w }), p = V(at[0], 0, -at[1]); p.y = w.heightAt(p, false); const s = { pos: p, yaw: 0, camYaw: 0, camPitch: -0.28, camDist: 4.2, speed: 0, view: 'follow' }, camera = new M.THREE.PerspectiveCamera(55, 2, 0.1, 500), hide = new M.NearHide(), obj = { visible: true };
  w.dressBlockers = () => []; const F = M.main.follow({ state: s, camera, world: w, solidsNear: near.solidsNear, ctl: { view: { camera: () => false }, mount: { riding, driving: false }, elephants: null } }), ray = new M.THREE.Raycaster();
  return { V, s, near, camera, frame: (dt = 1 / 30) => { clock += dt * 1000; F.updateCamera(dt); camera.updateMatrixWorld(true); hide.update(obj, V(s.pos.x, s.pos.y + 1.55, s.pos.z), camera); },
    see: () => { const head = V(s.pos.x, s.pos.y + 1.55, s.pos.z), d = head.distanceTo(camera.position), v = camera.position.clone().sub(head).divideScalar(d); ray.set(head, v); ray.far = d; const q = head.clone().project(camera); return { d, shown: obj.visible && Math.abs(q.x) < 0.95 && Math.abs(q.y) < 0.95 && q.z < 1, wall: ray.intersectObjects(near.solidsNear(s.pos), false).length > 0 }; } };
}


import path from 'node:path';
fs.mkdirSync('out', { recursive: true });
const M = await code(), town0 = await realWorld(M), spec = M.makeSpec(json('regions.json'), json('locations.json'));
const dump = (w, tag) => { const res = {}; for (const [k, x, y, r] of [['step', 832.1, 445.5, 9], ['lane', 810.138, 638.62, 16]]) { const o = res[k] = { x, y, r, ground: [], walls: [] }; for (const e of w.tiles.values()) { if (e.tile.x !== 8 || e.tile.y !== 9) continue; for (const [kk, m] of [['ground', e.ground], ['walls', e.collider]]) { const g = m.geometry, P = g.attributes.position, I = g.index ? g.index.array : null, n = I ? I.length : P.count; for (let q = 0; q < n; q += 3) { const T = [0, 1, 2].map((j) => { const v = I ? I[q + j] : q + j; return [P.getX(v), P.getY(v), P.getZ(v)]; }); const lo = [0, 2].map((a) => Math.min(...T.map((t) => t[a]))), hi = [0, 2].map((a) => Math.max(...T.map((t) => t[a]))); if (hi[0] < x - r || lo[0] > x + r || hi[1] < -y - r || lo[1] > -y + r) continue; o[kk].push(T.flat().map((v) => +v.toFixed(4))); } } } } fs.writeFileSync(`out/towns_${tag}.json`, JSON.stringify(res)); };
console.log('cleared near', JSON.stringify([...spec.pois.filter((p) => p.clear > 0).map((p) => [p.id, p.x, p.y, p.clear]), ...spec.spots.filter((q) => q[4] > 0)].filter((q) => { const [x, y] = typeof q[0] === 'string' || q[0] === undefined ? [q[1], q[2]] : q; return [[8.832, 9.4455], [8.81, 9.638]].some(([a, b]) => Math.hypot(a - x, b - y) < 0.12); })));
dump(town0, 'raw'); const show = (ok, t, i) => console.log(ok ? 'PASS' : 'FAIL', t, JSON.stringify(i));
console.log('== the tiles as they are'); await CHECKS.A5.run(M, show); await CHECKS.CAM.run(M, show);
clearGround(M, town0, spec); dump(town0, 'cleared'); console.log('== the story grounds cleared'); await CHECKS.A5.run(M, show); await CHECKS.CAM.run(M, show);
performance.now = real;
const { serve } = await import('./serve.mjs'), { createRequire } = await import('node:module'), pw = createRequire(import.meta.url)('playwright');
const server = await serve(0), browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage(); page.setDefaultTimeout(400000);
await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&encounters=0&dynres=0&title=0&events=0`); await page.waitForFunction(() => window.__preview && window.__preview.ready, null, { polling: 500 }); await page.evaluate(() => window.__preview.ui && window.__preview.ui.skipToPlay && window.__preview.ui.skipToPlay());
for (const [name, x, y, deg] of [['step_a', 8.8321, 9.4455, 0], ['step_b', 8.8321, 9.4455, 120], ['step_c', 8.8321, 9.4455, 240], ['lane_a', 8.810138, 9.63862, 0], ['lane_b', 8.810138, 9.63862, 90], ['lane_c', 8.810138, 9.63862, 225]]) {
  await page.evaluate(([a, b, d]) => window.__preview.placeKm(a, b, null, d), [x, y, deg]); await page.waitForFunction(() => window.__preview.game._game.world.tiles.has('t_08_09'), null, { polling: 300 }).catch(() => {}); await new Promise((r) => setTimeout(r, 9000));
  console.log(name, JSON.stringify(await page.evaluate(() => { const P = window.__preview, s = P.game._game.state, k = P.game._game.world.toWorldKm(s.pos); return { km: [k.x, k.y], y: s.pos.y }; }))); await page.screenshot({ path: `out/${name}.jpg`, type: 'jpeg', quality: 88 });
}
await browser.close(); server.close(); process.exit(0);
