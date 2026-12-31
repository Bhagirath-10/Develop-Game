// A character file of the phone's pack in node, without its pictures (they are given apart, as files): for the checks without a browser.
import fs from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';
globalThis.self = globalThis.self || globalThis;
export async function readBody(file) {
  await MeshoptDecoder.ready; const b = fs.readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + n)), bin = b.subarray(20 + n), pics = {};
  for (const m of j.materials) { const t = m.pbrMetallicRoughness && m.pbrMetallicRoughness.baseColorTexture; if (t) { const x = j.textures[t.index], i = j.images[x.source ?? x.extensions.EXT_texture_webp.source], v = j.bufferViews[i.bufferView]; pics[m.name] = bin.subarray(8 + (v.byteOffset || 0), 8 + (v.byteOffset || 0) + v.byteLength); } }
  delete j.images; delete j.textures; delete j.samplers; for (const m of j.materials) for (const k of ['normalTexture', 'occlusionTexture', 'emissiveTexture', 'extensions']) delete m[k]; for (const m of j.materials) if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; }
  let s = JSON.stringify(j); while (Buffer.byteLength(s) % 4) s += ' '; const jb = Buffer.from(s), h = Buffer.alloc(20); h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(20 + jb.length + bin.length, 8); h.writeUInt32LE(jb.length, 12); h.write('JSON', 16); const all = Buffer.concat([h, jb, bin]);
  const g = await new Promise((ok, no) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(all.buffer.slice(all.byteOffset, all.byteOffset + all.length), '', ok, no)); g.pictures = pics; g.scene.updateMatrixWorld(true); return g;
}
