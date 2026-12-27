// The kinds of radar blips (the mini-map, src/ui/radar.js, and the pause map, src/ui/map.js): one table, so a new kind
// of place (a shop, a side job, a dice house) shows by adding one line here or calling registerBlipKind() from the
// code that sets the blip:  g.hud.setBlip(id, { pos: { x: km_x, y: km_y }, kind: 'shop' }).
//   color   the disc's colour (b.color on a blip overrides it; 'red' / 'blue' are the event colours)
//   shape   circle | square (a letter on it) | dot (small, no outline: people) | pin (the way mark) | disc (a glyph on it)
//   glyph   for disc: pot | anvil | wheel | dice | flame | roof | bang | cart | leaf
//   size    radius in mini-map pixels (the canvas is 360 px)
//   edge    shown on the rim with an arrow when farther than the mini-map shows (else hidden out there)
//   route   the GPS goes to the blip of the lowest number when there is no way mark (objective first)
//   label   the legend's words, English and Hindi
import { access } from './access.js';

export const BLIP_KINDS = {
  waypoint: { shape: 'pin', color: '#ffffff', size: 11, edge: true, route: 0, label: { en: 'Mark', hi: 'चिह्न' } },
  objective: { shape: 'circle', color: '#ffd640', size: 11, edge: true, route: 1, label: { en: 'Objective', hi: 'लक्ष्य' } },
  area: { shape: 'circle', color: '#ffd640', size: 11, edge: true, route: 2, label: { en: 'Objective', hi: 'लक्ष्य' } },
  npc: { shape: 'circle', color: '#4fa3ff', size: 10, edge: true, route: 3, label: { en: 'Person', hi: 'व्यक्ति' } },
  giver: { shape: 'square', color: '#e3a72f', ink: '#1b140d', letter: '!', size: 15, edge: true, label: { en: 'Story', hi: 'कथा' } },
  side: { shape: 'square', color: '#4f8fe0', ink: '#ffffff', letter: '?', size: 12, edge: true, label: { en: 'Side work', hi: 'अन्य काम' } },
  event: { shape: 'circle', color: '#4fa3ff', letter: '!', size: 12, edge: true, pulse: true, label: { en: 'Chance meeting', hi: 'अचानक भेंट' } },
  enemy: { shape: 'dot', color: '#e04a2f', size: 6.5, label: { en: 'Foe', hi: 'शत्रु' } },
  guard: { shape: 'dot', color: '#e04a2f', ring: '#f39c1f', size: 7, label: { en: 'Guard', hi: 'प्रहरी' } },
  shop: { shape: 'disc', color: '#3f9a55', glyph: 'pot', size: 11, label: { en: 'Trader', hi: 'व्यापारी' } },
  market: { shape: 'disc', color: '#3f9a55', glyph: 'pot', size: 11, label: { en: 'Market', hi: 'हाट' } },
  smith: { shape: 'disc', color: '#7a6a5a', glyph: 'anvil', size: 11, label: { en: 'Smith', hi: 'लोहार' } },
  stable: { shape: 'disc', color: '#9b6a3a', glyph: 'wheel', size: 11, label: { en: 'Stable', hi: 'अश्वशाला' } },
  job: { shape: 'disc', color: '#4f8fe0', glyph: 'cart', size: 11, edge: false, label: { en: 'Work', hi: 'काम' } },
  work: { shape: 'disc', color: '#4f8fe0', glyph: 'cart', size: 11, label: { en: 'Work', hi: 'काम' } },
  gamble: { shape: 'disc', color: '#8e4fb0', glyph: 'dice', size: 11, label: { en: 'Dice hall', hi: 'द्यूतशाला' } },
  temple: { shape: 'disc', color: '#d07a2a', glyph: 'flame', size: 11, label: { en: 'Shrine', hi: 'देवस्थान' } },
  inn: { shape: 'disc', color: '#8a6a40', glyph: 'roof', size: 11, label: { en: 'Rest house', hi: 'धर्मशाला' } },
  crime: { shape: 'disc', color: '#c0392b', glyph: 'bang', size: 11, edge: true, label: { en: 'Trouble', hi: 'उपद्रव' } },
  // a rumour (doc 18 CU1): a rough ink circle on the land (drawRumourArea), the place found by looking; never a route
  rumour: { shape: 'ring', color: '#3a2614', size: 10, edge: true, label: { en: 'Rumour', hi: 'अफ़वाह' } },
};
// the same disc colour for blips that carry their own kind name not known here
const FALLBACK = { shape: 'circle', color: '#c9b48a', size: 8 };
export function registerBlipKind(kind, spec) { BLIP_KINDS[kind] = { ...FALLBACK, ...spec }; }
export function blipSpec(kind) { return BLIP_KINDS[kind] || FALLBACK; }
// the legend's words
export function kindLabel(kind, lang) { const s = BLIP_KINDS[kind]; return s && s.label ? (s.label[lang] || s.label.en) : kind; }
export const RADAR_WORDS = {
  route: { en: 'Route', hi: 'मार्ग' },
  search: { en: 'Guards search here', hi: 'प्रहरी यहाँ खोजते हैं' },
};

const DARK = '#1b140d';
// Settings > Colour-safe marks (doc 18 HUD8, access.js): the kinds that differed by colour alone get a shape of their
// own, in colours safe for red-green colour blindness (the Okabe-Ito set): the objective a diamond, a person a
// triangle, a chance meeting a diamond with "!", a foe and the watch a cross
const SAFE = {
  objective: { shape: 'diamond', color: '#f0e442' }, area: { shape: 'diamond', color: '#f0e442' },
  npc: { shape: 'tri', color: '#56b4e9' }, event: { shape: 'diamond', color: '#56b4e9' },
  enemy: { shape: 'cross', color: '#d55e00' }, guard: { shape: 'cross', color: '#d55e00', ring: '#f0e442' },
  giver: { color: '#e69f00' }, side: { color: '#0072b2' },
};
const glyphs = {
  pot(c) { c.beginPath(); c.ellipse(0, 1.5, 4.6, 4, 0, 0, Math.PI * 2); c.fill(); c.fillRect(-2, -5.5, 4, 3.5); c.fillRect(-3.2, -6, 6.4, 1.4); },
  anvil(c) { c.fillRect(-5, -3, 10, 2.6); c.beginPath(); c.moveTo(-5, -3); c.lineTo(-7.5, -3); c.lineTo(-5, -0.4); c.fill(); c.fillRect(-2, -0.5, 4, 3); c.fillRect(-4, 2.5, 8, 2); },
  wheel(c) { c.lineWidth = 1.6; c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.stroke(); for (let k = 0; k < 4; k++) { c.beginPath(); const a = k * Math.PI / 4; c.moveTo(Math.cos(a) * 5, Math.sin(a) * 5); c.lineTo(-Math.cos(a) * 5, -Math.sin(a) * 5); c.stroke(); } },
  dice(c) { c.fillRect(-4.5, -4.5, 9, 9); c.fillStyle = DARK; for (const [x, y] of [[-2, -2], [2, 2], [0, 0]]) { c.beginPath(); c.arc(x, y, 1, 0, Math.PI * 2); c.fill(); } },
  flame(c) { c.beginPath(); c.moveTo(0, -6.5); c.bezierCurveTo(4.5, -2, 4.5, 5, 0, 5.5); c.bezierCurveTo(-4.5, 5, -4.5, -2, 0, -6.5); c.fill(); },
  roof(c) { c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, -5.5); c.lineTo(6, 0); c.closePath(); c.fill(); c.fillRect(-4, 0, 8, 5); },
  cart(c) { c.fillRect(-5.5, -3, 11, 3.5); c.lineWidth = 1.4; c.beginPath(); c.arc(-2.5, 3, 2, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(3, 3, 2, 0, Math.PI * 2); c.stroke(); },
  leaf(c) { c.fillRect(-0.8, -6, 1.6, 12); c.beginPath(); c.ellipse(-2.6, -1, 2.2, 4.6, 0.35, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(2.6, -1, 2.2, 4.6, -0.35, 0, Math.PI * 2); c.fill(); },
  bang(c) { c.fillRect(-1.2, -6, 2.4, 7.5); c.beginPath(); c.arc(0, 4.3, 1.5, 0, Math.PI * 2); c.fill(); },
};
// one blip, upright, centred at x, y (pixels); s scales the table's size
export function drawBlip(ctx, kind, x, y, s = 1, b = {}, now = 0) {
  const safe = access.marks && SAFE[kind];
  const spec = safe ? { ...blipSpec(kind), ...safe } : blipSpec(kind);
  let col = safe && (b.color === 'red' || b.color === 'blue' || !b.color) ? spec.color : b.color === 'red' ? '#e04a2f' : b.color === 'blue' ? '#4fa3ff' : (b.color && b.color[0] === '#' ? b.color : spec.color);
  let r = spec.size * s; if (spec.pulse && !access.calm) r *= 1 + 0.22 * Math.sin(now / 160);
  ctx.save(); ctx.translate(x, y);
  ctx.lineWidth = 3.5 * s; ctx.strokeStyle = DARK; ctx.lineJoin = 'round';
  switch (b.shape || spec.shape) {      // (b.shape: a story mission in its hero's shape, heroes.js)
    case 'pin':
      ctx.scale(r / 10, r / 10); ctx.translate(0, -6); ctx.fillStyle = col; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-3, 3, -8, -1, -8, -5); ctx.arc(0, -5, 8, Math.PI, 0); ctx.bezierCurveTo(8, -1, 3, 3, 0, 10); ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.fillStyle = DARK; ctx.beginPath(); ctx.arc(0, -5, 3, 0, Math.PI * 2); ctx.fill(); break;
    case 'square':
      ctx.fillStyle = col; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.strokeRect(-r, -r, 2 * r, 2 * r);
      ctx.fillStyle = spec.ink || '#fff'; ctx.font = `bold ${Math.round(r * 1.35)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.letter || spec.letter || '?', 0, 1); break;
    case 'ring':
      // a small ink ring with a question mark (the rumour on the rim, in the legend); solid ink once the place is seen
      ctx.fillStyle = b.seen ? '#3a2614' : 'rgba(240,226,190,0.92)'; ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 2.5 * s;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = b.seen ? '#f4ead6' : '#3a2614'; ctx.font = `italic bold ${Math.round(r * 1.4)}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 1); break;
    case 'dot':
      if (spec.ring) { ctx.fillStyle = spec.ring; ctx.beginPath(); ctx.arc(0, 0, r + 2.5 * s, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); break;
    case 'diamond':
      ctx.fillStyle = col; ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); ctx.stroke(); ctx.fill(); ctx.rotate(-Math.PI / 4);
      if (spec.letter) { ctx.fillStyle = DARK; ctx.font = `bold ${Math.round(r * 1.2)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((b.shape && b.letter) || spec.letter, 0, 1); }
      break;
    case 'tri':
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -r * 1.1); ctx.lineTo(r * 1.05, r * 0.8); ctx.lineTo(-r * 1.05, r * 0.8); ctx.closePath(); ctx.stroke(); ctx.fill(); break;
    case 'cross': {
      // a thick X: dark under, the colour over (a ring round it for the watch)
      if (spec.ring) { ctx.fillStyle = spec.ring; ctx.beginPath(); ctx.arc(0, 0, r + 3.5 * s, 0, Math.PI * 2); ctx.fill(); }
      const k = r * 1.05; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-k, -k); ctx.lineTo(k, k); ctx.moveTo(k, -k); ctx.lineTo(-k, k);
      ctx.lineWidth = 6.5 * s; ctx.strokeStyle = DARK; ctx.stroke(); ctx.lineWidth = 3.6 * s; ctx.strokeStyle = col; ctx.stroke(); break;
    }
    case 'disc':
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
      ctx.fillStyle = '#f8f0dc'; ctx.strokeStyle = '#f8f0dc'; ctx.scale(r / 11, r / 11);
      (glyphs[spec.glyph] || glyphs.bang)(ctx); break;
    default:
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); ctx.fill();
      if (spec.letter) { ctx.fillStyle = b.shape ? DARK : '#fff'; ctx.font = `bold ${Math.round(r * 1.3)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText((b.shape && b.letter) || spec.letter, 0, 1); }
  }
  ctx.restore();
}

// a rumour's rough circle, hand-drawn (doc 18 CU1): a wobbly double ink line and a light wash, its note above it; the
// circle is in metres on the land (px: its radius on screen).  x, y: the circle's middle on screen.
export function drawRumourArea(ctx, x, y, px, note, seed = 0, fontPx = 13, lw = 3) {
  ctx.save();
  ctx.translate(x, y);
  const loop = (k, jit) => {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2 + k * 0.2; const w = 1 + 0.045 * Math.sin(a * 3 + seed) + 0.03 * Math.sin(a * 7 + seed * 2.3) + jit;
      const px2 = Math.cos(a) * px * w, py2 = Math.sin(a) * px * w; if (i) ctx.lineTo(px2, py2); else ctx.moveTo(px2, py2);
    }
  };
  ctx.fillStyle = 'rgba(90,58,24,0.24)'; loop(0, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(244,234,214,0.55)'; ctx.lineWidth = lw + 3; ctx.setLineDash([]); loop(0, 0); ctx.stroke();      // a pale edge so the ink reads on any ground
  ctx.strokeStyle = 'rgba(52,32,14,0.95)'; ctx.lineWidth = lw; loop(0, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(52,32,14,0.5)'; ctx.lineWidth = Math.max(1, lw * 0.5); ctx.setLineDash([px / 6, px / 14]); loop(1.7, 0.04); ctx.stroke(); ctx.setLineDash([]);
  if (px > 26) {
    ctx.font = `italic 600 ${fontPx}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    const ty = -px * 0.42; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(244,234,214,0.9)'; ctx.strokeText('?', 0, ty + fontPx * 0.9); ctx.fillStyle = '#3a2614'; ctx.fillText('?', 0, ty + fontPx * 0.9);
    if (note) { ctx.strokeText(note, 0, -px - 4); ctx.fillText(note, 0, -px - 4); }
  }
  ctx.restore();
}
