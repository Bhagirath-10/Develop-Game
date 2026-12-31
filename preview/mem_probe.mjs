// What the page holds in memory, counted from outside the page's own code, so that old and new builds are counted the same way
// (test_memory.mjs, test_long_frames.mjs, measure_smooth.mjs).
//   await ctx.addInitScript(MEM_INIT)            before the page is opened: every texture, buffer, picture, canvas and sound is counted from then on
//   await memory(page, cdp)                      after a full garbage collection, in MB:
//     tex      the pictures on the GPU: width x height x bytes a point, with their smaller copies (mipmaps)      texN  how many
//     buf      the corners and triangle lists on the GPU                                                          bufN
//     rb       the drawing buffers the page made itself
//     bitmaps  decoded pictures still held by the page (ImageBitmap; a second copy of what is on the GPU)
//     canvas   2D canvases that are alive (4 bytes a point)
//     audio    decoded sounds (4 bytes a sample)
//     arrays   ArrayBuffers of the page (corners kept after upload, files, the collision trees)
//     heap     JavaScript objects
//     page     arrays + heap + bitmaps + canvas + audio;   all: page + tex + buf + rb
export const MEM_INIT = () => {
  // (held weakly: what the page forgets without a word is freed by the browser at its next big clean-up, and is not counted)
  const weakly = () => { const W = new WeakMap(), S = new Set(); return { get: (x) => (W.get(x) || {}).v, set(x, v) { let e = W.get(x); if (!e) { e = { r: new WeakRef(x) }; W.set(x, e); S.add(e); } e.v = v; }, delete(x) { const e = W.get(x); if (e) { S.delete(e); W.delete(x); } }, * [Symbol.iterator]() { for (const e of S) { const x = e.r.deref(); if (x) yield [x, e.v]; else S.delete(e); } }, * values() { for (const [, v] of this) yield v; }, get size() { let n = 0; for (const x of this) if (x) n++; return n; } }; };
  const M = window.__mem = { tex: weakly(), buf: weakly(), rb: weakly(), bmp: new Set(), cv: new Set(), au: new Set(), up: { tex: 0, texB: 0, buf: 0, bufB: 0 } };
  const GL = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype; if (!GL) return;
  const BPP = { 0x8058: 4, 0x8C43: 4, 0x1908: 4, 0x8051: 3, 0x1907: 3, 0x8229: 1, 0x822B: 2, 0x881A: 8, 0x881B: 6, 0x8814: 16, 0x8815: 12, 0x822D: 2, 0x822F: 4, 0x822E: 4, 0x8230: 8, 0x8C3A: 4, 0x8C3D: 4, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x8236: 4, 0x823C: 8, 0x8D70: 16, 0x8D7C: 4, 0x8033: 2, 0x8034: 2, 0x8D62: 2, 0x1909: 1, 0x1906: 1, 0x190A: 2, 0x1903: 1 };
  const isDepth = (f) => f === 0x1902 || f === 0x84F9;
  const bpp = (f) => BPP[f] || (isDepth(f) ? 4 : 4);
  const cur = new WeakMap(), st = (gl) => { let s = cur.get(gl); if (!s) cur.set(gl, (s = { unit: 0, t: new Map(), b: new Map(), r: null })); return s; };
  const wrap = (k, f) => { const o = GL[k]; if (!o) return; GL[k] = function (...a) { const r = o.apply(this, a); try { f.call(this, r, a, st(this)); } catch { /* not counted */ } return r; }; };
  const dim = (t) => (t >= 0x8515 && t <= 0x851A ? 0x8513 : t), bound = (s, t) => s.t.get(s.unit + '|' + dim(t));
  const wh = (x) => (x ? [x.videoWidth || x.naturalWidth || x.width || 0, x.videoHeight || x.naturalHeight || x.height || 0] : [0, 0]);
  wrap('activeTexture', (r, [u], s) => { s.unit = u; });
  wrap('bindTexture', (r, [t, x], s) => { s.t.set(s.unit + '|' + t, x); });
  wrap('bindBuffer', (r, [t, x], s) => { s.b.set(t, x); });
  wrap('bindRenderbuffer', (r, [t, x], s) => { s.r = x; });
  const put = (x, key, bytes, w, h) => { if (!x) return; let e = M.tex.get(x); if (!e) M.tex.set(x, (e = { L: new Map(), w: 0, h: 0, k: 1 })); e.L.set(key, bytes); if (w > e.w) { e.w = w; e.h = h; } };
  wrap('texStorage2D', (r, [t, n, f, w, h], s) => { let b = 0; for (let i = 0; i < n; i++) b += Math.max(1, w >> i) * Math.max(1, h >> i) * bpp(f); put(bound(s, t), 's', b * (dim(t) === 0x8513 ? 6 : 1), w, h); });
  wrap('texStorage3D', (r, [t, n, f, w, h, d], s) => { let b = 0; for (let i = 0; i < n; i++) b += Math.max(1, w >> i) * Math.max(1, h >> i) * d * bpp(f); put(bound(s, t), 's', b, w, h); });
  wrap('texImage2D', (r, a, s) => { const [t, l, f] = a; const [w, h] = a.length >= 8 ? [a[3], a[4]] : wh(a[5]); put(bound(s, t), t + '/' + l, w * h * bpp(f), w, h); M.up.tex++; M.up.texB += w * h * 4; });
  wrap('texImage3D', (r, a, s) => { const [t, l, f, w, h, d] = a; put(bound(s, t), t + '/' + l, w * h * d * bpp(f), w, h); });
  wrap('texSubImage2D', (r, a) => { const [w, h] = a.length >= 9 ? [a[4], a[5]] : wh(a[6]); M.up.tex++; M.up.texB += w * h * 4; });
  wrap('compressedTexImage2D', (r, a, s) => { const [t, l, , w, h] = a; put(bound(s, t), t + '/' + l, (a[6] && a[6].byteLength) || 0, w, h); });
  wrap('generateMipmap', (r, [t], s) => { const e = M.tex.get(bound(s, t)); if (e && !e.L.has('s')) e.k = 4 / 3; });
  wrap('deleteTexture', (r, [x]) => { M.tex.delete(x); });
  const size = (d) => (typeof d === 'number' ? d : d ? d.byteLength : 0);
  wrap('bufferData', (r, a, s) => { const x = s.b.get(a[0]); const n = a.length > 4 && a[4] ? a[4] * a[1].BYTES_PER_ELEMENT : size(a[1]); if (x) M.buf.set(x, n); if (x && window.__memTrace) { Error.stackTraceLimit = 30; (M.from = M.from || new WeakMap()).set(x, new Error().stack); } M.up.buf++; M.up.bufB += n; });
  wrap('bufferSubData', (r, a) => { M.up.buf++; M.up.bufB += a.length > 4 && a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : size(a[2]); });
  wrap('deleteBuffer', (r, [x]) => { M.buf.delete(x); });
  wrap('renderbufferStorage', (r, [, f, w, h], s) => { if (s.r) M.rb.set(s.r, w * h * bpp(f)); });
  wrap('renderbufferStorageMultisample', (r, [, n, f, w, h], s) => { if (s.r) M.rb.set(s.r, Math.max(1, n) * w * h * bpp(f)); });
  wrap('deleteRenderbuffer', (r, [x]) => { M.rb.delete(x); });
  const cib = window.createImageBitmap; if (cib) window.createImageBitmap = (...a) => cib.apply(window, a).then((b) => { M.bmp.add(new WeakRef(b)); return b; });
  const ce = Document.prototype.createElement; Document.prototype.createElement = function (n, ...a) { const e = ce.call(this, n, ...a); if (String(n).toLowerCase() === 'canvas') M.cv.add(new WeakRef(e)); return e; };
  const AC = window.BaseAudioContext && BaseAudioContext.prototype; if (AC) {
    const d = AC.decodeAudioData; AC.decodeAudioData = function (...a) { const p = d.apply(this, a); if (p && p.then) p.then((b) => M.au.add(new WeakRef(b)), () => {}); return p; };
    const c = AC.createBuffer; AC.createBuffer = function (...a) { const b = c.apply(this, a); M.au.add(new WeakRef(b)); return b; };
  }
  const live = (S, f) => { let n = 0, b = 0; for (const r of S) { const x = r.deref(); if (!x) { S.delete(r); continue; } const v = f(x); if (v) { n++; b += v; } } return [n, b]; };
  M.read = () => {
    let tex = 0, buf = 0, rb = 0; for (const e of M.tex.values()) { let b = 0; for (const x of e.L.values()) b += x; tex += b * e.k; } for (const x of M.buf.values()) buf += x; for (const x of M.rb.values()) rb += x;
    const bm = live(M.bmp, (b) => b.width * b.height * 4), cv = live(M.cv, (c) => c.width * c.height * 4), au = live(M.au, (b) => b.length * b.numberOfChannels * 4);
    return { tex, texN: M.tex.size, buf, bufN: M.buf.size, rb, bitmaps: bm[1], bitmapsN: bm[0], canvas: cv[1], canvasN: cv[0], audio: au[1], audioN: au[0], up: { ...M.up } };
  };
  M.canvases = () => { const S = new Map(); for (const r of M.cv) { const c = r.deref(); if (!c) continue; const k = `${c.width}x${c.height}${c.id ? '#' + c.id : ''}`; S.set(k, (S.get(k) || 0) + 1); } return [...S].map(([k, n]) => k + ' x ' + n); };
  // whose vertex buffers are alive (window.__memTrace = 1 from the start, a page with its functions' names)
  M.owners = (n = 20) => { const S = new Map(); for (const [b, x] of M.buf) { const k = ((M.from && M.from.get(b)) || '').split('\n').slice(2).map((l) => (/at (?:async )?(?:new )?([\w.$]+)/.exec(l) || [])[1]).filter((f) => f && !/^(update|createBuffer|WebGL|renderObject|projectObject|setupVertex|Object\.(update|setup|get)|initGeometry)/.test(f)).slice(0, 9).join(' < '), v = S.get(k) || [0, 0]; v[0]++; v[1] += x; S.set(k, v); } return [...S].sort((a, b) => b[1][1] - a[1][1]).slice(0, n).map(([k, v]) => `${v[0]} ${(v[1] / 1048576).toFixed(1)} MB ${k}`); };
  // the sizes that take the most: "1024x1024 x 31: 165 MB"
  M.sizes = (n = 14) => { const S = new Map(); for (const e of M.tex.values()) { let b = 0; for (const x of e.L.values()) b += x; const k = `${e.w}x${e.h}`, v = S.get(k) || [0, 0]; v[0]++; v[1] += b * e.k; S.set(k, v); } return [...S].sort((a, b) => b[1][1] - a[1][1]).slice(0, n).map(([k, v]) => `${k} x ${v[0]}: ${(v[1] / 1048576).toFixed(1)} MB`); };
};
const MB = (x) => +(x / 1048576).toFixed(1);
export async function memory(page, cdp) {
  await cdp.send('HeapProfiler.enable').catch(() => {}); for (let i = 0; i < 2; i++) { await cdp.send('HeapProfiler.collectGarbage').catch(() => {}); await page.evaluate(() => new Promise((ok) => setTimeout(ok, 50))); }
  const h = await cdp.send('Runtime.getHeapUsage'), m = await page.evaluate(() => window.__mem.read());
  const o = { tex: MB(m.tex), texN: m.texN, buf: MB(m.buf), bufN: m.bufN, rb: MB(m.rb), bitmaps: MB(m.bitmaps), bitmapsN: m.bitmapsN, canvas: MB(m.canvas), canvasN: m.canvasN, audio: MB(m.audio), audioN: m.audioN, arrays: MB(h.backingStorageSize || 0), heap: MB(h.usedSize) };
  o.page = +(o.arrays + o.heap + o.bitmaps + o.canvas + o.audio).toFixed(1); o.all = +(o.page + o.tex + o.buf + o.rb).toFixed(1); return o;
}
// the real size of the page's process and of the GPU's (Linux: the share of each page of memory, PSS), in MB
export async function processes(browser) {
  const fs = await import('node:fs'), s = await browser.newBrowserCDPSession(), { processInfo } = await s.send('SystemInfo.getProcessInfo'), o = {}; await s.detach();
  for (const p of processInfo) { if (!/renderer|GPU/i.test(p.type)) continue; try { const m = /^Pss:\s+(\d+)/m.exec(fs.readFileSync(`/proc/${p.id}/smaps_rollup`, 'utf8')); const k = /GPU/i.test(p.type) ? 'gpu_process' : 'page_process'; o[k] = Math.max(o[k] || 0, Math.round(m[1] / 1024)); } catch { /* gone */ } }
  return o;
}
