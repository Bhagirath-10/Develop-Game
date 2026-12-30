// The job post (doc 18 MS8, after the contract boards of AC Mirage): a wooden post hung with palm leaves at the west
// gate of Hastinapura and in the market lane.  Read it (E, or the context button) and it lists the side work open now:
// the side activities (courier, wrestling, archery, horse race, bounty; activities.js) and the side missions the
// campaign shows (jobs, contests, wanderers, the suta's tales), each with its minutes, its pay and the token of the house
// it is done for (Kuru court, sutas, Nishadas, temple).  Tap one: the way mark goes to its place and the post closes.
// At most four rows at once; "More" shows the next four (the HUD rule: no more than four choices).
// Tokens: a side job done (a mission passed, an activity won) gives one token of its house, kept in the save's flags
// (`token.<house>`); the post shows how many of each the player holds.
// Cheap: two small meshes made once the hero comes within 200 m, a look twice a second; the list is made on opening.
// Test hooks: testApi() (window.__preview.game.jobpost(), test_tales.mjs).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SIDE } from './campaign.js';
import { estMinutes } from './mission_card.js';
import { TW } from './tales_words.js';
import { registerBlipKind } from '../ui/radar_kinds.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const flatD = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const POSTS = [
  { id: 'gate', loc: 'loc_hastinapura_west_gate', off: [9, 6] },
  { id: 'market', loc: 'loc_market_lane', off: [16, -12] },
];
export const HOUSES = ['kuru', 'suta', 'nishada', 'temple'];
const HOUSE_LOOK = { kuru: ['#d9a441', 'K', 'कु'], suta: ['#3fa3a0', 'S', 'सू'], nishada: ['#6c9a3c', 'N', 'नि'], temple: ['#e0772a', 'T', 'मं'] };
// the house each side job is done for (others: by their tags, else the Kuru court)
const HOUSE_OF = {
  side_courier_palace: 'kuru', side_job_gopa: 'kuru', side_job_gudhapurusha: 'kuru', side_job_navika: 'nishada', side_job_palagala_relay: 'kuru', side_job_suta_driver: 'suta',
  side_act_archery_contest: 'kuru', side_act_chariot_race: 'suta', side_act_prayaschitta: 'temple', side_act_wrestling_bout: 'kuru',
  side_w_ascetic: 'temple', side_w_gambler: 'suta', side_w_horse_trader: 'suta', side_w_midwife: 'temple', side_w_nishada_boy: 'nishada', side_w_old_charioteer: 'suta',
  side_w_physician: 'temple', side_w_singing_suta: 'suta', side_w_snake_catcher: 'nishada',
  side_tale_half_cloth: 'suta', side_tale_banyan_vow: 'temple', side_tale_garland_witness: 'kuru', side_tale_churning_rope: 'nishada',
};
// the side activities: about how long a round takes, what it pays (nishka), whose token
const ACTS = {
  courier: { min: 3, pay: '1-3', house: 'kuru' }, malla: { min: 2, pay: '2+', house: 'kuru' }, archery: { min: 2, pay: '2+', house: 'kuru' },
  race: { min: 3, pay: '3+', house: 'suta' }, bounty: { min: 5, pay: '4-8', house: 'kuru' },
};
export function houseOf(id, tags = []) {
  if (HOUSE_OF[id]) return HOUSE_OF[id];
  const t = new Set(tags || []);
  if (t.has('suta') || t.has('charioteer')) return 'suta';
  if (t.has('nishada') || t.has('forest') || t.has('river') || t.has('boat')) return 'nishada';
  if (t.has('temple') || t.has('priest') || t.has('pilgrim') || t.has('healer')) return 'temple';
  return 'kuru';
}
// how much of the town is there at a spot: 0 nothing, 1 the tile, 2 its walls.  Before the walls are in, every spot looks
// open (main.js clearAround), so a place chosen then is chosen again: the storyteller stood in a stall of the market
export function townAt(g, p) { const km = g.f0ToKm(p), e = g.world.tileAt(km.x, km.y); return e ? (e.collider ? 2 : 1) : 0; }
// a spot of ours kept 6 m from the market's stalls (economy.js), so a stall's Trade and our Read / Listen never meet
export function awayFromStalls(g, p) {
  const st = g.economy && g.economy.built ? g.economy.stalls : null; if (!st) return p;
  for (let k = 0; k < 3; k++) for (const s of st) {
    if (!s.pos) continue; const dx = p.x - s.pos.x, dz = p.z - s.pos.z, d = Math.hypot(dx, dz);
    if (d < 6) { const f = (6 - d) / Math.max(d, 0.1); p.x += (d < 0.1 ? 1 : dx) * f; p.z += dz * f; }
  }
  return g.onGround(g.free(p, 4, 0.8));
}
const PAGE = 4, NEAR_M = 200, READ_M = 3.2, CLOSE_M = 7;

registerBlipKind('post', { shape: 'disc', color: '#a9772c', glyph: 'leaf', size: 10, edge: false, label: { en: TW.en.post, hi: TW.hi.post } });

const CSS = `
.jp { position: fixed; z-index: 4; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(420px, 88vw); padding: 12px 14px 10px; background: rgba(14, 10, 6, 0.9);
  border: 1px solid rgba(217, 164, 65, 0.45); border-radius: 12px; box-shadow: 0 10px 40px rgba(0,0,0,0.55); color: #f4ead6; font-family: var(--sans, system-ui, sans-serif); pointer-events: auto; }
body.ui-on .jp { visibility: hidden; }
.jp header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 0 8px 4px; }
.jp header small { display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.22em; text-transform: uppercase; color: #f3d08a; }
.jp.hi header small { letter-spacing: 0.04em; font-size: 13px; }
.jp-tok { display: flex; flex-wrap: wrap; gap: 3px 12px; padding: 0 4px 8px; } .jp-tok em { font-style: normal; font-size: 12px; color: #d9c9a4; } .jp-tok u { text-decoration: none; color: #ffe2a0; }
.jp-tok span { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 600; color: #fff; }
.jp-h { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; font: 700 11px/1 var(--sans, system-ui); color: #1b140d; }
.jp.hi .jp-h { font-size: 10px; }
.jp-list { display: flex; flex-direction: column; gap: 6px; }
.jp-o { display: flex; align-items: center; gap: 10px; min-height: 54px; padding: 6px 12px; border: 1px solid rgba(217, 164, 65, 0.28); border-radius: 9px; background: rgba(255, 255, 255, 0.04);
  color: inherit; text-align: left; cursor: pointer; font: inherit; }
.jp-o:hover, .jp-o:active, .jp-o.focus { border-color: #f3d08a; background: rgba(224, 173, 79, 0.16); }
.jp-o span.t { flex: 1; min-width: 0; }
.jp-o small { display: block; font-size: 10px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #c9b48c; }
.jp.hi .jp-o small { letter-spacing: 0.02em; font-size: 12px; }
.jp-o b { display: block; margin-top: 2px; font: 400 16px/1.2 var(--disp, Georgia, serif); color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.jp.hi .jp-o b { font-family: var(--deva, sans-serif); font-weight: 600; }
.jp-o em { flex: none; display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-style: normal; font-size: 12px; color: #fff; }
.jp-o em i { font-style: normal; padding: 2px 8px; border-radius: 999px; background: rgba(224, 173, 79, 0.14); border: 1px solid rgba(224, 173, 79, 0.4); }
.jp-o em u { text-decoration: none; color: #f0c24a; font-weight: 700; }
.jp-none { padding: 10px 4px; color: #c9b48c; }
.jp-btn { flex: none; min-height: 40px; min-width: 64px; padding: 6px 14px; border: 1px solid rgba(217, 164, 65, 0.35); border-radius: 999px; background: none; color: #c9b48c; font: 600 13px/1 var(--sans, system-ui); cursor: pointer; }
.jp-btn:hover, .jp-btn:active { color: #fff; border-color: #f3d08a; }
.jp-foot { display: flex; justify-content: flex-end; padding-top: 8px; }
@media (max-height: 500px) { .jp { top: 40px; transform: translate(-50%, 0); width: min(440px, 54vw); padding: 6px 9px 6px; } .jp header { padding-bottom: 4px; } .jp-list { gap: 4px; } .jp-o { min-height: 44px; padding: 2px 10px; }
  .jp-o b { font-size: 14px; } .jp-o em { flex-direction: row; gap: 6px; } .jp-tok { padding-bottom: 4px; gap: 2px 7px; } .jp-tok em, .jp-tok span { font-size: 11px; gap: 3px; } .jp-tok .jp-h { width: 16px; height: 16px; font-size: 10px; } .jp-btn { min-height: 34px; padding: 4px 12px; } .jp-foot { padding-top: 4px; } }
`;

export class JobPost {
  constructor(g) {
    this.g = g; this.near = null; this.board = null; this.acc = 1; this.meshes = new Map(); this.blipsOn = false; this.log = [];
    if (!document.getElementById('g-jobpost-css')) { const s = document.createElement('style'); s.id = 'g-jobpost-css'; s.textContent = CSS; document.head.appendChild(s); }
    const b = g.bus;
    b.on('MissionPassed', (e) => { const id = e.missionId; const k = g.campaign && g.campaign.kindOf(id); if (HOUSE_OF[id] || SIDE.has(k)) this.token(houseOf(id, (g.runner.missions[id] || {}).tags)); });
    b.on('ActivityEnded', (e) => { if (e.won && ACTS[e.kind]) this.token(ACTS[e.kind].house); });
    b.on('MissionStarted', () => this.close());
  }
  reset() { this.close(); this.near = null; this.log = []; }
  get lang() { return this.g.hud.lang === 'hi' ? 'hi' : 'en'; }
  w(k, vars) { let s = (TW[this.lang] && TW[this.lang][k]) ?? TW.en[k] ?? k; if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace('{' + a + '}', b); return s; }
  tokens() { const o = {}; for (const h of HOUSES) o[h] = Number(this.g.flags.get('token.' + h)) || 0; return o; }
  token(h) {
    const g = this.g; if (!HOUSES.includes(h)) return;
    g.flags.set('token.' + h, (Number(g.flags.get('token.' + h)) || 0) + 1);
    g.hud.toast(this.w('token_got', { h: this.w('h_' + h) }), 2.5);
    this.log.push({ t: 'token', h });
  }

  // ------------------------------------------------------------ the posts in the world
  postF0(p) {
    const g = this.g; const base = g.locF0(p.loc); if (!base) return null;
    const eb = !!(g.economy && g.economy.built);
    const town = townAt(g, base);
    if (!p.f0 || p.f0base.distanceToSquared(base) > 1 || p.eb !== eb || town > p.town) { p.f0base = base.clone(); p.eb = eb; p.town = town; p.f0 = awayFromStalls(g, g.onGround(g.free(base.clone().add(V(p.off[0], 0, -p.off[1])), 10, 0.8))); if (this.meshes.has(p.id)) this.meshes.get(p.id).position.copy(p.f0); }
    return p.f0.clone();
  }
  build(p, at) {
    // one mesh, the colours in its corners (it was nine draws and three materials for eighty triangles)
    const wood = 0x6b4a2b, parts = [], m4 = new THREE.Matrix4(), e = new THREE.Euler();
    const put = (geo, colour, x, y, z, ry = 0, rz = 0) => {
      const g = geo.toNonIndexed(), n = g.attributes.position.count, c = new THREE.Color(colour), a = new Float32Array(n * 3); g.deleteAttribute('uv');
      for (let i = 0; i < n; i++) c.toArray(a, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.applyMatrix4(m4.makeRotationFromEuler(e.set(0, ry, rz)).setPosition(x, y, z)); parts.push(g);
    };
    put(new THREE.CylinderGeometry(0.07, 0.09, 2.5, 8), wood, 0, 1.25, 0); put(new THREE.BoxGeometry(1.3, 0.08, 0.08), wood, 0, 2.1, 0);
    put(new THREE.ConeGeometry(0.85, 0.35, 4), 0x8a6a3a, 0, 2.55, 0, Math.PI / 4);
    for (let i = 0; i < 6; i++) put(new THREE.PlaneGeometry(0.16, 0.6), 0xd8c07a, -0.55 + i * 0.22, 1.78 - (i % 2) * 0.06, 0.05, 0, (i % 3 - 1) * 0.08);
    const grp = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: THREE.DoubleSide, name: 'jobpost' }));
    grp.name = 'jobpost_' + p.id; grp.castShadow = true;
    grp.position.copy(at);
    const me = this.g.heroF0(); grp.rotation.y = Math.atan2(me.x - at.x, me.z - at.z);
    this.g.root.add(grp); this.meshes.set(p.id, grp);
  }

  // ------------------------------------------------------------ each logic step
  tick(dt) {
    const g = this.g;
    this.acc += dt; if (this.acc < 0.5) return; this.acc = 0;
    const busy = g.runner.busy || g.endingRunning || g.coldOpen;
    const me = g.heroF0(); let near = null;
    for (const p of POSTS) {
      const at = this.postF0(p); if (!at) continue;
      if (!this.meshes.has(p.id) && flatD(at, me) < NEAR_M) this.build(p, at);
      if (flatD(at, me) < READ_M) near = p;
    }
    this.blips(!busy);
    this.near = busy || this.blocked() ? null : near;
    if (this.board) {
      const at = this.board.post && this.postF0(this.board.post);
      if (busy || (at && flatD(at, me) > CLOSE_M)) this.close();
    }
  }
  blocked() { const g = this.g; return g.inputLocked() || !!(g.jobs && g.jobs.run) || !!(g.campaign && g.campaign.live && g.campaign.live.started) || !!(g.tales && g.tales.telling); }
  blips(on) {
    const hud = this.g.hud; if (!on && !this.blipsOn) return;
    this.blipsOn = on;
    for (const p of POSTS) { const id = 'post:' + p.id; const at = on && this.postF0(p); if (at) hud.setBlip(id, { pos: this.g.f0ToKm(at), kind: 'post', label: this.w('post') }); else hud.clearBlip(id); }
  }

  // ------------------------------------------------------------ prompt, E, keys, Esc (game.js)
  promptText() { if (this.board) return this.w('close'); if (!this.near) return null; return `${this.w('read')}: ${this.w('post')}`; }
  interact() { if (this.board) { this.close(); return true; } if (!this.near) return false; this.open(this.near); return true; }
  key(e) {
    if (!this.board) return false;
    if (/^Digit[1-4]$/.test(e.code)) { const r = this.board.page[Number(e.code.slice(5)) - 1]; if (r) this.pick(r); return true; }
    if (e.code === 'Digit5') { this.more(); return true; }
    return false;
  }
  back() { if (!this.board) return false; this.close(); return true; }

  // ------------------------------------------------------------ the list
  async rows() {
    const g = this.g, cam = g.campaign, out = [];
    const me = g.f0ToKm(g.heroF0()); const far = (km) => Math.hypot(km.x - me.x, km.y - me.y) * 1000;
    if (g.jobs) for (const [k, a] of Object.entries(ACTS)) {
      if (!g.jobs.available(k)) continue; const km = g.jobs.spotKm(k); if (!km) continue;
      out.push({ kind: 'job', id: 'act:' + k, title: g.jobs.w(k), min: a.min, pay: a.pay, house: a.house, km: { x: km.x, y: km.y }, m: Math.round(far(km)) });
    }
    if (cam) {
      for (const m of cam.openSide()) {
        let km = null; try { km = cam.stubCtx(m).resolveLocation(m.place); } catch { km = null; }
        if (!km) continue;
        const def = await cam.load(m.id);
        const rw = (def && def.rewards) || {};
        const tags = (def && def.tags) || [];
        const tale = tags.includes('suta_tale');
        const title = m.title ? (m.title[this.lang] || m.title.en) : m.id;
        out.push({ kind: tale ? 'tale' : 'side', id: m.id, title, min: def ? estMinutes(def) : 5, pay: rw.nishka ? String(rw.nishka) : null, xp: rw.xp || 0, house: houseOf(m.id, tags), km: { x: km.x, y: km.y }, m: Math.round(far(km)) });
      }
    }
    // tales first (they are why the player came), then the near ones
    out.sort((a, b) => (b.kind === 'tale') - (a.kind === 'tale') || a.m - b.m);
    return out;
  }
  async open(post) {
    const g = this.g; this.close();
    const token = {}; this.opening = token;
    const all = await this.rows();
    if (this.opening !== token) return;
    this.opening = null;
    const root = document.createElement('div'); root.className = 'jp' + (this.lang === 'hi' ? ' hi' : ''); root.dataset.ui = 'job_post';
    root.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.body.appendChild(root);
    this.board = { el: root, post, all, at: 0, page: [] };
    this.render();
    this.log.push({ t: 'open', post: post.id, rows: all.length });
    g.hud.prompt(null);
  }
  render() {
    const B = this.board; if (!B) return;
    const tok = this.tokens();
    const L = (h) => HOUSE_LOOK[h];
    const disc = (h) => `<i class="jp-h" style="background:${L(h)[0]}" title="${esc(this.w('h_' + h))}">${this.lang === 'hi' ? L(h)[2] : L(h)[1]}</i>`;
    B.page = B.all.slice(B.at, B.at + PAGE);
    B.el.innerHTML = `<header><small>${esc(this.w('board'))}</small><button type="button" class="jp-btn" data-ui="post_close">${esc(this.w('close'))}</button></header>` +
      `<div class="jp-tok" data-ui="post_tokens"><em>${esc(this.w('for_whom'))}</em>${HOUSES.map((h) => `<span data-house="${h}">${disc(h)}${esc(this.w('h_' + h))} <u>${tok[h]}</u></span>`).join('')}</div><div class="jp-list"></div>` +
      (B.all.length > PAGE ? `<div class="jp-foot"><button type="button" class="jp-btn" data-ui="post_more">${esc(this.w('more'))} · ${Math.floor(B.at / PAGE) + 1}/${Math.ceil(B.all.length / PAGE)}</button></div>` : '');
    const list = B.el.querySelector('.jp-list');
    if (!B.page.length) list.innerHTML = `<div class="jp-none">${esc(this.w('none'))}</div>`;
    B.page.forEach((r, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'jp-o ' + r.kind; b.dataset.ui = 'post_row'; b.dataset.id = r.id; b.dataset.min = r.min;
      const pay = r.pay ? `<u>${esc(r.pay)} ${esc(this.w('nishka'))}</u>` : r.xp ? `<u>+${r.xp} ${esc(this.w('xp'))}</u>` : '';
      b.innerHTML = `${disc(r.house)}<span class="t"><small>${esc(this.w('k_' + r.kind))} · ${esc(this.w('h_' + r.house))}</small><b>${esc(r.title)}</b></span><em><i>${esc(this.w('about_min', { n: r.min }))}</i>${pay}</em>`;
      b.addEventListener('click', (e) => { e.stopPropagation(); this.pick(r); });
      list.appendChild(b); void i;
    });
    B.el.querySelector('[data-ui="post_close"]').addEventListener('click', (e) => { e.stopPropagation(); this.close(); });
    const mo = B.el.querySelector('[data-ui="post_more"]'); if (mo) mo.addEventListener('click', (e) => { e.stopPropagation(); this.more(); });
  }
  more() { const B = this.board; if (!B || B.all.length <= PAGE) return; B.at = B.at + PAGE >= B.all.length ? 0 : B.at + PAGE; this.render(); }
  close() { this.opening = null; if (this.board) { this.board.el.remove(); this.board = null; } }
  pick(r) {
    const g = this.g;
    const ui = g.c.heroControls && g.c.heroControls.c && g.c.heroControls.c.ui;
    if (ui && ui.setWaypoint) ui.setWaypoint({ x: r.km.x, y: r.km.y }); else g.hud.setBlip('ui:waypoint', { pos: { x: r.km.x, y: r.km.y }, kind: 'waypoint' });
    g.hud.toast(this.w('marked', { t: r.title }), 2.5);
    this.log.push({ t: 'pick', id: r.id });
    this.picked = { id: r.id, km: { ...r.km } }; g.markNamed = { x: r.km.x, y: r.km.y, title: r.title, id: r.id };          // (the top line and the goal card say what it is: game.js ownMark)
    this.close();
  }

  // ------------------------------------------------------------ test hooks (test_tales.mjs)
  testApi() {
    const J = this, g = this.g;
    return {
      state: () => ({ near: J.near ? J.near.id : null, prompt: J.promptText(), open: !!J.board, rows: J.board ? J.board.page.map((r) => ({ id: r.id, kind: r.kind, title: r.title, min: r.min, pay: r.pay, xp: r.xp, house: r.house })) : null,
        all: J.board ? J.board.all.length : 0, tokens: J.tokens(), picked: J.picked || null, meshes: [...J.meshes.keys()],
        blips: [...g.hud.blips.entries()].filter(([id]) => id.startsWith('post:')).map(([id, b]) => ({ id, kind: b.kind })), log: J.log.slice(-6) }),
      goTo: (id) => { const p = POSTS.find((x) => x.id === id); const at = p && J.postF0(p); if (!at) return false; const q = g.onGround(g.free(at.clone().add(V(1.6, 0, 0)), 3, 0.4)); g.placeHero(q, Math.atan2(at.x - q.x, at.z - q.z)); J.acc = 1; return true; },
      open: async (id) => { const p = POSTS.find((x) => x.id === (id || 'gate')); await J.open(p); return !!J.board; },
      pick: (i) => { const r = J.board && J.board.page[i]; if (!r) return false; J.pick(r); return true; },
      more: () => J.more(), close: () => J.close(),
      houseOf: (id) => houseOf(id, (g.runner.missions[id] || {}).tags),
    };
  }
}
