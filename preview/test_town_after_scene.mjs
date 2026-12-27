// A town that is ready while a scene plays waits for the scene's end: its ground lies up to three metres higher than the far land, and
// from the line it came in the camera saw only earth (Karna made king of Anga, on a phone still downloading).  But it never waits while
// somebody waits for it: the camera up over a change of hero (the scene stands still till it is down), a loading screen, the dark of a cut
// road.  The page's own lines of main.js run here, with a world whose tiles are read at once.
//   node test_town_after_scene.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const SRC = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'src/main.js'), 'utf8');
let failed = 0; const say = (what, ok, extra) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${extra === undefined ? '' : ' ' + JSON.stringify(extra)}`); };
const line = (head) => { const l = SRC.split('\n').filter((x) => x.trimStart().startsWith(head)); if (l.length !== 1) { console.log(`FAIL main.js has ${l.length} lines "${head}", one is wanted: this check must be brought up to date`); process.exit(1); } return l[0].trim(); };
const part = (from, to) => { const a = SRC.indexOf(from), b = SRC.indexOf(to, a); if (a < 0 || b < 0) { console.log(`FAIL not found in main.js: ${from}`); process.exit(1); } return SRC.slice(a, b + to.length); };
const around = part('loadAroundKm: async (x, y, onProgress) => {', '\n  },').replace('loadAroundKm: ', 'const loadAroundKm = ').replace(/,$/, ';');
const streamed = part('world.load([t.id], {', '});').replace(/\.then\([\s\S]*$/, '');           // (as stream() asks for the next tile)

// cut: a word of the rule taken out, to see that this check would notice
function page(cut = null) {
  const state = { pos: { x: 0.5, y: 0.5 } }, ui = { mode: 'play' }, sys = { dark: null }, game = { cine: null, sys };
  // (two who ask for one tile wait for the same promise, as in world.js)
  const world = { tiles: new Map(), going: new Map(), toWorldKm: (p) => p, load: (ids, o) => Promise.all(ids.map((id) => { if (world.tiles.has(id)) return null; if (!world.going.has(id)) world.going.set(id, Promise.resolve().then(() => o.warm({})).then(() => { world.tiles.set(id, {}); world.going.delete(id); })); return world.going.get(id); })) };
  const manifest = { tiles: [{ id: 'here', x: 0, y: 0 }, { id: 'beside', x: 1, y: 0 }] };
  let code = [line('const inDark = '), line('const tileKm = '), line('let asked = '), line('const underScene = '), line('const sceneOver = '), around].join('\n');
  if (cut) { if (!code.includes(cut)) { say(`the rule has the words "${cut}"`, false); return null; } code = code.replace(cut, ''); }
  const make = new Function('world', 'game', 'state', 'ui', 'manifest', 'OPT', 'pause', 'warm', 'nextFrame', 'updateFarLand', `${code}\nreturn { loadAroundKm, stream: (t) => ${streamed} };`);
  const nothing = async () => {}, P = make(world, game, state, ui, manifest, {}, nothing, nothing, () => new Promise((ok) => setTimeout(ok, 1)), () => {});
  const wait = (ms = 60) => new Promise((ok) => setTimeout(ok, ms)), inNow = (id = 'here') => world.tiles.has(id);
  return { state, ui, sys, game, manifest, wait, inNow, around: P.loadAroundKm, stream: (i = 0) => { P.stream(manifest.tiles[i]); } };
}
const scene = { conv: 'c' };

{ const p = page(); p.stream(); await p.wait(); say('in play a town that is ready is put in at once', p.inNow()); }
{ const p = page(); p.game.cine = scene; p.stream(); await p.wait(); const during = p.inNow(); p.game.cine = null; await p.wait();
  say('in a scene the town he stands on waits, and comes in when the scene is over', !during && p.inNow(), { during, after: p.inNow() }); }
{ const p = page(); p.game.cine = scene; p.state.pos = { x: 0.9, y: 0.5 }; p.stream(1); await p.wait(); const near = p.inNow('beside'), q = page(); q.game.cine = scene; q.state.pos = { x: 0.5, y: 0.5 }; q.stream(1); await q.wait();
  say('a town 100 m from him waits too, one 500 m off does not', !near && q.inNow('beside'), { at_100: near, at_500: q.inNow('beside') }); }
{ const p = page(); p.game.cine = { ...scene, lent: true }; p.stream(); await p.wait(); say('the small picture of a talk is no scene: the town comes in', p.inNow()); }

// nobody waits for a town that waits for him
const asks = async (p) => { p.game.cine = scene; p.stream(); await p.wait(); const before = p.inNow(); let came = false; p.around(0.5, 0.5).then(() => { came = true; }); await p.wait(); return { before, came }; };
const loads = async (p) => { p.game.cine = scene; p.stream(); await p.wait(); const before = p.inNow(); p.ui.mode = 'loading'; await p.wait(); return { before, came: p.inNow() }; };
const dark = async (p) => { p.game.cine = scene; p.stream(); await p.wait(); const before = p.inNow(); p.sys.dark = { t: 0 }; await p.wait(); return { before, came: p.inNow() }; };
for (const [who, run, word] of [['somebody asks for the ground (a change of hero)', asks, 'asked || '], ['on a loading screen', loads, "ui.mode === 'loading' || "], ['in the dark of a cut road', dark, ' || inDark()']]) {
  const r = await run(page()); say(`in a scene, but ${who}: the town comes in`, !r.before && r.came, r);
  const c = page(word); if (c) { const w = await run(c); say(`  without "${word.trim()}" this check sees the lock`, !w.came, w); }
}
{ const p = page(); await asks(p); p.manifest.tiles.push({ id: 'later', x: 0, y: 1 }); p.stream(2); p.state.pos = { x: 0.5, y: 0.95 }; await p.wait(); say('once the asked ground is there, the next town waits for the scene again', !p.inNow('later')); }
console.log(failed ? `FAILED: ${failed}` : 'PASSED'); process.exit(failed ? 1 : 0);
