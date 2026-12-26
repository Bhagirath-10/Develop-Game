// Names over the heads of the side missions' own people (game/missions/side_*.json), where the id reads badly or gives
// the twist away before it happens ("Knife drinker", "Smiling pilgrim", "Slave catcher", "Dhanaka man").  Registered
// into NAMES (text.js) when activities_twists.js is loaded.  PREVIEW TRANSLATION: not yet checked by a translator.
import { NAMES } from './text.js';

export const SIDE_NAMES = {
  npc_x_arena_tough: { en: "Mahakaya's backer", hi: 'महाकाय का समर्थक' },
  npc_x_bathing_mother: { en: 'Mother', hi: 'माँ' },
  npc_x_cattle_rustler: { en: 'Rustler', hi: 'पशु-चोर' },
  npc_x_dhanaka_man: { en: "Dhanaka's herdsman", hi: 'धनक का ग्वाला' },
  npc_x_gandhara_thug: { en: 'Gandhara man', hi: 'गांधार का आदमी' },
  npc_x_grain_tout: { en: 'Bale porter', hi: 'गठरी वाला कुली' },
  npc_x_halter_thief: { en: "Ashu's stable boy", hi: 'आशु का अस्तबल-लड़का' },
  npc_x_horse_raider: { en: 'Raider', hi: 'लुटेरा' },
  npc_x_hunt_dog: { en: 'Hunting dog', hi: 'शिकारी कुत्ता' },
  npc_x_knife_drinker: { en: 'Drinker', hi: 'पियक्कड़' },
  npc_x_kumbhaka_porter: { en: "Kumbhaka's porter", hi: 'कुंभक का कुली' },
  npc_x_lane_tough: { en: 'Lane rough', hi: 'गली का गुंडा' },
  npc_x_lost_boy: { en: 'Little boy', hi: 'छोटा बालक' },
  npc_x_lute_snatcher: { en: "Keeper's boy", hi: 'रखवाले का लड़का' },
  npc_x_merchant_guard: { en: "Merchant's guard", hi: 'व्यापारी का पहरेदार' },
  npc_x_retainer_thug: { en: 'Retainer', hi: 'अनुचर' },
  npc_x_road_rider: { en: 'Rider', hi: 'सवार' },
  npc_x_rope_cutter: { en: 'Milk seller', hi: 'दूधवाला' },
  npc_x_rope_thief: { en: 'Troupe boy', hi: 'मंडली का लड़का' },
  npc_x_slave_catcher: { en: "Landlord's man", hi: 'ज़मींदार का आदमी' },
  npc_x_slipping_boy: { en: 'Boy', hi: 'बालक' },
  npc_x_smiling_pilgrim: { en: 'Pilgrim', hi: 'तीर्थयात्री' },
  npc_x_swept_boy: { en: 'Boy in the water', hi: 'पानी में बालक' },
  npc_x_thief_brother: { en: "Thief's brother", hi: 'चोर का भाई' },
  npc_x_woodseller_tough: { en: "Woodseller's man", hi: 'लकड़ी वाले का आदमी' },
  npc_x_young_deserter: { en: 'Young soldier', hi: 'युवा सैनिक' },
  npc_x_pot_thief: { en: 'Thin man', hi: 'दुबला आदमी' },
  npc_x_old_cow: { en: 'Old cow', hi: 'बूढ़ी गाय' },
};
for (const [k, v] of Object.entries(SIDE_NAMES)) if (!NAMES[k]) NAMES[k] = v;
