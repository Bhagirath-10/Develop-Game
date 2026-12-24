// A mission's chariot or cart where the preview has no model of its own (game.spawnProp): the hero's own chariot made
// of simple parts (player/mount.js), with its two horses, or a plain cart, not the brown box every unknown prop gets
// (a player saw "his chariot" as a 40 cm box at the race's start, and that box following behind his own chariot).
// When the mission puts the hero on that vehicle (PlayerVehicleChanged), the standing copy is hidden: he drives his.
import { makeChariot, makeHorse, loadHorse, CHARIOT } from './player/mount.js';

// whole vehicles only (not a wheel, a wreck, a column of six or a caravan, which stay what they were)
const WHOLE = /(chariot|cart)/;
const NOT = /broken|wheel|sunk|_x\d|column|group|caravan|carter|bound|torch|_\d+$/;

export function propLook(model, hc) {
  if (!WHOLE.test(model) || NOT.test(model)) return null;
  const chariot = /chariot/.test(model);
  const C = makeChariot(!chariot); C.g.userData.car = { wheels: C.wheels, horses: [] };          // (player/foe_car.js turns them)
  if (chariot && hc && hc.base && hc.world) {
    loadHorse(hc.base, hc.world).then((g) => {
      const hs = [makeHorse(g), makeHorse(g)];
      hs[0].o.position.set(-CHARIOT.horseX, 0, CHARIOT.horseZ - hs[0].minZ); hs[1].o.position.set(CHARIOT.horseX, 0, CHARIOT.horseZ - hs[1].minZ);
      for (const x of hs) C.g.add(x.o); C.g.userData.car.horses = hs;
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
export function rideRival(x, ahead, hc) {
  if (!x || !x.obj) return;
  if (!x.raceCar) { x.raceCar = propLook('chariot_race', hc); if (x.raceCar) x.obj.add(x.raceCar); }
  if (x.rig && !x.raceLift) { x.rig.root.position.y += CHARIOT.deck; x.raceLift = true; }
  if (ahead) x.faceTarget = ahead;
}
export function unrideRival(x) {
  if (!x) return;
  if (x.raceCar) { x.obj.remove(x.raceCar); x.raceCar = null; }
  if (x.raceLift && x.rig) { x.rig.root.position.y -= CHARIOT.deck; x.raceLift = false; }
  x.faceTarget = null;
}
