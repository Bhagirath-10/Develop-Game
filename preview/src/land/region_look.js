// How each region of the land looks and sounds (docs/design/27-better-map.md, 5.4; package M9): its ground and grass, its three trees, its light and haze, its
// roads, its sound, and its name when he comes into it.  One table (LOOKS); every part of the game that needs a region's look asks here.
// Used in the page and in the land worker: no three.js here, nothing of the page at the top.
// The border between two regions is bent and soft: over some 500 m the one goes over into the other (weights(), 0 to 1, together 1).
import { vnoise, smooth, clamp, hash2 } from './noise.js';

// The kinds of trees (land/build.js): 0 big neem, 1 banyan or fig, 2 neem, 3 small neem, 4 bush, 5 pine, 6 sal, 7 fan palm, 8 thorn, 9 dead trunk, 10 bamboo, 11 mango (a round dense crown)
// earth, grass: the ground's colours as the eye has them (sRGB); cover: how much of it is grass (0.5: as the land had it everywhere); lift: how much paler or darker the woods' floor is
// trees: his three trees and how many of each; lone: how many stand alone in the open (1: 85 to the square km); bush: how many bushes among them; leaf: the leaves' colour as factors; char: how dark the dead trunks are (burnt)
// air: haze and light by day, as factors on the hour's own (fog: the haze's colour, den: how thick; sun, si: the light's colour, how strong; con, sat, gain: the picture)
// road: the colour of the roads; map: how strong his colour is on the painted map
const L = (o) => ({ cover: 0.5, lone: 1, bush: 0.2, leaf: [1, 1, 1], char: 1, road: null, ...o, air: { fog: [1, 1, 1], den: 1, sun: [1, 1, 1], si: 1, sat: 1, con: 1, gain: [1, 1, 1], ...o.air } });
export const LOOKS = {
  hastinapura: L({ name: ['Hastinapura', 'हस्तिनापुर'], line: ['The seat of the Kuru kings', 'कुरु राजाओं की राजधानी'],
    earth: [128, 98, 64], grass: [116, 106, 58], cover: 0.5, trees: [[2, 0.52], [1, 0.16], [11, 0.32]], lone: 1.3, bush: 0.1, leaf: [1.05, 1, 0.9], road: [150, 122, 84],
    air: { fog: [1.06, 1, 0.9], sun: [1.03, 0.98, 0.88], gain: [1.02, 1, 0.965] } }),
  kuru_hunting_forest: L({ name: ['Kuru hunting forest', 'कुरु मृगया-वन'], line: ['Here the princes hunt', 'यहाँ राजकुमार शिकार करते हैं'],
    earth: [112, 84, 48], grass: [104, 100, 48], cover: 0.45, trees: [[2, 0.5], [8, 0.3], [0, 0.2]], lone: 1.6, bush: 0.25, leaf: [1.08, 1.04, 0.85], road: [128, 98, 62],
    air: { fog: [0.93, 1.02, 0.86], den: 1.25, si: 0.92, gain: [0.985, 1.01, 0.955] } }),
  nishada_forest: L({ name: ['Nishada forest', 'निषाद वन'], line: ["The home of Ekalavya's people", 'एकलव्य के लोगों का घर'],
    earth: [58, 57, 42], grass: [60, 71, 40], cover: 0.6, trees: [[6, 0.45], [7, 0.43], [10, 0.12]], lone: 1.6, bush: 0.3, leaf: [0.82, 0.98, 0.86], road: [88, 74, 54],
    air: { fog: [0.84, 0.95, 0.9], den: 2.2, sun: [0.96, 1, 0.98], si: 0.72, sat: 0.92, gain: [0.95, 1, 0.97] } }),
  hidimba_forest: L({ name: ["Hidimba's forest", 'हिडिंब वन'], line: ['Deep sal woods, few men', 'घने साल के वन, लोग कम'],
    earth: [98, 76, 50], grass: [80, 90, 46], cover: 0.45, trees: [[6, 0.52], [1, 0.38], [10, 0.1]], lone: 1.6, bush: 0.25, leaf: [0.78, 0.92, 0.9], road: [98, 82, 60],
    air: { fog: [0.8, 0.92, 0.94], den: 1.6, sun: [0.98, 1, 0.98], si: 0.78, sat: 0.96, gain: [0.95, 0.99, 1] } }),
  varanavata: L({ name: ['Varanavata', 'वारणावत'], line: ["The town of Shiva's fair", 'शिव के मेले का नगर'],
    earth: [164, 146, 114], grass: [142, 134, 84], cover: 0.36, trees: [[2, 0.55], [3, 0.2], [11, 0.25]], lone: 1, bush: 0.12, leaf: [1.02, 1.04, 0.96], road: [182, 164, 132],
    air: { fog: [1.06, 1.03, 0.98], den: 1.4, si: 0.93, con: 0.95, gain: [1.015, 1, 0.985] } }),
  // (Khandava before the fire; what the fire left of it: STATES)
  khandava: L({ name: ['Khandava', 'खांडव'], line: ['The dark wood of Takshaka', 'तक्षक का घना वन'],
    earth: [84, 74, 50], grass: [76, 86, 44], cover: 0.5, trees: [[2, 0.45], [1, 0.25], [10, 0.3]], lone: 1.6, bush: 0.3, leaf: [0.76, 0.86, 0.72], road: [100, 84, 60],
    air: { fog: [0.84, 0.88, 0.84], den: 2, si: 0.76, sat: 0.9, gain: [0.97, 0.99, 0.96] } }),
  indraprastha: L({ name: ['Indraprastha', 'इंद्रप्रस्थ'], line: ['The red ridge by the Yamuna', 'यमुना किनारे लाल पहाड़ी'],
    earth: [152, 94, 66], grass: [84, 112, 50], cover: 0.6, trees: [[1, 0.4], [7, 0.3], [11, 0.3]], lone: 1.7, bush: 0.12, leaf: [0.92, 1.12, 0.84], road: [158, 114, 88],
    air: { fog: [0.96, 1, 1.07], den: 0.6, si: 1.05, sat: 1.07, gain: [1.01, 1, 0.995] } }),
  kurujangala: L({ name: ['Kurujangala', 'कुरुजांगल'], line: ['Wide yellow grassland', 'पीली घास का खुला मैदान'],
    earth: [158, 134, 76], grass: [178, 148, 62], cover: 0.78, trees: [[8, 0.6], [2, 0.3], [3, 0.1]], lone: 0.6, bush: 0.15, leaf: [1.15, 1.05, 0.8], road: [170, 142, 96],
    air: { fog: [1.05, 1.02, 0.9], den: 0.75, sun: [1.02, 1, 0.92], si: 1.04, gain: [1.025, 1.005, 0.94] } }),
  himavat_foothills: L({ name: ['Foothills of Himavat', 'हिमवत की तलहटी'], line: ['Pines, grey rock, cold wind', 'चीड़, पत्थर और ठंडी हवा'],
    earth: [106, 104, 96], grass: [78, 98, 62], cover: 0.5, trees: [[5, 0.68], [0, 0.2], [6, 0.12]], lone: 1.6, bush: 0.12, leaf: [0.8, 0.96, 0.98], road: [132, 128, 118],
    air: { fog: [0.84, 0.95, 1.12], den: 0.85, sun: [0.94, 0.99, 1.08], sat: 0.95, gain: [0.95, 0.99, 1.055] } }),
  gangadvara: L({ name: ['Gangadvara', 'गंगाद्वार'], line: ['Here the Ganga leaves the hills', 'यहाँ गंगा पहाड़ों से उतरती है'],
    earth: [150, 148, 138], grass: [94, 118, 74], cover: 0.45, trees: [[5, 0.42], [6, 0.4], [2, 0.18]], lone: 1.4, bush: 0.15, leaf: [0.88, 1.02, 0.94], road: [172, 168, 156],
    air: { fog: [0.9, 1, 1.1], den: 0.5, sun: [0.97, 1, 1.05], si: 1.04, gain: [0.98, 1, 1.03] } }),
  panchala_terai: L({ name: ['Terai of Panchala', 'पांचाल तराई'], line: ['Tall grass, wet ground', 'ऊँची घास, गीली धरती'],
    earth: [78, 82, 50], grass: [86, 114, 50], cover: 0.8, trees: [[1, 0.4], [7, 0.3], [10, 0.3]], lone: 1.3, bush: 0.35, leaf: [0.95, 1.14, 0.78], road: [116, 96, 66],
    air: { fog: [0.98, 1.06, 0.96], den: 2.1, si: 0.87, gain: [0.98, 1.02, 0.955] } }),
  north_panchala: L({ name: ['North Panchala', 'उत्तर पांचाल'], line: ['The green fields of Ahichchhatra', 'अहिच्छत्र के हरे खेत'],
    earth: [108, 98, 62], grass: [98, 128, 54], cover: 0.68, trees: [[11, 0.6], [7, 0.3], [2, 0.1]], lone: 1.1, bush: 0.12, leaf: [1.02, 1.12, 0.78], road: [146, 124, 78],
    air: { fog: [1.06, 1.03, 0.89], den: 1.1, sun: [1.04, 1, 0.9], gain: [1.02, 1.01, 0.95] } }),
  panchala_south: L({ name: ['South Panchala', 'दक्षिण पांचाल'], line: ['The land of King Drupada', 'राजा द्रुपद की धरती'],
    earth: [148, 98, 70], grass: [116, 122, 60], cover: 0.5, trees: [[2, 0.45], [1, 0.4], [3, 0.15]], lone: 1, bush: 0.12, leaf: [1.02, 1, 0.86], road: [162, 114, 86],
    air: { fog: [1.08, 0.97, 0.88], sun: [1.05, 0.97, 0.88], gain: [1.04, 0.99, 0.945] } }),
  charmanvati_ravines: L({ name: ['Charmanvati ravines', 'चर्मण्वती के बीहड़'], line: ['Clay walls, and robbers', 'मिट्टी की दीवारें, और डाकू'],
    earth: [180, 134, 84], grass: [164, 134, 82], cover: 0.25, trees: [[8, 0.75], [3, 0.15], [9, 0.1]], lone: 0.9, bush: 0.25, leaf: [1.12, 0.98, 0.78], road: [192, 152, 106],
    air: { fog: [1.1, 0.99, 0.85], den: 0.65, sun: [1.03, 0.98, 0.92], si: 1.08, con: 1.05, gain: [1.02, 0.99, 0.96] } }),
  doab_villages: L({ name: ['Doab villages', 'दोआब के गाँव'], line: ['Between Ganga and Yamuna', 'गंगा और यमुना के बीच'],
    earth: [146, 126, 78], grass: [118, 134, 54], cover: 0.6, trees: [[1, 0.68], [11, 0.26], [2, 0.06]], lone: 0.75, bush: 0.08, leaf: [1, 1.02, 0.88], road: [164, 140, 98],
    air: { fog: [1.07, 1.03, 0.94], den: 1.9, si: 0.92, con: 0.95, gain: [1.015, 1.005, 0.965] } }),
  surasena: L({ name: ['Surasena', 'शूरसेन'], line: ['The cow meadows of Mathura', 'मथुरा की गायों के मैदान'],
    earth: [112, 110, 58], grass: [106, 140, 52], cover: 0.8, trees: [[1, 0.5], [11, 0.2], [8, 0.3]], lone: 1.4, bush: 0.12, leaf: [1.02, 1.18, 0.74], road: [160, 134, 88],
    air: { fog: [1.08, 1.04, 0.86], den: 1.2, sun: [1.05, 0.99, 0.84], gain: [1.03, 1.02, 0.925] } }),
  matsya: L({ name: ['Matsya', 'मत्स्य'], line: ['The land of King Virata', 'राजा विराट की धरती'],
    earth: [168, 116, 80], grass: [158, 132, 80], cover: 0.35, trees: [[8, 0.62], [2, 0.3], [3, 0.08]], lone: 1.2, bush: 0.3, leaf: [1.1, 1, 0.82], road: [178, 136, 100],
    air: { fog: [1.08, 1.03, 0.98], den: 0.8, si: 1.08, con: 1.05, gain: [1.03, 1, 0.975] } }),
  matsya_hills: L({ name: ['Hills of Matsya', 'मत्स्य की पहाड़ियाँ'], line: ['Bare ridges, long shadows', 'नंगी चोटियाँ, लंबी छायाएँ'],
    earth: [146, 126, 112], grass: [140, 128, 98], cover: 0.3, trees: [[8, 0.7], [9, 0.1], [3, 0.2]], lone: 0.8, bush: 0.35, leaf: [1, 0.98, 0.95], road: [168, 140, 118],
    air: { fog: [1.02, 0.95, 1], den: 0.6, si: 1.08, con: 1.09, sat: 0.9, gain: [1.02, 0.99, 1] } }),
  kamyaka: L({ name: ['Kamyaka', 'काम्यक वन'], line: ["A light wood at the desert's edge", 'मरुभूमि के किनारे का वन'],
    earth: [172, 142, 92], grass: [142, 132, 72], cover: 0.34, trees: [[2, 0.5], [8, 0.35], [3, 0.15]], lone: 1.6, bush: 0.2, leaf: [1.14, 1.12, 0.84], road: [190, 160, 112],
    air: { fog: [1.06, 1.02, 0.9], den: 0.9, sun: [1.03, 1, 0.92], gain: [1.02, 1.005, 0.955] } }),
  dvaita: L({ name: ['Dvaita', 'द्वैत वन'], line: ['The wood round the lake', 'झील के चारों ओर का वन'],
    earth: [86, 88, 60], grass: [84, 106, 58], cover: 0.6, trees: [[6, 0.5], [1, 0.38], [3, 0.12]], lone: 1.6, bush: 0.18, leaf: [0.88, 1.08, 0.94], road: [116, 106, 80],
    air: { fog: [0.92, 1.04, 1.05], den: 1.35, si: 0.95, gain: [0.975, 1.015, 1.005] } }),
  sarasvati_banks: L({ name: ['Sarasvati banks', 'सरस्वती तट'], line: ['A holy river lost in the sand', 'रेत में खोई पवित्र नदी'],
    earth: [208, 172, 114], grass: [186, 156, 96], cover: 0.18, trees: [[8, 0.85], [9, 0.1], [7, 0.05]], lone: 0.45, bush: 0.35, leaf: [1.12, 1.04, 0.86], road: [214, 182, 130],
    air: { fog: [1.16, 1.08, 0.92], den: 1.4, sun: [1.03, 1, 0.92], si: 1.08, sat: 0.94, gain: [1.035, 1.015, 0.95] } }),
  kurukshetra: L({ name: ['Kurukshetra', 'कुरुक्षेत्र'], line: ['The field of dharma', 'धर्म का क्षेत्र'],
    earth: [144, 122, 98], grass: [126, 122, 80], cover: 0.5, trees: [[1, 0.35], [3, 0.35], [8, 0.3]], lone: 0.3, bush: 0.2, leaf: [1.04, 1, 0.88], road: [170, 150, 124],
    air: { fog: [1.12, 1.02, 0.86], den: 1.5, sun: [1.02, 0.99, 0.92], sat: 0.93, gain: [1.025, 1, 0.955] } }),
  trigarta_hills: L({ name: ['Trigarta hills', 'त्रिगर्त पहाड़ियाँ'], line: ['The hills of King Susharman', 'राजा सुशर्मा की पहाड़ियाँ'],
    earth: [112, 120, 100], grass: [86, 116, 80], cover: 0.65, trees: [[5, 0.5], [8, 0.25], [2, 0.25]], lone: 1.3, bush: 0.2, leaf: [0.86, 1.02, 1.02], road: [138, 134, 118],
    air: { fog: [0.86, 0.92, 0.98], den: 1.8, sun: [0.94, 0.99, 1.05], si: 0.72, sat: 0.86, gain: [0.96, 1, 1.02] } }),
  magadha: L({ name: ['Magadha', 'मगध'], line: ['The land of the five hills', 'पाँच पहाड़ियों का देश'],
    earth: [92, 78, 68], grass: [84, 110, 48], cover: 0.6, trees: [[6, 0.45], [10, 0.35], [7, 0.2]], lone: 1.5, bush: 0.2, leaf: [0.88, 1.04, 0.8], road: [118, 98, 84],
    air: { fog: [1, 1, 0.92], den: 1.9, si: 0.9, gain: [1.01, 1.01, 0.96] } }),
  anarta: L({ name: ['Anarta', 'आनर्त'], line: ['The land by the western sea', 'पश्चिमी सागर का देश'],
    earth: [210, 184, 138], grass: [158, 156, 92], cover: 0.34, trees: [[7, 0.72], [8, 0.2], [3, 0.08]], lone: 1.6, bush: 0.15, leaf: [1, 1.08, 0.86], road: [216, 194, 154],
    air: { fog: [1.02, 1.07, 1.1], den: 1.6, si: 1.03, gain: [1, 1.01, 1.005] } }),
  gandhara: L({ name: ['Gandhara', 'गांधार'], line: ['The home of Queen Gandhari', 'रानी गांधारी का मायका'],
    earth: [148, 130, 118], grass: [136, 132, 94], cover: 0.35, trees: [[5, 0.6], [8, 0.3], [3, 0.1]], lone: 0.5, bush: 0.25, leaf: [0.92, 0.98, 1], road: [172, 154, 140],
    air: { fog: [0.98, 0.98, 1.12], den: 0.45, sun: [1, 0.99, 1.04], si: 1.05, con: 1.04, sat: 0.9, gain: [1.01, 0.99, 1.035] } }),
};
// What becomes of a region in the story (game/world/regions.json chapter_states): Khandava burns in chapter 6; in chapter 11 the grass and the young trees are back
const K = LOOKS.khandava;
export const STATES = { khandava: {
  forest: K,
  burned: L({ ...K, line: ['Burnt by the fire of Agni', 'अग्नि का जलाया हुआ वन'], earth: [56, 48, 42], grass: [84, 104, 44], cover: 0.3, char: 0.2, trees: [[9, 0.85], [10, 0.1], [3, 0.05]], lone: 1.6, bush: 0.1, leaf: [0.7, 0.78, 0.6], road: [86, 74, 64],
    air: { fog: [1.02, 0.88, 0.76], den: 1.9, sun: [1.05, 0.93, 0.82], si: 0.84, sat: 0.84, gain: [1.035, 0.975, 0.91] } }),
  regrowth: L({ ...K, line: ['New grass on black soil', 'काली मिट्टी पर नई घास'], earth: [82, 80, 50], grass: [92, 124, 50], cover: 0.8, char: 0.3, trees: [[9, 0.35], [10, 0.4], [3, 0.25]], lone: 1.6, bush: 0.3, leaf: [1.05, 1.25, 0.72], road: [98, 84, 70],
    air: { fog: [1, 1, 0.92], den: 1.2, sat: 1.02, gain: [1, 1.01, 0.96] } }),
} };
export const stateAt = (chapter) => (chapter >= 11 ? 'regrowth' : chapter >= 7 ? 'burned' : 'forest');

const S2L = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const L2S = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const SOFT = 0.25, WIND = 0.15;          // km: half the width of a border, and how far it winds to each side
const REALM = 0.7;                       // km: a far realm goes over into the land between the realms over this
const HEART = [0, 0, 16, 16];
// a region's numbers in a row, quick to mix: earth, grass, road (linear), cover, lone, bush
const pack = (l) => [...l.earth.map(S2L), ...l.grass.map(S2L), ...(l.road || [138, 112, 78]).map(S2L), l.cover, l.lone, l.bush, ...l.leaf, l.char];
const NV = 16;

// planLooks(spec, regions, locs): once, at the end of makeSpec (spec.js)
export function planLooks(spec, regions) {
  spec.looks = regions.regions.filter((r) => LOOKS[r.id] && r.bbox_km).map((r) => ({ id: r.id, box: r.bbox_km, far: r.bbox_km[0] >= 16 }));
}
// makeLooks(spec) -> the looks of the land at any point (height.js: this.looks)
export function makeLooks(spec) { return spec.looks && spec.looks.length ? new Looks(spec.looks) : null; }

const P = [0, 0, 0];          // (a colour in hand: Looks.pale)
export class Looks {
  constructor(list) {
    this.R = list.map((r) => ({ ...r, look: LOOKS[r.id], v: Float64Array.from(pack(LOOKS[r.id])) })); this.byId = new Map(this.R.map((r) => [r.id, r]));
    this.cells = new Map(); this.w = { n: 0, r: [], k: [], all: 0 }; this.v = new Float64Array(NV); this.state = 'forest';
  }
  // Khandava before and after the fire; true: it has changed
  setState(name) { if (name === this.state || !STATES.khandava[name]) return false; this.state = name; const r = this.byId.get('khandava'); if (r) { r.look = STATES.khandava[name]; r.v = Float64Array.from(pack(r.look)); } this.table = null; return true; }
  // the regions that reach into a square of 1 km
  near(ix, iy) {
    const key = ix * 4096 + iy; let c = this.cells.get(key); if (c) return c;
    const m = SOFT + WIND + 0.02, X = (v) => clamp(v, 0, 15.999), out = ix < 0 || iy < 0 || ix >= 16 || iy >= 16;
    c = this.R.filter((r) => { const b = r.box; if (r.far) return ix + 1 > b[0] - REALM * 1.6 && ix < b[2] + REALM * 1.6 && iy + 1 > b[1] - REALM * 1.6 && iy < b[3] + REALM * 1.6; return X(ix + 1) >= b[0] - m && X(ix) < b[2] + m && X(iy + 1) >= b[1] - m && X(iy) < b[3] + m; });
    c.one = !out && c.length === 1 && !c[0].far; this.cells.set(key, c); return c;
  }
  // which regions a point belongs to and how much: this.w = { n, r: [region], k: [weight], all: how much of any region (outside the lands of the plan: less) }
  weights(x, y) {
    const W = this.w, c = this.near(Math.floor(x), Math.floor(y)); W.n = 0; W.all = 1;
    if (c.one) { W.n = 1; W.r[0] = c[0]; W.k[0] = 1; return W; }
    // (the borders wind: a slow bend and a small one)
    const wx = x + (vnoise(x * 1.1, y * 1.1, 401) - 0.5) * WIND * 1.6 + (vnoise(x * 5.3, y * 5.3, 402) - 0.5) * WIND * 0.4, wy = y + (vnoise(x * 1.1 + 9, y * 1.1, 403) - 0.5) * WIND * 1.6 + (vnoise(x * 5.3, y * 5.3 + 5, 404) - 0.5) * WIND * 0.4;
    let far = 0;
    for (const r of c) if (r.far) { const b = r.box, k = smooth(-REALM, REALM, wx - b[0]) * smooth(-REALM, REALM, b[2] - wx) * smooth(-REALM, REALM, wy - b[1]) * smooth(-REALM, REALM, b[3] - wy); if (k > 0.002) { W.r[W.n] = r; W.k[W.n++] = k; far += k; } }
    const out = Math.max(HEART[0] - x, x - HEART[2], HEART[1] - y, y - HEART[3], 0), left = (1 - Math.min(1, far)) * (1 - smooth(0.3, 3.2, out));
    if (left > 0.002) {
      const px = clamp(wx, 0, 15.999), py = clamp(wy, 0, 15.999); let sum = 0; const n0 = W.n;
      for (const r of c) if (!r.far) { const b = r.box, e = (v, lo, hi) => (lo <= 0 ? 1 : smooth(-SOFT, SOFT, v - lo)) * (hi >= 16 ? 1 : smooth(-SOFT, SOFT, hi - v)), k = e(px, b[0], b[2]) * e(py, b[1], b[3]); if (k > 0.002) { W.r[W.n] = r; W.k[W.n++] = k; sum += k; } }
      for (let i = n0; i < W.n; i++) W.k[i] *= left / (sum || 1);
    }
    W.all = 0; for (let i = 0; i < W.n; i++) W.all += W.k[i]; return W;
  }
  // the numbers of a region's look at a point, mixed: this.v (pack); returns how much of any region there is here
  at(x, y) {
    const W = this.weights(x, y), v = this.v; if (W.n === 1 && W.all === 1) { v.set(W.r[0].v); return 1; }
    v.fill(0); for (let i = 0; i < W.n; i++) { const q = W.r[i].v, k = W.k[i] / (W.all || 1); for (let t = 0; t < NV; t++) v[t] += q[t] * k; } return W.all;
  }
  // the ground's colour (height.js sample): o.r g b, and the grass on it as a factor of the ground (o.gr gg gb) and how much of it (o.cover)
  tint(x, y, o) {
    const all = this.at(x, y), v = this.v, k = all * 0.88; o.gr = GRASS[0]; o.gg = GRASS[1]; o.gb = GRASS[2]; o.cover = 0.5; if (k <= 0) return;
    // (the dunes, the gullies and the bare rock of the plan keep a little of their own)
    o.r += (v[0] - o.r) * k; o.g += (v[1] - o.g) * k; o.b += (v[2] - o.b) * k;
    for (let t = 0; t < 3; t++) { const f = Math.min(1.9, Math.max(0.1, v[3 + t] / v[t])), n = t === 0 ? 'gr' : t === 1 ? 'gg' : 'gb'; o[n] += (f - o[n]) * all; } o.cover += (v[9] - 0.5) * all;
  }
  // a road's colour (linear), over what it had
  road(x, y, c, out = [0, 0, 0]) { const k = this.at(x, y) * 0.75, v = this.v; for (let t = 0; t < 3; t++) out[t] = c[t] + (v[6 + t] * 0.86 - c[t]) * k; return out; }
  // how many trees stand alone in the open, as a factor
  lone(x, y) { const k = this.at(x, y); return 1 + (this.v[10] - 1) * k; }
  leaf(x, y, out) { const k = this.at(x, y), v = this.v; for (let t = 0; t < 3; t++) out[t] = 1 + (v[12 + t] - 1) * k; if (out.length > 3) out[3] = 1 + (v[15] - 1) * k; return out; }
  // the region a tree or a sound belongs to: near a border now the one, now the other (r: 0 to 1), or null
  pick(x, y, r) { const W = this.weights(x, y); let s = r; for (let i = 0; i < W.n; i++) { s -= W.k[i]; if (s <= 0) return W.r[i]; } return W.all > 0.98 && W.n ? W.r[W.n - 1] : null; }
  // which of the region's three trees stands here, or a bush (4); -1: no region here.  r, q: two numbers 0 to 1; bush: how many bushes besides its own share
  tree(x, y, r, q, bush = 1) {
    const g = this.pick(x, y, q); if (!g) return -1; const l = g.look, b = Math.min(0.5, l.bush * bush); if (r < b) return 4; let s = (r - b) / (1 - b);
    for (const [k, n] of l.trees) { s -= n; if (s <= 0) return k; } return l.trees[0][0];
  }
  // the region he is in: { id, look, k } (the strongest), or null between the realms
  here(x, y) { const W = this.weights(x, y); let b = -1; for (let i = 0; i < W.n; i++) if (b < 0 || W.k[i] > W.k[b]) b = i; return b >= 0 && W.k[b] > 0.02 ? { id: W.r[b].id, look: W.r[b].look, k: W.k[b] } : null; }
  // the light and the haze (render/look.js), mixed: the air's fields as one flat list
  air(x, y, out = {}) {
    const W = this.weights(x, y); for (const f of AIR) out[f] = AIR3.has(f) ? [1, 1, 1] : 1;
    for (let i = 0; i < W.n; i++) { const a = W.r[i].look.air, k = W.k[i]; for (const f of AIR) if (AIR3.has(f)) for (let t = 0; t < 3; t++) out[f][t] += (a[f][t] - 1) * k; else out[f] += (a[f] - 1) * k; }
    // what lies past the near picture has the colour of this land: against the old one (an even olive brown) as a factor
    const all = this.at(x, y), v = this.v, c = Math.min(1, v[9] * 1.1); out.land = [1, 1, 1]; out.leaf = [0, 1, 2].map((t) => 1 + (v[12 + t] - 1) * all);
    if (all > 0) { const m = [0, 1, 2].map((t) => v[t] * (1 - c) + v[3 + t] * c), lum = (m[0] * 0.3 + m[1] * 0.55 + m[2] * 0.15) || 1, was = [0.143, 0.133, 0.066], wl = 0.126, br = Math.pow(lum / wl, 0.35); for (let t = 0; t < 3; t++) out.land[t] = 1 + (Math.min(1.5, Math.max(0.6, Math.pow((m[t] / lum) / (was[t] / wl), 0.6) * br)) - 1) * all; }
    return out;
  }
  // the colour of the plain on the painted map and on the round map (sRGB, 0 to 255), over its own colour `c`: the ground's own hue, as pale as the cloth.  Drawn as a
  // painter would: the borders wind wide and run into each other over a kilometre (the regions' boxes stood on the map as squares).  From a small table, made once
  map(x, y, c) {
    const T = this.table || this.makeTable(), a = (vnoise(x * 0.55, y * 0.55, 411) - 0.5) * 1.5, b = (vnoise(x * 0.55 + 7, y * 0.55, 412) - 0.5) * 1.5, inside = x > -0.5 && y > -0.5 && x < 16.5 && y < 16.5;
    if (!inside) { const all = this.pale(x, y); for (let t = 0; t < 3; t++) c[t] += (P[t] - c[t]) * 0.6 * all; return c; }
    const u = clamp((x + a) * 4 - 0.5, 0, 62.999), v = clamp((y + b) * 4 - 0.5, 0, 62.999), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, k = (j * 64 + i) * 3;
    for (let t = 0; t < 3; t++) { const q = (T[k + t] * (1 - f) + T[k + 3 + t] * f) * (1 - g) + (T[k + 192 + t] * (1 - f) + T[k + 195 + t] * f) * g; c[t] += (q - c[t]) * 0.6; } return c;
  }
  pale(x, y) {
    const all = this.at(x, y), v = this.v, g = Math.min(1, v[9] * 1.1); let m = 0; for (let t = 0; t < 3; t++) { P[t] = L2S(v[t] * (1 - g) + v[3 + t] * g); m += P[t] * [0.3, 0.55, 0.15][t]; }
    const want = 150 + 0.42 * m; for (let t = 0; t < 3; t++) P[t] = Math.min(250, Math.max(60, want + (P[t] - m) * 1.1)); return all;
  }
  makeTable() {
    let A = new Float32Array(64 * 64 * 3); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { this.pale((i + 0.5) / 4, (j + 0.5) / 4); A.set(P, (j * 64 + i) * 3); }
    for (let n = 0; n < 2; n++) for (const d of [3, 192]) { const B = A.slice(); for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) for (let t = 0; t < 3; t++) { const k = (j * 64 + i) * 3 + t, at = d === 3 ? i : j; let s = 0; for (let q = -2; q <= 2; q++) s += A[k + (clamp(at + q, 0, 63) - at) * d]; B[k] = s / 5; } A = B; }
    return (this.table = A);
  }
}
// the grass of the land where no region has its own (render/terrain.js: the middle of its two tints)
export const GRASS = [0.96, 0.995, 0.56];
const AIR = ['fog', 'den', 'sun', 'si', 'sat', 'con', 'gain'], AIR3 = new Set(['fog', 'sun', 'gain']);
// a time of the day (look.js TIMES, whole) under a region's air; k: how much of it (by night less)
export function regionAir(t, a, k0 = 1) {
  const k = k0 * (1 - 0.55 * (t.night || 0)), f = (v) => 1 + (v - 1) * k, g = t.grade;
  // (the low sun is gold by itself: a warm land's own gold comes only a little over it, or the red earth would glow)
  const low = smooth(1.35, 2.2, t.sun[0] / Math.max(0.01, t.sun[2])), m = (c, q) => { const w = q[0] > q[2] ? 1 - 0.75 * low : 1; return c.map((v, i) => v * (1 + (q[i] - 1) * k * w)); };
  return { ...t, fog: m(t.fog, a.fog), fogD: t.fogD * f(a.den), sun: m(t.sun, a.sun), sunI: t.sunI * f(a.si), grade: { ...g, sat: g.sat * f(a.sat), contrast: g.contrast * f(a.con), gain: m(g.gain, a.gain) }, land: a.land.map(f) };
}

// ---------------------------------------------------------------- the sound of a region (audio/ambience.js)
// beds: the wanted levels of the beds as factors, and + what is added; day, night: [sound (audio/synth*.js), how often, how loud]; gap: seconds between two of them; town: only near houses, wild: not there
const SOUNDS = {
  hastinapura: { day: [['ghanta', 1, 0.16], ['mynah', 2, 0.4]], night: [['ghanta', 0.5, 0.1]], gap: [11, 26] },
  kuru_hunting_forest: { beds: { leaves: 1.3 }, day: [['peafowl', 3, 0.42], ['koel', 1, 0.35]], night: [['jackal', 2, 0.32]], gap: [8, 20], wild: true },
  nishada_forest: { beds: { cicadas: 1.6, leaves: 1.2 }, add: { cicadas: 0.35 }, day: [['owl', 1, 0.2], ['mynah', 0.7, 0.3], ['frogs', 0.7, 0.2]], night: [['frogs', 2, 0.32]], gap: [12, 26] },
  hidimba_forest: { beds: { leaves: 1.3 }, day: [['elephant', 1.4, 0.3], ['owl', 1, 0.24]], night: [['owl', 3, 0.36], ['elephant', 0.6, 0.24]], gap: [14, 30], wild: true },
  varanavata: { day: [['dhol_dagga', 1.5, 0.2], ['dhol_tilli', 1, 0.13], ['ghanta', 0.6, 0.13]], night: [['dhol_dagga', 1, 0.12]], gap: [5, 14] },
  khandava: { beds: { leaves: 1.25 }, day: [['jackal', 1.2, 0.2], ['crow', 1, 0.34], ['owl', 1, 0.22]], night: [['jackal', 1.5, 0.3], ['owl', 1.5, 0.3]], gap: [9, 22], wild: true },
  khandava_burned: { beds: { leaves: 0.15, cicadas: 0, crickets: 0.4, wind: 1.25 }, day: [['embers', 3, 0.3], ['crow', 2, 0.45]], night: [['embers', 3, 0.3], ['jackal', 0.6, 0.26]], gap: [5, 13] },
  khandava_regrowth: { day: [['crow', 1.5, 0.35], ['mynah', 2, 0.38]], night: [['jackal', 1, 0.28]], gap: [8, 20] },
  indraprastha: { day: [['peafowl', 1.2, 0.36], ['mynah', 2, 0.36], ['chime_gold', 0.5, 0.07]], night: [['chime_gold', 0.6, 0.06]], gap: [9, 22] },
  kurujangala: { beds: { wind: 1.25 }, day: [['cattle_bell', 3, 0.26], ['moo_cow', 1, 0.3]], night: [['jackal', 1.5, 0.3]], gap: [6, 15] },
  himavat_foothills: { beds: { wind: 1.5, cicadas: 0, crickets: 0.4 }, add: { wind: 0.2 }, day: [['hollow', 1.6, 0.3], ['crow', 0.7, 0.3]], night: [['hollow', 1.4, 0.3], ['owl', 1, 0.3]], gap: [10, 24] },
  gangadvara: { beds: { wind: 1.1, cicadas: 0.3 }, add: { river: 0.34 }, day: [['ghanta', 0.6, 0.12], ['mynah', 1, 0.34]], night: [['owl', 1, 0.3]], gap: [12, 26] },
  panchala_terai: { beds: { crickets: 1.3, cicadas: 1.3 }, day: [['frogs', 3, 0.34], ['koel', 1, 0.32]], night: [['frogs', 3, 0.42]], gap: [6, 14] },
  north_panchala: { day: [['well', 2.2, 0.3], ['mynah', 1.5, 0.42], ['sparrow', 1.5, 0.32]], night: [['frogs', 1, 0.24]], gap: [6, 15] },
  panchala_south: { day: [['hammer', 2, 0.24], ['moo_bullock', 1, 0.28], ['mynah', 1, 0.36]], night: [['bark', 1, 0.24]], gap: [9, 20] },
  charmanvati_ravines: { beds: { leaves: 0.4, cicadas: 0.4, wind: 1.35 }, day: [['hollow', 2.6, 0.34], ['crow', 0.5, 0.3]], night: [['jackal', 1.4, 0.34], ['hollow', 1, 0.3]], gap: [12, 26] },
  doab_villages: { day: [['cart', 1.6, 0.26], ['cattle_bell', 1.6, 0.22], ['sparrow', 1.4, 0.3]], night: [['bark', 1, 0.26]], gap: [6, 15] },
  surasena: { day: [['flute', 2.2, 0.3], ['cattle_bell', 2, 0.26], ['moo_cow', 1, 0.28]], night: [['flute', 0.6, 0.2]], gap: [8, 17] },
  matsya: { day: [['bleat', 2.4, 0.32], ['moo_bullock', 1.4, 0.32]], night: [['jackal', 1, 0.3]], gap: [7, 17] },
  matsya_hills: { beds: { leaves: 0.4, wind: 1.35 }, day: [['bleat', 1, 0.2], ['hollow', 1.6, 0.3]], night: [['jackal', 1.6, 0.34]], gap: [11, 24] },
  kamyaka: { day: [['dove', 3, 0.3], ['peafowl', 0.7, 0.3]], night: [['owl', 1.4, 0.3]], gap: [6, 15] },
  dvaita: { day: [['geese', 2.4, 0.28], ['frogs', 1.2, 0.22], ['koel', 0.8, 0.3]], night: [['frogs', 2.4, 0.34]], gap: [8, 18] },
  sarasvati_banks: { beds: { wind: 1.6, leaves: 0.2, cicadas: 0.2, crickets: 0.4 }, add: { wind: 0.2 }, day: [['hollow', 1, 0.22]], night: [['jackal', 1, 0.3]], gap: [16, 34] },
  kurukshetra: { beds: { wind: 1.3 }, day: [['crow', 2.4, 0.42], ['conch_far', 1.4, 0.2]], night: [['jackal', 2, 0.34]], gap: [9, 22] },
  trigarta_hills: { beds: { wind: 1.25, cicadas: 0.2 }, day: [['horn_far', 1.8, 0.24], ['bleat', 1, 0.24]], night: [['horn_far', 0.6, 0.16], ['owl', 1, 0.3]], gap: [12, 26] },
  magadha: { beds: { cicadas: 1.3 }, day: [['dhol_dagga', 1.4, 0.16], ['dundubhi', 0.7, 0.12], ['koel', 1, 0.32]], night: [['dundubhi', 1, 0.12], ['frogs', 1, 0.24]], gap: [7, 18] },
  anarta: { beds: { wind: 1.25, cicadas: 0.2 }, day: [['wave', 3, 0.34], ['gull', 2, 0.26]], night: [['wave', 3, 0.34]], gap: [4, 9] },
  gandhara: { beds: { wind: 1.5, cicadas: 0, leaves: 0.7 }, add: { wind: 0.2 }, day: [['cattle_bell', 1.4, 0.2], ['snort', 0.7, 0.24], ['hollow', 1, 0.26]], night: [['hollow', 1, 0.28], ['jackal', 0.8, 0.28]], gap: [10, 24] },
};
export const soundOf = (id, state = 'forest') => SOUNDS[id === 'khandava' && state !== 'forest' ? 'khandava_' + state : id] || null;
const heard = { id: null, t: 6, S: null };          // (one listener on a page)
// which region the listener is in: read twice a second (ambience.js mix)
export function regionBeds(want, env, A) {
  const w = A.s.c.world(), K = w && w.land && w.land.fn && w.land.fn.looks; if (!K || !w.toWorldKm) return;
  const km = w.toWorldKm(A.s.c.camera.position), h = K.here(km.x, km.y), id = h ? h.id + (h.id === 'khandava' ? K.state : '') : null;
  if (id !== heard.id) { heard.id = id; heard.S = h ? soundOf(h.id, K.state) : null; heard.t = 3; const S = heard.S; if (A.s.wantLand) A.s.wantLand(['border', ...(S ? [...S.day, ...S.night].map((q) => q[0]) : [])]); }
  const S = heard.S; if (!S) return; const k = h.k; for (const [b, f] of Object.entries(S.beds || {})) want[b] *= 1 + (f - 1) * k; for (const [b, f] of Object.entries(S.add || {})) want[b] = Math.min(1, want[b] + f * k * (1 - 0.7 * env.town));
}
export function regionCalls(dt, A) {
  const S = heard.S; if (!S || (heard.t -= dt) > 0) return; heard.t = S.gap[0] + Math.random() * (S.gap[1] - S.gap[0]);
  const e = A.env; if (S.wild && e.town > 0.3) return; const list = e.night > 0.6 ? S.night : S.day; let s = 0; for (const q of list) s += q[1]; let x = Math.random() * s; const q = list.find((t) => (x -= t[1]) <= 0) || list[0];
  const cam = A.s.c.camera.position, a = Math.random() * 6.283, r = 26 + Math.random() * 34, bird = /koel|mynah|crow|sparrow|peafowl|owl|dove/.test(q[0]), p = bird ? A.spot({ x: 0, y: 0, z: 0 }, cam, 14, 45, 8) : { x: cam.x + Math.cos(a) * r, y: cam.y, z: cam.z + Math.sin(a) * r };
  A.s.play(q[0], { pos: p, gain: q[2] * 1.6, ref: 12, roll: 0.8, bus: 'amb', prio: 0, rate: 0.96 + Math.random() * 0.08, as: 'land_' + q[0] });
}

// ---------------------------------------------------------------- on the page: the light follows him, and the region's name when he comes into it
// make(o) (land/parts.js) -> { update(f), testApi() }
const CSS = `.land-name{position:fixed;left:0;right:0;top:13vh;padding:2.5vh 0 3vh;z-index:3;background:radial-gradient(ellipse 42% 58% at 50% 50%,rgba(12,8,4,.56),rgba(12,8,4,.34) 45%,rgba(12,8,4,0) 100%);text-align:center;pointer-events:none;opacity:0;transition:opacity .7s ease;color:#fff6df;text-shadow:0 2px 12px rgba(0,0,0,.85),0 0 3px #000}
.land-name.on{opacity:1}body.ui-on .land-name{opacity:0!important;transition:none}#goal-ui,#game-ui .g-top{transition:opacity .35s}body.land-named #goal-ui,body.land-named #game-ui .g-top{opacity:0!important}.land-name b{display:block;font:400 clamp(34px,14vh,76px)/1.08 var(--disp,Georgia,serif);letter-spacing:.03em;padding:0 8vw}.land-name i{display:block;width:120px;height:2px;margin:8px auto 7px;background:linear-gradient(90deg,rgba(240,194,74,0),rgba(240,194,74,.95),rgba(240,194,74,0))}
.land-name span{display:block;font:500 clamp(14px,4.6vh,23px)/1.3 var(--sans,system-ui);color:#f6dfae;padding:0 12vw}html[lang="hi"] .land-name b{font-family:var(--deva,serif);font-weight:600;letter-spacing:0}`;
export const NAME_S = 3, AGAIN_S = 300, APART_S = 25, WAIT_S = 12;          // seconds it stands; before the same name comes again; between two names; how long it waits for a quiet moment
export class RegionPart {
  constructor(o) { this.o = o; this.K = o.fn.looks; this.now = null; this.next = null; this.held = 0; this.want = null; this.seen = new Map(); this.clock = 0; this.last = -1e9; this.shown = []; this.lit = null; this.airT = 0; this.el = null; }
  // the light and the haze where he is; laid on anew only when they have changed by a step too small to be seen
  light(km, dt) {
    const L = this.o.looks || (this.o.game && this.o.game() && this.o.game().c && this.o.game().c.looks); if (!L || !L.setRegion || (this.airT -= dt) > 0) return; this.airT = 0.3;
    const a = this.K.air(km.x, km.y), flat = [...a.fog, a.den, ...a.sun, a.si, a.sat, a.con, ...a.gain, ...a.land, ...a.leaf], w = this.lit;
    if (w && flat.every((v, i) => Math.abs(v - w[i]) < 0.012)) return; this.lit = flat; L.setRegion(a);
  }
  // Khandava in this chapter: the worker is told, and the squares it made are made again
  story() {
    const ch = this.o.chapter ? this.o.chapter() : 1; if (ch === this.ch) return; this.ch = ch; const s = stateAt(ch || 1); if (!this.K.setState(s)) return;
    if (this.o.worker && this.o.worker.looks) this.o.worker.looks(s); const T = this.o.land && this.o.land.terrain, at = (x, y) => x > 3.2 && x < 7 && y > 6.6 && y < 11, F = this.o.land && this.o.land.parts && this.o.land.parts.on.farworld;
    if (T) for (const c of T.chunks.values()) if (at(c.x, c.y)) c.stale = true; if (F && F.pieces) { for (const [k, p] of [...F.pieces]) if (p.hill && at(p.x, p.y)) F.drop(k); F.at = null; } if (T) T.farDirty = true; this.lit = null;
  }
  // may the name come up now?  Not in a scene, a talk, a fight, a chase, with a card, a menu or the map open, nor while another name or band stands there
  quiet() {
    const g = this.o.game && this.o.game(); if (!g || !g.hud) return false; const up = (e) => !!e && e.classList && e.classList.contains('on'), H = g.hud, r = g.runner || {}, F = g.feel, u = g.c && g.c.ui, S = g.sys, st = (r.tracker && r.tracker.active) || [];
    if (u && u.mode && u.mode !== 'play') return false; if (g.cine || g.choice || g.bigChoice || g.passShown || g.passResult || g.failInfo || r.state === 'starting') return false;
    if ((r.dialogue && r.dialogue.current) || up(H.card) || up(H.chapterBox) || up(H.subBox) || document.querySelector('#goal-card.on')) return false; if (g.heat && g.heat.level > 0) return false; if (S && (S.board || S.small || (S.mg && !S.mgHidden) || (S.view && S.view.on))) return false;
    if (F && (F.busy && F.busy() || F.talking && F.talking() || F.heroCard && F.heroCard() || F.panelUp && F.panelUp())) return false;
    for (const q of st) { const d = q.def, p = { ...d, ...(d && d.params) }; if (d && q.state === 'active' && (p.chase || p.catch || p.catch_m > 0 || /^(watch_cutscene|choose|defeat|defend|reach_unseen|minigame|recite|race|survive|hit_targets)$/.test(d.type || ''))) return false; }
    return true;
  }
  words(id) { const L = id === 'khandava' ? STATES.khandava[this.K.state] : LOOKS[id], i = this.o.lang && this.o.lang() === 'hi' ? 1 : 0; return [L.name[i], L.line[i]]; }
  show(id) {
    const [n, l] = this.words(id); this.seen.set(id, this.clock); this.last = this.clock; this.shown.push({ id, name: n, line: l, at: Math.round(this.clock) }); if (this.shown.length > 40) this.shown.shift();
    if (!this.el) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); this.el = document.createElement('div'); this.el.className = 'land-name'; this.el.innerHTML = '<b></b><i></i><span></span>'; document.body.appendChild(this.el); }
    this.el.children[0].textContent = n; this.el.children[2].textContent = l; void this.el.offsetWidth; this.el.classList.add('on'); document.body.classList.add('land-named'); this.up = NAME_S;          // (the band of the next mission goes out of its way for the 3 s)
    const g = this.o.game(), A = this.o.audio || (g && g.c && g.c.audio); if (A && A.play) try { A.play('border', { bus: 'ui', gain: 0.5, prio: 2, as: 'land_name' }); } catch { /* no sound yet */ }
  }
  hide() { this.up = 0; if (this.el) { this.el.classList.remove('on'); document.body.classList.remove('land-named'); } }
  // he is in a region when most of the ground round him is its own, for a second
  names(km, dt) {
    if (this.up > 0) { this.up -= dt; if (this.up <= 0 || !this.quiet()) this.hide(); }
    if (!dt) return; this.clock += dt; const h = this.K.here(km.x, km.y), id = h && h.k > 0.6 ? h.id : null; if (this.now === null && h) { this.now = h.id; this.seen.set(h.id, this.clock - AGAIN_S / 2); return; }          // (where the game begins: no name)
    if (id && id !== this.now) { if (this.next !== id) { this.next = id; this.held = 0; } this.held += dt; if (this.held > 1) { this.now = id; this.next = null; this.want = this.clock - (this.seen.get(id) ?? -1e9) < AGAIN_S ? null : { id, t: WAIT_S }; } } else this.next = null;
    const W = this.want; if (!W) return; if (W.id !== this.now || (W.t -= dt) <= 0) { this.want = null; return; }
    if (this.clock - this.last < APART_S) { W.t += dt; return; } if (this.quiet()) { this.want = null; this.show(W.id); }
  }
  update(f) { const km = f.hero || f.km; if (!km) return; this.story(); this.light(km, f.dt || 0.016); this.names(km, f.dt || 0); }
  testApi() { const h = this.o.land && this.now; return { now: h, shown: this.shown.slice(), up: this.up > 0, want: this.want, state: this.K.state, lit: this.lit && this.lit.map((v) => +v.toFixed(3)), quiet: this.quiet() }; }
}
export function make(o) { return o.fn && o.fn.looks ? new RegionPart(o) : null; }
