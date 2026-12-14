// Fully offline after the first load (docs/design/18-gta-research.md MO5): the page registers its service worker
// (site/sw.js, written by src/ui/make_sw.mjs at build time).  The worker keeps the page, the code, the fonts and the
// game data in a cache named by their version, and every model, texture and tile the game reads in a second cache
// named by the asset build; a new build makes new caches and drops the old ones.  The files read before the worker
// took over are handed to it once the world is in (their list from the browser's resource timing).  Saves stay in
// localStorage (a save is ~50 KB, the store holds ~5 MB): IndexedDB is not needed.
// Not here: the Android app (its files are in the APK, served on appassets.androidplatform.net, with no network), a
// page opened from a file, an insecure page, and a browser driven by a test unless it asks with ?sw=1.  ?sw=0: off.
// window.__preview.offline(): { state, version, cached, controlled } for the tests.
export function registerOffline(P, api) {
  const st = { state: 'off', version: null, assets: null, cached: 0, controlled: false, error: null };
  api.offline = () => ({ ...st, controlled: !!(navigator.serviceWorker && navigator.serviceWorker.controller) });
  const want = P.get('sw') === '1' || (P.get('sw') !== '0' && !navigator.webdriver);
  if (!want || !('serviceWorker' in navigator) || !window.isSecureContext || location.protocol === 'file:' || location.host === 'appassets.androidplatform.net') return st;
  try { performance.setResourceTimingBufferSize(4000); } catch { /* old browser */ }
  st.state = 'registering';
  const sw = navigator.serviceWorker;
  sw.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === 'cached') { st.cached = d.n; st.state = 'ready'; st.version = d.version; st.assets = d.assets; }
  });
  sw.register('sw.js').then(() => sw.ready).then((reg) => {
    st.state = 'active';
    // once everything is in: what was read before the worker was there goes into its caches
    const send = () => {
      const w = reg.active; if (!w) return;
      const here = location.origin;
      const urls = [...new Set(performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(here) && !/\/sw\.js$/.test(u)))];
      urls.push(location.href);
      w.postMessage({ type: 'cache', urls });
    };
    let n = 0;
    const wait = () => { if (api.ready || ++n > 200) send(); else setTimeout(wait, 1500); };
    wait();
  }).catch((e) => { st.state = 'error'; st.error = String(e && e.message || e); });
  return st;
}
