// Every line of every scene, counted without drawing: is a head cut off beside him who speaks, does a beast, a cart or a person
// stand before him, is he seen from behind (told only), is he not seen at all, and how long the choice of the picture took (the game stands still so long; a phone is about four
// times slower).  The scenes are put on one after the other: the stages before are entered, their people stood there, the scene
// begun.  Only the pictures with a fault are drawn, into out/scene_count.
//   node test_scene_count.mjs       (after: npm run build)   COUNT_PART=1/20 (this part of all scenes)
//        COUNT_LIST=1 (only the names)   COUNT=mission:stage:conversation/mission:stage:conversation   COUNT_DRAW=1 (every picture)   COUNT_BLOCK=1 (the test of the test: somebody is set before the speaker of every line, each must be found)   COUNT_CUT=0.03 (the test of the test: the picture is tilted until the nearest head beside the speaker is 3 cm in the bar over it, each must be found; COUNT_CUT=-0.03, 3 cm under the bar, none may be)   COUNT_MS=150 (on a shared machine; the made-up yard of test_scene_beasts.mjs keeps to 50)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { serve } from './serve.mjs'; import { roleOf, taskAct } from './src/game/acting_rules.js';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = require('/opt/node-tools/node_modules/playwright'); }
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'out', 'scene_count'), E = process.env, MS = Number(E.COUNT_MS || 150); fs.mkdirSync(OUT, { recursive: true });
// all scenes: [mission, stage, conversation], those a stage begins with, ends with or an objective plays
// COUNT_SET: busy = somebody there rides, stands on a car, sits or lies, or a beast or a cart stands within 10 m; plain = the rest
const DIR = path.join(HERE, '..', 'game', 'missions'), every = [], PLACE = new Map(JSON.parse(fs.readFileSync(path.join(HERE, '..', 'game', 'world', 'locations.json'), 'utf8')).locations.map((l) => [l.id, l]));
const near = (a, b) => { if (a === b) return true; const A = PLACE.get(a), B = PLACE.get(b); return !!(A && B && JSON.stringify(A.at) === JSON.stringify(B.at) && A.offset_m && B.offset_m && Math.hypot(A.offset_m[0] - B.offset_m[0], A.offset_m[1] - B.offset_m[1]) < 10); };
const LOW = /^(sit|lie|sleep|kneel|dead|wounded|bound|pray_fire|cook|mourn)/, BEAST = /elephant|horse|bullock|cow|cattle|herd|mule|(^|_)ox(_|$)|cart|chariot|wagon|caravan/;
const HERO_UP = ['ch07_deed_captive_kings:c_freedom', 'ch05_word_of_the_bride:c_potters_house'];          // (seen in a play: he stood on his car behind a king who sat; Bhima sat down later)
for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), open = new Map((d.dialogue || []).filter((c) => c.kind === 'cutscene').map((c) => [c.id, c])), st = new Map((d.stages || []).map((s) => [s.id, s])), there = new Map(), seen = new Set(), q = [d.start_stage]; let where = (d.giver || {}).location;
  const play = (c, s) => { const conv = open.get(c); if (!conv) return; open.delete(c); const at = conv.hero_at || where, L = conv.lines, who = new Set(L.map((l) => l.speaker));
    const busy = HERO_UP.includes(`${d.id}:${c}`) || L.some((l) => LOW.test(l.anim || '') || (l.acts || []).some((a) => LOW.test(a.act))) || [...there.values()].some((n) => (who.has(n.npc) || near(n.at, at)) && (n.big || LOW.test(n.act || ''))); every.push([d.id, s.id, c, busy]); };
  const run = (A, s) => { for (const a of A || []) {
    if (a.do === 'spawn_npc') { const r = roleOf(a.model || '', a.id, a.npc) || {}; there.set(a.id, { npc: a.npc, model: a.model, at: a.location, act: r.act, big: !!(r.mount || r.animal || r.animals) || BEAST.test(a.model || '') }); } else if (a.do === 'spawn_prop') there.set(a.id, { at: a.location, big: BEAST.test(a.model || '') && !/wheel|harness|dead/.test(a.model) });
    else if (a.do === 'despawn') there.delete(a.id); else if (a.do === 'set_npc_task' && there.has(a.id)) { const n = there.get(a.id), r = roleOf(n.model || '', a.id, n.npc) || {}; n.act = taskAct(a.task, r) || r.act; } if (a.conversation) play(a.conversation, s); } };
  while (q.length) { const s = st.get(q.shift()); if (!s || seen.has(s.id)) continue; seen.add(s.id); run(s.on_enter, s); for (const o of s.objectives || []) { if (o.location) where = o.location; if (o.target) play(o.target, s); if (o.params && o.params.conversation) play(o.params.conversation, s); } run(s.on_exit, s); JSON.stringify([s.next, s.branches, s.objectives], (k, v) => { if (typeof v === 'string' && st.has(v)) q.push(v); return v; }); }
  for (const s of st.values()) { const text = JSON.stringify([s.on_enter, s.on_exit, s.objectives]); for (const c of [...open.keys()]) if (text.includes(`"${c}"`)) play(c, s); }          // (reached another way: a failed stage, a choice)
}
const SET = E.COUNT_SET, mine = every.filter((x) => !SET || x[3] === (SET === 'busy'));
const [part, of] = (E.COUNT_PART || '1/1').split('/').map(Number), LIST = E.COUNT ? E.COUNT.split('/').map((x) => x.split(':')) : mine.filter((x, i) => i % of === part - 1);
console.log(`${LIST.length} scenes of ${every.length}, ${every.filter((x) => x[3]).length} of them busy`); if (E.COUNT_LIST) { console.log(LIST.map((x) => x.slice(0, 3).join(':')).join('\n')); process.exit(0); }
const T0 = Date.now(), server = await serve(0), b = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), R = [], open = []; let told = 0;
for (const [id, stage, conv] of LIST) {
  const page = await (await b.newContext({ viewport: { width: 640, height: 360 }, hasTouch: true, isMobile: true })).newPage(); page.setDefaultTimeout(200000); let seen = 0;
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/?q=low&skipintro=1&encounters=0&mission=${id}`); await page.waitForFunction(() => window.__preview && window.__preview.ready && window.__preview.game && window.__preview.game._game, null, { timeout: 240000, polling: 200 });
    await page.evaluate(async ({ id, stage, conv }) => {
      const g = window.G = window.__preview.game._game, R = g.runner, wait = (ms) => new Promise((r) => setTimeout(r, ms)), T = window.__preview.three, r = T.renderer, was = r.render.bind(r);
      window.DRAW = false; r.render = (sc, cam) => { if (window.DRAW) { const t = window.TILT && cam === window.G.camera ? window.TILT : 0; if (t) { cam.rotateX(t); cam.updateMatrixWorld(); } const o = was(sc, cam); if (t) { cam.rotateX(-t); cam.updateMatrixWorld(); } return o; } if (sc.matrixWorldAutoUpdate) sc.updateMatrixWorld(); if (!cam.parent && cam.matrixWorldAutoUpdate) cam.updateMatrixWorld(); };
      const def = R.missions[id], stand = (l) => { const at = l && g.locF0(l); if (at) g.placeHero(g.onGround(g.free(at, 6, 0.6))); };
      if (R.state === 'idle') { stand((def.giver || {}).location); await wait(500); if (R.state === 'idle') R.start(id); } await wait(800);
      const goes = (s) => { const o = []; const w = (x) => { if (typeof x === 'string') o.push(x); else if (Array.isArray(x)) x.forEach(w); else if (x && x.goto) o.push(x.goto); }; w(s.next); w(s.branches); return o; };
      const from = new Map([[def.start_stage, null]]), q = [def.start_stage]; while (q.length) { const s = q.shift(), S = def.stages.find((x) => x.id === s); if (S) for (const n of goes(S)) if (!from.has(n)) { from.set(n, s); q.push(n); } }
      const way = []; for (let s = stage; s; s = from.get(s)) way.unshift(s);
      R.hub.bus.on('DialogueLine', (e) => { if (e.conversation === conv) window.LINE = { i: e.index, t: performance.now() }; }); R.hub.bus.on('DialogueFinished', (e) => { if (e.conversation === conv) window.OVER = true; });
      for (const s of way) {
        const last = s === stage, S = def.stages.find((x) => x.id === s); if (R.ctx.stageId !== s || last) { R.dialogue.stopAll(); g.endCine(true); R.enterStage(s); }
        if (last && JSON.stringify(S.on_enter || []).includes(`"${conv}"`)) {
          // (a scene that waits for him at another place, months later at the pass: he is stood there)
          for (let i = 0; i < 20 && !window.LINE; i++) await wait(300); const o = window.LINE ? null : (S.objectives || []).find((x) => x.location); if (o) stand(o.location); break; } await wait(900); R.dialogue.stopAll(); g.endCine(true);
        const o = (S.objectives || []).filter((x) => x.location).pop(); if (o) stand(o.location); await wait(300); R.tracker.stop();
        if (!last) { R.queue.start((S.on_exit || []).filter((a) => /spawn|npc_task/.test(a.do)), R.ctx); await wait(200); }
        else { await wait(2200); const ch = def.dialogue.flatMap((d) => d.choices || []).find((c) => c.then === conv); R.queue.start(JSON.stringify(S.on_exit || []).includes(`"${conv}"`) ? S.on_exit : [...((ch && ch.effects) || []), { do: 'play_cutscene', conversation: conv }], R.ctx); }
      }
    }, { id, stage, conv });
    let last = -1; const t0 = Date.now();
    while (Date.now() - t0 < 120000) {
      await new Promise((r) => setTimeout(r, 200)); const s = await page.evaluate(() => { if (window.LINE && window.LINE.i !== window.PRESSED) window.G.runner.dialogue.lineLeft = 60; return { l: window.LINE, over: window.OVER, now: performance.now() }; });
      if (s.over) break; if (!s.l || s.l.i === last || s.now - s.l.t < 900) continue; last = s.l.i;
      const x = await page.evaluate(async ([block, over]) => {
        const g = window.G, w = g.cine && g.cine.who; if (!w || !w.speaker) return null; const V = g.camera.position, name = (n) => (n === 'hero' ? n : n.npcId || n.id);
        for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r)); let ms = 0; if (!g.staged) { w.way = null; w.fault = null; w.again = 0; const t = performance.now(); g.shot(); ms = performance.now() - t; } for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
        // (a line that shows something else while he speaks, by the mission's data: its view (the target that falls, the burning forest) or the hand of
        // somebody.  Then nobody "stands before him".  Not where the view is the speaker himself, nor "two", he before a thing, nor where the picture did not come)
        const conv = g.def.dialogue.find((d) => d.id === w.e.conversation), l = (conv && conv.lines[w.e.index]) || {}, shows = l.view && l.shot !== 'two' && w.view && g.npcByMission(l.view) !== w.speaker ? l.view : l.hand && w.hand ? `the hand of ${l.hand}` : null;
        if (block) { const n = [...g.npcs.values()].find((q) => q !== w.speaker && !q.gone && q.loaded && q.pos && !q.animalObj), f = g.face(w.speaker); if (n) { const at = V.clone().lerp(f, 0.6).sub(g.root.position); g.placeNpc(n, g.onGround(at)); } }
        // (heads cut off, counted here and not by the game's own rule: in the picture beside him, and not whole up to the crown.  The game keeps
        // 20 cm free over everybody's eyes, room for a king's crown; bare hair ends 8 cm over them and a turban 12.  So who has less than the 20 is
        // measured: every point of his head, his hair and what he wears on it, up to those 20 cm)
        const cam = g.camera, cut = [], BAR = 0.82, all = ['hero', ...g.npcs.values()].filter((n) => n !== w.speaker && (n === 'hero' || (!n.gone && n.loaded && n.pos && !n.animalObj))), topOf = (P) => Math.max(...P.map((q) => q.clone().project(cam).y));
        const deepOf = (h) => -h.clone().setY(Math.min(h.y - 0.35, V.y)).applyMatrix4(cam.matrixWorldInverse).z, inIt = (h) => { const deep = deepOf(h); return Math.hypot(h.x - V.x, h.z - V.z) <= 8 && deep > 0.1 && Math.abs(h.clone().setY(Math.min(h.y - 0.35, V.y)).project(cam).x) < 1 + 0.32 * cam.projectionMatrix.elements[0] / Math.max(0.2, deep); };
        const headOf = (n, h) => {
          const o = n === 'hero' ? g.c.hero.obj : n.obj, P = []; if (o) o.traverse((m) => {
            for (let u = m; u; u = u === o ? null : u.parent) if (!u.visible) return; const at = m.isMesh && m.geometry.attributes.position; if (!at) return;
            for (let i = 0; i < at.count; i++) { const q = V.clone(); if (m.isSkinnedMesh) m.getVertexPosition(i, q); else q.fromBufferAttribute(at, i); q.applyMatrix4(m.matrixWorld); if (Math.hypot(q.x - h.x, q.z - h.z) < 0.22 && q.y > h.y - 0.13 && q.y < h.y + 0.2) P.push(q); } });
          return P.length > 100 ? P : [h.clone().setY(h.y + 0.2)];
        };
        let made = null; window.TILT = 0; const straight = cam.quaternion.clone();
        if (over) {          // (the nearest who is well inside to the left and right)
          const n = all.filter((q) => inIt(g.face(q)) && Math.abs(g.face(q).clone().project(cam).x) < 0.9).sort((p, q) => deepOf(g.face(p)) - deepOf(g.face(q)))[0], P = n && headOf(n, g.face(n));
          if (n) { const at = (t) => { cam.quaternion.copy(straight); cam.rotateX(t); cam.updateMatrixWorld(); return (topOf(P) - BAR) * deepOf(g.face(n)) / cam.projectionMatrix.elements[5]; }; let a = -0.9, b = 0.9; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (at(m) > over) a = m; else b = m; } at(a); window.TILT = a; made = name(n); }
        }
        for (const n of all) { const h = g.face(n); if (inIt(h) && topOf([h.clone().setY(h.y + 0.2)]) > BAR && topOf(headOf(n, h)) > BAR) cut.push(name(n)); }
        if (made) made = { who: made, tilt: +window.TILT.toFixed(2), found: cut.includes(made) }; if (window.TILT) { cam.quaternion.copy(straight); cam.updateMatrixWorld(); }
        // (one who stands before him: how much of his face, and of his breast, is behind the bodies of the others, 20 points each; and is he seen from behind)
        const F0 = g.face(w.speaker), across = F0.clone().sub(V); across.set(across.z, 0, -across.x).normalize(); const hide = [0, 0], by = new Set();
        const others = ['hero', ...g.npcs.values()].filter((n) => n !== w.speaker && (n === 'hero' || (!n.gone && n.loaded && n.pos && !n.animalObj))).map((n) => ({ n, h: g.face(n), foot: g.sceneOf(n === 'hero' ? g.heroF0() : n.pos).y })).filter((o) => Math.hypot(o.h.x - V.x, o.h.z - V.z) < Math.hypot(F0.x - V.x, F0.z - V.z) + 0.1);
        for (const [part, from, to, wide] of [[0, -0.1, 0.16, 0.09], [1, -0.55, -0.2, 0.18]]) for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
          const q = F0.clone().addScaledVector(across, (i / 4 - 0.5) * 2 * wide); q.y += from + (to - from) * j / 3; const d = q.clone().sub(V), len = Math.hypot(d.x, d.z);
          for (const o of others) { const t = ((o.h.x - V.x) * d.x + (o.h.z - V.z) * d.z) / (len * len); if (t < 0.02 || t > 0.93) continue; const y = V.y + d.y * t, away = Math.hypot(V.x + d.x * t - o.h.x, V.z + d.z * t - o.h.z); if (y > o.foot && y < o.h.y + 0.16 && away < (y > o.h.y - 0.16 ? 0.1 : 0.2)) { hide[part]++; by.add(name(o.n)); break; } } }
        const turned = w.speaker === 'hero' ? null : (w.speaker.yaw || 0) + ((w.speaker.rig && w.speaker.rig.root && w.speaker.rig.root.rotation.y) || 0), back = turned === null ? false : (Math.sin(turned) * (V.x - F0.x) + Math.cos(turned) * (V.z - F0.z)) / Math.hypot(V.x - F0.x, V.z - F0.z) < -0.35;
        const f = g.face(w.speaker), low = w.speaker !== 'hero' && f.y - g.sceneOf(w.speaker.pos).y < 1.3; return { who: name(w.speaker), sits: low, ms: +ms.toFixed(1), cut, ...(made && { made }), shows, before: !shows && (hide[0] > 4 || hide[1] > 12) ? [...by].join('+') : null, back: !shows && back, fault: g.sceneFault(false), ill: g.sceneFault(false, true) };
      }, [!!E.COUNT_BLOCK, Number(E.COUNT_CUT || 0)]);
      if (!x) { seen++; told++; }          // (a line of a teller who is not there in body: a wide picture)
      if (x) { seen++; const wrong = x.cut.length || x.ill || x.before || x.back, line = { id, conv, i: last, ...x }; R.push(line); if (wrong || E.COUNT_DRAW) { console.log((wrong ? 'SEE  ' : 'line ') + JSON.stringify(line)); await page.evaluate(async () => { window.DRAW = true; for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); }); await page.screenshot({ path: path.join(OUT, `${id}_${conv}_${last}.jpg`), type: 'jpeg', quality: 70 }); await page.evaluate(() => { window.DRAW = false; }); } }
      await page.evaluate(() => { const D = window.G.runner.dialogue; window.PRESSED = window.LINE.i; D.page = 99; D.lineLeft = 0; });
    }
  } catch (e) { console.log(`ERR ${id} ${conv} ${e.message.split('\n')[0].slice(0, 200)}`); }
  if (!seen) open.push(`${id}:${stage}:${conv}`); await page.context().close();
}
await b.close(); server.close?.(); fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ lines: R, open }, null, 1));
const n = (f) => R.filter(f).length, slow = [...R].sort((a, c) => c.ms - a.ms)[0], beast = (x) => /beast|cart|horse|cow|bullock/.test(x.ill || ''), name = (x) => `${x.id} ${x.conv} ${x.i}`;
console.log(`COUNT ${R.length} lines and ${told} of a teller who is not there; ${n((x) => x.sits)} by one who sits; heads cut off ${n((x) => x.cut.length)} (sitting ${n((x) => x.sits && x.cut.length)}); a beast or a cart before him ${n(beast)}; somebody stands before him ${n((x) => x.before)}; he is seen from behind ${n((x) => x.back)}; the line shows something else ${n((x) => x.shows)}; the speaker not seen ${n((x) => x.fault)}; ${((Date.now() - T0) / 60000 / Math.max(1, LIST.length)).toFixed(2)} minutes a scene; longest choice ${slow ? `${slow.ms} ms (${name(slow)})` : '-'}; scenes without a line seen ${open.length}: ${open.join(' ')}`);
if (E.COUNT_CUT) { const M = R.filter((x) => x.made), no = M.filter((x) => x.made.found !== Number(E.COUNT_CUT) > 0); console.log(`HEADS SET ${E.COUNT_CUT} m over the bar: ${M.length}, found cut off ${M.filter((x) => x.made.found).length}; ${no.length || !M.length ? `${no.length} FAILED` : 'PASSED'}`); process.exit(no.length || !M.length ? 1 : 0); }
const bad = R.filter((x) => x.cut.length || x.before || x.fault || x.ms >= MS || beast(x)); console.log(bad.length || !R.length ? `SCENE COUNT: ${bad.length} FAILED` : 'SCENE COUNT: PASSED'); process.exit(bad.length || !R.length ? 1 : 0);
