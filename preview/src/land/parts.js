// The parts of the better map (docs/design/27-better-map.md, section 13), each in a file of its own.  Made with the land (land.js) and
// asked by it: once a frame (update), and for what is in the hero's way (bump, wallAhead).  A file that is still empty gives null and costs nothing.
//
// make(o): o = { land, world, scene, group (the land's own), fn (LandFn), spec, worker (land.worker), phone, shadows, state, game(), ctl(),
//   place(x, y, deg), lang(), chapter() }  (game() is null until the mission runner is there)
// update(f): f = { dt, km (the point the land is made round), hero (his km), focus, cam, viewDist }; dt is 0 while the game stands still
// bump(p, pad): 'solid' or null; wallAhead(p, dir, dist): the wall's normal (scene) or null; p, dir: scene positions
import * as farworld from '../render/farworld.js';
import * as rocks from './rocks.js';
import * as sites from './sites_live.js';
import * as sea from './sea.js';
import * as look from './region_look.js';
import * as districts from '../game/town_districts.js';
import * as roofway from '../game/roof_way.js';
import * as doors from '../game/town_doors.js';
import * as finds from '../game/finds.js';
import * as raft from '../game/raft_ride.js';
import * as road from '../game/road_ride.js';

const FILES = { farworld, rocks, sites, sea, look, districts, roofway, doors, finds, raft, road };
export class LandParts {
  constructor(o) {
    this.on = {}; this.f = {};
    // (a fault in one of them must not take the whole land away)
    for (const [id, m] of Object.entries(FILES)) try { const p = m.make(o); if (p) this.on[id] = p; } catch (e) { console.error('land part ' + id, e); }
    this.list = Object.values(this.on); this.bumps = this.list.filter((p) => p.bump); this.walls = this.list.filter((p) => p.wallAhead);
  }
  update(dt, km, hero, focus, cam, viewDist) {
    if (!this.list.length) return; const f = Object.assign(this.f, { dt, km, hero, focus, cam, viewDist });
    for (const p of this.list) if (p.update) p.update(f);
  }
  bump(p, pad) { for (const q of this.bumps) { const r = q.bump(p, pad); if (r) return r; } return null; }
  wallAhead(p, dir, dist) { for (const q of this.walls) { const r = q.wallAhead(p, dir, dist); if (r) return r; } return null; }
  testApi() { return Object.fromEntries(Object.entries(this.on).map(([id, p]) => [id, p.testApi ? p.testApi() : true])); }
}
