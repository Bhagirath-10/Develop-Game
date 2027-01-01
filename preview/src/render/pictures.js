// The pictures of the models on a phone: held once, and not in the page's own memory once the graphics chip has them.
//
// Before (30 Dec 2026): every model file unpacked its own pictures and kept them for good, beside the copy the graphics chip got: 288 pictures and
// 239 MB in the page of a phone that stood in one street, on every phone step.  Three things here:
//   - the same picture in two files (skin, eyes, wood, a bow's string: every second one) is one picture (Pic), found by its bytes;
//   - it is unpacked no larger than this phone's row allows (memory.js), off the page's main thread;
//   - when the graphics chip has it the unpacked copy is closed.  What stays is the small file, and of a picture with colours a little one that the page
//     can look at (lookAt: the mean colour of a cloth for the far body, the colour of the eyes).
// Should such a picture be wanted by the chip once more (somebody who was let go comes back), it is unpacked again and follows a moment later.
import * as THREE from 'three';
import { memory } from './memory.js';
import { RQ } from './quality.js';

export const pics = { made: 0, shared: 0, closed: 0, again: 0, open: 0, get kept() { let n = 0; for (const w of KNOWN.values()) if (w.deref()) n++; return n; } };
const KNOWN = new Map();                  // what is in it -> WeakRef(Pic)
const ofBitmap = new WeakMap(), ofTexture = new WeakMap(), OPT = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
let gl = null, state = null;

// how large a picture is, from the first bytes of its file (WebP, PNG, JPEG): it is made smaller while it is unpacked, not after
export function sizeOf(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (i) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
  if (b.length > 30 && tag(0) === 'RIFF') {
    const k = tag(12); if (k === 'VP8X') return [1 + (b[24] | (b[25] << 8) | (b[26] << 16)), 1 + (b[27] | (b[28] << 8) | (b[29] << 16))];
    if (k === 'VP8 ') return [v.getUint16(26, true) & 16383, v.getUint16(28, true) & 16383];
    if (k === 'VP8L') { const n = v.getUint32(21, true); return [1 + (n & 16383), 1 + ((n >> 14) & 16383)]; }
  }
  if (b.length > 24 && b[0] === 137 && b[1] === 80) return [v.getUint32(16), v.getUint32(20)];
  if (b[0] === 255 && b[1] === 216) for (let i = 2; i + 9 < b.length;) { if (b[i] !== 255) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [v.getUint16(i + 7), v.getUint16(i + 5)]; i += m === 255 ? 1 : m >= 0xd0 && m <= 0xd9 ? 2 : 2 + v.getUint16(i + 2); }
  return null;
}
const mark = (b) => { let h = 2166136261, k = 5381; for (let i = 0; i < b.length; i++) { h = Math.imul(h ^ b[i], 16777619); k = (Math.imul(k, 33) + b[i]) | 0; } return `${b.length}.${h >>> 0}.${k >>> 0}`; };

class Pic extends THREE.Source {
  // cap: its longest side here; small: the side of the little copy the page may look at (0: none)
  constructor(blob, size, cap, small, flip) { super(null); this.blob = blob; this.opt = flip ? { ...OPT, imageOrientation: 'flipY' } : OPT; this.small = small; this.version = 1; this.chip = 0; this.wait = null; this.job = null; const k = size ? Math.min(1, cap / Math.max(size[0], size[1])) : 1; this.to = size && k < 1 ? [Math.max(1, Math.round(size[0] * k)), Math.max(1, Math.round(size[1] * k))] : null; }
  // (a texture that is copied asks for a new upload of its picture: this one has not changed)
  set needsUpdate(_) { /* nothing */ }
  open() {
    if (this.data && !this.data.gone) return Promise.resolve(this); if (this.job) return this.job;
    this.job = createImageBitmap(this.blob, this.to ? { ...this.opt, resizeWidth: this.to[0], resizeHeight: this.to[1], resizeQuality: 'medium' } : this.opt).then((b) => { this.little = (this.data && this.data.small) || this.little; this.data = b; ofBitmap.set(b, this); pics.open++; this.job = null; return this; }, (e) => { this.job = null; throw e; });
    return this.job;
  }
  // the chip has it: the unpacked one goes in a moment (the same picture may be sent twice at once, with other edges)
  sent() { if (this.closing) return; this.closing = setTimeout(() => this.close(), 400); }
  async close() {
    const b = this.data; if (!b || b.gone) { this.closing = null; return; }
    let small = this.little || null; if (!small && this.small) { try { const k = Math.min(1, this.small / Math.max(b.width, b.height)); small = await createImageBitmap(b, { resizeWidth: Math.max(1, Math.round(b.width * k)), resizeHeight: Math.max(1, Math.round(b.height * k)), resizeQuality: 'medium' }); } catch { small = null; } }
    this.closing = null; if (this.data !== b) return; this.data = { width: b.width, height: b.height, gone: true, small }; ofBitmap.delete(b); ofBitmap.set(this.data, this); b.close(); pics.closed++; pics.open--;
  }
}
// The renderer of a phone: it says here which pictures reached the chip, and what is sent without its unpacked copy follows
export const card = { renderer: null };          // (for who sends pictures itself: town_one.js)
export function watchPictures(renderer) {
  card.renderer = renderer;
  gl = renderer.getContext(); state = renderer.state; const sub = gl.texSubImage2D.bind(gl), del = gl.deleteTexture.bind(gl);
  gl.texSubImage2D = (...a) => {
    const d = a[a.length - 1]; if (!d || typeof d !== 'object') return sub(...a);
    if (d.gone) { const p = ofBitmap.get(d), t = gl.getParameter(gl.TEXTURE_BINDING_2D); if (p && t) late(p, t); return undefined; }
    const p = ofBitmap.get(d); sub(...a); if (p) { const t = gl.getParameter(gl.TEXTURE_BINDING_2D); if (t && !ofTexture.has(t)) { ofTexture.set(t, p); p.chip++; } p.sent(); } return undefined;
  };
  gl.deleteTexture = (t) => { const p = t && ofTexture.get(t); if (p) { ofTexture.delete(t); p.chip--; } if (t) dead.add(t); del(t); };
  // (does it want its smaller copies, and is it still there: remembered here.  Asked of the chip, the page waits until all that was sent before is done: 78 ms at once on the way into a town)
  const par = gl.texParameteri.bind(gl); gl.texParameteri = (target, name, v) => { if (target === gl.TEXTURE_2D && name === gl.TEXTURE_MIN_FILTER) { const t = gl.getParameter(gl.TEXTURE_BINDING_2D); if (t) minOf.set(t, v); } par(target, name, v); };
  if (renderer.domElement) renderer.domElement.addEventListener('webglcontextlost', () => { round++; });
}
const minOf = new WeakMap(), dead = new WeakSet(); let round = 0;
async function late(p, t) {
  const mine = round; pics.again++; if (!ofTexture.has(t)) { ofTexture.set(t, p); p.chip++; } try { await p.open(); } catch { return; } if (dead.has(t) || mine !== round || gl.isContextLost()) return;
  const b = p.data; state.activeTexture(); state.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, b); if ((minOf.get(t) ?? 9987) > 9729) gl.generateMipmap(gl.TEXTURE_2D);
}
// a picture's file -> its Pic, ready to be sent
export async function picOf(blob, cap, small = 0, flip = false) {
  const b = new Uint8Array(await blob.arrayBuffer()), key = `${mark(b)}.${cap}${flip ? 'f' : ''}`; let p = KNOWN.get(key) && KNOWN.get(key).deref();
  if (p) { pics.shared++; if (small > p.small && !(p.data && p.data.gone)) p.small = small; if (!p.chip || (small && p.data && p.data.gone && !p.data.small)) await p.open(); return p; }
  p = new Pic(blob, sizeOf(b), cap, small, flip); KNOWN.set(key, new WeakRef(p)); pics.made++; if (KNOWN.size > 1200) for (const [k, w] of KNOWN) if (!w.deref()) KNOWN.delete(k);
  await p.open(); return p;
}
// In place of three.js' TextureLoader on a phone: the picture is unpacked off the main thread and closed when the chip has it (that one keeps an <img> and
// unpacks it while a frame waits).  colour: its colours are looked at by the page
export class PictureLoader {
  load(url, ok, _progress, fail) {
    if (!RQ.phone || typeof createImageBitmap !== 'function') return new THREE.TextureLoader().load(url, ok, _progress, fail);
    const t = new THREE.Texture(), R = memory.row; t.flipY = false; const go = (n) => fetch(url).then((r) => { if (!r.ok && r.status) throw new Error(`${r.status} ${url}`); return r.blob(); })
      .then((b) => picOf(b, /normal|rough|orm|_ao/.test(url) ? R.townRelief : R.town, 64, true)).then((p) => { t.source = p; t.version++; if (ok) ok(t); }, (e) => { if (n < 3) setTimeout(() => go(n + 1), 1500 * (n + 1)); else if (fail) fail(e); else console.warn('picture', url, String(e)); });
    go(0); return t;
  }
}
// what the page can draw from of a texture's picture (its unpacked one, or the little one), or null
export function lookAt(t) { const d = t && t.image; return d && d.gone ? d.small : d || null; }
// the whole picture again, for the few who work on every point of it (a white horse's coat)
export async function whole(t) { const p = t && t.source; if (!(p instanceof Pic)) return t && t.image; await p.open(); p.sent(); return p.data; }

// For three.js' reader of model files (gltf.js): its pictures come from here
const PEOPLE = /\/(chars|people|characters)\//, TOWN = /\/tiles\//;
export function ownPictures(parser) {
  const json = parser.json, colours = new Set(), from = (d) => { const t = d && json.textures[d.index]; if (t) for (const x of [t.source, ...Object.values(t.extensions || {}).map((e) => e.source)]) if (x !== undefined) colours.add(x); };
  for (const m of json.materials || []) { from(m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture); from(m.emissiveTexture); for (const e of Object.values(m.extensions || {})) { from(e.sheenColorTexture); from(e.specularColorTexture); } }
  parser.loadImageSource = (i) => {
    if (parser.sourceCache[i] !== undefined) return parser.sourceCache[i].then((t) => t.clone());
    const def = json.images[i], path = parser.options.path || '', R = memory.row;
    const get = async () => {
      let blob; if (def.bufferView !== undefined) blob = new Blob([await parser.getDependency('bufferView', def.bufferView)], { type: def.mimeType });
      else { const url = THREE.LoaderUtils.resolveURL(def.uri, path); const r = await fetch(url); if (!r.ok && r.status) throw new Error(`${r.status} ${url}`); blob = await r.blob(); }
      const c = colours.has(i), man = PEOPLE.test(path), town = def.bufferView === undefined || TOWN.test(path);
      const p = await picOf(blob, town ? (c ? R.town : R.townRelief) : c ? (man ? R.colour : R.goods) : R.relief, c ? (man ? 128 : 64) : 0);
      const t = new THREE.Texture(); t.source = p; t.version = 1; if (def.extras && typeof def.extras === 'object') Object.assign(t.userData, def.extras); t.userData.mimeType = def.mimeType || 'image/jpeg'; return t;
    };
    const job = get().catch((e) => { console.error('picture', def.uri || def.name || i, String(e)); throw e; }); parser.sourceCache[i] = job; return job;
  };
}
