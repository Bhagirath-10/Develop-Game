// Bhishma's bed of arrows (src/game/arrow_bed.js): its cost, who stands where round it, which line brings what.
//   node preview/test_arrow_bed.mjs
import fs from 'node:fs';
import { arrowBed, stepBack, LIES_ON_ARROWS, givesPillow, givesWater } from './src/game/arrow_bed.js';
let bad = 0; const check = (n, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + n); if (!ok) bad++; };
let tris = 0; arrowBed().traverse((o) => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; });
check(`a bed is cheap: ${tris} triangles`, tris < 1500);
const B = { x: 10, z: 5 }, at = (p) => stepBack(p, B, 0);
check('who stands in the arrows steps out', !!at({ x: 10.3, z: 5.2 }) && Math.abs(at({ x: 10.3, z: 5.2 }).x - 10) > 1.7);
check('who stands well stays', at({ x: 12, z: 5 }) === null);
check('at the head too', !!at({ x: 10, z: 3.4 }) && at({ x: 10, z: 2.2 }) === null);
let k = 0;
for (const f of fs.readdirSync(new URL('../game/missions/', import.meta.url)).filter((x) => /\.json$/.test(x))) {
  const d = JSON.parse(fs.readFileSync(new URL('../game/missions/' + f, import.meta.url), 'utf8')); if (!d.stages || !d.dialogue) continue;
  const lies = d.stages.some((s) => (s.on_enter || []).some((e) => e.do === 'spawn_npc' && LIES_ON_ARROWS.test(e.model || '')));
  for (const [id, gives] of [['c_pillow', givesPillow], ['c_water', givesWater]]) {
    const c = d.dialogue.find((x) => x.id === id && x.lines.some((l) => l.speaker === 'npc_bhishma')); if (!c) continue; k++;
    const i = c.lines.findIndex((l, n) => gives({ conversation: id, index: n, speaker: l.speaker }));
    check(`${f} ${id}: he lies on the bed, and the words of line ${i + 1} are the arrow's`, lies && i >= 0 && /arrow/.test(c.lines[i].text.en));
  }
}
check('the pillow and the water are in the missions', k >= 4);
console.log(bad ? `FAILED: ${bad}` : 'PASSED'); process.exit(bad ? 1 : 0);
