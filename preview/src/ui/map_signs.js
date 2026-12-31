// The signs of the map page (docs/design/27-better-map.md, 9.2; package M2): the same round signs as on the round map (radar_draw.js), larger, with
// a picture for every kind of place, and the grouping: signs that would lie on each other stand as one sign with their number.
//   drawMapSign(ctx, b, x, y, r, n)   one sign, r px from its middle to its edge; n > 1: the number of signs it stands for
//   groupSigns(list, fixed, gap)      which sign stands where
//   SHOW, showOf(kind)                the six switches of the sheet "Show" and what belongs to which
import { PICTURE, drawSign, pictureOf, SIGN_PX } from './radar_draw.js';

// more pictures, in the same box of 10 by 10
Object.assign(PICTURE, {
  boat(c) { c.beginPath(); c.moveTo(-5.2, 1.2); c.lineTo(5.2, 1.2); c.quadraticCurveTo(3.4, 4.8, 0, 4.8); c.quadraticCurveTo(-3.4, 4.8, -5.2, 1.2); c.fill(); c.fillRect(-0.5, -5.2, 1, 6); c.beginPath(); c.moveTo(1, -5); c.quadraticCurveTo(5, -2.6, 1, 0.2); c.fill(); },
  steps(c) { c.fillRect(-4.8, -4.4, 3.2, 2); c.fillRect(-4.8, -2, 5.8, 2); c.fillRect(-4.8, 0.4, 8.4, 2); c.lineWidth = 1.1; c.beginPath(); c.moveTo(-5, 4.4); for (let k = 0; k < 4; k++) c.quadraticCurveTo(-3.75 + k * 2.5, k % 2 ? 5.6 : 3.2, -2.5 + k * 2.5, 4.4); c.stroke(); },
  tree(c) { c.fillRect(-0.9, 0.6, 1.8, 4.6); c.beginPath(); c.arc(-2.5, -0.4, 2.5, 0, 7); c.arc(2.5, -0.4, 2.5, 0, 7); c.arc(0, -2.6, 2.8, 0, 7); c.fill(); },
  palace(c) { c.fillRect(-4.8, 0, 9.6, 4.6); c.beginPath(); c.moveTo(-2.4, 0); c.quadraticCurveTo(-2.6, -2.4, 0, -3.6); c.quadraticCurveTo(2.6, -2.4, 2.4, 0); c.fill(); c.fillRect(-0.4, -5.4, 0.8, 2.2); for (const x of [-4.2, 4.2]) { c.beginPath(); c.arc(x, 0, 1.2, Math.PI, 0); c.fill(); } },
  gate(c, back) { c.fillRect(-4.8, -3, 9.6, 7.8); c.fillRect(-4.8, -4.6, 2.2, 2); c.fillRect(-1.1, -4.6, 2.2, 2); c.fillRect(2.6, -4.6, 2.2, 2); c.fillStyle = back; c.beginPath(); c.arc(0, 1.4, 2.2, Math.PI, 0); c.lineTo(2.2, 4.8); c.lineTo(-2.2, 4.8); c.fill(); },
  cave(c, back) { c.beginPath(); c.moveTo(-5.2, 4.4); c.quadraticCurveTo(-4.6, -4.4, 0.2, -4.6); c.quadraticCurveTo(4.8, -4, 5.2, 4.4); c.fill(); c.fillStyle = back; c.beginPath(); c.arc(0, 2.4, 2.3, Math.PI, 0); c.lineTo(2.3, 4.6); c.lineTo(-2.3, 4.6); c.fill(); },
  swords(c) { c.lineWidth = 1.4; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(-3.8 * k, -4.4); c.lineTo(3 * k, 3.4); c.stroke(); c.beginPath(); c.moveTo(3.9 * k, 1); c.lineTo(1 * k, 3.6); c.stroke(); c.beginPath(); c.moveTo(3 * k, 3.4); c.lineTo(4.2 * k, 4.8); c.stroke(); } },
  drum(c, back) { c.beginPath(); c.moveTo(-4.8, -3.6); c.lineTo(-1, -1.6); c.lineTo(1, -1.6); c.lineTo(4.8, -3.6); c.lineTo(4.8, 3.6); c.lineTo(1, 1.6); c.lineTo(-1, 1.6); c.lineTo(-4.8, 3.6); c.fill(); c.strokeStyle = back; c.lineWidth = 0.7; c.beginPath(); c.moveTo(-3.6, -3); c.lineTo(3.6, 3); c.moveTo(3.6, -3); c.lineTo(-3.6, 3); c.stroke(); },
  arena(c) { c.lineWidth = 1.5; c.beginPath(); c.ellipse(0, 0.6, 4.6, 3, 0, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0.6, 1.1, 0, 7); c.fill(); c.fillRect(-0.4, -5, 0.8, 2.6); c.beginPath(); c.moveTo(0.3, -5); c.lineTo(3, -4.1); c.lineTo(0.3, -3.2); c.fill(); },
  eye(c, back) { c.beginPath(); c.moveTo(-5.2, 0); c.quadraticCurveTo(0, -5.4, 5.2, 0); c.quadraticCurveTo(0, 5.4, -5.2, 0); c.fill(); c.fillStyle = back; c.beginPath(); c.arc(0, 0, 1.7, 0, 7); c.fill(); },
  tale(c, back) { c.fillRect(-4.8, -3.6, 9.6, 7.2); c.beginPath(); c.arc(-4.6, 0, 1.3, 0, 7); c.arc(4.6, 0, 1.3, 0, 7); c.fill(); c.fillStyle = back; for (const y of [-2, -0.3, 1.4]) c.fillRect(-2.9, y, 5.8, 0.8); },
  board(c, back) { c.fillRect(-4.6, -4.6, 9.2, 6.2); c.fillRect(-3.6, 1.6, 1.2, 3.4); c.fillRect(2.4, 1.6, 1.2, 3.4); c.fillStyle = back; for (const y of [-3.2, -1.6, 0]) c.fillRect(-3.2, y - 0.4, 6.4, 0.8); },
  leaf(c, back) { c.beginPath(); c.moveTo(-3.8, 4.2); c.quadraticCurveTo(-5, -3.6, 4.4, -4.6); c.quadraticCurveTo(4.6, 4.2, -3.8, 4.2); c.fill(); c.strokeStyle = back; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-3.4, 3.8); c.lineTo(2.4, -2.6); c.stroke(); },
  cow(c) { c.fillRect(-4.2, -2, 6.6, 3.6); c.fillRect(-4, 1, 1.3, 3.4); c.fillRect(0.8, 1, 1.3, 3.4); c.beginPath(); c.ellipse(3.6, -1.8, 1.7, 1.3, 0.5, 0, 7); c.fill(); c.lineWidth = 0.9; c.beginPath(); c.arc(3.2, -4, 1.4, 0.2, Math.PI - 0.2); c.stroke(); },
  hall(c) { c.beginPath(); c.moveTo(-5.2, -2); c.lineTo(0, -5); c.lineTo(5.2, -2); c.fill(); for (const x of [-4, -1.3, 1.4, 4]) c.fillRect(x - 0.65, -1.4, 1.3, 4.6); c.fillRect(-5, 3.6, 10, 1.3); },
  well(c, back) { c.fillRect(-3.6, 0.4, 7.2, 4.4); c.fillRect(-4.2, -4.6, 0.9, 6); c.fillRect(3.3, -4.6, 0.9, 6); c.fillRect(-4.6, -5, 9.2, 1); c.fillRect(-0.3, -4, 0.6, 2.4); c.fillRect(-1.3, -2, 2.6, 2); c.fillStyle = back; c.fillRect(-3.4, 2.2, 6.8, 0.7); },
  tent(c, back) { c.beginPath(); c.moveTo(-5.2, 4.4); c.lineTo(0, -4.6); c.lineTo(5.2, 4.4); c.fill(); c.fillStyle = back; c.beginPath(); c.moveTo(-1.6, 4.4); c.lineTo(0, 0); c.lineTo(1.6, 4.4); c.fill(); },
  rest(c) { c.beginPath(); c.moveTo(-5, -0.4); c.lineTo(0, -4.8); c.lineTo(5, -0.4); c.fill(); c.fillRect(-3.4, -0.4, 6.8, 4.6); },
});

// ---------------------------------------------------------------- what a sign says
export const TONE = { story: '#c98a1c', work: '#2f6fc0', shops: '#2f8048', finds: '#8a5a22', travel: '#1c7178', place: '#5a4632' };
export const SHOW = ['story', 'work', 'shops', 'finds', 'travel'];          // (and 'names')
const OF = { giver: 'story', person: 'story', story_place: 'story', side: 'work', event: 'work', event_red: 'work', job: 'work', work: 'work', post: 'work', suta: 'work', crime: 'work', shop: 'shops', market: 'shops', smith: 'shops', stable: 'shops', gamble: 'shops', temple: 'shops', inn: 'shops',
  rumour: 'finds', view: 'finds', viewpoint: 'finds', landmark: 'finds', activity: 'finds', tirtha: 'finds', ferry: 'travel', relay: 'travel', gate: 'travel', horse: 'travel', elephant: 'travel' };
export const showOf = (b) => b.show || OF[b.kind] || null;          // (null: always on the map: foes, the watch, friends)
// the places of the plan: a picture of their own, not a point in a ring
const POI = { raja_nivesana: 'palace', sabha_hall: 'hall', school_of_arms: 'swords', arena: 'arena', arena_road: 'wheel', hastina_steps: 'steps', hastina_ferry: 'boat', hastina_shmashana: 'flame', indra_pole_ground: 'flag', great_banyan_kuru: 'tree', lac_house: 'rest', tunnel_mouth: 'cave', pashupati_festival: 'drum', hindon_ford: 'boat', govardhana: 'peak' };
const PLACE_PIC = { tirtha: 'steps', ferry: 'boat', landmark: 'flag', activity: 'drum', story_place: 'hall', viewpoint: 'eye' };
const BLIP_PIC = { suta: 'tale', post: 'board', view: 'eye', event_red: 'bang', person: 'person', stable: 'horse', gate: 'gate', relay: 'horse', stir: 'person', guard: 'swords', enemy: 'swords' };
export function dress(b) {
  if (b.pic) return b; const pic = POI[b.id] || PLACE_PIC[b.kind] || BLIP_PIC[b.kind]; if (pic) b.pic = pic;
  const s = showOf(b); if (PLACE_PIC[b.kind]) { if (!b.color) b.color = b.kind === 'ferry' ? TONE.travel : TONE.place; }
  else if (b.kind === 'event_red') b.color = '#c0392b'; else if (b.kind === 'enemy' || b.kind === 'guard') b.color = '#a8321f'; else if (!b.color && s && b.kind !== 'event') b.color = TONE[s];
  if (b.kind === 'giver' && b.color === '#ffffff') b.color = TONE.story;          // (white was only the ground of a letter)
  return b;
}
export function drawMapSign(ctx, b, x, y, r, n = 0) {
  drawSign(ctx, dress(b), x, y, (r * 2) / SIGN_PX, {});
  if (n > 1) { const X = x + r * 0.78, Y = y - r * 0.78, q = n > 9 ? 9.5 : 8.5; ctx.save(); ctx.beginPath(); ctx.arc(X, Y, q, 0, Math.PI * 2); ctx.fillStyle = '#2a1a10'; ctx.fill(); ctx.strokeStyle = '#fbf1d8'; ctx.lineWidth = 1.4; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(n), X, Y + 0.5); ctx.restore(); }
}
export const pictureName = (b) => pictureOf(dress(b));
export function signCanvas(b, px = 30) {
  const c = document.createElement('canvas'), d = Math.min(4, window.devicePixelRatio || 1); c.width = c.height = Math.round(px * d); c.className = 'ui-icon'; c.style.width = c.style.height = px + 'px';
  const x = c.getContext('2d'); x.scale(d, d); drawMapSign(x, { ...b }, px / 2, px / 2, px / 2 - 1); return c;
}

// ---------------------------------------------------------------- the grouping
const RANK = { witness: 0, watchpost: 0, crime: 0, giver: 1, objective: 1, event: 2, event_red: 2, side: 3, person: 4, shop: 5, market: 5, smith: 5, stable: 5, gamble: 5, temple: 5, inn: 5, suta: 6, post: 6, elephant: 6, horse: 6, activity: 7, ferry: 7, tirtha: 7, story_place: 7, landmark: 7, viewpoint: 7, view: 8 };
const rank = (b) => b.rank ?? RANK[b.kind] ?? 6;
// list: [{ b, x, y }] in px; fixed: [{ x, y, r }] what is never covered (the hero, the goal, the mark, the next story)
// -> [{ x, y (where it stands), tx, ty (where it is), b, all: [...] }]: two of them are never nearer than gap
// The dearest sign keeps its place; one nearer to it than gap goes into its group.  One that would touch a fixed sign moves a step aside.
const ASIDE = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]];
export function groupSigns(list, fixed, gap) {
  const out = [], order = list.slice().sort((a, b) => rank(a.b) - rank(b.b) || (String(a.b.id || '') < String(b.b.id || '') ? -1 : 1));
  const clear = (x, y) => fixed.every((f) => Math.hypot(f.x - x, f.y - y) >= f.r + gap / 2) && out.every((g) => Math.hypot(g.x - x, g.y - y) >= gap);
  for (const q of order) {
    let near = null, least = gap; for (const g of out) { const d = Math.min(Math.hypot(g.tx - q.x, g.ty - q.y), Math.hypot(g.x - q.x, g.y - q.y)); if (d < least) { least = d; near = g; } }
    if (near) { near.all.push(q); continue; }
    let at = clear(q.x, q.y) ? [q.x, q.y] : null;
    for (const k of [1, 1.45, 2]) { if (at) break; for (const [dx, dy] of ASIDE) if (clear(q.x + dx * gap * k, q.y + dy * gap * k)) { at = [q.x + dx * gap * k, q.y + dy * gap * k]; break; } }
    if (at) { out.push({ x: at[0], y: at[1], tx: q.x, ty: q.y, b: q.b, all: [q] }); continue; }
    let g = null, bd = 1e9; for (const o of out) { const d = Math.hypot(o.x - q.x, o.y - q.y); if (d < bd) { bd = d; g = o; } } if (g) g.all.push(q);          // (no room at all: into the nearest group)
  }
  return out;
}
