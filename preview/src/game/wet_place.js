// Does the river stand at (x, z) of a set, or within r of it, deeper than `deep` (y: the ground there, sea: the river's level, both from the set's
// middle; sea undefined: no river near)?  A town's ferry is set down by many rivers: at Kampilya and below Hastinapura its cart, its bullock and
// the man who tends them stood out in the water.
export const wetAt = (y, sea, x, z, r = 0, deep = 0.05) => sea !== undefined && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => y(x + a, z + b) < sea - deep);
export const IN_WATER = /wash|bath|water|pray|fish|swim|snana/;          // whose work is in the river
