// The own plan of each capital (plan 27, 5.6; package M6a): Indraprastha, Kampilya, Mathura, Ahichchhatra.  Empty: every walled town has the one plan of
// towns.js.  townPlan(s, k): asked by layout() (towns.js) for a walled town, before its own plan.
// k: { chapter, near, Rm, R, add, aside, dryNear, items, solids, streets }, the tools of layout().  -> null, or { items, solids, streets, R }.
import { farTownPlan } from './town_plans_far.js';
export function townPlan(s, k) { return farTownPlan(s, k); }
