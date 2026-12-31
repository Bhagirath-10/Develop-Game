// How high the water stands now.  The rivers and lakes of the land lie at one height (land/spec.js WATER_Y, tile_build.py); a flood of a
// mission (flood.js) lifts it for the time of its goals, and what asks for WATER_Y here has the new height at once: the hero wades
// and swims in it, a boat floats on it, nobody is set down in it.  Everything drawn of the rivers keeps its own height.
export const RIVER_Y = 0.65;
export let WATER_Y = RIVER_Y;
export function setWater(y = RIVER_Y) { WATER_Y = y; }
