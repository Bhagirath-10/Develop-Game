// Whose door it is, and in which block of the town it is looked for (town_zones.js: i from the west, j from the south).  Pure words and numbers: make_town_doors.mjs finds the door, town_doors.js opens it.
export const WISH = [
  { id: 'smith', zone: 's', block: [4, 3], sign: 'hammer' }, { id: 'potter', zone: 'p', block: [10, 1], sign: 'pot' }, { id: 'dyer', zone: 'y', block: [10, 4], sign: 'cloth', back: true },
  { id: 'dice', zone: 'b', block: [6, 2], sign: 'dice' }, { id: 'lender', zone: 'm', block: [10, 7], sign: 'coin' }, { id: 'rich', zone: 'r', block: [3, 9], sign: 'lotus' },
  { id: 'inn', zone: 'g', block: [1, 8], sign: 'moon', back: true }, { id: 'healer', zone: 'v', block: [13, 10], sign: 'leaf' }, { id: 'temple', zone: 't', block: [6, 13], sign: 'fire' },
  { id: 'archive', zone: 't', block: [9, 11], sign: 'leafs' }, { id: 'soldier', zone: 'd', block: [13, 1], sign: 'spear' }, { id: 'home', zone: 'n', block: [12, 6], sign: 'sun' },
];
export const HALF = 6;          // half the widest room, from corner to corner (m)
