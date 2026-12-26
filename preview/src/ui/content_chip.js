// A small chip on the title, the menus and the pause screen while the phone app downloads the rest of the world
// (src/ui/content.js, doc 18 MO4): how far it is and how big, that it waits for a network, or that the phone is full.  It never blocks anything and is not
// shown in play; when the download is done there, one short toast says so.  Nothing at all on a page that has
// everything (the desktop page, the web).
// PREVIEW TRANSLATION: the Hindi is made for the review page, not yet checked by a translator.
const W = {
  en: { get: 'Downloading world {n}% of {m} MB', wait: 'More world when online', full: 'No space on the phone', done: 'World ready' },
  hi: { get: 'संसार आ रहा है: {m} MB का {n}%', wait: 'इंटरनेट मिलने पर और संसार', full: 'फ़ोन में जगह नहीं है', done: 'संसार तैयार' },
};
const CSS = `
.ct-chip { position: fixed; left: max(14px, env(safe-area-inset-left)); bottom: max(12px, env(safe-area-inset-bottom)); z-index: 60; pointer-events: none;
  display: none; align-items: center; gap: 8px; padding: 6px 12px 6px 10px; border-radius: 999px; background: rgba(14, 10, 6, 0.72);
  border: 1px solid rgba(243, 208, 138, 0.28); color: #efe3c8; font: 500 12.5px/1 system-ui, sans-serif; letter-spacing: 0.02em; }
.ct-chip.on { display: flex; }
.ct-chip.hi { font-family: var(--deva, system-ui), sans-serif; }
.ct-chip i { position: relative; width: 46px; height: 4px; border-radius: 2px; background: rgba(255, 255, 255, 0.16); overflow: hidden; }
.ct-chip i b { position: absolute; left: 0; top: 0; bottom: 0; background: #e3a72f; border-radius: 2px; }
.ct-chip.wait i b, .ct-chip.full i b { background: rgba(239, 227, 200, 0.45); }
.ct-chip.done i, .ct-chip.wait.none i { display: none; }
`;
const MENUS = new Set(['title', 'menu', 'pause', 'who']);

export function contentChip(ui, content) {
  const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
  const box = document.createElement('div'); box.className = 'ct-chip'; box.dataset.ui = 'content_chip';
  box.innerHTML = '<i><b></b></i><span></span>';
  document.body.appendChild(box);
  const bar = box.querySelector('b'), label = box.querySelector('span');
  let shown = '', doneAt = 0, wasReady = null, toasted = false;
  const tick = () => {
    const c = content.state();
    if (!c.split || !c.bridge) { box.classList.remove('on'); return; }
    const lang = ui.lang === 'hi' ? 'hi' : 'en', w = W[lang];
    if (wasReady === null) wasReady = c.ready;            // in from an earlier launch: nothing to say
    if (c.ready && !wasReady) { wasReady = true; doneAt = performance.now(); }
    const menu = MENUS.has(ui.mode);
    // the toast in play, once, when the download is done
    if (doneAt && !toasted && ui.mode === 'play' && ui.game && ui.game.hud) { toasted = true; ui.game.hud.toast(w.done, 2.5); }
    const busy = !c.ready, fresh = doneAt && performance.now() - doneAt < 6000;
    const on = menu && (busy || fresh);
    box.classList.toggle('on', on);
    if (!on) return;
    const moving = c.packs.some((p) => p.state === 'downloading' || p.state === 'checking');
    const kind = c.ready ? 'done' : c.full ? 'full' : !c.online && !moving ? 'wait' : 'get';
    const pct = Math.min(99, Math.floor(c.fraction * 100));
    const text = c.ready ? w.done : kind === 'full' ? w.full : kind === 'wait' ? w.wait : w.get.replace('{n}', pct).replace('{m}', Math.max(1, Math.round(c.bytes / 1e6)));
    const key = kind + text + lang + !c.got;
    if (key !== shown) {
      shown = key; label.textContent = text;
      box.className = 'ct-chip on ' + kind + (c.got ? '' : ' none') + (lang === 'hi' ? ' hi' : '');
    }
    bar.style.width = `${Math.round(c.fraction * 100)}%`;
  };
  setInterval(tick, 500);
  return { tick };
}
