// Karna without the armour and the earrings he gave away (src/game/karna_gave.js): when, and which parts.   node preview/test_karna_gave.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { karnaGave, KarnaGave, bodyKey, fileOf, leaveOut, GIFT, STAGE, TALK, LINE } from './src/game/karna_gave.js';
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
// the parts
const root = { userData: {}, kids: [], traverse(f) { [...this.kids].forEach(f); }, remove(o) { this.kids = this.kids.filter((x) => x !== o); } }, part = (name, mat) => root.kids.push({ isMesh: true, name, material: { name: mat }, parent: root, geometry: { dispose() {} } });
for (const [a, b] of [['mb_male', 'Human.body_glb'], ['blouse_kavacha', 'Kavacha_glb'], ['earring_L', 'Gold.001'], ['earring_R', 'Gold.001'], ['earring_gem001', 'KundalaRuby_glb'], ['necklace', 'Gold.001'], ['mukuta', 'Gold.002'], ['uttariya', 'Uttariya_glb'], ['bow', 'Wood_glb']]) part(a, b);
is('nothing left out before', leaveOut(root, U), 0); is('armour and earrings left out', leaveOut(root, K), 4); is('the rest is on him', root.kids.map((o) => o.name).join(' '), 'mb_male necklace mukuta uttariya bow'); is('and it is known', root.userData.gave, true);
console.log(bad ? `KARNA: ${bad} of ${n} FAILED` : `PASSED: ${n}`); process.exit(bad ? 1 : 0);
