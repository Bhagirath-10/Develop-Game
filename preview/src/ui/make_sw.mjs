// Writes site/sw.js, the page's service worker (src/ui/offline.js registers it; doc 18 MO5).  Run by `npm run build`
// after the bundle.  Two caches, each named by a version made here from the files themselves:
//   ry-core-<v>    the page, the code, the fonts, the game data (precached at install); v = a hash of their bytes
//   ry-assets-<a>  models, textures, tiles: kept as the game reads them (cache first); a = a hash of the asset list
//                  (manifest.json and every file's path and size)
// A new build makes a new worker; it takes over at once and deletes the caches of the old versions.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SITE = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(HERE, '../../site');
const rel = (f) => path.relative(SITE, f).split(path.sep).join('/');
function walk(d, out = []) {
  if (!fs.existsSync(d)) return out;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name);
    if (e.isDirectory()) walk(f, out); else out.push(f);
  }
  return out;
}
const core = ['index.html', 'app.js'].map((f) => path.join(SITE, f)).filter((f) => fs.existsSync(f));
core.push(...walk(path.join(SITE, 'fonts')).filter((f) => f.endsWith('.woff2')));
if (fs.existsSync(path.join(SITE, 'assets/manifest.json'))) core.push(path.join(SITE, 'assets/manifest.json'));
core.push(...walk(path.join(SITE, 'assets/game')).filter((f) => f.endsWith('.json')).sort());
const h1 = crypto.createHash('sha256');
for (const f of core) { h1.update(rel(f)); h1.update(fs.readFileSync(f)); }
const h2 = crypto.createHash('sha256');
const assets = walk(path.join(SITE, 'assets')).filter((f) => !rel(f).startsWith('assets/game/')).sort();
for (const f of assets) { h2.update(rel(f) + ':' + fs.statSync(f).size + '\n'); }
if (fs.existsSync(path.join(SITE, 'assets/manifest.json'))) h2.update(fs.readFileSync(path.join(SITE, 'assets/manifest.json')));
const V = h1.digest('hex').slice(0, 12), A = h2.digest('hex').slice(0, 12);
const files = core.map(rel);

const sw = `// The page's service worker: made by preview/src/ui/make_sw.mjs (npm run build).  Do not edit.
const VERSION = ${JSON.stringify(V)}, ASSETS_VERSION = ${JSON.stringify(A)};
const CORE = 'ry-core-' + VERSION, ASSETS = 'ry-assets-' + ASSETS_VERSION;
const CORE_FILES = ${JSON.stringify(files)};
const CORE_SET = new Set(CORE_FILES);
const SCOPE = new URL('./', self.location).pathname;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CORE).then((c) => c.addAll(CORE_FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('ry-') && k !== CORE && k !== ASSETS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// the cache a file of the page belongs in (null: none, the network as usual)
function place(req) {
  if (req.method !== 'GET' || req.headers.has('range')) return null;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith(SCOPE)) return null;
  const r = u.pathname.slice(SCOPE.length);
  if (req.mode === 'navigate' || r === '' || r === 'index.html') return { cache: CORE, key: 'index.html', nav: req.mode === 'navigate' };
  if (CORE_SET.has(r)) return { cache: CORE, key: r };
  if (r.startsWith('assets/')) return { cache: ASSETS, key: r };
  return null;
}
async function get(req, p) {
  const c = await caches.open(p.cache);
  const hit = await c.match(p.key);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res.ok && res.status === 200 && res.type === 'basic') await c.put(p.key, res.clone());
    return res;
  } catch (err) {
    if (p.nav) { const ix = await (await caches.open(CORE)).match('index.html'); if (ix) return ix; }
    throw err;
  }
}
self.addEventListener('fetch', (e) => { const p = place(e.request); if (p) e.respondWith(get(e.request, p)); });
// the page hands over what it read before this worker was there (src/ui/offline.js)
self.addEventListener('message', (e) => {
  const d = e.data || {}; if (d.type !== 'cache' || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    const todo = d.urls.map((u) => new Request(u)).map((r) => [r, place(r)]).filter(([, p]) => p);
    let n = 0, i = 0;
    const one = async () => { while (i < todo.length) { const [r, p] = todo[i++]; try { await get(r, p); n++; } catch (err) { /* gone: skip */ } } };
    await Promise.all([one(), one(), one(), one()]);
    if (e.source) e.source.postMessage({ type: 'cached', n, version: VERSION, assets: ASSETS_VERSION });
  })());
});
`;
fs.writeFileSync(path.join(SITE, 'sw.js'), sw);
console.log(`service worker: ${files.length} core files (v ${V}), assets v ${A} -> ${rel(path.join(SITE, 'sw.js'))}`);
