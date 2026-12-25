// One picture of a flame for the whole game: the fire of the opening, the camp fires, lamps and torches of the missions.
import * as THREE from 'three';

// a fire of cloth and wood: tongues that narrow upwards and lean on each other, pale at the heart, dark red at the edges
// (painted dot by dot, once; the shapes drawn before were wider than their picture, so the fire was a glowing box)
let flameTex = null;
export function flameTexture() {
  if (flameTex) return flameTex;
  const W = 64, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), d = im.data;
  // [foot x (-1..1), half width at the foot, how high (0..1), lean, strength, phase]
  const T = [[0, 0.3, 0.97, 0.1, 1, 0], [-0.3, 0.2, 0.66, -0.14, 0.85, 1.7], [0.3, 0.2, 0.74, 0.16, 0.85, 3.1], [-0.52, 0.13, 0.36, -0.06, 0.7, 4.4], [0.52, 0.13, 0.42, 0.05, 0.7, 5.2], [0.1, 0.17, 0.5, -0.05, 0.9, 2.3]];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W * 2 - 1, v = 1 - (j + 0.5) / H; let a = 0;
    for (const [fx, w, h, lean, k, ph] of T) {
      const t = v / h; if (t >= 1) continue;
      const cx = fx * (1 - t * 0.55) + lean * t * t + 0.05 * Math.sin(t * 7 + ph) * t, wt = w * Math.pow(1 - t, 0.75) * (1 + 0.35 * Math.sin(Math.min(1, t * 3) * Math.PI)) + 0.006;
      const q = (u - cx) / wt; a += k * Math.exp(-q * q * 1.4) * Math.pow(1 - t, 0.45);
    }
    a *= Math.min(1, v / (0.05 + 0.22 * u * u)) * Math.min(1, (1 - Math.abs(u)) / 0.12);           // the foot and the sides fade out
    const g = Math.min(1, a * 0.72), o = (j * W + i) * 4;
    d[o] = 255 * Math.min(1, g * 2.1); d[o + 1] = 255 * Math.pow(g, 1.45) * 0.86; d[o + 2] = 255 * Math.pow(g, 3.4) * 0.5; d[o + 3] = 255 * Math.min(1, g * 1.5);
  }
  x.putImageData(im, 0, 0); flameTex = new THREE.CanvasTexture(c); flameTex.colorSpace = THREE.SRGBColorSpace; return flameTex;
}

// a flame that stands on a thing: h metres high, its foot at the sprite's place.  Not added to the light behind it (as the
// great fire of the opening is, at night): on sunlit ground that would be a pale sheet.  It licks up and down by itself.
// so near to the camera a flame fades away and lets see what is behind it: gone at x metres, whole at y.  In a scene from further off
// (game.js): a camera beside the great camp fire saw the speakers through its flames
export const FLAME_NEAR = { play: [0.5, 1.5], scene: [2, 4.5] }, flameNear = { value: new THREE.Vector2(...FLAME_NEAR.play) };
const nearFades = (s) => {
  s.uniforms.uFlameNear = flameNear;
  s.vertexShader = s.vertexShader.replace('void main() {', 'uniform vec2 uFlameNear; varying float vFlameNear;\nvoid main() {').replace('gl_Position = projectionMatrix * mvPosition;', 'gl_Position = projectionMatrix * mvPosition; vFlameNear = smoothstep(uFlameNear.x, uFlameNear.y, -mvPosition.z);');
  s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vFlameNear;\nvoid main() {').replace('#include <opaque_fragment>', 'diffuseColor.a *= vFlameNear;\n#include <opaque_fragment>');
};
const mats = [null, null];
export function makeFlame(h, wide = 0.62) {
  const k = Math.random() < 0.5 ? 0 : 1;
  const m = mats[k] || (mats[k] = new THREE.SpriteMaterial({ map: flameTexture(), transparent: true, depthWrite: false, name: 'flame' })); m.onBeforeCompile = nearFades;
  const s = new THREE.Sprite(m), ph = Math.random() * 9, w = h * wide * 1.25; s.center.set(0.5, 0.03); s.scale.set(w, h * 1.25, 1); s.name = 'flame';
  s.onBeforeRender = () => { const t = performance.now() / 1000 + ph; s.scale.set(w * (1 + 0.07 * Math.sin(t * 9.1)), h * 1.25 * (1 + 0.1 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 17.7)), 1); };
  return s;
}
