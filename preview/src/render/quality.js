// Quality tiers of the preview renderer.
//
//   high    real use on a computer with a GPU: 3 shadow cascades, ambient occlusion, bloom, SMAA, depth of field in
//           cutscenes, dense grass, dust in the air
//   medium  laptops and phones: 2 smaller cascades, half-resolution AO, bloom, SMAA, less grass
//   low     slow computers and software WebGL (the CI tests run in SwiftShader): one shadow cascade drawn every other
//           frame, no AO, no bloom, no AA; it keeps the sky, haze, tone mapping and colour grade, so screenshots still
//           have the same colours
//
// ?q=low|medium|high picks one; without it (or ?q=auto) the page starts at high (low with software WebGL, medium
// on phones) and steps down while the frame rate stays under 24 FPS.
export const TIERS = {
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
const ORDER = ['low', 'medium', 'high'];

export function rendererName(renderer) {
  try {
    const gl = renderer.getContext(); const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch { return ''; }
}

// The tier to start with: { tier, auto, why }
export function pickTier(renderer, params) {
  const q = (params.get('q') || 'auto').toLowerCase();
  if (TIERS[q]) return { tier: q, auto: false, why: 'url' };
  const gpu = rendererName(renderer);
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) return { tier: 'low', auto: true, why: 'software WebGL: ' + gpu };
  if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '')) return { tier: 'medium', auto: true, why: 'phone' };
  return { tier: 'high', auto: true, why: 'GPU: ' + gpu };
}

// Watches the frame rate and asks for a lower tier while it stays low (auto mode only; never steps back up, so it
// does not flip between two tiers).
export class FpsGovernor {
  constructor(onChange) { this.onChange = onChange; this.reset(); }
  reset() { this.t = 0; this.frames = 0; this.cool = 3; }
  // dt: seconds of this frame; tier: the current tier name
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
