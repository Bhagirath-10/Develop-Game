// Worker: what the people's shader has to know of each corner of a body (src/render/people_marks.js), off the page's main thread.
// Bundled on its own by `npm run build` (marks.worker.gen.txt) and started from a Blob (src/render/people_work.js).
// It keeps nothing of a body; what it sends back is given over, not copied.
// in:  { id, parts, geos, skels, woman }          out: { id, pl: [Uint8Array | null of each geometry] } or { id, error }
import { BufferAttribute, Matrix4 } from 'three';
import { marks } from '../render/people_marks.js';

const at = (a) => new BufferAttribute(a.array, a.size, a.normalized), matrix = (e) => new Matrix4().fromArray(e);
self.onmessage = ({ data }) => {
  const { id, parts, geos, skels, woman } = data;
  try {
    const G = geos.map((g) => { const r = { index: { array: g.index }, attributes: { position: at(g.position) }, setAttribute(k, a) { r.attributes[k] = a; } }; if (g.normal) r.attributes.normal = at(g.normal); return r; });
    const S = skels.map((s) => ({ bones: s.names.map((name) => ({ name })), boneInverses: s.inverses.map(matrix) }));
    const list = parts.map(({ k, middle, light, pic, geo, skel, bind }) => ({ k, middle, light, pic, o: { geometry: G[geo], isSkinnedMesh: skel >= 0, skeleton: S[skel], bindMatrix: bind && matrix(bind) } }));
    for (const _ of marks(list, woman));
    const pl = G.map((g) => (g.attributes.pl ? g.attributes.pl.array : null));
    self.postMessage({ id, pl }, pl.filter(Boolean).map((a) => a.buffer));
  } catch (e) { self.postMessage({ id, error: String((e && e.message) || e) }); }
};
