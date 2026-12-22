// Where things happen, from the game's own map (game/world/regions.json, its places of interest): the server knows
// these itself, so a page cannot move a finish line or a target.  World metres [E, N] (doc 19).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// the places used, and where they are if the map data cannot be read (the same numbers, Dec 2026)
const FALLBACK = {
  sabha_hall: [9.0, 9.5], arena: [9.35, 9.15], arena_road: [9.5, 8.6], school_of_arms: [8.7, 9.3],
  great_banyan_kuru: [8.3, 9.9], indra_pole_ground: [8.6, 9.8], hastina_ferry: [9.85, 9.2], hastina_steps: [9.75, 9.3],
};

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
    sabha: { at: m('sabha_hall', 0, -34), r: 45, name: { en: 'Sabha', hi: 'सभा' } },
    // the arena of the display of arms (Adi Parva): archery at the wooden bird, mace and wrestling bouts
    arena: { at: m('arena'), r: 70, bird: m('arena', 0, 32), line: m('arena', 0, -2), name: { en: 'Arena', hi: 'रंगभूमि' } },
    // the chariot race: from the start line down the arena road round the turning post and back
    race: { start: m('arena_road', 0, 250), post: m('arena_road', 0, -250), name: { en: 'Arena road', hi: 'रथ-दौड़ का मार्ग' } },
    school: { at: m('school_of_arms'), name: { en: 'School of arms', hi: 'शस्त्र-विद्यालय' } },
    // the contracts
    raid: { at: m('great_banyan_kuru'), name: { en: 'Great banyan', hi: 'महावट' } },
    defend: { at: m('indra_pole_ground'), name: { en: 'Festival ground', hi: 'उत्सव का मैदान' } },
    escort: { route: [m('arena', 0, -60), m('hastina_steps', -120, -40), m('hastina_steps'), m('hastina_ferry')], name: { en: 'To the ferry', hi: 'घाट तक' } },
  };
}

// places a page may travel to at once (out of a bout or a race, not more often than MOVE.travelGapS)
export function travelSpots(V) {
  return { sabha: V.sabha.at, arena: V.arena.line, race: V.race.start, school: V.school.at, raid: V.raid.at, defend: V.defend.at, escort: V.escort.route[0] };
}
