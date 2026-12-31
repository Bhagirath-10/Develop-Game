// Part of `npm run build`: is the list of what stands in Hastinapura's streets (src/game/town_dress_data.js) made for the tiles this page is packed with?  A page build that made the tiles
// anew has some houses elsewhere (they keep off the story's places, tile_build.clear_spots): then the list is made again for them, three minutes.  Only on GitHub, and only where tiles are
// at hand: on a computer the maker is called by hand (make_town_dress.mjs).  Goes it wrong, the page is built all the same: the game leaves a town without its districts whose tiles are
// others (town_districts.js), and test_town_dress.mjs is red.
//   node fit_town_dress.mjs         TILES=<folder of the tiles>   FIT=1: also outside GitHub
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), IDS = ['t_08_09', 't_09_09', 't_08_08', 't_09_08'];
const OWN = ['make_town_dress.mjs', 'town_dress_roofs.mjs', 'town_dress_ctx.mjs', 'src/game/town_kit.js', 'src/game/town_zones.js', '../game/world/locations.json', '../game/world/regions.json'];
export function stampOf(tiles) {
  if (!tiles) return 'unknown'; const h = createHash('sha256'); for (const f of OWN) h.update(fs.readFileSync(path.join(HERE, f)));
  for (const i of IDS) for (const f of [`${i}_placements.json`, `${i}_static_pbr.glb`, `${i}_ground.bin`]) { const p = path.join(tiles, i, f); h.update(i + f); if (fs.existsSync(p)) h.update(fs.readFileSync(p)); } return h.digest('hex').slice(0, 16);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = [process.env.TILES, path.join(HERE, 'site/assets/tiles'), path.join(HERE, '../res/site/assets/tiles')].find((d) => d && IDS.every((i) => fs.existsSync(path.join(d, i, `${i}_placements.json`))));
  if (!(process.env.CI || process.env.FIT) || !at) process.exit(0);
  const now = stampOf(at), had = (fs.readFileSync(path.join(HERE, 'src/game/town_dress_data.js'), 'utf8').match(/FITTED = '(\w+)'/) || [])[1];
  if (now === had) { console.log('town dress: made for these tiles'); process.exit(0); }
  console.log(`town dress: these are other tiles or places (${now}, the list is for ${had}): made again`);
  // (the way over the roofs is walked with the hero's own feet, test_town_dress.mjs; where he falls or sticks, that spot is left out and the list made once more)
  const env = { ...process.env, TILES: path.resolve(at) }, ban = []; let r;
  for (let n = 0; n < 4; n++) {
    r = spawnSync(process.execPath, ['make_town_dress.mjs'], { cwd: HERE, env: { ...env, BAN: ban.join(';') }, stdio: 'inherit' }); if (r.status) break;
    const said = String(spawnSync(process.execPath, ['test_town_dress.mjs'], { cwd: HERE, env, maxBuffer: 1 << 26 }).stdout), bad = [...said.matchAll(/^FAIL the way over the roofs.* at ([\d.]+,[\d.]+),/gm)].map((m) => m[1]);
    console.log('town dress: ' + (said.match(/^FAIL.*/gm) || ['everything asked, all well']).map((l) => l.slice(0, 260)).join('\n   ')); if (!bad.length) break; ban.push(...bad);
  }
  // (the new list is kept with the pictures of a test run: committed, it saves the next builds on the same tiles these minutes)
  if (!r.status) { const out = path.join(HERE, 'out/town_dress'); fs.mkdirSync(out, { recursive: true }); for (const f of ['src/game/town_dress_data.js', 'town_dress_way.json']) fs.copyFileSync(path.join(HERE, f), path.join(out, path.basename(f))); }
  if (r.status) console.log('::warning::town dress: could not be made again; Hastinapura is without its districts on this page'); process.exit(0);
}
