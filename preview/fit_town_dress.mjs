// Part of `npm run build`: is the list of what stands in Hastinapura's streets (src/game/town_dress_data.js) made for the tiles this page is packed with?  A page build that made the tiles
// anew has some houses elsewhere (they keep off the story's places, tile_build.clear_spots): then the list is made again for them, about five minutes.  Only on GitHub, and only where tiles are
// at hand: on a computer the maker is called by hand (make_town_dress.mjs).  Goes it wrong, the page is built all the same: the game leaves a town without its districts whose tiles are
// others (town_districts.js), and test_town_dress.mjs is red.
//   node fit_town_dress.mjs         TILES=<folder of the tiles>   FIT=1: also outside GitHub
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { makeSpec } from './src/land/spec.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), IDS = ['t_08_09', 't_09_09', 't_08_08', 't_09_08'];
const OWN = ['make_town_dress.mjs', 'town_dress_roofs.mjs', 'town_dress_ctx.mjs', 'src/game/town_kit.js', 'src/game/town_zones.js', '../game/world/regions.json'];
// Of the places only those in and round the town count (km; the four tiles and 200 m more): a new place at the other end of the land changes nothing here, and every page build took five minutes more for it
const NEAR = [7.8, 10.2], rd = (f) => JSON.parse(fs.readFileSync(path.join(HERE, '../game/world', f), 'utf8'));
export const placesHere = (locs = rd('locations.json')) => JSON.stringify(makeSpec(rd('regions.json'), locs).spots.filter(([x, y]) => x > NEAR[0] && x < NEAR[1] && y > NEAR[0] && y < NEAR[1]).map((q) => q.map((v) => (typeof v === 'number' ? +v.toFixed(4) : v))).sort((a, b) => (a[3] < b[3] ? -1 : 1)));
export function stampOf(tiles) {
  if (!tiles) return 'unknown'; const h = createHash('sha256'); for (const f of OWN) h.update(fs.readFileSync(path.join(HERE, f))); h.update(placesHere());
  for (const i of IDS) for (const f of [`${i}_placements.json`, `${i}_static_pbr.glb`, `${i}_ground.bin`]) { const p = path.join(tiles, i, f); h.update(i + f); if (fs.existsSync(p)) h.update(fs.readFileSync(p)); } return h.digest('hex').slice(0, 16);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = [process.env.TILES, path.join(HERE, 'site/assets/tiles'), path.join(HERE, '../res/site/assets/tiles')].find((d) => d && IDS.every((i) => fs.existsSync(path.join(d, i, `${i}_placements.json`))));
  if (!(process.env.CI || process.env.FIT) || !at) process.exit(0);
  const now = stampOf(at), had = (fs.readFileSync(path.join(HERE, 'src/game/town_dress_data.js'), 'utf8').match(/FITTED = '(\w+)'/) || [])[1];
  if (now === had) { console.log('town dress: made for these tiles'); process.exit(0); }
  console.log(`town dress: these are other tiles or places (${now}, the list is for ${had}): made again`);
  // (the way over the roofs is walked with the hero's own feet, test_town_dress.mjs; where he falls or sticks, that spot is left out and the list made once more)
  // (a ladder nobody gets away from is put elsewhere, and a spot between a wall and a thing of ours that holds him is kept free; a way that is still bad at the last go is left out whole)
  const env = { ...process.env, TILES: path.resolve(at) }, ban = [], foot = [], way = [], keep = [], LAST = 3; let r;
  for (let n = 1; n <= LAST + 1; n++) {
    r = spawnSync(process.execPath, ['make_town_dress.mjs'], { cwd: HERE, env: { ...env, BAN: ban.join(';'), NOFOOT: foot.join(';'), NOWAY: way.join(';'), KEEP: keep.join(';') }, stdio: 'inherit' }); if (r.status || n > LAST) break;
    const ask = (t) => new Promise((ok) => { let out = ''; const q = spawn(process.execPath, [t], { cwd: HERE, env, stdio: ['ignore', 'pipe', 'ignore'] }); q.stdout.on('data', (d) => { out += d; }); q.on('close', () => ok(out)); });
    const [own, walk] = await Promise.all([ask('test_town_dress.mjs'), ask('test_walk_free.mjs')]), said = own + '\n' + walk, held = [...((walk.match(/^FAIL no spot.*"first":(.*)/m) || [])[1] || '').matchAll(/,([\d.]+),([\d.]+),"tile"/g)].map((m) => [m[1] * 1000, m[2] * 1000]).filter(([x, y]) => x > 8450 && x < 9550 && y > 8850 && y < 9950).map((q) => q.map((v) => v.toFixed(1)).join(',')), bad = [...said.matchAll(/^FAIL the way over the roofs.* at ([\d.]+,[\d.]+),/gm)].map((m) => m[1]);
    console.log('town dress: ' + (said.match(/^FAIL.*/gm) || ['everything asked, all well']).map((l) => l.slice(0, 260)).join('\n   '));
    const data = fs.readFileSync(path.join(HERE, 'src/game/town_dress_data.js'), 'utf8'), line = (said.match(/^FAIL every ladder.*/m) || [''])[0], feet = [...line.matchAll(/"(m10_[a-z]\d+)"/g)].map((m) => (data.match(new RegExp(`"id":"${m[1]}","base":\\[([\\d.]+,[\\d.]+)`)) || [])[1]).filter(Boolean);
    if (!bad.length && !feet.length && !held.length) break; foot.push(...feet); keep.push(...held); (n === LAST ? way : ban).push(...bad); if (n === LAST && !bad.length && !held.length) break;
  }
  // (the new list is kept with the pictures of a test run: committed, it saves the next builds on the same tiles these minutes)
  if (!r.status) { const out = path.join(HERE, 'out/town_dress'); fs.mkdirSync(out, { recursive: true }); for (const f of ['src/game/town_dress_data.js', 'town_dress_way.json']) fs.copyFileSync(path.join(HERE, f), path.join(out, path.basename(f))); }
  if (r.status) console.log('::warning::town dress: could not be made again; Hastinapura is without its districts on this page'); process.exit(0);
}
