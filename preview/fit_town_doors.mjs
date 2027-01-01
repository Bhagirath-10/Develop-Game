// Part of `npm run build`, after fit_town_dress.mjs: are the twelve doors (src/game/town_doors_data.js) chosen among the houses of the tiles this page is packed with?  Else they are chosen again,
// half a minute.  Only on GitHub, or with FIT=1; goes it wrong, the page is built all the same: a tile that is another one has no doors that open (town_doors.js), and test_town_doors.mjs is red.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { stampOf as dress } from './fit_town_dress.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url)), IDS = ['t_08_09', 't_09_09', 't_08_08', 't_09_08'];
export function stampOf(tiles) { const h = createHash('sha256'); for (const f of ['make_town_doors.mjs', 'src/game/town_doors_wish.js', 'src/game/town_dress_data.js']) h.update(fs.readFileSync(path.join(HERE, f))); return h.update(dress(tiles)).digest('hex').slice(0, 16); }
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const at = [process.env.TILES, path.join(HERE, 'site/assets/tiles'), path.join(HERE, '../res/site/assets/tiles')].find((d) => d && IDS.every((i) => fs.existsSync(path.join(d, i, `${i}_placements.json`)))); if (!(process.env.CI || process.env.FIT) || !at) process.exit(0);
  const now = stampOf(at), had = (fs.readFileSync(path.join(HERE, 'src/game/town_doors_data.js'), 'utf8').match(/FITTED = '(\w+)'/) || [])[1]; if (now === had) { console.log('town doors: chosen for these tiles'); process.exit(0); }
  console.log(`town doors: other tiles or places (${now}, the list is for ${had}): chosen again`); const r = spawnSync(process.execPath, ['make_town_doors.mjs'], { cwd: HERE, env: { ...process.env, TILES: path.resolve(at) }, stdio: 'inherit' });
  if (r.status) console.log('::warning::town doors: could not be chosen again; no door opens on this page'); process.exit(0);
}
