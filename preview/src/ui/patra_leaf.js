// The Patra as a real object (doc 18 HUD7): the palm leaf the runner brought, in the hero's hands and on the screen.
//   In the world: while the Patra is open and he stands on his feet, he lifts a palm leaf in both hands before his
//   chest and bends his head a little over it.  One thin bent strip (one draw call) with a small drawn texture
//   (fibres, two string holes, lines of ink, a border); made on the first open, then only shown and hidden.  While a
//   letter is read on a phone, time slows (half speed, not stopped: the world goes on around him).
//   On the screen: the letter itself is a leaf (a CSS strip: fibres, holes with the string, a border of Brahmi-like
//   marks), the words in a plain readable font, short; it lifts into view.  No images, no fonts to load.
import * as THREE from 'three';
import { scalePose } from '../game/player/body.js';

const arm = (u, f, w = 1) => [...u, ...f, w];
// both hands before the chest, the leaf between them; the head and shoulders bent a little over it
export const READ_POSE = { armR: arm([0.22, -0.82, 0.5], [-0.32, 0.42, 0.85]), armL: arm([-0.22, -0.82, 0.5], [0.32, 0.42, 0.85]), spine: [0, 0.16, 0] };
const LEAF_AT = [0.0, 1.16, 0.38];          // in the hero's own frame (+z forward), between the hands (its ends show past his
                                             // shoulders from the camera behind him)
const LEAF_TILT = -1.05;                     // its face turned up toward his eyes

function leafTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 48; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 48); g.addColorStop(0, '#e4cd8e'); g.addColorStop(0.5, '#d2b56f'); g.addColorStop(1, '#c4a35c');
  x.fillStyle = g; x.fillRect(0, 0, 256, 48);
  x.strokeStyle = 'rgba(120,85,30,0.35)'; x.lineWidth = 1;
  for (let y = 3; y < 48; y += 4) { x.beginPath(); x.moveTo(0, y + 0.5); x.lineTo(256, y + 0.5); x.stroke(); }         // the fibres
  x.strokeStyle = '#7a4f1c'; x.lineWidth = 2; x.strokeRect(6, 5, 244, 38);                                              // the border
  x.fillStyle = '#3a240c';
  for (let r = 0; r < 4; r++) for (let i = 0; i < 26; i++) { if ((i * 7 + r * 3) % 11 === 0) continue; x.fillRect(40 + i * 7, 12 + r * 7, 4 + ((i + r) % 3), 2); }   // the ink
  for (const hx of [24, 232]) { x.beginPath(); x.arc(hx, 24, 4, 0, Math.PI * 2); x.fillStyle = '#2a1a08'; x.fill(); }   // the string holes
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return t;
}
function leafMesh() {
  const geo = new THREE.PlaneGeometry(0.54, 0.085, 6, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.27; p.setZ(i, -0.025 * u * u); }      // the leaf curls at its ends
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: leafTexture(), side: THREE.DoubleSide }));
  m.name = 'patra_leaf'; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false;
  m.position.set(...LEAF_AT); m.rotation.set(LEAF_TILT, 0, 0);
  return m;
}

export class PatraLeaf {
  constructor(h) { this.h = h; this.mesh = null; this.on = false; this.k = 0; this.hidHand = null; this.mobile = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/.test(navigator.userAgent); }
  // can he hold it now: on his feet, nothing in his arms, not in the water or a deed
  can() { const h = this.h; return !!(h.patra.open && h.hero && h.hero.obj && !h.mount.riding && !h.mount.driving && !h.moves.swim && !h.moves.air && !h.carry.held && !h.acts.busy); }
  // once a frame from hero.poseHero: the pose to add (eased in and out), or null
  pose(dt) {
    const want = this.can();
    this.k = Math.max(0, Math.min(1, this.k + (want ? dt : -dt) / 0.25));
    const show = want && this.k > 0.4;
    if (show !== this.on) this.set(show);
    return this.k > 0 ? (this.k >= 1 ? READ_POSE : scalePose(READ_POSE, ease(this.k))) : null;
  }
  set(on) {
    const h = this.h; this.on = on;
    if (on && !this.mesh) this.mesh = leafMesh();
    if (on && this.mesh.parent !== h.hero.obj) h.hero.obj.add(this.mesh);
    if (this.mesh) this.mesh.visible = on;
    // a drawn blade in his right hand is put out of sight while both hands hold the leaf
    const hand = h.weapons.handMesh && h.weapons.handMesh();
    if (on && hand && hand.visible) { hand.visible = false; this.hidHand = hand; }
    if (!on && this.hidHand) { this.hidHand.visible = true; this.hidHand = null; }
  }
  // the world's time while a letter is read: half speed on a phone
  timeScale() { return this.mobile && this.h.patra.open && this.h.patra.reading ? 0.5 : 1; }
  state() { return { held: this.on, k: Math.round(this.k * 100) / 100, mesh: !!this.mesh, inScene: !!(this.mesh && this.mesh.parent), slow: this.timeScale() }; }
}
const ease = (x) => x * x * (3 - 2 * x);

// ---------------------------------------------------------------- the leaf on the screen (patra.js reading view)
// a border of Brahmi-like marks (strokes in the spirit of the old script: + ⊥ ∪ ⊃ ○ ∧, not real words)
const MARKS = 'M3 2v8M0 6h6 M10 10h6M13 2v8 M20 2v5a3 3 0 0 0 6 0V2 M30 2h4a4 4 0 0 1 0 8h-4 M42 6m-3.5 0a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0 M50 10l3-8 3 8 M60 2v8h5';
const BORDER = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='70' height='12' viewBox='0 0 70 12'><path d='${MARKS}' fill='none' stroke='#7a4f1c' stroke-width='1.3' stroke-linecap='round'/></svg>`)}")`;
export const LEAF_CSS = `
.pt-leaf { position: relative; margin: 4px 0 8px; padding: 22px 40px 21px 40px; border-radius: 22px / 50%; color: #2b1a08; overflow: hidden;
  font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif;
  background: repeating-linear-gradient(180deg, rgba(120,85,30,0) 0 3px, rgba(120,85,30,0.13) 3px 4px), linear-gradient(180deg, #ead59a 0%, #dcc07d 46%, #cfb06a 54%, #e0c988 100%);
  box-shadow: inset 0 0 0 1px rgba(90,60,20,0.55), inset 0 0 22px rgba(120,80,20,0.35), 0 4px 14px rgba(0,0,0,0.45); transform-origin: 50% 100%; }
.pt-leaf.lift { animation: ptlift 0.28s ease-out; }
@keyframes ptlift { from { transform: translateY(18px) rotate(-1.5deg) scale(0.96); opacity: 0; } }
.pt-leaf .lf-b { position: absolute; left: 30px; right: 30px; height: 12px; background: ${BORDER} repeat-x center / auto 10px; opacity: 0.75; }
.pt-leaf .lf-b.t { top: 4px; } .pt-leaf .lf-b.b { bottom: 4px; }
.pt-leaf .lf-h { position: absolute; top: 50%; width: 9px; height: 9px; margin-top: -4.5px; border-radius: 50%; background: #3a2a14; box-shadow: inset 0 1px 2px #000; }
.pt-leaf .lf-h.l { left: 16px; } .pt-leaf .lf-h.r { right: 16px; }
.pt-leaf .lf-s { position: absolute; left: 0; top: 50%; width: 21px; height: 2px; margin-top: -1px; background: #8a2a1a; }
.pt-leaf::before, .pt-leaf::after { content: none; }
.pt-leaf small { display: block; font: 12px/1.3 system-ui, sans-serif; color: #6b4a1e; margin-bottom: 3px; }
.pt-leaf h3 { margin: 0 0 4px; font: 700 16px/1.3 system-ui, sans-serif; color: #241405; }
.pt-leaf p { margin: 0; }
#hero-ui.hi .pt-leaf, #hero-ui.hi .pt-leaf h3 { font-family: "Noto Sans Devanagari", "Mangal", system-ui, sans-serif; }
@media (max-height: 420px) { .pt-leaf { padding: 19px 34px 18px 34px; font-size: 14px; } .pt-leaf h3 { font-size: 15px; } .pt-leaf .lf-h.l { left: 12px; } .pt-leaf .lf-h.r { right: 12px; } }
`;
export function leafHtml({ from, subject, body, lift }) {
  return `<div class="pt-leaf${lift ? ' lift' : ''}" data-pt="leaf"><i class="lf-b t"></i><i class="lf-s"></i><i class="lf-h l"></i><i class="lf-h r"></i>` +
    `<small>${from}</small><h3>${subject}</h3><p>${body}</p><i class="lf-b b"></i></div>`;
}
