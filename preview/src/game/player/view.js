// The hero's camera views (doc 11 C12 camera_view; GTA V): over the shoulder (main.js updateCamera) or through his own
// eyes (V / the gamepad's View / the view button of the touch top bar); and on a horse or a chariot the look is free
// (drag, right stick) and swings back behind the mount by itself when the player has not looked about for a moment
// (only while it moves).  main.js asks camera() first each frame in the follow view.
import * as THREE from 'three';

const _p = new THREE.Vector3(), _d = new THREE.Vector3();
export const VIEW = { fov: 68, eye: 0.93, follow: 1.6, swing: 1.8 };

export class View {
  constructor(h) { this.h = h; this.first = false; this.lastYaw = null; this.lookT = 9; }
  toggle() {
    const h = this.h; this.first = !this.first;
    h.say(this.first ? 'first_person' : 'third_person', 1.2);
    if (!this.first) h.hero.obj.visible = true;
    h.ui.lastKey = '';
  }
  // after the body is placed (hero.move): in first person on foot the hero faces where the camera looks; on a mount
  // the camera swings back behind it when the player has not looked for a while
  update(dt) {
    const h = this.h, s = h.state;
    if (this.lastYaw !== null && Math.abs(s.camYaw - this.lastYaw) > 1e-4) this.lookT = 0; else this.lookT += dt;
    const seat = h.mount.seat();
    if (this.first && !seat && !h.moves.swim && !(h.acts && h.acts.busy)) {
      let d = s.camYaw - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); s.yaw += d * Math.min(1, dt * 12);
    }
    const m = h.mount.riding ? h.mount.horse : h.mount.driving ? h.mount.chariot : null;
    if (seat && m && Math.abs(m.speed || 0) > 1 && this.lookT > VIEW.follow && !h.bow.aiming && s.view === 'follow') {
      let d = seat.yaw - s.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      s.camYaw += d * Math.min(1, dt * VIEW.swing * (h.c.tune.swing ?? 1) * Math.min(1, this.lookT - VIEW.follow));      // (Settings > Riding camera: On, Slow, Off)
    }
    if (this.first) h.hero.obj.visible = s.view !== 'follow';
    this.lastYaw = s.camYaw;
  }
  // the first-person camera (main.js updateCamera, the follow view): at the eyes, looking where camYaw / camPitch say
  camera(camera) {
    const h = this.h, s = h.state;
    if (!this.first || s.view !== 'follow') return false;
    const obj = h.hero.obj; const rig = h.hero.rig;
    obj.updateMatrixWorld(true);
    const head = rig.bones && rig.bones['DEF-spine.006'];
    if (head) head.getWorldPosition(_p).add(_d.set(0, 0.09, 0));
    else _p.copy(obj.position).add(_d.set(0, (rig.height || 1.75) * VIEW.eye, 0));
    const dir = _d.set(Math.sin(s.camYaw) * Math.cos(s.camPitch), Math.sin(s.camPitch), Math.cos(s.camYaw) * Math.cos(s.camPitch));
    _p.addScaledVector(_d.set(dir.x, 0, dir.z).normalize(), 0.12);
    camera.position.copy(_p);
    camera.lookAt(_p.x + Math.sin(s.camYaw) * Math.cos(s.camPitch), _p.y + Math.sin(s.camPitch), _p.z + Math.cos(s.camYaw) * Math.cos(s.camPitch));
    if (Math.abs(camera.fov - VIEW.fov) > 0.01) { camera.fov = VIEW.fov; camera.updateProjectionMatrix(); }
    obj.visible = false;
    return true;
  }
}
