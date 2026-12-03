import fs from 'node:fs';
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, style: {}, set src(v) {}, get src() { return ''; } }) };
globalThis.self = globalThis;
const { Tree, TreePreset } = await import('@dgreenheck/ez-tree');
console.log('presets', Object.keys(TreePreset));
const want = process.argv.slice(2);
for (const spec of want) {
  const [name, seed] = spec.split(':');
  const tree = new Tree();
  tree.loadPreset(name);
  if (seed) tree.options.seed = Number(seed);
  tree.generate();
  const dump = (mesh) => { const g = mesh.geometry; const a = (n) => g.getAttribute(n) ? Array.from(g.getAttribute(n).array).map((x) => Math.round(x * 10000) / 10000) : []; return { p: a('position'), n: a('normal'), uv: a('uv'), i: g.index ? Array.from(g.index.array) : [] }; };
  const out = { name, seed: tree.options.seed, branches: dump(tree.branchesMesh), leaves: dump(tree.leavesMesh), opt: { bark: tree.options.bark.type, leaf: tree.options.leaves.type, leafTint: tree.options.leaves.tint, barkTint: tree.options.bark.tint } };
  fs.writeFileSync(`tree_${name.replace(/\s+/g, '_')}_${tree.options.seed}.json`, JSON.stringify(out));
  console.log(name, 'branch verts', out.branches.p.length / 3, 'leaf verts', out.leaves.p.length / 3, JSON.stringify(out.opt));
}
