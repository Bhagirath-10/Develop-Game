// Copies the game data the mission slice reads (the real mission files and places) from game/ into
// site/assets/game/ (made, not kept in git, like the rest of site/assets).  Run by `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const OUT = path.resolve(HERE, '../../site/assets/game');
const copy = [
  ['game/world/locations.json', 'world/locations.json'],
  ['game/world/afterwards.json', 'world/afterwards.json'],      // the life after each ending (afterwards.js)
  ['game/items/items.json', 'items/items.json'],
  ['game/world/regions.json', 'world/regions.json'],            // places off the built tiles (stand-in ground, systems.js)
  ['game/characters/roster.json', 'characters/roster.json'],    // who stands in for a person not built (systems.js)
  ['game/characters/bodies.json', 'characters/bodies.json'],    // the ordinary people (cast.js)
  ['game/characters/voices.json', 'characters/voices.json'],    // who speaks with which voice (audio/spoken.js)
  ['game/ui/how_it_went.json', 'ui/how_it_went.json'],          // the lines of "Your path", read when the page opens (ui/story.js)
];
for (const f of fs.readdirSync(path.join(REPO, 'game/missions'))) if (f.endsWith('.json')) copy.push([`game/missions/${f}`, `missions/${f}`]);
// What the makers wrote down for themselves (where a thing comes from in the epic, what it stands for) stays in game/: the game never reads
// it, and it was 145 kB of the phone's first pack.  { file or folder: [path to the list, its fields] }; '' = the file itself.
const LEFT_OUT = {
  'missions/': [['', ['sources']]],
  'characters/roster.json': [['characters', ['notes', 'sources', 'style_spec']], ['ambient', ['notes', 'sources', 'style_spec']], ['animals', ['notes', 'sources']]],
  'world/locations.json': [['locations', ['note']]],
  'world/afterwards.json': [['', ['about']]],
  'items/items.json': [['items', ['period']], ['shops', ['period']]],
};
let n = 0;
for (const [from, to] of copy) {
  const dst = path.join(OUT, to);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const d = JSON.parse(fs.readFileSync(path.join(REPO, from), 'utf8'));          // a broken file stops the build here
  for (const [list, fields] of LEFT_OUT[to] || LEFT_OUT[to.split('/')[0] + '/'] || []) for (const x of list ? d[list] || [] : [d]) for (const k of fields) delete x[k];
  fs.writeFileSync(dst, JSON.stringify(d)); n++;
}
// which recordings of the spoken lines there are (audio/spoken.js): none here; the APK's build puts the list of the release "voices" in its place
fs.writeFileSync(path.join(OUT, 'voice_parts.json'), '{"parts":[]}');
console.log(`game data: ${n} files -> ${path.relative(process.cwd(), OUT) || OUT}`);
