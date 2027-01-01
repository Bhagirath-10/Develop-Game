// Ladders and boards from roof to roof in Hastinapura, and the eight watch towers (plan 27, section 6; package M10).
// The boards and ladders themselves are among the things of the town (town_dress_data.js, made by town_kit.js); here is where one can climb: the same button and the same
// climb as at the ladders of the gates (curio.js, which asks `more` as well as its own list).  On a tower he looks round over the town, and what lies hidden near it is marked.
import { CLIMBS } from './town_dress_data.js';
import { dressOff } from './town_districts.js';

const REACH = 80;
// (as curio.js has them: places in km, heights over the sea)
export const LADDERS = CLIMBS.map((c) => ({ id: c.id, view: !!c.view, town: true, base: [c.base[0] / 1000, c.base[1] / 1000], edge: [c.edge[0] / 1000, c.edge[1] / 1000], top: [c.top[0] / 1000, c.top[1] / 1000], bY: c.base[2], tY: c.top[2] }));
export function make(o) {
  let t = 1; const none = [];
  return {
    update(f) {
      const g = o.game && o.game(), q = g && g.curio; if (!q || (t += f.dt) < 0.5) return; t = 0; const k = f.hero; if (!k || dressOff.all) { q.more = none; return; }
      q.more = LADDERS.filter((c) => Math.abs(c.base[0] - k.x) * 1000 < REACH && Math.abs(c.base[1] - k.y) * 1000 < REACH && (o.world.tileAt(c.base[0], c.base[1]) || {}).walls2);
    },
    testApi() { return { ladders: () => LADDERS }; },
  };
}
