// "Fists only": the words and the rule together.  "His friends want the pot. Fists only." and the hero stood there with his copper
// sword, the friends with theirs.  Every stage with a fight whose goal, hint, fail reason or tip says fists (bare hands, no blades) has
// the rule on that goal (params.fists / unarmed, player/fair_fight.js), and where the rule is, the words say it.  Then the rule itself:
// whose weapon goes, whose stays.  No browser.     node test_fists.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { code } from './doc21_world.mjs';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game/missions'), SAYS = /\bfists?\b|\bbare hands?\b|\bno (blades?|iron)\b|मुक्के|मुक्कों|घूँसे|घूँसों|खाली हाथ/i;
let bad = 0, n = 0; const check = (what, ok, more) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${what}${more === undefined ? '' : ': ' + JSON.stringify(more)}`); };
// the words say it, and the rule is not wanted
const FREE = { 'ch07_deed_captive_kings/hold_the_door': 'advice, not a ban: who kills a jailer is counted (jailers_killed) and answers for it' };
let fights = 0;
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), tips = d.fail_tips || {};
  for (const st of d.stages || []) {
    const D = (st.objectives || []).filter((o) => o.type === 'defeat'); if (!D.length) continue; const at = `${d.id}/${st.id}`;
    const words = [...D.map((o) => o.hud), ...(st.on_enter || []).filter((a) => a.do === 'show_hint').map((a) => a.text), ...(st.fail || []).flatMap((x) => [x.reason, tips[x.id]])].filter(Boolean).filter((t) => SAYS.test(t.en || '') || SAYS.test(t.hi || ''));
    const rule = D.filter((o) => (o.params || {}).fists || (o.params || {}).unarmed === true); if (!words.length && !rule.length) continue; fights++;
    if (FREE[at]) { check(`${at}: ${FREE[at]}`, words.length > 0 && !rule.length); continue; }
    check(`${at}: the words say it and the goal has the rule`, words.length > 0 && rule.length === D.length, words.length && rule.length === D.length ? rule.map((o) => o.params.fists || 'unarmed') : { words: words.map((t) => t.en), rule: rule.map((o) => o.id), goals: D.map((o) => o.id) });
    for (const o of rule) if (o.params.fists) check(`${at} ${o.id}: a known kind of the rule`, [true, 'all', 'mine'].includes(o.params.fists), o.params.fists);
  }
}
check('there are fights with fists to look at', fights >= 20, fights);

// ---- the rule
const M = await code(), T = M.THREE;
function fight(params, own = 'sword') {
  const mesh = (name) => { const m = new T.Mesh(); m.name = name; return m; };
  const man = (id) => { const root = new T.Group(); root.add(mesh('SpearWood')); return { id, localId: 'man', model: id === 'h' ? 'huntsman' : 'guard', rig: { root, bones: {} }, obj: new T.Group(), hp: 100, pos: new T.Vector3(), task: 'fight_player' }; };
  const men = [man('a'), man('h')], other = man('o'), def = { id: 'g', type: 'defeat', target: 'man', count: 2, params }, on = { v: true };
  const sys = { ctx: { runner: {} }, activeDefeat: () => (on.v ? [{ def }] : []), defeatEntities: () => men, hurtHero(x) { this.took = x; }, npcTask() {}, heroHp: 100 };
  const W = { drawn: true, current: own, holster() { this.drawn = false; } }, said = [];
  const h = { game: null, weapons: W, melee: {}, say: (k) => said.push(k), lang: () => 'en', ui: null }; const g = h.game = { sys, npcs: new Map([...men, other].map((x) => [x.id, x])), bus: { on() {} }, hud: {} };
  const F = h.fair = new M.FairFight(h), tac = Object.create(M.Tactics.prototype); Object.assign(tac, { h, log: [], diff: 'normal' }); tac.g; tac.kindOf = (x) => (/hunt/.test(x.model) ? 'archer' : 'soldier'); tac.standsForMany = () => false;
  for (const x of [...men, other]) tac.init(x); F.update(0.05); return { men, other, W, F, said, on, tac, sys, spear: (x) => x.rig.root.children[0].visible };
}
{
  const a = fight({ nonlethal: true, fists: 'all' }); check('all: his sword goes back, and he is told why', !a.W.drawn && a.said.includes('fair_fists'));
  check('all: the men have empty hands and strike with them', a.men.every((x) => x.unarmed && x.tac.K.weapon === 'fists' && !x.tac.K.shield && !a.spear(x)), a.men.map((x) => [x.tac.kind, x.tac.K.weapon]));
  check('all: a hunter without his bow comes near and strikes', a.men[1].tac.kind === 'bandit'); check('all: who is not of this fight keeps his', !a.other.unarmed && a.spear(a.other) && a.other.tac.K.weapon === 'sword');
  check('all: it is no lesson: nobody waits his turn, no blow is worth less', a.F.men.length === 0 && !a.F.fists());
  a.on.v = false; a.W.drawn = true; a.F.update(0.05); check('after it he may draw again', a.W.drawn);
}
{ const a = fight({ nonlethal: true, fists: 'mine' }); check('mine: his sword goes back, the other keeps his knife', !a.W.drawn && a.men.every((x) => !x.unarmed && a.spear(x) && x.tac.K.weapon !== 'fists')); }
{ const a = fight({ nonlethal: true, fists: 'mine', weapons_allowed: ['goad'] }, 'goad'); check('the goad of the driver stays in his hand', a.W.drawn); }
{ const a = fight({ fists: 'all' }); check('also where a blow could kill (the thieves of the iron)', !a.W.drawn && a.men.every((x) => x.unarmed)); }
{ // the numbers a mission gives its own fight: the toughs of the arena, whose bodies are wrestlers (200 to beat down with fists, 48 s and 5 of 100 prana left), and the knife that touched nobody
  const a = fight({ nonlethal: true, fists: 'all' }), b = fight({ nonlethal: true, fists: 'mine', men_hp: 105, men_poise: 80, blow: 1 }); a.sys.hurtHero(8); b.sys.hurtHero(8);
  check('men_hp, men_poise: his men only; blow: whole, for half without it', b.men.every((x) => x.maxHp === 105 && x.tac.poise === 80) && b.other.maxHp === 90 && a.men.every((x) => x.maxHp !== 105 && x.tac.poise !== 80) && a.sys.took === 4 && b.sys.took === 8, [b.men[0].maxHp, b.other.maxHp, a.sys.took, b.sys.took]); }
{ const a = fight({ unarmed: true }); check('unarmed: the men have none; what he has drawn himself is his own deed', a.W.drawn && a.men.every((x) => x.unarmed) && !!a.F.rule()); }
{ const a = fight({ nonlethal: true, fists: true }); check('the lesson of the first fight is as it was', !!a.F.fists() && !a.W.drawn && a.F.isMan(a.men[0]) && a.F.men.length === 1); }
{ const a = fight({ nonlethal: true }); check('a fight without the word: the sword stays', a.W.drawn && a.men.every((x) => !x.unarmed && a.spear(x)) && !a.F.rule()); }
console.log(bad ? `FAILED: ${bad} of ${n} checks` : `PASSED: ${n} checks, ${fights} fights with fists`); process.exit(bad ? 1 : 0);
