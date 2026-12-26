// What will stand on a piece of the map that is not in the world yet.  A cut road sets him down there in the dark, and the dark
// ends after a few seconds at the latest (systems.js updateCut), the piece there or not: its files may still be in the download, or a
// slow phone still builds it.  Its placements file (houses, trees, things; small, in the first pack) says where its walls will be.
// So he stands on ground that stays free, and the town may come in round him; walled_in.js looks once more when it has.
//   ready(km)            reads the plans of the pieces round km that are not in; true: read, or there is nothing to read
//   fits(km, yaw, body)  nothing will stand there: with his team or his horse, all of it
//   free(km, yaw, body, far)   { x, y, yaw }: the nearest such spot within far metres (km itself, if it fits), or null
import { BODY } from './set_down.js';
import { fillSolids, Solids } from './city_rules.js';
import { marksOf } from '../render/landmarks.js';
import { content } from '../ui/content.js';

const ROOM = { foot: 0.6, horse: 0.8, team: 1.2 }, WORK_MS = 4;
export class ComingGround {
  constructor(g, sys = g.sys) { this.g = g; this.sys = sys; this.list = new Map(); }
  ask(t) {
    let L = this.list.get(t.id); if (L) return L;
    const base = this.g.world.base || 'assets/', url = base + t.placements; this.list.set(t.id, (L = { state: 'reading', x0: t.x * 1000, y0: t.y * 1000, S: null, marks: [] }));
    const e = this.g.world.tileAt(t.x + 0.5, t.y + 0.5); if (e) { L.marks = marksOf(e.place); L.state = 'read'; return L; }          // (in the world already: its walls are asked there, systems.js standFree)
    if (!t.placements || !content.has(url)) { L.state = 'none'; return L; }
    this.read(url).then((place) => { L.S = new Solids(); L.marks = marksOf(place); L.fill = fillSolids(L.S, place, L.x0, L.y0); }).catch(() => { L.state = 'none'; }); return L;
  }
  read(url) { return fetch(url).then((r) => r.json()); }
  ready(km) {
    const t0 = performance.now(), s = this.sys, all = new Set(); for (const x of [-0.09, 0, 0.09]) for (const y of [-0.09, 0, 0.09]) { const t = s.builtTile({ x: km.x + x, y: km.y + y }); if (t) all.add(t); }          // (the palace of Hastinapura stands on two pieces)
    let done = true; for (const L of [...all].map((t) => this.ask(t))) {
      if (L.fill) { let r; do r = L.fill.next(); while (!r.done && performance.now() - t0 < WORK_MS); if (r.done) { L.fill = null; L.state = 'read'; } }
      if (L.state === 'reading') done = false;
    }
    return done;
  }
  // how far the nearest thing will be (m, below 0 inside one); nothing known: Infinity
  room(x, y) {
    let d = Infinity; for (const L of this.list.values()) if (L.state === 'read') { if (x > L.x0 - 8 && x < L.x0 + 1008 && y > L.y0 - 8 && y < L.y0 + 1008 && L.S) d = Math.min(d, L.S.room(x, y));
    // (the palace on its platform and the town's wall are not among the things of the file: the squares that hold them)
    for (const m of L.marks) if (m.kind !== 'gate') d = Math.min(d, Math.max(Math.abs(x - L.x0 - m.x) - m.rx, Math.abs(-(y - L.y0) - m.z) - m.rz)); }
    return d;
  }
  fits(km, yaw, body) {
    const B = BODY[body] || BODY.foot, r = ROOM[body] || ROOM.foot, x = km.x * 1000, y = km.y * 1000, a = Math.sin(yaw), b = -Math.cos(yaw);          // (yaw: three.js, forward x = sin, z = cos; north is -z)
    if (body === 'foot') return this.room(x, y) >= r; for (let d = -B.behind; d <= B.ahead; d += 0.8) if (this.room(x + a * d, y + b * d) < r) return false; return true;
  }
  free(km, yaw, body, far, ok = null) {
    for (let r = 0; r <= far; r += r < 12 ? 1 : 2) for (let k = 0, n = r ? 16 : 1; k < n; k++) {
      const a = yaw + k * 2 * Math.PI / n, q = { x: km.x + Math.sin(a) * r / 1000, y: km.y - Math.cos(a) * r / 1000 };
      for (const w of body === 'foot' ? [0] : [0, 0.4, -0.4, 0.8, -0.8, 1.6, -1.6, Math.PI]) if (this.fits(q, yaw + w, body) && (!ok || ok(q, yaw + w))) return { ...q, yaw: yaw + w };
    }
    return null;
  }
}
