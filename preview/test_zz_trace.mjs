// probe: what the longest tasks of a scene's start do, in processor time
import { phonePage } from './phone_page.mjs'; await phonePage(); const { open, ride, sleep } = await import('./measure_smooth.mjs'), { watch, NO_PAINT } = await import('./long_frames.mjs');
const ONLY = (process.env.ONLY || 'still,places,body,parts,smooth').split(','), FRAME = +(process.env.FRAME || 7);
// tasks over 100 ms on a phone 4 times slower, and the longest one (ms of this machine)
const LIMIT = { first_town: [10, 140], market: [14, 100], ride: [45, 110], map: [4, 170], menus: [3, 60], scene: [30, 140], fight: [30, 170], battle: [35, 170] };
let bad = 0; const check = (what, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${d === undefined ? '' : ' ' + JSON.stringify(d)}`); };
const start = async (o = {}) => { const x = await open({ step: '', ram: 2, query: '&title=1&stream=1' + (o.query || ''), demand: false, mem: false, init: NO_PAINT, ...o }); await x.page.waitForFunction(() => window.__preview.perf.marks.all, null, { polling: 500 }); await x.page.touchscreen.tap(400, 180); await x.E(() => { window.__preview.three.renderer.debug.checkShaderErrors = false; window.__preview.ui.skipToPlay(); }); await sleep(12000); return x; };          // (shaders are read back for faults only in a test, never on a phone: main.js)

const x = await start(), { page, cdp, E } = x; void cdp; const go = (p) => E((q) => window.__preview.game.teleport(q), p);
      const stage = (m, st, place) => E(async ([m, st, place]) => { const P = window.__preview, G = P.game, g = G._game; if (g.runner.busy) g.runner.quit(); const c = G.campaign(); await c.jumpToMission(m); await c.start(m); for (let i = 0; i < 40 && !(g.runner.ctx && g.runner.ctx.def.id === m); i++) { await new Promise((r) => setTimeout(r, 500)); if (i % 8 === 7) g.runner.start(m); } if (!g.runner.ctx) throw new Error('not started: ' + m); G.teleport(place); if (st) G.army().jump(st); G.teleport(place); g.sys.hpFloor = 60; }, [m, st, place]);

const CATS = ['disabled-by-default-devtools.timeline', 'devtools.timeline', 'v8', 'disabled-by-default-v8.cpu_profiler', 'disabled-by-default-v8.gc', 'toplevel', '__metadata'];
const traced = async (name, fn) => {
  await x.browser.startTracing(page, { categories: CATS }); await fn(); const ev = JSON.parse(String(await x.browser.stopTracing())).traceEvents;
  const mains = new Set(ev.filter((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain').map((e) => e.pid + '/' + e.tid)), M = ev.filter((e) => mains.has(e.pid + '/' + e.tid)), T = M.filter((e) => e.name === 'RunTask' && e.ph === 'X').sort((a, b) => (b.tdur || 0) - (a.tdur || 0));
  // the profile
  const nodes = new Map(), samples = []; let start = 0, t = 0; for (const e of ev.filter((e) => e.name === 'Profile' || e.name === 'ProfileChunk').sort((a, b) => a.ts - b.ts)) { const d = e.args.data; if (e.name === 'Profile') { if (!start) { start = d.startTime; t = start; } continue; } const cp = d.cpuProfile || {}; for (const n of cp.nodes || []) nodes.set(n.id, n); (cp.samples || []).forEach((id, i) => { t += (d.timeDeltas || [])[i] || 0; samples.push([t, id, (d.timeDeltas || [])[i] || 0]); }); }
  console.log('PART', name, 'tasks', T.length, 'samples', samples.length, 'worst', T.slice(0, 6).map((e) => Math.round(e.tdur / 1000) + '/' + Math.round(e.dur / 1000)).join(' '));
  for (const W of T.slice(0, 3)) {
    console.log('TASK', name, 'cpu', Math.round(W.tdur / 1000), 'wall', Math.round(W.dur / 1000), 'at', Math.round((W.ts - M[0].ts) / 1000));
    for (const e of M.filter((e) => e !== W && e.ph === 'X' && e.ts >= W.ts && e.ts < W.ts + W.dur && (e.tdur || e.dur || 0) > 4000).sort((a, b) => a.ts - b.ts).slice(0, 40)) console.log('  EV', e.name, 'cpu', Math.round((e.tdur || 0) / 1000), 'wall', Math.round(e.dur / 1000), JSON.stringify(e.args || {}).slice(0, 160));
    const w = new Map(); for (const [ts, id, d] of samples) if (ts >= W.ts && ts <= W.ts + W.dur) for (let i = id; i != null && nodes.has(i); i = nodes.get(i).parent) w.set(i, (w.get(i) || 0) + d / 1000);
    const kids = new Map(); for (const [id] of w) { const p = nodes.get(id).parent; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(id); } const show = (id, dep) => { const n = nodes.get(id), c = n.callFrame, v = w.get(id); if (v < 5 || dep > 44) return; console.log('  ' + ' '.repeat(dep) + (c.functionName || ':' + c.lineNumber) + ' ' + Math.round(v)); for (const k of (kids.get(id) || []).sort((a, b) => w.get(b) - w.get(a))) show(k, dep + 1); }; for (const r of kids.get(undefined) || []) show(r, 0);
  }
};
try {
  await go('loc_hastinapura_west_gate'); await sleep(9000); await go('loc_hastina_royal_road'); await sleep(5000); await E(ride, [['loc_hastinapura_west_gate', 'loc_hastina_royal_road', 'loc_hastinapura_palace_gate'], 7, 500]); await sleep(1500);
  await traced('scene', async () => { await stage('ch06_a_bride_comes_to_hastinapura', 'arrival', 'loc_vidura_house'); await sleep(9000); });
} finally { await x.close(); }
process.exit(0);
