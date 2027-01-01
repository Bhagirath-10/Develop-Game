// Every sound recipe (synth.js and synth_more.js) under one list: audio.js and the synth worker read this.
import { RECIPES as BASE } from './synth.js';
import { MORE_RECIPES } from './synth_more.js';
import { LAND_RECIPES } from './synth_land.js';

export const RECIPES = { ...BASE, ...MORE_RECIPES, ...LAND_RECIPES };
