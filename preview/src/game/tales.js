// The wandering suta (doc 18 CU3, after the biwa player of Ghost of Tsushima's Mythic Tales): Kirtiman, a bard with a
// vina, stands at a few places of Hastinapura by the hour of the day (the river steps in the morning, the market lane
// at midday, the sutas' quarter in the evening; nowhere at night).  Walk up to him and Listen: he tells the next tale
// of the epic's side stories in short subtitle lines (Nala and Damayanti, Savitri, Shakuntala, the churning of the
// ocean; tales_words.js), and the tale ends by naming someone in town.  Heard, it sets the flag `tale.<id>.heard`, the
// flag the tale's side mission waits for (game/missions/side_tale_*.json, availability.requires), so the campaign
// shows that mission as side work (a blue T) from then on; the way mark goes to its giver when none is set.
// Flags are in the save, so nothing else is kept here.  Cheap: one person, there only while the hero is within 110 m
// of the spot; a look twice a second.  Test hooks: testApi() (window.__preview.game.tales(), test_tales.mjs).
import * as THREE from 'three';
import { inHours } from './mission.js';
import { NAMES, ITEMS } from './text.js';
import { TALES, TW, TALE_NAMES, TALE_ITEMS } from './tales_words.js';
import { registerBlipKind } from '../ui/radar_kinds.js';
import { awayFromStalls, townAt } from './jobpost.js';
import { spoken } from '../audio/spoken.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// where he is by the hour ([from, to) game hours), and a step aside from the place (metres east, north)
export const SPOTS = [
  { from: 6, to: 11, loc: 'loc_hastina_steps', off: [-7, -5] },
  { from: 11, to: 16, loc: 'loc_market_lane', off: [-15, 10] },
  { from: 16, to: 21, loc: 'loc_suta_quarter', off: [0, 5] },
];
const NEAR_M = 110, FAR_M = 150, TALK_M = 3.2, AWAY_M = 12, LINE_S = 3.4;
// his look: a built body in a suta's clothes (linear colours of the cloth materials), an old man, no weapons
const BODY = { char: 'vyasa', colours: { Dhoti: [0.72, 0.62, 0.38], Uttariya: [0.06, 0.28, 0.3], Sash: [0.62, 0.4, 0.05] } };
const NPC = 'npc_x_tale_suta';

for (const [k, v] of Object.entries(TALE_NAMES)) NAMES[k] = NAMES[k] || v;
for (const [k, v] of Object.entries(TALE_ITEMS)) ITEMS[k] = ITEMS[k] || v;
registerBlipKind('suta', { shape: 'square', color: '#e8dcc0', ink: '#3a2614', letter: 'S', size: 11, edge: false, label: { en: TW.en.suta_blip, hi: TW.hi.suta_blip } });

export class Tales {
  constructor(g) {
    this.g = g; this.person = null; this.spot = null; this.offered = false; this.telling = null; this.acc = 1; this.blipOn = false;
    this.log = [];
    g.bus.on('MissionStarted', () => this.stop(true));
  }
  reset() { this.stop(true); this.clearPerson(); this.spot = null; this.log = []; }
  get lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k) { return (TW[this.lang] && TW[this.lang][k]) ?? TW.en[k] ?? k; }
  tx(pair) { return this.lang === 'hi' ? pair[1] : pair[0]; }
  heard(id) { return !!this.g.flags.get(`tale.${id}.heard`); }
  nextTale() { return TALES.find((t) => !this.heard(t.id)) || null; }
  spotAt(h) { return SPOTS.find((s) => inHours(h, s.from, s.to)) || null; }
  // the spot of a place in the mission frame (F0) and in km
  spotF0(s) {
    const g = this.g; const base = g.locF0(s.loc); if (!base) return null;
    const eb = !!(g.economy && g.economy.built);
    const town = townAt(g, base);
    if (!s.f0 || (!(this.telling && this.spot === s) && (s.f0base.distanceToSquared(base) > 1 || s.eb !== eb || town > s.town))) {
      if (this.person && this.spot === s) this.clearPerson();          // (he comes at the new place, tick; standing there he would be in his own way)
      s.f0base = base.clone(); s.eb = eb; s.town = town;
      s.f0 = awayFromStalls(g, g.onGround(g.free(base.clone().add(V(s.off[0], 0, -s.off[1])), 12, 1.2)));          // (1.2 m: room for the hero beside him)
    }
    return s.f0.clone();
  }
  spotKm(s) { const p = this.spotF0(s); return p ? this.g.f0ToKm(p) : null; }
  blocked() {
    const g = this.g;
    return g.runner.busy || g.endingRunning || g.coldOpen || g.cine || (g.campaign && g.campaign.live && g.campaign.live.started) || !!(g.jobs && g.jobs.run);
  }

  // ------------------------------------------------------------ the person
  spawnPerson(at) {
    const g = this.g; const sys = g.sys; const orig = sys.specFor;
    sys.specFor = () => ({ char: null, fallback: { char: BODY.char, colours: BODY.colours } });
    let id; try { id = g.spawnNpc({ npcId: NPC, model: 'suta', location: null, entityId: 'tale_suta_' + g.nextId }); } finally { sys.specFor = orig; }
    const n = g.npcs.get(id); n.standIn = false; n.tale = true;
    g.placeNpc(n, at); n.home = at.clone();
    n.yaw = Math.atan2(g.heroF0().x - at.x, g.heroF0().z - at.z); n.obj.rotation.y = n.yaw;
    this.person = n; return n;
  }
  clearPerson() { if (this.person) { this.g.despawnNpc(this.person.id); this.person = null; } }

  // ------------------------------------------------------------ each logic step
  tick(dt) {
    const g = this.g;
    if (this.telling) this.updateTelling(dt);
    this.acc += dt; if (this.acc < 0.5) return; this.acc = 0;
    if (g.runner.busy || g.endingRunning || g.coldOpen) { this.stop(true); this.clearPerson(); this.blip(null); this.offered = false; return; }
    const s = this.spotAt(g.hour);
    if (s !== this.spot) { this.stop(true); this.clearPerson(); this.spot = s; }
    if (!s) { this.blip(null); this.offered = false; return; }
    const at = this.spotF0(s); if (!at) { this.blip(null); return; }
    this.blip(g.f0ToKm(at));
    const me = g.heroF0(); const d = flatD(at, me);
    if (!this.person && d < NEAR_M) this.spawnPerson(at);
    else if (this.person && d > FAR_M && !this.telling) this.clearPerson();
    this.offered = !!(this.person && !this.telling && !this.blocked() && flatD(this.person.pos, me) < TALK_M);
  }
  blip(km) {
    const hud = this.g.hud;
    if (km) { hud.setBlip('tale:suta', { pos: { x: km.x, y: km.y }, kind: 'suta', label: this.w('suta') }); this.blipOn = true; }
    else if (this.blipOn) { hud.clearBlip('tale:suta'); this.blipOn = false; }
  }

  // ------------------------------------------------------------ prompt and E (game.js updatePrompt / interact)
  promptText() {
    if (this.telling) return '';                 // the lines are on screen; E goes to the next one
    if (!this.offered) return null;
    return `${this.w('listen')}: ${this.g.hud.name(NPC)}`;
  }
  interact() {
    if (this.telling) { this.telling.left = 0; spoken.stop(); return true; }
    // (looked at twice a second: a hero who just travelled off, or stands at the job post, is not talking to him)
    if (!this.offered || !this.person || flatD(this.person.pos, this.g.heroF0()) >= TALK_M) return false;
    this.tell(); return true;
  }
  back() { if (!this.telling) return false; this.stop(false); return true; }

  // ------------------------------------------------------------ the telling: short lines one after the other
  tell() {
    const g = this.g; const t = this.nextTale();
    const lines = [];
    if (!this.log.length && t) lines.push([TW.en.hello, TW.hi.hello]);
    if (t) { lines.push(...t.lines, t.seek); } else lines.push([TW.en.no_tale, TW.hi.no_tale]);
    this.telling = { tale: t, lines, i: -1, left: 0 };
    if (this.person) this.person.lookUntil = performance.now() + 60000;
    this.offered = false;
    if (g.c.heroControls && g.c.heroControls.social && g.c.heroControls.social.menu && g.c.heroControls.social.close) g.c.heroControls.social.close();
    this.updateTelling(0);
    return true;
  }
  updateTelling(dt) {
    const g = this.g; const T = this.telling;
    if (this.person && flatD(this.person.pos, g.heroF0()) > AWAY_M) { this.stop(false); return; }
    T.left -= dt;
    if (T.left > 0 || spoken.holds()) return;
    T.i++;
    if (T.i >= T.lines.length) { this.finish(); return; }
    g.hud.showSubtitle(NPC, this.tx(T.lines[T.i]), 0, { kind: 'tale' });
    T.left = LINE_S;
    if (this.person) this.person.lookUntil = performance.now() + 6000;
  }
  clearSub() { const s = this.g.hud.render.sub; if (s && s.info && s.info.kind === 'tale') this.g.hud.showSubtitle(null, null); }
  // walked off or a mission started: the tale is not heard (he tells it again next time)
  stop(quiet) { if (!this.telling) return; this.telling = null; this.clearSub(); if (!quiet) this.log.push({ t: 'cut' }); }
  finish() {
    const g = this.g; const T = this.telling; this.telling = null; this.clearSub();
    const t = T.tale; this.log.push({ t: 'told', id: t ? t.id : null });
    if (!t) return;
    g.flags.set(`tale.${t.id}.heard`, true);
    g.bus.emit('TaleHeard', { tale: t.id, mission: t.mission });
    // the campaign shows its mission as side work at once (fetched now, its blip on the next look)
    if (g.campaign) { g.campaign.load(t.mission); g.campaign.acc = 1; }
    const meta = g.campaign && g.campaign.meta(t.mission);
    const title = meta && meta.title ? (meta.title[this.lang] || meta.title.en) : '';
    g.hud.consequence(`<b>✦</b> ${esc(this.w('new_tale'))}${title ? ': ' + esc(title) : ''}`, 'info', 5);
    // the way mark to the one the tale named, unless the player set his own
    const ui = g.c.heroControls && g.c.heroControls.c && g.c.heroControls.c.ui;
    const km = g.location(t.place);
    if (km && !(ui && ui.waypoint)) { if (ui && ui.setWaypoint) ui.setWaypoint({ x: km.x, y: km.y }); else g.hud.setBlip('ui:waypoint', { pos: { x: km.x, y: km.y }, kind: 'waypoint' }); }
  }

  // ------------------------------------------------------------ test hooks (test_tales.mjs)
  testApi() {
    const T = this, g = this.g;
    return {
      state: () => ({
        hour: g.hour, spot: T.spot ? T.spot.loc : null, person: !!T.person, offered: T.offered, prompt: T.promptText(),
        telling: T.telling ? { tale: T.telling.tale && T.telling.tale.id, line: T.telling.i, lines: T.telling.lines.length } : null,
        subtitle: g.hud.render.sub && g.hud.render.sub.info && g.hud.render.sub.info.kind === 'tale' ? g.hud.render.sub.text : null,
        heard: TALES.filter((t) => T.heard(t.id)).map((t) => t.id), next: T.nextTale() ? T.nextTale().id : null,
        blip: T.blipOn, log: T.log.slice(-6),
      }),
      spots: () => SPOTS.map((s) => ({ loc: s.loc, from: s.from, to: s.to })),
      spotAt: (h) => { const s = T.spotAt(h); return s ? s.loc : null; },
      tales: () => TALES.map((t) => ({ id: t.id, mission: t.mission, place: t.place, lines: t.lines.length, words: Math.max(...[...t.lines, t.seek].flatMap((l) => l.slice(0, 2).map((x) => x.split(/\s+/).length))) })),
      // stand by him (a step in front, facing him)
      goTo: () => {
        const s = T.spot || T.spotAt(g.hour); if (!s) return false; const at = T.spotF0(s); if (!at) return false;
        const q = g.onGround(g.free(at.clone().add(V(1.8, 0, 0)), 3, 0.4)); g.placeHero(q, Math.atan2(at.x - q.x, at.z - q.z)); T.acc = 1; return true;
      },
      walkAway: () => { const p = g.heroF0().add(V(AWAY_M + 6, 0, 0)); g.placeHero(g.onGround(g.free(p, 4, 0.4))); },
      hear: (id) => { g.flags.set(`tale.${id}.heard`, true); },
    };
  }
}

function esc(s) { return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
