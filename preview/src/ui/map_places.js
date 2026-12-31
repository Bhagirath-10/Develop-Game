// The names close up on the map page (docs/design/27-better-map.md, 9.2; package M2): what stands in the towns, so that a street is not only brown blocks.
//   NEAR      gates, shops, halls and houses he knows: [the place in game/world/locations.json, picture, from this many px a km on, English, Hindi, from
//             chapter, to chapter].  test_mappage.mjs looks that each place is there and that no name is long.
//   STREETS   names that lie along a street: [x0, y0, x1, y1 (km), from px a km, English, Hindi]
//   QUARTERS  large light names over a part of a town: [x, y, English, Hindi]
export const NEAR = [
  // Hastinapura
  ['loc_hastinapura_palace_gate', 'gate', 1100, 'Palace gate', 'महल का द्वार'],
  ['loc_market_lane', 'pot', 700, 'Market', 'हाट', 1, 18, 'shops'],
  ['loc_smith_quarter', 'anvil', 700, "Smith's forge", 'लोहार की भट्ठी', 1, 18, 'shops'],
  ['loc_physician_lane', 'leaf', 700, 'Healer', 'वैद्य', 1, 18, 'shops'],
  ['loc_royal_stables', 'horse', 700, 'Royal stables', 'राजकीय अश्वशाला', 1, 18, 'shops'],
  ['loc_dice_hall', 'dice', 900, 'Dice hall', 'द्यूतशाला', 2, 9, 'shops'],
  ['loc_hastinapura_sura_house', 'pot', 1100, 'Drinks house', 'सुरा-घर', 1, 18, 'shops'],
  ['loc_royal_storehouse', 'purse', 900, 'Royal store', 'राजकोष'],
  ['loc_school_range', 'bow', 1100, 'Archery ground', 'धनुष का मैदान'],
  ['loc_sainik_lodging', 'roof', 900, "Soldiers' lodging", 'सैनिकों का निवास'],
  ['loc_karna_house', 'roof', 900, "Karna's house", 'कर्ण का घर', 7, 11],
  ['loc_vidura_house', 'roof', 900, "Vidura's house", 'विदुर का घर', 4, 18],
  ['loc_shakuni_house', 'roof', 900, "Shakuni's house", 'शकुनि का घर', 4, 18],
  ['loc_minister_house', 'roof', 1400, "Minister's house", 'मंत्री का घर'],
  ['loc_gandhara_stable', 'horse', 1100, 'Gandhara stable', 'गांधार अश्वशाला'],
  ['loc_milk_sellers_yard', 'cow', 1100, "Milk sellers' yard", 'दूध वालों का आँगन'],
  ['loc_lodging_lane_well', 'well', 1400, 'Well', 'कुआँ'],
  ['loc_pramana_banyan', 'tree', 700, 'Old banyan', 'पुराना बरगद'],
  // Varanavata, Kampilya, Ahichchhatra, Indraprastha
  ['loc_miner_hut', 'roof', 900, "Miner's hut", 'खनक की झोंपड़ी', 4, 4],
  ['loc_kampilya_market', 'pot', 700, 'Market', 'हाट', 3, 5, 'shops'],
  ['loc_potter_house', 'pot', 900, "Potter's house", 'कुम्हार का घर', 5, 8],
  ['loc_kampilya_ferry', 'boat', 500, 'Ganga ferry', 'गंगा की नाव', 3, 7, 'travel'],
  ['loc_maya_sabha', 'palace', 500, 'Hall of Maya', 'मय सभा', 7, 10],
  ['loc_ip_ferry', 'boat', 500, 'Yamuna ferry', 'यमुना की नाव', 6, 13, 'travel'],
  ['loc_elephant_lines', 'elephant', 700, 'Elephant lines', 'हाथियों की पंक्ति', 9, 9],
  ['loc_vidura_lodging_ip', 'roof', 900, "Vidura's lodging", 'विदुर का निवास', 9, 9],
  ['loc_rajasuya_sadas', 'hall', 700, 'Assembly ground', 'सदस', 9, 9],
  // Viratanagara, Upaplavya
  ['loc_virata_sabha', 'hall', 900, "Virata's court", 'विराट की सभा', 12, 12],
  ['loc_virata_kitchen', 'roof', 1100, 'Royal kitchen', 'राजकीय रसोई', 12, 12],
  ['loc_virata_ashvashala', 'horse', 1100, 'Royal stables', 'राजकीय अश्वशाला', 12, 12],
  ['loc_kichaka_house', 'roof', 1100, "Kichaka's house", 'कीचक का भवन', 12, 12],
  ['loc_dance_hall', 'drum', 900, 'Dancing hall', 'नृत्यशाला', 12, 12],
  ['loc_virata_sura_house', 'pot', 1100, 'Drinks house', 'सुरा-घर', 12, 12],
  ['loc_upaplavya_hall', 'hall', 900, 'Council hall', 'सभा', 13, 13],
  ['loc_upaplavya_guest_house', 'rest', 900, 'Guest house', 'अतिथि-गृह', 13, 13],
  // the land between
  ['loc_gauri_house', 'roof', 700, "Gauri's house", 'गौरी का घर'],
  ['loc_kshetra_grain_bin', 'pot', 700, "Potter's house", 'कुम्हार का घर', 8, 18],
  ['loc_shami_tree', 'tree', 300, 'Shami tree', 'शमी वृक्ष', 12, 12],
  ['loc_vyasa_ganga_hermitage', 'flame', 300, "Vyasa's hermitage", 'व्यास का आश्रम', 17, 17],
  // the far realms
  ['loc_krishna_house_dwaraka', 'palace', 500, "Krishna's house", 'कृष्ण का भवन', 13, 18],
  ['loc_balarama_house_dwaraka', 'roof', 700, "Balarama's house", 'बलराम का भवन', 13, 13],
  ['loc_dwaraka_assembly', 'hall', 500, 'Assembly hall', 'सुधर्मा सभा', 13, 18],
  ['loc_dwaraka_stables', 'horse', 700, 'Chariot yard', 'रथशाला', 13, 13],
  ['loc_girivraja_stable_yard', 'horse', 700, 'Royal stables', 'राजकीय अश्वशाला', 7, 7],
];
// (the streets lie between the blocks of the built tiles: x 8.7765, 8.8415, 9.0965; y 9.3692, 9.4308, 9.4955, 9.8175)
export const STREETS = [
  [9.0, 8.92, 9.0, 9.36, 500, 'Main street', 'मुख्य मार्ग'], [9.0, 9.58, 9.0, 9.88, 500, 'Main street', 'मुख्य मार्ग'],
  [8.79, 9.3692, 8.96, 9.3692, 700, 'Royal road', 'राजमार्ग'], [9.1, 9.4308, 9.49, 9.4308, 700, 'River road', 'घाट मार्ग'],
  [9.0965, 9.12, 9.0965, 9.37, 1000, 'Market lane', 'हाट की गली'], [8.7765, 8.99, 8.7765, 9.17, 1000, "Smiths' lane", 'लोहारों की गली'],
  [8.6, 9.4955, 8.9, 9.4955, 1000, 'Dice hall lane', 'द्यूत गली'], [8.55, 9.8175, 8.9, 9.8175, 1000, "Healers' lane", 'वैद्यों की गली'],
];
export const QUARTERS = [[9.31, 9.02, "Sutas' quarter", 'सूतों की बस्ती'], [8.62, 9.02, "Smiths' quarter", 'लोहारों की बस्ती'], [9.2, 9.33, 'Market quarter', 'हाट की बस्ती']];
// the gates of a walled town, by the side of the wall they stand in
const SIDE = { n: ['North gate', 'उत्तरी द्वार'], e: ['East gate', 'पूर्वी द्वार'], s: ['South gate', 'दक्षिणी द्वार'], w: ['West gate', 'पश्चिमी द्वार'] }, OWN = { hastinapura: { e: ['Water gate', 'जल-द्वार'] } };
export function gatesOf(t, wall) {
  const S = t.wallS || 0, list = wall ? wall.gates : [[t.x, t.y + S], [t.x + S, t.y], [t.x, t.y - S], [t.x - S, t.y]];
  return list.map(([x, y]) => { const dx = x - t.x, dy = y - t.y, k = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 'n' : 's', n = (OWN[t.id] && OWN[t.id][k]) || SIDE[k]; return { x, y, id: `gate:${t.id}:${k}`, en: n[0], hi: n[1] }; });
}
