async function buffers(cdp) {
  await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
  let s = []; const on = (e) => s.push(e.chunk); cdp.on('HeapProfiler.addHeapSnapshotChunk', on); await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); cdp.off('HeapProfiler.addHeapSnapshotChunk', on);
  const H = JSON.parse(s.join('')); s = null; const N = H.nodes, Ed = H.edges, S = H.strings, nf = H.snapshot.meta.node_fields.length, et = H.snapshot.meta.edge_types[0], cnt = N.length / nf, iEC = H.snapshot.meta.node_fields.indexOf('edge_count');
  const first = new Uint32Array(cnt + 1); let a = 0; for (let i = 0; i < cnt; i++) { first[i] = a; a += N[i * nf + iEC]; } first[cnt] = a;
  const par = new Int32Array(cnt).fill(-1), pe = new Int32Array(cnt).fill(-1); par[0] = 0; const isWeak = new Map(), weakName = (n) => { let v = isWeak.get(n); if (v === undefined) isWeak.set(n, v = /WeakMap/.test(S[n])); return v; };
  let q = [0], late = []; const run = (strict) => { for (let k = 0; k < q.length; k++) { const i = q[k]; for (let e = first[i]; e < first[i + 1]; e++) { const ty = et[Ed[e * 3]]; if (ty === 'weak') continue; const j = Ed[e * 3 + 2] / nf; if (par[j] !== -1) continue; if (strict && ty !== 'element' && ty !== 'hidden' && weakName(Ed[e * 3 + 1])) { late.push([i, e, j]); continue; } par[j] = i; pe[j] = e; q.push(j); } } };
  run(true); q = []; for (const [i, e, j] of late) if (par[j] === -1) { par[j] = i; pe[j] = e; q.push(j); } run(false);
  const G = new Map(); let tot = 0;
  for (let i = 0; i < cnt; i++) { const size = N[i * nf + 3], name = S[N[i * nf + 1]]; if (!/JSArrayBufferData/.test(name)) continue; tot += size; const p = []; let j = i; while (j && p.length < 40) { const e = pe[j]; if (e < 0) break; const ty = et[Ed[e * 3]]; if (ty !== 'element' && ty !== 'hidden') p.push(S[Ed[e * 3 + 1]].replace(/ \/ part of key.*WeakMap.*/, '~weak').replace(/\d+/g, '#').slice(0, 40)); j = par[j]; }
    const k = p.filter((x) => !/^(backing_store|buffer|elements|properties|table|map|context|value|__proto__|array|children|previous|extension|first|next|scope|native_context|parameters_and_registers|#)$/.test(x)).slice(0, 7).join(' < '); const v = G.get(k) || [0, 0]; v[0]++; v[1] += size; G.set(k, v); }
  return { tot, G };
}
const mb = (x) => (x / 1048576).toFixed(2);
const top = ({ tot, G }, n = 45) => [`buffers ${mb(tot)} MB`, ...[...G].sort((x, y) => y[1][1] - x[1][1]).slice(0, n).map(([k, v]) => `${v[0]} ${mb(v[1])} ${k}`)].join('\n');
const diff = (A, B, n = 25) => { const L = []; for (const k of new Set([...A.G.keys(), ...B.G.keys()])) { const a = A.G.get(k) || [0, 0], b = B.G.get(k) || [0, 0]; if (Math.abs(b[1] - a[1]) > 100000) L.push([b[1] - a[1], b[0] - a[0], k]); } return [`diff ${mb(B.tot - A.tot)} MB`, ...L.sort((x, y) => Math.abs(y[0]) - Math.abs(x[0])).slice(0, n).map((l) => `${l[1]} ${mb(l[0])} ${l[2]}`)].join('\n'); };

const { open, ride, sleep } = await import('./measure_smooth.mjs'); const { memory } = await import('./mem_probe.mjs'); const { NO_PAINT } = await import('./long_frames.mjs'); const { buffers, top, diff } = await import('/tmp/claude-0/heap2.mjs');
const x = await open({ step: process.env.STEP ?? '', ram: +(process.env.RAM ?? 2), query: '&title=1&stream=1' }), { page, cdp, E, draw } = x; await page.touchscreen.tap(400, 180); await E(() => window.__preview.ui.skipToPlay()); await sleep(14000);
console.log(await E(async () => { const m = await (await fetch('assets/manifest.json')).json(); return JSON.stringify({ phone_pack: m.phone_pack || null, tiles: m.tiles.length }); }));
let was = null; const row = async (n) => { await draw(3); await sleep(1500); console.log('##', n, JSON.stringify(await memory(page, cdp)), JSON.stringify(await E(() => { const w = window.__preview.game._game.world; return { tiles: [...w.tiles.keys()], props: w.props.models.size }; }))); const B = await buffers(cdp); console.log(was ? diff(was, B) : ''); if (!was || process.env.TOP) console.log(top(B, was ? 25 : 60)); was = B; };
await row('start'); const ids = ['loc_hastinapura_west_gate', 'loc_varanavata', 'loc_hastinapura_west_gate', 'loc_kampilya_market', 'loc_hastina_royal_road'];
for (let k = 0; k < +(process.env.N || 3); k++) { await E(ride, [ids, 40, 120]); await sleep(4000); await row('ride ' + (k + 1)); }
console.log(await E(() => window.__preview.errors.slice(0, 5))); await x.close();
