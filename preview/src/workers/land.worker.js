// Worker: the land's pieces (src/land/build.js) made off the page's main thread: chunk meshes, their trees, the
// painted map.  Bundled on its own by `npm run build` (land.worker.gen.txt) and started from a Blob inside app.js.
// in:  { type: 'init', regions, locs } | { type: 'tiles', tiles: [{ id, x, y, edges, cols }] }
//      { id, type: 'houses', part, circles, yards } (land/open_ground.js: which houses give way to a story place's open ground)
//      { id, type: 'chunk', x0, y0, size, segs, skirt, seam, trees } | { id, type: 'paint', box, w, h } | { id, type: 'far', ... } (land/far_shapes.js)
// out: { id, ...arrays } (buffers transferred) or { id, error }
import { makeSpec } from '../land/spec.js';
import { LandFn } from '../land/height.js';
import { buildChunk, buildTrees, paintLand } from '../land/build.js';
import { housesOn, yardsGone } from '../land/open_ground.js';
import { farShapes } from '../land/far_shapes.js';

let fn = null;
self.onmessage = ({ data }) => {
  try {
    if (data.type === 'init') { fn = new LandFn(makeSpec(data.regions, data.locs)); return; }
    if (data.type === 'tiles') { for (const t of data.tiles) fn.setTile(t.id, t.x, t.y, t.edges, t.cols); return; }
    if (data.type === 'looks') { if (fn && fn.looks) fn.looks.setState(data.state); return; }          // (Khandava before and after the fire: land/region_look.js)
    if (data.type === 'houses') { const { gone, plans } = housesOn(data.part, data.circles); self.postMessage({ id: data.id, gone, yards: yardsGone(plans, data.yards) }, [gone.buffer]); return; }
    if (!fn) { self.postMessage({ id: data.id, error: 'not ready' }); return; }
    if (data.type === 'chunk') {
      const c = buildChunk(fn, data.x0, data.y0, data.size, data.segs, data.skirt, data.seam);
      const trees = data.trees ? buildTrees(fn, data.x0, data.y0, data.trees.cell, data.trees.max) : null;
      const tr = [c.pos.buffer, c.nrm.buffer, c.col.buffer, c.aux.buffer, c.grass.buffer, c.h.buffer]; if (trees) tr.push(trees.buffer);
      self.postMessage({ id: data.id, chunk: c, trees }, tr);
    } else if (data.type === 'trees') {
      const trees = buildTrees(fn, data.x0, data.y0, data.trees.cell, data.trees.max);
      self.postMessage({ id: data.id, trees }, [trees.buffer]);
    } else if (data.type === 'far') {
      const r = farShapes(fn, data); self.postMessage({ id: data.id, far: r.far }, r.buffers);
    } else if (data.type === 'paint') {
      const px = paintLand(fn, data.box, data.w, data.h);
      self.postMessage({ id: data.id, px }, [px.buffer]);
    }
  } catch (e) {
    self.postMessage({ id: data.id, error: String((e && e.stack) || e) });
  }
};
