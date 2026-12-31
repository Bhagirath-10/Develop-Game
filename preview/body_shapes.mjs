// Who is drawn inside whom: the measure that sees what an eye sees (test_body_shapes.mjs puts it into the page; it is no part of the game).
// solid_probe.js measures the bodies the separation step knows, each as one upright line 24 cm thick: whoever that list does not hold (the street's people,
// the market's still ones, a led cow) is never measured, and neither is an arm, a knee, a skirt, a shield or a spear.  Here every body that is in the picture is
// taken from what is DRAWN, whoever put it there:
//   every skinned figure (person or beast) of the scene: some 700 corners of its meshes where they are now, sorted by the bone they hang on into limbs (head,
//   breast, hips, upper and lower arms, hands, thighs, shins, feet); each limb a round-ended box fitted to its own corners (so with the skirt over it)
//   what hangs stiff on his bones (a spear, a shield, a load on the head): corners only
//   the market's still people (city_stills.js) and the still company of a crowd (onlookers.js): corners, cut into slices from the ground up
//   two bodies are in each other when corners of the one lie more than MIN deep inside a limb of the other; the measure is how deep (cm, the fifth deepest corner)
//   and how many.  What two bodies of one object do (a rider and his horse) is not counted.
export const install = () => {
  if (window.BODYSHAPES) return; const P = window.__preview, V3 = P.three.camera.position.constructor, V = (x = 0, y = 0, z = 0) => new V3(x, y, z);
  const PART = [[/spine\.?00[4-9]|head|neck|face|jaw|(^|-)ear|eye|brow|lip|nose|cheek|chin|teeth|tongue|temple|forehead/i, 'head'], [/spine\.?00[23]|breast|chest|shoulder/i, 'breast'], [/spine|pelvis|hip/i, 'hips'], [/upper_arm/i, 'uparm'], [/forearm/i, 'forearm'], [/hand|palm|f_|thumb/i, 'hand'], [/thigh/i, 'thigh'], [/shin/i, 'shin'], [/foot|toe|heel/i, 'foot']];
  const PERSON = /DEF-upper_arm|DEFupper_arm|DEF-forearm|DEF-spine006/i;
  const partOf = (name) => { const n = name || ''; if (/toe|foot|heel/i.test(n)) return 'foot' + side(n); for (const [re, k] of PART) if (re.test(n)) return /head|breast|hips/.test(k) ? k : k + side(n); return null; }, side = (n) => (/[._]?L(\.|_|$|\d)/.test(n.replace(/^DEF-?/, '')) ? 'L' : 'R');
  const drawn = (o, any) => { if (!o.visible || (!any && o.layers && !o.layers.mask)) return false;          // (any: loads, veils and weapons are drawn in one batch for all, city_draw.js and held.js, and are on no layer themselves)
    for (let p = o.parent; p; p = p.parent) if (!p.visible) return false; return true; };
  const plan = new WeakMap();          // mesh -> which corners, and the part each is of
  const planOf = (m, person, share = 1) => {
    let q = plan.get(m); if (q && q.geo === m.geometry && Math.abs(q.share - share) < 0.02) return q; const pos = m.geometry.attributes.position, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, ix = m.geometry.index, used = new Set(); if (ix) { const n = ix.count, r = m.geometry.drawRange, e = Math.min(n, r.start + r.count); for (let i = r.start; i < e; i++) used.add(ix.getX(i)); } else for (let i = 0; i < pos.count; i++) used.add(i);
    const all = [...used], want = Math.min(all.length, Math.max(10, Math.round(600 * share))), out = [], bones = m.skeleton.bones; for (let k = 0; k < want; k++) { const v = all[Math.floor((k + 0.5) * all.length / want)]; let b = 0, w = -1; for (let j = 0; j < 4; j++) { const x = sw.getComponent(v, j); if (x > w) { w = x; b = si.getComponent(v, j); } }
      let bone = bones[b], part = null; if (person) { for (let c = bone; c && c.isBone && !part; c = c.parent) part = partOf(c.name); part = part || 'hips'; } else { part = bone ? bone.name.replace(/[._]?\d+$/, '') : 'body'; } out.push([v, part]); }
    q = { geo: m.geometry, share, out }; plan.set(m, q); return q;
  };
  // a limb: middle, three axes, half lengths.  (Jacobi for the three axes of a cloud of points)
  const axes = (pts) => {
    const n = pts.length; let mx = 0, my = 0, mz = 0; for (const p of pts) { mx += p.x; my += p.y; mz += p.z; } mx /= n; my /= n; mz /= n; const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const p of pts) { const d = [p.x - mx, p.y - my, p.z - mz]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += d[i] * d[j] / n; }
    const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (let s = 0; s < 12; s++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) { if (Math.abs(A[p][q]) < 1e-9) continue; const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), sn = t * c; for (let k = 0; k < 3; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - sn * b; A[k][q] = sn * a + c * b; } for (let k = 0; k < 3; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - sn * b; A[q][k] = sn * a + c * b; } for (let k = 0; k < 3; k++) { const a = E[k][p], b = E[k][q]; E[k][p] = c * a - sn * b; E[k][q] = sn * a + c * b; } }
    const o = [0, 1, 2].sort((a, b) => A[b][b] - A[a][a]), U = o.map((k) => [E[0][k], E[1][k], E[2][k]]); return { m: [mx, my, mz], U };
  };
  const fit = (pts, name) => {
    if (pts.length < 5) return null; const { m, U } = axes(pts), q = pts.map((p) => { const d = [p.x - m[0], p.y - m[1], p.z - m[2]]; return U.map((u) => d[0] * u[0] + d[1] * u[1] + d[2] * u[2]); });
    const mid = [0, 0, 0], h = [0, 0, 0]; for (let k = 0; k < 3; k++) { const s = q.map((x) => x[k]).sort((a, b) => a - b), at = (f) => s[Math.min(s.length - 1, Math.floor(f * s.length))], lo = at(k ? 0.1 : 0.03), hi = at(k ? 0.9 : 0.97); mid[k] = (lo + hi) / 2; h[k] = Math.max(0.015, (hi - lo) / 2); }
    return { name, m: m.map((x, i) => x + U[0][i] * mid[0] + U[1][i] * mid[1] + U[2][i] * mid[2]), U, h };
  };
  const deepIn = (L, p) => { const d = [p.x - L.m[0], p.y - L.m[1], p.z - L.m[2]], x = Math.abs(d[0] * L.U[0][0] + d[1] * L.U[0][1] + d[2] * L.U[0][2]); if (x > L.h[0]) return 0; const y = (d[0] * L.U[1][0] + d[1] * L.U[1][1] + d[2] * L.U[1][2]) / L.h[1], z = (d[0] * L.U[2][0] + d[1] * L.U[2][1] + d[2] * L.U[2][2]) / L.h[2], r = Math.sqrt(y * y + z * z); return r >= 1 ? 0 : Math.min((1 - r) * Math.min(L.h[1], L.h[2]), L.h[0] - x + 0.02); };
  const box = (B) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9, e = 1e9, f = -1e9; for (const p of B.pts) { if (p.x < a) a = p.x; if (p.x > b) b = p.x; if (p.y < c) c = p.y; if (p.y > d) d = p.y; if (p.z < e) e = p.z; if (p.z > f) f = p.z; } B.box = [a, b, c, d, e, f]; B.at = [(a + b) / 2, (c + d) / 2, (e + f) / 2]; };
  // names: who is it
  const names = () => {
    const M = new Map(), c = P.solidProbe().c, g = c.game(), h = c.ctl(); const put = (o, n) => { if (o) M.set(o, n); };
    put(c.hero.obj, 'hero'); for (const n of c.npcs()) put(n.obj, 'walker:' + n.c.id); if (g) for (const n of g.npcs.values()) put(n.obj, `mission:${n.localId || n.npcId || n.id}${n.down || n.dead ? '(down)' : ''}`);
    const C = g && g.city; if (C) { for (const n of C.slots) put(n.obj, 'city:' + (n.role || '') + n.i); for (const n of C.folk.pool || []) put(n.obj, 'marketfull:' + n.c.id); for (const b of C.beasts) put(b.a.o, 'led:' + b.id); }
    const m = h && h.mount; if (m) { if (m.horse && m.horse.H) put(m.horse.H.o, 'horse'); if (m.chariot && m.chariot.C) put(m.chariot.C.g, 'chariot'); } if (h && h.rides) for (const R of h.rides.list) { const x = R.x; if (x && x.H && x.H.o) put(x.H.o, 'ride:' + R.id); }
    const an = c.world.animals; if (an && an.live) for (const [k, a] of an.live) put(a.o, 'animal:' + (a.id || k)); return M;
  };
  const figures = (range = 60) => {
    const T = P.three, scene = T.scene, cam = T.camera.getWorldPosition(V()), who = names(), roots = new Map(), stills = []; scene.updateMatrixWorld(); 
    scene.traverse((o) => { if (!o.isMesh || !drawn(o)) return; if (o.isSkinnedMesh) { if (o.name === 'city_stills') { stills.push(['city', o]); return; } let b = o.skeleton.bones[0]; if (!b) return; while (b.parent && b.parent.isBone) b = b.parent; const r = b.parent || o; let e = roots.get(r); if (!e) roots.set(r, (e = { r, meshes: [], held: [] })); e.meshes.push(o); return; } if (o.geometry && o.geometry.userData && o.name === '' && o.userData.who) stills.push(['company', o]); else if (o.userData && o.userData.who && Array.isArray(o.userData.who)) stills.push(['company', o]); });
    const out = []; for (const e of roots.values()) {
      const at = e.r.getWorldPosition(V()); if (at.distanceTo(cam) > range) continue; const person = e.meshes.some((m) => m.skeleton.bones.some((b) => PERSON.test(b.name)));
      let name = null, top = e.r; for (let p = e.r; p; p = p.parent) { if (who.has(p)) { name = who.get(p); top = p; break; } } const B = { id: name || 'someone:' + (e.r.parent && e.r.parent.name || e.r.name || '?'), known: !!name, person, top, pts: [], part: [] };
      const v = V(), S = {}, sum = e.meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0); for (const m of e.meshes) { if (m.material && m.material.visible === false) continue; const q = planOf(m, person, m.geometry.attributes.position.count / sum); m.skeleton.update(); for (const [i, part] of q.out) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); const p = v.clone(); B.pts.push(p); B.part.push(part); (S[part] || (S[part] = [])).push(p); } }
      if (B.pts.length < 30) continue; B.limbs = Object.entries(S).map(([k, l]) => fit(l, k)).filter(Boolean);
      // what hangs stiff on his bones
      e.r.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || !drawn(o, true) || o.userData.away || o.name === 'contact_shadow' || !o.geometry.attributes.position) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const s = o.geometry.boundingBox.getSize(V()), w = o.getWorldScale(V()); if (Math.max(s.x * w.x, s.y * w.y, s.z * w.z) < 0.22) return; const pos = o.geometry.attributes.position, n = Math.min(60, pos.count); for (let k = 0; k < n; k++) { B.pts.push(v.fromBufferAttribute(pos, Math.floor((k + 0.5) * pos.count / n)).applyMatrix4(o.matrixWorld).clone()); B.part.push('held'); } });
      box(B); out.push(B);
    }
    // the still ones: slices from the ground up
    const slices = (B) => { const n = 9, lo = B.box[2], hi = B.box[3], S = Array.from({ length: n }, () => []); B.pts.forEach((p, i) => { const k = Math.min(n - 1, Math.floor((p.y - lo) / (hi - lo + 1e-6) * n)); S[k].push(p); B.part[i] = 'slice' + k; }); B.limbs = S.map((l, k) => { if (l.length < 5) return null; const at = (f, q) => { const s = l.map((p) => p[f]).sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }; const x0 = at('x', 0.12), x1 = at('x', 0.88), z0 = at('z', 0.12), z1 = at('z', 0.88), h = (hi - lo) / n / 2; return { name: 'slice' + k, m: [(x0 + x1) / 2, lo + (2 * k + 1) * h, (z0 + z1) / 2], U: [[0, 1, 0], [1, 0, 0], [0, 0, 1]], h: [h + 0.01, Math.max(0.03, (x1 - x0) / 2), Math.max(0.03, (z1 - z0) / 2)] }; }).filter(Boolean); };
    for (const [kind, m] of stills) {
      if (kind === 'city') { const g = P.solidProbe().c.game(), K = g.city && g.city.folk; if (!K || !K.S || !K.S.mesh) continue; const ix = m.geometry.index, end = m.geometry.drawRange.count, by = new Map(); for (const p of K.people) by.set(p.x_.i, p); const S = K.S, seen = new Map(); for (let i = 0; i < end; i++) { const v = ix.getX(i), k = v < S.P * S.vmax ? Math.floor(v / S.vmax) : -1; if (k < 0) continue; let s = seen.get(k); if (!s) seen.set(k, (s = new Set())); s.add(v); }
        for (const [k, s] of seen) { const p = by.get(k); if (!p) continue; const B = { id: 'market:' + p.role + p.id, person: true, known: true, still: true, top: p, pts: [], part: [] }, l = [...s], n = Math.min(260, l.length), D = S.sk.boneMatrices, si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight, pos = m.geometry.attributes.position; const x = K.C.toScene(p.x, p.y, V()); if (x.distanceTo(cam) > range) continue;
          for (let q = 0; q < n; q++) { const v = l[Math.floor((q + 0.5) * l.length / n)], X = pos.getX(v), Y = pos.getY(v), Z = pos.getZ(v); let a = 0, b = 0, c = 0, W = 0; for (let j = 0; j < 4; j++) { const w = sw.getComponent(v, j); if (!w) continue; const o = si.getComponent(v, j) * 16; a += w * (D[o] * X + D[o + 4] * Y + D[o + 8] * Z + D[o + 12]); b += w * (D[o + 1] * X + D[o + 5] * Y + D[o + 9] * Z + D[o + 13]); c += w * (D[o + 2] * X + D[o + 6] * Y + D[o + 10] * Z + D[o + 14]); W += w; } B.pts.push(V(a / W, b / W, c / W).applyMatrix4(m.matrixWorld)); }
          if (B.pts.length < 20) continue; box(B); slices(B); out.push(B); } }
      else for (const [seat, a, b] of m.userData.who) { const idx = m.geometry.index, pos = m.geometry.attributes.position, s = new Set(); const C = [...(P.solidProbe().c.game().sys.companies ? P.solidProbe().c.game().sys.companies.of.values() : [])].find((x) => x.mesh === m), I = C && C.all ? C.all : idx.array; if (C && C.off && C.off.split(',').includes(String(seat))) continue; for (let i = a; i < b; i++) s.add(I[i]); const l = [...s]; if (l.length < 20) continue; const p0 = V().fromBufferAttribute(pos, l[0]).applyMatrix4(m.matrixWorld); if (p0.distanceTo(cam) > range) continue; const B = { id: `company:${m.id}:${seat}`, person: true, known: true, still: true, group: m, top: {}, pts: [], part: [] }, n = Math.min(260, l.length); for (let q = 0; q < n; q++) B.pts.push(V().fromBufferAttribute(pos, l[Math.floor((q + 0.5) * l.length / n)]).applyMatrix4(m.matrixWorld)); box(B); slices(B); out.push(B); }
    }
    return out;
  };
  const MIN = 0.03;          // so deep and more: under it two cloths touch
  // who sits on what: a rider and his own beast
  const mounted = () => { const c = P.solidProbe().c, h = c.ctl(), o = [], m = h && h.mount; if (m && m.riding && m.horse && m.horse.H) o.push([c.hero.obj, m.horse.H.o]); if (m && m.driving && m.chariot && m.chariot.C) o.push([c.hero.obj, m.chariot.C.g]); if (h && h.rides) for (const R of h.rides.list) if (R.owner && R.owner.obj && R.x && R.x.H) o.push([R.owner.obj, R.x.H.o]); return o; };
  const holds = (a, b) => { for (let p = a.top; p; p = p.parent) if (p === b.top) return true; for (let p = b.top; p; p = p.parent) if (p === a.top) return true; return false; };
  // what one body has of the other in it
  const into = (A, B) => { const hit = []; const b = B.box; for (let i = 0; i < A.pts.length; i++) { const p = A.pts[i]; if (p.x < b[0] || p.x > b[1] || p.y < b[2] || p.y > b[3] || p.z < b[4] || p.z > b[5]) continue; let d = 0, L = null; for (const l of B.limbs) { const x = deepIn(l, p); if (x > d) { d = x; L = l; } } if (d > MIN) hit.push([d, A.part[i], L.name, p]); } return hit; };
  const pairs = (list, all) => {
    const cam = P.three.camera, C = cam.getWorldPosition(V()), out = []; cam.updateMatrixWorld(); const px = 390 / (2 * Math.tan(cam.fov * Math.PI / 360));
    const M = mounted();
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const A = list[i], B = list[j], a = A.box, b = B.box; if (a[0] > b[1] || b[0] > a[1] || a[2] > b[3] || b[2] > a[3] || a[4] > b[5] || b[4] > a[5] || holds(A, B) || M.some(([x, y]) => (x === A.top && y === B.top) || (x === B.top && y === A.top))) continue; if (!A.person && !B.person && !all) { /* two beasts too */ }
      const h = into(A, B).concat(into(B, A)); if (h.length < 3) continue; h.sort((x, y) => y[0] - x[0]); const deep = h[Math.min(h.length - 1, 4)][0], hard = h.filter((x) => x[1] !== 'held'), mid = V(); for (const x of h) mid.add(x[3]); mid.multiplyScalar(1 / h.length);
      const d = mid.distanceTo(C), s = mid.clone().project(cam), seen = s.z < 1 && Math.abs(s.x) < 1.02 && Math.abs(s.y) < 1.05, n = {}; for (const x of h) { const k = x[1].replace(/[LR]$/, '') + '>' + x[2].replace(/[LR]$/, ''); n[k] = (n[k] || 0) + 1; }
      out.push({ a: A.id, b: B.id, kind: A.person && B.person ? 'person/person' : A.person || B.person ? 'person/beast' : 'beast/beast', cm: +(deep * 100).toFixed(1), n: h.length, held: h.length - hard.length, parts: Object.entries(n).sort((x, y) => y[1] - x[1]).slice(0, 3).map((x) => x.join(' ')), seen, far: +d.toFixed(1), dots: +(deep * px / d).toFixed(1), gap: +Math.hypot(A.at[0] - B.at[0], A.at[2] - B.at[2]).toFixed(2), at: mid.toArray().map((x) => +x.toFixed(2)), scr: [+((s.x + 1) / 2).toFixed(3), +((1 - s.y) / 2).toFixed(3)] });
    }
    return out.sort((x, y) => y.cm * Math.sqrt(y.n) - x.cm * Math.sqrt(x.n));
  };
  // a run: each pair by its names, how long, how deep at the most
  const run = { on: false, t: 0, looks: 0, bodies: 0, pairs: new Map(), ms: 0 };
  const look = (dt, where = '', range = 60) => { const t0 = performance.now(), L = figures(range), p = pairs(L); run.t += dt; run.looks++; run.bodies += L.length; for (const x of p) { const k = [x.a, x.b].sort().join(' + '); let o = run.pairs.get(k); if (!o) run.pairs.set(k, (o = { who: k, kind: x.kind, s: 0, seen: 0, cm: 0, n: 0, where })); o.s += dt; if (x.seen) o.seen += dt; if (x.cm * Math.sqrt(x.n) > o.cm * Math.sqrt(o.n || 1)) Object.assign(o, { cm: x.cm, n: x.n, held: x.held, parts: x.parts, far: x.far, dots: x.dots, gap: x.gap, at: x.at, scr: x.scr, inPicture: x.seen, where }); } run.ms += performance.now() - t0; return { bodies: L.length, pairs: p }; };
  // a picture of this very instant, as the phone shows it, and one through a longer lens at the pair (the camera stays where it is)
  const picture = (at, close = 1.1) => {
    const T = P.three, c = T.camera, st = P.solidProbe().c.state, draw = () => { T.look.render(0, st.pos, st.ground ?? st.pos.y); return T.renderer.domElement.toDataURL('image/jpeg', 0.85); }; const whole = draw(); if (!at) return [whole];
    const q = c.quaternion.clone(), fov = c.fov, p = V(...at), d = p.distanceTo(c.getWorldPosition(V())); c.lookAt(p); c.fov = Math.max(1.5, Math.min(fov, 2 * Math.atan(close / d) * 180 / Math.PI)); c.updateProjectionMatrix(); c.updateMatrixWorld(true); const near = draw(); c.quaternion.copy(q); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(true); return [whole, near];
  };
  // looks by itself after every frame's work, `every` seconds of the game apart (clock(): the game's time), and keeps a picture of each pair where it is worst
  const watch = ({ clock = () => performance.now() / 1000, every = 0.25, range = 45, where = () => '', on = () => true, most = 16, dots = 2.5 } = {}) => {
    const K = { pics: [], on: true, where: {} }; let last = clock(); window.BODYSHAPES.watching = K; const score = (p) => p.dots * Math.sqrt(p.n);
    const tick = () => {
      if (!K.on) return; requestAnimationFrame(tick); const now = clock(); if (now - last < every || !on()) return; const dt = Math.min(1, now - last); last = now; const w = where(); K.where[w] = (K.where[w] || 0) + dt; const r = look(dt, w, range);
      const x = r.pairs.filter((p) => p.seen && p.dots >= dots && !K.pics.some((q) => q.key === p.a + p.b && score(q) > 0.6 * score(p))).sort((a, b) => score(b) - score(a))[0]; if (!x) return;
      const o = K.pics.findIndex((q) => q.key === x.a + x.b); if (o < 0 && K.pics.length >= most) return; const [whole, near] = picture(x.at), e = { key: x.a + x.b, ...x, where: w, whole, near }; if (o >= 0) K.pics[o] = e; else K.pics.push(e);
    }; requestAnimationFrame(tick); return K;
  };
  window.BODYSHAPES = { figures, pairs, look, run, picture, watch, reset: () => { run.t = run.looks = run.bodies = run.ms = 0; run.pairs.clear(); }, report: () => ({ t: +run.t.toFixed(1), looks: run.looks, bodies: +(run.bodies / Math.max(1, run.looks)).toFixed(1), ms: +(run.ms / Math.max(1, run.looks)).toFixed(1), pairs: [...run.pairs.values()].map((o) => ({ ...o, s: +o.s.toFixed(2), seen: +o.seen.toFixed(2) })) }) };
};
