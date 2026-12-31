// Quality tiers of the preview renderer.
//
//   high    real use on a computer with a GPU: 3 shadow cascades, ambient occlusion, bloom, SMAA, depth of field in
//           cutscenes, dense grass, dust in the air
//   medium  laptops: 2 smaller cascades, half-resolution AO, bloom, SMAA, less grass
//   low     slow computers and software WebGL (the CI tests run in SwiftShader): one shadow cascade drawn every other
//           frame, no AO, no bloom, no AA; it keeps the sky, haze, tone mapping and colour grade, so screenshots still
//           have the same colours
//   phone   phones and the Android app: no image chain at all (the picture is drawn straight to the screen; haze, tone
//           mapping, the colour grade and the vignette are done in the materials' own shaders), every point of the
//           screen on a good phone (what a slow one gives up first and last: WIDTHS below), one small sun shadow
//           map round the hero drawn every other frame, a short
//           view (haze closes it at about 520 m; far tiles, trees and houses beyond are not drawn), simple far trees,
//           little grass, people off screen not drawn and far ones animated less often, 30 frames a second at most;
//           weak phone GPUs get the tier's low step (PHONE_STEPS below)
//
// ?q=phone|low|medium|high picks one; without it (or ?q=auto) the page starts at high (phone on phones and tablets,
// low with software WebGL) and steps down while the frame rate stays under 24 FPS; a phone never steps up (FpsGovernor).
export const TIERS = {
  phone: {
    name: 'phone', phone: true, pixelRatio: 4, fpsCap: 30, cascades: 0, sunShadow: { map: 1024, box: 26, every: 2 },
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
// people animated less often.
// step 2 ('phone-lite', doc 18 MO6: the low tier for 3 GB phones) draws less again: no grass at all, the view closes
// at 250 m, few real trees, props and animals, at most 12 townsfolk drawn past 20 m (the nearest),
// far people animated even less often; a phone that STARTS at step 2 also loads its pictures at 512 px at most
// (RQ.lite, main.js: three.js shrinks each picture as it goes to the GPU) and the lightest far people.
// A phone starts at step 1 or 2 when its GPU's name or its memory says it is weak (gpuStep below), or comes down a step
// in play when frames stay slow (main.js StepWatch: before the picture gets softer, see WIDTHS) or when it heats up (thermal.js).
export const PHONE_STEPS = [
  { step: 0, stepName: 'phone' },
  {
    step: 1, stepName: 'phone-low', sunShadow: null, viewDist: 340, motes: 0, groundDetail: 'min',
    grass: { radius: 10, cell: 1.9 }, nearTrees: 32, nearProps: 48, nearGoods: 60, nearAnimals: 3, crowd: 'low',
  },
  {
    step: 2, stepName: 'phone-lite', sunShadow: null, viewDist: 250, motes: 0, groundDetail: 'min',
    grass: { radius: 10, cell: 1.9, off: true }, nearTrees: 16, nearProps: 24, nearGoods: 60, nearAnimals: 1, crowd: 'lite',
  },
];
export const MAX_STEP = PHONE_STEPS.length - 1;
export function phoneTier(step = 0) { return { ...TIERS.phone, ...PHONE_STEPS[Math.max(0, Math.min(MAX_STEP, step))] }; }

// How many pixels across the phone draws (the long side of the screen; never more than the screen has).
// Until 30 Dec 2026 it was 1120, down to 670; then 1920: still a picture of 1920 points stretched over the 2400 of the usual phone, each point smeared over its neighbour.  A
// picture is sharp when every point of the screen has its own.  So the phone's strength decides (widths in points across, by what it started as, gpuStep):
//   strong (step 0)    the screen's own points, 2400 at most (a 3120 screen: 2400 points on 15 cm are finer than an eye parts, 0.1 mm at 35 cm).  Too slow for that: the
//                      shadow, the far view, the grass and the far people go first (step 1), at the full width; only then the width, a little at a time
//   weak (step 1)      has given those up at the start; begins at 1680 and goes up toward the screen's own while the frames come in time
//   weakest (step 2)   smooth first: begins at 1280, may go up to 1600
//   full   the most it draws        first   what it begins with
//   soft   as far down as it may go on step 1         floor   as far down as it may go on the lightest step, when nothing else is left to give up
// The Settings: auto; high = "Clear picture" (the full width from the start, all the points of a finer screen too, never far down); balanced = "Smooth play" (60 pictures a second
// where it can: the width goes down before that does); battery; and what heat leaves of each (thermal.js hot).
// software (software graphics: the tests, the emulator): as in the first APK, the picture is made by the processor there.
const W = (full, soft, floor, first = full) => ({ full, soft, floor, first });
export const WIDTHS = {
  auto: [W(2400, 1920, 1440), W(2400, 1560, 1440, 1680), W(1600, 1280, 1120, 1280)],
  high: [W(3200, 2400, 1920), W(2400, 1920, 1680), W(1920, 1600, 1280)],
  balanced: [W(1920, 1440, 1280), W(1440, 1280, 1200), W(1120, 1120, 960)],
  battery: [W(1440, 1280, 1200), W(1280, 1200, 1080), W(1080, 1080, 900)],
  hot: [W(1680, 1440, 1280), W(1440, 1280, 1120), W(1120, 1080, 900)],
  software: [W(1120, 806, 806), W(1120, 672, 672), W(860, 516, 516)],
};
export const SMOOTH_FPS = 60;
// the numbers in use: { mode, start: the step the phone started at, battery, hot, software } -> { full, soft, floor, first }
export function widthsFor({ mode = 'auto', start = 0, battery = false, hot = false, software = false } = {}) {
  const i = Math.max(0, Math.min(2, start)), w = software ? WIDTHS.software[i] : (WIDTHS[battery ? 'battery' : mode] || WIDTHS.auto)[i], h = WIDTHS.hot[i], out = {};
  for (const k of Object.keys(w)) out[k] = Math.min(software && battery ? w[k] * 0.8 : w[k], hot && !battery ? h[k] : 1e9);
  return out;
}
// -> { full: pixels across, ratio: of it to a CSS pixel, soft, floor, first: as shares of it }.  long: the screen's long side in CSS pixels.
// Almost the screen's own width is the screen's own width: a picture stretched by a few hundredths is softer than one that is not stretched.
export function drawSize({ full, soft, floor, first = full }, long, dpr) {
  const own = long * dpr, w = own <= full * 1.09 ? own : full, share = (x) => (x >= full ? 1 : Math.min(1, x / w));
  return { full: w, ratio: w / long, soft: share(soft), floor: share(floor), first: share(first) };
}
// how far down the width may go now, as a share: on step 0 not at all (the shadow and the far things go before it), but in "Smooth play" the width goes before the 60 a second
export function leastNow(d, step, mode = 'auto') {
  return step >= MAX_STEP || mode === 'balanced' || mode === 'battery' ? d.floor : step <= 0 ? 1 : d.soft;
}

// Battery mode (Settings > Graphics > Battery, doc 18 MO3; Auto also takes it while the phone's battery saver is on):
// laid over whatever tier or step is in use: 30 frames a second, a smaller drawing size, no shadows, no dust in the
// air, less grass, fewer real trees, props and animals, people animated less often, the minimap drawn less often.
export const BATTERY = {
  phone: { battery: true, fpsCap: 30, sunShadow: null, viewDist: 340, motes: 0, grass: { radius: 8, cell: 1.9 }, nearTrees: 28, nearProps: 36, nearAnimals: 2, crowd: 'low', miniEvery: 250 },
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

// The step a phone starts at, from its GPU's name and its memory (gb: as it is sold, render/memory.js; the app asks Android, a page alone has
// only the browser's rounded number): 2 for the weakest (2 or 3 GB, whatever its GPU; Mali-T and the small Mali-G31/G51/G52, Adreno 3xx/4xx and 505-509, PowerVR GE8xxx), 1 for weak
// and middle GPUs (the other Mali-G5x/G6x, Mali-G71 to G76, Adreno up to 649, other PowerVR), 4 GB, and software graphics (the emulator, the CI tests),
// a GPU nobody knows, and a phone that does not say how much memory it has unless its GPU is one of the good ones; else 0.  They come down in play if they must.  ?step=0|1|2 picks one.
export function gpuStep(gpu, params, gb = 0) {
  const q = params && params.get('step'); if (q === '0' || q === '1' || q === '2') return { step: Number(q), why: 'url' };
  const g = String(gpu || '');
  if (gb && gb < 3.75) return { step: 2, why: `${gb} GB memory` };
  if (isSoftwareGl(g)) return { step: 1, why: 'software graphics' };
  if (/Mali-(T\d|G(31|51|52)\b|4\d\d)/i.test(g)) return { step: 2, why: 'weakest GPU' };
  const adreno = /Adreno[^\d]*(\d{3})/i.exec(g);
  if (adreno && Number(adreno[1]) < 510) return { step: 2, why: 'weakest GPU' };                 // Adreno 3xx, 4xx, 504-509
  if (/GE8\d{3}/i.test(g)) return { step: 2, why: 'weakest GPU' };                               // PowerVR GE8100-GE8322
  if (/Mali-G[1-6]\d\b/i.test(g)) return { step: 1, why: 'weak GPU' };                           // Mali-G57, G68 ...
  if (adreno && Number(adreno[1]) < 620) return { step: 1, why: 'weak GPU' };                   // Adreno 5xx, 605-619
  if (/PowerVR|IMG/i.test(g)) return { step: 1, why: 'weak GPU' };
  if (gb && gb < 5) return { step: 1, why: `${gb} GB memory` };
  // In doubt the lighter one: a phone that starts too heavy stutters from the first minute, one that starts at step 1 goes up toward its screen's own points while it keeps up
  if (!adreno && !/Mali-G\d|Xclipse|Immortalis|Apple/i.test(g)) return { step: 1, why: 'GPU not known' };
  // 2400 points and a shadow at once are too much for the middle ones: they begin with 1680 and no shadow, and the width climbs
  if ((adreno && Number(adreno[1]) < 650) || /Mali-G7[0-6]\b/i.test(g)) return { step: 1, why: 'mid GPU' };
  const top = (adreno && Number(adreno[1]) >= 700) || /Mali-G[67]\d\d|Xclipse|Immortalis|Apple/i.test(g);
  if (!gb && !top) return { step: 1, why: 'memory not known' };
  return { step: 0, why: 'good GPU' };
}

// What the loaders read when a model comes in (set once by main.js before anything loads): `phone` makes the
// lighter versions (simple far trees, standard instead of physical cloth, ground and town in pieces that can be left
// out, people culled and animated less often).  A later change of tier keeps what was loaded; the pieces are shown or
// hidden by the tier (world.js setPhone).
export const RQ = { phone: false, light: false, aniso: 8, a2c: false, low: false, lite: false };   // light: the phone or the low tier at the start (the world in pieces, a lighter far body for each person); low: the phone tier started at step 1 or 2 (lighter far people); lite: at step 2 (pictures at 512 px); a2c: the screen has anti-aliasing (cutout below)

// Leaves, grass, hair: pictures with holes.  Each point was wholly there or not, and their edges were a staircase, the one thing the screen's anti-aliasing (MSAA) does
// not reach; now a point at the edge covers a part of the samples.  Costs next to nothing where the samples are there already.
export function cutout(m) { if (RQ.a2c && m && m.alphaTest > 0 && !m.transparent) m.alphaToCoverage = true; return m; }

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
// so it does not flip between two tiers.  A phone stays at the phone tier, however fast it is: until 26 Dec 2026 one that
// kept 57 frames a second without the cap was lifted to low for good, and there one scene is 2.1 million triangles in
// 235 draws (the phone tier's limit: 495,000 in 99), with no frame cap, no smaller drawing size and no step down by heat.
export class FpsGovernor {
  constructor(onChange) { this.onChange = onChange; this.reset(); }
  reset() { this.t = 0; this.frames = 0; this.cool = 3; }
  // dt: seconds of this frame (between frames really drawn); tier: the current tier name
  update(dt, tier) {
    if (dt > 1) return;                           // a hitch (tab in the background, shader compile): not a frame rate
    this.t += dt; this.frames++;
    if (this.cool > 0) { this.cool -= dt; if (this.cool <= 0) { this.t = 0; this.frames = 0; } return; }
    if (this.t < 4) return;
    const fps = this.frames / this.t; this.t = 0; this.frames = 0;
    const i = ORDER.indexOf(tier);
    if (fps < 24 && i > 0) { this.cool = 4; this.onChange(ORDER[i - 1], fps); }
  }
}

// Dynamic resolution of the phone tier: the drawing size goes down a little while frames come slower than the cap allows (about 2 s), and back up
// while they keep up (6 s at a time).  scale: 1 = the full width, min: as low as it may go now (leastNow above), first: what it begins with.
// It does not go up and down for ever: slow again soon after a step up, and the next step up waits twice as long, up to five minutes.
// And it does not take the sharpness for nothing: when the frames came no faster at the lowest size (the processor holds them up, not the pixels), the
// picture is made sharp again and stays so for two minutes, then four, eight; the phone's step goes down instead (StepWatch: low() is true then too).
const UP_WAIT = 6, UP_WAIT_MAX = 300, RELAPSE = 30, USELESS = 0.95, STAY = 120, STAY_MAX = 900;
export class DynamicRes {
  constructor(min = 0.75, first = 1) { this.min = min; this.first = first; this.scale = first; this.clock = 0; this.wait = UP_WAIT; this.upAt = -1e9; this.stayTo = -1e9; this.stay = STAY; this.from = null; this.reset(); }
  reset() { this.t = 0; this.n = 0; this.ok = 0; this.late = 0; }
  // another mode, another width: all it learned is of no use
  forget(first = this.first) { this.first = first; this.scale = Math.max(first, this.min); this.wait = UP_WAIT; this.upAt = this.stayTo = -1e9; this.stay = STAY; this.from = null; this.reset(); }
  // how far down it may go now; true when the scale changed with it
  setMin(min) { this.min = min; if (this.scale >= min) return false; this.scale = min; this.reset(); return true; }
  low() { return this.scale <= this.min + 1e-3 || this.clock < this.stayTo; }
  // dt: seconds between drawn frames; target: seconds a frame may take (1 / cap). Returns true when the scale changed.
  update(dt, target) {
    if (dt > 0.5) return false;
    this.clock += dt; this.t += dt; this.n++;
    if (this.t < 2) return false;
    // (a frame in ten that comes late is a judder, too: three such spells one after the other, 6 s, count as slow)
    const avg = this.t / this.n, was = this.scale; this.t = 0; this.n = 0; this.late = avg > target * 1.07 ? this.late + 1 : 0;
    if (avg > target * 1.18 || this.late >= 3) {
      this.ok = this.late = 0;
      if (this.clock < this.stayTo) return false;
      if (this.scale > this.min + 1e-3) {
        if (this.clock - this.upAt < Math.max(RELAPSE, this.wait)) { this.wait = Math.min(UP_WAIT_MAX, this.wait * 2); this.upAt = -1e9; }
        if (!this.from) this.from = { avg, scale: this.scale };
        this.scale = Math.max(this.min, +(this.scale - 0.1).toFixed(3));
      } else if (this.from && this.from.scale - this.scale > 0.1 && avg > this.from.avg * USELESS) { this.scale = this.from.scale; this.stayTo = this.clock + this.stay; this.stay = Math.min(STAY_MAX, this.stay * 2); this.from = null; }
      return this.scale !== was;
    }
    this.from = null;
    if (avg >= target * 1.05) { this.ok = 0; return false; }
    this.ok += 2;
    if (this.ok >= this.wait && this.scale < 1) { this.scale = this.scale > 0.87 ? 1 : +(this.scale + 0.07).toFixed(3); this.ok = 0; this.upAt = this.clock; }
    return this.scale !== was;
  }
}

// The phone tier's step down in play (main.js): true once frames have stayed slower than the cap allows (by a tenth)
// for 6 s while the dynamic resolution is as low as it may go before anything else is given up (or of no use, or off).  Hitches over 0.5 s do not count.
export class StepWatch {
  constructor() { this.reset(); }
  reset() { this.t = 0; this.n = 0; this.cool = 4; }
  // dt: seconds between drawn frames; atFloor: the drawing size may go no lower now; target: seconds a frame may take
  update(dt, atFloor, target) {
    if (dt > 0.5) return false;
    if (this.cool > 0) { this.cool -= dt; return false; }
    if (!atFloor) { this.t = 0; this.n = 0; return false; }
    this.t += dt; this.n++;
    if (this.t < 6) return false;
    const slow = this.t / this.n > target * 1.1; this.t = 0; this.n = 0;
    return slow;
  }
}
