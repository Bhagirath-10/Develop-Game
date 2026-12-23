// Where a person of the story was set down no beast of the streets (life.js) stands within 3 m: a cow stood between the
// physician and the hero and hid them both.  It goes while the player is still far, or as a scene begins (another picture),
// never before his eyes: outside a scene only where no beast is drawn yet (animals.far).
const ROOM_M = 3;

export class TalkRoom {
  constructor(g) { this.g = g; this.homes = new Map(); }
  tick(animals) {
    const g = this.g, h = g.heroF0(), far = (animals.far ?? 80) + ROOM_M + 2;
    for (const id of this.homes.keys()) { const n = g.npcs.get(id); if (!n || n.gone) this.homes.delete(id); }
    for (const n of g.npcs.values()) {
      if (n.gone || !n.home || this.homes.has(n.id)) continue; const d = Math.hypot(n.home.x - h.x, n.home.z - h.z); if (g.cine ? d > 12 : d < far || d > far + 60) continue;
      this.homes.set(n.id, n.home); const q = g.sceneOf(n.home.clone());
      if ([...(animals.live || new Map()).values()].some((a) => Math.hypot(a.o.position.x - q.x, a.o.position.z - q.z) < ROOM_M)) g.world.nearAt = null;          // (world.js updateTrees: who is near is asked again)
    }
  }
  has(x, z) { for (const home of this.homes.values()) { const c = this.g.sceneOf(home.clone()); if ((c.x - x) ** 2 + (c.z - z) ** 2 < ROOM_M * ROOM_M) return true; } return false; }
}
