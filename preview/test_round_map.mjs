// The round map (docs/design/27-better-map.md, 9.4; src/ui/radar.js, radar_draw.js), without a browser: how far it looks, which signs it shows, the way
// that ends behind him, how large it is and where, its three modes and their words, and what is drawn (a canvas that writes down each call): the river, the
// streets, a block as one flat shape with its top 2 px up, the way 5 px wide, the two sheets of a picture; no sign on another, no bare ground at a gallop.
//   node preview/test_round_map.mjs
import * as THREE from 'three';
let failed = 0; const check = (n, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n}${d === undefined ? '' : ' ' + JSON.stringify(d).slice(0, 300)}`); };
class Path { constructor() { this.r = []; this.p = 0; this.q = []; } rect(...a) { this.r.push(a); } moveTo(...a) { this.p++; this.q.push([a]); } lineTo(...a) { this.p++; this.q[this.q.length - 1].push(a); } arc() { this.p++; } closePath() {} }
const canvas = () => {
  const log = [], st = { m: [1, 0, 0, 1, 0, 0] }, cv = { width: 360, height: 360, style: {}, log };
  const own = { canvas: cv, setTransform: (...a) => { st.m = a; }, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w }), putImageData: (im) => { cv.px = im; }, getImageData: () => { cv.flushed = log.length; return { data: [0, 0, 0, 0] }; }, measureText: () => ({ width: 50 }), createRadialGradient: () => ({ addColorStop() {} }) };
  const x = new Proxy(own, { get: (o, k) => (k in o ? o[k] : k in st ? st[k] : (...a) => { log.push({ k, a, m: st.m, fill: st.fillStyle, stroke: st.strokeStyle, w: st.lineWidth }); }), set: (o, k, v) => { st[k] = v; return true; } });
  cv.getContext = () => x; return cv;
};
globalThis.Path2D = Path; globalThis.document = { createElement: canvas, body: { dataset: {}, classList: { toggle() {}, contains: () => false } }, documentElement: { lang: 'en', style: { setProperty() {} } } }; globalThis.innerWidth = 800; globalThis.innerHeight = 360;
const D = await import('./src/ui/radar_draw.js'), { Radar } = await import('./src/ui/radar.js'), { geometry } = await import('./src/ui/touch_layout.js'), { radarMode, applyCss, defaults } = await import('./src/ui/settings.js'), { HMW } = await import('./src/ui/hudmode_words.js');
const C = D.COL;

// ---- how far: 150 m on foot (also running), 230 m at a canter, 420 m at a gallop, a slow change
{ const r = [D.reachFor(0, false), D.reachFor(6.6, false), D.reachFor(3.6, true), D.reachFor(7.2, true), D.reachFor(12.2, true), D.reachFor(11.1, true)].map(Math.round);
  check('it looks 150 m far on foot, 230 m at a canter, 420 m at a gallop', r.join() === '150,150,150,230,420,420', r); }

// ---- which signs
{ const q = (id, kind, d, dot) => ({ id, d, dot, b: { kind } }), goal = q('obj:1', 'objective', 900), L = [q('a', 'shop', 90), q('b', 'temple', 40), q('c', 'side', 60), q('giver:x', 'giver', 700), q('giver:y', 'giver', 30), goal, q('e', 'enemy', 20), q('f', 'smith', 10)];
  const p = D.choose(L, goal.b, 'giver:x');
  check('of eight marks: the goal, the next story and the two nearest others; foes are dots', p.goal === goal && p.next.id === 'giver:x' && p.others.map((e) => e.id).join() === 'f,giver:y' && p.dots.length === 1, { others: p.others.map((e) => e.id) });
  const w = D.choose([q('s', 'shop', 5), q('t', 'inn', 6), q('w', 'witness', 120)], null, null); check('a witness who runs comes before a shop', w.others[0].id === 'w' && w.others.length === 2);
  const kinds = ['objective', 'giver', 'side', 'shop', 'smith', 'stable', 'gamble', 'temple', 'inn', 'npc', 'horse', 'elephant', 'view', 'post', 'waypoint'].map((kind) => D.pictureOf({ kind })); check('each kind of sign has a picture, no letter', !kinds.includes('dot') && new Set(kinds).size >= 12 && D.pictureOf({ kind: 'side', job: 'archery', letter: 'A' }) === 'bow', kinds); }

// ---- the way: what he passed is gone
{ const rt = [{ x: 0, y: 0 }, { x: 0, y: 0.02 }, { x: 0, y: 0.1 }, { x: 0.1, y: 0.1 }];
  check('the way begins at him: a bend he has passed 5 m aside is no longer drawn', D.wayAhead(rt, { x: 0.005, y: 0.05 }) === 2 && D.wayAhead(rt, { x: 0, y: 0 }) === 1 && D.wayAhead(rt, { x: 0.004, y: 0.099 }) === 3); }

// ---- its size and place: 104 px on a phone 360 px high; the buttons left of it where they were (686: 800 - 12 - 94 - 8)
{ const G = (W, H, o = {}) => geometry({ W, H, sa: { t: 0, r: 0, b: 0, l: 0 }, ...o }), a = G(800, 360), air = 800 - a.RR - a.R - a.railR;
  check('104 px on a screen of 800 x 360, the small buttons in their old places, 4 px of air left', a.R === 104 && a.railR === 686 && air === 4, { R: a.R, rail: a.railR, air });
  const bad = []; for (const [W, H] of [[568, 320], [640, 360], [667, 375], [740, 360], [851, 393], [915, 412], [360, 740], [412, 915]]) for (const hud of [0.75, 1, 1.3, 1.5]) { const g = G(W, H, { hud }); if (W - g.RR - g.R - g.railR < 3.5 || g.RT + g.R > g.barsT || g.barsT + 54 > H - 180 * g.u - 8 && H < W && g.R > 72) bad.push([W, H, hud, g.R]); }
  check('on every phone and HUD size: clear of the buttons left of it, of the bars and of the big buttons under it', !bad.length, bad); }

// ---- the three modes
{ const m = ['round', 'strip', 'fade'].map((radar_mode) => radarMode({ hud_mode: 'fade', radar_mode })), old = ['classic', 'compass', 'fade'].map((hud_mode) => radarMode({ hud_mode, radar_mode: '' }));
  check('three modes; who never chose keeps what his HUD setting gave him', m.join() === 'round,strip,fade' && old.join() === 'round,strip,fade' && defaults().radar_mode === '', { m, old });
  const keys = ['s_radar_mode', ...['round', 'strip', 'fade'].flatMap((k) => ['rm_' + k, 'rm_note_' + k])], hi = /[\u0900-\u097f]/; check('their words in English and Hindi', keys.every((k) => HMW.en[k] && !hi.test(HMW.en[k]) && hi.test(HMW.hi[k] || '')) && HMW.hi.rm_round === 'गोल नक्शा' && HMW.hi.rm_strip === 'दिशा पट्टी' && HMW.hi.rm_fade === 'अपने आप छिपे'); }

// ---- the ground: a river across a square, a hill
const n = 65, H = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = Math.abs(i - 32) < 3 ? -2 : 4 + (i > 45 ? (55 - Math.abs(i - 55)) * 9 - 45 * 9 : 0);
// what the outlines hold (m2): a yard in a block goes round the other way and is taken off
const inside = (P) => Math.abs(P.q.reduce((s, l) => s + l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + (p[0] * q[1] - q[0] * p[1]) / 2; }, 0), 0));
{ // a block that stands askew, with a yard, and a house that touches it by a corner only: three outlines round what were dozens of stripes (the line round each stripe was seen on the page close up)
  const Q = 400, m = new Uint8Array(Q * Q), c = Math.cos(0.4), s = Math.sin(0.4); let cells = 0;
  for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const x = i - 200, y = j - 200, u = Math.abs(x * c + y * s), v = Math.abs(-x * s + y * c); if (u < 60 && v < 40 && !(u < 20 && v < 12)) m[j * Q + i] = 1; }
  let far = 0; for (let k = 0; k < Q * Q; k++) if (m[k]) { cells++; if (k > far) far = k; } for (let j = 1; j < 5; j++) for (let i = 1; i < 5; i++) { m[far + j * Q + i] = 1; cells++; }
  const r = D.rects(m, 1); check('a block askew on the map is one outline (and one round its yard), not a pile of stripes', r && r.n === 3 && r.path.r.length === 0 && Math.abs(inside(r.path) - cells * 6.25) < 1, r && { n: r.n, m2: inside(r.path), cells: cells * 6.25 });
  for (let k = 0; k < Q * Q; k++) m[k] = (k * 7919) % 3 ? 1 : 0; let ms = 1e9; for (let n = 0; n < 3; n++) { const t0 = performance.now(); D.rects(m, 1); ms = Math.min(ms, performance.now() - t0); } check('and the worst square there can be is done in a moment', ms < 150, Math.round(ms)); }
{ const w = D.below(H, n, 1000 / 64, 0.65), m2 = w.area.r.reduce((s, r) => s + r[2] * r[3], 0); check('the river is one shape with its bank line', m2 > 55000 && m2 < 100000 && w.edge.p > 200, { m2: Math.round(m2), bank: w.edge.p }); }

// ---- a town wall stays, a fence of 20 m goes
{ const m = new Uint8Array(400 * 400); for (let i = 50; i < 350; i++) if (i % 40) m[60 * 400 + i] = 2; for (let i = 100; i < 108; i++) m[200 * 400 + i] = 2; for (let i = 200; i < 206; i++) m[i] = 2; D.crumbs(m);
  check('a town wall stays (also in pieces, and one that goes on in the next square), a fence is no mark', m[60 * 400 + 51] === 2 && m[60 * 400 + 349] === 2 && m[202] === 2 && m[200 * 400 + 103] === 0); }

// ---- a round hill, 120 m high: light from the north-west, its other side dark; and two squares of other fineness agree along their edge
{ const hill = (m, x0) => { const n = m + 1, st = 1000 / m, h = new Float32Array(n * n), N = new Float32Array(n * n * 3), f = (x, y) => 5 + 120 * Math.exp(-((x - 1000) ** 2 + (y - 500) ** 2) / 45000); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = x0 + i * st, y = j * st, dx = (f(x + st, y) - f(x - st, y)) / 2 / st, dy = (f(x, y + st) - f(x, y - st)) / 2 / st, l = Math.hypot(dx, 1, dy); h[k] = f(x, y); N[k * 3] = -dx / l; N[k * 3 + 1] = 1 / l; N[k * 3 + 2] = dy / l; }
    const im = D.ground(h, n, st, (k, o) => { o.farm = o.sand = o.forest = o.snow = o.town = 0; }, N).px; return (x, y) => { const i = Math.round((x - x0) / st), j = Math.round(y / st), p = ((m - j) * n + i) * 4; return [...im.data.slice(p, p + 3)]; }; };
  const W = hill(32, 0), E = hill(64, 1000), sum = (c) => c[0] + c[1] + c[2], nw = sum(W(875, 625)), se = sum(E(1125, 375)), gap = Math.max(...[...Array(33).keys()].map((j) => Math.abs(sum(W(1000, j * 31.25)) - sum(E(1000, j * 31.25)))));
  check('a hill has the light on its north-west side and a dark south-east side; no step between two squares', nw - se > 90 && gap < 40, { nw, se, gap }); }

// ---- a picture of it: a town of four blocks, the river, the way
const tile = { tile: { id: 't', x: 8, y: 9 }, group: new THREE.Group(), place: { buildings: [[400, 400], [464, 400], [400, 464], [464, 464]].map(([x, y]) => ({ kind: 'town_block', box: [x, y, x + 55, y + 55] })), trees: [], fields: [] }, cleared: true };
{ // (each block: eight houses round a yard)
  const st = new THREE.Group(); st.name = 'static'; for (const { box: b } of tile.place.buildings) for (let i = 0; i < 9; i++) if (i !== 4) { const m = new THREE.Mesh(new THREE.BoxGeometry(14, 5, 14).translate(b[0] + 9 + (i % 3) * 18.5, 2, -(b[1] + 9 + Math.floor(i / 3) * 18.5)), new THREE.MeshBasicMaterial()); m.material.name = 'mud'; st.add(m); }
  tile.group.add(st);
  const N = 101, g = new THREE.PlaneGeometry(1000, 1000, 100, 100).rotateX(-Math.PI / 2).translate(500, 0, -500), p = g.attributes.position; for (let i = 0; i < N * N; i++) p.setY(i, p.getX(i) > 550 && p.getX(i) < 600 ? -2 : 4); tile.ground = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); tile.group.add(tile.ground); }
const world = { tiles: new Map([['t', tile]]), origin: { x: 8, y: 9 }, tileAt: (x, y) => (Math.floor(x) === 8 && Math.floor(y) === 9 ? tile : null), toWorldKm: (p) => ({ x: 8 + p.x / 1000, y: 9 - p.z / 1000 }) };
const blips = new Map([['obj:1', { kind: 'objective', pos: { x: 8.46, y: 9.9 } }], ['giver:x', { kind: 'giver', pos: { x: 8.1, y: 9.46 } }], ['s1', { kind: 'side', pos: { x: 8.9, y: 9.46 } }], ['s2', { kind: 'side', pos: { x: 8.05, y: 9.1 } }], ['m', { kind: 'shop', pos: { x: 8.47, y: 9.48 } }], ['u', { kind: 'temple', pos: { x: 8.4602, y: 9.571 } }]]);
const seesHim = { pos: { x: 8.48, y: 9.5 }, yaw: 0, meter: 0.4 }, game = { hud: { blips, t: (k) => k }, blipPos: (b) => b.pos, f0ToKm: (p) => p, sys: { foes: () => [{ pos: { x: 8.45, y: 9.5 }, obj: 1 }] }, stealthWatchers: () => new Map([[seesHim, []]]), campaign: { next: () => ({ id: 'x' }) }, runner: { busy: false } };
const cv = canvas(), state = { pos: new THREE.Vector3(459.5, 4, -459.5), yaw: Math.PI }, cam = new THREE.PerspectiveCamera(), r = new Radar({ cv, world, state, camera: cam, manifest: { pois: [] }, game: () => game, waypoint: () => null, phone: true });
r.painter.pump = () => false; r.pump = () => { r.target = r.targetKm(); r.route = [{ x: 8.4595, y: 9.4595 }, { x: 8.4595, y: 9.6 }, { x: 8.46, y: 9.9 }]; r.routeOk = true; };
for (let i = 0; i < 400 && !(r.pieces.sheet && r.pieces.sheet.rev === r.pieces.rev && !r.pieces.job && !(r.pieces.todo || []).length); i++) { r.pieces.lookT = -1e9; r.draw(1000 + i * 100); }
{ const u = 360 / 104, sq = r.pieces.map.get('8,9'), S = r.pieces.sheet;
  check('the four blocks are four flat shapes, their yards closed, the streets between them open', sq && sq.blockN === 4 && Math.abs(inside(sq.block) - 4 * 55 * 55) < 1200, sq && { n: sq.blockN, m2: inside(sq.block) });
  const G = S.pic[0].canvas.log, T = S.pic[1].canvas.log, by = (L, col) => L.filter((q) => q.k === 'fill' && q.fill === col).length;
  check('their colours: water #2f6f8f with the bank #173f55, streets #f2e4c0, blocks #b98a63, tops #d4a67c', C.water === '#2f6f8f' && C.bank === '#173f55' && C.street === '#f2e4c0' && C.side === '#b98a63' && C.top === '#d4a67c' && by(G, C.water) && by(G, C.street) && by(G, C.side) && by(T, C.top) && G.some((q) => q.k === 'stroke' && q.stroke === C.bank));
  check('the sheets are painted step by step, none left for the picture that uses them', S.pic.every((x) => x.canvas.flushed === x.canvas.log.length), S.pic.map((x) => x.canvas.log.length - x.canvas.flushed));
  cv.log.length = 0; const made = r.pieces.stats.sheets; r.draw(90000); const im = cv.log.filter((q) => q.k === 'drawImage'), way = cv.log.filter((q) => q.k === 'stroke' && q.stroke === '#ffbf2e');
  check('a picture lays down two sheets and paints nothing else of the land, the tops 2 px higher', im.length === 2 && Math.abs(im[0].m[5] - im[1].m[5] - 2 * u) < 1e-6 && r.pieces.stats.sheets === made && !cv.log.some((q) => q.k === 'fill' && [C.side, C.top, C.street, C.water].includes(q.fill)), { images: im.length, up: im[1] && +((im[0].m[5] - im[1].m[5]) / u).toFixed(2) });
  check('the way is 5 px of gold #ffbf2e with a dark edge', way.length === 1 && Math.abs(way[0].w - 5 * u) < 0.01 && cv.log.some((q) => q.k === 'stroke' && q.stroke === C.ink && Math.abs(q.w - 7.4 * u) < 0.01), way.map((q) => +(q.w / u).toFixed(2)));
  const s = r.testApi().state();
  check('on the rim only the goal, with its metres, and the next story; the far work only on the map screen; no half sign under the goal', s.signs.edge === 2 && s.signs.goal === 'objective' && s.signs.text === '441\u00a0m' && s.signs.next === 'giver:x' && s.signs.others === 1, s.signs);
  check('one on guard who sees him has a red cone, a foe has a dot', s.cones === 1 && s.foes === 1 && cv.log.some((q) => q.k === 'fill' && q.fill === 'rgba(224,40,24,0.55)')); }
// ---- no two signs on each other: the goal (it never moves), its metres, the next story, the N and two others, for any two directions
if (D.settle) { const u = 360 / 104, c = 180, rim = 176, edge = rim - (D.SIGN_PX / 2 + 5) * u, bad = [], far = (a) => ({ x: c + Math.cos(a) * 900, y: c + Math.sin(a) * 900, out: true }), rad = Math.PI / 180; let n = 0, moved = 0, was = {};
  // (measured here anew from what is drawn: a sign 14 px across, the N 12.4, the words 5 px to each side of their line)
  const hit = (p, q, r) => Math.hypot(p[0] - q[0], p[1] - q[1]) < r * u, onWords = (p, w, half, r) => Math.hypot(Math.max(0, Math.abs(p[0] - w[0]) - half), Math.max(0, Math.abs(p[1] - w[1]) - 5 * u)) < r * u;
  for (const inside of [false, true]) for (let g = 0; g < 360; g += 5) for (let x = 0; x < 360; x += 5) for (let nn = 0; nn < 360; nn += 24) {
    const goal = inside ? { x: c + Math.cos(g * rad) * 70, y: c + Math.sin(g * rad) * 70, out: false } : far(g * rad), half = inside ? 0 : 20.6 * u, near = (a, d) => ({ x: c + Math.cos(a) * d, y: c + Math.sin(a) * d, out: false });
    const s = D.settle({ c, u, rim, goal, next: x % 10 ? near(x * rad, 78) : far(x * rad), others: [near(g * rad + 0.2, 100), near(x * rad, 128)], half, north: nn * rad, was }); was = s.was; n++;
    const at = inside ? [goal.x, goal.y] : [c + Math.cos(g * rad) * edge, c + Math.sin(g * rad) * edge]; if (!hit(s.goal, at, 0.01)) moved++;
    const list = [[s.goal, 7], [s.next, 7], [s.north, 6.2], ...s.others.filter(Boolean).map((q) => [q, 7])]; for (let i = 0; i < list.length; i++) { for (let j = 0; j < i; j++) if (hit(list[i][0], list[j][0], list[i][1] + list[j][1])) bad.push([g, x, nn, i, j]); if (s.words && onWords(list[i][0], s.words, half, list[i][1])) bad.push([g, x, nn, i, 'words']); }
    if (half && !s.words) bad.push([g, x, nn, 'no words']); }
  check('no sign lies on another, for any two directions and any north; the goal keeps its place', !bad.length && !moved, { n, bad: bad.length, first: bad.slice(0, 3), moved }); }
else check('no sign lies on another, for any two directions and any north; the goal keeps its place', false);

// ---- a gallop over open land, the land's squares never ready and the worker slow (3 s an answer): no point of the round map is bare, in no picture
{ const { makeSpec } = await import('./src/land/spec.js'), { LandFn } = await import('./src/land/height.js'), { buildChunk } = await import('./src/land/build.js'), fs = await import('node:fs'), J = (f) => JSON.parse(fs.readFileSync(new URL('../game/world/' + f, import.meta.url)));
  const spec = makeSpec(J('regions.json'), J('locations.json')), fn = new LandFn(spec); spec.settlements = []; const F = buildChunk(fn, -24, -20, 64, 128, 0, false), at = (array) => ({ array }); let clock = 0; const wait = [];
  const land = { spec, fn, terrain: { chunks: new Map(), far: { userData: { x0: -24, y0: -20, segs: 128, cell: 0.5 }, geometry: { attributes: { position: at(F.pos), normal: at(F.nrm), color: at(F.col), aux: at(F.aux) } } } }, towns: { time: () => 0, parts: () => null, of: () => null },
    worker: { busy: () => 0, run: (m) => new Promise((ok) => wait.push({ t: clock + 3, ok: () => ok({ chunk: buildChunk(fn, m.x0, m.y0, m.size, m.segs, 0, false) }) })) } };
  const w2 = { tiles: new Map(), origin: { x: 0, y: 0 }, land, tileAt: () => null, toWorldKm: (p) => ({ x: p.x / 1000, y: -p.z / 1000 }) }, cv2 = canvas(), st2 = { pos: new THREE.Vector3(), yaw: Math.PI }, x0 = 6.6, y0 = 8.7;
  const g2 = { hud: { blips: new Map(), t: (k) => k }, blipPos: (b) => b.pos, f0ToKm: (p) => p, sys: { foes: () => [] }, campaign: null, c: { heroControls: { mount: { riding: true, driving: false } } } };
  const R2 = new Radar({ cv: cv2, world: w2, state: st2, camera: new THREE.PerspectiveCamera(), manifest: { pois: [] }, game: () => g2, waypoint: () => null, phone: true }); R2.painter.pump = () => false; R2.pump = () => { R2.route = null; R2.target = null; };
  // does a picture laid down with transform m and place a = [img, x, y, w, h] cover this point?
  const over = ({ m, a }, x, y) => { const det = m[0] * m[3] - m[1] * m[2], X = x - m[4], Y = y - m[5], u = (X * m[3] - Y * m[2]) / det, v = (Y * m[0] - X * m[1]) / det, W = a[3] || a[0].width, H = a[4] || a[0].height; return u >= a[1] && v >= a[2] && u <= a[1] + W && v <= a[2] + H; };
  const full = (img, pts) => { if (img.px) { const d = img.px.data; for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return false; return true; } return img.log.some((q) => q.k === 'drawImage' && full(q.a[0], []) && pts.every(([x, y]) => over(q, x, y))); };
  const corners = [[1, 1], [511, 1], [1, 511], [511, 511]], rim = [...Array(36).keys()].map((i) => [180 + Math.cos(i / 5.73) * 172, 180 + Math.sin(i / 5.73) * 172]), seen = R2.pieces.region || {}; const bareAt = []; let bare = 0, pics = 0, fine = 0, reach = 0;
  // (the clock goes 0.1 s from picture to picture, and with the work in one)
  const real = performance.now.bind(performance); let from = real(); performance.now = () => 1e6 + clock * 1000 + real() - from;
  for (let i = 0; i < 1500; i++) { clock = i * 0.1; from = real(); for (const q of wait.filter((e) => e.t <= clock)) { wait.splice(wait.indexOf(q), 1); q.ok(); } await new Promise((ok) => setImmediate(ok)); const s = clock * 12.2 / 1000; st2.pos.set((x0 + s) * 1000, 4, -(y0 + s * 0.15) * 1000);
    R2.speed = 12.2; for (const q of [cv2, ...(R2.pieces.back || []).map((x) => x.canvas)]) if (q !== cv2 ? !R2.pieces.paint : true) q.log.length = 0; R2.draw(i * 100); if (i < 2) continue;          // (the first two pictures: the low mesh is read)
    pics++; reach = Math.max(reach, R2.R); fine += seen.now ? 1 : 0; const im = cv2.log.filter((q) => q.k === 'drawImage'); if (!rim.every(([x, y]) => im.some((q) => over(q, x, y) && full(q.a[0], corners)))) { bare++; bareAt.push(i); } }
  delete performance.now;
  check('at a gallop, 420 m to each side, no point is bare in any picture', !bare && reach > 415, { pics, bareAt, reach: Math.round(reach), fine, sheets: R2.pieces.stats.sheets });
  const L2 = [...R2.pieces.map.values()], wet = L2.filter((p) => p.water).length; check('the squares come without the drawn land (it is slow there): their river too, and no square has a ground picture with an edge of its own', L2.length > 6 && wet > 0 && L2.every((p) => !p.img), { squares: L2.length, wet });
  check('new sheets no oftener than every 100 m', R2.pieces.stats.sheets <= 19, R2.pieces.stats.sheets); }
// ---- a built tile among open land: its ground fades out at its rim
{ const p = r.pieces, was = world.land; world.land = { spec: { settlements: [], roads: [] }, terrain: { chunks: new Map() } }; const it = p.tile(tile, { x: 8, y: 9 }); let q; do q = it.next(); while (!q.done); world.land = was; const px = q.value.img.px, N = px.width, al = (i, j) => px.data[(j * N + i) * 4 + 3];
  check('a built tile among open land: its ground fades out at its rim, no hard edge', al(0, 50) === 0 && al(50, 0) === 0 && al(N - 1, 50) === 0 && al(3, 50) < 160 && al(50, 50) === 255, [al(0, 50), al(3, 50), al(50, 50)]); }
// ---- the map page opens with him elsewhere than where the way was made (the game stands still): no line from him through the houses to the old bend, the new way as soon as it is found
{ const nav = r.nav, own = r.pump, at = r.planAt, goal = { x: 8.46, y: 9.9, kind: 'objective' }, line = [{ x: 8.3, y: 9.2 }, { x: 8.32, y: 9.3 }, { x: 8.46, y: 9.9 }]; delete r.pump; r.targetKm = () => goal; r.nav = { stats: { buildMs: 0, lastMs: 0 }, plan: function* () { for (let t = performance.now(); performance.now() - t < 12;) yield; return [{ x: 8.4595, y: 9.4595 }, { x: 8.46, y: 9.9 }]; } }; r.felt = null;
  r.route = line; r.routeOk = true; r.job = null; r.planAt = { t: -1e9, x: 8.3, y: 9.2, tx: goal.x, ty: goal.y, kind: 'objective' }; r.pump(performance.now(), 1, true); const first = r.route, busy = !!r.job; for (let i = 0; i < 40 && r.job; i++) r.pump(performance.now(), 4, true); const then = r.route; r.nav = nav; r.pump = own; r.planAt = at; delete r.targetKm;
  check('the map opened after a jump shows no old way through the houses, and soon the new one', first === null && busy && then && then.length === 2 && Math.abs(then[0].x - 8.4595) < 1e-6, { first: first && first.length, busy, then: then && then.length }); }
console.log(failed ? `FAILED ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
