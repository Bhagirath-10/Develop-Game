// In every scene of every mission, on the phone's step, in a picture that is too heavy and in a light one: who speaks when a shot begins is drawn with his whole body, and the one he speaks with too, who does something of his
// own in the line is drawn, whoever is largest in the picture has his whole body, and more than those two are whole only while it stays under 99 pieces and 495,000 triangles; whoever has a name is drawn, also when he is 250 m away (the people of the street are not drawn past 180 m).
// The game's own rule (render/crowd.js) with the people the mission has put down by then.  node test_scene_faces.mjs      no browser
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { build } from 'esbuild';
const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sf_')), out = path.join(tmp, 'o.mjs');
await build({ stdin: { contents: "export * from './src/render/crowd.js'; export { roleOf } from './src/game/acting_rules.js'; export * as THREE from 'three';", resolveDir: HERE }, outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'error' });
const { crowd, updateCrowd, speaks, acts, setCrowdStep, track, roleOf, THREE } = await import(pathToFileURL(out)); fs.rmSync(tmp, { recursive: true, force: true });
let bad = 0, scenes = 0, lines = 0, spoken = 0, answered = 0, acted = 0, most = 0, over = 0; const wrong = []; const say = (what, ok, extra) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${extra === undefined ? '' : ' ' + JSON.stringify(extra)}`); };
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 2.16, 0.1, 900); scene.add(cam);
const geo = (n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1.7, 0, 0.3, 0, 0], 3)); g.setIndex(new Array(n * 3).fill(0)); return g; }, part = geo(5600), light = geo(5000), mat = new THREE.MeshBasicMaterial();
const pool = []; const man = (i) => pool[i] || (pool[i] = (() => { const root = new THREE.Group(), body = Array.from({ length: 10 }, () => new THREE.Mesh(part, mat)), far = new THREE.Mesh(light, mat); far.name = 'far_body'; root.add(...body, far); scene.add(root); const rig = { root, height: 1.75, bones: {}, far: { mesh: far, hide: body } }; track(rig); return rig; })());
const BEAST = /(^|_)(horses?|cows?|herd|elephants?|bull|goats?|deer|chital|dogs?|jackals?|crows?|vultures?|wol(f|ves)|donkeys?|mare|ox|stallion|calf)(_|$)/;
crowd.on = true;
const DIR = path.join(HERE, '../game/missions');
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), live = new Map(), conv = new Map((d.dialogue || []).map((c) => [c.id, c]));
  const put = (L) => { for (const a of L || []) { if (a.do === 'spawn_npc' && !roleOf(a.model || '', a.id, a.npc).animal && !BEAST.test(a.model || '')) live.set(a.id, a); else if (a.do === 'despawn') live.delete(a.id); else if (a.do === 'play_cutscene') show(a.conversation); } };
  const show = (id) => {
    const c = conv.get(id); if (!c || !live.size) return; scenes++; const cast = [...live.values()]; for (const r of pool) { r.root.visible = false; r.root.position.set(0, -900, 0); r.named = false; }
    const at = new Map(cast.map((a, i) => [a.id, man(i)])); cast.forEach((a, i) => { const r = man(i); r.named = !!a.npc && !roleOf(a.model || '', a.id, a.npc).crowd && !/^npc_s_/.test(a.npc); r.great = r.named && !/^npc_[a-z]_/.test(a.npc); });
    for (const heavy of [true, false]) for (const away of [0, 250]) for (const step of ['', 'low']) {
      setCrowdStep(step); cam.position.set(0, 1.6, 0); cam.lookAt(0, 1.4, 10); cam.fov = away ? 12 : 55; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      cast.forEach((a, i) => { const r = man(i), k = i % 7 - 3; r.root.position.set(away ? k * 1.2 : k * 0.62 * (1 + Math.floor(i / 7) * 0.2), 0, away + 4 + Math.floor(i / 7) * 2 + (i % 3) * 0.7); }); cam.fov = away ? 55 : 55;
      let last = null;
      for (const [k, l] of c.lines.entries()) {
        const n = at.get([...live.values()].find((a) => a.npc === l.speaker || a.id === l.speaker)?.id), who = [...(l.acts || []).map((a) => a.id), l.view].filter(Boolean).map((x) => at.get(x)).filter(Boolean); if (!heavy && k) continue; lines++;
        // (between two lines: nobody speaks; the camera jumps)
        cam.position.y = 1.6 + (k % 2) * 0.7; Object.assign(crowd, { staged: true, scene: true, plain: false }); acts(who.map((rig) => ({ rig })));
        const talk = { conv: id, n: n ? { rig: n } : null }; cam.position.y += 9; crowd.info = { triangles: 1, calls: 1 }; updateCrowd(cam); cam.position.y -= 9;
        for (let i = 0; i < 14; i++) { const W = cast.filter((a, j) => man(j).detailOn !== false && man(j).root.visible).length; crowd.info = heavy ? { triangles: 230000 + W * 51000 + cast.length * 5000, calls: 44 + W * 9 + cast.length } : { triangles: 90000, calls: 40 }; speaks(talk); updateCrowd(cam); }
        const no = (r, what) => wrong.push(`${d.id} ${id} line ${k + 1}: ${what} (${heavy ? 'heavy' : 'light'}, ${away || 4} m, step ${step || 0})`);
        if (n) { spoken++; if (!n.root.visible) no(n, `${l.speaker} speaks and is not drawn`); else if (!away && n.detailOn === false) no(n, `${l.speaker} speaks with a simple body`); }
        // (and the one he speaks with, who spoke before him: a face without its lashes and hair beside a real one is seen in every second picture of a talk)
        if (n && last && last !== n && !away && cam.position.distanceTo(last.root.position) < 5.5) { answered++; if (last.detailOn === false || !last.root.visible) no(last, `who spoke before ${l.speaker} has a simple body`); } if (n) last = n;
        for (const r of who) { acted++; if (!r.root.visible) no(r, 'one who acts is not drawn'); }
        if (!away) { const near = cast.map((a, i) => man(i)).filter((r) => r.root.visible && cam.position.distanceTo(r.root.position) < 6.5).sort((a, b) => cam.position.distanceTo(a.root.position) - cam.position.distanceTo(b.root.position)), W = cast.filter((a, i) => man(i).detailOn !== false && man(i).root.visible).length; if (near.length && !near.some((r) => r.detailOn !== false)) no(near[0], 'nobody near has a whole body'); if (heavy && W > 2 && (230000 + W * 51000 + cast.length * 5000 > 495000 || 44 + W * 9 + cast.length > 99)) no(near[0], `${W} whole people in a picture that has no room for them`); }
        cast.forEach((a, i) => { if (man(i).named && !man(i).root.visible) no(man(i), `${a.id} has a name and is not drawn`); });
        if (heavy && !away) { most = Math.max(most, crowd.info.triangles); if (crowd.info.triangles > 495000 || crowd.info.calls > 99) over++; }
      }
    }
    speaks(null);
  };
  for (const s of d.stages) { put(s.on_enter); for (const o of s.objectives || []) if (o.type === 'watch_cutscene') show((o.params || {}).conversation); put(s.on_exit); }
}
say('there are scenes, lines, speakers and people who act', scenes > 150 && lines > 2000 && spoken > 1000 && acted > 40 && answered > 300, { scenes, lines, spoken, acted, answered });
say('who speaks is drawn with his whole body, so is the one he speaks with; who acts and whoever has a name is drawn, and no more whole people than there is room for', !wrong.length, [...new Set(wrong)].slice(0, Number(process.env.LIST) || 12)); if (wrong.length) console.log(`      ${wrong.length} in all`);
console.log(`      (with 230,000 triangles of place and 51,000 more for a whole body: the heaviest picture after 14 frames ${Math.round(most / 1000)},000; ${over} pictures over 495,000 or 99 pieces because of those who must be whole)`);
console.log(bad ? `${bad} FAILED` : 'PASSED'); process.exit(bad ? 1 : 0);
