// The running game as the menus see it: start a new game, put everything back for "quit to title", take a save of
// where the player is (position, time of day, the mission and its last checkpoint, things carried, money, what was
// passed) and put a save back.  It works on the mission slice (src/game/game.js) from outside, through the same
// runner calls the slice's own retry uses (MissionRunner.restoreTo, then MissionRetry and enterStage).
import { indoor } from '../game/indoor.js';
import { cpToJson, cpFromJson } from './saves.js';
import { activeProfile } from './profiles.js';
import { readHeroes } from '../game/heroes_rules.js';

const PROGRESS0 = () => ({ chapter: 1, dharma: 0, standing: {}, skill: {}, xp: 0, level: 1, grade: 'padati', kingsMen: 0 });
export const yawToDeg = (yaw) => ((((Math.PI - yaw) * 180) / Math.PI) % 360 + 360) % 360;
export const degToYaw = (deg) => Math.PI - (deg * Math.PI) / 180;

export class Session {
  // ctx: { game(), gameApi(), state, world, manifest(), placeKm(x, y, z, deg), loadAroundKm(x, y, progress), timeName(), setTimeName(name) }
  constructor(ctx) { this.c = ctx; }
  get game() { return this.c.game(); }

  // everything back to how a new game starts; the hero at the start of the built world
  reset() {
    const g = this.game;
    if (g) {
      const r = g.runner;
      try { if (r.ctx && (r.state === 'failed' || r.state === 'stage')) r.quit(); } catch (e) { console.warn('quit', e); }
      r.dialogue.stopAll();
      g.endCine(true); g.stopArchery(); g.stealth = null; g.aiming = false;
      g.choice = null; g.hud.choices(null); g.hud.failScreen(null); g.failInfo = null; g.passShown = false; g.passResult = null;
      g.hud.setObjective(null); g.hud.showHint(null); g.hud.showWarning(null); g.hud.prompt(null);
      g.hud.card.classList.remove('on'); g.hud.cardLeft = 0;
      for (const id of [...g.hud.timers.keys()]) g.hud.hideTimer(id);
      g.items.clear(); g.money = 0; g.onItems();
      g.flags.clear(); g.flags.set('prologue.done', true);
      Object.assign(g.progress, PROGRESS0());
      const log = g.hub.missionLog; log.passed.clear(); log.fails.clear(); log.unlocks.clear();
      r.lastResult = null; r.lastCtx = null;
      g.triggers.declined.clear(); g.triggers.offered = null; g.triggers.hideAll(); g.triggers.acc = 1;
      g.cpHero = null; g.headOff = false; g.clearDropped();
      if (g.heat) g.heat.reset();                 // the wanted level is not saved (player/heat.js)
      g.hud.clearBlip('ui:waypoint');
      // the story starts again: the first mission, no choices made, no ending playing
      g.bigChoice = null; g.endingRunning = false; g.hud.letterboxOn(false); g.hud.choices(null);
      if (g.runner.missions.ch01_school_of_arms) g.def = g.runner.missions.ch01_school_of_arms;
      if (g.campaign) g.campaign.reset();
      if (g.jobs) g.jobs.reset();
      if (g.encounters) g.encounters.reset();
      if (g.tales) { g.tales.reset(); g.jobpost.reset(); } if (g.endcards) g.endcards.life.reset();
      if (g.opening) g.opening.reset();
      if (g.patra) g.patra.reset();
      if (g.echoes) g.echoes.reset();
      if (g.heroes) g.heroes.reset();
      g.setHour(8);
    }
    const m = this.c.manifest();
    this.c.placeKm(m.start.x_km, m.start.y_km, null, 0);
  }

  // stand in front of the mission giver, facing him (the start of New game and of a chapter replay)
  toGiver() {
    const g = this.game, api = this.c.gameApi(); if (!g || !api) return false;
    if (g.ensureGiver) g.ensureGiver(g.def);
    const ok = api.teleport(g.def.giver.npc); api.face(g.def.giver.npc);
    return ok;
  }
  async startMission(id) {
    const g = this.game; if (!g) return false;
    if (id && g.runner.missions[id]) g.def = g.runner.missions[id];
    // the ground of its first scene is there before it begins (chosen from the list in another land: it began on a bare field)
    const at = g.def.giver && g.def.giver.location && g.location(g.def.giver.location);
    if (at && !this.c.world.tileAt(at.x, at.y) && this.c.loadAroundKm) await Promise.race([this.c.loadAroundKm(at.x, at.y), new Promise((r) => setTimeout(r, 12000))]).catch(() => {});
    this.toGiver();
    return g.triggers.accept(id || g.def.id);
  }

  // a mission that begins anew after all: what it had put in his hands goes (it gives it again; two bundles of bows, one of them for ever)
  takeBack(def, cp) {
    const g = this.game, gives = new Set(def.stages.flatMap((s) => [...(s.on_enter || []), ...(s.on_exit || [])]).filter((a) => a.do === 'give_item').map((a) => a.item));
    for (const [i, n] of cp.items || []) if (gives.has(i) || i === 'item_bow_bundle' || i === 'item_wooden_bird') g.hub.inventory.take(i, n);
  }
  missionNow() {
    const g = this.game; if (!g) return null;
    const r = g.runner; if (!r.ctx || (r.state !== 'stage' && r.state !== 'failed')) return null;
    return r;
  }

  // ------------------------------------------------------------ a save of now (header and body of doc 11 C11.5)
  snapshot(extra = {}) { const r = this.missionNow(); return r ? r.atCheckpoint(() => this.saveNow(extra)) : this.saveNow(extra); }
  saveNow(extra) {
    const g = this.game, st = this.c.state, w = this.c.world;
    const km = w.toWorldKm(st.pos);
    let position = { region: null, x_km: +km.x.toFixed(5), y_km: +km.y.toFixed(5), z_m: +st.pos.y.toFixed(2), heading_deg: +yawToDeg(st.yaw).toFixed(1) };
    if (indoor.on) position = { region: null, ...indoor.on.outside };          // (saved in a room of the town: he comes back before its door, town_doors.js)
    let active = null;
    const r = this.missionNow();
    if (r) {
      // inside a mission the save keeps its last checkpoint (doc 11 C11.4): the player goes on from there
      const cp = r.cp || r.startCp;
      active = { id: r.ctx.def.id, checkpoint_stage: cp.stageId, stage_now: r.ctx.stageId, checkpoint: cpToJson(cp), elapsed: Math.round(r.ctx.elapsed) };
      if (g.cpHero && g.cpHero.stage === cp.stageId) {
        const k = g.f0ToKm(g.cpHero.pos);
        position = { region: null, x_km: +k.x.toFixed(5), y_km: +k.y.toFixed(5), z_m: +g.cpHero.pos.y.toFixed(2), heading_deg: +yawToDeg(g.cpHero.yaw).toFixed(1) };
      }
    }
    const tile = w.tileAt(position.x_km, position.y_km); position.region = tile ? tile.tile.region : null;
    const hour = g ? g.hour : null; const timeName = this.c.timeName();
    const money = g ? g.money : 0;
    const H = g && g.heroes ? g.heroes.toSave(position) : null;
    const body = {
      world: { day: 1, minute: hour != null ? Math.round(hour * 60) : null, time: timeName, chapter: g ? g.progress.chapter : 1, side: g ? g.flags.get('dharma.side') ?? null : null,
        flags: g ? Object.fromEntries([...g.flags].filter(([, v]) => v !== undefined)) : {} },
      // the three heroes, each with what is his own (src/game/heroes.js; without it: a page with no hero controls)
      heroes: H ? H.heroes : { p_sainik: {
        unlocked: true, name: null, position,
        purse: { nishka: Math.floor(money + 1e-9), krishnala: Math.round((money - Math.floor(money + 1e-9)) * 100) },
        inventory: g ? [...g.items].filter(([, n]) => n > 0).map(([id, count]) => ({ id, count })) : [],
        xp: g ? g.progress.xp : 0, level: g ? g.progress.level : 1, grade: g ? g.progress.grade : 'padati', dharma: g ? g.progress.dharma : 0,
        standing: g ? { ...g.progress.standing } : {}, skills: g ? { ...g.progress.skill } : {},
      } },
      missions: {
        passed: g ? [...g.hub.missionLog.passed].map(([id, rec]) => ({ id, ...rec })) : [],
        fails: g ? Object.fromEntries(g.hub.missionLog.fails) : {}, unlocks: g ? [...g.hub.missionLog.unlocks] : [],
        active,
      },
      // the story campaign (src/game/campaign.js): the choices made, how missions ended, chance meetings
      campaign: g && g.campaign ? g.campaign.toJson() : null,
      // the side activities' records (src/game/activities.js)
      jobs: g && g.jobs ? g.jobs.toJson() : null,
      patra: g && g.patra ? g.patra.toJson() : null,          // the palm-leaf letters (src/ui/patra.js)
      // the deeds the world remembers (src/game/echoes.js)
      echoes: g && g.echoes ? g.echoes.toJson() : null,
      // whose save it is (profiles.js): the player profile, so a later cloud copy knows where it belongs
      profile: (() => { const p = activeProfile(); return p ? { id: p.id, name: p.name } : null; })(),
      ...extra.body,
    };
    return { body, position, active, hero: H ? H.active : 'p_sainik' };
  }

  // ------------------------------------------------------------ put a save back
  async restore(save, progress = () => {}) {
    const g = this.game, b = save.body, who = readHeroes(save), h = who.recs[who.active];
    const m0 = this.c.manifest().start, pos = h.place || { x_km: m0.x_km, y_km: m0.y_km, z_m: null, heading_deg: 0 };        // (no hero's place can be read: the start)
    progress(0.1);
    this.reset();
    await this.c.loadAroundKm(pos.x_km, pos.y_km, (f) => progress(0.1 + 0.6 * f));
    progress(0.75);
    if (g) {
      for (const [id, n] of Object.entries(h.items)) g.items.set(id, n);
      g.money = h.money; g.onItems();
      g.flags.clear(); for (const [k, v] of Object.entries(b.world.flags || {})) g.flags.set(k, v);
      if (!g.flags.has('prologue.done')) g.flags.set('prologue.done', true);
      Object.assign(g.progress, PROGRESS0(), { chapter: b.world.chapter || 1, xp: h.xp, level: h.level, grade: h.grade, dharma: h.dharma, standing: { ...h.standing }, skill: { ...h.skill }, kingsMen: h.kingsMen });
      if (g.heroes) g.heroes.fromSave(save);           // who is played, and what the other two have (src/game/heroes.js)
      const log = g.hub.missionLog;
      for (const p of b.missions.passed || []) { const { id, ...rec } = p; log.markPassed(id, rec); }
      for (const [k, n] of Object.entries(b.missions.fails || {})) log.fails.set(k, n);
      for (const u of b.missions.unlocks || []) log.unlocks.add(u);
      if (g.campaign) g.campaign.fromJson(b.campaign);
      if (g.jobs) g.jobs.fromJson(b.jobs);
      if (g.patra) g.patra.fromJson(b.patra);
      if (g.echoes) g.echoes.fromJson(b.echoes);
      if (g.opening) g.opening.fromFlags();          // a lent horse not taken yet comes again (opening.js)
    }
    // off the horse or the chariot first: a save loaded while driving kept him on the reins, and the chariot took him
    // back to where it stood (the save's place lost)
    const hm = g && g.c && g.c.heroControls && g.c.heroControls.mount;
    if (hm) { if (hm.riding) hm.dismount(true); if (hm.driving) hm.leaveChariot(); }
    this.c.placeKm(pos.x_km, pos.y_km, pos.z_m, pos.heading_deg);
    // far out on the land (src/land): its ground is made round him, then he is set on it
    if (this.c.world.land && this.c.world.tileAt(pos.x_km, pos.y_km)) await this.c.world.land.ready({ x: pos.x_km, y: pos.y_km }, 4000);          // (until the houses on a story place's open ground are gone)
    else if (this.c.world.land) { await this.c.world.land.ready({ x: pos.x_km, y: pos.y_km }, 15000); this.c.placeKm(pos.x_km, pos.y_km, pos.z_m, pos.heading_deg); }
    const a = b.missions.active;
    if (g && g.campaign && a && !g.runner.missions[a.id]) await g.campaign.load(a.id);
    let mission = null, restarted = false; if (g) g.setMoon(true);
    if (g && a && g.runner.missions[a.id]) {
      const r = g.runner; const def = r.missions[a.id], cp = cpFromJson(a.checkpoint);
      // the mission file changed since and that stage is no longer in it: the mission from its start, at its place and hour (it failed with "no stage")
      const gone = !!cp && !def.stages.some((s) => s.id === cp.stageId);
      if (gone) { this.takeBack(def, cp); if (g.acts && g.acts.st) g.acts.st.held = null; await this.startMission(a.id); restarted = true; } else r.start(a.id);
      // the save goes on with a mission that was started before: no start card (the runner's MissionStarted shows it)
      g.hud.card.classList.remove('on'); g.hud.cardLeft = 0;
      if (!gone && cp && cp.stageId !== def.start_stage) {
        g.endCine(true);
        const p = g.onGround(g.kmToF0({ x: pos.x_km, y: pos.y_km })); if (pos.z_m != null) p.y = Math.max(p.y, pos.z_m);
        g.cpHero = { stage: cp.stageId, pos: p, yaw: degToYaw(pos.heading_deg || 0) };
        r.restoreTo(cp);
        g.bus.emit('MissionRetry', { missionId: a.id, stageId: cp.stageId });
        r.enterStage(cp.stageId);
      }
      if (!gone && r.ctx && a.elapsed > 0) r.ctx.elapsed = a.elapsed;          // (the time of the record goes on too)
      mission = { id: a.id, stage: r.ctx ? r.ctx.stageId : null, ...(gone ? { gone: cp.stageId } : {}) };
    } else if (a) mission = { id: a.id, missing: true };
    if (g && !mission && g.walledIn) g.walledIn.ask();          // (an old save: a house may stand there now)
    // the time of day of the save (after the mission's own start, which sets its hour)
    if (g && !restarted && b.world.minute != null) g.setHour(b.world.minute / 60);
    // (a time shown by its name against the clock, a story's; a save from before the night was called evening then)
    const was = restarted ? null : b.world.time, now = this.c.timeName(); if (was && was !== now && !(was === 'evening' && now === 'night')) this.c.setTimeName(was);
    if (g && g.heroes) await g.heroes.settle();        // his body is on before the loading screen goes
    progress(1);
    return { mission };
  }
}
