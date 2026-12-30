// Replay, the "Next" card and the Chronicle (docs/design/18-gta-research.md MS2, MO2, MS7).
//  - Replay: a story mission already passed (its file says `replay.allowed`) is played again from the Journey or from
//    its pass card.  It is a sandbox, as the engine's MissionRunner.StartReplay: what the game was is kept before it
//    starts (the same save pieces a save takes) and put back when it ends (passed, or quit from the fail card), so the
//    story, money, Dharma, items and flags are as they were.  Only the medals stack (game/medals.js keeps the best)
//    and a better time is kept.  Nothing is saved while it runs: an autosave is skipped, a save or the suspend save
//    write the game as it was before the replay (with the new medals).
//  - The "Next" card: after a mission's card is closed, after a replay and when a save is continued (not in a
//    mission), a small card offers three things with their minutes: the next story mission, the nearest side job and a
//    rumour (or a place to ride to).  A tap marks it on the map (the radar's route goes there).  It is not a menu:
//    the game goes on under it, and it goes when a mission starts, when the hero walks away, or after a while.
//  - The Chronicle: the player's numbers (missions, medals by metal, the road on foot / horse / chariot, foes spared
//    or slain, records), a panel opened from the Journey.
// Data only: the missions, their medals and `replay` come from ui_data.json and the mission files; no mission list here.
import { installMedals, Chronicle, tierOf } from '../game/medals.js';
import { curioCard } from '../game/curio.js';
import { mysteryRow } from '../game/mystery.js';
import { mw, coinSvg, RUMOUR_SHORT } from './medals_words.js';
import { estMinutes } from '../game/mission_card.js';
import { CHAIN } from '../game/campaign.js';
import { bigOf, filesOf, bigCard } from '../game/acts_chain.js';
import { RUMOURS } from '../game/echoes_words.js';
import { journeyState, srcFromGame, srcFromSave, emptySrc, curiosity, pctText, playText } from './journey.js';
import { POI_HI } from './strings.js';
import { restoreHeat } from './resume.js';
import * as SV from './saves.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const clone = (o) => JSON.parse(JSON.stringify(o));
// after a mission the "Next" card comes when he stands still for STILL_S, or after ROAM_S of free roam; in the saddle it is
// one line at the top (a tap opens it), never the card over the horse.  After a load it comes at once, as before.
const NEXT_WALK_M = 45, NEXT_MAX_S = 75, NEXT_WAIT_S = 60, STILL_S = 4, ROAM_S = 60, MINI_S = 15;

export class MedalsUi {
  constructor(u) {
    this.u = u; this.rp = null; this.chron = new Chronicle();
    this.nx = null; this.pending = null; this.picked = null; this.awaitCard = null; this.lastReplay = null; this.log = [];
    // ---- hooks on the menus' own calls (ui.js, session.js), so their code stays as it was
    const s = u.session;
    const reset = s.reset.bind(s);
    s.reset = () => { this.rp = null; this.awaitCard = null; this.hideNext(); this.pending = null; reset(); this.chron.reset(); };
    const restore = s.restore.bind(s);
    s.restore = async (save, p) => { const r = await restore(save, p); this.chron.fromJson(save && save.body && save.body.chronicle); return r; };
    const pieces = u.savePieces.bind(u);
    u.savePieces = () => { if (this.rp) return this.rpPieces(); const x = pieces(); x.body.chronicle = this.chron.toJson(); return x; };
    const auto = u.autosave.bind(u);
    u.autosave = () => { if (this.rp) return; auto(); };          // a replay is never saved
    const load = u.loadSlot.bind(u);
    u.loadSlot = async (slot, ...more) => {
      const r = await load(slot, ...more);           // (the save Continue picked comes along: saves_safe.js)
      const L = u.lastLoad;
      if (L && L.slot === slot && !(L.mission && L.mission.id) && !this.quietLoad) this.want('resume');
      return r;
    };
    const upd = u.update.bind(u);
    u.update = (dt) => { this.tick(dt); return upd(dt); };
    css();
  }
  get lang() { return this.u.lang; }
  w(k, n) { return mw(this.u.lang, k, n); }
  meta(id) { const D = this.u.data; return D ? D.missions.find((m) => m.id === id) || null : null; }
  // a story mission passed before whose file allows a replay
  canReplay(id, g = this.u.game) {
    const m = this.meta(id); if (!m || !m.replay || !CHAIN.has(m.kind)) return false;
    if (g) return g.hub.missionLog.isPassed(id);
    return true;
  }
  replaying(id) { return !!(this.rp && (!id || this.rp.id === id || (this.rp.files || []).includes(id))); }          // (files: a big mission played again, all of its acts)

  // ---------------------------------------------------------------- the game's events
  listen(g) {
    installMedals(g);
    this.chron.listen(g);
    g.bus.on('MissionStarted', (e) => {
      this.hideNext(); this.pending = null;
      if (this.rp && this.rp.files && this.rp.files.includes(e.missionId)) this.rp.now = e.missionId;
      if (this.rp && this.rp.now === e.missionId && this.rp.phase === 'starting') this.rp.phase = 'running';
    });
    // quit from the fail card (or the mission otherwise ended without a pass): straight back to the story
    g.bus.on('MissionEnded', (e) => { if (this.rp && this.rp.phase === 'running' && e.missionId === this.rp.now && !e.passed) this.finish(); });
    // a pass: its card is waited for (closed by its button, or by Enter / Space in game.js)
    g.bus.on('MissionPassed', (e) => { this.awaitCard = e.missionId; });
  }
  // the pass card was closed (profile_ui.js): a replay goes back to the story; else the Next card comes
  cardClosed(def) {
    if (this.awaitCard !== def.id) return;
    this.awaitCard = null;
    if (this.rp && this.replaying(def.id)) { this.finish(); return; }
    this.want('pass');
  }

  // ---------------------------------------------------------------- Replay
  // whole: a big mission from its first act; its files are those he has won, one after the other (game/acts_chain.js)
  async replay(id, whole = true) {
    const u = this.u; this.awaitCard = null;
    if (this.rp || !this.canReplay(id, null)) return false;
    if (!(u.mode === 'play' || u.mode === 'pause')) {
      // from the title's Journey: the player's latest save first, then the replay from there
      const l = SV.latestSave(); if (!l) return false;
      this.quietLoad = true;
      try { await u.loadSlot(l.slot); } finally { this.quietLoad = false; }
      if (u.mode !== 'play') return false;
    }
    const g = u.game; if (!g || !this.canReplay(id, g)) return false;
    const p = u.savePieces();
    const body = clone(p.body); if (body.chronicle) body.chronicle.replays = (body.chronicle.replays || 0) + 1;
    const b = whole ? bigOf(this.meta(id)) : null, log = g.hub.missionLog, files = b && b.act === 1 && g.acts && !g.acts.off ? filesOf(b.id, this.u.data.missions, (m) => (log.isPassed(m.id) ? 1 : 0)).map((m) => m.id) : null;
    this.rp = { id, now: id, files: files && files.every((x) => this.canReplay(x, g)) ? files : null, header: clone(p.header), body, pos: p.pos, phase: 'starting', heat: g.heat ? g.heat.level || 0 : 0, waypoint: u.waypoint, runs: 0 };
    this.log.push({ t: 'replay', id });
    this.hideNext(); this.pending = null;
    return this.startRun();
  }
  async again() { this.awaitCard = null; if (!this.rp) return false; this.rp.phase = 'starting'; this.rp.now = this.rp.id; return this.startRun(); }
  async startRun() {
    const u = this.u, g = u.game, rp = this.rp, id = rp.id;
    await u.fadeOut();
    const ok = await u.enterPlay(async () => {
      const r = g.runner;
      if (r.ctx && (r.state === 'stage' || r.state === 'failed')) { r.dialogue.stopAll(); r.quit(); }
      g.hud.failScreen(null); g.failInfo = null; g.passShown = false; g.passResult = null;
      if (g.heat) g.heat.reset();
      if (g.campaign) {
        if (!r.missions[id]) await g.campaign.load(id);
        const end = g.flags.get('ending'); if (end) g.campaign.endingTaken = end;       // the last mission again: no ending
      }
      u.setWaypoint(null);
      return u.session.startMission(id);
    });
    if (!ok || !g.runner.ctx || g.runner.ctx.def.id !== id) { await this.finish(); return false; }
    rp.runs++;
    // the start card says it is a replay
    const k = g.hud.card.querySelector('small'); if (k) { k.textContent = `${this.w('replaying')} · ${k.textContent}`; g.hud.card.classList.add('rp'); }
    return true;
  }
  // the save pieces of the game as it was before the replay, with the medals won since
  rpPieces() {
    const rp = this.rp, g = this.u.game;
    const body = clone(rp.body);
    for (const id of rp.files || [rp.id]) {
    const now = g && g.hub.missionLog.passed.get(id);
    const rec = (body.missions.passed || []).find((x) => x.id === id);
    if (now && rec) { rec.medals = [...new Set([...(rec.medals || []), ...(now.medals || [])])]; if (now.best_s) rec.best_s = Math.min(now.best_s, rec.best_s || 1e9); }
    }
    body.stats = { play_time_s: Math.round(this.u.playTime) };
    return { header: { ...clone(rp.header), play_time_s: Math.round(this.u.playTime) }, body, pos: rp.pos };
  }
  async finish() {
    const rp = this.rp; if (!rp || rp.finishing) return; rp.finishing = true;
    const u = this.u, g = u.game;
    const pc = this.rpPieces(); const save = { header: pc.header, body: pc.body };
    this.rp = null;
    const rec = save.body.missions.passed.find((x) => x.id === rp.id);
    this.lastReplay = { id: rp.id, runs: rp.runs, medals: rec ? rec.medals.slice() : [], best_s: rec ? rec.best_s || null : null };
    await u.fadeOut();
    u.restoring = true;
    await u.enterPlay(async (progress) => {
      if (g) { g.hud.failScreen(null); g.passShown = false; g.passResult = null; g.failInfo = null; }
      const r = await u.session.restore(save, progress);
      if (rp.heat) restoreHeat(g, { body: { heat: { level: rp.heat } } });
      u.setWaypoint(rp.waypoint || null);
      return r;
    });
    // the story as it was, with the new medals: saved once now that it is back (an autosave, as after a pass)
    setTimeout(() => { u.restoring = false; u.autosave(); }, 200);
    this.lastReplay.restored = true;
    this.log.push({ t: 'back', id: rp.id });
    if (!save.body.missions.active) this.want('replay');
  }

  // ---------------------------------------------------------------- the "Next" card
  want(why) {
    const u = this.u;
    if (u.direct && navigator.webdriver && u.P.get('next') !== '1') return;      // the older tests play on undisturbed
    this.pending = { why, t: 0 };
  }
  free(g, riding = false) {
    const u = this.u;
    return u.mode === 'play' && !!g && !g.runner.busy && !g.passShown && !g.passResult && !g.failInfo && !g.choice && !g.coldOpen && !(g.inputLocked && g.inputLocked()) &&
      !(g.autopilot && g.autopilot.on) && !g.runner.dialogue.current && !(g.opening && g.opening.step && g.opening.step !== 'done') && !(g.heat && g.heat.level > 0) &&
      !(u.cold && u.cold.staged) && !this.rp &&
      // not over speech (a crier, the master's words) and not at a gallop: a card in the middle of the screen then hides the road
      !g.hud.render.sub && (riding || !((g.c && g.c.heroControls && g.c.heroControls.state.speed) > 3)) && !(g.oneText && !g.oneText.clear());
  }
  heroKm(g) { return g.f0ToKm(g.heroF0()); }
  tick(dt) {
    const u = this.u, g = u.game; if (!g) return;
    if (u.mode === 'play') {
      const h = g.c && g.c.heroControls; const m = h && h.mount;
      this.chron.step(u.c.state.pos, m && m.driving ? 'chariot' : m && m.riding ? 'ride' : 'foot');
    } else if (u.mode !== 'pause') this.chron.last = null;
    if (this.awaitCard && !g.passShown && !g.passResult && !g.runner.busy && !g.endingRunning) this.cardClosed({ id: this.awaitCard });
    const hc = g.c && g.c.heroControls, riding = !!(hc && (hc.mount.riding || hc.mount.driving));
    if (this.pending && !this.building) {
      const p = this.pending, after = p.why === 'pass';
      if (after || !g.oneText || g.oneText.clear()) p.t += dt;          // (after a load: the time other texts stand or wait does not count)
      if (after && (u.mode !== 'play' || g.runner.busy || g.passShown || (g.oneText && g.oneText.horseFirst()))) p.t = p.still = 0;       // (the time counts from the first free moment)
      p.still = hc && hc.state.speed > 0.3 ? 0 : (p.still || 0) + dt;
      if (!after && p.t > NEXT_WAIT_S) this.pending = null;
      // (a new chapter's card first; the campaign's teaser of the next mission is folded into the card)
      else if ((after ? p.still > STILL_S || p.t > ROAM_S : p.t > 1.5) && this.free(g, riding) && !g.hud.chapterBox.classList.contains('on')) { this.pending = null; this.showNext(p.why, riding); }
    }
    const N = this.nx;
    if (N && N.lang !== this.lang) { this.hideNext(); this.want(N.why); return; }          // (the language changed in the settings: said again in it)
    if (N && u.mode === 'play') {
      N.t += dt;
      if (riding && !N.mini && !N.opened) this.mini(true);
      const me = this.heroKm(g);
      if (g.runner.busy || N.t > (N.mini ? MINI_S : NEXT_MAX_S) || (!N.mini && Math.hypot(me.x - N.at.x, me.y - N.at.y) * 1000 > NEXT_WALK_M)) this.hideNext();
    }
  }
  // one line in place of the card; a tap on it opens the card (from there on it counts as a new one)
  mini(on) { const N = this.nx; if (!N) return; N.mini = on; N.el.classList.toggle('mini', on); if (!on) { if (this.u.game.oneText) this.u.game.oneText.told(); N.opened = true; N.t = 0; N.at = this.heroKm(this.u.game); } }
  // what the card offers: [{ kind, id, title, min, km }]
  async options() {
    const u = this.u, g = u.game, cam = g.campaign; if (!g) return [];
    const me = this.heroKm(g);
    const horse = !!(g.flags.get('ch01.horse_taken') || g.flags.get('ch01.horse_lent'));
    const speed = horse ? 7 : 2.4;                                  // m/s on the road (a trot, a brisk walk)
    const far = (km) => (km ? Math.hypot(km.x - me.x, km.y - me.y) * 1000 : 0);
    const travel = (km) => (far(km) * 1.3) / speed / 60;
    const where = (m) => { try { return cam.stubCtx(m).resolveLocation(m.place); } catch { return null; } };
    const out = [];
    const mission = async (kind, m) => {
      const def = await cam.load(m.id); const km = where(m); if (!km) return null;
      const big = def ? bigCard(def, (t) => g.text(t), this.lang) : null;          // (a big mission by its own name and with all of its minutes)
      return { kind, id: m.id, title: big ? big.title : u.tx(m.title), min: Math.max(1, Math.round((big ? big.min : def ? estMinutes(def) : 5) + travel(km))), km: { x: km.x, y: km.y } };
    };
    if (cam && !cam.complete()) { const nx = cam.next(); if (nx) { const o = await mission('story', nx); if (o) out.push(o); } }
    // the nearest side work open now (jobs and activities first, a wanderer if nothing else)
    if (cam) {
      const side = cam.openSide().map((m) => ({ m, km: where(m) })).filter((x) => x.km).sort((a, b) => (a.m.kind === 'wanderer') - (b.m.kind === 'wanderer') || far(a.km) - far(b.km));
      if (side[0]) { const o = await mission('job', side[0].m); if (o) out.push(o); }
    }
    // a rumour: the one marked now, else the nearest not told on the built land
    const E = g.echoes; let rum = null;
    if (E) {
      const cur = E.st.rumour; const r0 = cur ? RUMOURS.find((r) => r.id === cur.id) : null;
      if (r0) rum = { r: r0, km: { x: cur.x, y: cur.y } };
      else {
        for (const r of RUMOURS) {
          if (E.st.rumours[r.id]) continue;
          const raw = g.rawLocation(r.loc, 0); if (!raw || !g.sys.builtTile(raw)) continue;
          if (!rum || far(raw) < far(rum.km)) rum = { r, km: raw };
        }
        if (rum) { const km = g.location(rum.r.loc); if (km) rum.km = { x: km.x, y: km.y }; }
      }
    }
    if (rum) {
      const sh = RUMOUR_SHORT[rum.r.id];
      out.push({ kind: 'rumour', id: rum.r.id, title: sh ? sh[this.lang] || sh.en : curiosity(this.lang === 'hi' ? rum.r.hi : rum.r.en, 34), min: Math.max(1, Math.round(travel(rum.km) + 1)), km: rum.km });
    }
    // fill up to three with places to ride to (the nearest named places not close by)
    if (out.length < 3) {
      const pois = (u.c.manifest().pois || []).map((p) => ({ p, km: { x: p.pos_km[0], y: p.pos_km[1] } })).filter((x) => far(x.km) > 180 && far(x.km) < 4000)
        .sort((a, b) => far(a.km) - far(b.km));
      for (const x of pois) {
        if (out.length >= 3) break;
        const name = this.lang === 'hi' ? POI_HI[x.p.id] || x.p.name : x.p.name;
        out.push({ kind: 'explore', id: x.p.id, title: this.w('ride_to', name), min: Math.max(1, Math.round(travel(x.km))), km: x.km });
      }
    }
    return out.slice(0, 3);
  }
  async showNext(why, mini = false) {
    const u = this.u, g = u.game; if (!g) return;
    this.building = true;
    let opts = [];
    try { opts = await this.options(); } catch (e) { console.warn('next card', e); }
    this.building = false;
    if (!opts.length || !this.free(g, mini)) { if (opts.length && !g.runner.busy) this.want(why); return; }       // (something came between: later)
    this.hideNext();
    const tz = g.hud.teaserBox; if (tz.classList.contains('on')) { clearTimeout(g.hud._teaserT); tz.classList.remove('on'); }
    if (g.oneText && !mini && opts.some((o) => o.kind === 'story')) g.oneText.told();
    const root = el('div', 'nx', document.body); root.dataset.ui = 'next_card';
    if (g.hud.lang === 'hi') root.classList.add('hi');
    root.innerHTML = `<header><small>${esc(this.w('next_q'))}</small></header><div class="nx-list"></div>`;
    const head = root.querySelector('header');
    const list = root.querySelector('.nx-list');
    opts.forEach((o, i) => {
      const b = el('button', 'nx-o ' + o.kind, list, `<i class="nx-ic"></i><span><small>${esc(this.w('k_' + o.kind))}</small><b>${esc(o.title)}</b></span><em>${esc(this.w('about_min', o.min))}</em>`);
      b.type = 'button'; b.dataset.ui = 'next_' + o.kind; b.dataset.min = o.min; b.style.animationDelay = `${0.08 + i * 0.09}s`;
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', (e) => { e.stopPropagation(); this.pick(o); });
    });
    const x = el('button', 'nx-x', head, esc(this.w('roam'))); x.type = 'button'; x.dataset.ui = 'next_close';
    x.addEventListener('pointerdown', (e) => e.stopPropagation());
    x.addEventListener('click', (e) => { e.stopPropagation(); this.hideNext(); });
    this.nx = { el: root, opts, why, t: 0, at: this.heroKm(g), lang: this.lang };
    head.addEventListener('pointerdown', (e) => e.stopPropagation());
    head.addEventListener('click', (e) => { if (this.nx && this.nx.mini) { e.stopPropagation(); this.mini(false); } }); head.dataset.tap = '1';
    if (mini) this.mini(true);
    this.log.push({ t: 'next', why, kinds: opts.map((o) => o.kind) });
  }
  hideNext() { if (this.nx) { const e = this.nx.el; e.classList.add('out'); setTimeout(() => e.remove(), 300); this.nx = null; } }
  pick(o) {
    const u = this.u, g = u.game; if (!g) return;
    let km = o.km;
    if (o.kind === 'rumour' && g.echoes) {
      const E = g.echoes;
      if (!E.st.rumour || E.st.rumour.id !== o.id) E.offerRumour(o.id);
      if (E.st.rumour && E.st.rumour.id === o.id) km = { x: E.st.rumour.x, y: E.st.rumour.y };
    }
    u.setWaypoint({ x: km.x, y: km.y });
    g.hud.consequence(`<b>⌖</b> ${esc(this.w('marked'))}`, 'info', 4);
    this.picked = { kind: o.kind, id: o.id, km: { x: km.x, y: km.y }, min: o.min };
    this.hideNext();
  }

  // ---------------------------------------------------------------- the Chronicle (a panel of the menus)
  buildChronicle(body, res) {
    const u = this.u, D = u.data; body.classList.add('cr');
    if (!D) { body.textContent = '…'; return; }
    const inGame = u.mode === 'pause' || u.mode === 'play';
    let src, numbers;
    if (inGame) { src = srcFromGame(u.game, { playTime: u.playTime }); numbers = this.chron.toJson(); }
let curioFlag = inGame && u.game ? u.game.flags.get('curio') : null, mysteryFlag = inGame && u.game ? u.game.flags.get('mystery') : null;
    if (!inGame) { const l = SV.latestSave(); src = l ? srcFromSave(l.save) : emptySrc(); numbers = (l && l.save.body.chronicle) || new Chronicle().toJson(); curioFlag = l && l.save.body.world && l.save.body.world.flags ? l.save.body.world.flags.curio : null; mysteryFlag = l && l.save.body.world && l.save.body.world.flags ? l.save.body.world.flags.mystery : null; }
    const J = journeyState(D, src);
    const tiers = { gold: 0, silver: 0, copper: 0 };
    for (const [id, rec] of src.passed) { const m = D.missions.find((x) => x.id === id); if (!m || rec.jump) continue; tiers[tierOf((rec.medals || []).length, m.medals || 0)]++; }
    const w = (k, n) => this.w(k, n);
    const km = (m) => `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} ${w('km')}`;
    const card = (cls, title, rows) => el('section', 'cr-card ' + cls, grid, `<h4>${esc(title)}</h4>` + rows.map(([k, v, ui]) => `<div class="cr-kv"><span>${esc(k)}</span><b${ui ? ` data-ui="${ui}"` : ''}>${v}</b></div>`).join(''));
    const grid = el('div', 'cr-grid', body);
    card('cr-m', w('missions'), [[w('story'), `${J.story.done} / ${J.story.total} <small>${esc(pctText(J.story.pct))}</small>`, 'chron_story'], [w('side'), `${J.side.done} / ${J.side.total}`, 'chron_side'],
      [w('tries'), String(numbers.missions_tried || 0)], [w('replays'), String(numbers.replays || 0), 'chron_replays']]);
    const md = el('section', 'cr-card cr-md', grid, `<h4>${esc(w('medals'))}</h4><div class="cr-coins">` +
      ['gold', 'silver', 'copper'].map((t) => `<div class="cr-coin" data-ui="chron_${t}">${coinSvg(t)}<b>${tiers[t]}</b><small>${esc(w(t))}</small></div>`).join('') +
      `</div><div class="cr-kv"><span>${esc(w('medals'))}</span><b data-ui="chron_medals">${J.medals.got} / ${J.medals.max}</b></div>`);
    void md;
    card('cr-r', w('road'), [[w('on_foot'), esc(km(numbers.foot_m || 0)), 'chron_foot'], [w('ridden'), esc(km(numbers.ride_m || 0)), 'chron_ride'], [w('by_chariot'), esc(km(numbers.chariot_m || 0))], [w('time'), esc(playText(this.lang, J.playTime || (inGame ? u.playTime : 0)))]]);
    card('cr-f', w('foes'), [[w('spared'), String(numbers.spared || 0), 'chron_spared'], [w('slain'), String(numbers.slain || 0), 'chron_slain'], [w('fled'), String(numbers.fled || 0)]]);
    const rec = J.records.map(([k, v]) => [u.t(k), esc(v.replace('{wins}', u.t('wins')))]);
    card('cr-b', w('records'), rec.length ? rec : [[w('none_yet'), '—']]);
    const cc = curioCard(curioFlag, this.lang); cc.rows.push(mysteryRow(mysteryFlag, this.lang)); card('cr-c', cc.title, cc.rows);          // star stones, animals, high places (curio.js)
    if (u.kirti) u.kirti.chronicleCard(grid);                                               // Kirti, the compendium (kirti_ui.js)
    res.grid = true;
    this.lastChronicle = { story: J.story.done, medals: J.medals.got, tiers, numbers };
  }

  // ---------------------------------------------------------------- test hooks (window.__preview.ui.medals)
  testApi() {
    const self = this, u = this.u;
    return {
      replay: (id) => self.replay(id), again: () => self.again(), finish: () => self.finish(),
      replaying: () => (self.rp ? { id: self.rp.id, phase: self.rp.phase, runs: self.rp.runs } : null),
      lastReplay: () => self.lastReplay, canReplay: (id) => self.canReplay(id),
      record: (id) => { const g = u.game; const r = g && g.hub.missionLog.passed.get(id); return r ? clone(r) : null; },
      tier: (got, max) => tierOf(got, max),
      next: () => (self.nx ? { why: self.nx.why, opts: self.nx.opts.map((o) => ({ ...o })), shown: !!document.querySelector('.nx:not(.out)'), mini: !!self.nx.mini } : null),
      pending: () => (self.pending ? { ...self.pending } : null),
      want: (why) => { self.pending = { why: why || 'test', t: 0 }; return true; },
      showNext: (why) => self.showNext(why || 'test'), hideNext: () => self.hideNext(),
      picked: () => self.picked, chronicle: () => self.chron.toJson(), lastChronicle: () => self.lastChronicle || null,
      log: () => self.log.slice(),
    };
  }
}

// ---------------------------------------------------------------- the look: the lamp-black cards of the Journey, metal coins
let cssDone = false;
function css() {
  if (cssDone) return; cssDone = true;
  const s = document.createElement('style'); s.id = 'medals-css';
  s.textContent = `
  .md-coin { width: 40px; height: 40px; flex: none; }
  .md-coin .c-rim { fill: var(--m2); stroke: rgba(0, 0, 0, 0.45); stroke-width: 1; }
  .md-coin .c-face { fill: var(--m1); stroke: var(--m3); stroke-width: 1.2; }
  .md-coin .c-mark { stroke: var(--m3); }
  .md-coin.copper { --m1: #c7774a; --m2: #8f4b26; --m3: #5a2c12; }
  .md-coin.silver { --m1: #dfe3e6; --m2: #9ea6ad; --m3: #5d656c; }
  .md-coin.gold { --m1: #f6d27a; --m2: #c99231; --m3: #7a5414; }
  /* the pass card: the metal, the medals one by one */
  .pfc-medal { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 4px 0 6px; }
  .pfc-medal .md-coin { width: 46px; height: 46px; filter: drop-shadow(0 0 10px rgba(243, 208, 138, 0.35)); animation: pfpop 0.55s 0.15s both; }
  .pfc-medal b { font: 600 15px/1 var(--sans); letter-spacing: 0.2em; text-transform: uppercase; color: #fff; }
  #game-ui.hi .pfc-medal b { letter-spacing: 0.04em; font-family: var(--deva); }
  .pfc-medal[data-tier="gold"] b { color: #f6d27a; } .pfc-medal[data-tier="silver"] b { color: #dfe3e6; } .pfc-medal[data-tier="copper"] b { color: #e09a6c; }
  .pfc-stars.md-list { list-style: none; margin: 6px auto 4px; padding: 0; max-width: 380px; font-size: 14px; letter-spacing: 0; text-align: left; }
  .md-list li { display: flex; align-items: center; gap: 10px; padding: 5px 0; color: var(--u-dim); animation: ufade 0.4s both; }
  .md-list li:nth-child(1) { animation-delay: 0.45s; } .md-list li:nth-child(2) { animation-delay: 0.75s; } .md-list li:nth-child(3) { animation-delay: 1.05s; } .md-list li:nth-child(4) { animation-delay: 1.35s; } .md-list li:nth-child(n+5) { animation-delay: 1.6s; }
  .md-list li > i { flex: none; width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(243, 208, 138, 0.3); text-shadow: none; animation: none; }
  .md-list li.got > i, .md-list li.new > i, .md-list li.kept > i { background: radial-gradient(circle at 35% 30%, #fff3c8, #e0ad4f 60%, #9b6d1f); border-color: #f3d08a; }
  .md-list li.kept > i { opacity: 0.6; }
  .md-list li.got, .md-list li.new { color: #fff; }
  .md-list li > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .md-list li > em { flex: none; padding: 2px 8px; border-radius: 999px; background: #f3d08a; color: #1b1108; font: 700 10px/1.3 var(--sans); font-style: normal; letter-spacing: 0.12em; text-transform: uppercase; }
  .pfc-same { margin: 10px 0 0; font-size: 13px; color: var(--u-dim); font-style: italic; }
  .pfc .btns { gap: 10px; }
  .pfc .g-btn.replay { min-width: 120px; background: rgba(14, 10, 6, 0.6); border: 1px solid rgba(217, 164, 65, 0.6); color: var(--u-ink); }
  .g-card.mc.rp { border-color: rgba(200, 210, 220, 0.6); }
  @media (max-height: 500px) { .pfc-medal { grid-column: 1; margin: 2px 0; } .pfc-medal .md-coin { width: 36px; height: 36px; } .pfc-stars.md-list { margin: 2px 0; font-size: 13px; } .md-list li { padding: 3px 0; }
    .pfc-same { grid-column: 2; grid-row: 1 / 5; align-self: center; } .md-list li > span { flex: 0 1 auto; }
    /* a long medal ("Fight the first day without breaking a rule of fair war.") on two lines, not cut short */
    .md-list li { padding: 2px 0; } .md-list li > span { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; line-height: 1.2; } }
  /* the Journey: a coin by a done mission, Replay */
  .jy-ms li .md-coin { width: 20px; height: 20px; }
  .jy-rp { flex: none; min-height: 32px; padding: 4px 12px; border: 1px solid rgba(217, 164, 65, 0.5); border-radius: 999px; background: rgba(224, 173, 79, 0.1); color: var(--u-ink); font: 600 12px/1 var(--sans); letter-spacing: 0.06em; cursor: pointer; }
  .ui-layer.hi .jy-rp { font-family: var(--deva); }
  .jy-rp:hover, .jy-rp.focus { border-color: var(--u-gold2); background: rgba(224, 173, 79, 0.25); color: #fff; }
  .jy-chron { width: 100%; min-height: 44px; border: 1px solid var(--u-line); border-radius: 8px; background: rgba(14, 10, 6, 0.72); color: var(--u-ink); font: 600 15px/1 var(--sans); cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; }
  .jy-chron:hover, .jy-chron.focus { border-color: var(--u-gold2); color: #fff; }
  @media (pointer: coarse) { .jy-rp { min-height: 40px; padding: 6px 14px; font-size: 13px; } }
  /* the "Next" card: three things to do, with minutes; the game goes on under it.  It stands left of the hero, who is in the middle, and of
     whoever talks to him (--nx: how far it is moved back by its own width; upright or in the saddle it is in the middle) */
  .nx { position: fixed; z-index: 4; right: 58%; top: 50%; transform: translate(var(--nx, 0), -50%); width: min(400px, 38vw); padding: 12px 14px 10px; background: rgba(14, 10, 6, 0.86);
        border: 1px solid rgba(217, 164, 65, 0.5); border-radius: 12px; box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55); color: var(--u-ink, #f1e3c4); font-family: var(--sans, system-ui);
        animation: nxin 0.4s cubic-bezier(0.2, 0.8, 0.2, 1); -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
  .nx.out { opacity: 0; transform: translate(var(--nx, 0), -46%); transition: opacity 0.25s, transform 0.25s; pointer-events: none; }
  body.ui-on .nx { visibility: hidden; }
  @media (max-aspect-ratio: 1/1) { .nx { --nx: 50%; right: 50%; width: min(400px, 86vw); } }
  @keyframes nxin { from { opacity: 0; transform: translate(var(--nx, 0), -44%); } to { opacity: 1; transform: translate(var(--nx, 0), -50%); } }
  .nx header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 0 6px 4px; }
  .nx header small { display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; color: var(--u-gold2, #f3d08a); }
  .nx.hi header small { letter-spacing: 0.04em; font-size: 13px; }
  .nx-list { display: flex; flex-direction: column; gap: 6px; }
  .nx-o { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 8px 12px; border: 1px solid rgba(217, 164, 65, 0.28); border-radius: 9px; background: rgba(255, 255, 255, 0.04);
          color: inherit; text-align: left; cursor: pointer; animation: ufade 0.35s both; font: inherit; }
  .nx-o:hover, .nx-o:active { border-color: var(--u-gold2, #f3d08a); background: rgba(224, 173, 79, 0.16); }
  .nx-o span { flex: 1; min-width: 0; }
  .nx-o small { display: block; font-size: 10px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-dim, #c9b48c); }
  .nx.hi .nx-o small { letter-spacing: 0.02em; font-size: 12px; }
  .nx-o b { display: block; margin-top: 2px; font: 400 17px/1.2 var(--disp, serif); color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nx.hi .nx-o b { font-family: var(--deva, sans-serif); font-weight: 600; }
  .nx-o em { flex: none; padding: 3px 9px; border-radius: 999px; background: rgba(224, 173, 79, 0.14); border: 1px solid rgba(224, 173, 79, 0.4); font: 600 12px/1.2 var(--sans, system-ui); font-style: normal; color: #fff; }
  .nx-ic { flex: none; width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; }
  .nx-o.story .nx-ic { color: #f3c04f; background: #f3c04f; box-shadow: 0 0 10px rgba(243, 192, 79, 0.7); }
  .nx-o.job .nx-ic { color: #6fb2e8; background: #6fb2e8; }
  .nx-o.rumour .nx-ic { color: #e8e1cf; border-style: dashed; }
  .nx-o.explore .nx-ic { color: #9fcf86; }
  .nx-x { flex: none; min-height: 40px; min-width: 64px; padding: 6px 14px; border: 1px solid rgba(217, 164, 65, 0.35); border-radius: 999px; background: none; color: var(--u-dim, #c9b48c); font: 600 13px/1 var(--sans, system-ui); cursor: pointer; }
  .nx-x:hover, .nx-x:active { color: #fff; border-color: var(--u-gold2, #f3d08a); }
  /* a phone held sideways: under the top line, between the stick and the buttons (none of them covered) */
  @media (max-height: 500px) { .nx { top: 92px; transform: translate(var(--nx, 0), 0); width: min(400px, 38vw); padding: 7px 9px 8px; animation: nxin2 0.4s; }
    .nx.out { transform: translate(var(--nx, 0), -6%); } .nx-list { gap: 5px; } .nx-o { min-height: 46px; padding: 4px 10px; gap: 10px; } .nx-o b { font-size: 14px; white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; } .nx-o em { font-size: 11px; padding: 2px 7px; }
    .nx-o small { display: none; }      /* a short screen: the dot's colour says story / side job / rumour; the whole name in up to two lines, the card clear of the subtitles */
    .nx header { padding-bottom: 4px; } .nx-x { min-height: 36px; } }
  /* smaller on a phone: two rows (the story and the side job), high on the screen, clear of the hero */
  @media (max-height: 500px) { .nx { top: var(--top-t, 68px); width: min(290px, 38vw); padding: 4px 8px 7px; } .nx-o { min-height: 44px; } .nx-o b { font-size: 13px; } .nx-o:nth-child(n+3) { display: none; } .nx.hi .nx-o b { font-size: 14px; }
    /* (the third, a rumour, is a small button in the top row, beside Roam) */
    .nx header small { letter-spacing: 0.08em; white-space: nowrap; } .nx .nx-o.rumour:nth-child(3) { display: flex; position: absolute; top: 4px; right: 78px; min-height: 36px; padding: 0 9px; gap: 6px; border-radius: 999px; }
    .nx-o.rumour:nth-child(3) b, .nx-o.rumour:nth-child(3) em { display: none; } .nx .nx-o.rumour:nth-child(3) small { display: block; font-size: 12px; letter-spacing: 0; text-transform: none; color: #fff; } .nx-o.rumour:nth-child(3) .nx-ic { width: 9px; height: 9px; }
    /* ("Roam" keeps one width, whatever the phone's font: it grew under the rumour's button) */
    .nx-x { width: 65px; min-width: 0; padding: 6px 2px; white-space: nowrap; } }
  /* a narrow phone: the rumour's button lay over the end of "What next?" */
  @media (max-height: 500px) and (max-width: 720px) { .nx header small { letter-spacing: 0; } .nx .nx-o.rumour:nth-child(3) { padding: 0 6px; } .nx .nx-o.rumour:nth-child(3) .nx-ic { display: none; } }
  body:has(.nx:not(.out)) #game-ui .g-next { display: none; }      /* (it says the same) */
  /* in the saddle: one line */
  .nx.mini { --nx: 50%; right: 50%; width: auto; top: var(--top-t, 68px); transform: translate(var(--nx, 0), 0); padding: 0; border-radius: 999px; background: rgba(14, 10, 6, 0.72); box-shadow: none; animation: none; cursor: pointer; }
  .nx.mini header { min-height: 44px; padding: 0 18px; } .nx.mini header small::after { content: ' ›'; } .nx.mini .nx-list, .nx.mini .nx-x { display: none; }
  @keyframes nxin2 { from { opacity: 0; transform: translate(var(--nx, 0), -8%); } to { opacity: 1; transform: translate(var(--nx, 0), 0); } }
  /* the Chronicle */
  .p-body.cr { overflow: auto; }
  .cr-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; width: 100%; max-width: 960px; align-items: start; }      /* (width: without it the row of cards was wider than a small phone and cut off at both sides) */
  .cr-card { padding: 12px 16px; border: 1px solid var(--u-line); border-radius: 8px; background: rgba(14, 10, 6, 0.72); }
  .cr-card h4 { margin: 0 0 6px; font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: var(--u-gold); }
  .ui-layer.hi .cr-card h4 { letter-spacing: 0.04em; font-size: 13px; }
  .cr-kv { display: flex; justify-content: space-between; gap: 10px; padding: 5px 0; border-top: 1px solid rgba(217, 164, 65, 0.1); font-size: 14px; color: var(--u-dim); }
  .cr-kv b { color: #fff; font-weight: 600; } .cr-kv b small { color: var(--u-dim); font-weight: 400; margin-left: 4px; }
  .cr-coins { display: flex; justify-content: space-around; padding: 4px 0 8px; }
  .cr-coin { display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .cr-coin b { font: 600 20px/1 var(--sans); color: #fff; } .cr-coin small { font-size: 11px; color: var(--u-dim); }
  `;
  document.head.appendChild(s);
}
