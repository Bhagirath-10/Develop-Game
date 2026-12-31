// The shapes of the far world, made in the land worker (plan 27, 5.3; package M4).  Empty: none yet.  No three.js here.
// farShapes(fn, msg) -> { far, buffers }: fn: the LandFn; msg: what was asked (render/farworld.js: land.worker.run({ type: 'far', ... }) -> { far });
// buffers: the ArrayBuffers in `far` that are handed over.
// msg.what 'rocks': where the rocks of some squares lie (rock_places.js, for rocks.js)
import { packRocks } from './rock_places.js';
export function farShapes(fn, msg) {
  if (msg.what === 'rocks') { const p = packRocks(fn, msg.at); return { far: p, buffers: [p.n.buffer, p.rocks.buffer] }; }
  return { far: null, buffers: [] };
}
