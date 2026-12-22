// Where the curiosities are (curio.js): every spot in world km (x east, y north) on a BUILT tile, next to a real thing
// of the tile (a well, a shrine, a gate, a wall walk, a tower gallery, the river steps), chosen from the tile layout
// (pipeline/tile_build.py settlement_plan, the tiles' placements) and checked in the running game by test_curio.mjs
// (raycasts: on the floor, not floating, not inside a wall).
//   y   'ground' the bare ground; 'top' the highest surface (a roof, a wall walk, a gallery); a number: the highest
//       surface below that many metres over the ground (under a gate's arch, on a tree platform)
//   rot the stone's turn (radians) so its face looks to the path the player comes along

// ---- the 27 star stones, in the order of the nakshatras (three nines: the west of Hastinapura, the east and the palace,
// the land outside the walls)
export const STONES = [
  // the first nine: Ashvini .. Ashlesha (the west gate, the wells and shrines of the west market)
  { at: [8.47530, 9.39200], y: 'ground', where: 'trough', rot: 0 },                 // Ashvini (the horse twins): by the horses' trough at the west gate
  { at: [8.49320, 9.38860], y: 'ground', where: 'shrine', rot: 2.4 },               // Bharani: at the gate shrine
  { at: [8.50760, 9.33300], y: 'top', where: 'wall', rot: 0 },                      // Krittika (the fire): on the west wall walk, south of the ladder
  { at: [8.99100, 9.18060], y: 'ground', where: 'well', rot: 1.57 },                // Rohini: at the well of the market square
  { at: [8.99190, 9.13540], y: 'ground', where: 'tree', rot: -1.57 },               // Mrigashira: at the foot of a great tree of the avenue
  { at: [8.98850, 9.18600], y: 'ground', where: 'shrine', rot: 1.57 },              // Ardra: at the square's shrine
  { at: [8.99150, 9.37750], y: 'ground', where: 'shrine', rot: 1.57 },              // Punarvasu: at the market shrine
  { at: [8.99110, 9.04050], y: 'ground', where: 'well', rot: 1.57 },                // Pushya: at the south well
  { at: [8.51120, 9.36720], y: 3.0, where: 'arch', rot: 1.57 },                      // Ashlesha (the serpent): under the west gate's arch
  // the middle nine: Magha .. Jyeshtha (the palace, the east market, the river gate, the river tower)
  { at: [9.00000, 9.45200], y: 'ground', where: 'palace', rot: 0 },                 // Magha (the throne): before the palace
  { at: [9.01120, 9.30100], y: 'ground', where: 'well', rot: -1.57 },               // Purva Phalguni: at the east well
  { at: [9.01200, 9.29520], y: 'ground', where: 'shrine', rot: -1.57 },             // Uttara Phalguni: at the east square's shrine
  { at: [9.00760, 9.22310], y: 'ground', where: 'tree', rot: -1.57 },               // Hasta (the hand): at the foot of a tree platform
  { at: [9.00820, 9.42240], y: 'ground', where: 'shrine', rot: -1.57 },             // Chitra: at the east market shrine
  { at: [9.48495, 9.88900], y: 12, where: 'tower', rot: -1.57 },                     // Swati (the wind): on the river tower's gallery
  { at: [9.51010, 9.39480], y: 'ground', where: 'trough', rot: 3.14 },              // Vishakha: by the trough at the east gate
  { at: [9.48750, 9.42900], y: 3.0, where: 'arch', rot: 1.57 },                      // Anuradha: under the east gate's arch
  { at: [9.49250, 9.70000], y: 'top', where: 'wall', rot: 0 },                      // Jyeshtha: on the east wall walk
  // the last nine: Mula .. Revati (the cremation grove, the river, the hamlet, the south gate, the herders, Varanavata)
  { at: [9.55920, 8.80300], y: 'ground', where: 'roots', rot: 0 },                  // Mula (the root): at the roots of the old fig of the cremation grove
  { at: [9.71200, 9.30000], y: 'ground', where: 'river', rot: 1.57 },               // Purva Ashadha (the waters): at the river's edge below the steps
  { at: [9.71050, 9.09060], y: 'ground', where: 'hut', rot: 0 },                    // Uttara Ashadha: by a hut of the ferry hamlet
  { at: [9.02900, 8.91250], y: 3.0, where: 'arch', rot: 0 },                         // Shravana (the ear): under the south gate's arch
  { at: [8.51505, 8.91100], y: 12, where: 'tower', rot: 1.57 },                      // Dhanishtha (the drum): on the herders' tower gallery
  { at: [8.44200, 8.59000], y: 'ground', where: 'tent', rot: 0 },                   // Shatabhisha: among the tents of the herders' camp
  { at: [9.00300, 9.92350], y: 'ground', where: 'straw', rot: 3.14 },               // Purva Bhadrapada: by the straw heap at the north gate
  { at: [7.50050, 9.63220], y: 3.0, where: 'arch', rot: 1.57 },                      // Uttara Bhadrapada: under Varanavata's east gate
  { at: [8.94400, 9.92500], y: 'ground', where: 'shrine', rot: 3.14 },              // Revati (the road's guardian): at the shrine of the north road
];
// the gifts of the three nines: money (nishka) and things for the satchel
export const GROUP_GIFT = [
  { money: 2, items: { item_honey: 2, item_herb_paste: 2 } },
  { money: 3, items: { item_calm_draught: 2 } },
  { money: 5, items: { item_meal_odana: 2 } },
];

// ---- high places (CU8): a ladder from the ground to a top the hero stands on; view: true reveals (a slow pan, up to
// three rough circles, the nearest rumour, the other high places).  base: the ladder's foot (on the ground); edge: where
// its top leans; top: where he stands (y as for the stones).  No temple towers: the period has none (pipeline/city.py
// fire_altar), so the high places are the gate walls and the corner towers of the towns.
export const CLIMBS = [
  // the west gate: the wall walk north of the gate's south tower (7 m up), the ladder against the town side of the rampart
  { id: 'v_west_gate', view: true, base: [8.51550, 9.34500], edge: [8.51000, 9.34500], top: [8.50760, 9.34500], y: 'top' },
  // the north-east corner tower over the Ganga: its gallery (about 11 m up), the ladder at its town-side corner
  { id: 'v_ne_tower', view: true, base: [9.48120, 9.88500], edge: [9.48460, 9.88660], top: [9.48495, 9.88680], y: 12 },
  // the south-west corner tower over the herders' camp
  { id: 'v_sw_tower', view: true, base: [8.51880, 8.91600], edge: [8.51540, 8.91340], top: [8.51505, 8.91320], y: 12 },
  // Varanavata's east wall walk (5 m up), south of its gate
  { id: 'v_varana_gate', view: true, base: [7.49750, 9.60000], edge: [7.50275, 9.60000], top: [7.50550, 9.60000], y: 'top' },
];

// ---- animals that lead to secrets (CU5): it waits at its start; near it, it leads along its path (it waits when the
// hero falls behind); at the end something is hidden.  hours: when it is out (a day bird, a dog at any hour).
export const ANIMALS = [
  // a stray dog by the school of arms: along the street east, then south down the middle of the bazaar avenue to its well
  { id: 'dog', kind: 'dog', hours: [0, 24], speed: 2.6,
    path: [[8.76000, 9.30500], [8.80000, 9.30500], [8.85000, 9.30500], [8.90000, 9.30500], [8.95000, 9.30500], [8.99600, 9.30500], [8.99800, 9.27000], [8.99800, 9.22000], [8.99700, 9.19700], [8.99400, 9.18700]],
    gift: { money: 1, items: { item_meal_odana: 1 }, rumour: true } },
  // a white crow on the south wall by the gate: out over the fields to the cremation grove
  { id: 'crow', kind: 'crow', hours: [6, 19], speed: 6,
    path: [[9.01650, 8.90760, 'top'], [9.03100, 8.89300], [9.12000, 8.88600], [9.25000, 8.86000], [9.40000, 8.84000], [9.50000, 8.83400], [9.56400, 8.83000]],
    gift: { money: 4 } },
  // a kingfisher on the bank below the river steps: south along the water to the reeds by the ferry hamlet
  { id: 'kingfisher', kind: 'kingfisher', hours: [5, 19], speed: 5,
    path: [[9.70800, 9.34000], [9.71800, 9.27000], [9.72400, 9.20000], [9.73200, 9.13000], [9.74000, 9.06500]],
    gift: { money: 3, reveal: true } },
];

// ---- the Moon's stone (all 27): the old ghat of the water offerings on the Ganga (loc_ganga_rites_ghat)
export const SECRET = { at: [9.68800, 9.55000], r: 140, gift: { money: 10, dharma: 3 } };
