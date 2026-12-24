// Things of one goal that stand apart (collect): five cairns at the turns of a path, four herds on a pasture, garlands
// along a road.  They were one heap at one place, and "at the turns of the goat path (5)" was done in one spot.
//   params.apart_m      so far from one to the next (m)
//   params.apart_to     a place, or [x, y] in km: they stand on the way there, from the thing's own place (or apart_from).
//                       Without it: in a ring round that place
//   params.apart_at     instead: a list of places, one for each
//   params.apart_look   what one of them looks like (without it: one of what the mission put down)
//   params.apart_done   what stands there when it is done (without it: nothing, it was taken along)
import * as THREE from 'three';
import { plainProp, plainKind } from './prop_plain.js';

const P = (d, k) => (d && d.params ? d.params[k] : undefined), flat = (v) => new THREE.Vector3(v.x, 0, v.z);
const MARK_M = 80;          // from here on the mark shows the nearest one; before it, the goal's own place
export const isApart = (d) => !!(P(d, 'apart_m') || P(d, 'apart_at'));

// n points round / from `base`, m apart
export function apartSpots(n, base, to, m) {
  const out = [], u = to ? flat(to).sub(flat(base)) : null;
  if (u && u.lengthSq() > 1) { u.normalize(); for (let k = 0; k < n; k++) out.push(flat(base).addScaledVector(u, (k + 0.5) * m).addScaledVector(new THREE.Vector3(u.z, 0, -u.x), (k % 2 ? -1 : 1) * m * 0.12)); return out; }
  const R = n > 1 ? m / (2 * Math.sin(Math.PI / n)) : 0; for (let k = 0; k < n; k++) { const a = 0.5 + (k * Math.PI * 2) / n; out.push(flat(base).add(new THREE.Vector3(Math.sin(a) * R, 0, Math.cos(a) * R))); }
  return out;
}

export class Apart {
  constructor(sys) { this.sys = sys; this.left = []; }
  // the pickups of the goal, or null: it is not one of these
  lay(d, ents) {
    if (!isApart(d)) return null; const S = this.sys, g = S.g, n = d.count > 0 ? d.count : 1, at = (x) => (Array.isArray(x) ? g.kmToF0({ x: x[0], y: x[1] }) : x ? S.entityPos(x) : null);
    const own = ents[0], list = P(d, 'apart_at'), base = at(P(d, 'apart_from')) || (own && own.pos) || at(d.location); let spots = null;
    if (Array.isArray(list)) spots = Array.from({ length: n }, (_, i) => at(list[i % list.length])); else if (base) spots = apartSpots(n, base, at(P(d, 'apart_to')), Number(P(d, 'apart_m')));
    if (!spots || spots.some((s) => !s)) { S.gap('systems', 'apart:' + d.id, `collect ${d.id}: a place of the things that stand apart is not known`); return null; }
    const look = P(d, 'apart_look') || (own && own.model ? String(own.model).replace(/_x\d+$|_\d+$/, '') : null), seen = look && !plainKind(look).none; if (own && own.look && seen) own.look.visible = false;
    return spots.map((q) => ({ pos: g.spot(q, 6, 0.6), itemId: (d.target || '').startsWith('item_') ? d.target : null, entityId: own ? own.id : null, tag: own ? own.localId : d.target, apart: seen ? look : 'mark', done: P(d, 'apart_done') || null }));
  }
  mesh(look) { return look === 'mark' ? null : plainProp(look, this.sys.g.c.heroControls); }
  // it is done: it stays there, or what was made of it
  leave(p) {
    if (!p.done) return; const g = this.sys.g, m = p.done === p.apart ? p.mesh : this.mesh(p.done); if (!m) return;
    if (m !== p.mesh) m.position.copy(p.pos); g.root.add(m); this.left.push(m); p.mesh = new THREE.Group();
  }
  near(d, m) { return isApart(d) && this.sys.pickups.some((p) => p.objectiveId === d.id && !p.taken && m(p) < MARK_M); }
  reset() { for (const m of this.left) if (m.parent) m.parent.remove(m); this.left = []; }
}
