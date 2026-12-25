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
//           little grass, people off screen not drawn and far ones animated less often, 30 frames a second at most;
//           weak phone GPUs get the tier's low step (PHONE_STEPS below)
//
// ?q=phone|low|medium|high picks one; without it (or ?q=auto) the page starts at high (phone on phones and tablets,
// low with software WebGL) and steps down while the frame rate stays under 24 FPS; the phone tier steps up to low
// only when the phone is clearly fast (60 frames a second without the 30 cap), and never again once it came back.
export const TIERS = {
  phone: {
    name: 'phone', phone: true, pixelRatio: 1.5, targetWidth: 1120, minScale: 0.72, fpsCap: 30, cascades: 0, sunShadow: { map: 1024, box: 26, every: 2 },
    shadowMap: 1024, shadowFar: 0, ao: false, aoHalf: true, bloom: false, smaa: false, dof: false,
    grass: { radius: 13, cell: 1.5 }, motes: 50, footDust: true, nearTrees: 46, nearProps: 70, nearGoods: 60, nearAnimals: 5,
    viewDist: 520,
  },
  low: {
    name: 'low', pixelRatio: 1, cascades: 1, shadowMap: 2048 /* (15 cm a point at 1024: wider than an ankle, the shadow began beside the feet) */, shadowFar: 70, shadowEvery: 2, ao: false, aoHalf: true, bloom: false, smaa: false,
    dof: false, grass: { radius: 18, cell: 1.4 }, motes: 0, footDust: true, nearTrees: 60, nearProps: 60, nearAnimals: 8,
    viewDist: 900, crowdShadows: 22,      // (with the phone's lighter building of the world and the people, RQ.light: whole tiles of desktop trees and town were 7 million triangles a frame)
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

// Steps inside the phone tier for weak phone GPUs (Mali-G5x / G6x, Adreno 3xx-5xx and the small 6xx, PowerVR GE):
// step 1 ('phone-low') draws less: no sun shadow map (people keep the soft patch under their feet), a shorter view
// (fades out by 340 m), the ground's photos and noise read once with no painted detail on the blended layers and no
// relief (normal and roughness maps), fewer and nearer grass tufts, fewer real trees and props round the hero, no dust in the air,
// people animated less often, and the dynamic resolution may go down to 60 % (from 72 %).
// step 2 ('phone-lite', doc 18 MO6: the low tier for 3 GB phones) draws less again: no grass at all, the view closes
// at 250 m, about 860 px across, few real trees, props and animals, at most 12 townsfolk drawn past 20 m (the nearest),
// far people animated even less often; a phone that STARTS at step 2 also loads its pictures at 512 px at most
// (RQ.lite, main.js: three.js shrinks each picture as it goes to the GPU) and the lightest far people.
// A phone starts at step 1 or 2 when its GPU's name or its memory says it is weak (gpuStep below), or comes down a step
// in play when frames stay slow at the lowest drawing size (main.js StepWatch) or when it heats up (thermal.js).
export const PHONE_STEPS = [
  { step: 0, stepName: 'phone' },
  {
    step: 1, stepName: 'phone-low', sunShadow: null, viewDist: 340, minScale: 0.6, motes: 0, groundDetail: 'min',
    grass: { radius: 10, cell: 1.9 }, nearTrees: 32, nearProps: 48, nearGoods: 60, nearAnimals: 3, crowd: 'low',
  },
  {
    step: 2, stepName: 'phone-lite', sunShadow: null, viewDist: 250, targetWidth: 860, minScale: 0.6, motes: 0, groundDetail: 'min',
    grass: { radius: 10, cell: 1.9, off: true }, nearTrees: 16, nearProps: 24, nearGoods: 60, nearAnimals: 1, crowd: 'lite',
  },
];
export const MAX_STEP = PHONE_STEPS.length - 1;
export function phoneTier(step = 0) { return { ...TIERS.phone, ...PHONE_STEPS[Math.max(0, Math.min(MAX_STEP, step))] }; }

// Battery mode (Settings > Graphics > Battery, doc 18 MO3; Auto also takes it while the phone's battery saver is on):
// laid over whatever tier or step is in use: 30 frames a second, a smaller drawing size, no shadows, no dust in the
// air, less grass, fewer real trees, props and animals, people animated less often, the minimap drawn less often.
export const BATTERY = {
  phone: { battery: true, fpsCap: 30, renderScale: 0.8, sunShadow: null, viewDist: 340, motes: 0, grass: { radius: 8, cell: 1.9 }, nearTrees: 28, nearProps: 36, nearAnimals: 2, crowd: 'low', miniEvery: 250 },
  desk: { battery: true, fpsCap: 30, pixelRatio: 0.75, cascades: 0, motes: 0, grass: { radius: 12, cell: 1.6 }, nearTrees: 40, nearProps: 40, nearAnimals: 4, miniEvery: 250 },
};
// a step's crowd level never goes back up under the battery's (lite stays lite)
export function withMods(T, mods) {
  if (!mods) return T;
  const out = { ...T, ...mods };
  if (T.crowd === 'lite') out.crowd = 'lite';
  if (T.grass && T.grass.off) out.grass = T.grass;
  for (const k of ['nearTrees', 'nearProps', 'nearAnimals', 'viewDist']) if (T[k] !== undefined && mods[k] !== undefined) out[k] = Math.min(T[k], mods[k]);
  return out;
}

// The step a phone starts at, from its GPU's name and its memory: 2 for the weakest (a 3 GB phone: the browser says
// 2 GB, it rounds down; Mali-T and the small Mali-G31/G51/G52, Adreno 3xx/4xx and 505-509, PowerVR GE8xxx), 1 for weak
// GPUs (the other Mali-G5x/G6x, Adreno up to 619, other PowerVR) and software graphics (the emulator, the CI tests),
// else 0.  Unknown GPUs start at 0 and come down in play if they must.  ?step=0|1|2 picks one.
export function gpuStep(gpu, params, memory) {
  const q = params && params.get('step'); if (q === '0' || q === '1' || q === '2') return { step: Number(q), why: 'url' };
  const g = String(gpu || '');
  const mem = memory ?? (typeof navigator !== 'undefined' ? navigator.deviceMemory : 0) ?? 0;
  if (isSoftwareGl(g)) return { step: 1, why: 'software graphics' };
  if (mem && mem <= 2) return { step: 2, why: `${mem} GB memory` };
  if (/Mali-(T\d|G(31|51|52)\b|4\d\d)/i.test(g)) return { step: 2, why: 'weakest GPU' };
  const adreno = /Adreno[^\d]*(\d{3})/i.exec(g);
  if (adreno && Number(adreno[1]) < 510) return { step: 2, why: 'weakest GPU' };                 // Adreno 3xx, 4xx, 504-509
  if (/GE8\d{3}/i.test(g)) return { step: 2, why: 'weakest GPU' };                               // PowerVR GE8100-GE8322
  if (/Mali-G[1-6]\d\b/i.test(g)) return { step: 1, why: 'weak GPU' };                           // Mali-G57, G68 ...
  if (adreno && Number(adreno[1]) < 620) return { step: 1, why: 'weak GPU' };                   // Adreno 5xx, 605-619
  if (/PowerVR|IMG/i.test(g)) return { step: 1, why: 'weak GPU' };
  if (mem && mem <= 3) return { step: 1, why: `${mem} GB memory` };
  return { step: 0, why: adreno || /Mali|Xclipse|Immortalis/i.test(g) ? 'mid GPU' : 'GPU not known' };
}

// What the loaders read when a model comes in (set once by main.js before anything loads): `phone` makes the
// lighter versions (simple far trees, standard instead of physical cloth, ground and town in pieces that can be left
// out, people culled and animated less often).  A later change of tier keeps what was loaded; the pieces are shown or
// hidden by the tier (world.js setPhone).
export const RQ = { phone: false, light: false, aniso: 8, low: false, lite: false };   // light: the phone or the low tier at the start (the world in pieces, a lighter far body for each person); low: the phone tier started at step 1 or 2 (lighter far people); lite: at step 2 (pictures at 512 px)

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
  const gpu = rendererName(renderer);
  if (TIERS[q]) return { tier: q, auto: false, why: 'url', gpu };
  // phones first: a phone with software graphics (the Android emulator of the CI) gets the lightest tier too
  if (isPhoneAgent()) return { tier: 'phone', auto: true, why: 'phone: ' + gpu, gpu };
  if (isSoftwareGl(gpu)) return { tier: 'low', auto: true, why: 'software WebGL: ' + gpu, gpu };
  return { tier: 'high', auto: true, why: 'GPU: ' + gpu, gpu };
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

// The phone tier's step down in play (main.js): true once frames have stayed slower than the cap allows (by a fifth)
// for 6 s while the dynamic resolution is already at its lowest size (or off).  Hitches over 0.5 s do not count.
export class StepWatch {
  constructor() { this.reset(); }
  reset() { this.t = 0; this.n = 0; this.cool = 4; }
  // dt: seconds between drawn frames; atFloor: the drawing size can go no lower; target: seconds a frame may take
  update(dt, atFloor, target) {
    if (dt > 0.5) return false;
    if (this.cool > 0) { this.cool -= dt; return false; }
    if (!atFloor) { this.t = 0; this.n = 0; return false; }
    this.t += dt; this.n++;
    if (this.t < 6) return false;
    const slow = this.t / this.n > target * 1.2; this.t = 0; this.n = 0;
    return slow;
  }
}
