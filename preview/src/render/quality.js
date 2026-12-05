// Quality tiers of the preview renderer.
//
//   high    real use on a computer with a GPU: 3 shadow cascades, ambient occlusion, bloom, SMAA, depth of field in
//           cutscenes, dense grass, dust in the air
//   medium  laptops: 2 smaller cascades, half-resolution AO, bloom, SMAA, less grass
//   low     slow computers and software WebGL (the CI tests run in SwiftShader): one shadow cascade drawn every other
//           frame, no AO, no bloom, no AA; it keeps the sky, haze, tone mapping and colour grade, so screenshots still
//           have the same colours
//   phone   phones and the Android app: no image chain at all (the picture is drawn straight to the screen; haze, tone
//           mapping, the colour grade and the vignette are done in the materials' own shaders), about 1100 px across
//           (lower while frames are slow), one small sun shadow map round the hero drawn every other frame, a short
//           view (haze closes it at about 520 m; far tiles, trees and houses beyond are not drawn), simple far trees,
//           little grass, people off screen not drawn and far ones animated less often, 30 frames a second at most
//
// ?q=phone|low|medium|high picks one; without it (or ?q=auto) the page starts at high (phone on phones and tablets,
// low with software WebGL) and steps down while the frame rate stays under 24 FPS; the phone tier steps up to low
// only when the phone is clearly fast (60 frames a second without the 30 cap), and never again once it came back.
export const TIERS = {
  phone: {
    name: 'phone', phone: true, pixelRatio: 1.5, targetWidth: 1120, minScale: 0.72, fpsCap: 30, cascades: 0, sunShadow: { map: 1024, box: 26, every: 2 },
    shadowMap: 1024, shadowFar: 0, ao: false, aoHalf: true, bloom: false, smaa: false, dof: false,
    grass: { radius: 13, cell: 1.5 }, motes: 50, footDust: true, nearTrees: 46, nearProps: 70, nearAnimals: 5,
    viewDist: 520,
  },
  low: {
    name: 'low', pixelRatio: 1, cascades: 1, shadowMap: 1024, shadowFar: 70, shadowEvery: 2, ao: false, aoHalf: true, bloom: false, smaa: false,
    dof: false, grass: { radius: 18, cell: 1.4 }, motes: 0, footDust: true, nearTrees: 60, nearProps: 60, nearAnimals: 8,
  },
  medium: {
    name: 'medium', pixelRatio: 1.25, cascades: 2, shadowMap: 1024, shadowFar: 140, ao: true, aoHalf: true, bloom: true, smaa: true,
    dof: true, grass: { radius: 30, cell: 0.95 }, motes: 220, footDust: true, nearTrees: 90, nearProps: 90, nearAnimals: 16,
  },
  high: {
    name: 'high', pixelRatio: 2, cascades: 3, shadowMap: 2048, shadowFar: 260, ao: true, aoHalf: false, bloom: true, smaa: true,
    dof: true, grass: { radius: 42, cell: 0.72 }, motes: 420, footDust: true, nearTrees: 110, nearProps: 120, nearAnimals: 28,
  },
};
const ORDER = ['phone', 'low', 'medium', 'high'];

// What the loaders read when a model comes in (set once by main.js before anything loads): `phone` makes the
// lighter versions (simple far trees, standard instead of physical cloth, ground and town in pieces that can be left
// out, people culled and animated less often).  A later change of tier keeps what was loaded; the pieces are shown or
// hidden by the tier (world.js setPhone).
export const RQ = { phone: false, aniso: 8 };

export const isPhoneAgent = () => /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent || '') ||
  (/Macintosh/.test(navigator.userAgent || '') && navigator.maxTouchPoints > 1);     // iPadOS reports a Mac
export const isSoftwareGl = (name) => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name || '');

export function rendererName(renderer) {
  try {
    const gl = renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch { return ''; }
}

// The GPU's name before the page's own WebGL context is made (it decides on anti-aliasing): a throw-away context.
export function probeGpu() {
  try {
    const c = document.createElement('canvas'); const gl = c.getContext('webgl2') || c.getContext('webgl'); if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return name;
  } catch { return ''; }
}

// The tier to start with: { tier, auto, why }
export function pickTier(renderer, params) {
  const q = (params.get('q') || 'auto').toLowerCase();
  if (TIERS[q]) return { tier: q, auto: false, why: 'url' };
  const gpu = rendererName(renderer);
  // phones first: a phone with software graphics (the Android emulator of the CI) gets the lightest tier too
  if (isPhoneAgent()) return { tier: 'phone', auto: true, why: 'phone: ' + gpu };
  if (isSoftwareGl(gpu)) return { tier: 'low', auto: true, why: 'software WebGL: ' + gpu };
  return { tier: 'high', auto: true, why: 'GPU: ' + gpu };
}

// Watches the frame rate and asks for a lower tier while it stays low (auto mode only).  It does not step back up,
// so it does not flip between two tiers, with one exception: the phone tier asks for low once when a probe without the
// 30 frames cap (probe(): a few seconds after play starts) shows the phone keeps 57+ frames a second; if low then comes
// back down, it stays at phone.
export class FpsGovernor {
  constructor(onChange) { this.onChange = onChange; this.reset(); this.cameDown = new Set(); this.probe = null; this.probed = false; }
  reset() { this.t = 0; this.frames = 0; this.cool = 3; this.playT = 0; }
  // dt: seconds of this frame (between frames really drawn); tier: the current tier name
  update(dt, tier) {
    if (dt > 1) return;                           // a hitch (tab in the background, shader compile): not a frame rate
    this.t += dt; this.frames++; this.playT += dt;
    if (this.probe) {                             // the phone's probe without the cap
      const p = this.probe; p.t += dt; p.n++;
      if (p.t >= 3) {
        const fps = p.n / p.t; this.probe = null; this.probeFps = fps;
        if (fps >= 57 && tier === 'phone' && !this.cameDown.has('phone')) { this.cool = 4; this.t = 0; this.frames = 0; this.onChange('low', fps, 'up'); }
      }
      return;
    }
    if (this.cool > 0) { this.cool -= dt; if (this.cool <= 0) { this.t = 0; this.frames = 0; } return; }
    if (tier === 'phone' && !this.probed && this.playT > 8) { this.probed = true; this.probe = { t: 0, n: 0 }; return; }
    if (this.t < 4) return;
    const fps = this.frames / this.t; this.t = 0; this.frames = 0;
    const i = ORDER.indexOf(tier);
    if (fps < 24 && i > 0) { this.cool = 4; this.cameDown.add(ORDER[i - 1]); this.onChange(ORDER[i - 1], fps, 'down'); }
  }
  // true while the probe runs (the frame cap is off)
  probing() { return !!this.probe; }
}

// Dynamic resolution of the phone tier: the drawing size goes down a step while frames come slower than the cap
// allows (about 2 s), and back up slowly while they keep up (about 6 s at a time).  scale: 1 = the tier's size.
export class DynamicRes {
  constructor(min = 0.72) { this.min = min; this.scale = 1; this.t = 0; this.n = 0; this.ok = 0; }
  reset() { this.t = 0; this.n = 0; this.ok = 0; }
  // dt: seconds between drawn frames; target: seconds a frame may take (1 / cap). Returns true when the scale changed.
  update(dt, target) {
    if (dt > 0.5) return false;
    this.t += dt; this.n++;
    if (this.t < 2) return false;
    const avg = this.t / this.n; this.t = 0; this.n = 0;
    if (avg > target * 1.18 && this.scale > this.min) { this.scale = Math.max(this.min, +(this.scale - 0.1).toFixed(2)); this.ok = 0; return true; }
    if (avg < target * 1.05) { this.ok++; if (this.ok >= 3 && this.scale < 1) { this.scale = Math.min(1, +(this.scale + 0.07).toFixed(2)); this.ok = 0; return true; } } else this.ok = 0;
    return false;
  }
}
