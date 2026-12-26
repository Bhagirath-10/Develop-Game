// A rider beaten down or killed in the saddle, and his horse: he falls off to his right side and lies on the ground, the
// horse shies away from under him, runs a little way and stands there.  Used for the mission's riders and the horsemen he
// fights (acting.js) and for the hero's own horse when he is beaten off it in a game with friends (mount.js fallOff).
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TURNS = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI];
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const rightOf = (yaw) => V(-Math.cos(yaw), 0, Math.sin(yaw));

// b: { yaw, left: metres to go (none: 11 to 17) } (kept in b: speed); pos is moved; free(pos, dir, m): is the way open; ground(pos): sets y
export function bolt(b, pos, dt, free, ground) {
  if (b.goal === undefined) { if (b.left === undefined) b.left = 11 + Math.random() * 6; b.speed = 0; b.goal = b.yaw; b.look = 0; }
  if (b.left > 0 && (b.look -= dt) <= 0) {
    b.look = 0.25; const len = 1.6 + b.speed * 0.5;
    const a = TURNS.find((t) => free(pos, V(Math.sin(b.goal + t), 0, Math.cos(b.goal + t)), len));
    if (a === undefined) b.left = 0; else b.goal = turn(b.goal + a);
  }
  const d = turn(b.goal - b.yaw), want = b.left <= 0 ? 0 : Math.abs(d) > 1.2 ? 1.2 : b.left > 4 ? 6.5 : 2.4;
  b.yaw = turn(b.yaw + THREE.MathUtils.clamp(d, -dt * 2.8, dt * 2.8));
  b.speed += (want - b.speed) * Math.min(1, dt * (want > b.speed ? 2.6 : 3.5)); if (b.left <= 0 && b.speed < 0.1) b.speed = 0;
  if (!b.speed) return;
  const s = b.speed * dt, dir = V(Math.sin(b.yaw), 0, Math.cos(b.yaw));
  if (!free(pos, dir, 0.9 + s)) { b.speed = Math.min(b.speed, 0.4); b.look = 0; if (b.left <= 0) b.speed = 0; return; }
  pos.addScaledVector(dir, s); b.left -= s; ground(pos);
}
// the man: from the saddle to the ground in half a second.  f: { from, to, t }; systems.js lays the body down at once
// (rotation.z), here it goes over as he falls; true while he falls
export function falling(f, obj, dt) {
  f.t += dt; const k = Math.min(1, f.t / 0.5), x = 1 - (1 - k) * (1 - k);
  obj.position.lerpVectors(f.from, f.to, x); obj.position.y = f.from.y + (f.to.y - f.from.y) * k * k; obj.rotation.z = Math.PI / 2 * Math.min(1, k * 1.25);
  return k < 1;
}
