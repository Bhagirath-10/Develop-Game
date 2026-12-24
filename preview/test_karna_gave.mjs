// Karna without the armour and the earrings he gave away (src/game/karna_gave.js): when, and which parts.   node preview/test_karna_gave.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { karnaGave, KarnaGave, bodyKey, fileOf, leaveOut, GIFT, STAGE, TALK, LINE } from './src/game/karna_gave.js';
globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || ((f) => setTimeout(f, 0));
const M = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'missions'), load = (id) => JSON.parse(fs.readFileSync(path.join(M, id + '.json'))); let bad = 0, n = 0;
const is = (what, got, want) => { n++; if (got !== want) { bad++; console.log(`FAIL ${what}: ${got}, wanted ${want}`); } };
const d = load(GIFT), stages = d.stages.map((s) => s.id), talk = d.dialogue.find((c) => c.id === TALK), order = ['ch11_the_cattle_expedition', 'ch11_the_golden_plough', GIFT, 'ch11_after_it'];
is('the gift has its stage', stages.includes(STAGE), true); is('the line is his: here it is', talk.lines[LINE].speaker === 'npc_karna' && /warm/i.test(talk.lines[LINE].text.en), true);
const at = (stage, more = {}) => karnaGave({ mission: GIFT, stage, stages, order, ...more }), m = (mission, done = false) => karnaGave({ mission, stage: 'x', stages: [], order, done });
for (const s of ['the_dream', 'noon', 'the_brahmin']) { is(`${s}: he has them`, at(s), false); is(`${s}, played again later: he has them`, at(s, { done: true }), false); }
is('the gift begins', at(STAGE), false); is('he cuts', at(STAGE, { talk: TALK, line: 0 }), false); is('here, still warm', at(STAGE, { talk: TALK, line: LINE }), true); is('the talk is over', at(STAGE, { heard: true }), true);
is('on the way home', at('home'), true); is('in the evening', at('evening'), true); is('Retry from the brahmin', at('the_brahmin', { heard: false }), false);
is('chapter 2', m('ch02_karnas_challenge'), false); is('chapter 2 played again', m('ch02_karnas_challenge', true), false); is('chapter 10', m('ch10_the_doorkeeper', true), false);
is('chapter 11 before it', m('ch11_the_golden_plough', true), false); is('chapter 11 after it', m('ch11_after_it'), true);
for (const id of ['ch12_the_cattle_raid', 'ch13_the_mother_at_the_river', 'ch15_karna_takes_the_field', 'ch16_the_sunken_wheel']) is(id, m(id), true);
is('free play before', m(null), false); is('free play after', m(null, true), true); is('a side story before', m('side_job_gopa'), false); is('a side story after', m('side_job_gopa', true), true);
// the name of the body: only his, and only then
const flags = new Map(), g = { bus: { on() {} }, runner: { state: 'idle' }, hub: { flags } }; new KarnaGave(g);
const U = 'assets/chars/karna/karna.glb'; is('his body before', bodyKey(U), U); flags.set('ch11.done', true); const K = bodyKey(U);
is('his body after', K !== U && fileOf(K) === U, true); for (const o of ['assets/chars/vikarna/vikarna.glb', 'assets/chars/arjuna/arjuna.glb']) is(`${o} stays`, bodyKey(o), o);
// the parts: the earrings go, the armour stays and becomes the skin of his chest.  A trunk of skin (a round of 17 cm) with
// a hole, and over it an armour of two layers, 10.5 and 7.5 mm out, 2.5 cm wider than the hole
const R = 0.17, wide = 72, high = 48, H = 0.7, body = (r, from, to, turn = 1, base = 0) => { const pos = [], nor = [], idx = []; for (let y = 0; y <= high; y++) for (let a = 0; a < wide; a++) { const t = (a / wide) * 6.2832; pos.push(Math.sin(t) * r, 1 + (y / high) * H, Math.cos(t) * r); nor.push(Math.sin(t) * turn, 0, Math.cos(t) * turn); }
  for (let y = 0; y < high; y++) for (let a = 0; a < wide; a++) if (y >= from && y < to) { const p = y * wide + a, q = y * wide + ((a + 1) % wide), u = p + wide, v = q + wide; idx.push(...[p, q, v, p, v, u].map((k) => k + base)); } return { pos, nor, idx }; };
const mesh = (name, mat, list) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((l) => l.pos), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(list.flatMap((l) => l.nor), 3)); g.setIndex(list.flatMap((l) => l.idx)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: mat })); m.name = name; return m; };
const n1 = (high + 1) * wide, low = body(R, 0, 14), top = body(R, 34, high); low.idx.push(...top.idx);
const make = () => { const root = new THREE.Group(), box = (name, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), new THREE.MeshStandardMaterial({ name: mat })); m.name = name; root.add(m); }; root.add(mesh('mb_male', 'Human.body_glb', [low]), mesh('blouse_kavacha', 'Kavacha_glb', [body(R + 0.0105, 12, 36), body(R + 0.0075, 12, 36, -1, n1)])); for (const [a, b] of [['earring_L', 'Gold.001'], ['earring_R', 'Gold.001'], ['earring_gem001', 'KundalaRuby_glb'], ['necklace', 'Gold.001'], ['mukuta', 'Gold.002'], ['bow', 'Wood_glb']]) box(a, b); return root; };
const first = (o, idx) => idx.filter((_, k) => idx[k - (k % 3)] < n1);          // (people.js noLining does it by the bones)
const names = (r) => r.children.map((o) => o.name).join(' '), was = make(); is('nothing is touched before', await leaveOut(was, U, first), 0); is('all on him before', names(was).includes('blouse_kavacha earring_L'), true);
const root = make(), shell = root.children[1]; is('the earrings are left out', await leaveOut(root, K, first), 3); is('the rest is on him', names(root), 'mb_male chest_skin necklace mukuta bow'); is('and it is known', root.userData.gave, true);
is('the chest is skin', /^Human\.body/.test(shell.material.name) && shell.material.metalness === 0 && !!shell.geometry.attributes.color, true); is('its lining is gone, and what lay over his own skin', [...shell.geometry.index.array].every((i) => i < n1) && shell.geometry.index.count <= 24 * wide * 6 && shell.geometry.index.count >= 20 * wide * 6, true); const C = root.userData.chest; is('no step at the edge', C.gaps === 0 && C.step_mm[2] <= 1, true);
let hole = 0, under = -1; const P = shell.geometry.attributes.position; for (let i = 0; i < n1; i++) { const y = Math.floor(i / wide), r = Math.hypot(P.getX(i), P.getZ(i)) - R; if (y >= 14 && y <= 34) hole = Math.max(hole, Math.abs(r)); else if (y >= 12 && y <= 36) under = Math.max(under, r); }
is('flush in the hole, to a millimetre', hole < 0.001, true); is('under his own skin beside it', under < 0, true); is('and nothing thrown about', [...P.array].every(Number.isFinite), true);
console.log(bad ? `KARNA: ${bad} of ${n} FAILED` : `PASSED: ${n}`); process.exit(bad ? 1 : 0);
