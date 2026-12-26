// Small first download (doc 18 MO4): splits the phone pack (mobile_pack.mjs) into the first pack, which goes into the
// APK, and the rest, which the app downloads once in the background on first play (android/ ContentPacks.java) and
// keeps in its own files.
//
//   node pack_split.mjs <phone site> <out> [--url-base https://github.com/OWNER/REPO/releases/download/android-preview/]
//                       [--report split_report.json] [--budget-mb 19]
//   node pack_split.mjs <site> --list <file.json> [--first-tiles t_08_09,t_08_10]     only the list (content.json) of what is still
//                       to come, for a page that has everything (first_pack.mjs: the tests play it as the APK has it at the first start)
//   -> <out>/base/       the page for the APK (assets/content.json and assets/content.txt say what is still to come)
//      <out>/packs/      rathayuga-<pack>-<hash>.zip, one per pack of the rest (release assets)
//
// What the first minutes need is in the first pack: the page, the code, the fonts and every game data file; the
// shared ground and wall pictures; the tile under the start (the school of arms and the west gate of Hastinapura, where
// the cold open is played) and every tile whose models are small (the town quarters around it, the far places); the
// map picture, placements and ground colours of every tile (the map and the radar show the whole world from the start);
// the hero and every person of the cold open and chapter 1 (PEOPLE in src/game/game.js), and a few ordinary bodies
// (FIRST_BODIES: soldiers, townspeople, whoever's own body is still to come); the beasts chapters 1 and 2 tell of (FIRST_ANIMALS: the lent horse, the cart's oxen, the hunt's dog, boar and deer); the archery targets and weapon racks of the school's range and armoury;
// the bark and leaf pictures of the far trees.
// The rest, in the order they are fetched:
//   world    the other tiles, the near tree models, the village props and animals: first, for a goal that says "the river
//            steps" on an empty plain is worse than a crowd of borrowed bodies;
//   town     the other ordinary bodies (game/characters/bodies.json): the crowd;
//   people1  the persons who first appear in chapters 1 to 4 (and any the chapters do not say), people2 chapters 5 to
//            10, people3 the rest: each is here long before the story needs it.
// Until a pack is in, the page (src/ui/content.js) plays without it: a missing tile is not loaded (the far land covers
// it), a missing person is played by a body of the first pack in their own clothes colours, missing props, animals and
// tree models come in when their pack does. The zips are made byte for byte the same from the same files (fixed times,
// sorted names), so a pack's name (its hash) only changes when its files do.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d = null) => { const i = argv.indexOf(k); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const URL_BASE = opt('--url-base', '');
const REPORT = opt('--report');
const BUDGET_MB = Number(opt('--budget-mb', '19')), LIST = opt('--list'), FIRST_TILES = (opt('--first-tiles', '') || '').split(',').filter(Boolean);
const [SRC, OUT] = argv.map((p) => p && path.resolve(p));
if (!SRC || (!OUT && !LIST)) { console.error('usage: node pack_split.mjs <phone site> <out> [--url-base URL/] [--report file.json] [--budget-mb 15]'); process.exit(2); }
if (!fs.existsSync(path.join(SRC, 'assets/manifest.json'))) { console.error(`${SRC}: no assets/manifest.json (not a built page)`); process.exit(2); }
if (LIST ? false : OUT === SRC || OUT.startsWith(SRC + path.sep) || SRC.startsWith(OUT + path.sep)) { console.error('the output must be outside the page folder'); process.exit(2); }
if (!LIST && fs.existsSync(OUT) && fs.readdirSync(OUT).length && !fs.existsSync(path.join(OUT, 'base/assets/content.json'))) {
  console.error(`${OUT} is not empty and was not made by this script: not touching it`); process.exit(2);
}
if (!LIST) fs.rmSync(OUT, { recursive: true, force: true });

// ---------------------------------------------------------------- settings
const SMALL_TILE_MB = 0.45;         // a tile beside the first one whose two models are under this (zipped) is in the first pack
const FIRST_BODIES = ['b_padati_1', 'b_townswoman_1', 'b_townswoman_2', 'b_townsman_old'];   // who stands in while the rest is downloaded
const FIRST_PROPS = ['archery_target', 'weapon_rack'];   // chapter 1's range and armoury
// The beasts the missions of chapters 1 and 2 are about (test_first_beasts.mjs): the horse chapter 1 lends (and every ride), the oxen of
// its carts, the dog of the hunt, the calf (the boar is made of it) and the doe (the whole herd is does until the stag is in).  Without
// them the cart rolled with an empty yoke, and the player kept a boar nobody saw off a dog nobody saw: that is what 19 MB instead of 18 pay for.
const FIRST_ANIMALS = ['horse', 'bullock', 'dog', 'calf', 'chital_doe'];
const STORED = new Set(['.jpg', '.jpeg', '.png', '.webp', '.woff2', '.ktx2', '.ogg', '.mp3']);   // as android/app/build.gradle noCompress
const FILE_OVERHEAD = 120;          // bytes an APK (zip) adds for each file (local and central headers)
const APK_OVERHEAD = 120000;        // the app's code, resources and signature

const manifest = JSON.parse(fs.readFileSync(path.join(SRC, 'assets/manifest.json'), 'utf8'));
function walk(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(dir).sort()) {
    const abs = path.join(dir, e), r = rel ? `${rel}/${e}` : e;
    if (fs.statSync(abs).isDirectory()) out.push(...walk(abs, r)); else out.push(r);
  }
  return out;
}
const files = walk(SRC).filter((r) => !r.endsWith('.map'));
const bytesOf = (r) => fs.statSync(path.join(SRC, r)).size;
const zipped = new Map();
function zippedSize(r) {           // what the file costs in the APK (deflated, or stored as it is)
  if (!zipped.has(r)) {
    const b = fs.readFileSync(path.join(SRC, r));
    zipped.set(r, STORED.has(path.extname(r).toLowerCase()) ? b.length : Math.min(b.length, zlib.deflateRawSync(b, { level: 9 }).length));
  }
  return zipped.get(r);
}

// the people of the cold open and chapter 1: PEOPLE in src/game/game.js (the bodies the mission's people are played by)
function missionChars() {
  const src = fs.readFileSync(path.join(HERE, 'src/game/game.js'), 'utf8');
  const block = /const PEOPLE = \{([\s\S]*?)\n\};/.exec(src);
  if (!block) throw new Error('src/game/game.js: no PEOPLE table');
  return [...new Set([...block[1].matchAll(/^\s*npc_\w+: \{ char: '(\w+)'/gm)].map((m) => m[1]))];
}
const chars = manifest.characters || [];
const want = new Set([manifest.hero, ...missionChars(), ...FIRST_BODIES]);
// one woman's body for the stand-ins (the smallest file)
const women = chars.filter((c) => c.sex === 'female' && fs.existsSync(path.join(SRC, 'assets', c.glb))).sort((a, b) => bytesOf('assets/' + a.glb) - bytesOf('assets/' + b.glb));
if (women.length && !chars.some((c) => want.has(c.id) && c.sex === 'female')) want.add(women[0].id);
// the chapter each person first appears in: the missions that name him (npc_<id>)
const firstChapter = {};
for (const f of files.filter((r) => /^assets\/game\/missions\/.*\.json$/.test(r))) {
  const t = fs.readFileSync(path.join(SRC, f), 'utf8'); const ch = Number((/"chapter":\s*(\d+)/.exec(t) || [0, 1])[1]);
  for (const m of t.matchAll(/"npc_([a-z0-9_]+)"/g)) firstChapter[m[1]] = Math.min(firstChapter[m[1]] || 99, ch);
}
const charPack = new Map(chars.map((c) => ['assets/' + c.glb, /^(b|town)_/.test(c.id) ? 'town' : (firstChapter[c.id] || 1) <= 4 ? 'people1' : firstChapter[c.id] <= 10 ? 'people2' : 'people3']));
const firstChars = new Set(chars.filter((c) => want.has(c.id)).map((c) => 'assets/' + c.glb));

// tiles: the one under the start and every small one; the others' two models (ground and town) wait
const sx = Math.floor(manifest.start.x_km), sy = Math.floor(manifest.start.y_km);
const later = new Set();
const tileInfo = [];
for (const t of manifest.tiles) {
  const models = [t.terrain, t.static_pbr || t.static].filter(Boolean).map((f) => 'assets/' + f).filter((f) => fs.existsSync(path.join(SRC, f)));
  const mb = FIRST_TILES.length ? 0 : models.reduce((s, f) => s + zippedSize(f), 0) / 1e6;
  const first = FIRST_TILES.length ? FIRST_TILES.includes(t.id) : (t.x === sx && t.y === sy) || (Math.abs(t.x - sx) + Math.abs(t.y - sy) === 1 && mb < SMALL_TILE_MB);
  if (!first) for (const f of models) later.add(f);
  tileInfo.push({ id: t.id, first, models_mb: +mb.toFixed(2) });
}

const treesGlb = manifest.trees && manifest.trees.glb ? 'assets/' + manifest.trees.glb : null;
const propsDir = manifest.life && manifest.life.props ? 'assets/' + manifest.life.props.dir : 'assets/props/';
const animalsDir = manifest.life && manifest.life.animals ? 'assets/' + manifest.life.animals.dir : 'assets/animals/';
// which pack a file is in: 'base' (the APK), or the name of a pack of the rest
function packOf(r) {
  if (!r.startsWith('assets/')) return 'base';
  if (r === 'assets/content.json' || r === 'assets/content.txt') return 'base';
  if (r.startsWith('assets/chars/')) {
    if (!r.endsWith('.glb')) return 'base';
    return firstChars.has(r) ? 'base' : charPack.get(r) || 'people1';
  }
  if (later.has(r)) return 'world';
  if (treesGlb && r === treesGlb) return 'world';
  if (r.startsWith(propsDir) && r.endsWith('.glb')) return FIRST_PROPS.includes(path.basename(r, '.glb')) ? 'base' : 'world';
  if (r.startsWith(animalsDir) && r.endsWith('.glb')) return FIRST_ANIMALS.includes(path.basename(r, '.glb')) ? 'base' : 'world';
  return 'base';
}
const PACK_ORDER = ['world', 'town', 'people1', 'people2', 'people3'];
const groups = { base: [] };
for (const r of files) { const p = packOf(r); (groups[p] = groups[p] || []).push(r); }
if (LIST) {
  const packs = PACK_ORDER.filter((id) => (groups[id] || []).length).map((id) => ({ id, bytes: groups[id].reduce((s, r) => s + bytesOf(r), 0), files: groups[id].length }));
  fs.writeFileSync(LIST, JSON.stringify({ version: 1, packs, rest: Object.fromEntries(packs.flatMap((p) => groups[p.id].map((r) => [r, p.id]))) }));
  console.log(`still to come at the first start: ${packs.map((p) => `${p.id} ${p.files} files`).join(', ')}; tiles here: ${tileInfo.filter((t) => t.first).map((t) => t.id).join(' ')}; people here: ${[...want].sort().join(' ')}`); process.exit(0);
}

// ---------------------------------------------------------------- zip (deterministic: fixed time, sorted names)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = zlib.crc32 || ((b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; });
const DOS_TIME = 0, DOS_DATE = (0 << 9) | (1 << 5) | 1;     // 1980-01-01 00:00
function makeZip(list, dst) {
  const fd = fs.openSync(dst, 'w');
  const central = []; let off = 0, unpacked = 0;
  const write = (b) => { fs.writeSync(fd, b); off += b.length; };
  for (const r of list) {
    const data = fs.readFileSync(path.join(SRC, r)); unpacked += data.length;
    const store = STORED.has(path.extname(r).toLowerCase());
    let body = store ? data : zlib.deflateRawSync(data, { level: 9 });
    let method = store ? 0 : 8;
    if (!store && body.length >= data.length) { body = data; method = 0; }
    const name = Buffer.from(r, 'utf8'), crc = crc32(data) >>> 0;
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(method, 8);
    h.writeUInt16LE(DOS_TIME, 10); h.writeUInt16LE(DOS_DATE, 12); h.writeUInt32LE(crc, 14);
    h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26); h.writeUInt16LE(0, 28);
    const at = off; write(h); write(name); write(body);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(method, 10);
    c.writeUInt16LE(DOS_TIME, 12); c.writeUInt16LE(DOS_DATE, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24);
    c.writeUInt16LE(name.length, 28); c.writeUInt32LE(at, 42);
    central.push(Buffer.concat([c, name]));
  }
  const cdAt = off; for (const c of central) write(c);
  const e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(list.length, 8); e.writeUInt16LE(list.length, 10);
  e.writeUInt32LE(off - cdAt, 12); e.writeUInt32LE(cdAt, 16);
  write(e);
  fs.closeSync(fd);
  return unpacked;
}
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// ---------------------------------------------------------------- write
const BASE = path.join(OUT, 'base'), PACKS = path.join(OUT, 'packs');
fs.mkdirSync(PACKS, { recursive: true });
for (const r of groups.base) { const d = path.join(BASE, r); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(path.join(SRC, r), d); }
const packs = [], rest = {};
for (const id of PACK_ORDER) {
  const list = groups[id]; if (!list || !list.length) continue;
  const tmp = path.join(PACKS, `${id}.zip.tmp`);
  const unpacked = makeZip(list, tmp);
  const sha = sha256(tmp), file = `rathayuga-${id}-${sha.slice(0, 12)}.zip`;
  fs.renameSync(tmp, path.join(PACKS, file));
  const bytes = fs.statSync(path.join(PACKS, file)).size;
  packs.push({ id, file, url: URL_BASE ? URL_BASE + file : file, bytes, sha256: sha, files: list.length, unpacked });
  for (const r of list) rest[r] = id;
}
// the page's list (src/ui/content.js) and the app's (ContentPacks.java: one line a pack, tab-separated)
const content = { version: 1, made: new Date().toISOString().slice(0, 19) + 'Z', packs: packs.map(({ id, bytes, files, unpacked }) => ({ id, bytes, files, unpacked })), rest };
fs.writeFileSync(path.join(BASE, 'assets/content.json'), JSON.stringify(content));
fs.writeFileSync(path.join(BASE, 'assets/content.txt'), '# id\tbytes\tsha256\turl   (pack_split.mjs; read by android/app ContentPacks.java)\n'
  + packs.map((p) => [p.id, p.bytes, p.sha256, p.url].join('\t')).join('\n') + '\n');
// the manifest names the list, so a page without one (the desktop page) never asks for it
const man = JSON.parse(fs.readFileSync(path.join(BASE, 'assets/manifest.json'), 'utf8'));
man.content = 'content.json';
fs.writeFileSync(path.join(BASE, 'assets/manifest.json'), JSON.stringify(man));

// ---------------------------------------------------------------- report
const baseFiles = walk(BASE);
const baseBytes = baseFiles.reduce((s, r) => s + fs.statSync(path.join(BASE, r)).size, 0);
const baseZipped = baseFiles.reduce((s, r) => s + (fs.existsSync(path.join(SRC, r)) && !['assets/manifest.json'].includes(r) ? zippedSize(r) : zlib.deflateRawSync(fs.readFileSync(path.join(BASE, r))).length) + FILE_OVERHEAD, 0) + APK_OVERHEAD;
const MB = (n) => +(n / 1e6).toFixed(2);
const byFolder = {};
for (const r of groups.base) { const p = r.split('/'); const k = p[0] === 'assets' && p.length > 2 ? (p[1] === 'tiles' || p[1] === 'chars' ? p.slice(0, 3).join('/') : 'assets/' + p[1]) : '(page)'; byFolder[k] = (byFolder[k] || 0) + zippedSize(r); }
const report = {
  src: SRC, out: OUT,
  first_pack: { files: baseFiles.length, mb: MB(baseBytes), apk_estimate_mb: MB(baseZipped), budget_mb: BUDGET_MB, by_folder_zipped_mb: Object.fromEntries(Object.entries(byFolder).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, MB(v)])) },
  packs: packs.map((p) => ({ ...p, mb: MB(p.bytes), unpacked_mb: MB(p.unpacked) })),
  characters_first: [...want].sort(), tiles: tileInfo,
  total_download_mb: MB(packs.reduce((s, p) => s + p.bytes, 0)),
};
console.log(`first pack (in the APK): ${report.first_pack.files} files, ${report.first_pack.mb} MB, about ${report.first_pack.apk_estimate_mb} MB as an APK (budget ${BUDGET_MB} MB)`);
for (const [k, v] of Object.entries(report.first_pack.by_folder_zipped_mb)) console.log(`  ${k.padEnd(34)} ${String(v).padStart(6)} MB`);
console.log(`  characters: ${report.characters_first.join(', ')}`);
console.log(`  tiles: ${tileInfo.map((t) => `${t.id}${t.first ? '' : ' (later)'}`).join(', ')}`);
for (const p of report.packs) console.log(`pack ${p.id}: ${p.file}, ${p.files} files, ${p.mb} MB (${p.unpacked_mb} MB unpacked)`);
console.log(`downloaded once on first play: ${report.total_download_mb} MB`);
if (REPORT) fs.writeFileSync(REPORT, JSON.stringify(report, null, 1));
if (report.first_pack.apk_estimate_mb > BUDGET_MB) console.log(`WARNING: the first pack is over the budget (${report.first_pack.apk_estimate_mb} > ${BUDGET_MB} MB)`);
