// The acting audit: every mission's people, tasks and lines, and what each one does on screen now
// (src/game/acting_rules.js, the same rules the game runs).  Before wave 8 every one of them stood in a plain idle
// (a horse or a herd was a man standing, a rider stood on the ground, the archers held no bow, the fighters no weapon,
// sit / sleep / pray_at_fire / work / stand_guard did nothing, no one moved a hand while talking).
//   node preview/report_acting.mjs            prints the summary; writes preview/out/acting/audit.json
// Also imported by test_acting.mjs (audit()).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { roleOf, taskAct, lineAct, ACT_IDS, NO_MODEL } from './src/game/acting_rules.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MISSIONS = path.join(HERE, '..', 'game', 'missions');
// words in a line that name a deed the rules may not show (listed for a person to look at, not counted as fixed)
const DEEDS = /\b(throws?|lifts?|wrestles?|dances?|embraces?|kneels?|weeps?|falls?|rides?|drives?|shoots?|draws?|bows (to|low|down)|touch(es)? .*feet|dice)\b/i;

export function audit() {
  const out = { missions: 0, spawns: 0, tasks: 0, lines: 0, performs: 0, anims: 0, fixed: {}, notFixed: [], partial: [], deeds: [], byAct: {}, byGesture: {}, scenes: [] };
  const add = (o, k) => { o[k] = (o[k] || 0) + 1; };
  for (const f of fs.readdirSync(MISSIONS).filter((x) => x.endsWith('.json')).sort()) {
    const m = JSON.parse(fs.readFileSync(path.join(MISSIONS, f), 'utf8')); out.missions++;
    const spawns = new Map(); const scene = { id: m.id, people: [], tasks: [], lines: 0, gestures: {} };
    const acts = [];
    const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.do) acts.push(x); Object.values(x).forEach(walk); } };
    walk(m.stages); walk(m.dialogue); walk(m.outcomes);
    for (const a of acts) {
      if (a.do === 'spawn_npc') {
        out.spawns++;
        const r = roleOf(a.model, a.id, a.npc); spawns.set(a.id, r);
        const what = r.animal ? `animal:${r.animal}` : r.mount ? `${r.mount}+${r.act}` : r.act;
        add(out.byAct, what); scene.people.push(`${a.id} (${a.model}): ${what}`);
        if (r.noModel) out.notFixed.push({ mission: m.id, id: a.id, model: a.model, why: 'no model of it in the preview yet (a man stands for it)' });
        else if (r.stand) out.partial.push({ mission: m.id, id: a.id, model: a.model, why: `played by a ${r.animal} (no ${r.stand} model yet)` });
        else if (/elephant/.test(a.model || '')) out.partial.push({ mission: m.id, id: a.id, model: a.model, why: 'on foot: no elephant model yet' });
        else add(out.fixed, r.animal ? 'animal' : r.mount ? 'mounted' : r.act === 'idle' ? 'plain' : 'role');
      } else if (a.do === 'set_npc_task') {
        out.tasks++;
        const r = spawns.get(a.id) || roleOf(null, a.id, null); const t = taskAct(a.task, r);
        scene.tasks.push(`${a.id}: ${a.task} -> ${t || r.act}`);
        add(out.fixed, t ? 'task:' + a.task : 'task:moves');
      } else if (a.do === 'perform') { out.performs++; add(out.fixed, 'perform'); }
    }
    for (const c of m.dialogue || []) for (const l of c.lines || []) {
      out.lines++; if (l.anim) out.anims++;
      if (l.speaker === 'narrator') continue;
      const g = lineAct(l); add(out.byGesture, g); add(scene.gestures, g);
      const en = (l.text && l.text.en) || '';
      if (DEEDS.test(en) && !l.anim) out.deeds.push({ mission: m.id, conv: c.id, speaker: l.speaker, gesture: g, text: en });
    }
    scene.lines = (m.dialogue || []).reduce((s, c) => s + (c.lines || []).length, 0);
    out.scenes.push(scene);
  }
  out.actIds = ACT_IDS.length; out.noModelRule = String(NO_MODEL);
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = audit();
  const dir = path.join(HERE, 'out', 'acting'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'audit.json'), JSON.stringify(a, null, 1));
  console.log(`missions ${a.missions}, people spawned ${a.spawns}, tasks ${a.tasks}, lines ${a.lines} (anim ${a.anims}), performs ${a.performs}`);
  console.log('fixed:', JSON.stringify(a.fixed));
  console.log('what the people do:', JSON.stringify(Object.entries(a.byAct).sort((x, y) => y[1] - x[1]).slice(0, 40)));
  console.log('gestures of the lines:', JSON.stringify(Object.entries(a.byGesture).sort((x, y) => y[1] - x[1])));
  console.log(`not fixed (${a.notFixed.length}):`, JSON.stringify([...new Set(a.notFixed.map((x) => x.model))]));
  console.log(`partly (${a.partial.length}):`, JSON.stringify([...new Set(a.partial.map((x) => `${x.model}: ${x.why}`))]));
  console.log(`lines naming a deed with no anim of their own (${a.deeds.length}), e.g.:`); for (const d of a.deeds.slice(0, 12)) console.log(`  ${d.mission} ${d.conv} ${d.speaker} [${d.gesture}] ${d.text}`);
}
