// The height of a saved place.  A save keeps the height he stood at; where the land has since been raised (a hill of the better map,
// docs/design/27-better-map.md, section 12) that height lies deep in the ground and is dropped: he is put on the ground.
export const DEEP_M = 2;
export const savedHeight = (z, ground) => (z == null || (ground != null && z < ground - DEEP_M) ? null : z);
