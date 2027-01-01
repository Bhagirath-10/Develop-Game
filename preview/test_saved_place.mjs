// The rule for the height of a saved place (src/ui/saved_place.js; docs/design/27-better-map.md, section 12), and that main.js asks it.  No browser.
//   node preview/test_saved_place.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { savedHeight } from './src/ui/saved_place.js';
let failed = 0; const check = (w, ok, d) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${w}${d !== undefined ? ' ' + JSON.stringify(d) : ''}`); };
check('a height 3 m deep in a new hill is dropped', savedHeight(3.7, 38) === null && savedHeight(3.7, 6.7) === null);
check('a height on the ground, a step lower, on a roof or a floor holds', [[3.7, 3.7], [3.7, 5.2], [9.4, 3.7]].every(([z, g]) => savedHeight(z, g) === z));
check('no height, or no ground known yet: as it was', savedHeight(null, 5) === null && savedHeight(undefined, 5) === null && savedHeight(3.7, null) === 3.7);
const main = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'src/main.js'), 'utf8'), f = main.slice(main.indexOf('function placeKm('), main.indexOf('function placeKm(') + 400);
check('placeKm asks the rule before it looks for a floor', f.indexOf('savedHeight(') > 0 && f.indexOf('savedHeight(') < f.indexOf('floorAt('));
process.exit(failed ? 1 : 0);
