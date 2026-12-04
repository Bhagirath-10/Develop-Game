// Copies the two Devanagari fonts the Hindi text uses from node_modules (@fontsource, npm) into site/fonts/, each with
// its SIL Open Font License next to it.  The page loads them from there (index.html, @font-face), so Hindi looks the
// same everywhere and nothing is fetched from the internet: the phone app (android/) serves the page from the APK and
// has no internet.  Only the Devanagari subset is copied (Latin text keeps the system fonts).  Run by `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '../../site/fonts');
const require = createRequire(import.meta.url);
const FONTS = [
  // [npm package, file in its files/, name in site/fonts/]
  ['@fontsource-variable/noto-sans-devanagari', 'noto-sans-devanagari-devanagari-wght-normal.woff2', 'noto-sans-devanagari'],   // weights 100-900
  ['@fontsource/tiro-devanagari-hindi', 'tiro-devanagari-hindi-devanagari-400-normal.woff2', 'tiro-devanagari-hindi'],
];
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const notes = [];
for (const [pkg, file, name] of FONTS) {
  const dir = path.dirname(require.resolve(`${pkg}/package.json`));
  const { version, license } = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  if (license !== 'OFL-1.1') throw new Error(`${pkg}: licence ${license}, expected OFL-1.1`);
  fs.copyFileSync(path.join(dir, 'files', file), path.join(OUT, `${name}.woff2`));
  fs.copyFileSync(path.join(dir, 'LICENSE'), path.join(OUT, `${name}.OFL.txt`));
  notes.push(`${name}.woff2  from npm ${pkg}@${version} (${file}), SIL Open Font License 1.1: ${name}.OFL.txt`);
}
fs.writeFileSync(path.join(OUT, 'README.txt'), `Fonts of the Hindi text (Devanagari subset), copied by preview/src/ui/copy_fonts.mjs:\n${notes.join('\n')}\n`);
console.log(`fonts: ${FONTS.length} -> ${path.relative(process.cwd(), OUT) || OUT}`);
