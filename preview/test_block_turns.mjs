// Block on the phone, several men about: a held Block turns the hero to the man who lifts his arm, also to one at his side or behind him
// (melee.js guardTurn, called by hero.js).  Before, the ring held him on one man and the blows of the others went past the block.
//   node test_block_turns.mjs        (no page: the real melee.js with a hero and foes of straw; the men of angry_road, a blow 0.7 s after the arm goes up)
import fs from 'node:fs'; import { buildSync } from 'esbuild';
const file = `.block_turns_${process.pid}.mjs`; buildSync({ entryPoints: ['src/game/player/melee.js'], bundle: true, format: 'esm', platform: 'node', outfile: file, external: ['three'], logLevel: 'error', loader: { '.txt': 'text' } });
let mod; try { mod = await import('./' + file); } finally { fs.rmSync(file, { force: true }); } const { Melee } = mod, THREE = await import('three');
let bad = 0, n = 0; const check = (what, ok, more = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what} ${more}`); };
const src = fs.readFileSync('src/game/player/hero.js', 'utf8'), turns = /mel\.guardTurn\(inp\.device === 'touch' && !!mel\.lock && !!aimAssist\(\)\);/.test(src) && /const faces = this\.melee\.guardOn \|\| this\.melee\.lock, lockYaw = faces && !this\.bow\.aiming;\s+if \(lockYaw\) \{ const p = faces\.pos\(_a\); s\.yaw = this\.melee\.guardYaw\(s\.yaw, lerpAngle\(s\.yaw, [^;]+Math\.min\(1, dt \* 10\)\), dt\)/.test(src);
check('hero.js: only on touch, with the ring on, a held Block turns him, and he turns as he turns to the ring', turns);
const D = 180 / Math.PI, off = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// men: [side in degrees, metres, when his arm goes up, or null]; the first is the ringed one.  Block goes down 0.4 s after the first arm.
function fight(men, { shield = false, hold = true, kind = 'mission', fps = 30, ringGone = null, touch = true, fallen = null } = {}) {
  let t = 100; const s = { pos: new THREE.Vector3(), yaw: 0, camYaw: 0 }, list = men.map(([side, d, up], i) => { const p = new THREE.Vector3(Math.sin(side / D) * d, 0, Math.cos(side / D) * d); return { id: 'm' + i, kind, up, blow: up === null ? null : up + 0.7, down: false, ref: { tac: { state: 'circle' } }, pos: (v) => v.copy(p), name: () => 'm' + i }; });
  const h = { state: s, game: null, weapons: { shieldOn: shield, def: { bala: [5] } }, moves: { bala: 100, spend(x) { this.bala -= x; return true; } }, mount: { riding: false }, sound() {}, say() {}, buzz() {}, tactics: null }, M = new Melee(h);
  M.now = () => t; M.foes = () => list; M.stagger = () => {}; M.lock = list[0]; const first = Math.min(...men.filter((m) => m[2] !== null).map((m) => m[2])), out = { took: [], jump: 0 };
  for (let k = 0; k < 5 * fps; k++) { const dt = 1 / fps; t += dt; const at = k * dt, y0 = s.yaw;
    for (const m of list) m.ref.tac.state = m.up === null || at < m.up || at > m.blow + 0.2 ? 'circle' : at < m.blow ? 'windup' : 'strike';
    M.setBlock(hold && at >= first + 0.4); if (ringGone !== null && at >= ringGone) M.lock = null; if (fallen !== null && at >= fallen) list[1].down = true; if (turns && M.guardTurn) M.guardTurn(touch && !!M.lock); out.seen = out.seen || !!M.guardOn; const face = M.guardOn || M.lock; if (!face) { out.free ??= at; continue; } const to = face.pos(new THREE.Vector3()); const want = s.yaw + off(Math.atan2(to.x, to.z), s.yaw) * Math.min(1, dt * 10); s.yaw = M.guardYaw ? M.guardYaw(s.yaw, want, dt) : want; out.jump = Math.max(out.jump, Math.abs(off(s.yaw, y0)) * D);
    for (const m of list) if (m.blow !== null && !m.hit && at >= m.blow) { m.hit = true; out.took.push(M.incoming(10, m)); out.on = M.guardOn && M.guardOn.id; } }
  out.ring = M.lock && M.lock.id; out.left = M.guardOn && M.guardOn.id; out.end = Math.round(off(s.yaw, Math.atan2(list[0].pos(new THREE.Vector3()).x, list[0].pos(new THREE.Vector3()).z)) * D); return out; }
const stopped = (x) => x <= 2;
for (const side of [70, -90, 120, 180, -165]) { const r = fight([[0, 1.6, null], [side, 1.7, 1]]); check(`a man at ${side} degrees strikes, the ringed one waits in front: the block stops it`, stopped(r.took[0]), `took ${r.took[0]} of 10`); check(`  he turns, he does not jump (${r.jump.toFixed(0)} degrees in one picture), the ring stays, and he is back on the ringed man after it`, r.jump < 28 && r.ring === 'm0' && Math.abs(r.end) < 3, `${r.end}`); }
{ const r = fight([[0, 1.6, null], [180, 1.7, 1]], { fps: 15 }); check('a slow phone, 15 pictures a second, a man behind: stopped, and the turn takes more than two pictures', stopped(r.took[0]) && r.jump < 55, `took ${r.took[0]}, ${r.jump.toFixed(0)} degrees`); }
{ const r = fight([[0, 6.5, null], [150, 1.6, 1], [-100, 1.6, null]]); check('the ringed man has gone back 6.5 m, one behind strikes: stopped', stopped(r.took[0]), `took ${r.took[0]}`); }
{ const r = fight([[0, 1.6, null], [100, 1.5, 1], [-100, 1.6, 1]]); check('two at once from two sides: the block stops the nearer one, the other one still hits', r.took.filter(stopped).length === 1 && r.took.includes(10), JSON.stringify(r.took)); }
{ const r = fight([[0, 1.6, null], [100, 1.5, 1], [-100, 1.6, 2.2]]); check('two, one after the other, Block held all the time: both stopped', r.took.every(stopped), JSON.stringify(r.took)); }
{ const r = fight([[0, 1.6, null], [170, 1.7, 1]], { hold: false }); check('no Block: the blow from behind hits as before, and he does not turn', r.took[0] === 10 && r.jump < 0.01, `took ${r.took[0]}`); }
{ const r = fight([[0, 1.6, null], [170, 5, 1]]); check('one who lifts his arm 5 m away does not turn him', r.jump < 0.01, `${r.jump}`); }
{ const a = fight([[0, 1.6, 1]]); check('one man alone: as before, nobody but the ring turns him', stopped(a.took[0]) && !a.on && a.jump < 0.01, JSON.stringify(a)); }
{ const r = fight([[0, 1.6, null], [170, 1.7, 1]], { ringGone: 1.6 }); check('the ring goes away while Block is still held and the other one strikes: he is let go in the same picture', r.seen && r.free !== undefined && r.free < 1.64 && !r.left, JSON.stringify(r)); }
{ const r = fight([[0, 14, null], [170, 1.7, 1]]); check('the ringed man is 14 m off, the only one near strikes from behind: stopped', stopped(r.took[0]), `took ${r.took[0]}`); }
{ const r = fight([[0, 1.6, null], [170, 1.7, 1]], { fallen: 1.55 }); check('the one he turned to falls, Block still held: back to the ringed one', r.seen && !r.left && Math.abs(r.end) < 3, JSON.stringify(r)); }
{ const r = fight([[0, 1.6, null], [170, 1.7, 1]], { touch: false }); check('keyboard and mouse: he does not turn', !r.seen && r.jump < 0.01, JSON.stringify(r)); }
{ const r = fight([[170, 1.6, 1], [0, 50, null]]), one = fight([[170, 1.6, 1]]); check('a duel with a second foe 50 m off stays a duel, picture by picture', !r.seen && r.jump === one.jump && r.took[0] === one.took[0], JSON.stringify([r, one])); }
{ const r = fight([[0, 1.6, null], [170, 1.7, 1]], { kind: 'spar' }); check('practice partners: as before', r.jump < 0.01 && !r.on, JSON.stringify(r)); }
console.log(bad ? `BLOCK TURNS: FAILED (${bad} of ${n})` : `BLOCK TURNS: ALL PASSED (${n})`); process.exit(bad ? 1 : 0);
