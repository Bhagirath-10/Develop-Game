// The room he is in, one of the twelve behind the doors of Hastinapura (town_doors.js), or null.  The room hangs in the air over the block of houses its door belongs to, 60 m up: nothing of the town is
// there, no wall, no ray and no tree of it reaches him, and nothing of it is drawn while he is in it.  Who asks for a floor, a wall or a thing in his way asks here first, by the place itself: the people
// of the street, 6 m and more away from it, get the answers they always got.
//   indoor.on = { group (its child of the game's root), half: [w, d], turn, y, walls: [meshes], solids: [[x, z, r]], keep: () => [what else is drawn] }
export const LIFT = 60;
export const indoor = { on: null };
// where a scene point is in the room: [x, z] of the room (its door at +z)
export function inRoom(R, p) { const o = R.group.position, r = R.group.parent ? R.group.parent.position : null, a = p.x - o.x - (r ? r.x : 0), b = p.z - o.z - (r ? r.z : 0), c = Math.cos(R.turn), s = Math.sin(R.turn); return [a * c - b * s, b * c + a * s]; }
export function roomAt(p) { const R = indoor.on; if (!R) return null; if (p.y && p.y < floorY(R) - 20) return null; const [x, z] = inRoom(R, p); return Math.abs(x) < R.half[0] + 0.5 && Math.abs(z) < R.half[1] + 0.5 ? R : null; }
export const floorY = (R) => R.group.position.y + (R.group.parent ? R.group.parent.position.y : 0) + 0.012;
// the things of the room as mountcollide.js has those of a tile (x, y: y against z)
export const roomSolids = (R, p) => { const [x, z] = inRoom(R, p); return { list: R.list || (R.list = R.solids.map(([a, b, r]) => ({ x: a, y: -b, r, kind: 'solid' }))), lx: x, ly: -z }; };
// a body of that width at a scene point: does it touch what stands there
export function bumpRoom(R, p, pad = 0) { const [x, z] = inRoom(R, p); for (const s of R.solids) if ((s[0] - x) ** 2 + (s[1] - z) ** 2 < (s[2] + pad) ** 2) return 'solid'; return null; }
// the same with his way: a step is refused only when it takes him nearer to the thing
export function stepRoom(R, p, from, pad = 0.26) { const [x, z] = inRoom(R, p), [u, v] = inRoom(R, from); for (const s of R.solids) { const d = (s[0] - x) ** 2 + (s[1] - z) ** 2; if (d < (s[2] + pad) ** 2 && d < (s[0] - u) ** 2 + (s[1] - v) ** 2) return 'solid'; } return null; }

// one picture in the room: the town, its people, the sky and the land are not drawn, and the light is the room's own: no sun through the roof, the warm light of the lamps thrown back by the walls (by night a
// third less).  -> what puts everything back
const out = [];
export function drawRoom(scene, root, looks, keep) {
  out.length = 0; const R = indoor.on, stay = new Set(keep); for (const o of R.keep()) stay.add(o);
  const hide = (o) => { if (o.visible && !stay.has(o) && !o.isLight && o.name !== 'feet_patches' && !o.isCamera) { o.visible = false; out.push(o); } };
  for (const o of scene.children) if (o !== root) hide(o); for (const o of root.children) hide(o);
  const L = looks, B = L.bounce, k = 1 - 0.34 * (1 - (L.byDay ?? 1)), was = [L.sun.intensity, scene.environmentIntensity, B.intensity, B.color.clone(), B.groundColor.clone(), L.renderer.toneMappingExposure];
  L.sun.intensity = 0; scene.environmentIntensity = 0.1; B.intensity = LIGHT.k * k; B.color.setRGB(...LIGHT.up); B.groundColor.setRGB(...LIGHT.down); if (L.T.phone) L.renderer.toneMappingExposure = LIGHT.exposure; const csm = L.csm ? L.csm.lights.map((l) => [l, l.intensity]) : []; for (const [l] of csm) l.intensity = 0;
  return () => { for (const o of out) o.visible = true; out.length = 0; L.sun.intensity = was[0]; scene.environmentIntensity = was[1]; B.intensity = was[2]; B.color.copy(was[3]); B.groundColor.copy(was[4]); L.renderer.toneMappingExposure = was[5]; for (const [l, i] of csm) l.intensity = i; };
}
export const LIGHT = { k: 3.4, up: [1, 0.86, 0.68], down: [0.62, 0.44, 0.28], exposure: 1 };
