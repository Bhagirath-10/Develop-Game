// The licences of what other people made and this game contains, in one text file beside the page (licences.txt).
// The MIT, zlib and font licences allow a sold game, but ask that their notice goes along with every copy of it, and
// app.js only keeps a short line of some of them.  .github/workflows/release.yml writes the file into the store build; the
// list in words is docs/release/07-licences.md.
//
//   npm run build && node licences.mjs [site]      -> <site>/licences.txt (default: site/)
//   node licences.mjs --list                       only prints which packages are in the bundle, with version and licence
//
// Which packages are in the bundle is read from esbuild itself (its metafile), not from a list kept by hand; one with a
// licence that is not on ALLOWED stops the build, so nobody adds, say, a GPL library to a game that is sold.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
process.chdir(HERE);
const ALLOWED = new Set(['MIT', 'ISC', 'Zlib', 'CC0-1.0', '0BSD', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'OFL-1.1']);
const FONTS = ['@fontsource-variable/noto-sans-devanagari', '@fontsource/tiro-devanagari-hindi'];      // src/ui/copy_fonts.mjs
// files another project made that three.js carries along under their own notice
const INSIDE = [{ name: 'meshoptimizer decoder (in three.js examples/jsm/libs)', match: 'three/examples/jsm/libs/meshopt_decoder', from: 'meshoptimizer' }];

const ENTRIES = ['src/main.js', 'src/workers/bvh.worker.js', 'src/workers/synth.worker.js', 'src/workers/meshopt.worker.js'];
const inputs = new Set();
for (const e of ENTRIES) {
  const r = await esbuild.build({ entryPoints: [e], bundle: true, write: false, metafile: true, format: 'esm', loader: { '.txt': 'text' }, logLevel: 'error',
    alias: e.includes('bvh.worker') ? { three: './node_modules/three/src/Three.js' } : {} });
  for (const [f, i] of Object.entries(Object.values(r.metafile.outputs)[0].inputs)) if (i.bytesInOutput > 0) inputs.add(f);
}
const names = new Set();
for (const f of inputs) { const m = /(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(f); if (m) names.add(m[1]); }

const read = (pkg) => {
  const dir = path.join(HERE, 'node_modules', pkg); const j = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const file = fs.readdirSync(dir).find((f) => /^licen[cs]e(\.(md|txt))?$/i.test(f));
  if (!file) throw new Error(`${pkg}: no licence file in the package`);
  if (!ALLOWED.has(j.license)) throw new Error(`${pkg}: licence ${j.license} is not on the list of licences a sold game may use (licences.mjs ALLOWED): ask first`);
  return { pkg, version: j.version, license: j.license, home: j.homepage || '', text: fs.readFileSync(path.join(dir, file), 'utf8').trim() };
};
const list = [...[...names].sort(), ...FONTS].map(read);
const inside = INSIDE.filter((x) => [...inputs].some((f) => f.includes(x.match))).map((x) => ({ ...read(x.from), pkg: x.name, version: '' }));
for (const p of [...list, ...inside]) console.log(`${p.pkg}${p.version && ' ' + p.version}: ${p.license}`);
if (process.argv.includes('--list')) process.exit(0);

const site = path.resolve(process.argv[2] || 'site');
if (!fs.existsSync(path.join(site, 'index.html'))) { console.error(`${site}: no index.html (not a built page)`); process.exit(2); }
const mit = (title, who) => `${title}\n\n${who}`;
const out = [
  'RATHAYUGA - Rise of a Maharathi',
  'The licences of the parts of this game that other people made. Thank you to all of them.',
  '',
  'Pictures and models:',
  '- Human bodies: made with MPFB2 and MakeHuman data (makehumancommunity.org), CC0 1.0.',
  '- Plaster, timber and straw photos: ambientCG (ambientcg.com), CC0 1.0. Bark photos: ambientCG, by way of ez-tree, CC0 1.0.',
  '- Tree shapes and leaf pictures: ez-tree by Daniel Greenheck, MIT licence (below).',
  '- Sand and wool photos: from the Godot demo projects, MIT licence (below).',
  '- Everything else (towns, clothes, animals, props, movements, music and sounds): made for this game.',
  '',
  ...[...list, ...inside].flatMap((p) => ['='.repeat(100), `${p.pkg}${p.version && ' ' + p.version} (${p.license}) ${p.home}`, '='.repeat(100), p.text, '']),
  '='.repeat(100), 'ez-tree (MIT) https://github.com/dgreenheck/ez-tree', '='.repeat(100), mit('MIT License', 'Copyright (c) 2024 Daniel Greenheck'), '',
  '='.repeat(100), 'Godot demo projects (MIT) https://github.com/godotengine/godot-demo-projects', '='.repeat(100),
  mit('MIT License', 'Copyright (c) 2014-present Godot Engine contributors.\nCopyright (c) 2007-2014 Juan Linietsky, Ariel Manzur.'), '',
  'The text of the MIT License for both:', '',
  `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy,
modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE,
ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`, ''];
fs.writeFileSync(path.join(site, 'licences.txt'), out.join('\n'));
console.log(`licences: ${list.length + inside.length + 2} -> ${path.join(site, 'licences.txt')}`);
