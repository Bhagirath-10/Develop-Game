// The hero put somewhere by the game (a journey, Retry, let go by the watch, a side job) looked the way he had to go,
// and the camera stood behind him: with a wall at his back it was pressed against his neck and the picture was a back
// and a wall (docs/design/20-visual-bugs.md, row 5).  He still faces the way he has to go; the camera turns round him by
// the least that gives it room.
import * as THREE from 'three';

const ROOM = 4.1;               // the follow camera stands about 4 m behind him (m)
const _d = new THREE.Vector3();
const TURNS = [0]; for (let a = 0.26; a <= Math.PI + 0.01; a += 0.26) TURNS.push(a, -a);
// wallAhead(point, direction, metres): a wall there or null (main.js); returns the yaw nearest to `yaw` with room behind
export function openYaw(wallAhead, pos, yaw, room = ROOM) {
  for (const need of [room, room * 0.6]) for (const t of TURNS) {
    _d.set(-Math.sin(yaw + t), 0, -Math.cos(yaw + t));
    if (!wallAhead(pos, _d, need)) return yaw + t;
  }
  return yaw;
}
export function openView(g) {
  const place = g.placeHero.bind(g);
  g.placeHero = (p, yaw) => { place(p, yaw); if (yaw !== undefined && g.c.wallAhead) g.state.camYaw = openYaw(g.c.wallAhead, g.state.pos, yaw); };
}
