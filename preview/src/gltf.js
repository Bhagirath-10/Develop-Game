// The one place the page makes its GLTFLoaders (world.js, life.js, people.js).  The phone copy of the page
// (mobile_pack.mjs, packed into the Android app) has EXT_meshopt_compression models with WebP textures: the meshopt
// decoder reads those; the plain models of the desktop page load as before.
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export function gltfLoader() {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
}
