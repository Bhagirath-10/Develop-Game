// A person whose own body was still being downloaded is shown by an ordinary body (ui/content.js, game/cast.js standFor);
// when the pack with the own body is in, it is loaded and put on him while the player does not see him: out of the
// picture, or more than 60 m away.  Never in plain sight, never a gap: the old body stays until the new one is ready.
import * as THREE from 'three';
import { setClip, releaseBody } from '../people.js';

const _p = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3(), _w2 = new THREE.Vector3();
const EVERY = 0.5, FAR = 60;
export class BodySwap {
  constructor(g) { this.g = g; this.t = 0; this.busy = 0; this.done = []; }
  // in the picture (a wide margin, so his shadow and his arms count too) and near enough to notice
  seen(p) {
    const cam = this.g.camera; _p.copy(p); _p.y += 0.9;
    const d = _p.distanceTo(cam.position); if (d > FAR) return false;
    if (_w2.copy(_p).sub(cam.position).dot(cam.getWorldDirection(_d)) < -0.7) return false;     // behind the camera, however near (he stood there for good)
    if (d < 2.5) return true;                                      // beside it: an arm or the hem of a robe may show
    _p.project(cam); return _p.z < 1 && _p.z > -1 && Math.abs(_p.x) < 1.25 && Math.abs(_p.y) < 1.4;
  }
  // the missions' people and the town's walkers (main.js)
  waiting() { return [...this.g.npcs.values(), ...this.g.c.walkers()].filter((n) => !n.gone && n.rig && !n.animalObj && n.rig.wants && this.g.c.bodyHere(n.rig.wants)); }
  update(dt) {
    this.t -= dt; if (this.t > 0 || this.busy) return; this.t = EVERY;
    const list = this.waiting(); if (!list.length) return;
    const n = list.find((x) => x.rig2 && !this.seen(x.obj.getWorldPosition(_w))) || list.find((x) => !x.rig2); if (!n) return;
    if (!n.rig2) {                                                  // the new body first, in the background
      n.swapping = true; this.busy++;
      this.g.bodyFor(n, n.rig.wants).then((rig) => { if (n.gone) releaseBody(rig); else n.rig2 = rig; }).catch(() => { n.rig.wants = null; }).finally(() => { n.swapping = false; this.busy--; });
      return;
    }
    n.obj.getWorldPosition(_w); if (n.gone || this.seen(_w)) return;
    const rig = n.rig2; n.rig2 = null; this.put(n, rig);
  }
  // the new body on him, the old one away (karna_gave.js too)
  put(n, rig) {
    const old = n.rig;
    n.obj.remove(old.root); this.g.wear(n, rig); releaseBody(old);
    if (n.sitting) setClip(rig, 'sit_cross');
    if (n.act) n.act = null; if (n.work) n.work = null;                // his act begins anew on the new body (acting.js, townsfolk.js)
    this.done.push(n.id || n.c.id); if (this.done.length > 60) this.done.shift();
    if (this.g.bus) this.g.bus.emit('BodySwapped', { id: n.id });    // (what hung in the old hands is put into the new ones: acting.js)
  }
}
