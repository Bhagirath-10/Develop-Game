// How each region looks and sounds (plan 27, 5.4; package M9).  Empty: every region as before.
// Used in the page and in the land worker: no three.js here.
// planLooks(spec, regions, locs): once, at the end of makeSpec (spec.js), after the hamlets are placed (spec.biome may be changed here).
export function planLooks() {}
// makeLooks(spec) -> null, or { tint(x, y, o) }: asked at the end of LandFn.sample (height.js), before a built tile's edge: o.r g b (linear),
// o.forest, o.farm, o.rock.
export function makeLooks() { return null; }
// the sound of a region (audio/ambience.js): beds(want, env, ambience) changes the wanted levels of the beds; calls(dt, ambience) plays a call now and then
export function regionBeds() {}
export function regionCalls() {}
// the part that is drawn or shown (land/parts.js), the name on entering a region too: null, or { update(f), ... }
export function make() { return null; }
