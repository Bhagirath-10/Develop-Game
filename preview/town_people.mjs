// The town's own people (city_life.js) stay away from a browser that a test drives, unless the address says city=on.  So the plays and the loads of the scenes were
// measured in towns without walkers, and a player has them.  CITY=1 before a test lets them come; without it everything is as it was, so that old and new numbers can be compared.
export const cityOn = process.env.CITY === '1' ? '&city=on' : '';
// How it is with them now: how many are out and wanted, how far off those are whom the picture shows (before the camera, behind no house), who of them is afraid (and what they do), who stands within 7 m of the hero
export const townNow = (page) => page.evaluate(() => {
  const W = window.__preview, A = W.city; if (!A) return { town: 'no city' }; const S = A.state(), L = A.people(), C = W.three.camera, V = C.position.constructor, G = W.game && W.game._game, FEAR = ['flee', 'afraid', 'cower', 'brave', 'stepping', 'dodge'], fear = {};
  const seen = L.filter((p) => { const v = new V(p.x, p.y + 1, p.z).project(C); return p.seen && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1; }).map((p) => Math.round(p.d)).sort((a, b) => a - b); for (const p of L) if (FEAR.includes(p.mode)) fear[p.mode] = (fear[p.mode] || 0) + 1;
  return { town: L.length, wanted: S.want, allowed: !!S.allowed, place: S.place, seen, fear, within_7m: L.filter((p) => p.d < 7).length, scene: !!(G && G.cine) };
}).catch((e) => ({ town: String(e).slice(0, 120) }));
