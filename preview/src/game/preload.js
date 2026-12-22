// The people of the next stages are read in while the player plays this one, so a second wave, a robber round the
// corner or a teacher stands there at once and not after some seconds as an empty place.  One at a time, in the order
// they come, only bodies that are on the phone already, and no more than the store keeps (people.js bodies).
import { castFor } from './cast.js';

export class Preload {
  constructor(g) {
    this.g = g; this.want = []; this.busy = false; this.made = [];
    g.bus.on('StageStarted', (e) => this.stage(e.stageId));
    g.bus.on('MissionEnded', () => { this.want = []; });
  }
  stage(id) {
    const c = this.g.runner.ctx; if (!c || !c.def || !c.def.stages) return;
    const st = c.def.stages, i = Math.max(0, st.findIndex((s) => s.id === id)); const ids = [];
    const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.do === 'spawn_npc') ids.push(o); Object.values(o).forEach(walk); } };
    walk(st.slice(i, i + 3));
    const near = { npcs: new Map(), c: this.g.c }; const out = [];
    for (const s of ids) {
      const spec = castFor(near, { npcId: s.npc, model: s.model, localId: s.id, entityId: s.id }, null, null);
      if (spec && spec.char && !out.includes(spec.char)) out.push(spec.char);
    }
    this.want = out.slice(0, this.g.c.bodiesKept ? Math.max(4, this.g.c.bodiesKept() - 6) : 8); this.next();
  }
  next() {
    if (this.busy || !this.want.length || !this.g.c.prepareCharacter) return;
    const id = this.want.shift(); const ch = this.g.manifest.characters.find((x) => x.id === id);
    if (!ch || (this.g.c.bodyHere && !this.g.c.bodyHere(id))) { this.next(); return; }
    this.busy = true;
    this.g.c.prepareCharacter(this.g.c.base + ch.glb, ch.colours).then(() => this.made.push(id)).catch(() => null).finally(() => { this.busy = false; if (this.made.length > 60) this.made.splice(0, 30); setTimeout(() => this.next(), 250); });
  }
}
