// The guidance setting (docs/design/18-gta-research.md HUD2, CU9), Settings > Guide:
//   Path  (the default) the gold GPS line on the radar and the pause map, as before (radar.js, nav.js);
//   Wind  no gold line: a swipe up on the right half of the screen (Y on a keyboard) sends a gust that blows grass,
//         dust and leaves the way to go (src/game/guide.js);
//   Clues no gold line, no metres: the objective's line gets a short spoken hint ("North of the ford, past the banyan")
//         and the radar and the map show a rough circle round the place, not a pin, until the hero is close.
// The birds that lift off toward a hidden thing and the smoke over a chance meeting show in every mode (guide.js).
// The mode is a data attribute on <body> (settings.js applyCss), read here by the radar, the map and the HUD.
export const GUIDES = ['path', 'wind', 'clues'];
export function guidance() { const m = typeof document !== 'undefined' ? document.body.dataset.guidance : null; return m === 'wind' || m === 'clues' ? m : 'path'; }
// the gold line is drawn only in Path mode (it is still planned: the wind follows it round walls and through gates)
export const showsRoute = () => guidance() === 'path';

// the blips a clue circle stands for: the objective (and its area) and the story's givers
export const CLUE_KINDS = new Set(['objective', 'area', 'giver']);
export const CLUE_R_KM = 0.07;             // the circle's radius: 70 m
export const CLUE_NEAR_M = 35;             // nearer than this the true pin (and the marker in the world) comes back

const hash2 = (ix, iy) => { let h = (ix * 374761393 + iy * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
// The rough circle of a blip at p ({ x, y } km) in Clues mode, or null (another mode, another kind, the hero close).
// The circle's centre is off the true spot by half its radius, in a direction fixed for the spot (25 m cells), so the
// place is inside it but not at its middle.  me: the hero ({ x, y } km) or null.
export function clueArea(kind, p, me) {
  if (!p || guidance() !== 'clues' || !CLUE_KINDS.has(kind)) return null;
  if (me && Math.hypot(p.x - me.x, p.y - me.y) * 1000 < CLUE_NEAR_M) return null;
  const a = hash2(Math.round(p.x * 40), Math.round(p.y * 40)) * Math.PI * 2, off = CLUE_R_KM * 0.5;
  return { x: p.x + Math.cos(a) * off, y: p.y + Math.sin(a) * off, r: CLUE_R_KM };
}
// is a world marker (the beam over the objective, a giver's sign, the place's name) hidden in Clues mode?
export function clueHidesMarker(kind, distM) { return guidance() === 'clues' && CLUE_KINDS.has(kind) && distM > CLUE_NEAR_M; }

// a clue circle on a canvas (the radar, the pause map): a soft gold wash with a dashed gold edge on a pale rim
export function drawClueArea(ctx, x, y, px, lw = 3) {
  ctx.save(); ctx.translate(x, y);
  const loop = (k) => { ctx.beginPath(); for (let i = 0; i <= 36; i++) { const a = (i / 36) * Math.PI * 2; const w = 1 + 0.035 * Math.sin(a * 3 + k) + 0.02 * Math.sin(a * 7 + k * 2); const u = Math.cos(a) * px * w, v = Math.sin(a) * px * w; if (i) ctx.lineTo(u, v); else ctx.moveTo(u, v); } };
  ctx.fillStyle = 'rgba(255,214,64,0.2)'; loop(0); ctx.fill();
  ctx.strokeStyle = 'rgba(27,20,13,0.7)'; ctx.lineWidth = lw + 3; loop(0); ctx.stroke();
  ctx.strokeStyle = '#ffd640'; ctx.lineWidth = lw; ctx.setLineDash([px / 5, px / 9]); loop(0); ctx.stroke(); ctx.setLineDash([]);
  ctx.restore();
}
