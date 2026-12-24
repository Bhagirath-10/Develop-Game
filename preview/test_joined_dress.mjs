// A near person on the phone is one joined mesh (render/joined.js): just before it is drawn it reads the colour of each part and which are put away.  The
// cloth over the legs (render/under_cloth.js) has something to do at the same moment and took its place: he stood there all in white, holding the spear
// that was taken off him.  No browser: a body of three parts, the dhoti marked as cloth over the legs, wired as people.js copyBody does it.
import * as THREE from 'three'; import { joinParts } from './src/render/joined.js'; import { wireUnder } from './src/render/under_cloth.js';
let bad = 0; const check = (n, ok, d) => { console.log(ok ? 'PASS' : 'FAIL', n, d === undefined ? '' : JSON.stringify(d)); if (!ok) bad++; };
const root = new THREE.Group(), bones = ['DEF-spine', 'DEF-thigh.L', 'DEF-shin.L', 'DEF-foot.L', 'DEF-thigh.R', 'DEF-shin.R', 'DEF-foot.R'].map((n, i) => { const b = new THREE.Bone(); b.name = n.replace(/\./g, ''); b.userData.name = n; b.position.y = i ? -0.4 : 1; return b; });
root.add(bones[0]); bones[0].add(bones[1], bones[4]); bones[1].add(bones[2]); bones[2].add(bones[3]); bones[4].add(bones[5]); bones[5].add(bones[6]); root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones);
const part = (name, colour, under) => { const g = new THREE.BoxGeometry(0.3, 0.3, 0.3), n = g.attributes.position.count; g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4), 4)); const w = new Float32Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 1; g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); if (under) g.setAttribute('under', new THREE.BufferAttribute(new Int8Array(n).fill(100), 1, true));
  const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ color: colour, name })); m.name = name; root.add(m); m.bind(skeleton, new THREE.Matrix4()); return m; };
const dhoti = part('Dhoti', 0x336699, true), turban = part('Turban', 0xaa3311), spear = part('SpearWood', 0x221100), mesh = joinParts(root);
check('three plain parts are joined, the cloth over the legs with them', !!mesh && !!mesh.geometry.attributes.under, { joined: !!mesh });
wireUnder(root); const sh = { uniforms: {}, vertexShader: '', fragmentShader: '' }; mesh.material.onBeforeCompile(sh, null); const at = (o) => sh.uniforms.uPart.value[mesh.parts.indexOf(o)];
turban.material.color.setRGB(0.32, 0.09, 0.01); spear.removeFromParent(); mesh.onBeforeRender();          // (dyed, and his spear taken off him)
check('each part in its own colour when he is drawn', Math.abs(at(turban).x - 0.32) < 0.001 && Math.abs(at(dhoti).z - dhoti.material.color.b) < 0.001, { turban: at(turban).toArray(), dhoti: at(dhoti).toArray() });
check('what was taken off him is not drawn', at(spear).w === 0 && at(turban).w === 1, { spear: at(spear).w });
console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
