// The bunds (banks of earth) between the fields of the land.  The fields are painted by the land's own shader
// (src/land/terrain.js): blocks of 240 m, each at its own slant and cut into plots of its own size, from a sine hash
// whose last digits are the graphics chip's own.  So the same hash is asked of the same chip, once: a picture of
// three numbers for every block of the land is drawn and read back.  Then grass can stand on the bunds as they are
// painted, and nothing stands in the crops.
// When the shader of the land no longer has these lines, `why` says so and nothing is planted on fields at all.
import * as THREE from 'three';

const B = 240, NX = 268, NY = 268, IX = -100, IY = -84;          // blocks of the land: x -24..40 km, y -20..44 km
// what the land's shader must say for this to be right
const LINES = ['fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453)', 'floor(vLandAbs / 240.0)', '(lHash(bc) - 0.5) * 0.9', 'mat2(cos(a), -sin(a), sin(a), cos(a))', 'vec2(46.0, 30.0) + vec2(lHash(bc + 3.1), lHash(bc + 7.7)) * vec2(44.0, 30.0)', 'min(f, 1.0 - f) * sz'];

export class Plots {
  constructor(renderer, land) {
    this.v = null; this.why = ''; this.i = NaN; this.j = NaN; this.c = 1; this.s = 0; this.w = 1; this.h = 1;
    const mat = land.terrain && land.terrain.mat; let src = '';
    try { const sh = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; mat.onBeforeCompile(sh, renderer); src = sh.fragmentShader; } catch (e) { this.why = 'no shader: ' + e; return; }
    const miss = LINES.filter((l) => !src.includes(l)); if (miss.length) { this.why = 'the fields are painted another way now: ' + miss[0]; console.warn('green: ' + this.why); return; }
    try { this.read(renderer); this.why = 'ok'; } catch (e) { this.why = 'not read: ' + e; this.v = null; }
  }
  read(renderer) {
    const rt = new THREE.WebGLRenderTarget(NX * 3, NY, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    const mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `float lHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec2 q = floor(gl_FragCoord.xy); float col = floor(q.x / ${NX}.0); vec2 bc = vec2(q.x - col * ${NX}.0 + ${IX}.0, q.y + ${IY}.0);
          float v = col < 0.5 ? lHash(bc) : col < 1.5 ? lHash(bc + 3.1) : lHash(bc + 7.7);
          vec3 e = fract(v * vec3(1.0, 256.0, 65536.0)); e.xy -= e.yz / 256.0; gl_FragColor = vec4(e, 1.0);
        }` });
    const scene = new THREE.Scene(), cam = new THREE.Camera(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
    const old = renderer.getRenderTarget(), px = new Uint8Array(NX * 3 * NY * 4);
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, NX * 3, NY, px); renderer.setRenderTarget(old);
    rt.dispose(); mat.dispose(); quad.geometry.dispose();
    this.v = new Float32Array(NX * NY * 3); let sum = 0;
    for (let j = 0; j < NY; j++) for (let k = 0; k < 3; k++) for (let i = 0; i < NX; i++) { const o = (j * NX * 3 + k * NX + i) * 4, v = px[o] / 255 + px[o + 1] / 65025 + px[o + 2] / 16581375; this.v[(j * NX + i) * 3 + k] = v; sum += v; }
    sum /= this.v.length; if (!(sum > 0.35 && sum < 0.65)) throw new Error('odd numbers, mean ' + sum);
  }
  // metres from a point (east, north) to the middle of the nearest bund; 99 when not known
  bund(e, n) {
    if (!this.v) return 99; const i = Math.floor(e / B), j = Math.floor(n / B);
    if (i !== this.i || j !== this.j) {
      this.i = i; this.j = j; const a = i - IX, b = j - IY; if (a < 0 || b < 0 || a >= NX || b >= NY) { this.w = this.h = 1e9; return 99; }
      const o = (b * NX + a) * 3, t = (this.v[o] - 0.5) * 0.9; this.c = Math.cos(t); this.s = Math.sin(t); this.w = 46 + this.v[o + 1] * 44; this.h = 30 + this.v[o + 2] * 30;
    }
    if (this.w > 1e8) return 99;
    const x = e - i * B, y = n - j * B, qx = (this.c * x + this.s * y) / this.w, qy = (this.c * y - this.s * x) / this.h, fx = qx - Math.floor(qx), fy = qy - Math.floor(qy);
    return Math.min(Math.min(fx, 1 - fx) * this.w, Math.min(fy, 1 - fy) * this.h);
  }
}
