// The twelve rooms built without a page, and what is wrong in them (test_town_doors.mjs)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url'; import { build } from 'esbuild';
export async function stage() {
  const f = path.join(os.tmpdir(), `rooms_${process.pid}.mjs`); await build({ entryPoints: [path.join(import.meta.dirname, 'src/game/town_rooms.js')], bundle: true, format: 'esm', outfile: f, loader: { '.txt': 'text' }, define: { 'import.meta.env': '{}' }, logLevel: 'error' }); globalThis.document = globalThis.document || { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {} }), createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => (k === 'canvas' ? null : () => ({ addColorStop() {}, data: [] })), set: () => true }), style: {} }), body: { dataset: {} } };
  let M; try { M = await import(pathToFileURL(f)); } finally { fs.rmSync(f, { force: true }); } const { ROOMS, buildRoom } = M;
  const rooms = [], g = { c: { base: '' }, manifest: {} };
  for (const [id, o] of Object.entries(ROOMS)) {
    const wrong = []; const t0 = performance.now(), R = buildRoom(g, id, false), ms = Math.round(performance.now() - t0); let tris = 0, draws = 0; R.group.traverse((m) => { if (m.isMesh && m.name !== 'room_wall') { draws++; tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; } });
    const [W, D] = R.half, free = (x, z, pad = 0.26) => Math.abs(x) < W - pad && Math.abs(z) < D - pad && !R.solids.some((s) => Math.hypot(s[0] - x, s[1] - z) < s[2] + pad), men = o.people;
    for (const q of men) { if (!free(q.x, q.z, 0.3)) wrong.push([q.char, 'stands in a thing']); } for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) if (Math.hypot(men[i].x - men[j].x, men[i].z - men[j].z) < 1.2) wrong.push(['two people', 'in one place']);
    // everything he can come to from where he enters (a grid of 15 cm; the people stand in his way too)
    const S = 0.15, key = (i, j) => i * 1000 + j, seen = new Set(), ok = (x, z) => free(x, z) && !men.some((q) => Math.hypot(q.x - x, q.z - z) < 0.55), at = (i, j) => [i * S, j * S], I = [Math.round(o.come[0] / S), Math.round(o.come[1] / S)]; if (!ok(...at(...I))) wrong.push(['the way in', 'is not free']);
    const L = [I]; seen.add(key(...I)); while (L.length) { const [i, j] = L.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + a, j + b); if (!seen.has(k) && ok(...at(i + a, j + b))) { seen.add(k); L.push([i + a, j + b]); } } }
    const spots = [...men.map((q, i) => [i ? 'talk' + i : 'talk', q.x, q.z, 2.2]), ...o.spots]; for (const [k, x, z, r] of spots) { let any = false; for (const q of seen) { const i = Math.round(q / 1000), j = q - i * 1000; if (Math.hypot(i * S - x, j * S - z) < r - 0.1) { any = true; break; } } if (!any) wrong.push([k, 'he cannot come to it']); }
    for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) { const d = Math.hypot(spots[i][1] - spots[j][1], spots[i][2] - spots[j][2]); if (d < 1.6) wrong.push([spots[i][0], spots[j][0], 'too near: ' + d.toFixed(2)]); }
    rooms.push({ id, wrong, tris: Math.round(tris), draws, ms, area: +(seen.size * S * S).toFixed(1) });
  } return { rooms, say: '' };
}
