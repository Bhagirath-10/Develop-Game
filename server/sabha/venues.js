// Where things happen, from the game's own map (game/world/regions.json, its places of interest): the server knows
// these itself, so a page cannot move a finish line or a target.  World metres [E, N] (doc 19).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// the places used, and where they are if the map data cannot be read (the same numbers, Dec 2026)
const FALLBACK = { sabha_hall: [9.0, 9.5], school_of_arms: [8.7, 9.3], great_banyan_kuru: [8.3, 9.9] };

function poisOf(file) {
  const out = {};
  try {
    const walk = (x) => {
      if (Array.isArray(x)) { for (const y of x) walk(y); return; }
      if (!x || typeof x !== 'object') return;
      if (typeof x.id === 'string' && Array.isArray(x.pos_km) && x.pos_km.length >= 2) out[x.id] = [Number(x.pos_km[0]), Number(x.pos_km[1])];
      for (const v of Object.values(x)) if (v && typeof v === 'object') walk(v);
    };
    walk(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch { /* the fallback */ }
  return out;
}

export function loadVenues(file = path.join(HERE, '..', '..', 'game', 'world', 'regions.json')) {
  const P = { ...FALLBACK, ...poisOf(file) };
  const m = (id, dE = 0, dN = 0) => [Math.round(P[id][0] * 1000 + dE), Math.round(P[id][1] * 1000 + dN)];
  return {
    // the Sabha: where the players gather, pick contracts, and where no one fights (the assembly is a place of peace)
    sabha: { at: m('sabha_hall', 0, -59), r: 45, name: { en: 'Sabha', hi: 'सभा' } },
    // Hastinapura's houses stand on the map's arena and festival ground, and its arena road is not built yet: these places
    // are on the open plain west of the wall, 50 m and more from any wall or tree (checked by preview/test_multi_ui.mjs)
    // the arena of the display of arms (Adi Parva): archery at the wooden bird, mace and wrestling bouts
    arena: { at: [8250, 9690], r: 70, bird: [8250, 9722], line: [8250, 9688], name: { en: 'Arena', hi: 'रंगभूमि' } },
    // the chariot race: from the start line south along the wall, round the turning post and back
    race: { start: [8390, 9620], post: [8390, 9120], name: { en: 'Race road', hi: 'दौड़ का मार्ग' } },
    school: { at: m('school_of_arms'), name: { en: 'School of arms', hi: 'शस्त्र-विद्यालय' } },
    // the contracts
    raid: { at: m('great_banyan_kuru'), name: { en: 'Great banyan', hi: 'महावट' } },
    defend: { at: [8200, 9200], well: [8213, 9190], name: { en: 'Festival ground', hi: 'उत्सव का मैदान' } },
    escort: { route: [[8040, 9608], [8200, 9600], [8447, 9370], [8482, 9370]], name: { en: 'To the west gate', hi: 'पश्चिम द्वार तक' } }      // the west road,
  };
}

// places a page may travel to at once (out of a bout or a race, not more often than MOVE.travelGapS)
export function travelSpots(V) {
  return { sabha: V.sabha.at, arena: V.arena.line, race: V.race.start, school: V.school.at, raid: V.raid.at, defend: V.defend.at, escort: V.escort.route[0] };
}
