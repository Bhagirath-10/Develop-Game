// The phone's near people: all their parts without a picture (dhoti, belt, sash, turban, armlets, bow ...) drawn as one
// skinned mesh, one draw and one shader, instead of ten.  The parts stay where they were, only not drawn themselves
// (layers.mask 0): whoever dyes one, hides one or takes one off (townsfolk.js, weapons.js, heat.js, the wardrobe) does
// it as before, and the joined mesh reads each part's colour, shine and visibility just before it is drawn.  The
// corners are made once for a body; every copy of it shares them.
import * as THREE from 'three';

const MOST = 32;                       // parts in one mesh (the size of the uniform arrays)
const own = (m, k) => Object.prototype.hasOwnProperty.call(m, k);
const fits = (o) => {
  const m = o.material, g = o.geometry, a = g && g.attributes;
  return o.isSkinnedMesh && !Array.isArray(m) && m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial && g.index && a.normal && a.skinIndex && a.skinWeight && !Object.keys(g.morphAttributes).length
    && !m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.aoMap && !m.alphaMap && !m.emissiveMap && !m.transparent && !m.alphaTest && !m.flatShading && !own(m, 'onBeforeCompile')
    && m.depthWrite && m.colorWrite && m.emissive.r + m.emissive.g + m.emissive.b === 0;
};

export function joinParts(root) {
  root.updateMatrixWorld(true);
  const groups = new Map();
  root.traverse((o) => {
    if (o.name === 'far_body' || !fits(o)) return;
    const k = [o.skeleton.uuid, o.parent.uuid, o.renderOrder, ...[o.bindMatrix, o.matrixWorld].map((m) => m.elements.map((v) => v.toFixed(4)).join(','))].join('#');
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o);
  });
  const parts = [...groups.values()].sort((a, b) => b.length - a.length)[0];
  if (!parts || parts.length < 2) return null;
  parts.length = Math.min(parts.length, MOST);
  let nv = 0, ni = 0; for (const o of parts) { nv += o.geometry.attributes.position.count; ni += o.geometry.index.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3).fill(1), W = new Float32Array(nv * 4), S = new Uint16Array(nv * 4), K = new Uint8Array(nv), L = parts.every((o) => o.geometry.attributes.pl) ? new Uint8Array(nv * 4) : null, U = new Int8Array(nv), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, i = 0;
  parts.forEach((o, k) => {
    const g = o.geometry, { position: p, normal: n, skinIndex: s, skinWeight: w, color: c } = g.attributes, x = g.index.array;
    for (let j = 0; j < x.length; j++) I[i++] = x[j] + v;
    for (let j = 0; j < p.count; j++, v++) {
      P[v * 3] = p.getX(j); P[v * 3 + 1] = p.getY(j); P[v * 3 + 2] = p.getZ(j); N[v * 3] = n.getX(j); N[v * 3 + 1] = n.getY(j); N[v * 3 + 2] = n.getZ(j);
      S[v * 4] = s.getX(j); S[v * 4 + 1] = s.getY(j); S[v * 4 + 2] = s.getZ(j); S[v * 4 + 3] = s.getW(j);
      W[v * 4] = w.getX(j); W[v * 4 + 1] = w.getY(j); W[v * 4 + 2] = w.getZ(j); W[v * 4 + 3] = w.getW(j);
      if (c && o.material.vertexColors) { C[v * 3] = c.getX(j); C[v * 3 + 1] = c.getY(j); C[v * 3 + 2] = c.getZ(j); }
      if (L) L.set(g.attributes.pl.array.subarray(j * 4, j * 4 + 4), v * 4);       // (what it is and where its edges are: people_look.js)
      K[v] = k; if (g.attributes.under) U[v] = g.attributes.under.array[j];       // (the cloth over the legs: under_cloth.js)
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(S, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); geo.setAttribute('part', new THREE.BufferAttribute(K, 1)); if (parts.some((o) => o.geometry.attributes.under)) geo.setAttribute('under', new THREE.BufferAttribute(U, 1, true));
  if (L) geo.setAttribute('pl', new THREE.BufferAttribute(L, 4, true));
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  const a = parts[0];
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial());
  mesh.name = 'joined_parts'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = a.renderOrder;
  mesh.position.copy(a.position); mesh.quaternion.copy(a.quaternion); mesh.scale.copy(a.scale);
  mesh.bindMode = a.bindMode; mesh.bind(a.skeleton, a.bindMatrix); a.parent.add(mesh);
  for (const o of parts) { o.layers.mask = 0; o.userData.inJoined = true; }
  wireJoined(mesh, parts);
  return mesh;
}

// the marks of its parts came later than they were joined (people_work.js)
export function joinMarks(mesh) {
  const A = mesh.geometry.attributes.pl; if (!A) return; let v = 0;
  for (const o of mesh.parts) { const a = o.geometry.attributes.pl.array; A.array.set(a, v); v += a.length; } A.needsUpdate = true;
}

// this copy's material and its own list of parts
export function wireJoined(mesh, parts) {
  const part = { value: parts.map(() => new THREE.Vector4(1, 1, 1, 1)) }, shine = { value: parts.map(() => new THREE.Vector2(0.8, 0)) };
  while (part.value.length < MOST) { part.value.push(new THREE.Vector4()); shine.value.push(new THREE.Vector2()); }
  const m = new THREE.MeshStandardMaterial({ name: 'joined_parts', vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPart = part; sh.uniforms.uShine = shine;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float part;\nuniform vec4 uPart[${MOST}];\nuniform vec2 uShine[${MOST}];\nvarying vec3 vPart;\nvarying vec2 vShine;`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n{ int k = int(part + 0.5); vec4 c = uPart[k]; vPart = c.rgb; vShine = uShine[k]; if (c.w < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPart;\nvarying vec2 vShine;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vPart;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vShine.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vShine.y;');
  };
  m.customProgramCacheKey = () => 'joined';
  // (its shadow: the hidden and the taken off parts throw none)
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  dm.onBeforeCompile = (sh) => {
    sh.uniforms.uPart = part;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float part;\nuniform vec4 uPart[${MOST}];`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (uPart[int(part + 0.5)].w < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
  };
  dm.customProgramCacheKey = () => 'joined-shadow'; mesh.customDepthMaterial = dm;
  mesh.material = m; mesh.userData = { joined: true, farHide: true };
  const shape = parts.map((o) => o.geometry);
  mesh.onBeforeRender = () => {
    for (let k = 0; k < parts.length; k++) {
      const o = parts[k], c = o.material.color, same = o.geometry === shape[k] && !o.material.map && !o.material.transparent;
      // (given another shape or a picture, the hair of the city's people, a rider's clothes: drawn by itself again, and
      // here in its old shape until it is: warmup.js hold() keeps it back while its shader is made)
      const itself = !same && o.layers.mask !== 0;
      if (same !== o.userData.inJoined) { o.userData.inJoined = same; o.layers.mask = same ? 0 : 1; }
      part.value[k].set(c.r, c.g, c.b, !itself && o.visible && o.parent && o.material.visible ? 1 : 0); shine.value[k].set(o.material.roughness, o.material.metalness);
    }
    m.uniformsNeedUpdate = true;
  };
  Object.defineProperty(mesh, 'parts', { value: parts, configurable: true });
  return mesh;
}
