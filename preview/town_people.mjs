// The town's own people (city_life.js) stay away from a browser that a test drives, unless the address says city=on.  So the plays and the loads of the scenes were
// measured in towns without walkers, and a player has them.  CITY=1 before a test lets them come; without it everything is as it was, so that old and new numbers can be compared.
export const cityOn = process.env.CITY === '1' ? '&city=on' : '';
// How it is with them now: how many are out, wanted and at most, whether the town is awake there, how many of the story stand within 45 m (each takes the place of one), how far off those are whom the picture shows (before the camera, behind no house), who of them is afraid (and what they do), who stands within 7 m of the hero
export const townNow = (page) => page.evaluate(() => {
  const W = window.__preview, A = W.city; if (!A) return { town: 'no city' }; const S = A.state(), L = A.people(), C = W.three.camera, V = C.position.constructor, G = W.game && W.game._game, FEAR = ['flee', 'afraid', 'cower', 'brave', 'stepping', 'dodge'], fear = {};
  const seen = L.filter((p) => { const v = new V(p.x, p.y + 1, p.z).project(C); return p.seen && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; }).map((p) => Math.round(p.d)).sort((a, b) => a - b); for (const p of L) if (FEAR.includes(p.mode)) fear[p.mode] = (fear[p.mode] || 0) + 1;
  return { town: L.length, wanted: S.want, most: S.most, alive: S.alive === undefined ? null : +(+S.alive).toFixed(2), bodies: S.slots, story_45m: G ? [...G.npcs.values()].filter((n) => n.loaded && !n.gone && n.obj && n.obj.visible && Math.hypot(n.pos.x - G.heroF0().x, n.pos.z - G.heroF0().z) < 45).length : null, allowed: !!S.allowed, place: S.place, seen, fear, within_7m: L.filter((p) => p.d < 7).length, scene: !!(G && G.cine) };
}).catch((e) => ({ town: String(e).slice(0, 120) }));
// Who of the town stops the hero, and for how long: every frame in which his own step (on foot, in the saddle, on the car) was refused by one of the town's people or beasts (state.blocked, main.js), put together to stops (a pause of 1 s ends one).
export const watchTown = (page) => page.evaluate(() => {
  const g = window.__preview.game._game, A = g.city, W = (window.__stops = { stops: [], beside_s: 0, played_s: 0, frames: 0 }), was = A.bump; let who = null, t = g.simT;
  A.bump = function (...a) { const r = was.apply(this, a); if (r) who = r; return r; };
  const look = () => {
    const now = g.simT, dt = Math.min(0.3, now - t); if (dt > 0) {
      t = now; W.frames++; W.played_s += dt; const p = g.state.pos; if (A.live.some((n) => Math.hypot(n.obj.position.x - p.x, n.obj.position.z - p.z) < 3)) W.beside_s += dt;
      if (who && g.state.blocked === who) { let s = W.stops[W.stops.length - 1]; if (!s || s.who !== who || now - s.last > 1) { const q = g.heroF0(); W.stops.push(s = { who, at_s: +now.toFixed(1), at: [Math.round(q.x), Math.round(q.z)], stage: g.runner.ctx ? g.runner.ctx.stageId : null, held_s: 0 }); } s.held_s += dt; s.last = now; } who = null;
    }
  }, up = A.h.update; A.h.update = function (...a) { const r = up.apply(this, a); look(); return r; };          // (after his step of this frame)
}).catch((e) => console.log(`the town cannot be watched: ${String(e).slice(0, 200)}`));
export const townStops = (page) => page.evaluate(() => { const W = window.__stops; return W && { played_s: Math.round(W.played_s), beside_a_walker_s: Math.round(W.beside_s), stopped_by_them_s: +W.stops.reduce((a, s) => a + s.held_s, 0).toFixed(1), stops: W.stops.map((s) => ({ who: s.who, stage: s.stage, at_s: s.at_s, at: s.at, held_s: +s.held_s.toFixed(1), from_first_to_last_s: +(s.last - s.at_s).toFixed(1) })) }; }).catch((e) => ({ error: String(e).slice(0, 120) }));
