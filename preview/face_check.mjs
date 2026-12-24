// The rule of the scene camera, measured in the page (src/game/scene_shot.js shotFault): the face of the one who speaks is
// in the picture, not covered, not turned away.  Used by test_side_late.mjs (whole plays) and test_faces.mjs (the opening
// scene of every mission).  watchFaces runs in the page: it looks at EVERY line of a scene as the scene begins (the robot
// skips the rest of it), measures how large the head is, and stops the robot at the first line, so that the picture really drawn can be looked at too.
export function watchFaces({ nowait } = {}) {
  window.__preview.game.autopilot().peek((g, ap) => {
    const W = window.__faces = { lines: 0, scenes: 0, heads: [], bad: [], other: [], ready: null }, seen = new Set();
    if (nowait) g.hub.npcs.bodyThere = () => true;       // the control: the scene does not wait for the bodies
    const decide = ap.decide.bind(ap); ap.decide = (dt) => { if (!ap.paused) decide(dt); };       // a robot that stands still does not skip the scene either
    // nobody exists twice (src/game/comings.js): the same named person seen at two places within 40 m of the hero
    const told = new Set(), twice = () => { for (const id of window.__preview.game.comings.twice()) if (!told.has(id)) { told.add(id); W.bad.push(`${id} stands there twice (stage ${g.runner.ctx && g.runner.ctx.stageId})`); } };
    setInterval(twice, 1000);
    let busy = false;
    const look = (e) => {
      if (busy || !g.cine || g.cine.conv !== e.conversation || !g.cine.who || seen.has(e.conversation)) return;
      seen.add(e.conversation); W.scenes++; busy = true;
      try {
        const conv = g.def.dialogue.find((d) => d.id === e.conversation);
        let said = 0, near = 0; const parts = [];
        conv.lines.forEach((l, index) => {
          if (!l.speaker || l.speaker === 'narrator') return;
          g.onLine({ conversation: e.conversation, index, speaker: l.speaker, key: l.text && l.text.key }); W.lines++; if (g.cine.who.tale) return;          // (a voice of the story: Sanjaya, the singing suta; nobody stands for him)
          const fault = g.cine.who.speaker ? g.sceneFault(true) : `${l.speaker} is not there`;
          const sp = g.cine.who.speaker; if (sp && sp !== 'hero' && sp.npcId !== l.speaker && sp.localId !== l.speaker) W.other.push(`${l.speaker} is not there, the picture shows ${sp.npcId || sp.id}`);
          // (all lines are looked at as the first begins; the game holds a line till its speaker's body is there, 6 s at
          //  most: is he not loaded yet, he is asked again when his line is really said)
          if (fault && / has no body yet$/.test(fault) && index > e.index) late.add(`${e.conversation} ${index}`);
          else if (fault) W.bad.push(`${e.conversation} line ${index + 1}: ${fault}`);
          if (!l.view && !l.hand) { const k = g.sceneHead() || 0; said++; parts.push(k.toFixed(2)); if (k >= 1 / 6.2) near++; }
        });
        // on a phone: the head of the one who speaks is about a sixth of the picture's height in two or three lines of a scene
        W.heads.push(`${e.conversation} ${parts.join(' ')}`);
        if (near < (said > 3 ? 2 : said > 1 ? 1 : 0)) W.bad.push(`${e.conversation}: the faces are small (the head's part of the picture's height, line by line: ${parts.join(' ')})`);
        g.onLine(e);
      } catch (x) { W.bad.push(`${e.conversation}: ${String(x && x.stack || x).slice(0, 260)}`); } finally { busy = false; }
      W.ready = e.conversation; ap.paused = true; ap.renderLeft = 3;
    };
    const late = new Set(); W.lateHere = 0;
    g.bus.on('DialogueLine', (e) => { const k = `${e.conversation} ${e.index}`; if (busy || !late.delete(k)) return; const sp = g.cine && g.cine.who && g.cine.who.speaker; if (sp && sp !== 'hero' && !sp.loaded) W.bad.push(`${e.conversation} line ${e.index + 1}: ${sp.npcId || sp.id} has no body as he speaks`); else W.lateHere++; });
    g.bus.on('DialogueLine', look);
    if (g.cine && g.cine.line) look(g.cine.line);       // the scene began as the page came up
  });
}
// How much of the face is really in the picture: the scene is drawn small round the face, with the speaker and without
// him; only where the two pictures differ is he seen.  This asks no collider and no list of things (sceneFault does, and
// passed a wooden gate that has no collider).  Runs in the page; 0 to 1, null when nobody of the scene speaks.
export function faceSeen(g) {
  const w = g.cine && g.cine.who, sp = w && w.speaker, R = g.c.renderer; if (!sp || !R || (sp !== 'hero' && !sp.obj)) return null;
  const body = sp === 'hero' ? g.c.hero.obj : sp.obj, N = 48, cam = g.camera.clone(), size = g.camera.aspect;
  cam.updateMatrixWorld(true); const f = g.face(sp), d = f.distanceTo(cam.position), p = f.clone().project(cam), H = 2 * d * Math.tan(cam.fov * Math.PI / 360), part = 0.3 / H;          // a box of 30 cm round the face
  cam.setViewOffset(1000 * size, 1000, (p.x + 1) / 2 * 1000 * size - 500 * part, (1 - p.y) / 2 * 1000 - 500 * part, 1000 * part, 1000 * part); cam.updateProjectionMatrix();
  const old = R.getRenderTarget(), RT = window.__faceRT || (window.__faceRT = new (window.__preview.RenderTarget || old.constructor)(N, N)), px = () => { const b = new Uint8Array(N * N * 4); R.readRenderTargetPixels(RT, 0, 0, N, N, b); return b; };
  const scene = g.scene, shadows = R.shadowMap.autoUpdate, back = scene.background; R.shadowMap.autoUpdate = false; R.setRenderTarget(RT);
  const skin = []; body.traverse((m) => { if (m.isSkinnedMesh && m.visible) skin.push(m); });
  R.render(scene, cam); const on = px(), was = body.visible; body.visible = false; R.render(scene, cam); const off = px(); body.visible = was;
  // his face alone: nothing else is drawn
  const mask = cam.layers.mask, alpha = R.getClearAlpha(); skin.forEach((m) => m.layers.enable(7)); cam.layers.set(7); scene.background = null; R.setClearAlpha(0); R.clear(); R.render(scene, cam); const own = px();
  skin.forEach((m) => m.layers.disable(7)); cam.layers.mask = mask; scene.background = back; R.setClearAlpha(alpha); R.shadowMap.autoUpdate = shadows; R.setRenderTarget(old);
  let all = 0, seen = 0; for (let i = 0; i < own.length; i += 4) if (own[i + 3] > 0) { all++; if (Math.abs(on[i] - off[i]) + Math.abs(on[i + 1] - off[i + 1]) + Math.abs(on[i + 2] - off[i + 2]) > 6) seen++; }
  return all ? seen / all : 0;
}
// the picture as it is drawn now (the robot stands still in a scene): null, or what is wrong with it
export const drawnFault = (page) => page.evaluate(() => window.__preview.game.autopilot().peek((g) => (!g.cine ? 'the scene is over already' : !(g.cine.who && g.cine.who.speaker) ? null : g.sceneFault())));
// a note only, not proven yet: how much of the speaker's face the drawn picture shows
export const SEEN = 0.4;          // so much of the face at least
export const faceNote = (page) => page.evaluate(([fs, SEEN]) => window.__preview.game.autopilot().peek((g) => {
  const w = g.cine && g.cine.who; if (!(w && w.speaker)) return null; const l = g.def.dialogue.find((d) => d.id === g.cine.conv)?.lines[w.e ? w.e.index : 0]; if (l && (l.view || l.hand)) return null;          // (a line that shows a thing or a hand)
  const k = (0, eval)('(' + fs + ')')(g); return k !== null && k < SEEN ? `only ${Math.round(k * 100)} of 100 parts of the face are to be seen in the drawn picture` : null;
}), [faceSeen.toString(), SEEN]);
