// No raw id over a head, before a line or in "Talk: ...": over two men of Kampilya's market stood "Obj market gossips 2" and "3".
// By data, over all missions and without a picture.        node preview/test_raw_names.mjs
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { Hud } from './src/game/hud.js'; import * as talk from './src/game/talk_verbs.js';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'missions');
let bad = 0, n = 0; const ok = (c, t, x) => { n++; if (!c) bad++; console.log(`${c ? 'ok  ' : 'FAIL'} ${t}${c || x === undefined ? '' : ' ' + JSON.stringify(x)}`); };
const hud = (lang) => ({ lang, name(id) { return Hud.prototype.name.call({ lang }, id); } }), en = hud('en'), hi = hud('hi'), person = /^(npc|p)_/;
const RAW = /_|^(obj|set|loc|item|npc)\b/i, ids = new Map(), groups = new Map();          // (who has a name: id -> the first mission that names him; groups of the world who are spoken to)
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const D = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), spawned = new Map(), all = [];
  (function walk(o) { if (!o || typeof o !== 'object') return; if (!Array.isArray(o)) all.push(o); for (const v of Object.values(o)) walk(v); })(D);
  for (const o of all) if (o.do === 'spawn_npc') spawned.set(o.id, o.npc);
  const add = (id) => { if (typeof id === 'string' && id && !ids.has(id)) ids.set(id, D.id); };
  for (const o of all) {
    if (o.do === 'spawn_npc') add(o.npc); if (o.speaker && !['narrator', 'hero'].includes(o.speaker)) add(o.speaker); for (const c of Array.isArray(o.candidates) ? o.candidates : []) add(c.npc);
    if (o.type === 'talk_to' && o.target && !spawned.has(o.target)) { add(o.target); if (!person.test(o.target)) groups.set(o.target, `${D.id}/${o.id}`); }
  }
}
ok(ids.size > 300 && groups.size > 0, `${ids.size} people of the missions have a name, ${groups.size} of them stand for a group of the world`);
const wrong = [...ids].filter(([id]) => !en.name(id) || !hi.name(id) || RAW.test(en.name(id)) || RAW.test(hi.name(id))); ok(!wrong.length, 'each has one in English and Hindi, and none is his id', wrong.map(([id, m]) => [m, id, en.name(id), hi.name(id)]));
const same = [...groups].filter(([id]) => !/[\u0900-\u097f]/.test(hi.name(id))); ok(!same.length, 'a group who is spoken to has a Hindi name in Hindi letters', same);
const none = ['obj_nobody_knows', 'set_market_row', 'loc_kampilya_market', 'echo_bandit'].filter((id) => en.name(id) || hi.name(id)); ok(!none.length, 'an id that is no person\'s and has no name gives none at all', none.map((id) => en.name(id)));
ok(en.name('npc_s_some_new_guard') === 'Some new guard', 'a person of the roster without a name of his own still has one from his id'); ok(!en.name(null) && !en.name(''), 'nobody has no name');
ok(Hud.prototype.named('Talk', en.name('obj_nobody_knows')) === 'Talk', 'the prompt then says the verb alone', Hud.prototype.named('Talk', en.name('obj_nobody_knows')));
const over = talk.nameOver || ((x, h) => h.name(x.npcId)), g = { npcId: 'obj_market_gossips', group: 'obj_market_gossips' };
ok(over(g, en, new Set(['obj_market_gossips'])) === 'Gossip', 'over one of a group a name stands while a goal is about them', over(g, en, new Set(['obj_market_gossips']))); ok(over(g, en, new Set(['npc_bhima'])) === '', 'and none any more when it is done', over(g, en, new Set()));
ok(over({ npcId: 'npc_bhima', group: 'x' }, en, new Set()) === en.name('npc_bhima'), 'who has a name of his own keeps it, in a group too');
{ const src = fs.readFileSync(path.join(DIR, '..', '..', 'preview', 'src', 'game', 'game.js'), 'utf8'), at = src.indexOf('updateTags() {'), body = src.slice(at, at + 6000); ok(at > 0 && !/hud\.name\(n\.npcId\)/.test(body.slice(0, body.indexOf('_dist = dist'))), 'the names over the heads are asked for there and nowhere else'); }
console.log(bad ? `FAILED ${bad} of ${n}` : `PASSED ${n}`); process.exit(bad ? 1 : 0);
