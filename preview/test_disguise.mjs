// Who hides keeps his name until the moment that tells it (src/game/disguise.js).   node preview/test_disguise.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { disguised, HIDDEN, inHiding, HIDING, ARMED, crownless, BEFORE_KING } from './src/game/disguise.js'; import * as THREE from 'three'; import { ACTS } from './src/game/acting_acts.js'; import { build } from 'esbuild';
const M = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'missions'); let bad = 0, n = 0;
const is = (what, got, want) => { n++; if (got !== want) { bad++; console.log(`FAIL ${what}: ${got}, wanted ${want}`); } };
const load = (id) => JSON.parse(fs.readFileSync(path.join(M, id + '.json')));
const convs = (d) => { const x = d.dialogue.conversations || d.dialogue; return Array.isArray(x) ? x : Object.entries(x).map(([id, c]) => ({ id, ...c })); };
// every place, person and talk of the table is in its mission
for (const [id, H] of Object.entries(HIDDEN)) {
  const d = load(id), text = JSON.stringify(d);
  for (const w of Object.keys(H.until || {})) if (w !== '*') is(`${id}: ${w} is in it`, text.includes(`"${w}"`), true);
  for (const [s, c, l] of Object.values(H.until || {})) { is(`${id}: stage ${s}`, d.stages.some((x) => x.id === s), true); if (c) is(`${id}: talk ${c} has the line`, convs(d).find((x) => x.id === c)?.lines.length > l, true); }
}
const at = (mission, stage, talk = null, line = 0) => ({ mission, stage, stages: load(mission).stages.map((s) => s.id), talk, line });
const name = (id, c) => disguised(id, c)?.en || null;
is('no mission', name('npc_arjuna', null), null);
is('chapter 14', name('npc_arjuna', at('ch14_the_first_morning_p', load('ch14_the_first_morning_p').stages[0].id)), null);
is('the cook', name('npc_bhima', at('ch12_the_queens_brother', 'herbs')), 'Ballava'); is('the maid', name('npc_draupadi', at('ch12_thirteen_days', 'kitchen')), 'Malini');
is('the king', name('npc_virata', at('ch12_the_blood_on_the_dice', 'the_dice')), null); is('the northern raid', name('npc_arjuna', at('ch12_the_northern_raid', 'karna_fight')), null);
const S = (l) => at('ch12_the_cattle_raid', 'the_shami', 'c_shami', l);
is('the shami tree, first line', name('npc_arjuna', S(0)), 'Brihannala'); is('he says who he is', name('npc_arjuna', S(2)), null); is('after the talk', name('npc_arjuna', at('ch12_the_cattle_raid', 'the_shami')), null);
is('retry from before', name('npc_arjuna', at('ch12_the_cattle_raid', 'the_prince')), 'Brihannala'); is('and the tree again', name('npc_arjuna', S(0)), 'Brihannala');
const B = 'ch12_the_blood_on_the_dice';
is('dice', name('npc_yudhishthira', at(B, 'the_dice')), 'Kanka'); is('third day', name('npc_draupadi', at(B, 'third_day')), null); is('on the thrones, before', name('npc_bhima', at(B, 'thrones', 'c_reveal', 0)), 'Ballava'); is('told', name('npc_bhima', at(B, 'thrones', 'c_reveal', 1)), null); is('told, another', name('npc_nakula', at(B, 'thrones')), null);
is('the bow', name('npc_arjuna', at('ch05_the_bow_contest', 'the_contest')), 'Young brahmin'); is('the alms', name('npc_bhima', at('ch05_the_potters_guests', 'watch_alms')), null); is('the market', name('npc_bhima', at('ch05_the_potters_guests', 'follow_bhima')), 'Big brahmin');
// ---- and his clothes: whose name is hidden when he comes wears no crown, no gold, no bow (disguise.js inHiding, game.js).  All missions, by their data; who is left out stands here by name
const OPEN = [/^ch12_the_cattle_raid the_prince npc_arjuna brihannala$/,          // (he takes his bow from the shami tree and is Arjuna again)
  /^ch12_deed_herds_of_matsya \w+ npc_\w+ (kanka|ballava|tantipala|granthika)_armoured$/,          // (the king has put them in armour)
  /^ch12_the_blood_on_the_dice thrones npc_\w+ (royal_white|draupadi_royal)$/];          // (they sit there as kings, and are named a line later)
const used = new Set(), seven = /^npc_(yudhishthira|bhima|arjuna|nakula|sahadeva|draupadi|kunti|krishna)$/; let hiding = 0;
for (const f of fs.readdirSync(M).filter((x) => /^ch.*\.json$/.test(x)).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(M, f))), who = new Map(); if (!d.stages) continue;
  const spawns = (o, st) => { if (!o || typeof o !== 'object') return; if (o.do === 'spawn_npc' && seven.test(o.npc || '')) { const n = { npcId: o.npc, model: o.model }, h = inHiding(n, d.id), key = `${d.id} ${st} ${o.npc} ${o.model}`;
      if (h) { hiding++; who.set(o.id, o.npc); } else { const x = OPEN.findIndex((r) => r.test(key)); if (x >= 0) used.add(x); else is(`${key}: his name is hidden, his crown is not`, name(o.npc, { mission: d.id, stage: st, stages: d.stages.map((q) => q.id), talk: null, line: 0 }), null); if (x < 0) is(`${key}: a disguise that the list of models does not know`, /disguise|^kanka|^brihann|^ballava|^granthika|^tantipala|porter|dancer|attendant|sairandhri|_master$|^snataka_|_exile$|deerskin/.test(o.model || ''), false); } }
    for (const v of Object.values(o)) spawns(v, st); };
  for (const s of d.stages) spawns(s, s.id);
  // a weapon that a scene puts into his hand is the act's own, not the one on his back
  for (const c of convs(d)) for (const l of c.lines || []) for (const a of l.acts || []) if (who.has(a.id) && /bow$|^(aim|shoot|hold)_|fight|spar/.test(a.act) && a.act !== 'bow_head') is(`${d.id} ${c.id}: ${a.id} ${a.act} brings what he holds`, !!(ACTS[a.act] && (ACTS[a.act].props || !/bow/.test(a.act))), true);
}
is('every one left out is still there', used.size, OPEN.length); is('people in hiding', hiding > 20, true);
is('Krishna elsewhere is himself', inHiding({ npcId: 'npc_krishna', model: 'krishna' }, 'ch05_the_bow_contest'), false); is('a king is not in hiding', inHiding({ npcId: 'npc_yudhishthira', model: 'king' }, 'ch08_the_nishada_king'), false); is('nor is a real brahmin', inHiding({ npcId: 'npc_dhaumya', model: 'brahmin' }, 'ch12_the_festival_of_brahma'), false); is('the raid', ARMED.has('ch12_the_cattle_raid') && HIDING.has('brihannala'), true);
{ // (townsfolk.js wants the page's workers, which only a built page has: left empty)
  const empty = { name: 'e', setup: (b) => b.onResolve({ filter: /\.gen\.txt$/ }, (a) => ({ path: a.path, namespace: 'e' })) || b.onLoad({ filter: /./, namespace: 'e' }, () => ({ contents: '', loader: 'text' })) }, file = path.join(path.dirname(fileURLToPath(import.meta.url)), `.zz_disguise_${process.pid}.mjs`);
  await build({ stdin: { contents: "export { plainClothes, kingly } from './src/game/townsfolk.js';", resolveDir: path.dirname(file) }, bundle: true, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], external: ['three', 'three/*'], loader: { '.txt': 'text' }, plugins: [empty], outfile: file, logLevel: 'error' });
  let plainClothes, kingly; try { ({ plainClothes, kingly } = await import(file)); } finally { fs.rmSync(file, { force: true }); }
  // the body: what goes, and what stays; the simple body of the distance loses the same
  const root = new THREE.Group(), parts = ['Skin', 'Dhoti', 'hair_cap', 'mukuta_band', 'bow', 'quiver_body', 'armlet.L', 'bracer.R', 'necklace1'], geo = new THREE.BufferGeometry(), runs = parts.map((p, i) => ({ name: p, mat: 'x', v0: i * 3, v1: i * 3 + 3 }));
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(parts.length * 9), 3)); geo.setIndex(parts.flatMap((_, i) => [i * 3, i * 3 + 1, i * 3 + 2])); geo.userData.runs = runs;
  for (const p of parts) { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'x' })); m.name = p; root.add(m); }
  const rig = { root, far: { mesh: new THREE.Mesh(geo) } }; is('six things go', plainClothes(rig, true), 6); is('skin, cloth and hair stay', root.children.map((c) => c.name).join(), 'Skin,Dhoti,hair_cap'); is('the simple body too', rig.far.mesh.geometry.index.count, 9);
  // ---- Karna is no king before the priest has said it, and one from then on, in the scene itself, after a reload and in every later chapter
  const DAY = 'ch02_karnas_challenge', K = (mission, stage, talk = null, line = 0) => crownless('npc_karna', { mission, stage, stages: JSON.parse(fs.readFileSync(path.join(M, mission + '.json'))).stages.map((q) => q.id), talk, line });
  is('no crown on the day of arms, at the stranger', K('ch02_crowd_guard', 'the_stranger'), true); is('none at his challenge', K(DAY, 'challenge'), true); is('none while the things are fetched', K(DAY, 'fetch_rites'), true);
  is('none before the scene', K(DAY, 'consecration'), true); is('none as the priest speaks', K(DAY, 'consecration', 'c_consecration', 0), true); is('crowned at the next line', K(DAY, 'consecration', 'c_consecration', 1), false);
  is('crowned at the gate', K(DAY, 'find_adhiratha'), false); is('crowned in his father\'s street', K(DAY, JSON.parse(fs.readFileSync(path.join(M, DAY + '.json'))).stages.at(-1).id), false); is('nobody else is asked', crownless('npc_duryodhana', { mission: DAY, stage: 'challenge', stages: ['challenge'] }), false); is('with no mission he is a king', crownless('npc_karna', null), false);
  { let n = 0; const early = new Set(); for (const f of fs.readdirSync(M).filter((x) => /\.json$/.test(x))) { const d = JSON.parse(fs.readFileSync(path.join(M, f))); for (const s of d.stages || []) for (const a of s.on_enter || []) if (a.do === 'spawn_npc' && a.npc === 'npc_karna') { const no = crownless('npc_karna', { mission: d.id, stage: s.id, stages: d.stages.map((q) => q.id), talk: null, line: 0 }); n++; if (no) early.add(d.id); if (/king/.test(a.model)) is(`${d.id} ${s.id}: called a king, he has his crown`, no, false); } } is('where he comes without it', [...early].sort().join(), [...BEFORE_KING, DAY].sort().join()); is('all his comings were asked', n > 50, true); }
  { const root = new THREE.Group(), parts = ['mb_male', 'blouse_kavacha', 'earring_L', 'bow', 'mukuta', 'mukuta_gem.003', 'armlet_L.001'], geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(parts.length * 9), 3)); geo.setIndex(parts.flatMap((_, i) => [i * 3, i * 3 + 1, i * 3 + 2])); geo.userData.runs = parts.map((p, i) => ({ name: p, mat: 'Gold', v0: i * 3, v1: i * 3 + 3 }));
    for (const p of parts) { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ name: 'Gold' })); m.name = p.replace('.', ''); m.userData.name = p; root.add(m); } const r = { root, far: { mesh: new THREE.Mesh(geo) } }, seen = () => root.children.filter((c) => c.visible && !c.userData.away).length;
    kingly(r, false); is('crown and armlets go, his armour, earrings and bow stay', [seen(), r.far.mesh.geometry.index.count].join(), '4,12'); kingly(r, false); is('asked twice it is the same', [seen(), r.far.mesh.geometry.index.count].join(), '4,12'); kingly(r, true); is('and come back', [seen(), r.far.mesh.geometry === geo].join(), '7,true'); is('the shape all share is whole', geo.index.count, 21); } }
const G = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'src/game/game.js'), 'utf8'); is('the game asks it when a body is loaded, and when it is put on', /n\.hides = inHiding\(n, .*if \(n\.hides\) n\.plain = true/.test(G) && /plainClothes\(rig, n\.hides \|\| inBark\(n\)\)/.test(G), true);
is('it asks for his crown when a body is put on, and as the scene goes on', /if \(crownless\(n\.npcId, storyAt\(this\)\)\) kingly\(rig, false\)/.test(G) && /hideNames\(this, kingly\)/.test(G), true);
console.log(bad ? `DISGUISE: ${bad} of ${n} FAILED` : `PASSED: ${n} names and clothes`); process.exit(bad ? 1 : 0);
