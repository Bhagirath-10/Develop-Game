// A mission's chariot or cart where the preview has no model of its own (game.spawnProp): the hero's own chariot made
// of simple parts (player/mount.js), with its two horses, or a plain cart, not the brown box every unknown prop gets
// (a player saw "his chariot" as a 40 cm box at the race's start, and that box following behind his own chariot).
// When the mission puts the hero on that vehicle (PlayerVehicleChanged), the standing copy is hidden: he drives his.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeChariot, makeHorse, loadHorse, CHARIOT } from './player/mount.js';
import { isWhite, whiten } from './white_coat.js';

// whole vehicles only (not a wheel, a wreck, a column of six or a caravan, which stay what they were)
const WHOLE = /(chariot|cart)/;
const NOT = /broken|wheel|sunk|_x\d|column|group|caravan|carter|bound|torch|_\d+$/;

// a merchant's covered cart: a longer floor behind the driver, and a cloth over three hoops
export function cover(g) {
  const y = CHARIOT.deck, z = -0.95, L = 1.3, R = 0.6, paint = (o, hex) => { const c = new THREE.Color(hex), n = o.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); return o.index ? o.toNonIndexed() : o; };
  const cloth = new THREE.CylinderGeometry(R, R, L, 12, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(1, 1.15, 1).translate(0, y + 0.4, z), parts = [paint(cloth, 0xc9b48a)];
  parts.push(paint(new THREE.BoxGeometry(1.2, 0.07, L).translate(0, y, z), 0x6b4526)); for (const s of [-1, 1]) parts.push(paint(new THREE.BoxGeometry(0.04, 0.42, L).translate(s * R, y + 0.2, z), 0x9a7a4a));
  for (const k of [-0.48, 0, 0.48]) parts.push(paint(new THREE.TorusGeometry(R + 0.015, 0.02, 4, 12, Math.PI).scale(1, 1.15, 1).translate(0, y + 0.4, z + k * L), 0x3e2a18));
  const m = new THREE.Mesh(mergeGeometries(parts, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = true; m.name = 'cart_cover'; g.add(m); return g;
}

// white: his team is white whatever the model's name says (white_coat.js).  An "unyoked" car stands without its team
export const isCar = (model) => WHOLE.test(model) && !NOT.test(model);
export function propLook(model, hc, white = isWhite(model)) {
  if (!isCar(model)) return null;
  const chariot = /chariot/.test(model);
  const C = makeChariot(!chariot); C.g.userData.car = { wheels: C.wheels, horses: [] };          // (player/foe_car.js turns them)
  if (/covered/.test(model)) cover(C.g);
  if (chariot && hc && hc.base && hc.world && !/unyoked/.test(model)) {
    loadHorse(hc.base, hc.world).then((g) => {
      const hs = [makeHorse(g), makeHorse(g)];
      hs[0].o.position.set(-CHARIOT.horseX, 0, CHARIOT.horseZ - hs[0].minZ); hs[1].o.position.set(CHARIOT.horseX, 0, CHARIOT.horseZ - hs[1].minZ);
      for (const x of hs) C.g.add(white ? whiten(x.o) : x.o); C.g.userData.car.horses = hs;
    }).catch(() => {});
  }
  return C.g;
}

// the mission's vehicle is now the hero's: the standing copy goes (it comes back when the mission lets it go)
export function hideDriven(game) {
  let last = null;
  game.bus.on('PlayerVehicleChanged', (e) => {
    // (once driven it stays away: he keeps the reins of his own chariot when the mission lets the vehicle go, and the
    // copy came back on the very spot, two chariots in one, solid.js)
    for (const p of game.props.values()) if (p.look) { if (e.vehicle && p.localId === e.vehicle) p.driven = true; p.obj.visible = !p.driven; }
  });
}

// the same when nobody lets go of the reins: a race tried again (Retry stands the copy there afresh), or one he drives up to in
// his own chariot.  The copy stood in his chariot at the start, 1.4 m deep, and he drove out of it
export function takeStanding(list) { for (const p of list) if (p.look) { p.driven = true; p.obj.visible = false; } }

// A race's rivals drive chariots (systems.js updateRace moves their bodies along the route): a player saw men run
// along the arena road at a chariot's speed.  The body stands on the car's floor and looks down the road.
export function rideRival(x, ahead, hc, white = false) {
  if (!x || !x.obj) return;
  if (!x.raceCar) { x.raceCar = propLook('chariot_race', hc, white); if (x.raceCar) x.obj.add(x.raceCar); }
  if (x.rig && !x.raceLift) { x.rig.root.position.y += CHARIOT.deck; x.raceLift = true; }
  if (ahead) x.faceTarget = ahead;
}
export function unrideRival(x) {
  if (!x) return;
  if (x.raceCar) { x.obj.remove(x.raceCar); x.raceCar = null; }
  if (x.raceLift && x.rig) { x.rig.root.position.y -= CHARIOT.deck; x.raceLift = false; }
  x.faceTarget = null;
}
