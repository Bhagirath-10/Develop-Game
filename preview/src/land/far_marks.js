// What stands alone in the open land and is seen from afar (plan 27, 5.1 and 5.3; package M4): great trees with a flag, tall masts, posts of old sacrifices, smoke.
// Each is really there: the tree is one of the land's own trees (build.js buildTrees), the mast is drawn near as far (render/farworld.js).
// x, y km; what: banyan (a great tree) | mast (a tall pole with a long flag) | posts (a ring of sacrifice posts) | palms (three tall palms) | none (smoke or birds only)
// flag: its colour, a tree's flag stands beside it; smoke: 1 thin to 3 thick; birds: kites over it; ch: from .. to chapter (none: always)
export const FLAGS = { red: [0.42, 0.03, 0.02], white: [0.75, 0.72, 0.64], yellow: [0.62, 0.36, 0.03], blue: [0.04, 0.1, 0.34], green: [0.05, 0.22, 0.07], black: [0.03, 0.03, 0.035], orange: [0.62, 0.17, 0.02] };
export const MARKS = [
  // the Kuru country: the great banyan south of the capital; the smoke of Khandava (from the burning on thicker); the relay masts of the king's riders
  { id: 'red_banyan', what: 'banyan', flag: 'red', x: 9.294, y: 7.758 }, { id: 'khandava_smoke', what: 'none', x: 5.75, y: 9.25, smoke: 3, black: true, birds: 5, ch: [6, 18] }, { id: 'khandava_mist', what: 'none', x: 5.75, y: 9.25, smoke: 3, birds: 4, ch: [1, 5] },
  { id: 'doab_mast', what: 'mast', flag: 'yellow', x: 7.45, y: 7.6 }, { id: 'white_banyan', what: 'banyan', flag: 'white', x: 11.135, y: 5.353 }, { id: 'ganga_palms', what: 'palms', x: 10.3, y: 6.6 }, { id: 'hunters_mast', what: 'mast', flag: 'green', x: 8.0, y: 11.3 }, { id: 'herders_mast', what: 'mast', flag: 'orange', x: 5.6, y: 12.3 },
  { id: 'yamuna_palms', what: 'palms', x: 6.533, y: 10.722 }, { id: 'kuru_posts', what: 'posts', flag: 'red', x: 3.338, y: 11.616, birds: 4 }, { id: 'dvaita_banyan', what: 'banyan', flag: 'orange', x: 3.0, y: 9.6 }, { id: 'ridge_posts', what: 'posts', flag: 'white', x: 5.0, y: 8.35 },
  // Panchala: the kilns of Kampilya, the red mast of Drona's half, the ferry palms
  { id: 'kiln_smoke', what: 'none', x: 12.582, y: 2.276, smoke: 2, fire: true }, { id: 'kiln_smoke_2', what: 'none', x: 12.66, y: 3.31, smoke: 1 }, { id: 'drona_mast', what: 'mast', flag: 'red', x: 13.05, y: 9.35 }, { id: 'rice_palms', what: 'palms', x: 13.0, y: 7.7 }, { id: 'ramganga_banyan', what: 'banyan', flag: 'yellow', x: 14.55, y: 8.4 },
  { id: 'panchala_banyan', what: 'banyan', flag: 'green', x: 12.438, y: 4.721 }, { id: 'ghat_mast', what: 'mast', flag: 'blue', x: 13.994, y: 3.581 }, { id: 'ravine_kites', what: 'none', x: 13.2, y: 0.9, birds: 6 }, { id: 'east_palms', what: 'palms', x: 14.9, y: 1.6 },
  // Surasena and Matsya
  { id: 'vraja_banyan', what: 'banyan', flag: 'blue', x: 6.75, y: 3.2 }, { id: 'yamuna_mast', what: 'mast', flag: 'white', x: 6.2, y: 4.7 }, { id: 'mathura_palms', what: 'palms', x: 7.9, y: 3.6 }, { id: 'ridge_banyan', what: 'banyan', flag: 'black', x: 3.35, y: 5.65 }, { id: 'matsya_mast', what: 'mast', flag: 'green', x: 2.6, y: 3.7 }, { id: 'west_mast', what: 'mast', flag: 'orange', x: 0.55, y: 1.35 },
  // Trigarta
  { id: 'oath_posts', what: 'posts', flag: 'orange', x: 2.4, y: 14.7, birds: 3 }, { id: 'trigarta_banyan', what: 'banyan', flag: 'red', x: 1.57, y: 14.75 }, { id: 'pass_mast', what: 'mast', flag: 'yellow', x: 0.8, y: 15.2 }, { id: 'snow_mast', what: 'mast', flag: 'white', x: 1.0, y: 15.6 },
  // the journeys: Anarta, Magadha, Gandhara
  { id: 'sea_palms', what: 'palms', x: 19.4, y: 7.2 }, { id: 'festival_mast', what: 'mast', flag: 'yellow', x: 20.1, y: 8.3 }, { id: 'shore_posts', what: 'posts', flag: 'blue', x: 18.4, y: 8.9 }, { id: 'magadha_banyan', what: 'banyan', flag: 'orange', x: 20.9, y: 14.6 }, { id: 'magadha_mast', what: 'mast', flag: 'white', x: 19.1, y: 13.2 },
  { id: 'serpent_posts', what: 'posts', flag: 'green', x: 21.3, y: 12.9 }, { id: 'horse_mast', what: 'mast', flag: 'red', x: 20.2, y: 1.6 }, { id: 'gandhara_banyan', what: 'banyan', flag: 'white', x: 20.4, y: 2.8 },
];
// the great trees among them, for build.js: [x, y, scale, kind of buildTrees]
export const GREAT = MARKS.flatMap((m) => (m.what === 'banyan' ? [[m.x, m.y, 2.35, 1]] : m.what === 'palms' ? [[m.x, m.y, 2.1, 7], [m.x + 0.006, m.y - 0.003, 1.8, 7], [m.x - 0.004, m.y - 0.005, 1.9, 7]] : []));
// which journey a place belongs to: from one realm nothing of another is seen (they lie side by side only in our numbers)
export const realmOf = (x, y) => (x < 17 ? 'heart' : y > 11.5 ? 'magadha' : y > 5.2 ? 'anarta' : 'gandhara');
// what a walled town shows over its wall, no two alike: the roof on the king's house and its flag (far_shapes.js crownShape).  Hastinapura's palace is a built one.
export const CROWNS = {
  indraprastha: ['gold', 'white'], ahichchhatra: ['keep', 'red'], kampilya: ['tiers', 'yellow'], mathura: ['drums', 'black'], viratanagara: ['hall', 'green'], girivraja: ['drum', 'orange'], dwaraka: ['spires', 'yellow'], takshashila: ['pillars', 'red'],
  upaplavya: ['tower', 'yellow'], manipura: ['tiers', 'green'], shakala: ['dome', 'white'], prasthala: ['beacon', 'red'], hill_fort_m: ['beacon', 'orange'],
};

// from how far each is seen (km): hills, hills in squares of 62 m (else 125 m), towns and thick smoke, villages, trees and masts
export const SEE = 6.2, FINE = 1.5, TOWN = 6.2, VILLAGE = 2.2, MARK = 3.4;
// the room for the pieces in render/farworld.js: [how many, corners, numbers of the triangle list]
export const ROOM = { fine: [14, 417, 1920], hill: [92, 145, 580], town: [4, 1720, 2600], crown: [5, 480, 780], small: [24, 440, 660] };
// is a hill's square worth its triangles from d km away?  top, low: its highest and lowest ground, eye: his own height (m); lite: the weakest phones.  (0.0045: five lines of the 1080)
// (above 1: yes)
export const worth = (top, low, eye, d, lite) => Math.max(top - Math.max(LOW_M, low), top - eye) * (1 + 0.5 * Math.min(1, Math.max(0, (d - 0.9) / 2.7))) / (Math.max(0.3, d) * (lite ? 14 : 9));
// the most triangles of the far world in one picture, whichever way he looks (plan 27, 5.3: 4,500, on the weakest phones 3,000)
export const MOST = { full: 4300, lite: 2900 };
// L: [{ az (rad), half (rad: half its width as he sees it), tris, w: its worth, 0 for what always stays }] -> the ones to leave out, the least worth first, so that no picture has more than `most`
const VIEW = 0.9, WAYS = 36;          // (half of what a wide phone shows, 0.81, and half the step from one way to the next)
export function spare(L, most) {
  const out = new Set(); let all = 0; for (const p of L) all += p.tris; if (all <= most) return out; const low = L.filter((p) => p.w > 0).sort((a, b) => a.w - b.w);
  for (let i = 0; i < WAYS; i++) { const a = i / WAYS * Math.PI * 2, inn = (p) => { let d = Math.abs(p.az - a) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d; return d < VIEW + p.half; }; let n = 0; for (const p of L) if (!out.has(p) && inn(p)) n += p.tris; for (const p of low) { if (n <= most) break; if (!out.has(p) && inn(p)) { out.add(p); n -= p.tris; } } }
  return out;
}
const LOW_M = 8;
// on the weakest phones: no fine squares, and of a town farther than this (km) only the roof of its king's house
export const TOWN_LITE = 3;
