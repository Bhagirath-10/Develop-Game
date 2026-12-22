// A small phone page for the tests that play the app's first pack and its downloads: the whole built page (150 people,
// 1.3 GB) takes ten minutes and more to pack for the phone, and nobody in these tests meets more than a few of them.
//   thinPhone(site, work)  copies the page with the people of the first minutes and a few of each later pack
// (SOME), packs it with mobile_pack.mjs into <work>/phone (unless it is a phone pack already) and gives that folder back.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SOME = ['b_padati_1', 'b_townswoman_1', 'b_townsman_old', 'krishna', 'draupadi', 'karna', 'gandhari', 'shalya', 'b_townsman_1', 'b_townsman_2', 'b_merchant', 'b_girl'];
export function firstPeople() {
  const block = /const PEOPLE = \{([\s\S]*?)\n\};/.exec(fs.readFileSync(path.join(HERE, 'src/game/game.js'), 'utf8'));
  return [...new Set([...block[1].matchAll(/^\s*npc_\w+: \{ char: '(\w+)'/gm)].map((m) => m[1]))];
}
export function thinPhone(site, work) {
  const manifest = JSON.parse(fs.readFileSync(path.join(site, 'assets/manifest.json'), 'utf8'));
  const keep = new Set([manifest.hero, 'p_sainik', ...firstPeople(), ...SOME]);
  const mini = path.join(work, 'mini'), phone = path.join(work, 'phone');
  fs.mkdirSync(work, { recursive: true });
  fs.cpSync(site, mini, { recursive: true, dereference: true, filter: (f) => { const r = path.relative(site, f).split(path.sep).join('/'); return !r.endsWith('.map') && (!/^assets\/chars\/[^/]+/.test(r) || keep.has(r.split('/')[2].replace(/\.\w+$/, ''))); } });
  manifest.characters = manifest.characters.filter((c) => keep.has(c.id));
  fs.writeFileSync(path.join(mini, 'assets/manifest.json'), JSON.stringify(manifest));
  if (manifest.phone_pack) fs.renameSync(mini, phone);
  else {
    const r = spawnSync(process.execPath, ['mobile_pack.mjs', mini, phone], { cwd: HERE, encoding: 'utf8', maxBuffer: 1e8 });
    if (r.status) { console.log(r.stdout.slice(-2000), r.stderr.slice(-2000)); throw new Error('mobile_pack.mjs failed'); }
    fs.rmSync(mini, { recursive: true, force: true });
  }
  return phone;
}
