// Playing together in the world (the Sabha, docs/design/19-multiplayer.md): the other players' Sainiks walking, riding
// and fighting where they are, drawn 120 ms behind (interpolation); this hero's own moves sent ten times a second and
// put back where the server says when it refuses one (reconciliation); his strikes and arrows sent for the server to
// judge; bouts, the race, the archery and the co-op work shown in a small HUD with the judge's lines.
// The server (server/sabha) decides everything that counts; this page only shows it.  Hooks: main.js (attach),
// hero.js update (one line), ui.js (the pause menu's "Play together" panel, sabha_ui.js).
import * as THREE from 'three';
import { SabhaNet, readServer } from './sabha_net.js';
import { sw } from './sabha_words.js';
import * as R from '../../../server/sabha/rules.js';
import { SabhaPeople } from './sabha_people.js';
import { SabhaWork } from './sabha_work.js';
import { Solid } from './sabha_solid.js';
import { audio } from '../audio/audio.js';
import { registerBlipKind } from '../ui/radar_kinds.js';
import { activeProfile } from '../ui/profiles.js';
import { content } from '../ui/content.js';

const SEND_S = 0.1;                 // state updates: ten a second
const HUD_S = 0.25;
const GROUND = [[8, 9], [9, 9]];      // the km squares he plays on (server/sabha/venues.js)
const SAVE = 'rathayuga.sabha';
const RETRY_S = 2;                  // a dropped line: try again this often, for as long as the server holds the place (R.HOLD.s)
const SILENT_S = 6;                 // the server speaks ten times a second: this long without a word (counted while the page runs) is a dead line
const AGAIN_S = 20;                 // "Again" is offered this long after a bout, a race, the archery or the riddles
const WALL_S = 0.5;                 // walls toward the players near, twice a second (doc 21 Q8)
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (tag, cls, parent, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e; };
const _v = new THREE.Vector3();

registerBlipKind('ally', { shape: 'dot', color: '#58c7ff', ring: '#ffffff', size: 7.5, edge: true, label: { en: 'Player', hi: 'खिलाड़ी' } });

export function attachSabha(g, h, o) { const s = new SabhaPlay(g, h, o); g.sabha = s; return s; }

export class SabhaPlay {
  constructor(g, h, o) {
    this.g = g; this.h = h; this.world = o.world; this.scene = o.scene; this.state = o.state; this.camera = o.camera;
    this.loadChar = o.loadCharacter; this.base = o.base || 'assets/'; this.manifest = o.manifest; this.teleportKm = o.teleportKm; this.phone = !!o.phone;
    this.net = new SabhaNet();
    this.acc = 0; this.hudAcc = 0; this.seq = 0; this.wallAcc = 0; this.walls = []; this.dnd = false; this.leaving = false; this.retry = null; this.atkSent = null; this.near = { t: 0, id: null };
    this.bout = null;           // { id, foe, kind, bout }
    this.ask = null;            // a challenge to answer { id, from, kind }
    this.race = null; this.arch = null; this.work = null; this.riddle = null; this.again = null;      // again: { kind, to, till }, the same once more
    this.call = null;           // others begin something he may join { kind, till }
    this.push = null;           // the wrestler's blow that drives him back { v, t }
    this.me = { hp: 100, st: 'ok' }; this.purse = 0; this.jaya = 0;
    this.fixes = 0; this.lastFix = null; this.log = []; this.lines = [];
    this.prefs = this.loadPrefs();
    this.css(); this.buildHud(); this.people = new SabhaPeople(this); this.solid = new Solid(this); this.hands = new SabhaWork(this); this.wire(); this.wrapArrows(); this.holdStory();      // people: everyone and everything drawn (sabha_people.js)
  }
  lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k, o) { return sw(this.lang(), k, o); }
  get on() { return this.net.state === 'room'; }
  nameOf(id) { if (id === this.net.id) return this.w('you'); const p = this.net.players.get(id); return p ? p.name : this.net.names.get(id) || '?'; }

  // ---------------------------------------------------------------- the choices remembered on this device (no account)
  loadPrefs() {
    let p = {}; try { p = JSON.parse(localStorage.getItem(SAVE) || '{}') || {}; } catch { /* none */ }
    const prof = activeProfile();
    return { name: p.name || (prof && prof.name) || '', kingdom: R.KINGDOM_IDS.includes(p.kingdom) ? p.kingdom : 'kuru', server: p.server || '', code: p.code || '' };
  }
  savePrefs(x) { Object.assign(this.prefs, x); try { localStorage.setItem(SAVE, JSON.stringify(this.prefs)); } catch { /* full */ } }

  // the phone app downloads a part of the world after its first start: the Sabha, the arena and the places of the work must be
  // here before he joins, or he would stand on ground that is not there
  groundHere() { return (this.manifest.tiles || []).every((t) => !GROUND.some(([x, y]) => t.x === x && t.y === y) || content.tileReady(t, this.base)); }

  // ---------------------------------------------------------------- make or join a room
  async enter(kind, { name, kingdom, code, server } = {}) {
    name = name ?? this.prefs.name; kingdom = kingdom || this.prefs.kingdom; server = server ?? this.prefs.server;
    const clean = R.cleanName(name);
    if (!clean.ok) throw new Error('name_' + clean.why);
    const { url, why } = readServer(server);
    if (!url) throw new Error(why);
    if (!this.groundHere()) throw new Error('world');
    this.savePrefs({ name: clean.name, kingdom, server, code: kind === 'join' ? R.cleanCode(code) : this.prefs.code });
    this.leaving = false; this.stopRetry();
    try { await this.net.connect(url); } catch (e) { throw new Error(e && e.message === 'unsafe' ? 'unsafe' : 'offline'); }
    const w = await this.net.enter(kind, { name: clean.name, kingdom, code });
    this.savePrefs({ code: w.code, token: w.token || '' });
    return w;
  }
  leave() { this.leaving = true; this.stopRetry(); this.net.send({ t: 'leave' }); this.net.close(); this.clearWorld(); this.hudRoot.classList.remove('on'); this.log.push('left'); this.savePrefs({ token: '' }); }
  // the line dropped (doc 21 Q6): back by itself with the secret token, to the same place, purse and team
  reconnect() {
    const code = this.lastCode, token = this.net.token || this.prefs.token, url = this.lastUrl;
    if (!code || !token || !url) { this.toast(this.w('offline')); return; }
    this.stopRetry();
    const until = Date.now() + R.HOLD.s * 1000;
    this.retry = { n: 0, until };
    this.chip.innerHTML = `<b>${esc(code)}</b><span>${esc(this.w('reconnecting'))}</span>`; this.hudRoot.classList.add('on');
    const tryOnce = async () => {
      if (!this.retry) return;
      this.retry.n++; this.log.push('retry ' + this.retry.n);
      try { await this.net.connect(url); this.net.token = token; await this.net.enter('rejoin', { code, token }); this.retry = null; return; }
      catch (e) { if (e && e.message === 'gone') { this.retry = null; this.clearWorld(); this.hudRoot.classList.remove('on'); this.toast(this.w('no_gone')); return; } }
      if (this.retry && Date.now() < this.retry.until) this.retryT = setTimeout(tryOnce, RETRY_S * 1000);
      else { this.retry = null; this.clearWorld(); this.hudRoot.classList.remove('on'); this.toast(this.w('offline')); }
    };
    this.retryT = setTimeout(tryOnce, 300);
  }
  stopRetry() { clearTimeout(this.retryT); this.retry = null; }

  wire() {
    const n = this.net;
    n.on('welcome', (m) => {
      this.running = m.you.running || null;
      this.lastCode = m.code; this.lastUrl = this.net.url; if (m.token) this.savePrefs({ token: m.token, code: m.code });
      if (m.resume) {
        // back after a dropped line: where the server kept him, his purse, wins and work as they were
        this.log.push('resume ' + m.code);
        this.purse = m.you.purse; this.jaya = m.you.jaya; this.me = { hp: m.you.hp, st: m.you.st }; this.dnd = !!m.you.dnd;
        this.work = m.you.work || null; if (this.work) this.workBlip();
        const me = this.myMetres(); this.placeAt(m.you.p, R.dist2(me, m.you.p) > 20);
        this.hudRoot.classList.add('on'); this.banner(this.w('back_me')); this.drawHud();
        return;
      }
      this.log.push('welcome ' + m.code); this.bout = null; this.ask = null; this.race = null; this.arch = null; this.work = null; this.riddle = null; this.again = null; this.me = { hp: 100, st: 'ok' }; this.drawRiddle();
      // the story waits while playing together: a mission running is left (its start can be played again)
      const r = this.g.runner;
      try { if (r && r.state === 'stage') { r.dialogue.stopAll(); r.quit(); this.g.hud.failScreen(null); this.g.failInfo = null; } } catch { /* none */ }
      this.placeAt(m.you.p, true);
      this.hudRoot.classList.add('on');
      if (this.running) this.invite('work');       // the others are at work already: he may join them at once
      this.say('sabha', 'line_sabha', 'judge_kripa');
    });
    n.on('closed', (e) => {
      this.log.push('closed ' + e.code);
      this.people.dropAll();
      if (this.leaving || e.code === 4001) { this.clearWorld(); this.hudRoot.classList.remove('on'); if (e.code === 4001) this.toast(this.w('sent_away'), 4); return; }
      this.bout = null; this.ask = null; this.riddle = null; this.again = null; this.drawAsk(); this.drawRiddle();
      this.reconnect();
    });
    n.on('fix', (m) => {
      this.fixes++; this.lastFix = m; this.log.push('fix ' + m.why);
      this.placeAt(m.p, m.why === 'travel' || m.why === 'start');
    });
    n.on('no', (m) => { this.log.push(`no ${m.ref} ${m.why}`); const k = 'no_' + m.why; const t = this.w(k); if (t !== k) this.toast(t); });
    n.on('ev', (m) => this.event(m));
  }

  // ---------------------------------------------------------------- the server's word on what happened
  event(m) {
    const me = this.net.id, nm = (id) => this.nameOf(id);
    this.people.event(m);           // the bodies answer to it: a flinch, a fall, a bow
    if (m.e === 'freed') this.hands.freedAt = m.at; this.hands.event(m);      // the work: the hands and the chief's call (sabha_work.js)
    switch (m.e) {
      case 'joined': if (m.id !== me) this.toast(this.w('joined', { name: m.name })); break;
      case 'left': this.toast(this.w('left', { name: m.name || nm(m.id) })); break;
      case 'away': if (m.id !== me) this.toast(this.w('away', { name: m.name || '?' })); break;
      case 'back': if (m.id !== me) this.toast(this.w('back', { name: m.name })); break;
      case 'dnd': this.dnd = m.on; break;
      case 'guard_broken': if (m.id === me) this.toast(this.w('guard_broken')); break;
      case 'said': break;            // (shown over his head: sabha_people.js)
      case 'duel_ask': this.ask = { id: m.id, from: m.from, kind: m.kind }; this.drawAsk(); break;
      case 'duel_sent': this.toast(this.w('asked', { name: nm(m.to) })); break;
      case 'duel_no': this.toast(this.w('no_answer', { name: nm(m.by) })); break;
      case 'duel_on':
        if (m.a === me || m.b === me) {
          this.bout = { id: m.id, foe: m.a === me ? m.b : m.a, kind: m.kind, bout: m.bout, ring: m.ring, win: m.win || R.ROUNDS.win, wins: { [m.a]: 0, [m.b]: 0 }, n: 1, till: 0 }; this.again = null; this.me.hp = 100; this.me.st = 'ok'; this.ask = null; this.drawAsk();
          this.banner(this.w('bout_on'));
          this.say('bout', m.ring ? 'line_ring' : 'line_bout', m.bout ? 'judge_drona' : null);
          // the bout's weapon in hand (wrestling: bare hands)
          const want = R.DUELS[m.kind].arms[0];
          this.arm(want);
        }
        break;
      case 'hit':
        if (m.to === me) { this.me.hp = m.hp; this.flinch(); if (m.push) this.push = { v: m.push, t: 0 }; }
        this.h.sound(m.kind === 'kick' || this.weaponOf(m.by) === 'fists' ? 'punch' : this.weaponOf(m.by) === 'mace' ? 'thud' : 'cut');
        if (m.st === 'yielded') this.toast(this.w('yielded'));
        break;
      case 'hurt':
        if (m.to === me) { this.me.hp = m.hp; this.me.st = m.st; this.flinch(); if (m.st === 'down') { this.banner(this.w('down')); this.h.mount.fallOff(); } }
        break;
      case 'hurt_thing': break;
      case 'parry':
        this.h.sound('parry');
        if (m.to === me) this.toast(this.w('parry_me'), 1.2);
        if (m.by === me) { this.h.melee.flinch = Math.max(this.h.melee.flinch, R.GUARD.stagS * 0.8); this.toast(this.w('parry_by'), 1.2); }
        break;
      case 'dodged': if (m.to === me) this.toast(this.w('dodged_me'), 1); break;
      case 'round':
        if (this.bout && this.bout.id === m.id) {
          this.bout.wins = m.wins; this.bout.n = m.n; this.bout.till = this.net.serverNow() + m.s * 1000;
          this.banner(this.w(m.win === me ? 'round_won' : 'round_lost')); if (m.why === 'ring') this.toast(this.w('out_of_ring', { name: nm(m.lose) }));
        }
        break;
      case 'round_go': if (this.bout && this.bout.id === m.id) { this.bout.till = 0; this.me.hp = 100; this.me.st = 'ok'; this.banner(this.w('round_n', { n: m.n })); this.conch(); } break;
      case 'adharma': if (m.by !== me) this.toast(this.w('adharma_by', { name: nm(m.by) })); break;
      case 'come_back': this.banner(this.w('come_back', { n: Math.round(m.left) })); break;
      case 'take_arms': this.banner(this.w('take_arms', { n: Math.round(m.left) })); break;
      case 'get_down': this.banner(this.w('get_down', { n: Math.round(m.left) })); break;
      case 'quit':          // out of the race, the archery or the work by his own word
        if (m.id === me) { this.race = null; this.arch = null; this.work = null; this.me.hp = 100; this.me.st = 'ok'; for (const k of ['sabha:post', 'sabha:start', 'sabha:work']) this.g.hud.clearBlip(k); }
        break;
      case 'foul': this.banner(this.w('foul')); break;
      case 'duel_end':
        if (this.bout && this.bout.id === m.id) {
          const t = m.win === me ? 'bout_won' : m.win ? 'bout_lost' : 'bout_draw';
          this.banner(this.w(t)); if (m.win === me) this.jaya++;
          if (m.why === 'fled') this.toast(this.w('fled', { name: nm(m.lose) }));
          if (m.why === 'laid_down') this.toast(this.w('laid_down', { name: nm(m.lose) }));
          if (m.why === 'time') this.toast(this.w('time_up'));
          if (m.win && m.bout) this.say('win', 'line_win', 'judge_drona');
          if (['fall', 'yield', 'time', 'ring'].includes(m.why)) this.offerAgain('duel', this.bout.foe, m.kind);
          this.bout = null;
        }
        if (m.lose === me || m.win === me) setTimeout(() => { this.me.hp = 100; this.me.st = 'ok'; }, 4000);
        break;
      case 'sunset': this.banner(this.w('sunset')); this.say('sunset', 'line_sunset', 'judge_kripa'); this.bout = null; break;
      case 'sunrise': this.toast(this.w('sunrise')); break;
      case 'race_lobby': if (m.ents.includes(me)) { this.race = { phase: 'lobby', ents: m.ents, cls: m.cls }; this.toast(this.w('race_lobby')); } else if (this.nearTo('race', 90)) this.invite('race'); break;
      case 'race_count': if (m.ents.includes(me)) { this.race = { phase: 'count', ents: m.ents, goAt: m.goAt, cls: m.cls }; this.say('race', 'line_race', 'judge_kripa'); } break;
      case 'race_go': if (this.race) { this.race.phase = 'run'; this.race.post = false; this.banner(this.w('race_go')); this.g.hud.setBlip('sabha:post', { pos: this.km(this.net.venues.race.post), kind: 'objective' }); } break;
      case 'race_false': if (m.id === me) this.toast(this.w('race_false')); break;
      case 'race_post': if (this.race) { this.race.post = true; this.toast(this.w('race_post')); this.g.hud.clearBlip('sabha:post'); this.g.hud.setBlip('sabha:start', { pos: this.km(this.net.venues.race.start), kind: 'objective' }); } break;
      case 'race_pos': if (this.race) this.race.order = m.order; break;
      case 'race_finish': if (m.id === me) this.toast(`${Number(m.secs) || 0} s`); break;
      case 'race_out': if (m.id === me) { this.banner(this.w('race_out')); } else this.toast(this.w('race_out') + ': ' + nm(m.id)); break;
      case 'race_end': {
        const i = m.order.findIndex((o) => o.id === me);
        if (this.race) { this.result = { kind: 'race', order: m.order }; this.banner(i === 0 && m.order.length > 1 ? this.w('race_won') : i >= 0 ? this.w('race_done', { pos: i + 1, t: m.order[i].t }) : this.w('bout_draw')); }
        if (this.race) this.offerAgain('race');
        this.race = null; this.g.hud.clearBlip('sabha:post'); this.g.hud.clearBlip('sabha:start');
        break;
      }
      case 'archery_lobby': if (m.ents.includes(me)) this.arch = { phase: 'lobby', ents: m.ents, score: 0, left: R.ARCHERY.arrows, done: 0 }; else if (this.nearTo('arena', 90)) this.invite('archery'); break;
      case 'archery_go': if (m.ents.includes(me)) { this.arch = { phase: 'run', ents: m.ents, score: 0, left: m.arrows, done: 0 }; this.say('arch', 'line_arch', 'judge_drona'); this.banner(this.w('arch_go')); } break;
      case 'arrow': if (m.by === me && this.arch) {
        this.arch.score = m.score; this.arch.left = m.left; this.arch.done = R.ARCHERY.arrows - m.left; this.toast(m.pts ? this.w('arrow', { pts: m.pts }) : this.w('missed'), 1.5);
        if (m.left && this.arch.done % R.ARCHERY.still === 0) this.banner(this.w(this.arch.done > R.ARCHERY.still ? 'bird_fast' : 'bird_slow'));
      } else if (this.arch) { this.arch.others = { ...this.arch.others, [m.by]: m.score }; } break;
      case 'archery_end': {
        const i = m.order.findIndex((o) => o.id === me);
        if (this.arch) { this.result = { kind: 'archery', order: m.order }; this.banner(i === 0 && m.order.length > 1 && m.order[0].score > m.order[1].score ? this.w('arch_won') : `${m.order[i] ? m.order[i].score : 0}`); }
        if (this.arch) this.offerAgain('archery');
        this.arch = null;
        break;
      }
      case 'riddle_lobby': if (m.ents.includes(me)) { this.again = null; this.riddle = { phase: 'lobby', ents: m.ents, scores: {} }; } else if (this.nearTo('sabha', 25)) this.invite('riddle'); break;
      case 'riddle_q': this.riddle = { ...this.riddle, phase: 'ask', n: m.n, of: m.of, en: m.en, hi: m.hi, a: m.a, until: m.until, mine: -1, right: -1, inn: [], got: null }; this.h.sound('mark'); this.drawRiddle(); break;
      case 'riddle_in': if (this.riddle) { this.riddle.inn = (this.riddle.inn || []).concat(m.id); this.drawRiddle(); } break;
      case 'riddle_a': if (this.riddle) { Object.assign(this.riddle, { phase: 'show', right: m.right, got: m.got, scores: m.score }); this.drawRiddle(); } break;
      case 'riddle_end': {
        const i = m.order.findIndex((o) => o.id === me);
        if (this.riddle && i >= 0) {
          this.result = { kind: 'riddle', order: m.order }; const alone = m.order.length === 1, top = m.order[0].score;
          this.banner(!alone && i === 0 && top > m.order[1].score ? this.w('riddle_won') : this.w('riddle_done', { n: m.order[i].score }));
          this.say('riddle', 'line_riddle', 'judge_kripa'); this.offerAgain('riddle');
        }
        this.riddle = null; this.drawRiddle(); break;
      }
      case 'resting': this.banner(this.w('resting')); break;
      case 'contract_on': this.running = m.kind; if (m.team.includes(me)) { this.work = { kind: m.kind, at: m.at, wave: 0, of: m.of }; this.again = null; this.me.hp = 100; this.me.st = 'ok'; this.banner(this.w('c_on')); this.workBlip(); } else this.invite('work'); break;
      case 'contract_join': if (m.id === me) { this.work = { kind: m.kind, at: m.at, wave: m.wave, of: m.of }; this.me.hp = m.hp; this.me.st = 'ok'; this.workBlip(); } break;
      case 'wave':
        if (this.work) {
          this.work.wave = m.n; this.work.of = m.of; this.banner(this.w(m.chief ? 'wave_chief' : 'wave_n', { n: m.n, of: m.of })); this.conch();
          this.toast(this.w(this.work.kind === 'escort' ? 'ambush' : 'from_' + m.from), 3); if (m.torch && this.net.thing) this.say('torch' + m.n, 'line_torch');
        }
        break;
      case 'rest': if (this.work) this.toast(this.w('rest', { s: m.s }), 3); break;
      case 'chief_down': if (this.work) this.banner(this.w('chief_down')); break;
      case 'bind_them': if (this.work) this.toast(this.w('bind_them', { s: m.s }), 4); break;
      case 'second_wind': this.toast(this.w('second_wind'), 4); break;
      case 'contract_end': this.running = null; if (this.call && this.call.kind === 'work') this.call = null; if (this.work) { this.banner(this.w(m.won ? 'c_won' : 'c_lost')); this.result = { kind: 'work', won: m.won, why: m.why, caps: m.caps, honours: m.honours, tally: m.tally }; this.work = null; if (m.why !== 'sunset' && m.why !== 'left') this.offerAgain('work', null, m.kind); this.hands.tally(m); this.g.hud.clearBlip('sabha:work'); this.me.hp = 100; this.me.st = 'ok'; } break;
      case 'bound': if (m.by === me) this.toast(this.w('bound')); break;
      case 'raised': if (m.id === me) { this.me.st = 'ok'; this.me.hp = m.by ? 50 : 30; this.toast(this.w('raised')); } break;
      case 'paid': this.purse = m.purse; if (!this.work) this.toast(this.w('paid', { n: m.n }), 3);       /* (the work's pay is on its card) */ if (this.g.purse) this.g.purse.earn(m.n, 'sabha'); else this.g.money += m.n; break;
      case 'gave': this.purse = m.purse; if (this.g.purse) this.g.purse.spend(m.n, 'sabha'); break;
      case 'got': this.purse = m.purse; this.toast(this.w('paid', { n: m.n }), 3); if (this.g.purse) this.g.purse.earn(m.n, 'sabha'); else this.g.money += m.n; break;
      default: break;
    }
    this.drawHud();
  }
  // the bout's weapon in his hand: the arena lends one he does not carry (the long ones ride on his horse)
  arm(want) {
    const W = this.h.weapons;
    try {
      if (want === 'fists') { W.drawn = false; W.refresh(); return; }
      if (!W.carried(want)) { W.horseCarries = W.horseCarries.filter((x) => x !== want).concat(W.back); W.back = want; }
      W.choose(want);
    } catch { /* the wheel decides */ }
  }
  workBlip() {
    const at = this.work && this.work.at; if (!at) return;
    const p = Array.isArray(at[0]) ? at[0] : at;
    this.g.hud.setBlip('sabha:work', { pos: this.km(p), kind: 'objective' });
  }

  // ---------------------------------------------------------------- actions (the panel, the HUD's buttons, the tests)
  challenge(to, kind) { return this.net.send({ t: 'duel', to, kind }); }
  answer(yes) { if (!this.ask) return false;
    if (this.ask.kind === 'call') { if (yes && (this.h.mount.riding || this.h.mount.driving)) { this.toast(this.w('no_dismount')); return false; } this.ask = null; this.hands.said = true; this.drawAsk(); return this.net.send({ t: 'call', yes: !!yes }); }
    if (yes && (this.h.mount.riding || this.h.mount.driving)) { this.toast(this.w('no_dismount')); return false; }      // the question stays
    const ok = this.net.send({ t: 'answer', id: this.ask.id, yes: !!yes }); this.ask = null; this.drawAsk(); return ok; }
  joinRiddle() { return this.net.send({ t: 'riddle' }); }
  answerRiddle(i) { const q = this.riddle; if (!q || q.phase !== 'ask' || q.mine >= 0) return false; q.mine = i; this.drawRiddle(); return this.net.send({ t: 'ans', n: q.n, i }); }
  // others near begin something: a button to join it
  invite(kind) { if (this.bout || this.race || this.arch || this.work || this.riddle) return; this.call = { kind, till: Date.now() + (kind === 'work' ? 60 : AGAIN_S) * 1000 }; this.toast(this.w('call_' + kind), 3); }
  joinCall() { const c = this.call; this.call = null; if (!c) return false; return c.kind === 'work' ? this.joinWork() : c.kind === 'race' ? this.joinRace() : c.kind === 'archery' ? this.joinArchery() : this.joinRiddle(); }
  nearTo(place, m) { const V = this.net.venues; if (!V) return false; const at = place === 'race' ? V.race.start : place === 'arena' ? V.arena.line : V.sabha.at; return R.dist2(this.myMetres(), at) < m; }
  // how far the work is from here (the carts where they are now)
  workFar() { const w = this.work; if (!w || !w.at) return 0; const th = this.net.thing, at = th ? th.p : Array.isArray(w.at[0]) ? w.at[0] : w.at; return R.dist2(this.myMetres(), at); }
  // once more, for a short while after the end
  offerAgain(kind, to = null, arms = null) { this.again = { kind, to, arms, till: Date.now() + (kind === 'work' ? R.AGAIN.s - 5 : AGAIN_S) * 1000 }; }
  playAgain() {
    const a = this.again; this.again = null; if (!a) return false;
    return a.kind === 'duel' ? this.challenge(a.to, a.arms) : a.kind === 'race' ? this.joinRace() : a.kind === 'archery' ? this.joinArchery() : a.kind === 'work' ? this.startWork(a.arms) : this.joinRiddle();
  }
  yieldBout() { return this.net.send({ t: 'yield' }); }
  travel(to) { return this.net.send({ t: 'travel', to }); }
  joinRace() { return this.net.send({ t: 'race' }); }
  joinArchery() { return this.net.send({ t: 'archery' }); }
  ready() { return this.net.send({ t: 'go' }); }
  quit() { return this.net.send({ t: 'quit' }); }
  startWork(kind) { return this.net.send({ t: 'contract', kind }); }
  joinWork() { return this.net.send({ t: 'join_contract' }); }
  sayWord(wd) { return this.net.send({ t: 'say', w: wd }); }
  give(to, n) { return this.net.send({ t: 'give', to, n }); }
  setDnd(on) { this.dnd = !!on; return this.net.send({ t: 'dnd', on: !!on }); }
  sendAway(id) { return this.net.send({ t: 'send_away', target: id }); }

  // ---------------------------------------------------------------- where: the world's km and the server's metres
  km(p) { return { x: p[0] / 1000, y: p[1] / 1000 }; }
  toScene(p, out = new THREE.Vector3()) { const v = this.world.toLocal(p[0] / 1000, p[1] / 1000, p[2] || 0); return out.copy(v); }
  myMetres() { const km = this.world.toWorldKm(this.state.pos); return [Math.round(km.x * 100000) / 100, Math.round(km.y * 100000) / 100, Math.round(this.state.pos.y * 100) / 100]; }
  // the server put him somewhere (the start at the Sabha, a travel, a refused move): the hero (and his mount) go there
  placeAt(p, free) {
    let v = this.toScene(p);
    if (free && this.h.freeSpot) v = this.h.freeSpot(v, 20);
    // on top of what is there: a paved court or a plinth stands above the ground (heightAt is the bare ground)
    const gy = this.world.heightAt(v, false); const base = gy ?? (p[2] || this.state.pos.y);
    const fy = this.h.floorAt ? this.h.floorAt(v, base + 2.5) : null;
    v.y = fy !== null && fy !== undefined && fy >= base - 0.05 && fy < base + 2.6 ? fy : base;
    this.state.pos.copy(v); this.state.speed = 0; this.state.vy = 0;
    if (free && this.teleportKm) { const km = this.world.toWorldKm(v); this.teleportKm(km.x, km.y); this.state.pos.copy(v); }     // (its camera put back too)
    const m = this.h.mount, x = m.riding ? m.horse : m.driving ? m.chariot : null;
    if (x) { x.pos.copy(this.state.pos); x.speed = 0; }
    this.acc = SEND_S;         // tell the server at once
  }
  clearWorld() {
    this.people.clear(); this.hands.clear(); this.solid.update(false);
    for (const k of ['sabha:post', 'sabha:start', 'sabha:work', 'sabha:thing']) this.g.hud.clearBlip(k);
    for (const k of [...this.g.hud.blips.keys()]) if (String(k).startsWith('sabha:')) this.g.hud.clearBlip(k);
    this.bout = null; this.ask = null; this.race = null; this.arch = null; this.work = null; this.riddle = null; this.again = null; this.push = null; this.drawAsk(); this.drawRiddle();
  }

  // ---------------------------------------------------------------- every frame (hero.update)
  update(dt) {
    if (!this.on) return;
    const h = this.h, n = this.net;
    // no word from the server for a while of play: the line is dead, back by itself on a new one
    if (n.snaps !== this.seenSnaps) { this.seenSnaps = n.snaps; this.silent = 0; } else if ((this.silent = (this.silent || 0) + Math.min(dt, 0.1)) > SILENT_S) { this.silent = 0; this.log.push('silent'); n.lost(); return; }
    // what he does now, ten times a second
    // a guard raised, a roll begun: told at once (a parry is a matter of a third of a second), but never twice in a blink
    const quick = (h.melee.blocking ? 1 : 0) + (h.melee.dodge ? 2 : 0); this.acc += dt;
    if (quick !== this.quick) { this.quick = quick; if (this.acc > 0.03) this.acc = SEND_S; }
    if (this.acc >= SEND_S && !this.driving) {
      this.acc = 0;
      const m = h.mount, at = h.melee.attack;
      this.net.send({ t: 'st', seq: ++this.seq, p: this.myMetres(), yaw: Math.round(this.state.yaw * 1000) / 1000,
        mv: this.mvOverride || (m.riding ? 'horse' : m.driving ? 'chariot' : 'foot'), w: h.weapons.bowReady ? 'bow' : h.weapons.current, dr: h.weapons.drawn ? 1 : 0,
        bk: h.melee.blocking ? 1 : 0, lo: h.moves.crouch ? 1 : 0, at: at ? at.move : h.melee.dodge ? 'roll' : h.bow.aiming || (h.game && h.game.aiming) ? 'bow' : '', wl: this.walls });
    }
    // a strike of his lands now: the server is told whom it was at
    if (this.push) this.pushed(dt);
    const at = h.melee.attack;
    if (at && at.done && at !== this.atkSent) { this.atkSent = at; const t = this.targetFor(at); if (t) { this.net.send({ t: 'hit', target: t, kind: at.kind, wall: this.walls.includes(t) }); this.log.push('hit ' + t); } }
    // which players near stand behind a wall from here (the server refuses a blow both pages see a wall in)
    this.wallAcc += dt; if (this.wallAcc >= WALL_S) { this.wallAcc = 0; this.walls = this.wallsNear(); }
    // kneel by a yielded bandit to bind him, by a fallen friend to raise him (a moment's stand)
    this.closeBy(dt);
    const mine = n.buf.get(n.id), s = mine && mine[mine.length - 1]; if (s) { this.me.hp = s.hp; this.me.st = s.st; }
    // the others, the bandits, the carts and marks, the names over their heads
    this.people.update(dt); this.hands.update(dt); this.solid.update(!!this.work);
    this.hudAcc += dt; if (this.hudAcc >= HUD_S) { this.hudAcc = 0; this.drawHud(); }
  }
  wallsNear() {
    const out = [], me = this.myMetres(), from = this.state.pos;
    for (const [id, buf] of this.net.buf) {
      if (id === this.net.id) continue; const s = buf[buf.length - 1]; if (!s) continue;
      const d = R.dist2(me, s.p); if (d > R.WALL.near || d < 0.5) continue;
      const to = this.toScene(s.p, _v).sub(from); to.y = 0; const len = to.length(); to.normalize();
      if (this.h.wallAhead && this.h.wallAhead(from, to, Math.max(0, len - 0.6))) out.push(id);
    }
    return out;
  }
  // driven back by a wrestler's blow: a third of a second, not through walls
  pushed(dt) {
    const p = this.push, T = 0.3, k = Math.min(dt, T - p.t) / T; p.t += dt; if (p.t >= T) this.push = null;
    const d = _v.set(p.v[0] * k, 0, -p.v[1] * k), l = d.length(); if (l < 1e-4) return;
    const u = d.clone().divideScalar(l); if (this.h.wallAhead && this.h.wallAhead(this.state.pos, u, l + 0.35)) { this.push = null; return; }
    this.state.pos.add(d); const y = this.world.heightAt(this.state.pos, false); if (y !== null && y !== undefined && this.state.pos.y < y) this.state.pos.y = y;
  }
  weaponOf(id) { const b = this.net.buf.get(id); const s = b && b[b.length - 1]; return s ? s.w : 'fists'; }
  // the one his blow is at: the bout's foe, or a bandit, in reach and in front (the server judges it again)
  targetFor(at) {
    const W = at.weapon === 'kick' ? R.WEAPONS.kick : R.WEAPONS[at.weapon] || R.WEAPONS.fists;
    const reach = W.reach + 0.9, me = this.myMetres(), f = R.fwdOf(this.state.yaw);
    let best = null, bd = 1e9;
    const consider = (id, p, kneels) => {
      if (this.work && !this.hands.mayStrike(id)) return;
      const d = R.dist2(me, p); if (d > reach) return;
      const u = [(p[0] - me[0]) / (d || 1), (p[1] - me[1]) / (d || 1)];
      if (d > 0.4 && f[0] * u[0] + f[1] * u[1] < 0.3) return;
      const score = d - (this.bout && this.bout.foe === id ? 5 : 0) + (kneels ? 5 : 0);      // one who still fights before one who kneels
      if (score < bd) { bd = score; best = id; }
    };
    for (const [id, buf] of this.net.buf) { if (id === this.net.id || (this.work && !this.bout)) continue; const s = this.net.sample(buf); if (s) consider(id, s.p); }        // (at work a friend beside him is not whom he means)
    for (const [id, b] of this.net.bandits) { if (b.st !== 'fight' && b.st !== 'yielded') continue; const s = this.net.sample(b.buf); if (s) consider(id, s.p, b.st === 'yielded'); }
    return best;
  }
  closeBy(dt) {
    const me = this.myMetres(); let near = null, kind = null;
    if (this.work) {
      for (const [id, b] of this.net.bandits) { if (b.st !== 'yielded') continue; const s = this.net.sample(b.buf); if (s && R.dist2(me, s.p) < R.BANDIT.bindM - 0.5) { near = id; kind = 'bind'; } }
      if (!near) for (const [id, buf] of this.net.buf) { if (id === this.net.id) continue; const s = buf[buf.length - 1]; if (s && s.st === 'down' && R.dist2(me, s.p) < R.DOWN.reviveM - 0.4) { near = id; kind = 'raise'; } }
      if (!near) { const j = this.hands.handy(me); if (j) { near = j.id; kind = 'help'; } }
    }
    if (!near && !this.near.id) return;
    if (!near || near !== this.near.id) { this.near = { t: 0, id: near, kind, sent: false }; this.drawHud(); return; }
    this.near.t += dt;
    // his hands to the work: again and again while he stands by it (a blow makes him let go)
    if (kind === 'help') { if (this.near.t > 0.5 && !this.h.melee.attack && !this.net.mine().busy && (this.net.jobs.get(near).kind !== 'well' || this.hands.jobsNow('fire').length)) { this.near.t = -0.4; this.net.send({ t: 'help', target: near }); } return; }
    if (!this.near.sent && this.near.t > 1.2 && !this.h.melee.attack) { this.near.sent = true; this.net.send({ t: kind, target: near }); }
  }

  conch() { try { audio.play('start', { bus: 'sfx', gain: 0.5, prio: 3, as: 'conch' }); } catch { /* no sound yet */ } }
  flinch() { const m = this.h.melee; m.flinch = Math.max(m.flinch, 0.3); m.hitFlash = 0.35; this.h.buzz(40); this.h.sound('punch'); }

  // the story waits while he plays with others: for the free roam's offers (the next mission, jobs, meetings, travel) it is
  // as if a mission were running
  holdStory() {
    const r = this.g.runner; if (!r || r.__sabha) return; r.__sabha = true;
    Object.defineProperty(r, 'busy', { configurable: true, get: () => r.state !== 'idle' || this.on });
  }

  // ---------------------------------------------------------------- arrows in the archery: the server flies them again
  wrapArrows() {
    const f = this.g.flight; if (!f || f.__sabha) return;
    const fire = f.fire.bind(f); f.__sabha = true;
    f.fire = (from, vel, owner, meta) => {
      const a = fire(from, vel, owner, meta);
      if (owner === 'player' && this.on && this.arch && this.arch.phase === 'run') {
        const sp = from.clone().add(this.g.root.position); const km = this.world.toWorldKm(sp);
        const o = [km.x * 1000, km.y * 1000, sp.y], v = [vel.x, -vel.z, vel.y];
        this.net.send({ t: 'shoot', o: o.map((x) => Math.round(x * 100) / 100), v: v.map((x) => Math.round(x * 100) / 100), at: Math.round(this.net.serverNow()) }); this.log.push('shoot');
      }
      return a;
    };
  }

  // ---------------------------------------------------------------- the judge's lines, toasts, the small HUD
  say(key, line, judge) {
    const k = key + ':' + line; if (this.lines.includes(k) && key === 'sabha') return;
    this.lines.push(k);
    const who = judge ? this.w(judge) : '';
    this.judge.innerHTML = (who ? `<b>${esc(who)}:</b> ` : '') + esc(this.w(line));
    this.judge.classList.add('on'); clearTimeout(this.judgeT); this.judgeT = setTimeout(() => this.judge.classList.remove('on'), 4500);
  }
  toast(text, secs = 2) { this.g.hud.toast(text, secs); }
  // the race's order: all of it, or on a phone three lines (the first, this player and the one before or behind him), clear of the stick
  raceRows(me) {
    const all = this.race.order.map((id, i) => [id, i]); if (innerHeight > 480 || all.length <= 3) return all;
    const at = Math.max(0, this.race.order.indexOf(me)), from = Math.max(1, Math.min(at - 1, all.length - 2)); return [all[0], ...all.slice(from, from + 2)];
  }
  banner(text) { text = text.replace(/^[a-z]/, (c) => c.toUpperCase()); this.bannerEl.textContent = text; this.bannerEl.classList.add('on'); clearTimeout(this.bannerT); this.bannerT = setTimeout(() => this.bannerEl.classList.remove('on'), 2600); this.log.push('banner ' + text); }
  buildHud() {
    const r = this.hudRoot = el('div', 'sb-hud', document.body); r.id = 'sabha-hud';
    this.hudLayer = el('div', 'sb-tags', document.body);        // the names over the heads: under the game's own words
    this.chip = el('div', 'sb-chip', r); this.chip.dataset.ui = 'sabha_chip';
    this.bar = el('div', 'sb-bar', r); this.bar.dataset.ui = 'sabha_bar';
    this.actions = el('div', 'sb-acts', r);
    this.riddleEl = el('div', 'sb-riddle', r); this.riddleEl.dataset.ui = 'sabha_riddle';
    this.askEl = el('div', 'sb-ask', r); this.askEl.dataset.ui = 'sabha_ask';
    this.judge = el('div', 'sb-judge', r); this.judge.dataset.ui = 'sabha_judge';
    this.bannerEl = el('div', 'sb-banner', r); this.bannerEl.dataset.ui = 'sabha_banner';
  }
  button(parent, id, label, fn) { const b = el('button', 'sb-btn', parent, esc(label)); b.type = 'button'; b.dataset.ui = id; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); b.addEventListener('pointerdown', (e) => e.stopPropagation()); b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true }); return b; }
  drawAsk() {
    const a = this.ask; this.askEl.innerHTML = ''; this.askEl.classList.toggle('on', !!a);
    if (!a) return;
    el('div', 'sb-ask-t', this.askEl, a.kind === 'call' ? esc(this.w('call_me')) : esc(this.w('asks', { name: this.nameOf(a.from), kind: this.w(a.kind) })));
    const row = el('div', 'sb-row', this.askEl);
    this.button(row, 'sabha_accept', this.w('accept'), () => this.answer(true)).classList.add('gold');
    this.button(row, 'sabha_decline', this.w('decline'), () => this.answer(false));
  }
  // the riddle: the question, four answers to touch (or the keys 1 to 4), the time left; then the right one in gold
  drawRiddle() {
    const q = this.riddle, on = !!q && q.phase !== 'lobby', L = this.lang(); this.riddleEl.classList.toggle('on', on); if (!on) { this.riddleEl.innerHTML = ''; return; }
    this.riddleEl.innerHTML = ''; const show = q.phase === 'show', me = this.net.id;
    el('div', 'sb-rq-n', this.riddleEl, `${q.n}/${q.of}<em><i></i></em>`);
    const bar = this.riddleEl.querySelector('em i'), left = Math.max(0, q.until - this.net.serverNow());
    if (!show) { bar.style.width = `${Math.min(100, left / (R.RIDDLE.askS * 10))}%`; bar.style.transition = `width ${left}ms linear`; requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = '0%'; })); }
    el('div', 'sb-rq', this.riddleEl, esc(q[L]));
    const g = el('div', 'sb-ra', this.riddleEl);
    q.a.forEach((x, i) => { const b = this.button(g, 'sabha_ans_' + i, x[L === 'hi' ? 1 : 0], () => this.answerRiddle(i)); b.classList.toggle('mine', q.mine === i); b.classList.toggle('gold', show && q.right === i); b.disabled = show || q.mine >= 0; });
    const rows = [...this.net.players.values()].filter((p) => q.ents.includes(p.id) || q.scores[p.id] !== undefined).sort((a, b) => (q.scores[b.id] || 0) - (q.scores[a.id] || 0));
    el('div', 'sb-rs', this.riddleEl, rows.map((p) => `<span class="${p.id === me ? 'me' : ''}">${esc(p.id === me ? this.w('you') : p.name)} <b>${q.scores[p.id] || 0}</b>${show && q.got && q.got[p.id] ? ` <i>+${q.got[p.id]}</i>` : !show && (q.inn || []).includes(p.id) ? ' ✓' : ''}</span>`).join(''));
  }
  drawHud() {
    if (!this.on) return;
    const n = this.net, hr = Math.floor(n.hour), mn = Math.floor((n.hour - hr) * 60), night = !R.isDay(n.hour);
    const chip = `<b>${esc(n.code)}</b><span>${n.players.size}/${R.LIMITS.players}</span><i class="${night ? 'moon' : 'sun'}"></i><span>${String(hr).padStart(2, '0')}:${String(mn).padStart(2, '0')}</span>`;
    if (this.chip.innerHTML !== chip) this.chip.innerHTML = chip;
    // the bar: his prana in a bout or the work, and the foe's
    let bar = '';
    const hpRow = (name, hp, cls) => `<div class="sb-hp ${cls}"><span>${esc(name)}</span><em><i style="width:${Math.max(0, Math.min(100, hp))}%"></i></em></div>`;
    if (this.bout) {
      const fb = n.buf.get(this.bout.foe), f = fb && fb[fb.length - 1];
      const B = this.bout, pips = (id) => ' ' + '●'.repeat(B.wins[id] || 0) + '○'.repeat(Math.max(0, B.win - (B.wins[id] || 0))), wait = B.till ? Math.max(0, Math.ceil((B.till - n.serverNow()) / 1000)) : 0;
      bar = `<div class="sb-t">${esc(this.w(B.kind))} · ${esc(this.w('round_n', { n: B.n }))}${wait ? ` · ${esc(this.w('in_s', { n: wait }))}` : ''}</div><div class="sb-pips"><b>${pips(n.id)}</b><b>${pips(B.foe)}</b></div>` + hpRow(this.w('you'), this.me.hp, 'me') + hpRow(this.nameOf(this.bout.foe), f ? f.hp : 100, 'foe');
    } else if (this.work) {
      const th = n.thing; const left = [...n.bandits.values()].filter((b) => b.st === 'fight').length;
      const D = n.duel, ch = D && D.on && n.bandits.get(D.chief);
      bar = `<div class="sb-t">${esc(this.hands.objective() || this.w('obj_' + this.work.kind))}</div>` + hpRow(this.w('you'), this.me.hp, 'me') + (ch ? hpRow(this.w('chief'), ch.hp / R.CALL.hp * 100, 'foe') : '') + (th ? hpRow(this.w(th.kind === 'cart' ? 'the_carts' : 'the_store'), th.hp, 'foe') : '') + `<div class="sb-n">⚔ ${left}${this.work.wave ? ` · ${esc(this.w('wave_s', { n: this.work.wave, of: this.work.of }))}` : ''}</div>`;
    } else if (this.race) {
      const left = this.race.phase === 'count' ? Math.max(0, Math.ceil((this.race.goAt - n.serverNow()) / 1000)) : null;
      bar = `<div class="sb-t">${esc(this.w(this.race.phase === 'lobby' ? 'race_lobby' : this.race.phase === 'count' ? 'race_count' : 'obj_race'))}</div>` + (left !== null ? `<div class="sb-big">${left}</div>` : '') + (this.race.phase === 'run' && this.race.order && this.race.order.length > 1 ? `<div class="sb-n">${this.raceRows(n.id).map(([id, i]) => `<span class="${id === n.id ? 'me' : ''}">${i + 1}. ${esc(this.nameOf(id))}</span>`).join('<br>')}</div>` : '');
    } else if (this.riddle && this.riddle.phase === 'lobby') {
      bar = `<div class="sb-t">${esc(this.w('riddle'))}</div><div class="sb-n">${this.riddle.ents.map((id) => esc(this.nameOf(id))).join(', ')}</div>`;
    } else if (this.arch) {
      bar = `<div class="sb-t">${esc(this.w('obj_arch'))}</div><div class="sb-n">🎯 ${this.arch.score} · ${'➶'.repeat(Math.max(0, this.arch.left))}</div>`;
    }
    if (this.bar.innerHTML !== bar) this.bar.innerHTML = bar;
    this.bar.classList.toggle('on', !!bar);
    // the buttons that matter now (touch first; at most three)
    if (this.again && (Date.now() > this.again.till || this.bout || this.race || this.arch || this.work || this.riddle || (this.again.to && !n.players.has(this.again.to)))) this.again = null;
    if (this.call && (Date.now() > this.call.till || this.bout || this.race || this.arch || this.work || this.riddle)) this.call = null;
    const far = this.work && this.me.st === 'ok' && this.workFar() > 90;
    const lobby = [this.race, this.arch, this.riddle].some((x) => x && x.phase === 'lobby');
    const key = [this.lang(), this.call ? 'c' + this.call.kind : '', far ? 'g' : '', this.again && this.me.st === 'ok' && !this.hands.card ? 'a' : '', lobby ? 'r' : '', this.bout ? 'y' : '', this.near.id ? this.near.kind + this.jobKind() : ''].join(',');
    if (key !== this.actKey) {
      this.actKey = key; this.actions.innerHTML = '';
      if (this.bout) this.button(this.actions, 'sabha_yield', this.w('yield'), () => this.yieldBout());
      if (this.call) this.button(this.actions, 'sabha_call', this.w('join_' + this.call.kind), () => this.joinCall()).classList.add('gold');
      if (far) this.button(this.actions, 'sabha_to_work', this.w('to_work'), () => this.travel(this.work.kind)).classList.add('gold');
      if (this.again && this.me.st === 'ok' && !this.hands.card) this.button(this.actions, 'sabha_again', this.w('again'), () => this.playAgain()).classList.add('gold');
      if (lobby) this.button(this.actions, 'sabha_ready', this.w('ready'), () => this.ready()).classList.add('gold');
      if (this.near.id && (this.near.kind !== 'help' || this.jobKind())) this.button(this.actions, 'sabha_' + this.near.kind, this.w(this.near.kind === 'help' ? 'job_' + this.jobKind() : this.near.kind), () => this.net.send({ t: this.near.kind, target: this.near.id }));
    }
  }
  jobKind() { const j = this.near.kind === 'help' && this.net.jobs.get(this.near.id); return j ? j.kind : ''; }
  css() {
    if (document.getElementById('sabha-css')) return;
    const s = document.createElement('style'); s.id = 'sabha-css'; s.textContent = CSS; document.head.appendChild(s);
  }

  // ---------------------------------------------------------------- hooks for the automatic test (test_multi.mjs)
  testApi() {
    const S = this;
    return {
      enter: (kind, o) => S.enter(kind, o).then((w) => ({ ok: true, code: w.code, id: w.id })).catch((e) => ({ ok: false, why: e.message })),
      leave: () => S.leave(),
      // the line cut (as a lost signal does): the page is to come back by itself
      cutLine: () => { const ws = S.net.ws; if (ws) ws.close(4999, 'test cut'); return !!ws; },
      setDnd: (on) => S.setDnd(on), sendAway: (id) => S.sendAway(id),
      state: () => ({ on: S.on, id: S.net.id, code: S.net.code, players: [...S.net.players.values()], others: S.people.others(),
        me: { ...S.me, p: S.myMetres() }, bout: S.bout, ask: S.ask, race: S.race, arch: S.arch, work: S.work, riddle: S.riddle && { ...S.riddle }, again: S.again, purse: S.purse, jaya: S.jaya, fixes: S.fixes, lastFix: S.lastFix, hour: S.net.hour,
        snaps: S.net.snaps, rtt: S.net.rtt, owner: S.net.owner, dnd: S.dnd, retry: S.retry ? S.retry.n : 0, walls: S.walls.slice(), log: S.log.slice(-40), netLog: S.net.log.slice(-40), bandits: [...S.net.bandits.values()].map((b) => ({ id: b.id, st: b.st, hp: b.hp, kind: b.kind, act: b.act, p: b.buf.length ? b.buf[b.buf.length - 1].p : null })), result: S.result || null, jobs: [...S.net.jobs.values()], call: S.net.duel, pot: !!(S.net.mine() || {}).pot, hands: S.hands.info() }),
      send: (m) => S.net.send(m),
      challenge: (to, kind) => S.challenge(to, kind), answer: (y) => S.answer(y), yieldBout: () => S.yieldBout(), travel: (to) => S.travel(to),
      joinRiddle: () => S.joinRiddle(), answerRiddle: (i) => S.answerRiddle(i), playAgain: () => S.playAgain(), joinRace: () => S.joinRace(), joinArchery: () => S.joinArchery(), ready: () => S.ready(), startWork: (k) => S.startWork(k), say: (wd) => S.sayWord(wd),
      venues: () => S.net.venues,
      // where another player is drawn on this page (the scene), and his km
      drawn: (id) => S.people.drawn(id),
      // this hero stands at a point (server metres) facing a point, as if he had walked there
      standAt: (p, face) => { S.placeAt(p, false); if (face) { const me = S.myMetres(); S.state.yaw = Math.atan2(face[0] - me[0], -(face[1] - me[1])); S.state.camYaw = S.state.yaw; } S.acc = SEND_S; },
      face: (q) => { const me = S.myMetres(); S.state.yaw = Math.atan2(q[0] - me[0], -(q[1] - me[1])); S.state.camYaw = S.state.yaw; S.acc = SEND_S; },
      // ride a course (server metres) at a speed, as on a horse or a chariot: the hero is moved and the server told ten
      // times a second from the page's own timer (a slow software-drawn page makes few frames); resolves at the end
      drive: (pts, speed, mv = 'horse') => new Promise((done) => {
        if (S.driveT) S.driveT.stop();
        S.mvOverride = mv; S.driving = true; let i = 0;
        const stop = () => { clearInterval(t); S.driving = false; S.driveT = null; done(S.myMetres()); };
        const step = () => {
          if (!S.on || i >= pts.length) { stop(); return; }
          const me = S.myMetres(), to = pts[i], d = R.dist2(me, to), s = speed * 0.1;
          const q = d <= s ? [to[0], to[1], 0] : [me[0] + (to[0] - me[0]) * s / d, me[1] + (to[1] - me[1]) * s / d, 0];
          if (d <= s) i++;
          const v = S.toScene(q); v.y = S.world.heightAt(v, false) ?? S.state.pos.y; S.state.pos.copy(v);
          S.state.yaw = Math.atan2(to[0] - me[0], -(to[1] - me[1]));
          S.net.send({ t: 'st', seq: ++S.seq, p: S.myMetres(), yaw: Math.round(S.state.yaw * 1000) / 1000, mv, w: 'fists', dr: 0, bk: 0, lo: 0, at: '' });
        };
        const t = setInterval(step, 100); S.driveT = { stop };
      }),
      stopDrive: () => { if (S.driveT) S.driveT.stop(); S.mvOverride = null; S.driving = false; },
      // a shot at the bird: the arrow from his launch point, aimed with gravity to fly 1 s (err: metres to the side)
      shootBird: (err = 0) => {
        const g = S.g, V = S.net.venues; if (!g.flight || !V) return false;
        const from = g.launchPoint(); const T = 1.0, b = R.birdAt(V.arena.bird, S.arch ? S.arch.done : 0, S.net.serverNow() + T * 1000); const to = S.toScene([b[0] + err, b[1], 0]); to.y = S.state.pos.y + b[2];
        const vel = to.clone().sub(from).divideScalar(T); vel.y += 0.5 * 9.81 * T;
        g.flight.fire(from.clone().sub(g.root.position), vel, 'player', {}); return true;
      },
    };
  }
}

const CSS = `
.sb-hud { position: fixed; inset: 0; pointer-events: none; z-index: 3; display: none; font-family: inherit; }
.sb-hud.on { display: block; }
.sb-tags { position: fixed; inset: 0; overflow: hidden; pointer-events: none; z-index: 2; display: none; font-family: inherit; }
.sb-hud.on ~ .sb-tags { display: block; }
.sb-tag { position: absolute; left: 0; top: 0; padding: 1px 7px; border-radius: 9px; font-size: 12px; line-height: 16px; color: #fff; background: rgba(20, 14, 8, 0.62); border-left: 3px solid var(--k, #c8443a); white-space: nowrap; will-change: transform; }
.sb-tag.dasyu { border: 0; background: rgba(20, 14, 8, 0.5); font-size: 14px; }
.sb-chip { position: absolute; left: 10px; top: calc(env(safe-area-inset-top, 0px) + 104px); display: flex; gap: 6px; align-items: center; padding: 3px 9px; border-radius: 12px; background: rgba(20, 14, 8, 0.6); color: #f3e6c8; font-size: 12px; }
.sb-chip b { letter-spacing: 0.12em; color: #f3d08a; }
.sb-chip i { width: 9px; height: 9px; border-radius: 50%; background: #f2b84b; display: inline-block; }
.sb-chip i.moon { background: #9db4e8; }
.sb-bar { position: absolute; left: 10px; top: calc(env(safe-area-inset-top, 0px) + 130px); width: 178px; padding: 5px 8px; border-radius: 10px; background: rgba(20, 14, 8, 0.6); color: #f3e6c8; font-size: 12px; display: none; }
.sb-bar.on { display: block; }
.sb-t { color: #f3d08a; font-weight: 600; margin-bottom: 3px; }
.sb-hp { display: flex; gap: 6px; align-items: center; margin: 2px 0; }
.sb-hp span::first-letter { text-transform: uppercase; } .sb-hp span { width: 62px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sb-hp em { flex: 1; height: 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.15); overflow: hidden; }
.sb-hp em i { display: block; height: 100%; background: #e8933a; }
.sb-hp.foe em i { background: #c8443a; }
.sb-pips { display: flex; justify-content: space-between; color: #f3d08a; font-size: 13px; letter-spacing: 2px; line-height: 14px; }
.sb-pips b { font-weight: 400; } .sb-n .me { color: #f3d08a; font-weight: 600; }
.sb-big { font-size: 26px; font-weight: 700; text-align: center; color: #fff; }
.sb-n { margin-top: 2px; }
.sb-acts { position: absolute; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 84px); transform: translateX(-50%); display: flex; gap: 8px; pointer-events: auto; }
.sb-btn { pointer-events: auto; min-width: 64px; min-height: 36px; padding: 6px 12px; border-radius: 18px; border: 1px solid rgba(243, 208, 138, 0.6); background: rgba(30, 20, 10, 0.78); color: #f3e6c8; font-size: 14px; font-family: inherit; }
.sb-btn.gold { background: #c8902f; color: #1b140d; border-color: #f3d08a; font-weight: 600; }
.sb-ask { position: absolute; left: 50%; top: 22%; transform: translateX(-50%); padding: 10px 14px; border-radius: 12px; background: rgba(20, 14, 8, 0.85); color: #f3e6c8; display: none; pointer-events: auto; text-align: center; max-width: 80vw; }
.sb-ask.on { display: block; }
.sb-ask-t { margin-bottom: 8px; font-size: 15px; }
.sb-riddle { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(560px, 74vw); padding: 12px 16px; border-radius: 14px; background: rgba(20, 14, 8, 0.9); border: 1px solid rgba(243, 208, 138, 0.35); color: #f3e6c8; display: none; pointer-events: auto; text-align: center; }
.sb-riddle.on { display: block; }
.sb-rq-n { display: flex; gap: 10px; align-items: center; font-size: 13px; color: #f3d08a; }
.sb-rq-n em { flex: 1; height: 5px; border-radius: 3px; background: rgba(255, 255, 255, 0.14); overflow: hidden; } .sb-rq-n em i { display: block; height: 100%; width: 0; background: #e8933a; }
.sb-rq { font-size: 19px; line-height: 1.35; margin: 8px 0 10px; }
.sb-ra { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .sb-ra .sb-btn { min-height: 44px; font-size: 15px; line-height: 1.2; }
.sb-ra .sb-btn:disabled { opacity: 0.62; } .sb-ra .sb-btn.mine { border-width: 2px; border-color: #9fd3ff; opacity: 1; } .sb-ra .sb-btn.gold { opacity: 1; }
.sb-rs { display: flex; flex-wrap: wrap; gap: 2px 14px; justify-content: center; margin-top: 9px; font-size: 13px; min-height: 18px; } .sb-rs .me { color: #f3d08a; } .sb-rs i { color: #9be08a; font-style: normal; }
.sb-row { display: flex; gap: 10px; justify-content: center; }
.sb-judge { position: absolute; left: 50%; bottom: 22%; transform: translateX(-50%); width: max-content; max-width: 70vw; padding: 5px 12px; border-radius: 8px; background: rgba(20, 14, 8, 0.86); color: #f3e6c8; font-size: 15px; opacity: 0; transition: opacity 0.3s; text-align: center; }
.sb-judge.on { opacity: 1; }
.sb-judge b { color: #9fd3ff; }
.sb-banner { position: absolute; left: 50%; top: 34%; transform: translateX(-50%); font-size: 26px; font-weight: 700; color: #f3d08a; text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8); opacity: 0; transition: opacity 0.3s; white-space: nowrap; }
.sb-banner.on { opacity: 1; }
@media (max-height: 420px) {
  .sb-chip { top: calc(env(safe-area-inset-top, 0px) + 100px); font-size: 11px; }
  .sb-bar { top: calc(env(safe-area-inset-top, 0px) + 124px); width: 160px; font-size: 11px; }
  .sb-acts { bottom: calc(env(safe-area-inset-bottom, 0px) + 12px); }
  .sb-btn { min-height: 32px; font-size: 13px; padding: 4px 10px; }
  .sb-banner { font-size: 20px; }
  .sb-riddle { padding: 8px 12px; } .sb-rq { font-size: 16px; margin: 5px 0 7px; } .sb-ra { gap: 6px; } .sb-ra .sb-btn { font-size: 14px; } .sb-rs { margin-top: 6px; font-size: 12px; }
  .sb-judge { font-size: 13px; bottom: 26%; max-width: calc(100vw - 404px); }
}
`;
