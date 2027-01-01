// Materials for the world pieces.
// The static town mesh has no UVs, so a grey photo texture (plaster, wood, straw, sand) is projected from the
// position, the same "box projection" idea the Blender materials use (pipeline/real.py photo()).
import { PictureLoader } from './render/pictures.js';
import * as THREE from 'three';
import { waterLook } from './render/feel_look.js';
import { addGroundDetail } from './render/terrain.js';

const loader = new PictureLoader();
const textures = {};

export function photoTexture(name) {
  if (!textures[name]) {
    const t = loader.load(`assets/tex/${name}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;   // a plain brightness multiplier, not a colour
    t.anisotropy = 4;
    textures[name] = t;
  }
  return textures[name];
}

// What each Blender material name looks like here: photo texture, metres per repeat, and surface.
const LOOK = {
  mud: ['plaster', 2.2], lime: ['plaster', 2.8], ochre: ['plaster', 2.8], brick: ['plaster', 1.7], pot: ['plaster', 0.6],
  timber: ['wood', 1.1], thatch: ['straw', 1.6], road: ['sand', 4.8], yard: ['sand', 3.7], sand: ['sand', 5.2],
  street: ['sand', 3.0], earthwork: ['sand', 2.5], cloth: ['wool', 0.3], crop: ['straw', 5.0], cow: [null, 1], goods: [null, 1],
};
const FLAT_ON_GROUND = new Set(['road', 'yard', 'crop', 'street', 'sand']);   // drawn just above the ground: push forward in depth
const WATER = new Set(['river', 'water', 'moat']);

// Adds the box-projected photo texture to a standard material.
// The face direction comes from screen derivatives, so it works without normals or UVs.
function addPhoto(mat, tex, repeat, gain = 1.45) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.photoTex = { value: tex };
    shader.uniforms.photoRepeat = { value: repeat };
    shader.uniforms.photoGain = { value: gain };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nuniform sampler2D photoTex;\nuniform float photoRepeat;\nuniform float photoGain;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec3 fn = normalize(cross(dFdx(vObjPos), dFdy(vObjPos)));
          vec3 an = abs(fn);
          vec2 puv = an.y > max(an.x, an.z) ? vObjPos.xz : (an.x > an.z ? vObjPos.zy : vObjPos.xy);
          float g = texture2D(photoTex, puv / photoRepeat).r;
          diffuseColor.rgb *= mix(1.0, g * photoGain, 0.85);
        }`);
  };
  // the shader is the same for every picture and repeat (they are uniforms): one shader for all of them (it was one
  // per material: a dozen shaders to make at load)
  mat.customProgramCacheKey = () => 'photo';
  return mat;
}

const cache = {};
// Material for one part of the static town mesh, chosen by the Blender material name.
export function staticMaterial(name) {
  const key = name.replace(/\.\d+$/, '');
  if (cache[key]) return cache[key];
  let m;
  if (WATER.has(key)) {
    m = waterLook(new THREE.MeshStandardMaterial({ color: 0x2e4a44, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.2, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));   // small moving waves: glints (render/feel_look.js)
  } else if (key === 'gold') {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1.0, roughness: 0.32, flatShading: true, side: THREE.DoubleSide });
  } else {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0, flatShading: true, side: THREE.DoubleSide });
    const look = LOOK[key];
    if (look && look[0]) addPhoto(m, photoTexture(look[0]), look[1]);
    if (FLAT_ON_GROUND.has(key)) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }
  }
  m.name = key;
  cache[key] = m;
  return m;
}

// Ground: smooth normals from the mesh, colours per grid point, sand photo for small detail.
export function groundMaterial() {
  if (cache.__ground) return cache.__ground;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0.0 });
  addPhoto(m, photoTexture('sand'), 7.0, 1.4);
  addGroundDetail(m, { layer: 'base' });
  m.name = 'ground';
  cache.__ground = m;
  return m;
}
