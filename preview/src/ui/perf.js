// The performance readout (Settings > Display > Show performance): a small box in the top right corner over every
// screen, with what the owner needs to tune the game for his phone.  Take a screenshot and send it:
//   FPS and the time between frames (average and worst of the last two seconds), the main thread's JS a frame,
//   the quality tier and the phone tier's step, the drawing size, draw calls and triangles a frame,
//   the GPU's name, the device's memory and cores, the load times (title, play, everything) and the long tasks.
// It is made only when switched on, and costs one small text update twice a second.
const CSS = `
.perf-box { position: fixed; top: max(6px, env(safe-area-inset-top)); right: max(6px, env(safe-area-inset-right)); z-index: 9999;
  pointer-events: none; font: 600 11px/1.35 ui-monospace, Menlo, Consolas, 'Roboto Mono', monospace; color: #f4ead6;
  background: rgba(12, 8, 4, 0.78); border: 1px solid rgba(255, 211, 110, 0.55); border-radius: 6px; padding: 5px 8px;
  white-space: pre; max-width: 46vw; overflow: hidden; text-shadow: 0 1px 1px #000; }
.perf-box b { color: #ffd36e; font-weight: 700; }
@media (max-height: 520px) { .perf-box { font-size: 9px; padding: 3px 6px; max-width: 40vw; background: rgba(12, 8, 4, 0.7); } }
.perf-box .bad { color: #ff8a6e; } .perf-box .ok { color: #9fe08a; }
`;

const num = (v, d = 0) => (v === null || v === undefined || Number.isNaN(v) ? '–' : Number(v).toFixed(d));
const secs = (ms) => (ms === undefined || ms === null ? '…' : (ms / 1000).toFixed(1) + ' s');
const kilo = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n || 0));
// the phone's heat as the page reads it (thermal.js): headroom or status from the app, or a test's stand-in
const heat = (t) => (t && t.heat !== null && t.heat !== undefined ? ` · heat ${Number(t.heat).toFixed(2)}` : '');
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

// stats(): main.js api.quality() plus { long, programs, textures, ready, ui }
export function createPerfOverlay(stats) {
  let box = null, on = false, t = 0;
  const show = (yes) => {
    on = !!yes;
    if (on && !box) {
      if (!document.getElementById('perf-css')) { const st = document.createElement('style'); st.id = 'perf-css'; st.textContent = CSS; document.head.appendChild(st); }
      box = document.createElement('div'); box.className = 'perf-box'; box.dataset.ui = 'perf'; document.body.appendChild(box);
    }
    if (box) box.style.display = on ? '' : 'none';
    if (on) { t = 0; update(); }
  };
  const update = () => {
    let q; try { q = stats(); } catch { return; }
    const fps = q.frameMs ? 1000 / q.frameMs : q.fps;
    const cls = fps >= 27 ? 'ok' : fps >= 20 ? '' : 'bad';
    const L = q.load || {};
    const mem = navigator.deviceMemory ? navigator.deviceMemory + ' GB' : '? GB';
    const step = q.stepName ? ` · ${q.stepName}` : '';
    const lines = [
      `<b>RATHAYUGA performance</b>`,
      `<span class="${cls}">FPS ${num(fps, 1)}</span>  frame ${num(q.frameMs, 1)} ms (worst ${num(q.frameMax)})`,
      `JS ${num(q.js, 1)} ms/frame (worst ${num(q.jsMax)})  cap ${q.cap || 'none'}`,
      `tier ${esc(q.tier)}${esc(step)}${q.auto ? ' (auto)' : ''}${q.mode && q.mode !== 'auto' ? ' · ' + esc(q.mode) : ''}${q.battery ? ' · battery' : ''}${q.warm ? ' · <span class="bad">warm</span>' : ''}${heat(q.thermal)}`,
      `draw ${q.buffer ? q.buffer[0] + 'x' + q.buffer[1] : '–'} (scale ${num(q.dynScale, 2)}, DPR ${num(window.devicePixelRatio, 2)})`,
      `draws ${num(q.calls)}  triangles ${kilo(q.triangles)}`,
      `shaders ${num(q.programs)}  textures ${num(q.textures)}${q.view ? `  view ${q.view} m` : ''}`,
      ...(q.pacing ? [`new shaders ${esc(q.pacing.state)} · waiting ${num(q.pacing.waiting)} · first draws ${num(q.pacing.first)} · held ${num(q.pacing.held)}`] : []),
      `GPU ${esc((q.gpu || '?').replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 52))}`,
      `memory ${mem} · ${navigator.hardwareConcurrency || '?'} cores · ${window.innerWidth}x${window.innerHeight} css px`,
      `load: title ${secs(L.title)} · play ${secs(L.play)} · all ${secs(L.all)}${q.streaming ? ' (loading)' : ''}`,
      `long tasks ${num(q.long && q.long.n)} (worst ${num(q.long && q.long.max)} ms)`,
    ];
    box.innerHTML = lines.join('\n');
  };
  // every frame from main.js: the text changes twice a second
  const tick = (now) => { if (!on || now - t < 500) return; t = now; update(); };
  return { show, tick, get on() { return on; }, text: () => (box ? box.textContent : '') };
}
