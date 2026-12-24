// Karna gives away the armour and the earrings he was born with (chapter 11, "The Armour and the Earrings"), and never has
// them again: his body is made without them from the words "Here. Still warm" on, in every later mission and scene, and in
// free play once that mission is behind the player.  Played again from before it, he has them.  The armour becomes
// the skin of his chest (karna_skin.js), the earrings are left out.  people.js asks bodyKey for the name a body is
// kept under.
import { shellToSkin } from './karna_skin.js';

export const GIFT = 'ch11_the_armour_and_the_earrings', STAGE = 'the_gift', TALK = 'c_given', LINE = 1;
const TAG = '#gave', HIS = /(^|\/)karna\.glb$/;

// c = { mission, stage, stages: [ids in order], talk: id of the running talk, line, heard: that talk is over, order: [the
// story's missions in order], done: the mission of the gift is behind the player }
export function karnaGave(c) {
  const m = c.mission, ch = m && /^ch(\d\d)_/.exec(m); if (!ch) return !!c.done;          // free play, a side story
  if (m === GIFT) { const at = c.stages.indexOf(STAGE), now = c.stages.indexOf(c.stage); return now > at || (now === at && (!!c.heard || (c.talk === TALK && c.line >= LINE))); }
  if (Number(ch[1]) !== 11) return Number(ch[1]) > 11;
  const i = (c.order || []).indexOf(m), k = (c.order || []).indexOf(GIFT); return i >= 0 && k >= 0 ? i > k : false;
}

let ask = null, ahead = false;
export const bodyKey = (url) => (HIS.test(url) && (ahead || (ask && ask())) ? url + TAG : url);
export const fileOf = (key) => (key.endsWith(TAG) ? key.slice(0, -TAG.length) : key);
// the earrings are left out; the armour becomes the skin that is missing under it (karna_skin.js)
export async function leaveOut(root, key, outside, gain) {
  if (!key.endsWith(TAG)) return 0; const out = []; let shell = null, body = null;
  root.traverse((o) => {
    if (!o.isMesh) return; const mats = [o.material].flat(), of = (r) => mats.some((m) => m && r.test(m.name || ''));
    if (/kavacha/i.test(o.name) || of(/kavacha/i)) shell = o; else if (/^earring/i.test(o.name)) out.push(o); else if (of(/^human\.body/i)) body = o;
  });
  for (const o of out) { o.parent.remove(o); o.geometry.dispose(); }
  root.userData.gave = true; if (shell && body) root.userData.chest = await shellToSkin(shell, body, outside, gain); return out.length;
}

// in the game: who stands there as Karna gets the other body, in the gift with the cut of the picture, else out of sight
export class KarnaGave {
  constructor(g) { this.g = g; this.t = 0; ask = () => this.now(); g.bus.on('DialogueLine', (e) => { if (e.conversation === TALK) this.update(1); }); }
  now() {
    const g = this.g, c = g.runner && g.runner.state !== 'idle' && g.runner.ctx, t = g.runner && g.runner.dialogue, cur = c && t && t.cur;
    return karnaGave({ mission: c ? c.def.id : null, stage: c && c.stageId, stages: c ? c.def.stages.map((s) => s.id) : [], talk: cur ? cur.conv.id : null, line: cur ? t.line : 0, heard: !!(c && c.finishedConversations.has(TALK)),
      order: g.campaign ? g.campaign.order.map((m) => m.id) : [], done: !!(g.hub.flags.get(GIFT + '.done') || g.hub.flags.get('ch11.done')) });
  }
  update(dt) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.5; const g = this.g, c = g.runner && g.runner.ctx, scene = !!(c && c.def.id === GIFT && c.stageId === STAGE); let want = null;
    for (const n of g.npcs.values()) {
      if (n.gone || !n.rig || n.rig.bodyId !== 'karna') continue; if (want === null) want = this.now();
      const has = !!n.rig.root.userData.gave;
      if (n.rigGave && !!n.rigGave.root.userData.gave !== !has) n.rigGave = null;
      // (the body for the gift is made ready while he speaks with the brahmin)
      if (has === want && !(scene && !want)) continue;
      if (!n.rigGave) { if (!n.givingT) { n.givingT = true; ahead = scene || want; const p = g.bodyFor(n, 'karna'); ahead = false; p.then((r) => { if (n.gone) return; n.rigGave = r; }).catch(() => null).finally(() => { n.givingT = false; }); } continue; }
      if (has === want || (!scene && g.swap.seen(n.obj.getWorldPosition(n.obj.position.clone())))) continue;
      const r = n.rigGave; n.rigGave = null; g.swap.put(n, r);
    }
  }
}
